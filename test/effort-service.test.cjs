'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createEffortService, readEffortModels } = require('../src/effort-service.cjs');

const luna = 'gpt-6-luna';
const sol = 'gpt-6.2-sol';
const other = 'gpt-other';
const model = (model, reasoningEffort = 'low') => ({ model, supportedReasoningEfforts: [{ reasoningEffort }] });
const packet = changes => JSON.stringify({ id: 'draft-1', model: sol, text: '修复拼写', ...changes });
const fallback = { id: 'draft-1', effort: null };

function fixture(judge = () => 'low') {
  const prefs = { autoEffort: true, effortMin: 'low', effortMax: 'xhigh', effortJudge: sol };
  const calls = [], published = [];
  let time = 0;
  const client = {
    command: '/mock/codex',
    request: async method => method === 'account/read' ? { account: { type: 'chatgpt' } } : { data: [model(sol), model(other)] }
  };
  const service = createEffortService({
    config: () => prefs, now: () => time, publish: list => published.push(list),
    judge: request => { calls.push(request); return judge(request); }
  });
  return { service, prefs, client, calls, published, advance: ms => { time += ms; } };
}

test('discovery lists Luna and Sol first, preserving the order of other eligible execution models', async () => {
  const requests = [];
  const list = await readEffortModels({ async request(method, params) {
    requests.push([method, params]);
    if (method === 'account/read') return { account: { type: 'chatgpt' } };
    if (params.cursor) return { data: [model(other), model(sol), { ...model(luna), displayName: 'GPT-6-LUNA' }] };
    return { data: [
      model(other), model('foreign'), model('gpt-bad/id'), model('gpt-high', 'high'),
      model('gpt-cyber'), model('gpt-6-daybreak'), model('gpt-unknown', 'persistent'),
      { ...model('gpt-hidden'), hidden: true }, { model: 'gpt-no-efforts' },
      { model: 'gpt-mixed', supportedReasoningEfforts: [{ reasoningEffort: 'high' }, { reasoningEffort: 'low' }] }
    ], nextCursor: 'more' };
  } });
  const options = { modelProvider: 'openai', includeHidden: false, limit: 100 };
  assert.deepEqual(requests, [
    ['account/read', { refreshToken: false }],
    ['model/list', { ...options, cursor: undefined }],
    ['model/list', { ...options, cursor: 'more' }]
  ]);
  assert.deepEqual(list, [
    { id: luna, label: 'GPT-6 Luna' }, { id: sol, label: 'GPT-6.2 Sol' }, { id: other, label: other },
    { id: 'gpt-high', label: 'gpt-high', canJudge: false }, { id: 'gpt-mixed', label: 'gpt-mixed' }
  ]);
});

test('each standard effort qualifies for execution but only low qualifies for judging', async () => {
  const levels = ['low', 'medium', 'high', 'xhigh', 'max', 'ultra', 'none', 'minimal', 'persistent'];
  const data = levels.map(level => model('gpt-' + level, level));
  const list = await readEffortModels({
    request: async method => method === 'account/read' ? { account: { type: 'chatgpt' } } : { data }
  });
  assert.deepEqual(list.map(item => item.id), data.slice(0, 6).map(item => item.model));
  assert.deepEqual(list.filter(item => item.canJudge !== false).map(item => item.id), ['gpt-low']);
});

test('losing low effort cancels the old judge without changing the saved choice or hiding the model', async () => {
  const pending = Promise.withResolvers();
  const { service, prefs, client, calls, published, advance } = fixture(() => pending.promise);
  let level = 'low';
  client.request = async method => method === 'account/read' ? { account: { type: 'chatgpt' } }
    : { data: [model(sol, level), model(luna)] };
  await service.sync(client);
  const result = service.classify({}, packet());
  assert.equal(calls[0].model, sol);
  level = 'medium';
  advance(600000);
  await service.sync(client);
  assert.deepEqual(published.at(-1), [
    { id: luna, label: 'GPT-6 Luna' }, { id: sol, label: 'GPT-6.2 Sol', canJudge: false }
  ]);
  assert.equal(calls[0].signal.aborted, true);
  pending.resolve('high');
  assert.equal(await result, undefined);
  assert.equal(prefs.effortJudge, sol);
  assert.deepEqual(await service.classify({}, packet()), fallback);
  assert.equal(calls.length, 1);
});

test('disabled, signed-out, API key and unavailable accounts cannot classify drafts', async () => {
  for (const mode of ['disabled', 'signed-out', 'apiKey', 'offline']) {
    const { service, prefs, client, calls } = fixture();
    const methods = [];
    prefs.autoEffort = mode !== 'disabled';
    client.request = async method => {
      methods.push(method);
      if (mode === 'offline') throw new Error('unavailable');
      return { account: mode === 'signed-out' ? null : { type: mode } };
    };
    await service.sync(client);
    assert.deepEqual(methods, prefs.autoEffort ? ['account/read'] : []);
    assert.deepEqual(await service.classify({}, packet()), fallback);
    assert.equal(calls.length, 0);
  }
});

test('only valid drafts with a saved, available model and non-fixed range reach the judge', async () => {
  const { service, client, prefs, calls } = fixture();
  await service.sync(client);
  for (const bad of [null, '{', 'null', packet({ id: 'bad/id' }), packet({ id: 'x'.repeat(65) }), packet({ text: 'x'.repeat(26000) })]) {
    assert.equal(await service.classify({}, bad), undefined);
  }
  for (const bad of [{ model: other }, { text: ' ' }, { text: {} }, { text: 'x'.repeat(4097) }]) {
    assert.deepEqual(await service.classify({}, packet(bad)), fallback);
  }
  prefs.effortJudge = 'gpt-missing';
  assert.deepEqual(await service.classify({}, packet({ model: prefs.effortJudge })), fallback);
  prefs.effortJudge = sol;
  prefs.effortMin = prefs.effortMax;
  assert.deepEqual(await service.classify({}, packet()), fallback);
  assert.equal(calls.length, 0);
  prefs.effortMin = 'low';
  assert.deepEqual(await service.classify({}, packet({ command: 'ignored' })), { id: 'draft-1', effort: 'low' });
  const { signal, ...input } = calls[0];
  assert.ok(signal instanceof AbortSignal);
  assert.deepEqual(input, { command: client.command, model: sol, text: '修复拼写' });
});

test('reset discards late discovery from a previous login', async () => {
  const { service, client, published, calls } = fixture();
  const page = Promise.withResolvers();
  const loading = service.sync({ request: method => method === 'account/read' ? { account: { type: 'chatgpt' } } : page.promise });
  service.reset();
  client.request = async () => ({ account: null });
  await service.sync(client);
  page.resolve({ data: [model(sol)] });
  await loading;
  assert.deepEqual(published.flat(), []);
  assert.deepEqual(await service.classify({}, packet()), fallback);
  assert.equal(calls.length, 0);
});

test('login, settings and matching cancellation invalidate outstanding jobs and their late results', async () => {
  for (const action of ['reset', 'cancel', 'model', 'fixed', 'disabled', 'revoked']) {
    const pending = Promise.withResolvers();
    const { service, client, prefs, calls, advance } = fixture(() => pending.promise);
    const session = {};
    await service.sync(client);
    const result = service.classify(session, packet());
    await service.classify(session, packet({ id: 'other', cancel: true }));
    assert.equal(calls[0].signal.aborted, false);
    if (action === 'reset') service.reset();
    if (action === 'cancel') await service.classify(session, packet({ cancel: true }));
    if (action === 'model') prefs.effortJudge = other;
    if (action === 'fixed') prefs.effortMax = prefs.effortMin;
    if (action === 'disabled') prefs.autoEffort = false;
    if (action === 'revoked') {
      advance(600000);
      client.request = async () => ({ account: null });
    }
    await service.sync(client);
    assert.equal(calls[0].signal.aborted, true, action);
    pending.resolve('high');
    assert.equal(await result, undefined, action);
  }
});

test('rate limiting is per session and a superseded job cannot overwrite the new result', async () => {
  const pending = Promise.withResolvers();
  const { service, client, calls, advance } = fixture(() => calls.length === 1 ? pending.promise : 'medium');
  await service.sync(client);
  const session = {};
  const first = service.classify(session, packet());
  advance(3999);
  assert.deepEqual(await service.classify(session, packet()), fallback);
  assert.equal(calls.length, 1);
  assert.equal((await service.classify({}, packet())).effort, 'medium');
  advance(1);
  assert.deepEqual(await service.classify(session, packet({ id: 'next' })), { id: 'next', effort: 'medium' });
  assert.equal(calls[0].signal.aborted, true);
  pending.reject(new Error('cancelled'));
  assert.equal(await first, undefined);
});

test('one quick revision can replace a cancelled request, with a four-second refill thereafter', async () => {
  const pending = Promise.withResolvers();
  const { service, client, calls, advance } = fixture(() => calls.length === 1 ? pending.promise : 'medium');
  await service.sync(client);
  const session = {};
  const first = service.classify(session, packet());
  await service.classify(session, packet({ cancel: true }));
  advance(500);
  assert.equal((await service.classify(session, packet({ id: 'revision' }))).effort, 'medium');
  pending.resolve('high');
  assert.equal(await first, undefined);
  advance(3499);
  assert.deepEqual(await service.classify(session, packet()), fallback);
  assert.equal(calls.length, 2);
  advance(1);
  assert.equal((await service.classify(session, packet())).effort, 'medium');
  advance(500);
  assert.deepEqual(await service.classify(session, packet()), fallback);
  assert.equal(calls.length, 3);
});

test('unusable results and judge failures request local fallback', async () => {
  for (const judge of [() => null, () => 'unknown', async () => { throw new Error('timeout'); }]) {
    const { service, client, calls } = fixture(judge);
    await service.sync(client);
    assert.deepEqual(await service.classify({}, packet()), fallback);
    assert.equal(calls.length, 1);
  }
});

test('CDP routes judgments only to the originating window without echoing the draft', async () => {
  const { RendererInjector } = require('../src/cdp.cjs');
  const { client, service } = fixture(() => 'high');
  const injector = new RendererInjector();
  injector.effortService = service;
  await service.sync(client);
  const makeSession = () => ({
    bindings: [], replies: [], async connect() {},
    async request(method, { name }) { this.bindings.push(name); },
    async evaluate(expression) { this.replies.push(expression); }
  });
  const a = makeSession(), b = makeSession();
  await injector.connectSession(a);
  await injector.connectSession(b);
  const name = '__codexRingsideJudgeEffort';
  assert.ok(a.bindings.includes(name));
  a.onBinding({ name, payload: packet({ text: 'private draft' }) });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(a.replies, ['window.__ringsideAutoEffort?.receive({"id":"draft-1","effort":"high"})']);
  assert.deepEqual(b.replies, []);
});
