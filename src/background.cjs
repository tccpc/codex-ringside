'use strict';
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const { RINGSIDE_MODEL_ORDER, isRingsideModelId } = require('./model-order.js');

const run = promisify(execFile);

const SIPS = '/usr/bin/sips';
const MAX_EDGE = 3840;
const MAX_IMAGE_BYTES = 64 * 1024 * 1024;
const WALLPAPER_MS = 60000;
const MIN_CROP = 0.05;
const PICKED_PREFIX = 'picked-';

const SOURCES = ['default', 'image', 'wallpaper', 'glass'];
const LAYOUTS = ['cover', 'contain', 'stretch', 'center', 'tile'];
const SCREEN_SOURCES = new Set(['wallpaper', 'glass']);
const PICTURE_SOURCES = new Set(['image', 'wallpaper']);
const INVISIBLE_TRANSPARENCY = 95;
// [min, max, default]
const NUMBERS = {
  transparency: [0, 100, 45],
  blur: [0, 60, 0],
  zoom: [10, 400, 100],
  x: [0, 100, 50],
  y: [0, 100, 30],
  brightness: [0, 200, 100],
  contrast: [0, 200, 100],
  saturation: [0, 200, 100]
};
// Everything that only makes sense for one picture, and so starts over with a new one.
// y sits above centre: a tall photo in a wide window keeps its subject, usually in the upper part.
const IMAGE_EDITS = { layout: 'cover', zoom: 100, x: 50, y: 30, crop: null, brightness: 100, contrast: 100, saturation: 100 };
const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max', 'ultra'];
const EXECUTION_FLAGS = ['autoModel', 'autoSpeed', 'allowFast', 'allowUltrafast'];
const EXECUTION_MODELS = ['simpleModel', 'regularModel', 'complexModel'];
const CONFIG_KEYS = ['taskTabs', 'quickPicker', 'throughput', 'quickPickerLayout', 'quickPickerModels', 'compactModelButton',
  'resetForecast', 'resetForecastThreshold',
  'autoEffort', 'effortMin', 'effortMax', 'effortJudge',
  ...EXECUTION_FLAGS, ...EXECUTION_MODELS, 'modelMin', 'modelMax',
  'source', 'image', 'transparency', 'blur', ...Object.keys(IMAGE_EDITS)];

const text = value => (typeof value === 'string' && value ? value : null);

function imageExtension(name) {
  const ext = path.extname(typeof name === 'string' ? name : '').toLowerCase();
  return /^\.[a-z0-9]{1,10}$/.test(ext) ? ext : '.img';
}

function normalizeCrop(raw) {
  const values = [raw?.x, raw?.y, raw?.w, raw?.h];
  if (!values.every(Number.isFinite)) return null;
  const x = Math.min(1 - MIN_CROP, Math.max(0, raw.x));
  const y = Math.min(1 - MIN_CROP, Math.max(0, raw.y));
  const w = Math.min(1 - x, raw.w);
  const h = Math.min(1 - y, raw.h);
  if (w < MIN_CROP || h < MIN_CROP || (w === 1 && h === 1)) return null;
  const round = value => Math.round(value * 10000) / 10000;
  return { x: round(x), y: round(y), w: round(w), h: round(h) };
}

// Keep personal project names and paths out of the preferences file.
function normalizeTaskTabs(value) {
  if (!['active', 'always', 'off'].includes(value?.mode)) return {};
  const pinned = Array.isArray(value.pinned)
    ? [...new Set(value.pinned.filter(id => typeof id === 'string' && /^[0-9a-f]{16}$/.test(id)))].slice(0, 512)
    : [];
  return { taskTabs: { mode: value.mode, pinned } };
}

function normalizeQuickPickerModels(value) {
  if (!Array.isArray(value)) return {};
  const left = isRingsideModelId(value[0]) ? value[0] : '';
  const right = isRingsideModelId(value[1]) && value[1] !== left ? value[1] : '';
  return left || right ? { quickPickerModels: [left, right] } : {};
}

function normalizeEffort(raw, changes) {
  // Keep untouched installs on the original preset. Only explicit opt-in enables the feature.
  if (typeof raw?.autoEffort !== 'boolean' && raw?.effortMin == null && raw?.effortMax == null && raw?.effortJudge == null) return {};
  let effortMin = EFFORTS.includes(raw.effortMin) ? raw.effortMin : 'low';
  let effortMax = EFFORTS.includes(raw.effortMax) ? raw.effortMax : 'xhigh';
  if (EFFORTS.indexOf(effortMin) > EFFORTS.indexOf(effortMax)) {
    // Honor the edited bound. For an inconsistent saved pair, respect the cap.
    if (changes.effortMin !== undefined && changes.effortMax === undefined) effortMax = effortMin;
    else effortMin = effortMax;
  }
  const effortJudge = typeof raw.effortJudge === 'string' && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(raw.effortJudge)
    ? raw.effortJudge : '';
  return { autoEffort: raw.autoEffort === true, effortMin, effortMax, effortJudge };
}

// Keep model and speed preferences independent. Older installs have neither.
function normalizeExecution(raw, changes) {
  const saved = {};
  for (const key of EXECUTION_FLAGS) {
    if (typeof raw?.[key] === 'boolean') saved[key] = raw[key];
  }
  for (const key of EXECUTION_MODELS) {
    const id = raw?.[key];
    if (isRingsideModelId(id)) saved[key] = id;
  }
  // An empty selection clears just that bound. Keep the three preferences
  // unchanged so widening the interval restores the original choices.
  const min = RINGSIDE_MODEL_ORDER.indexOf(raw?.modelMin);
  const max = RINGSIDE_MODEL_ORDER.indexOf(raw?.modelMax);
  if (min >= 0) saved.modelMin = raw.modelMin;
  if (max >= 0) saved.modelMax = raw.modelMax;
  if (max >= 0 && min > max) {
    if (changes.modelMin !== undefined && changes.modelMax === undefined) saved.modelMax = saved.modelMin;
    else saved.modelMin = saved.modelMax;
  }
  return saved;
}

function normalizeResetForecast(raw) {
  const result = {};
  if (raw?.resetForecast === false) result.resetForecast = false;
  if (Number.isFinite(raw?.resetForecastThreshold)) {
    const clamped = Math.round(Math.min(80, Math.max(20, raw.resetForecastThreshold)) / 5) * 5;
    if (clamped !== 40) result.resetForecastThreshold = clamped;
  }
  return result;
}

function normalizeBackground(raw, changes = raw) {
  const image = text(raw?.image);
  const known = SOURCES.includes(raw?.source) && (raw.source !== 'image' || image);
  const numbers = Object.fromEntries(Object.entries(NUMBERS).map(([key, [min, max, fallback]]) => {
    const value = raw?.[key];
    return [key, Number.isFinite(value) ? Math.round(Math.min(max, Math.max(min, value))) : fallback];
  }));
  return {
    ...normalizeTaskTabs(raw?.taskTabs),
    ...(raw?.quickPicker === false ? { quickPicker: false } : {}),
    ...(['scale', 'minimal', 'model'].includes(raw?.quickPickerLayout) ? { quickPickerLayout: raw.quickPickerLayout } : {}),
    ...normalizeQuickPickerModels(raw?.quickPickerModels),
    ...(raw?.throughput === true ? { throughput: true } : {}),
    ...(raw?.compactModelButton === false ? { compactModelButton: false } : {}),
    ...normalizeResetForecast(raw),
    ...normalizeEffort(raw, changes),
    ...normalizeExecution(raw, changes),
    source: known ? raw.source : 'default',
    image,
    ...numbers,
    layout: LAYOUTS.includes(raw?.layout) ? raw.layout : 'cover',
    crop: normalizeCrop(raw?.crop)
  };
}

function parseNumber(flag, value) {
  const number = Number(value);
  if (value === '' || !Number.isFinite(number)) throw new Error(`${flag} 需要一个数字`);
  return number;
}

function parseCrop(value) {
  if (value === 'none') return null;
  const parts = value.split(',').map(Number);
  if (parts.length !== 4 || !parts.every(Number.isFinite)) throw new Error('--crop 的格式是 左,上,宽,高（百分比）或 none');
  const [x, y, w, h] = parts.map(part => part / 100);
  return { x, y, w, h };
}

// Only what was asked for: anything left out keeps its saved value.
function parseBackgroundArgs(args) {
  const changes = {};
  const positional = [];
  for (let i = 0; i < args.length; i++) {
    const flag = args[i];
    if (!flag.startsWith('--')) {
      positional.push(flag);
      continue;
    }
    const value = args[++i];
    const name = flag.slice(2);
    if (value === undefined) throw new Error(`${flag} 缺少参数`);
    if (Object.hasOwn(NUMBERS, name)) changes[name] = parseNumber(flag, value);
    else if (name === 'crop') changes.crop = parseCrop(value);
    else if (name === 'layout') {
      if (!LAYOUTS.includes(value)) throw new Error(`未知布局：${value}，可选 ${LAYOUTS.join(' / ')}`);
      changes.layout = value;
    } else throw new Error(`未知参数：${flag}`);
  }
  const [source, image, ...extra] = positional;
  if (source !== undefined && !SOURCES.includes(source)) throw new Error(`未知来源：${source}，可选 ${SOURCES.join(' / ')}`);
  const unexpected = [...(source === 'image' || image === undefined ? [] : [image]), ...extra];
  if (unexpected.length) throw new Error(`多余的参数：${unexpected.join(' ')}`);
  if (source) changes.source = source;
  if (source === 'image' && image) changes.image = path.resolve(image);
  return changes;
}

async function imageSize(source) {
  const { stdout } = await run(SIPS, ['-g', 'pixelWidth', '-g', 'pixelHeight', source], { timeout: 15000 });
  return [...stdout.matchAll(/pixel(?:Width|Height):\s*(\d+)/g)].map(match => Number(match[1]));
}

// Output is named after the source's identity, so an unchanged file is never converted twice.
async function prepareImage(source, dir) {
  let output;
  let temp;
  try {
    const { mtimeMs, size } = fs.statSync(source);
    const name = crypto.createHash('sha256').update(`${source}\0${mtimeMs}\0${size}`).digest('hex').slice(0, 16);
    output = path.join(dir, `${name}.jpg`);
    if (fs.existsSync(output)) return output;
    temp = `${output}.${process.pid}.tmp`;
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    // sips -Z also enlarges, and a small picture should stay small.
    const resize = Math.max(...await imageSize(source)) > MAX_EDGE ? ['-Z', String(MAX_EDGE)] : [];
    await run(SIPS, ['-s', 'format', 'jpeg', '-s', 'formatOptions', '85', ...resize, source, '--out', temp], { timeout: 30000 });
    fs.renameSync(temp, output);
    return output;
  } catch {
    throw new Error(`无法读取图片：${source}`);
  } finally {
    if (temp) fs.rmSync(temp, { force: true });
  }
}

async function readScreens(root, app) {
  const { stdout } = await run(path.join(root, 'bridge'), ['wallpaper', app], { timeout: 10000, maxBuffer: 65536 });
  return JSON.parse(stdout).screens;
}

class BackgroundStore {
  constructor({ root, readScreens: screens = async () => [], prepare = prepareImage, now = Date.now }) {
    this.file = path.join(root, 'background.json');
    this.dir = path.join(root, 'background');
    this.userDir = path.join(root, 'user-images');
    this.readScreens = screens;
    this.prepare = prepare;
    this.now = now;
    this.seen = this.stamp();
    this.config = this.read();
    this.current = null;
    this.nextScreens = 0;
  }

  stamp() {
    try {
      return fs.statSync(this.file).mtimeMs;
    } catch {
      return null;
    }
  }

  read() {
    try {
      return normalizeBackground(JSON.parse(fs.readFileSync(this.file, 'utf8')));
    } catch {
      return normalizeBackground(null);
    }
  }

  // Prepares before saving, so a bad file never replaces a working background.
  async commit(changes) {
    const allowed = Object.fromEntries(Object.entries(changes ?? {}).filter(([key]) => CONFIG_KEYS.includes(key)));
    if (text(allowed.image)) await this.prepare(allowed.image, this.dir);
    // The CLI and the agent can both write while an image is being prepared.
    const previous = this.read();
    const newImage = allowed.image && allowed.image !== previous.image;
    const config = normalizeBackground({ ...previous, ...(newImage ? IMAGE_EDITS : {}), ...allowed }, allowed);
    if (allowed.source === 'image' && !config.image) throw new Error('请先选择图片');
    // A picture someone just chose has to show up, whatever the slider was left at.
    const newSource = PICTURE_SOURCES.has(allowed.source) && allowed.source !== previous.source;
    if ((newImage || newSource) && allowed.transparency === undefined && config.transparency >= INVISIBLE_TRANSPARENCY) {
      config.transparency = NUMBERS.transparency[2];
    }
    const temp = `${this.file}.${process.pid}.tmp`;
    fs.writeFileSync(temp, `${JSON.stringify(config, null, 2)}\n`, { mode: 0o600 });
    fs.renameSync(temp, this.file);
    this.config = config;
    this.seen = this.stamp();
    if (previous.image && previous.image !== config.image) this.removePreviousImage(previous.image);
    return config;
  }

  removePreviousImage(file) {
    // Another importer may already have staged its own picture in this directory.
    if (path.dirname(file) !== this.userDir || !/^picked-[0-9a-f]{16}\.[a-z0-9]{1,10}$/.test(path.basename(file))) return;
    try {
      fs.unlinkSync(file);
    } catch {
      // Cleanup is best effort. The new configuration is already committed.
    }
  }

  // Stores panel/CLI pictures inside Application Support so the background launchd
  // agent never depends on TCC access to Desktop, Documents or Downloads.
  async saveImage(bytes, name, changes = {}) {
    const label = path.basename(text(name) ?? '所选图片');
    if (!Buffer.isBuffer(bytes) || bytes.length === 0 || bytes.length > MAX_IMAGE_BYTES) {
      throw new Error(bytes?.length > MAX_IMAGE_BYTES ? '图片文件过大，请选择 64 MB 以内的图片' : `无法读取图片：${label}`);
    }
    const hash = crypto.createHash('sha256').update(bytes).digest('hex').slice(0, 16);
    const target = path.join(this.userDir, `${PICKED_PREFIX}${hash}${imageExtension(label)}`);
    const existed = fs.existsSync(target);
    let temp = null;
    try {
      if (!existed) {
        fs.mkdirSync(this.userDir, { recursive: true, mode: 0o700 });
        temp = `${target}.${process.pid}.tmp`;
        fs.writeFileSync(temp, bytes, { mode: 0o600 });
        fs.renameSync(temp, target);
        temp = null;
      }
      return await this.commit({ ...changes, source: changes.source ?? 'image', image: target });
    } catch {
      if (!existed && this.read().image !== target) fs.rmSync(target, { force: true });
      throw new Error(`无法读取图片：${label}`);
    } finally {
      if (temp) fs.rmSync(temp, { force: true });
    }
  }

  async importImageFile(source, changes = {}) {
    let bytes;
    try {
      const { size } = fs.statSync(source);
      if (size <= 0) throw new Error('empty');
      if (size > MAX_IMAGE_BYTES) throw new Error('图片文件过大，请选择 64 MB 以内的图片');
      bytes = fs.readFileSync(source);
    } catch (error) {
      if (error?.message?.includes('64 MB')) throw error;
      throw new Error(`无法读取图片：${source}`);
    }
    try {
      return await this.saveImage(bytes, source, changes);
    } catch {
      throw new Error(`无法读取图片：${source}`);
    }
  }

  async build() {
    const { config } = this;
    const files = {};
    const use = async source => {
      if (!source) return null;
      const file = await this.prepare(source, this.dir);
      const id = path.basename(file, '.jpg');
      files[id] = file;
      return id;
    };
    let image = null;
    const screens = [];
    let error = null;
    try {
      if (config.source === 'image') {
        image = await use(config.image);
      } else if (SCREEN_SOURCES.has(config.source)) {
        let found = [];
        try {
          found = await this.readScreens();
        } catch {
          // Reported below, the same as a screen with no wallpaper.
        }
        // One at a time: two screens usually share a wallpaper, and the second reuses the first's file.
        for (const screen of found) screens.push({ ...screen, image: await use(screen.image) });
        if (!screens.some(screen => screen.image)) error = '读不到桌面壁纸，可以改用自己的图片';
      }
    } catch (failure) {
      error = failure.message;
    }
    this.prune(files);
    const key = crypto.createHash('sha256').update(JSON.stringify({ config, image, screens, error })).digest('hex').slice(0, 16);
    return { payload: { key, config, image, screens, error }, files };
  }

  prune(files) {
    let names;
    try {
      names = fs.readdirSync(this.dir);
    } catch {
      return;
    }
    const keep = new Set(Object.keys(files).map(id => `${id}.jpg`));
    for (const name of names) {
      if (name.endsWith('.jpg') && !keep.has(name)) fs.rmSync(path.join(this.dir, name), { force: true });
    }
  }

  // Resolves to the new background, or null when nothing the renderer sees has changed.
  async rebuild() {
    this.nextScreens = this.now() + WALLPAPER_MS;
    const next = await this.build();
    if (next.payload.key === this.current?.payload.key) return null;
    this.current = next;
    return next;
  }

  async refresh() {
    const stamp = this.stamp();
    const changed = stamp !== this.seen;
    const due = SCREEN_SOURCES.has(this.config.source) && this.now() >= this.nextScreens;
    if (!changed && !due && this.current) return null;
    if (changed) {
      this.seen = stamp;
      this.config = this.read();
    }
    return this.rebuild();
  }
}

function createPanelReceiver(store) {
  let upload = null;
  return async message => {
    const packet = message?.upload;
    if (!packet || typeof packet !== 'object') {
      await store.commit(message);
      return true;
    }
    const { id, name, index, chunk, done } = packet;
    if (typeof id !== 'string' || !id || !Number.isInteger(index) || index < 0 || typeof chunk !== 'string') {
      upload = null;
      throw new Error('图片上传数据无效');
    }
    if (index === 0) {
      upload = { id, name, nextIndex: 0, size: 0, parts: [] };
    } else if (!upload || upload.id !== id || upload.nextIndex !== index) {
      return false;
    }
    const part = Buffer.from(chunk, 'base64');
    upload.size += part.length;
    upload.nextIndex = index + 1;
    if (upload.size > MAX_IMAGE_BYTES) {
      upload = null;
      throw new Error('图片文件过大，请选择 64 MB 以内的图片');
    }
    upload.parts.push(part);
    if (!done) return false;
    const finished = upload;
    upload = null;
    await store.saveImage(Buffer.concat(finished.parts), finished.name);
    return true;
  };
}

module.exports = {
  BackgroundStore,
  IMAGE_EDITS,
  MAX_IMAGE_BYTES,
  createPanelReceiver,
  normalizeBackground,
  parseBackgroundArgs,
  prepareImage,
  readScreens
};
