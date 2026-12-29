'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const source = fs.readFileSync(require.resolve('../src/task-source.js'), 'utf8');
const read = new Function('document', `${source}\nreturn readRingsideProjects();`);

// Recent and pinned rows live outside the project DOM. Only the host's optional
// grouping metadata can associate these rows with a project.
function metadata(props) {
  return { __reactFiber$mock: { return: { memoizedProps: props } } };
}

function project(id, options) {
  const container = metadata({ group: { projectId: id, ...options } });
  return {
    getAttribute: key => key.endsWith('-project-id') || key.endsWith('-project-label') ? id : null,
    closest: () => container
  };
}

function recent(id, state, entry) {
  const attributes = {
    'data-app-action-sidebar-thread-id': id,
    'data-app-action-sidebar-thread-title': id,
    'data-sidebar-indicator': state
  };
  return {
    ...metadata({ entry }),
    getAttribute: key => attributes[key] ?? null,
    closest: () => null
  };
}

function sidebar(headers, rows) {
  const node = { querySelectorAll: selector => selector.includes('project-row') ? headers : rows };
  return { querySelectorAll: () => [node] };
}

test('recent rows prefer thread membership, then a unique project path, never a shared root', () => {
  const projects = read(sidebar([
    project('A', { path: '/a', rootPaths: ['/shared'], threadKeys: ['local:1'] }),
    project('B', { path: '/b', rootPaths: ['/shared', '/alternate'] })
  ], [
    recent('local:1', 'working', { cwd: '/b' }),
    recent('local:1', 'unread'),
    recent('local:2', 'unread', { summary: { cwd: '/alternate' } }),
    recent('local:3', 'approval', { cwd: '/shared' }),
    recent('local:4', 'input', { cwd: '/a' })
  ]));
  assert.deepEqual(projects.map(p => [p.label, p.tasks.map(t => t.id)]), [
    ['A', ['local:1', 'local:4']], ['B', ['local:2']], ['未分组', ['local:3']]
  ]);
  assert.equal(projects[0].tasks[0].state, 'running');
});

test('a hidden copy cannot keep a completed thread running in either DOM order', () => {
  for (const marker of ['[inert]', '[hidden]', '[aria-hidden="true"]', '[data-app-action-sidebar-section-collapsed="true"]']) {
    const stale = recent('local:1', 'working');
    stale.closest = selector => selector.includes(marker) ? {} : null;
    for (const indicator of ['unread', 'idle', null]) {
      const current = recent('local:1', indicator);
      for (const rows of [[current, stale], [stale, current]]) {
        const tasks = read(sidebar([], rows)).flatMap(group => group.tasks);
        assert.deepEqual(tasks.map(t => t.state), indicator === 'unread' ? ['review'] : [], marker);
      }
    }
    assert.equal(read(sidebar([], [stale]))[0].tasks[0].state, 'running');
  }
});

function foldedRecent(id, bindings) {
  const catalogReader = { appScope: { node: { familyBindings: bindings } } };
  const section = metadata({ data: { history: { catalog: { catalogReader } } } });
  const row = recent(id, 'working', { key: id, pendingThreadStart: { status: 'creating' } });
  const attr = row.getAttribute;
  row.getAttribute = key => key === 'data-app-action-sidebar-thread-host-id' ? 'local' : attr(key);
  row.closest = selector => selector.includes('data-app-action-sidebar-section-collapsed') ? section : null;
  return row;
}

test('a lone frozen creation row follows the live thread through completion, read and restart', () => {
  const key = 'local:client-new-thread:one';
  const summary = { hostId: 'local', conversationId: 'real', threadRuntimeStatus: { type: 'active' }, hasUnreadTurn: false };
  const item = { key, kind: 'local', summary };
  const value = { subs: {}, last: item };
  const family = new Map([[key, { value }]]);
  const bindings = new Map([['other', new Map()], ['recents', family]]);
  const row = foldedRecent(key, bindings);
  const doc = sidebar([], [row]);
  const states = () => read(doc).flatMap(group => group.tasks.map(task => task.state));
  assert.deepEqual(states(), ['running']);
  summary.threadRuntimeStatus = { type: 'idle' };
  summary.hasUnreadTurn = true;
  assert.deepEqual(states(), ['review']);
  summary.hasUnreadTurn = false;
  assert.deepEqual(states(), []);
  summary.threadRuntimeStatus = { type: 'active' };
  assert.deepEqual(states(), ['running']);
});

test('only confirmed idle metadata for the same collapsed local thread can clear a spinner', () => {
  const key = 'local:client-new-thread:one';
  const summary = { hostId: 'local', conversationId: 'real', threadRuntimeStatus: { type: 'idle' }, hasUnreadTurn: false };
  const item = { key, kind: 'local', summary };
  const value = { subs: {}, last: item };
  const family = new Map([[key, { value }]]);
  const bindings = new Map([['recents', family]]);
  const row = foldedRecent(key, bindings);
  const states = (...rows) => read(sidebar([], rows)).flatMap(group => group.tasks.map(task => task.state));
  assert.deepEqual(states(row, recent(key, 'working')), ['running']);
  assert.deepEqual(states(recent(key, 'input'), row), ['input']);
  assert.deepEqual(states(row, foldedRecent('local:client-new-thread:two', bindings)), ['running']);
  for (const last of [
    { ...item, key: 'local:other' }, { ...item, kind: 'remote' },
    { ...item, summary: { ...summary, hostId: 'other' } },
    { ...item, summary: { ...summary, hasUnreadTurn: undefined } },
    { ...item, summary: { ...summary, threadRuntimeStatus: { type: 'notLoaded' } } }
  ]) {
    value.last = last;
    assert.deepEqual(states(row), ['running']);
  }
  value.last = item;
  value.subs = null;
  assert.deepEqual(states(row), ['running']);
  value.subs = {};
  const other = { ...item, summary: { ...summary, conversationId: 'different' } };
  bindings.set('conflict', new Map([[key, { value: { subs: {}, last: other } }]]));
  assert.deepEqual(states(row), ['running']);
  other.summary = { ...summary, hasUnreadTurn: true };
  assert.deepEqual(states(row), ['running']);
});

test('a stale project fiber is ignored and replaced rows are resolved by id on click', () => {
  const rows = [recent('local:1', 'working')];
  const document = sidebar([project('A', { projectId: 'old', threadKeys: ['local:1'] })], rows);
  const [empty, other] = read(document);
  assert.deepEqual(empty.tasks, []);
  const [task] = other.tasks;
  const clicks = [];
  const button = id => ({ getAttribute: () => null, click: () => clicks.push(id) });
  rows[0] = { ...recent('local:2', 'working'), querySelector: () => button('other') };
  task.open();
  assert.deepEqual(clicks, []);
  rows.push({ ...recent('local:1', 'working'), querySelector: () => button('correct') });
  task.open();
  assert.deepEqual(clicks, ['correct']);
});

function projectHeader(id, label, onClick, options = {}) {
  const attributes = {
    'data-app-action-sidebar-project-id': id,
    'data-app-action-sidebar-project-label': label,
    'data-app-action-sidebar-project-collapsed': 'true',
    'data-sidebar-project-mode': 'codex',
    'data-sidebar-project-destination': 'local',
    ...options.header
  };
  const group = { getAttribute: () => 'project:' + id };
  const header = {
    getAttribute: key => attributes[key] ?? null,
    closest: () => group,
    click: () => assert.fail('header would expand the project')
  };
  const button = {
    ...metadata(options.props),
    disabled: options.disabled,
    getAttribute: key => key === 'aria-label' ? options.name ?? `在 ${label} 中开始新聊天` : null,
    hasAttribute: () => false,
    closest: () => header,
    click: onClick
  };
  const menu = {
    ...button,
    disabled: false,
    hasAttribute: key => key === 'aria-haspopup',
    click: () => assert.fail('project menu must not open')
  };
  header.querySelectorAll = () => options.menuOnly ? [menu] : [menu, button];
  return header;
}

test('newTask follows a collapsed project by id across a remount, even with duplicate labels', () => {
  const clicks = [];
  const make = (id, tag) => projectHeader(id, 'Shared', () => clicks.push(tag));
  const headers = [make('A', 'old'), make('B', 'other')];
  const [a, b] = read(sidebar(headers, []));
  assert.equal(typeof a.newTask, 'function');
  assert.equal(typeof b.newTask, 'function');
  assert.deepEqual(clicks, []);
  headers[0] = make('C', 'recycled');
  assert.equal(a.newTask(), false);
  headers.push(projectHeader('A', 'Renamed', () => clicks.push('current'), { name: 'Start new chat in Renamed' }));
  assert.equal(a.newTask(), true);
  assert.deepEqual(clicks, ['current']);
  headers[2] = projectHeader('A', 'Renamed', assert.fail, { disabled: true });
  assert.equal(a.newTask(), false);
});

test('newTask requires a verified native action and rejects stale or disabled controls', () => {
  const localized = { group: { projectId: 'A' }, onStartNewThread: assert.fail, newThreadLabel: 'Nouveau chat dans X' };
  const unavailable = [
    { menuOnly: true },
    { name: '项目操作' },
    { disabled: true },
    { header: { 'data-sidebar-project-mode': 'chatgpt' } },
    { header: { 'data-sidebar-project-destination': null } },
    { props: { ...localized, group: { projectId: 'B' }, newThreadLabel: '在 X 中开始新聊天' } },
    { props: { ...localized, newThreadDisabledReason: 'Missing' }, name: localized.newThreadLabel }
  ];
  for (const options of unavailable) {
    const [a] = read(sidebar([projectHeader('A', 'X', assert.fail, options)], []));
    assert.equal(a.newTask, undefined);
  }
  let opened = 0;
  const header = projectHeader('A', 'X', () => opened++, { name: localized.newThreadLabel, props: localized });
  const [a, ungrouped] = read(sidebar([header], [recent('local:1', 'working')]));
  assert.equal(ungrouped.newTask, undefined);
  assert.equal(a.newTask(), true);
  assert.equal(opened, 1);
});
