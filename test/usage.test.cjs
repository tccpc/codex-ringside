'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { createUsageReader, rangesFor, summarizeUsage } = require('../src/usage.cjs');

const quota = (minutes, end) => ({ usedPercent: 35, windowDurationMins: minutes, resetsAt: end / 1000 });
const event = (at, model = 'gpt-5') => ({ at, model, input: 100, cached: 20, output: 10, reasoning: 3 });

test('local days cross the spring DST change while a five-hour cycle lasts exactly 300 minutes', t => {
  const zone = process.env.TZ;
  process.env.TZ = 'America/Los_Angeles';
  t.after(() => {
    if (zone === undefined) delete process.env.TZ;
    else process.env.TZ = zone;
  });
  const now = Date.parse('2026-03-08T03:30:00-07:00');
  const end = Date.parse('2026-03-08T05:30:00-07:00');
  const start = Date.parse('2026-03-07T23:30:00-08:00');
  const midnight = Date.parse('2026-03-08T00:00:00-08:00');
  const ranges = rangesFor({ rateLimits: { primary: quota(300, end) } }, now);
  assert.equal(ranges[0].start, Date.parse('2026-03-02T00:00:00-08:00'));
  assert.deepEqual(ranges[1], { label: '5 小时额度', start, end });
  const events = [ranges[0].start - 1, ranges[0].start, start - 1, start, midnight - 1, midnight, now, now + 1];
  const sessions = [{ id: 'thread', accountId: 'a', events: events.map(at => event(at)) }];
  const [week, cycle] = summarizeUsage({ sessions }, new Map(), 'a', ranges, now).periods;
  assert.deepEqual(week.days.map(day => day.tokens), [220, 330, 0, 0, 0, 0, 110]);
  assert.equal(week.tokens, 660);
  assert.deepEqual(cycle.days.map(day => [day.start, day.tokens]), [[midnight, 220], [start, 220]]);
  assert.equal(cycle.tokens, 440);
  assert.equal(cycle.days[1].until, midnight);
  assert.equal(cycle.days[0].until, now);
});

test('mini charts split the elapsed interval and reconcile to the exact tokens and priced subtotal', () => {
  const start = new Date(2026, 5, 12, 8).getTime();
  const now = start + 120000;
  const events = [event(start - 1), event(start), event(start + 9999), event(start + 10000, null),
    event(now), event(now + 1)];
  const sessions = [{ id: 'one', accountId: 'a', events }];
  const [period] = summarizeUsage({ sessions }, new Map(), 'a', [{ start, end: now + 1000000 }], now).periods;
  for (const bucket of [period, period.days[0]]) {
    assert.equal(bucket.until, now);
    assert.deepEqual(bucket.trend.map(s => s.tokens), [220, 110, 0, 0, 0, 0, 0, 0, 0, 0, 0, 110]);
    assert.equal(bucket.trend[1].unpriced, 110);
    for (const field of ['tokens', 'usd', 'unpriced']) {
      assert.equal(bucket.trend.reduce((sum, slice) => sum + slice[field], 0), bucket[field]);
    }
  }
});

test('only current Codex windows with known duration and reset time are selectable', () => {
  const now = Date.parse('2026-12-12T11:00:00Z');
  const end = now + 3600000;
  const codex = { primary: quota(10080, end), secondary: quota(300, end) };
  const ranges = rangesFor({ rateLimits: { primary: quota(60, end) }, rateLimitsByLimitId: { codex } }, now);
  assert.deepEqual(ranges.map(range => range.label), ['近 7 天', '5 小时额度', '每周额度']);
  assert.equal(ranges[2].start, end - 7 * 86400000);
  for (const primary of [quota(300, now), quota(1, end), quota(-1, end), quota(300), quota(null, end),
    quota(9999999, end), { ...quota(300, end), usedPercent: null }]) {
    assert.equal(rangesFor({ rateLimits: { primary } }, now).length, 1);
  }
});

test('tasks and models reconcile to the daily totals, keeping unknown prices separate', () => {
  const now = Date.now();
  const sessions = [
    { id: 'first', accountId: 'a', events: [event(now), event(now, null)] },
    { id: 'second', accountId: 'a', events: [event(now)] },
    { id: 'first', accountId: 'a', events: [event(now, 'unlisted')] }
  ];
  const names = new Map([['first', '同名任务'], ['second', '同名任务']]);
  const [week] = summarizeUsage({ sessions, partial: false }, names, 'a', rangesFor({}, now), now).periods;
  for (const bucket of [week, week.days[0]]) {
    assert.deepEqual([bucket.input, bucket.cached, bucket.output, bucket.reasoning], [400, 80, 40, 12]);
    assert.equal(bucket.tokens, 440);
    assert.equal(bucket.unpriced, 220);
    assert.equal(bucket.usd, 2 * (80 * 1.25 + 20 * 0.125 + 10 * 10) / 1e6);
    assert.deepEqual(bucket.tasks.map(row => [row.label, row.tokens, row.unpriced]),
      [['同名任务', 330, 220], ['同名任务', 110, 0]]);
    assert.equal(bucket.models[0].label, 'gpt-5');
    assert.equal(bucket.models[0].usd, bucket.usd);
    assert.deepEqual(bucket.models.slice(1).map(row => row.label).sort(), ['unlisted', '未知模型']);
  }
});

test('a speed change affects only subsequent USD estimates across daily, task, model and trend totals', async t => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ringside-speeds-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  fs.mkdirSync(path.join(home, 'sessions'));
  const now = new Date().setHours(12, 0, 0, 0);
  const line = (type, payload, at = now) => JSON.stringify({ timestamp: new Date(at), type, payload }) + '\n';
  const settings = service_tier => line('event_msg', { type: 'thread_settings_applied', thread_settings: { service_tier } });
  const count = at => line('event_msg', { type: 'token_count', info: {
    last_token_usage: { input_tokens: 125000, output_tokens: 25000 }
  } }, at);
  fs.writeFileSync(path.join(home, 'sessions', 'mixed.jsonl'),
    line('session_meta', { id: 'mix' }) + line('turn_context', { model: 'gpt-6.2-sol' })
    + count(now - 86400000) + settings('priority') + count(now - 1000) + settings('default') + count(now));
  const [week] = (await createUsageReader(home)({}, now)).periods;
  for (const [row, usd, tokens] of [[week, 2, 450000], [week.days[0], 1.5, 300000], [week.days[1], 0.5, 150000]]) {
    assert.equal(!!row.hasFast, row !== week.days[1]);
    assert.equal(row.tokens, tokens);
    assert.equal(row.usd, usd);
    assert.equal(row.tasks[0].usd, usd);
    assert.equal(row.models[0].usd, usd);
    assert.equal(row.trend.reduce((sum, slice) => sum + slice.usd, 0), usd);
  }
});

test('scoped and legacy records never expose each other’s task names or model usage', () => {
  const now = Date.now();
  const sessions = ['one', 'two', null].map(accountId => ({
    accountId, id: 'id-' + accountId, events: [event(now, 'model-' + accountId)]
  }));
  const names = new Map(sessions.map(s => [s.id, 'name-' + s.accountId]));
  for (const { accountId } of sessions) {
    const report = summarizeUsage({ sessions, partial: false }, names, accountId, rangesFor({}, now), now);
    assert.equal(report.unscoped, !accountId);
    assert.equal(report.partial, true);
    assert.equal(report.periods[0].tokens, 110);
    assert.deepEqual(report.periods[0].tasks.map(row => row.label), ['name-' + accountId]);
    for (const other of sessions.filter(s => s.accountId !== accountId)) {
      assert.ok(!JSON.stringify(report).includes('-' + other.accountId));
    }
  }
});

test('hover reads share a snapshot, pick up new records and titles on refresh, and tolerate an absent index', async t => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ringside-report-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const read = createUsageReader(home);
  const now = Date.now();
  const response = { accountId: 'example' };
  const empty = await read({}, now);
  assert.equal(empty.periods[0].tokens, 0);
  assert.deepEqual(empty.periods[0].tasks, []);
  const file = path.join(home, 'sessions', 'rollout-sample.jsonl');
  fs.mkdirSync(path.dirname(file));
  const line = (type, payload) => JSON.stringify({ type, timestamp: new Date(now), payload }) + '\n';
  const id = 'private-12345678';
  const count = line('event_msg', { type: 'token_count', info: {
    last_token_usage: { input_tokens: 100, output_tokens: 10 }
  } });
  fs.writeFileSync(file, line('session_meta', { id, creator_account_id: 'example' })
    + line('turn_context', { model: 'gpt-5' }) + count);
  const first = read(response, now);
  assert.equal(first, read(response, now));
  const before = await first;
  assert.equal(before.periods[0].tasks[0].label, '任务 · 12345678');
  assert.ok(!JSON.stringify(before).includes('private'));
  fs.writeFileSync(path.join(home, 'session_index.jsonl'), ['Old', ' Updated ']
    .map(thread_name => JSON.stringify({ id, thread_name })).join('\n') + '\n{"unfinished"');
  fs.appendFileSync(file, count);
  const after = await read({ ...response }, now);
  assert.equal(after.periods[0].tasks[0].label, 'Updated');
  assert.equal(after.periods[0].tokens, 220);
  assert.equal(before.periods[0].tokens, 110);
});
