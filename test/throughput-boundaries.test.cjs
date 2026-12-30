'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs/promises');
const { createMeter } = require('../src/throughput.cjs');
const { id, group, event, start, settings, batch, count, done, measure } = require('./throughput-fixtures.cjs');
async function fixture(t, text, stamp = 999000, creator = 'A') {
  const home = await fs.mkdtemp(path.join(require('node:os').tmpdir(), 'meter-review-'));
  t.after(() => fs.rm(home, { recursive: true, force: true }));
  const dir = path.join(home, 'sessions/2026/01/01');
  await fs.mkdir(dir, { recursive: true });
  const file = path.join(dir, 'rollout-example-' + id + '.jsonl');
  const meta = event(0, { id, creator_account_id: creator, model_provider: 'openai' }, 'session_meta');
  await fs.writeFile(file, meta + text);
  let response;
  const session = {
    async evaluate(s) {
      if (s.includes('target()')) return { result: { value: { id, group } } };
      if (s.includes('render(')) response = JSON.parse(s.slice(s.indexOf('...') + 3, -1))[1];
    }
  };
  let enabled = true;
  const toggle = value => {
    enabled = value;
    meter.syncVisibility();
  };
  const launch = () => createMeter(
    home,
    { sessions: new Map([[1, session]]) },
    () => enabled,
    () => stamp,
    home
  );
  let meter = launch();
  const restart = (nextStamp = stamp) => { stamp = nextStamp; meter = launch(); };
  const login = (account) => meter.reset(account);
  const poll = async () => {
    response = undefined;
    await meter.poll();
    return response;
  };
  return { toggle, login, poll, file, dir, meta, meter, restart, checkpoint: path.join(home, 'throughput-login.json') };
}
test('returning to the creator account must not attribute a known B turn to A', async (t) => {
  let now = 1000100;
  t.mock.method(Date, 'now', () => now);
  const x = await fixture(t, '');
  await x.login('B');
  await fs.appendFile(x.file, start(1000) + settings(1000) + batch(3000, 100) + done(3000));
  now = 1004000;
  assert.equal((await x.poll()).speed, '50.0');
  now = 1005000;
  await x.login('A'); // accountId changed, auth file mtime unchanged
  assert.equal(await x.poll(), null);
});
test('newer rollout for the same conversation supersedes a cached live one', async (t) => {
  const x = await fixture(t, start(1000) + settings(1000) + batch(3000, 100));
  await x.login('A');
  assert.equal((await x.poll()).speed, '50.0');
  await fs.writeFile(
    path.join(x.dir, 'rollout-newer-' + id + '.jsonl'),
    x.meta + start(5000) + settings(5000) + batch(7000, 20) + done(7000)
  );
  await fs.utimes(x.dir, new Date(), new Date(Date.now() + 2000));
  const actual = await x.poll();
  assert.deepEqual([actual.speed, actual.live], ['10.0', false]);
});
test('large output with id before call_id must release the tool pause', async (t) => {
  const call = event(2000, { type: 'custom_tool_call', id: 'x', call_id: 'call' }, 'response_item');
  const out = event(
    4000,
    { type: 'custom_tool_call_output', id: 'x', call_id: 'call', output: 'x'.repeat(3 * 1024 * 1024) },
    'response_item'
  );
  const x = await fixture(t, start(1000) + settings(1000) + call + out + batch(6000, 120) + done(6000));
  await x.login('A');
  const actual = await x.poll();
  assert.deepEqual([actual.tool, actual.speed], [2, '40.0']);
});
test('a new provider should not inherit the prior provider speed', () => {
  const data = measure(
    start(0) +
      settings(0, 'm', 'other') +
      batch(2000, 20) +
      done(2000) +
      start(3000) +
      settings(3000) +
      batch(5000, 100)
  );
  assert.equal(data.speed, '50.0');
});
test('snapshot before the corresponding per-response record must not count twice', () => {
  const m = measure(start(0) + settings(0) + count(2000, 100, 100) + batch(2001, 100) + done(3000));
  assert.equal(m.n, 100);
});
test('late context of an older turn must not change the selected model', () => {
  const m = measure(
    start(0) + settings(0) + batch(2000, 100) + event(2100, { turn_id: 'previous', model: 'old' }, 'turn_context')
  );
  assert.equal(m.group, group);
});
test('mixed fallback first followed by direct record and cumulative snapshot still works', () => {
  const m = measure(start(0) + settings(0) + count(1000, 40, 40) + batch(2000, 60) + count(2001, 100, 60));
  assert.equal(m.n, 100);
});
test('a scoped login must not infer an unscoped record per SECURITY.md', async (t) => {
  let now = 1000100;
  t.mock.method(Date, 'now', () => now);
  const x = await fixture(t, '', 999000, null);
  await x.login('B');
  await fs.appendFile(x.file, start(1000) + settings(1000) + batch(3000, 100) + done(3000));
  now = 1004000;
  assert.equal(await x.poll(), null);
});
test('selecting an idle model must not label the other model’s completed metrics as its own', async (t) => {
  const x = await fixture(
    t,
    start(0) +
      settings(0) +
      batch(2000, 20) +
      done(2000) +
      start(3000) +
      settings(3000, 'other') +
      batch(5000, 200, 'other') +
      done(5000) +
      event(6000, { type: 'thread_settings_applied', thread_settings: { model: 'm', service_tier: 'default' } })
  );
  await x.login('A');
  const result = await x.poll();
  assert.ok(result === null || result.n === 20, JSON.stringify(result));
});
test('a missing cumulative snapshot in the prior turn must not inflate the next turn', () => {
  const data = measure(
    start(0) +
      settings(0) +
      count(1000, 20, 20) +
      batch(2000, 80) +
      done(2000) +
      start(3000) +
      settings(3000) +
      batch(5000, 40) +
      count(5010, 140, 40) +
      done(5100)
  );
  assert.equal(data.n, 40);
});

test('reconnecting to the same account preserves the boundary, a login change does not', async (t) => {
  const x = await fixture(t, start(1000) + settings(1000) + batch(3000, 100) + done(3000));
  await x.login('A');
  x.meter.reset();
  await x.login('A');
  assert.equal((await x.poll()).speed, '50.0');
  x.meter.reset(undefined, true);
  await x.login('A');
  assert.equal(await x.poll(), null);
});

test('an active turn in a reused thread survives an agent restart, then finishes normally', async t => {
  let now = 1000100;
  t.mock.method(Date, 'now', () => now);
  const x = await fixture(t, '');
  await x.login('other-account');
  await fs.appendFile(x.file, start(1000) + settings(1000) + batch(3000, 100));
  now = 1004000;
  const before = await x.poll();
  assert.equal(before.speed, '50.0');
  assert.equal(before.live, true);
  const saved = await fs.readFile(x.checkpoint, 'utf8');
  assert.ok(!saved.includes('other-account'));
  assert.equal((await fs.stat(x.checkpoint)).mode & 0o777, 0o600);
  x.restart();
  await x.login('other-account');
  assert.deepEqual(await x.poll(), before);
  await fs.appendFile(x.file, batch(5000, 60) + done(5000));
  now = 1006000;
  assert.equal((await x.poll()).speed, '40.0');
  x.restart();
  await x.login('other-account');
  assert.equal((await x.poll()).n, 160);
});

test('restart rejects a changed account, changed auth stamp and invalid checkpoint', async t => {
  let now = 1000100;
  t.mock.method(Date, 'now', () => now);
  for (const kind of ['account', 'stamp', 'corrupt', 'future']) {
    now = 1000100;
    const x = await fixture(t, '');
    await x.login('B');
    await fs.appendFile(x.file, start(1000) + settings(1000) + batch(3000, 100));
    now = 1004000;
    if (kind === 'corrupt') await fs.writeFile(x.checkpoint, '{');
    if (kind === 'future') {
      const saved = JSON.parse(await fs.readFile(x.checkpoint, 'utf8'));
      await fs.writeFile(x.checkpoint, JSON.stringify({ ...saved, confirmed: now + 5000 }));
    }
    x.restart(kind === 'stamp' ? 999900 : 999000);
    await x.login(kind === 'account' ? 'A' : 'B');
    assert.equal(await x.poll(), null, kind);
  }
});

const first = start(0) + settings(0) + batch(2000, 100) + done(2100);

test('same login restart preserves a completed measurement', async t => {
  const x = await fixture(t, first);
  await x.login('A');
  x.restart();
  await x.login('A');
  assert.equal((await x.poll()).speed, '50.0');
});

test('unscoped measurements require explicit identity confirmation', async t => {
  const x = await fixture(t, first, 999000, null);
  assert.equal(await x.poll(), undefined);
  await x.login(null);
  assert.equal((await x.poll()).speed, '50.0');
  x.meter.reset();
  x.toggle(false);
  x.toggle(true);
  assert.equal(await x.poll(), undefined);
});

test('toggling visibility preserves the same login and checkpoint', async t => {
  const x = await fixture(t, first);
  await x.login('A');
  assert.equal((await x.poll()).speed, '50.0');
  const checkpoint = await fs.readFile(x.checkpoint, 'utf8');
  x.toggle(false);
  assert.equal(await x.poll(), undefined);
  assert.equal(await fs.readFile(x.checkpoint, 'utf8'), checkpoint);
  x.toggle(true);
  assert.equal((await x.poll()).speed, '50.0');
});

test('a login change while hidden invalidates the previous measurement', async t => {
  const x = await fixture(t, first);
  await x.login('A');
  x.toggle(false);
  await x.login('B');
  await x.login('A');
  x.toggle(true);
  assert.equal(await x.poll(), null);
});

test('first cumulative snapshot cannot subtract a previous turn from the last batch', () => {
  const data = measure(first + start(3000) + settings(3000) + count(4000, 140, 40) + done(4100));
  assert.equal(data.n, 40);
  assert.equal(data.avg, '40.0');
});

test('provider change clears the entire previous measurement', () => {
  assert.equal(measure(first + settings(2200, 'm', 'other')), null);
});

test('official TTFT follows the turn but only reduces the first model interval', () => {
  const data = measure(start(0) + settings(0) + batch(1000, 50) + settings(1100, 'b') +
    batch(2000, 50, 'b') + event(2100, { type: 'task_complete', time_to_first_token_ms: 200 }));
  assert.equal(data.ttft, 200);
  assert.equal(data.active, 1000);
});

test('turn totals and TTFT survive rolling sample eviction', () => {
  let text = start(0) + settings(0);
  for (let i = 1; i <= 1025; i++) text += batch(i * 1000, 10);
  const data = measure(text + event(1025001, { type: 'task_complete', time_to_first_token_ms: 200 }));
  assert.equal(data.n, 10250);
  assert.equal(data.active, 1024800);
  assert.equal(data.ttft, 200);
  assert.equal(data.steps, 10);
  assert.equal(data.span, 10);
});
test('hidden switch back to creator survives restart with unchanged auth stamp', async t => {
  let now = 1000100;
  t.mock.method(Date, 'now', () => now);
  const x = await fixture(t, '');
  await x.login('B');
  await fs.appendFile(x.file, start(1000) + settings(1000) + batch(3000, 100) + done(3000));
  now = 1004000;
  assert.equal((await x.poll()).speed, '50.0');
  x.toggle(false);
  now = 1005000;
  await x.login('A');
  x.restart();
  await x.login('A');
  x.toggle(true);
  assert.equal((await x.poll())?.speed, undefined);
});
test('same turn provider change accepts new provider output', () => {
  const data = measure(
    start(0) + settings(0) + batch(1000, 20) + settings(1100, 'm', 'other') + batch(2100, 50) + done(2200)
  );
  assert.equal(data?.n, 50);
  assert.equal(data.speed, '50.0');
  assert.equal(data.ttft, 0);
});
test('partial snapshot without cumulative total does not double count later', () => {
  const partial = event(2000, { type: 'token_count', info: { last_token_usage: { output_tokens: 30 } } });
  const data = measure(
    start(0) + settings(0) + count(1000, 20, 20) + partial + count(3000, 90, 40) + done(3100)
  );
  assert.equal(data.n, 90);
});
test('prior direct batch must not consume another batch on first snapshot', () => {
  const data = measure(start(0) + settings(0) + batch(1000, 60) + count(2000, 100, 40) + done(2100));
  assert.equal(data.n, 100);
});
test('unreported increments before login should not enter the new turn', async t => {
  let now = 1001500;
  t.mock.method(Date, 'now', () => now);
  const x = await fixture(t, start(0) + settings(0) + count(1000, 10, 10) + done(1100));
  await x.login('A');
  now = 1002000;
  await x.login('B');
  await fs.appendFile(x.file, start(3000) + settings(3000) + count(4000, 100, 30) + done(4100));
  now = 1005000;
  assert.equal((await x.poll()).n, 30);
});
test('delayed legacy direct record for same snapshot', () => {
  const data = measure(start(0) + settings(0) + count(1000, 50, 50) + batch(1300, 50) + done(1400));
  assert.equal(data.n, 50);
});

test('first official record replaces a replayed snapshot and counts equal successive responses', () => {
  const direct = (ms, n) => batch(ms, 40, 'm', { turn_token_usage: { output_tokens: n } });
  const first = start(0) + settings(0) + count(100, 800, 70) + direct(1000, 40) + count(1050, 840, 40);
  const result = measure(
    first + direct(2000, 80) + direct(2000, 80) + count(2100, 880, 40) + done(2200, 200)
  );
  assert.equal(result.n, 80);
  assert.equal(result.steps, 2);
  assert.equal(result.active, 1800);
  assert.equal(result.blockedAt, 1001000);
});
test('never enabled meter does not create a login file', async t => {
  const x = await fixture(t, '');
  x.toggle(false);
  await x.login('A');
  await x.login('B');
  await assert.rejects(fs.stat(x.checkpoint), { code: 'ENOENT' });
});

test('recent speed survives a new request and tool wait while turn metrics reset', () => {
  const prior = start(0) + settings(0) + batch(2200, 100) + done(2300, 200);
  const waiting = prior + start(3000) + settings(3000);
  const next = measure(waiting);
  assert.equal(next.speed, '50.0');
  assert.deepEqual([next.n, next.avg, next.active, next.ttft, next.tool], [0, null, 0, null, 0]);
  const tool = waiting + event(3100, { type: 'function_call', call_id: 'a' }, 'response_item');
  assert.equal(measure(tool).speed, '50.0');
  const resumed = measure(tool + event(5100, { type: 'function_call_output', call_id: 'a' }, 'response_item') +
    batch(6000, 40));
  assert.equal(resumed.speed, '46.7');
  assert.deepEqual([resumed.n, resumed.avg, resumed.tool], [40, '40.0', 2]);
  assert.equal(measure(waiting + settings(3200, 'other')).speed, null);
  assert.equal(measure(waiting + settings(3200, 'm', 'openai', 'fast')).speed, null);
  assert.equal(measure(waiting + settings(3200, 'm', 'other')).speed, null);
  assert.equal(measure(start(0) + settings(0)).speed, null);
});

const previous = start(0) + settings(0) + batch(2000, 100) + count(2001, 100, 100) + done(2100);
const waiting = previous + start(3000) + settings(3000);
test('same group keeps last speed while waiting', () => {
  assert.equal(measure(waiting).speed, '50.0');
});
test('unchanged cumulative snapshot must not reintroduce previous batch while waiting', () => {
  const data = measure(waiting + count(3100, 100, 100));
  assert.deepEqual([data.n, data.speed, data.avg], [0, '50.0', null]);
});
test('official first response corrects replayed snapshot', () => {
  const data = measure(
    waiting + count(3100, 100, 100) + batch(5000, 40, 'm', { turn_token_usage: { output_tokens: 40 } })
  );
  assert.equal(data.n, 40);
});
test('provider switch in reused thread does not change login eligibility', async t => {
  let now = 1005000;
  t.mock.method(Date, 'now', () => now);
  const x = await fixture(t, start(0) + settings(0) + batch(1000, 20));
  await x.login('B');
  now = 1011000;
  await fs.appendFile(x.file, settings(9000, 'm', 'other') + batch(10000, 100));
  assert.equal((await x.poll())?.speed, undefined);
});
test('before first output provider switch starts a fresh measurement interval', () => {
  const data = measure(start(0) + settings(0) + settings(9000, 'm', 'other') + batch(10000, 100));
  assert.equal(data.speed, '100.0');
});
test('idle expiry characterization', () => {
  assert.equal(measure(previous + start(602100)).speed, '50.0');
  assert.equal(measure(previous + start(602101)).speed, null);
});

test('incremental polls ignore the previous official snapshot until fresh output arrives', async t => {
  const x = await fixture(
    t,
    start(0) +
      settings(0) +
      batch(2000, 100, 'm', { turn_token_usage: { output_tokens: 100 } }) +
      count(2010, 100, 100) +
      done(2100)
  );
  await x.login('A');
  assert.equal((await x.poll()).speed, '50.0');
  for (const line of [start(3000), settings(3000), count(3200, 100, 100), count(3300, 100, 100)]) {
    await fs.appendFile(x.file, line);
    const m = await x.poll();
    assert.deepEqual([m.n, m.speed, m.avg, m.active, m.blockedAt], [0, '50.0', null, 0, undefined]);
  }
  await fs.appendFile(x.file, count(5000, 140, 40));
  assert.equal((await x.poll()).n, 40);
});

test('provider changes retain original task duration across multiple measurement intervals', () => {
  const m = measure(
    start(0) +
      settings(0) +
      batch(1000, 20) +
      settings(2000, 'm', 'other') +
      batch(3000, 30) +
      settings(4000) +
      batch(5000, 40) +
      done(5100)
  );
  assert.deepEqual([m.startedAt, m.seconds, m.active, m.n, m.speed], [1000000, 5.1, 1000, 40, '40.0']);
});

test('escaped large output with id before call_id releases the tool pause', async t => {
  const call = event(2000, { type: 'custom_tool_call', id: 'x', call_id: 'call' }, 'response_item');
  const out = output =>
    event(4000, { type: 'custom_tool_call_output', id: 'x', call_id: 'call', output }, 'response_item');
  const offset = out('').indexOf('"output":"') + '"output":"'.length;
  const data = 'x'.repeat(1024 * 1024 - offset - 1) + '\n' + 'x'.repeat(1024 * 1024);
  const x = await fixture(t, start(1000) + settings(1000) + call + out(data) + batch(6000, 120) + done(6000));
  await x.login('A');
  const m = await x.poll();
  assert.deepEqual([m.tool, m.speed], [2, '40.0']);
});
test('same turn provider switch retains official turn TTFT without reducing the new provider interval', () => {
  const m = measure(
    start(0) +
      settings(0) +
      batch(1000, 30) +
      settings(2000, 'm', 'other') +
      batch(3000, 60) +
      done(3100, 200)
  );
  assert.deepEqual([m.ttft, m.active], [200, 1000]);
});
test('a provider switch before first output does not erase an ongoing tool wait', () => {
  const call = event(1000, { type: 'function_call', call_id: 'a' }, 'response_item');
  const result = event(4000, { type: 'function_call_output', call_id: 'a' }, 'response_item');
  const m = measure(
    start(0) + settings(0) + call + settings(2000, 'm', 'other') + result + batch(5000, 100) + done(5100)
  );
  assert.deepEqual([m.active, m.speed], [1000, '100.0']);
});
test('repeated snapshot around provider switch cannot contaminate new measurements', () => {
  const switched = start(0) + settings(0) + count(1000, 100, 100) + settings(2000, 'm', 'other');
  const data = measure(
    switched +
      count(3000, 100, 100) +
      batch(4000, 10, 'm', { turn_token_usage: { output_tokens: 110 } }) +
      done(4100, 200)
  );
  assert.deepEqual([data.n, data.speed], [10, '5.0']);
});

test('multiple provider changes retain overlapping tool calls and completed wait time', () => {
  const tool = (at, type, call_id) => event(at, { type, call_id }, 'response_item');
  const text =
    start(0) +
    settings(0) +
    tool(500, 'function_call', 'a') +
    tool(1000, 'function_call_output', 'a') +
    tool(1500, 'function_call', 'b') +
    settings(2000, 'm', 'other') +
    tool(2500, 'custom_tool_call', 'c') +
    tool(3000, 'function_call_output', 'b') +
    settings(3500) +
    tool(4000, 'custom_tool_call_output', 'c') +
    batch(5000, 100) +
    done(5100, 200);
  const m = measure(text);
  assert.deepEqual([m.tool, m.active, m.ttft, m.speed, m.seconds], [3, 1000, 200, '100.0', 5.1]);
});

test('no stale batch during provider switch and a reset official counter is accepted', () => {
  const switched =
    start(0) + settings(0) + count(1000, 100, 100) + settings(2000, 'm', 'other') + count(3000, 100, 100);
  assert.equal(measure(switched).n, 0);
  const m = measure(switched + batch(4000, 10, 'm', { turn_token_usage: { output_tokens: 10 } }));
  assert.deepEqual([m.n, m.speed], [10, '5.0']);
});

test('zero active time before a switch does not charge turn latency to the next provider', () => {
  const call = event(0, { type: 'function_call', call_id: 'a' }, 'response_item');
  const result = event(3000, { type: 'function_call_output', call_id: 'a' }, 'response_item');
  const m = measure(start(0) + settings(0) + call + settings(1000, 'm', 'other') +
    result + batch(4000, 100) + done(4100, 500));
  assert.deepEqual([m.ttft, m.active, m.tool], [500, 1000, 3]);
});

test('a fork without a history ordinal ignores explicit parent usage and accepts its own', async t => {
  const x = await fixture(t, '');
  const parent = '00000000-0000-0000-0000-000000000002';
  const meta = event(0, {
    id, creator_account_id: 'A', model_provider: 'openai', forked_from_id: parent
  }, 'session_meta');
  const inherited = batch(1100, 20, 'm', {
    thread_id: parent, turn_id: '100', turn_token_usage: { output_tokens: 20 }
  });
  await fs.writeFile(x.file, meta + start(100) + settings(100) + inherited + done(1200) +
    start(2000) + settings(2000));
  await x.login('A');
  const waiting = await x.poll();
  assert.equal(waiting.speed, null);
  assert.equal(waiting.history, null);
  await fs.appendFile(x.file, batch(3000, 40, 'm', { thread_id: id }));
  const current = await x.poll();
  assert.deepEqual([current.speed, current.n, current.steps], ['40.0', 40, 1]);
});

test('foreign snapshots cannot seed counters or suppress an unscoped legacy snapshot', () => {
  const meta = event(0, { id }, 'session_meta');
  const foreign = event(500, {
    type: 'token_count', thread_id: 'another-thread',
    info: { total_token_usage: { output_tokens: 80 }, last_token_usage: { output_tokens: 60 } }
  });
  const text = meta + start(0) + settings(0) + foreign;
  assert.equal(measure(text).n, 0);
  assert.equal(measure(text + count(1000, 80, 20)).n, 20);
});
