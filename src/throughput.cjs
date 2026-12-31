'use strict';
const fs = require('node:fs/promises');
const { readFileSync, writeFileSync, renameSync, unlinkSync, existsSync } = require('node:fs');
const path = require('node:path');
const { listRollouts, readFile, digest } = require('./usage-log.cjs');

const header = /"type"\s*:\s*"(session_meta|item_completed|turn_context|thread_settings_applied|task_started|token_usage_record|token_count|task_complete|turn_aborted|(?:custom_tool|function)_call(?:_output)?)"/;
const valid = n => Number.isSafeInteger(n) && n >= 0;
const { ringsideRateGroup: group } = require('./throughput.js');
const IDLE_EXPIRY_MS = 10 * 60 * 1000;
const rate = (n, time) => time >= 250 ? (1000 * n / time).toFixed(1) : null;
const activeMs = (turn, now) => (turn.pause ?? now) - turn.start - turn.wait;

// Keep each sample's original model and tier. Clip the oldest interval proportionally.
function rates(samples) {
  let tokens = 0, ms = 0;
  for (let i = samples.length - 1; i >= 0 && ms < 10000; i--) {
    const batch = samples[i];
    const part = Math.min(batch.ms, 10000 - ms);
    tokens += batch.n * part / batch.ms;
    ms += part;
  }
  const recent = samples.slice(-10);
  return { speed: rate(tokens, ms), span: ms / 1000, steps: recent.length,
    history: rate(recent.reduce((v, b) => v + b.n, 0), recent.reduce((v, b) => v + b.ms, 0)) };
}

function snapshot(state, now = Date.now(), since = 0) {
  const turn = state.turn;
  if (!turn) return null;
  const samples = state.samples.filter(b => b.key === state.key && b.start >= since);
  const adjusted = samples.filter(b => b.ms > 0);
  const end = turn.end ?? now;
  const { n = 0, ms: active = 0 } = turn.start >= since ? turn.interval.groups.get(state.key) ?? {} : {};
  const ttft = turn.ttft ?? null;
  // Recent speed spans eligible turns, even before the next output batch.
  return { ...rates(adjusted), group: state.key, n, active, ttft,
    turnId: turn.id, startedAt: turn.start, firstMessage: turn.firstMessage,
    reasoningFirst: Boolean(turn.reasoningFirst), blockedAt: turn.blockedAt,
    avg: rate(n, active),
    end: Boolean(turn.end), live: turn.end == null, seconds: Math.max(0, end - turn.start) / 1000,
    tool: (turn.wait + (turn.pause == null ? 0 : end - turn.pause)) / 1000 };
}

function recordBatch(state, at, n, key) {
  const t = state.turn;
  if (!valid(n) || !n) return;
  t.blockedAt ??= at;
  const interval = t.interval;
  const time = activeMs(t, at) - interval.origin;
  const ms = time - interval.active;
  if (ms < 0) return;
  // The rolling history may evict batches while the turn is still running.
  const sum = interval.groups.get(key) ?? { n: 0, ms: 0 };
  sum.n += n;
  sum.ms += ms;
  interval.groups.set(key, sum);
  const last = state.samples.at(-1);
  if (!ms && last?.start === t.start && last.key === key) last.n += n;
  else state.samples.push({ n, ms, key, start: t.start });
  if (!interval.n) interval.firstBatch = state.samples.at(-1);
  state.key = key;
  interval.n += n;
  interval.active = time;
  // Keep at least ten samples and ten seconds per group, bounded across models.
  if (state.samples.length > 1024) state.samples.splice(0, 128);
}

// Tool waits belong to the request. Taking a reading of its active clock
// also handles switches while one or more tools are still running.
function newInterval(turn, at) {
  const previous = turn?.interval;
  return {
    initial: !previous,
    origin: previous ? activeMs(turn, at) : 0,
    priorTokens: previous ? previous.priorTokens + previous.n : 0,
    active: 0, n: 0, groups: new Map()
  };
}

function newTurn(id, start) {
  return { id, start, wait: 0, tools: new Set(), ids: new Set(), interval: newInterval() };
}

// Reconcile only within this turn and provider. A thread counter can include
// other logins, so its first observation establishes a baseline, never a delta.
function usage(state, at, p, direct) {
  const turn = state.turn;
  const interval = turn.interval;
  const last = direct ? p.usage : p.info.last_token_usage;
  const n = last?.output_tokens;
  const key = direct
    ? group(p.model ?? state.model, p.service_tier ?? last?.service_tier ?? state.tier)
    : group(state.model, last?.service_tier ?? p.info.service_tier ?? state.tier);
  if (direct && (!valid(n) || !n)) return;
  if (direct && p.response_id) {
    if (turn.ids.has(p.response_id)) return;
    turn.ids.add(p.response_id);
  }
  // Current clients emit a second, thread-wide snapshot for the same
  // response. It can even replay the previous turn before this turn starts.
  const total = direct ? p.turn_token_usage?.output_tokens : p.info.total_token_usage?.output_tokens;
  if (direct && valid(total)) {
    // Provider counters may restart or continue across the switch.
    if (!interval.authoritative && total === n) interval.priorTokens = 0;
    const localTotal = total - interval.priorTokens;
    if (!interval.authoritative && interval.n && localTotal === n) {
      state.samples = state.samples.filter(sample => sample.start !== turn.start);
      interval.groups.clear();
      interval.n = interval.active = 0;
      interval.firstBatch = null;
      turn.blockedAt = turn.firstTool;
    }
    interval.authoritative = true;
    recordBatch(state, at, Math.min(n, localTotal - interval.n), key);
    return;
  }
  if (!direct && interval.authoritative) return;

  // Legacy streams: reconcile partial records against the last complete
  // observation. Without a baseline, pair adjacent equal opposite records.
  const previous = interval.pending;
  const paired = previous && previous.direct !== direct && previous.n === n && previous.key === key;
  let added = paired ? 0 : n;
  const complete = !direct && valid(total);
  if (complete && interval.baseline && total >= interval.baseline.total) {
    added = total - interval.baseline.total - (interval.n - interval.baseline.n);
  }
  const before = interval.n;
  recordBatch(state, at, added, key);
  interval.pending = interval.n > before ? { direct, n, key } : null;
  if (complete) interval.baseline = { total, n: interval.n };
}

function consume(state, record) {
  const p = record.payload, at = Date.parse(record.timestamp);
  if (!p || !Number.isFinite(at)) return;
  if (record.type === 'session_meta') {
    if (state.thread) return;
    state.thread = p.id ?? p.session_id;
    state.account = p.creator_account_id ?? null;
    state.provider = p.model_provider ?? null;
    state.child = Boolean(p.source?.subagent || p.forked_from_id || p.subagent_history_start_ordinal);
    state.skip = p.subagent_history_start_ordinal ?? 0;
    state.defaultTier = state.tier = p.service_tier ?? p.thread_settings?.service_tier;
    return;
  }
  if ((record.ordinal ?? state.lines - 1) < state.skip) return;
  // Forks can include parent usage without a history ordinal. Reject it
  // before updating counters, but keep older records without a thread ID.
  if (state.thread && p.thread_id && p.thread_id !== state.thread) return;
  const kind = p.type;
  if (kind !== 'task_started' && p.turn_id && state.turn?.id && p.turn_id !== state.turn.id) return;
  if (record.type === 'turn_context' || kind === 'thread_settings_applied') {
    const settings = p.thread_settings ?? p;
    if (settings.model_provider_id && settings.model_provider_id !== state.provider) {
      state.samples = [];
      const switching = state.provider != null;
      state.provider = settings.model_provider_id;
      const turn = state.turn;
      if (turn?.end != null) state.turn = null;
      else if (turn && (turn.interval.n || (switching && at > turn.start))) {
        turn.interval = newInterval(turn, at);
      }
    }
    state.model = settings.model ?? state.model;
    if (kind === 'thread_settings_applied' && settings.service_tier !== undefined)
      state.defaultTier = settings.service_tier;
    state.tier = settings.service_tier ?? state.defaultTier;
    // A picker change describes the next request, not the last measured one.
    if (!state.turn?.interval.n) state.key = group(state.model, state.tier);
    return;
  }
  if (kind === 'task_started') {
    const old = state.turn;
    if (old && at - (old.end ?? old.start) > IDLE_EXPIRY_MS) state.samples = [];
    state.key = group(state.model, state.tier);
    state.turn = newTurn(p.turn_id, at);
    return;
  }
  const t = state.turn;
  // Remember even snapshots that arrive after completion or a direct usage
  // record. Across turns compare for equality only, never subtract totals.
  if (kind === 'token_count') {
    const total = p.info?.total_token_usage?.output_tokens;
    if (valid(total)) {
      if (total === state.lastSnapshotTotal && !t?.interval.n) return;
      state.lastSnapshotTotal = total;
    }
  }
  if (!t || t.end != null) return;
  // Only the first model response is a TTFT candidate. A later follow-up after
  // a tool or an earlier usage batch cannot establish the start of decoding.
  if (kind === 'item_completed') {
    if (t.firstMessage != null || t.blockedAt != null) return;
    const type = p.item?.type;
    if (type === 'Reasoning') t.reasoningFirst = true;
    if (type === 'AgentMessage' && valid(p.started_at_ms) && p.started_at_ms >= t.start && p.started_at_ms <= at) {
      t.firstMessage = p.started_at_ms;
    }
    return;
  }
  if (kind === 'function_call' || kind === 'custom_tool_call') {
    t.firstTool ??= at;
    t.blockedAt ??= at;
    if (!t.tools.size) t.pause = at;
    t.tools.add(p.call_id);
  } else if (kind === 'function_call_output' || kind === 'custom_tool_call_output') {
    if (t.tools.delete(p.call_id) && !t.tools.size) {
      t.wait += at - t.pause;
      t.pause = null;
    }
  } else if (record.type === 'token_usage_record' || (kind === 'token_count' && p.info)) {
    usage(state, at, p, record.type === 'token_usage_record');
  } else if (kind === 'task_complete' || kind === 'turn_aborted') {
    t.end = at;
    if (valid(p.time_to_first_token_ms)) t.ttft = p.time_to_first_token_ms;
    // TTFT arrives on completion. Adjust the first interval only, never tool time.
    const first = t.interval.firstBatch;
    if (first && t.ttft && t.interval.initial) {
      const delay = Math.min(first.ms, t.ttft);
      first.ms -= delay;
      t.interval.groups.get(first.key).ms -= delay;
    }
  }
}

const parser = {
  header,
  init: cached => cached ? structuredClone(cached) :
    { samples: [], lines: 0, skip: 0, tier: 'standard', key: group(null, null) },
  line(state, line) {
    if (!line.length) return;
    state.lines++;
    if (!header.test(line.toString('latin1', 0, 256))) return;
    if (state.lines === 1 && line.length <= 1024 * 1024) state.header = { size: line.length, hash: digest(line) };
    // Large tool outputs may be truncated by the stream reader. The call ID precedes output.
    const prefix = line.toString('utf8', 0, 1024);
    // Skip unrelated item records. Read the two timing fields from the
    // envelope only, without decoding the message or reasoning body.
    if (/"type"\s*:\s*"item_completed"/.test(prefix)) {
      const type = /"item"\s*:\s*\{\s*"type"\s*:\s*"(AgentMessage|Reasoning)"/.exec(prefix)?.[1];
      const turn = /"turn_id"\s*:\s*"([^"]+)"/.exec(prefix)?.[1];
      if (!type || !turn || turn !== state.turn?.id) return;
      const tail = line.toString('latin1', Math.max(0, line.length - 256));
      const timing = /"started_at_ms"\s*:\s*(\d+)\s*,\s*"completed_at_ms"\s*:\s*\d+\s*\}\s*\}\s*$/.exec(tail);
      const timestamp = /"timestamp"\s*:\s*"([^"]+)"/.exec(prefix)?.[1];
      consume(state, { timestamp, payload: { type: 'item_completed', item: { type },
        turn_id: turn, started_at_ms: timing ? Number(timing[1]) : null } });
      return;
    }
    // The stream reader may cut a large output inside an escape sequence.
    // Read only the envelope, allowing fields such as id before call_id.
    const result = /"type"\s*:\s*"((?:custom_tool|function)_call_output)"/.exec(prefix);
    if (result) {
      const envelope = prefix.split(/"output"\s*:/, 1)[0];
      const id = /"call_id"\s*:\s*"([^"\\]+)"/.exec(envelope);
      if (id) {
        const timestamp = /"timestamp"\s*:\s*"([^"]+)"/.exec(envelope)?.[1];
        consume(state, { timestamp, payload: { type: result[1], call_id: id[1] } });
        return;
      }
    }
    let record;
    try { record = JSON.parse(line.toString()); } catch { return; }
    consume(state, record);
  }
};

function createReader(home) {
  const paths = new Map(), cache = new Map();
  const misses = new Map();
  let nextIndex = 0, expires = 0;
  const parentTimes = new Map();
  async function load(id) {
    if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id)) return null;
    const cachedPath = paths.get(id);
    const dir = cachedPath && path.dirname(cachedPath);
    const changed = dir && parentTimes.get(id) !== (await fs.stat(dir).catch(() => null))?.mtimeMs;
    if (changed || Date.now() >= expires || (!cachedPath && Date.now() >= nextIndex)) {
      if (Date.now() < (misses.get(id)?.until ?? 0)) return null;
      nextIndex = Date.now() + 1000;
      const { files } = await listRollouts(home, ['sessions']);
      expires = Date.now() + 15000;
      paths.clear();
      for (const file of files.sort()) {
        const match = /-([0-9a-f-]{36})\.jsonl(?:\.zst)?$/i.exec(file);
        if (!match) continue;
        const previous = paths.get(match[1]);
        if (previous && (await fs.lstat(previous).catch(() => null))?.mtimeMs >
            (await fs.lstat(file).catch(() => null))?.mtimeMs) continue;
        paths.set(match[1], file);
      }
      if (paths.has(id)) misses.delete(id);
      if (!paths.has(id)) {
        const delay = Math.min(30000, (misses.get(id)?.delay ?? 500) * 2);
        if (misses.size >= 32) misses.delete(misses.keys().next().value);
        misses.set(id, { delay, until: Date.now() + delay });
      }
    }
    const file = paths.get(id);
    if (!file) return null;
    try {
      parentTimes.set(id, (await fs.stat(path.dirname(file))).mtimeMs);
      const stat = await fs.lstat(file);
      if (!stat.isFile() || !stat.size) return null;
      const data = await readFile(file, stat, cache.get(file), parser);
      if (data.thread !== id) return null;
      if (cache.size >= 16 && !cache.has(file)) cache.delete(cache.keys().next().value);
      cache.set(file, data);
      return data;
    } catch {
      paths.delete(id);
      cache.delete(file);
      return null;
    }
  }
  return async function read(id, account, since = 0, confirmed = Infinity) {
    const state = await load(id);
    if (!state?.turn || Boolean(state.account) !== Boolean(account)) return null;
    const reused = state.account !== (account ?? null);
    if (reused && (state.child || !state.provider)) return null;
    const cutoff = reused ? Math.max(since, confirmed) : since;
    if (state.turn.start < cutoff || state.turn.start > Date.now()) return null;
    return snapshot(state, Date.now(), cutoff);
  };
}

// Persist only the last login boundary. Never restore across account, home or
// auth-file changes, or from a clock in the future. No rollout data is stored.
function loginBoundary({ root, home, account, stamp }, { since, confirmed, restore } = {}) {
  if (!root) return { since, confirmed };
  const file = path.join(root, 'throughput-login.json');
  if (!account || !Number.isFinite(stamp) || stamp <= 0) {
    try { unlinkSync(file); } catch { /* No usable checkpoint. */ }
    return { since, confirmed };
  }
  const scope = digest(JSON.stringify([home, account, stamp]));
  if (restore) {
    try {
      const prior = JSON.parse(readFileSync(file, 'utf8'));
      if (prior.scope === scope && valid(prior.since) && valid(prior.confirmed) &&
          prior.since <= prior.confirmed && prior.confirmed <= confirmed && prior.confirmed >= stamp) {
        return { since: prior.since, confirmed: prior.confirmed };
      }
      // A different login while the agent was stopped is also a switch.
      since = confirmed;
    } catch (error) {
      if (error.code !== 'ENOENT') since = confirmed;
    }
  }
  const temp = file + '.' + process.pid;
  try {
    writeFileSync(temp, JSON.stringify({ scope, since, confirmed }), { mode: 0o600, flag: 'wx' });
    renameSync(temp, file);
  } catch {
    try { unlinkSync(temp); } catch { /* Read-only installation. */ }
  }
  return { since, confirmed };
}

// Only a transition changes the time boundary. No plan, account or provider
// identifiers are sent to the renderer. Reject turns spanning a login change.
function createMeter(home, injector, enabled, authTime = () => 0, root) {
  let generation = 0, account, reading = false, read = createReader(home);
  let since = 0, confirmed = Infinity, initial = true;
  // Keep an existing checkpoint current even while hidden. A never-enabled
  // meter must not create a checkpoint just because the client signs in.
  let tracking = Boolean(root && existsSync(path.join(root, 'throughput-login.json')));
  let ready = false;
  function reset(next, loginChanged = false) {
    ready = next !== undefined;
    generation++;
    const now = Date.now();
    // A transient reconnect is not a login change. Keep the high-water mark
    // even when switching back to the original creator without a file write.
    if (loginChanged || (ready && account !== undefined && account !== next)) {
      since = now;
      confirmed = Infinity;
      account = undefined;
      initial = false;
      loginBoundary({ root });
    }
    if (ready) {
      account = next;
      if (next && !Number.isFinite(confirmed)) confirmed = now;
      tracking ||= enabled();
      if (tracking) {
        ({ since, confirmed } = loginBoundary(
          { root, home, account, stamp: authTime() }, { since, confirmed, restore: initial }
        ));
        initial = false;
      }
    }
    read = createReader(home);
    for (const session of injector.sessions.values()) {
      session.evaluate('window.__ringsideMeter?.reset()').catch(() => {});
    }
  }
  async function poll() {
    if (reading || !enabled() || !ready) return;
    reading = true;
    const token = generation;
    const current = () => token === generation && enabled();
    try {
      await Promise.allSettled([...injector.sessions.values()].map(async session => {
        const target = (await session.evaluate('window.__ringsideMeter?.target()')).result?.value;
        if (!target?.id || !current()) return;
        const boundary = Math.max(since, authTime() ?? 0);
        const data = await read(target.id, account, boundary, confirmed);
        if (!current()) return;
        const result = data?.group === target.group ? data : null;
        await session.evaluate('window.__ringsideMeter?.render(...' + JSON.stringify([target,result]) + ')');
      }));
    } finally { reading = false; }
  }
  function syncVisibility() {
    reset(ready ? account : undefined);
  }
  return { reset, poll, syncVisibility };
}
module.exports = { parser, snapshot, createReader, createMeter };
