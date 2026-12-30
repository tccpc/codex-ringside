'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const zlib = require('node:zlib');
const { pipeline } = require('node:stream/promises');

const text = value => typeof value === 'string' && value.length > 0 && value.length <= 256 ? value : null;
const USAGE_HEADER = /"type"\s*:\s*"(session_meta|turn_context|thread_settings_applied|token_count)"/;
const valid = value => Number.isSafeInteger(value) && value >= 0;
const digest = line => createHash('sha256').update(line).digest('hex');

function counts(raw) {
  if (!raw) return null;
  const values = {
    input: raw.input_tokens, cached: raw.cached_input_tokens ?? 0, write: raw.cache_write_input_tokens ?? 0,
    output: raw.output_tokens, reasoning: raw.reasoning_output_tokens ?? 0
  };
  return Object.values(values).every(valid) ? values : null;
}

// Keep only the speed used for pricing. Older clients record Fast as priority.
function speed(value) {
  const tier = text(value)?.trim().toLowerCase();
  if (tier === 'fast' || tier === 'priority') return 'fast';
  return tier === 'ultrafast' ? tier : null;
}

function addUsage(state, timestamp, payload) {
  const { info } = payload;
  if (!info) return; // A rate-limit update need not include token usage.
  const total = counts(info.total_token_usage);
  const last = counts(info.last_token_usage);
  if (info.total_token_usage && !total) {
    state.partial = true;
    return;
  }
  const previous = state.total;
  state.total = total;
  // The first snapshot can include history from another file. Later snapshots
  // can repeat the exact same last_token_usage when only rate limits change.
  let usage = last ?? total;
  if (previous && total) {
    if (total.input === previous.input && total.output === previous.output) return;
    const delta = {};
    for (const key of Object.keys(total)) delta[key] = total[key] - previous[key];
    if (Object.values(delta).every(valid)) usage = delta;
    else usage = last; // Counters reset or changed shape.
  }
  const at = Date.parse(timestamp);
  if (!Number.isFinite(at) || !usage || usage.cached > usage.input || usage.reasoning > usage.output) {
    state.partial = true;
    return;
  }
  if (!usage.input && !usage.output) return;
  const event = { at, model: state.model, ...usage };
  const tier = speed(info.last_token_usage?.service_tier ?? info.service_tier ?? payload.service_tier ?? state.turnTier);
  if (tier) event.serviceTier = tier;
  state.events.push(event);
}

function parseLine(state, line) {
  if (!line.length) return;
  const lineNumber = state.lines++;
  // Check just the record header. Do not decode chat, tool or image payloads.
  const header = line.toString('latin1', 0, 256);
  if (!USAGE_HEADER.test(header)) return;
  let record;
  try { record = JSON.parse(line.toString()); } catch { state.partial = true; return; }
  // A continued rollout may begin hundreds of ordinals into a thread.
  if ((record?.ordinal ?? lineNumber) < state.skipUntil) return;
  const p = record?.payload;
  if (record?.type === 'session_meta' && !state.thread) {
    // Forks may contain the parent's session_meta after the real header.
    state.thread = text(p?.id) ?? text(p?.session_id);
    state.id = text(p?.session_id) ?? state.thread;
    state.accountId = text(p?.creator_account_id);
    state.turnTier = state.threadTier = speed(p?.service_tier ?? p?.thread_settings?.service_tier);
    if (lineNumber === 0 && state.thread) state.header = { size: line.length, hash: digest(line) };
    if (valid(p?.subagent_history_start_ordinal)) state.skipUntil = p.subagent_history_start_ordinal;
  } else if (record?.type === 'turn_context') {
    state.model = text(p?.model);
    state.turnTier = speed(p?.service_tier ?? state.threadTier);
  } else if (record?.type === 'event_msg' && p?.type === 'thread_settings_applied'
    && p.thread_settings?.service_tier !== undefined) {
    // Settings can arrive on either side of turn_context and persist across turns.
    state.turnTier = state.threadTier = speed(p.thread_settings.service_tier);
  } else if (record?.type === 'event_msg' && p?.type === 'token_count') {
    addUsage(state, record.timestamp, p);
  }
}

async function readFile(file, stat, cached, parser) {
  if (cached?.ino === stat.ino && cached.size === stat.size && cached.mtimeMs === stat.mtimeMs) return cached;
  const handle = await fs.promises.open(file, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW);
  try {
    return await readRecords(handle, file.endsWith('.zst'), stat, cached, parser);
  } finally {
    await handle.close();
  }
}

async function readRecords(handle, compressed, stat, cached, parser) {
  const consume = parser?.line ?? parseLine;
  const headerPattern = parser?.header ?? USAGE_HEADER;
  // A longer file can be a same-inode rewrite for another account. Verify
  // the complete session header on the same handle, never caching raw lines.
  let append = false;
  if (!compressed && cached?.ino === stat.ino && cached.size < stat.size && cached.complete && cached.header) {
    const { size, hash } = cached.header;
    const header = Buffer.allocUnsafe(size + 1);
    const { bytesRead } = await handle.read(header, 0, header.length, 0);
    append = bytesRead === header.length && header[size] === 10 && digest(header.subarray(0, size)) === hash;
  }
  const state = parser ? parser.init(append ? cached : null) : append ? { ...cached, events: cached.events.slice() } : {
    thread: null, id: null, accountId: null, events: [], model: null, total: null, lines: 0, skipUntil: 0, partial: false
  };
  const transforms = compressed ? [zlib.createZstdDecompress()] : [];
  const input = handle.createReadStream({
    autoClose: false, highWaterMark: 256 * 1024,
    start: append ? cached.size : 0, end: stat.size - 1
  });
  await pipeline(input, ...transforms, async chunks => {
    let pending = Buffer.alloc(0);
    for await (const chunk of chunks) {
      const bytes = pending.length ? Buffer.concat([pending, chunk]) : chunk;
      let start = 0;
      for (let end; (end = bytes.indexOf(10, start)) >= 0; start = end + 1) {
        consume(state, bytes.subarray(start, end));
      }
      // A single image/tool record can span many MB. Its header is enough to skip it.
      pending = bytes.subarray(start, start + 1024 * 1024);
      if (pending.length > 256 && !headerPattern.test(pending.toString('latin1', 0, 256))) {
        pending = pending.subarray(0, 256);
      }
    }
    state.complete = !pending.length;
    if (pending.length) consume(state, pending);
  });
  return { ...state, ino: stat.ino, size: stat.size, mtimeMs: stat.mtimeMs };
}

// One thread can span several rollouts, with an archived copy of some or
// all of a segment. Deduplicate matching events across files only. Keep
// same-sized requests at different timestamps and leave cached arrays intact.
function mergeEvents(previous, next) {
  // A resumed copy can lack the earlier settings record. Prefer the copy
  // with speed information without counting the same tokens twice.
  const key = ({ serviceTier, ...event }) => JSON.stringify(event);
  const seen = new Map(previous.map((event, index) => [key(event), index]));
  const merged = previous.slice();
  for (const event of next) {
    const index = seen.get(key(event));
    if (index === undefined) merged.push(event);
    else if (!merged[index].serviceTier && event.serviceTier) merged[index] = event;
  }
  return merged.sort((a, b) => a.at - b.at);
}

async function listRollouts(home, roots = ['sessions', 'archived_sessions']) {
  const files = [];
  let partial = false;
  // Some Node versions follow directory symlinks with recursive readdir.
  // Inspect each directory before descending, including both session roots.
  const directories = roots.map(name => path.join(home, name));
  while (directories.length) {
    const root = directories.pop();
    try {
      if (!(await fs.promises.lstat(root)).isDirectory()) continue;
      const entries = await fs.promises.readdir(root, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isDirectory()) directories.push(path.join(root, entry.name));
        else if (entry.isFile() && /\.jsonl(?:\.zst)?$/.test(entry.name)) files.push(path.join(root, entry.name));
      }
    } catch (error) {
      if (error.code !== 'ENOENT') partial = true;
    }
  }
  return { files, partial };
}

class UsageLog {
  constructor(home) {
    this.home = home;
    this.cache = new Map();
  }

  async read(sinceMs) {
    const { files, partial: incomplete } = await listRollouts(this.home);
    let partial = incomplete;
    const next = new Map();
    const threads = new Map();
    const worker = async () => {
      while (files.length) {
        const file = files.pop();
        try {
          const stat = await fs.promises.lstat(file);
          if (!stat.isFile() || !stat.size || stat.mtimeMs < sinceMs) continue;
          const state = await readFile(file, stat, this.cache.get(file));
          next.set(file, state);
          if (state.partial || (!state.id && state.events.length)) partial = true;
          if (!state.id || !state.events.length) continue;
          const key = JSON.stringify([state.accountId, state.thread]);
          const existing = threads.get(key);
          if (existing) existing.events = mergeEvents(existing.events, state.events);
          else threads.set(key, { id: state.id, accountId: state.accountId, events: state.events });
        } catch {
          // One inaccessible file, corrupt frame or runtime without Zstd must not hide the others.
          partial = true;
        }
      }
    };
    await Promise.all(Array.from({ length: 4 }, worker));
    this.cache = next;
    return { sessions: [...threads.values()], partial };
  }
}

module.exports = { UsageLog, listRollouts, readFile, digest };
