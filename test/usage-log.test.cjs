'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const { test } = require('node:test');
const { UsageLog } = require('../src/usage-log.cjs');

function fixture(t) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ringside-usage-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const dir = path.join(home, 'sessions', '2026', '12', '12');
  fs.mkdirSync(dir, { recursive: true });
  return { home, dir, log: new UsageLog(home), file: path.join(dir, 'rollout-sample.jsonl') };
}
const at = Date.parse('2026-12-12T00:00:00Z');
const line = (type, payload, ms = at) => JSON.stringify({ timestamp: new Date(ms), type, payload }) + '\n';
const meta = (id, extra) => line('session_meta', { id, ...extra });
const context = model => line('turn_context', { model });
const count = n => ({
  input_tokens: n * 10, output_tokens: n * 5, cached_input_tokens: n * 2, cache_write_input_tokens: n,
  reasoning_output_tokens: n * 3, total_tokens: n * 15
});
const tokens = (n, last = 1, ms = at) => line('event_msg', {
  type: 'token_count', info: { total_token_usage: count(n), last_token_usage: count(last) }
}, ms);
const settings = tier => line('event_msg', {
  type: 'thread_settings_applied', thread_settings: { service_tier: tier }
});

test('reads only usage metadata, attributing new tokens once across repeated snapshots and model changes', async t => {
  const { file, log } = fixture(t);
  fs.writeFileSync(file, meta('thread', { creator_account_id: 'acct' }) + context('model-a')
    + line('response_item', { type: 'message', content: 'private'.repeat(500000) })
    + tokens(25) + line('event_msg', { type: 'token_count', info: null }) + tokens(25, 1, at + 1)
    + context('model-b') + tokens(28, 1, at + 2) + tokens(1, 1, at + 3));
  const { sessions, partial } = await log.read(0);
  assert.equal(partial, false);
  assert.deepEqual(sessions, [{ id: 'thread', accountId: 'acct', events: [
    { at, model: 'model-a', input: 10, cached: 2, write: 1, output: 5, reasoning: 3 },
    { at: at + 2, model: 'model-b', input: 30, cached: 6, write: 3, output: 15, reasoning: 9 },
    { at: at + 3, model: 'model-b', input: 10, cached: 2, write: 1, output: 5, reasoning: 3 }
  ] }]);
  assert.deepEqual(await log.read(Date.now() + 60000), { sessions: [], partial: false });
});

test('applies thread tier changes in order across turns and incremental reads', async t => {
  const { file, log } = fixture(t);
  fs.writeFileSync(file, meta('thread') + context('model') + tokens(1)
    + settings('priority') + tokens(1) + tokens(2));
  const first = await log.read(0);
  assert.deepEqual(first.sessions[0].events.map(e => e.serviceTier), [undefined, 'fast']);
  fs.appendFileSync(file, context('model') + tokens(3) + settings('ultrafast') + tokens(4)
    + settings('default') + tokens(5) + settings('fast') + context('model') + tokens(6));
  const { sessions, partial } = await log.read(0);
  assert.equal(partial, false);
  assert.deepEqual(sessions[0].events.map(e => e.serviceTier),
    [undefined, 'fast', 'fast', 'ultrafast', undefined, 'fast']);
  assert.equal(Object.hasOwn(sessions[0].events[4], 'serviceTier'), false);
});

test('turn and request tier overrides expire independently', async t => {
  const { file, log } = fixture(t);
  fs.writeFileSync(file, meta('thread') + settings('priority')
    + line('turn_context', { model: 'model', service_tier: 'default' }) + tokens(1)
    + line('event_msg', { type: 'token_count', info: { total_token_usage: count(2), service_tier: 'ultrafast' } })
    + tokens(3) + context('model') + tokens(4));
  const { sessions } = await log.read(0);
  assert.deepEqual(sessions[0].events.map(e => e.serviceTier), [undefined, 'ultrafast', undefined, 'fast']);
});

test('keeps child usage under the root, skipping inherited history and duplicate archived copies', async t => {
  const { home, dir, file, log } = fixture(t);
  const archive = path.join(home, 'archived_sessions');
  fs.mkdirSync(archive);
  fs.writeFileSync(file, meta('root') + tokens(1));
  fs.copyFileSync(file, path.join(archive, 'duplicate.jsonl'));
  fs.writeFileSync(path.join(dir, 'child.jsonl'),
    meta('child', { session_id: 'root', creator_account_id: 'user', subagent_history_start_ordinal: 4 })
    + meta('copied') + context('parent') + tokens(8, 8) + context('child') + tokens(2, 2));
  const { sessions, partial } = await log.read(0);
  assert.equal(partial, false);
  assert.deepEqual(sessions.map(s => [s.id, s.accountId, s.events.length, s.events[0].model, s.events[0].input]).sort(),
    [['root', null, 1, null, 10], ['root', 'user', 1, 'child', 20]]);
});

test('combines reset and resumed rollouts, counting overlapping archive events once per thread and account', async t => {
  const { home, dir, file, log } = fixture(t);
  const archive = path.join(home, 'archived_sessions');
  fs.mkdirSync(archive);
  const head = meta('thread', { creator_account_id: 'a' }) + context('model');
  fs.writeFileSync(file, head + tokens(1) + tokens(1, 1, at + 1));
  const second = head + tokens(1, 1, at + 2);
  fs.writeFileSync(path.join(archive, 'overlap.jsonl'), second);
  fs.writeFileSync(path.join(dir, 'reset.jsonl'), head + settings('fast') + tokens(1, 1, at + 2) + tokens(3, 2, at + 3));
  fs.writeFileSync(path.join(dir, 'resume.jsonl'), head + tokens(6, 3, at + 4));
  fs.writeFileSync(path.join(dir, 'other.jsonl'), meta('other', { creator_account_id: 'a' }) + context('model') + tokens(1));
  fs.writeFileSync(path.join(dir, 'account.jsonl'), meta('thread', { creator_account_id: 'b' }) + context('model') + tokens(1));
  for (let i = 0; i < 2; i++) {
    const { sessions, partial } = await log.read(0);
    assert.equal(partial, false);
    assert.equal(sessions.length, 3);
    const main = sessions.find(s => s.accountId === 'a' && s.id === 'thread');
    assert.deepEqual(main.events.map(e => [e.at - at, e.input]), [[0, 10], [2, 10], [3, 20], [4, 30]]);
    assert.deepEqual(main.events.map(e => e.serviceTier), [undefined, 'fast', 'fast', undefined]);
    assert.equal(sessions.reduce((sum, s) => sum + s.events.length, 0), 6);
  }
});

test('a continued subagent rollout uses record ordinals to identify inherited history', async t => {
  const { file, log } = fixture(t);
  const ordinal = (line, n) => JSON.stringify({ ...JSON.parse(line), ordinal: n }) + '\n';
  fs.writeFileSync(file, meta('child', { session_id: 'parent', subagent_history_start_ordinal: 80 })
    + ordinal(settings('priority'), 78) + ordinal(tokens(9), 79) + ordinal(context('model'), 102) + ordinal(tokens(18, 2), 105));
  const { sessions } = await log.read(0);
  assert.deepEqual(sessions[0].events.map(e => [e.model, e.input]), [['model', 20]]);
  assert.equal(sessions[0].events[0].serviceTier, undefined);
});

test('handles incremental appends, incomplete writes, replacement and deletion without mutating earlier results', async t => {
  const { file, log } = fixture(t);
  fs.writeFileSync(file, meta('id') + context('model') + tokens(1));
  const first = await log.read(0);
  const next = tokens(2);
  fs.appendFileSync(file, tokens(1) + next.slice(0, -6));
  assert.equal((await log.read(0)).partial, true);
  fs.appendFileSync(file, next.slice(-6));
  const result = await log.read(0);
  assert.equal(result.partial, false);
  assert.deepEqual(result.sessions[0].events.map(e => e.model), ['model', 'model']);
  assert.equal(first.sessions[0].events.length, 1);
  fs.writeFileSync(file, meta('other') + tokens(5, 5).trim());
  assert.equal((await log.read(0)).sessions[0].id, 'other');
  fs.unlinkSync(file);
  assert.deepEqual(await log.read(0), { sessions: [], partial: false });
});

test('a longer in-place rewrite cannot append one account’s usage to another account', async t => {
  const { file, log } = fixture(t);
  const head = account => meta('thread', { padding: 'x'.repeat(8192), creator_account_id: account });
  fs.writeFileSync(file, head('a') + context('old') + tokens(1));
  const ino = fs.statSync(file).ino;
  const first = await log.read(0);
  fs.writeFileSync(file, head('b') + context('new') + tokens(2, 2) + tokens(5, 3, at + 1));
  assert.equal(fs.statSync(file).ino, ino);
  const { sessions, partial } = await log.read(0);
  assert.equal(partial, false);
  assert.deepEqual(sessions.map(s => s.accountId), ['b']);
  assert.deepEqual(sessions[0].events.map(e => [e.model, e.input]), [['new', 20], ['new', 30]]);
  assert.equal(first.sessions[0].accountId, 'a');
  assert.equal(first.sessions[0].events.length, 1);
});

test('skips links, missing directories and non-rollouts, reporting corrupt files without losing healthy records', async t => {
  const { home, dir, file, log } = fixture(t);
  fs.mkdirSync(path.join(home, 'external'));
  const external = path.join(home, 'external', 'data.jsonl');
  fs.writeFileSync(external, meta('outside') + tokens(1));
  fs.symlinkSync(external, path.join(dir, 'file.jsonl'));
  fs.symlinkSync(path.dirname(external), path.join(dir, 'subdir'));
  fs.symlinkSync(path.dirname(external), path.join(home, 'archived_sessions'));
  fs.writeFileSync(path.join(dir, 'ignored.txt'), meta('other') + tokens(1));
  assert.deepEqual(await log.read(0), { sessions: [], partial: false });
  fs.writeFileSync(file, meta('id') + tokens(1) + tokens(-5) + '{"type":"turn_context",\n');
  fs.writeFileSync(path.join(dir, 'corrupt.jsonl.zst'), 'invalid');
  const { sessions, partial } = await log.read(0);
  assert.equal(partial, true);
  assert.deepEqual(sessions.map(s => [s.id, s.events.length]), [['id', 1]]);
});

test('reads compressed archives when the runtime supports Zstd', { skip: !zlib.zstdCompressSync }, async t => {
  const { home, log } = fixture(t);
  const archive = path.join(home, 'archived_sessions');
  fs.mkdirSync(archive);
  fs.writeFileSync(path.join(archive, 'saved.jsonl.zst'), zlib.zstdCompressSync(meta('saved') + tokens(1)));
  const { sessions, partial } = await log.read(0);
  assert.equal(partial, false);
  assert.deepEqual(sessions.map(s => s.id), ['saved']);
});
