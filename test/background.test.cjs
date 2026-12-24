'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { afterEach, test } = require('node:test');
const {
  BackgroundStore,
  IMAGE_EDITS,
  createPanelReceiver,
  normalizeBackground,
  parseBackgroundArgs
} = require('../src/background.cjs');

const roots = [];
afterEach(() => {
  for (const root of roots.splice(0)) fs.rmSync(root, { recursive: true, force: true });
});

function harness(options = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-ringside-'));
  roots.push(root);
  const prepare = async (source, dir) => {
    if (source.includes('broken')) throw new Error(`无法读取图片：${source}`);
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `${path.basename(source)}.jpg`);
    fs.writeFileSync(file, source);
    return file;
  };
  const screen = { x: 0, y: 0, width: 1512, height: 982, image: '/wall/one' };
  const clock = { now: 1000 };
  const store = new BackgroundStore({
    root, prepare, now: () => clock.now, readScreens: async () => [screen, { ...screen, x: 1512 }], ...options
  });
  return { root, store, clock };
}

test('a config falls back to a source it can actually use', () => {
  assert.equal(normalizeBackground(null).source, 'default');
  assert.equal(normalizeBackground({ source: 'nonsense' }).source, 'default');
  assert.equal(normalizeBackground({ source: 'toString' }).source, 'default');
  assert.equal(normalizeBackground({ source: 'image' }).source, 'default');
  assert.equal(normalizeBackground({ source: 'image', image: '/a.png' }).source, 'image');
  assert.equal(normalizeBackground({ source: 'glass' }).source, 'glass');
});

test('a config from the old mode format reads as the default background', () => {
  const config = normalizeBackground({ mode: 'blur', tint: 54, blur: 40, image: '/a.png', wallpaper: '/a.png' });
  assert.equal(config.source, 'default');
  assert.equal(config.image, '/a.png');
  assert.equal(Object.hasOwn(config, 'wallpaper'), false);
});

test('numbers are clamped to whole values in range', () => {
  const config = normalizeBackground({ transparency: 140.4, blur: -3, zoom: 1, brightness: 999, x: 33.6 });
  assert.equal(config.transparency, 100);
  assert.equal(config.blur, 0);
  assert.equal(config.zoom, 10);
  assert.equal(config.brightness, 200);
  assert.equal(config.x, 34);
  assert.equal(normalizeBackground({ transparency: '12' }).transparency, 45);
});

test('an unknown layout falls back to cover', () => {
  assert.equal(normalizeBackground({ layout: 'contain' }).layout, 'contain');
  assert.equal(normalizeBackground({ layout: 'sideways' }).layout, 'cover');
});

test('a crop stays inside the picture and a useless one is dropped', () => {
  assert.deepEqual(normalizeBackground({ crop: { x: 0.1, y: 0.2, w: 0.5, h: 0.5 } }).crop, { x: 0.1, y: 0.2, w: 0.5, h: 0.5 });
  assert.deepEqual(normalizeBackground({ crop: { x: 0.8, y: -1, w: 0.5, h: 0.5 } }).crop, { x: 0.8, y: 0, w: 0.2, h: 0.5 });
  assert.equal(normalizeBackground({ crop: { x: 0, y: 0, w: 1, h: 1 } }).crop, null);
  assert.equal(normalizeBackground({ crop: { x: 0, y: 0, w: 0.01, h: 1 } }).crop, null);
  assert.equal(normalizeBackground({ crop: { x: 'a', y: 0, w: 1, h: 1 } }).crop, null);
  assert.equal(normalizeBackground({ crop: null }).crop, null);
});

test('CLI arguments become only the changes that were asked for', () => {
  assert.deepEqual(parseBackgroundArgs(['glass']), { source: 'glass' });
  assert.deepEqual(parseBackgroundArgs(['--transparency', '40', '--blur', '6']), { transparency: 40, blur: 6 });
  assert.equal(parseBackgroundArgs(['image', 'a.png']).image, path.resolve('a.png'));
  assert.deepEqual(parseBackgroundArgs(['image']), { source: 'image' });
  assert.equal(parseBackgroundArgs(['image', '--zoom', '150', 'a.png']).zoom, 150);
  assert.equal(parseBackgroundArgs(['--layout', 'tile']).layout, 'tile');
  assert.deepEqual(parseBackgroundArgs(['--crop', '10,20,50,50']).crop, { x: 0.1, y: 0.2, w: 0.5, h: 0.5 });
  assert.equal(parseBackgroundArgs(['--crop', 'none']).crop, null);
});

test('bad CLI arguments are refused', () => {
  assert.throws(() => parseBackgroundArgs(['sparkles']), /未知来源/);
  assert.throws(() => parseBackgroundArgs(['glass', 'a.png']), /多余的参数：a\.png/);
  assert.throws(() => parseBackgroundArgs(['image', 'a.png', 'b.png']), /多余的参数：b\.png/);
  assert.throws(() => parseBackgroundArgs(['--blur']), /缺少参数/);
  assert.throws(() => parseBackgroundArgs(['--blur', 'lots']), /数字/);
  assert.throws(() => parseBackgroundArgs(['--opacity', '3']), /未知参数/);
  assert.throws(() => parseBackgroundArgs(['--layout', 'sideways']), /未知布局/);
  assert.throws(() => parseBackgroundArgs(['--crop', '1,2']), /--crop/);
});

test('a saved background survives a new store', async () => {
  const { root, store } = harness();
  await store.commit({ source: 'image', image: '/pictures/good', transparency: 42, layout: 'contain' });
  const reopened = new BackgroundStore({ root });
  assert.equal(reopened.config.source, 'image');
  assert.equal(reopened.config.transparency, 42);
  assert.equal(reopened.config.layout, 'contain');
});

test('a corrupt file reads as the default background', () => {
  const { root } = harness();
  fs.writeFileSync(path.join(root, 'background.json'), '{');
  assert.equal(new BackgroundStore({ root }).config.source, 'default');
});

test('effects stay when the source changes', async () => {
  const { store } = harness();
  await store.commit({ source: 'image', image: '/pictures/good', transparency: 70, blur: 12 });
  const config = await store.commit({ source: 'wallpaper' });
  assert.equal(config.transparency, 70);
  assert.equal(config.blur, 12);
  assert.equal(config.image, '/pictures/good');
});

test('a new picture starts over but keeps the effects', async () => {
  const { store } = harness();
  await store.commit({ source: 'image', image: '/pictures/one', transparency: 70, blur: 12 });
  await store.commit({ zoom: 200, x: 10, layout: 'tile', crop: { x: 0, y: 0, w: 0.5, h: 0.5 }, brightness: 150 });
  const config = await store.commit({ image: '/pictures/two' });
  for (const [key, value] of Object.entries(IMAGE_EDITS)) assert.deepEqual(config[key], value, key);
  assert.equal(config.transparency, 70);
  assert.equal(config.blur, 12);
});

test('a new picture does not stay hidden behind full transparency', async () => {
  const { store } = harness();
  await store.commit({ source: 'image', image: '/pictures/one', transparency: 100 });
  assert.equal((await store.commit({ image: '/pictures/two' })).transparency, 45);
});

test('switching to a picture source brings it back into view', async () => {
  const { store } = harness();
  await store.commit({ source: 'glass', transparency: 100 });
  assert.equal((await store.commit({ source: 'wallpaper' })).transparency, 45);
  await store.commit({ source: 'glass', transparency: 96 });
  await store.commit({ image: '/pictures/one', source: 'default' });
  assert.equal(store.config.transparency, 45);
});

test('a high transparency that still shows the picture is kept', async () => {
  const { store } = harness();
  await store.commit({ source: 'image', image: '/pictures/one', transparency: 94 });
  assert.equal((await store.commit({ image: '/pictures/two' })).transparency, 94);
});

test('an explicit transparency is always respected', async () => {
  const { store } = harness();
  await store.commit({ source: 'image', image: '/pictures/one', transparency: 100 });
  assert.equal(store.config.transparency, 100);
  assert.equal((await store.commit({ transparency: 100 })).transparency, 100);
  assert.equal((await store.commit({ image: '/pictures/two', transparency: 100 })).transparency, 100);
});

test('glass keeps full transparency', async () => {
  const { store } = harness();
  await store.commit({ source: 'wallpaper', transparency: 100 });
  assert.equal((await store.commit({ source: 'glass' })).transparency, 100);
});

test('edits sent with a new picture win over the reset', async () => {
  const { store } = harness();
  await store.commit({ source: 'image', image: '/pictures/one', zoom: 200 });
  const config = await store.commit({ image: '/pictures/two', zoom: 150 });
  assert.equal(config.zoom, 150);
});

test('sending the same picture again keeps its edits', async () => {
  const { store } = harness();
  await store.commit({ source: 'image', image: '/pictures/one', zoom: 200 });
  assert.equal((await store.commit({ image: '/pictures/one' })).zoom, 200);
});

test('choosing the image source without a picture is refused', async () => {
  const { store } = harness();
  await assert.rejects(store.commit({ source: 'image' }), /请先选择图片/);
  assert.equal(store.config.source, 'default');
});

test('a bad image leaves the working background alone', async () => {
  const { store } = harness();
  await store.commit({ source: 'image', image: '/pictures/good', zoom: 150 });
  await assert.rejects(store.commit({ image: '/pictures/broken' }), /无法读取图片/);
  assert.equal(store.config.image, '/pictures/good');
  assert.equal(store.read().zoom, 150);
});

test('only config fields can be set from a message', async () => {
  const { store } = harness();
  const message = JSON.parse('{"source":"glass","extra":"x","__proto__":{"transparency":3}}');
  const config = await store.commit(message);
  assert.equal(Object.hasOwn(config, 'extra'), false);
  assert.notEqual(config.transparency, 3);
});

test('the default source loads no images and reads no screens', async () => {
  let reads = 0;
  const { store } = harness({ readScreens: async () => { reads++; return []; } });
  const { payload, files } = await store.rebuild();
  assert.equal(payload.config.source, 'default');
  assert.deepEqual(files, {});
  assert.equal(reads, 0);
});

test('a picture fills the window and never reads the screens', async () => {
  let reads = 0;
  const { store } = harness({ readScreens: async () => { reads++; return []; } });
  await store.commit({ source: 'image', image: '/pictures/mine' });
  const { payload, files } = await store.rebuild();
  assert.equal(payload.image, 'mine');
  assert.deepEqual(payload.screens, []);
  assert.deepEqual(Object.keys(files), ['mine']);
  assert.equal(reads, 0);
});

test('two screens sharing a wallpaper share one image', async () => {
  const { store } = harness();
  await store.commit({ source: 'wallpaper' });
  const { payload, files } = await store.rebuild();
  assert.deepEqual(payload.screens.map(screen => screen.image), ['one', 'one']);
  assert.deepEqual(Object.keys(files), ['one']);
  assert.equal(payload.error, null);
});

test('a missing wallpaper is reported instead of hidden', async () => {
  const { store } = harness({ readScreens: async () => [{ x: 0, y: 0, width: 10, height: 10, image: null }] });
  await store.commit({ source: 'wallpaper' });
  assert.match((await store.rebuild()).payload.error, /壁纸/);
});

test('unreadable screens are reported instead of crashing the agent', async () => {
  const { store } = harness({ readScreens: async () => { throw new Error('no bridge'); } });
  await store.commit({ source: 'glass' });
  assert.match((await store.rebuild()).payload.error, /壁纸/);
});

test('a moved image is reported instead of crashing the agent', async () => {
  const { store } = harness();
  await store.commit({ source: 'image', image: '/pictures/good' });
  store.config = { ...store.config, image: '/pictures/broken' };
  const { payload } = await store.rebuild();
  assert.match(payload.error, /无法读取图片/);
  assert.equal(payload.image, null);
});

test('old images are cleaned up', async () => {
  const { store } = harness();
  await store.commit({ source: 'image', image: '/pictures/first' });
  await store.rebuild();
  assert.deepEqual(fs.readdirSync(store.dir), ['first.jpg']);
  await store.commit({ image: '/pictures/second' });
  const { payload } = await store.rebuild();
  assert.deepEqual(fs.readdirSync(store.dir), ['second.jpg']);
  assert.equal(payload.image, 'second');
});

test('refresh stays quiet until something changes', async () => {
  const { store, clock } = harness();
  assert.ok(await store.refresh());
  assert.equal(await store.refresh(), null);
  await store.commit({ source: 'wallpaper' });
  assert.ok(await store.rebuild());
  assert.equal(await store.refresh(), null);
  clock.now += 60000;
  assert.equal(await store.refresh(), null, 'the same wallpaper needs no update');
});

test('refresh notices a wallpaper change once the interval passes', async () => {
  let image = '/wall/one';
  const { store, clock } = harness({ readScreens: async () => [{ x: 0, y: 0, width: 10, height: 10, image }] });
  await store.commit({ source: 'wallpaper' });
  await store.rebuild();
  image = '/wall/two';
  assert.equal(await store.refresh(), null, 'not due yet');
  clock.now += 60000;
  assert.equal((await store.refresh()).payload.screens[0].image, 'two');
});

test('refresh picks up a file written by the CLI', async () => {
  const { root, store } = harness();
  await store.rebuild();
  const cli = new BackgroundStore({ root });
  await cli.commit({ source: 'glass', transparency: 11 });
  fs.utimesSync(cli.file, new Date(), new Date(Date.now() + 5000));
  const { payload } = await store.refresh();
  assert.equal(payload.config.transparency, 11);
});

test('uploaded pictures live inside user-images, clean up old picks and keep seeded defaults', async () => {
  const { root, store } = harness();
  fs.mkdirSync(store.userDir, { recursive: true });
  const seeded = path.join(store.userDir, 'default-background.png');
  fs.writeFileSync(seeded, 'seed');

  const first = await store.saveImage(Buffer.from('first-image-bytes'), 'wallhaven-one.PNG');
  assert.equal(first.source, 'image');
  assert.equal(path.dirname(first.image), store.userDir);
  assert.match(path.basename(first.image), /^picked-[0-9a-f]{16}\.png$/);
  assert.equal(fs.existsSync(first.image), true);

  await store.commit({ zoom: 180 });
  const same = await store.saveImage(Buffer.from('first-image-bytes'), 'wallhaven-one.png');
  assert.equal(same.image, first.image);
  assert.equal(same.zoom, 180);

  const second = await store.saveImage(Buffer.from('second-image-bytes'), 'photo.webp');
  assert.notEqual(second.image, first.image);
  assert.equal(second.zoom, 100);
  assert.equal(fs.existsSync(first.image), false);
  assert.equal(fs.existsSync(second.image), true);
  assert.equal(fs.existsSync(seeded), true);
});

test('a stale panel edit keeps the picture most recently imported by the CLI', async () => {
  const { root, store } = harness();
  const first = await store.saveImage(Buffer.from('first'), 'one.png');
  const cli = new BackgroundStore({ root, prepare: store.prepare });
  const second = await cli.saveImage(Buffer.from('second'), 'two.jpg', { zoom: 130 });
  assert.equal(store.config.image, first.image);
  await store.commit({ taskTabs: { mode: 'always' } });
  assert.equal(store.read().image, second.image);
  assert.equal(store.config.zoom, 130);
  assert.equal(fs.readFileSync(second.image, 'utf8'), 'second');
});

test('a panel edit during image preparation preserves the import and survives its commit', async () => {
  const { root, store } = harness();
  await store.saveImage(Buffer.from('old'), 'old.png');
  const other = path.join(store.userDir, 'picked-vacation.png');
  fs.writeFileSync(other, 'unrelated');
  const cli = new BackgroundStore({ root, prepare: async (source, dir) => {
    const temp = path.join(dir, 'new.jpg.123.tmp');
    fs.writeFileSync(temp, 'converting');
    await store.commit({ blur: 15 });
    await store.rebuild();
    assert.equal(fs.readFileSync(temp, 'utf8'), 'converting');
    assert.equal(fs.readFileSync(source, 'utf8'), 'new');
    return store.prepare(source, dir);
  } });
  const config = await cli.saveImage(Buffer.from('new'), 'new.png');
  assert.equal(config.blur, 15);
  assert.equal(fs.readFileSync(other, 'utf8'), 'unrelated');
});

test('a cleanup failure cannot roll back or delete the newly saved picture', async () => {
  const { store } = harness();
  const old = await store.saveImage(Buffer.from('old'), 'old.png');
  fs.unlinkSync(old.image);
  fs.mkdirSync(old.image);
  const next = await store.saveImage(Buffer.from('new'), 'new.png');
  assert.equal(store.read().image, next.image);
  assert.equal(fs.readFileSync(next.image, 'utf8'), 'new');
  assert.equal(fs.statSync(old.image).isDirectory(), true);
});

test('a broken uploaded picture removes its staged file and preserves the active background', async () => {
  const { store } = harness({
    prepare: async (source, dir) => {
      const content = fs.existsSync(source) ? fs.readFileSync(source, 'utf8') : source;
      if (content.includes('corrupt')) throw new Error(`无法读取图片：${source}`);
      fs.mkdirSync(dir, { recursive: true });
      const file = path.join(dir, `${path.basename(source)}.jpg`);
      fs.writeFileSync(file, content);
      return file;
    }
  });
  const good = await store.saveImage(Buffer.from('valid-bytes'), 'good.png');
  await assert.rejects(store.saveImage(Buffer.from('corrupt-bytes'), '/Users/test/Documents/bad.png'), /无法读取图片：bad\.png/);
  assert.equal(store.config.image, good.image);
  assert.deepEqual(fs.readdirSync(store.userDir), [path.basename(good.image)]);
});

test('CLI file import copies an external image into user-images with requested adjustments', async () => {
  const { root, store } = harness();
  const external = path.join(root, 'external-photo.jpg');
  fs.writeFileSync(external, 'jpeg-bytes');
  const config = await store.importImageFile(external, { source: 'image', image: external, transparency: 30, zoom: 125 });
  assert.equal(path.dirname(config.image), store.userDir);
  assert.equal(config.transparency, 30);
  assert.equal(config.zoom, 125);
  fs.rmSync(external);
  const { payload } = await store.rebuild();
  assert.equal(payload.error, null);
  assert.ok(payload.image);
});

test('panel receiver reassembles multi-chunk uploads and ignores orphaned chunks', async () => {
  const { store } = harness();
  const receive = createPanelReceiver(store);
  const partA = Buffer.from('hello-picture-');
  const partB = Buffer.from('world-bytes');

  assert.equal(await receive({ upload: { id: 'orphan', name: 'x.png', index: 1, chunk: partA.toString('base64'), done: true } }), false);
  assert.equal(await receive({ upload: { id: 'u1', name: 'pic.png', index: 0, chunk: partA.toString('base64'), done: false } }), false);
  assert.equal(await receive({ upload: { id: 'u1', name: 'pic.png', index: 1, chunk: partB.toString('base64'), done: true } }), true);
  assert.equal(store.config.source, 'image');
  assert.deepEqual(fs.readFileSync(store.config.image), Buffer.concat([partA, partB]));
});

test('task tab preferences survive background changes without storing project or task text', async () => {
  const { store, root } = harness();
  const receive = createPanelReceiver(store);
  const key = '40c00daa32ee092f';
  await store.commit({ source: 'glass', transparency: 37 });
  await receive({ taskTabs: { mode: 'active', pinned: [key, '/private/app', key, 1], title: 'task title' } });
  assert.equal(store.config.source, 'glass');
  assert.equal(store.config.transparency, 37);
  await store.commit({ source: 'default' });
  const reopened = new BackgroundStore({ root });
  assert.deepEqual(reopened.config.taskTabs, { mode: 'active', pinned: [key] });
  assert.equal(normalizeBackground({ taskTabs: { mode: 'other' } }).taskTabs, undefined);
  assert.equal(normalizeBackground({ taskTabs: { mode: 'off' } }).taskTabs.mode, 'off');
});

test('automatic effort requires a boolean opt-in and persists separately from background and tab settings', async () => {
  const { store, root } = harness();
  const receive = createPanelReceiver(store);
  assert.equal(store.config.autoEffort, undefined);
  for (const value of ['true', 1, { prompt: 'private draft' }]) {
    await receive({ autoEffort: value });
    assert.equal(store.config.autoEffort, undefined);
  }
  await store.commit({ source: 'glass', transparency: 37, taskTabs: { mode: 'off' } });
  const before = await store.rebuild();
  await receive({ autoEffort: true, prompt: 'private draft' });
  const { payload } = await store.rebuild();
  assert.notEqual(payload.key, before.payload.key);
  assert.deepEqual(payload.config, { ...before.payload.config, autoEffort: true,
    effortMin: 'low', effortMax: 'xhigh', effortJudge: '' });
  await store.commit({ source: 'default' });
  assert.equal(new BackgroundStore({ root }).config.autoEffort, true);
  await receive({ autoEffort: false });
  assert.equal(new BackgroundStore({ root }).config.autoEffort, false);
});

test('the effort range follows the bound being changed and allows a fixed level', async () => {
  const { store } = harness();
  const receive = createPanelReceiver(store);
  const bounds = () => [store.config.effortMin, store.config.effortMax];
  await receive({ autoEffort: true, effortMin: 'medium', effortMax: 'high' });
  assert.deepEqual(bounds(), ['medium', 'high']);
  await receive({ effortMin: 'max' });
  assert.deepEqual(bounds(), ['max', 'max']);
  await receive({ effortMax: 'ultra' });
  assert.deepEqual(bounds(), ['max', 'ultra']);
  await receive({ effortMax: 'medium' });
  assert.deepEqual(bounds(), ['medium', 'medium']);
  await receive({ effortMin: 'xhigh', effortMax: 'high' });
  assert.deepEqual(bounds(), ['high', 'high']);
  await receive({ effortMin: 'unknown', effortMax: 5 });
  assert.deepEqual(bounds(), ['low', 'xhigh']);
});

test('judging model and range survive switching off and reloading without saving draft or status', async () => {
  const { store, root } = harness();
  const receive = createPanelReceiver(store);
  const settings = { effortMin: 'high', effortMax: 'ultra', effortJudge: 'gpt-6.2-sol' };
  await receive({ autoEffort: true, ...settings, draft: 'private draft', effortStatus: 'private status' });
  await receive({ autoEffort: false });
  await store.commit({ source: 'glass' });
  const reopened = new BackgroundStore({ root });
  assert.deepEqual(reopened.config, { ...normalizeBackground({ source: 'glass' }), ...settings, autoEffort: false });
  assert.doesNotMatch(fs.readFileSync(store.file, 'utf8'), /private/);
  assert.equal((await reopened.commit({ effortJudge: '' })).effortJudge, '');
});

test('malformed effort preferences cannot enable automatic selection or pass text as a model ID', () => {
  for (const effortJudge of [null, 7, ['gpt-6.2-sol'], '/tmp/file', 'private draft', 'id\n', 'a'.repeat(129)]) {
    const config = normalizeBackground({ autoEffort: 'true', effortMin: 'low', effortJudge });
    assert.equal(config.autoEffort, false);
    assert.equal(config.effortJudge, '');
  }
});

test('model and speed choices are opt-in and survive changing the master switch and background', async () => {
  const { store, root } = harness();
  const receive = createPanelReceiver(store);
  await receive({ autoEffort: true, effortJudge: 'gpt-6.2-sol', effortMin: 'medium' });
  const initial = store.config;
  const execution = {
    autoModel: true, simpleModel: 'gpt-6.2-sol', regularModel: 'gpt-6.3-astra', complexModel: 'gpt-6-luna',
    autoSpeed: true, allowFast: true, allowUltrafast: false
  };
  for (const key of Object.keys(execution)) assert.equal(Object.hasOwn(initial, key), false);
  await receive(execution);
  await receive({ autoEffort: false });
  await store.commit({ source: 'glass' });
  const reopened = new BackgroundStore({ root });
  assert.deepEqual(reopened.config, { ...initial, ...execution, source: 'glass', autoEffort: false });
  await reopened.commit({ autoEffort: true, autoModel: false, allowFast: false });
  assert.deepEqual(store.read(), { ...initial, ...execution, source: 'glass', autoModel: false, allowFast: false });
});

test('automatic execution settings reject non-boolean flags, special models and arbitrary text', () => {
  const initial = normalizeBackground({ autoEffort: true });
  for (const id of ['gpt-cyber', 'gpt-6-DAYBREAK', 'gpt-', 'gpt-..', 'gpt-invalid/path', 'gpt-private draft',
    'other', 'gpt-' + 'x'.repeat(125), ['gpt-6-luna'], { model: 'gpt-6.2-sol' }]) {
    assert.deepEqual(normalizeBackground({
      ...initial, simpleModel: id, regularModel: id, complexModel: id,
      autoModel: 1, autoSpeed: 'true', allowFast: [], allowUltrafast: {}
    }), initial);
  }
  assert.equal(normalizeBackground({ autoSpeed: true, allowUltrafast: true }).autoEffort, undefined);
});

test('execution model bounds persist separately and clearing a bound restores the saved preferences', async () => {
  const { store, root } = harness();
  const defaults = { autoEffort: true, autoModel: true, simpleModel: 'gpt-6-luna',
    regularModel: 'gpt-6.2-sol', complexModel: 'gpt-6.3-astra', effortJudge: 'gpt-6-luna' };
  const original = await store.commit(defaults);
  const prefs = await store.commit({ modelMin: 'gpt-6.2-sol', modelMax: 'gpt-6.3-astra' });
  assert.deepEqual(new BackgroundStore({ root }).config, { ...original,
    modelMin: 'gpt-6.2-sol', modelMax: 'gpt-6.3-astra' });
  assert.equal(prefs.effortJudge, 'gpt-6-luna');
  await store.commit({ modelMax: 'gpt-6-luna' });
  assert.equal(store.config.modelMin, 'gpt-6-luna');
  await store.commit({ modelMin: 'gpt-6.2-astra' });
  assert.equal(store.config.modelMax, 'gpt-6.2-astra');
  await store.commit({ modelMax: '' });
  assert.equal(store.config.modelMax, undefined);
  assert.equal(store.config.modelMin, 'gpt-6.2-astra');
  assert.deepEqual(await store.commit({ modelMin: '' }), original);
  assert.deepEqual(await store.commit({ modelMin: 'gpt-unknown', modelMax: ['gpt-6-luna'] }), original);
});

test('hiding the quick picker persists without opting into automatic effort', async () => {
  const { store } = harness();
  await store.commit({ quickPicker: false });
  assert.equal(store.read().quickPicker, false);
  assert.equal(store.read().autoEffort, undefined);
  await store.commit({ quickPicker: true });
  assert.equal(store.read().quickPicker, undefined);
  assert.equal(normalizeBackground({ quickPicker: 'false' }).quickPicker, undefined);
});

test('the native button preference survives restarts and toggling the entire shortcut bar', async () => {
  const { store, root } = harness();
  const initial = store.read();
  const receive = createPanelReceiver(store);
  await receive({ compactModelButton: false });
  await receive({ quickPicker: false });
  const reopened = new BackgroundStore({ root });
  assert.deepEqual(reopened.config, { ...initial, quickPicker: false, compactModelButton: false });
  await reopened.commit({ quickPicker: true });
  assert.deepEqual(store.read(), { ...initial, compactModelButton: false });
  await reopened.commit({ compactModelButton: true });
  assert.deepEqual(store.read(), initial);
  assert.deepEqual(normalizeBackground({ compactModelButton: 'false' }), initial);
});

test('picker layouts persist independently of compact mode and reject unsupported values', async () => {
  const { store, root } = harness();
  const initial = await store.commit({ compactModelButton: false, quickPicker: false });
  for (const quickPickerLayout of ['scale', 'minimal', 'model']) {
    await store.commit({ quickPickerLayout });
    assert.deepEqual(new BackgroundStore({ root }).config, { ...initial, quickPickerLayout });
  }
  for (const quickPickerLayout of ['effort', 'unknown', ['scale'], false, null]) {
    assert.deepEqual(await store.commit({ quickPickerLayout }), initial);
  }
});

test('model shortcut slots persist independently and store only distinct valid IDs', async () => {
  const { store, root } = harness();
  const initial = store.read();
  const receive = createPanelReceiver(store);
  const pair = ['gpt-6.3-astra', 'gpt-6.2-astra'];
  await receive({ quickPickerModels: pair });
  await receive({ quickPicker: false, quickPickerLayout: 'minimal' });
  const reopened = new BackgroundStore({ root });
  assert.deepEqual(reopened.config, { ...initial, quickPicker: false, quickPickerLayout: 'minimal', quickPickerModels: pair });
  await reopened.commit({ quickPicker: true, quickPickerLayout: 'effort' });
  for (const [value, expected] of [
    [['', pair[1]], ['', pair[1]]],
    [[pair[0], pair[0]], [pair[0], '']],
    [['gpt-cyber', 'gpt-new-model', pair[0]], ['', 'gpt-new-model']],
    [[pair[0], 'gpt-daybreak'], [pair[0], '']]
  ]) {
    assert.deepEqual(await reopened.commit({ quickPickerModels: value }), { ...initial, quickPickerModels: expected });
  }
  for (const value of [['', ''], null, pair[0], ['invalid id', [pair[1]]]]) {
    assert.deepEqual(await reopened.commit({ quickPickerModels: value }), initial);
  }
});

test('reset forecast defaults to enabled at 40% and persists opt-out and clamped thresholds', async () => {
  const { store, root } = harness();
  const initial = store.read();
  assert.equal(Object.hasOwn(initial, 'resetForecast'), false);
  assert.equal(Object.hasOwn(initial, 'resetForecastThreshold'), false);

  await store.commit({ resetForecast: false, resetForecastThreshold: 53 });
  const saved = new BackgroundStore({ root }).config;
  assert.equal(saved.resetForecast, false);
  assert.equal(saved.resetForecastThreshold, 55);

  await store.commit({ resetForecast: true, resetForecastThreshold: 120 });
  const clampedHigh = new BackgroundStore({ root }).config;
  assert.equal(Object.hasOwn(clampedHigh, 'resetForecast'), false);
  assert.equal(clampedHigh.resetForecastThreshold, 80);

  await store.commit({ resetForecastThreshold: 5 });
  assert.equal(new BackgroundStore({ root }).config.resetForecastThreshold, 20);

  await store.commit({ resetForecastThreshold: 40 });
  assert.equal(Object.hasOwn(new BackgroundStore({ root }).config, 'resetForecastThreshold'), false);
});
