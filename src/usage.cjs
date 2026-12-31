'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { usageWindows } = require('./limits.cjs');
const { UsageLog } = require('./usage-log.cjs');
const { estimateUsd } = require('./usage-prices.cjs');

// Calendar days are local. A quota window, in contrast, is an exact number
// of minutes ending at the reset returned by the server.
function midnight(at, offset = 0) {
  const day = new Date(at);
  day.setDate(day.getDate() + offset);
  return day.setHours(0, 0, 0, 0);
}

function rangesFor(response, now) {
  const ranges = [{ label: '近 7 天', start: midnight(now, -6), end: null }];
  for (const { long, window } of usageWindows(response)) {
    const { resetsAt, windowDurationMins } = window;
    if (!Number.isFinite(resetsAt) || !Number.isFinite(windowDurationMins)) continue;
    const end = resetsAt * 1000;
    const start = end - windowDurationMins * 60000;
    if (start <= now && now < end && windowDurationMins <= 366 * 1440) {
      ranges.push({ label: long, start, end });
    }
  }
  return ranges;
}

// Only the optional, user-facing thread name. Never use a first message as a title.
async function taskNames(home) {
  const names = new Map();
  try {
    const data = await fs.promises.readFile(path.join(home, 'session_index.jsonl'), {
      flag: fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW, encoding: 'utf8'
    });
    for (const line of data.split('\n')) {
      if (!line) continue;
      try {
        const { id, thread_name: name } = JSON.parse(line);
        if (typeof id === 'string' && typeof name === 'string') names.set(id, name.trim().slice(0, 160));
      } catch { /* Allow a write in progress. */ }
    }
  } catch { /* Older clients may have no title index. */ }
  return names;
}

function summary(start, until) {
  // Equal time slices of the elapsed range, never showing future hours as zero.
  const trend = Array.from({ length: 12 }, () => ({ tokens: 0, usd: 0, unpriced: 0 }));
  return { start, until, trend, tokens: 0, input: 0, cached: 0, output: 0, reasoning: 0, usd: 0, unpriced: 0,
    tasks: new Map(), models: new Map() };
}

function addRow(map, key, tokens, usd) {
  let row = map.get(key);
  if (!row) map.set(key, row = { label: key, tokens: 0, usd: 0, unpriced: 0 });
  row.tokens += tokens;
  row.usd += usd ?? 0;
  if (usd === null) row.unpriced += tokens;
}

function add(bucket, id, event, usd) {
  const tokens = event.input + event.output;
  const index = Math.floor((event.at - bucket.start) * bucket.trend.length / Math.max(1, bucket.until - bucket.start));
  const slice = bucket.trend[Math.min(index, bucket.trend.length - 1)];
  for (const target of [bucket, slice]) {
    target.tokens += tokens;
    target.usd += usd ?? 0;
    if (usd === null) target.unpriced += tokens;
  }
  bucket.input += event.input;
  bucket.cached += event.cached;
  bucket.output += event.output;
  bucket.reasoning += event.reasoning;
  if (usd !== null && event.serviceTier === 'fast') bucket.hasFast = true;
  if (usd !== null && event.serviceTier === 'ultrafast') bucket.hasUltrafast = true;
  addRow(bucket.tasks, id, tokens, usd);
  addRow(bucket.models, event.model || '未知模型', tokens, usd);
}

function finish(bucket, names) {
  const rank = (a, b) => b.tokens - a.tokens || a.label.localeCompare(b.label);
  bucket.tasks = [...bucket.tasks.values()].sort(rank);
  bucket.models = [...bucket.models.values()].sort(rank);
  for (const task of bucket.tasks) task.label = names.get(task.label) || `任务 · ${task.label.slice(-8)}`;
  return bucket;
}

function summarizeUsage({ sessions, partial }, names, accountId, ranges, now) {
  const periods = ranges.map(({ start, end, label }) => {
    const days = new Map();
    for (let day = midnight(now); day >= midnight(start); day = midnight(day, -1)) {
      days.set(day, summary(Math.max(start, day), Math.min(now, midnight(day, 1))));
    }
    return { ...summary(start, now), end, label, days };
  });
  for (const session of sessions) {
    // Never mix another account's sessions into a signed-in user's report.
    if ((session.accountId || null) !== (accountId || null)) {
      if (!session.accountId || !accountId) partial = true;
      continue;
    }
    for (const event of session.events) {
      if (event.at > now) continue;
      const day = midnight(event.at);
      const usd = estimateUsd(event.model, event);
      for (const period of periods) {
        if (event.at < period.start) continue;
        add(period, session.id, event, usd);
        add(period.days.get(day), session.id, event, usd);
      }
    }
  }
  for (const period of periods) {
    period.days = [...period.days.values()].map(day => finish(day, names));
    finish(period, names);
  }
  // The desktop renderer may override the system zone. Use the same zone
  // for labels as the agent used for local midnights and quota reset times.
  return { periods, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, partial, unscoped: !accountId };
}

// Opening the usage panel starts a scan. Windows sharing a quota snapshot share one
// promise. Later scans reuse parsed records, never raw lines or message text.
function createUsageReader(home) {
  const log = new UsageLog(home);
  let previous;
  let pending;
  return (response, now) => {
    if (pending && previous === response) return pending;
    previous = response;
    const ranges = rangesFor(response, now);
    const since = Math.min(...ranges.map(range => range.start));
    pending = Promise.all([log.read(since), taskNames(home)])
      .then(([records, names]) => summarizeUsage(records, names, response.accountId, ranges, now));
    return pending;
  };
}

module.exports = { createUsageReader, rangesFor, summarizeUsage };
