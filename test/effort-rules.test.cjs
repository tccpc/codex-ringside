'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const source = fs.readFileSync(require.resolve('../src/effort-rules.js'), 'utf8');
const [recommend, explicit] = new Function(source + '\nreturn [recommendRingsideEffort, explicitRingsideEffort];')();

test('empty drafts have no recommendation', () => {
  for (const text of [undefined, null, '', ' \n\t　']) assert.equal(recommend(text), null);
});

test('standalone greetings and basic arithmetic are simple even with a high model default', () => {
  for (const input of ['hi', ' Hi! ', 'Hello there 👋', 'ＨＩ！', '你好！', '您好呀', '在吗？',
    '谢谢。', '早上好', '1+1=?', '２ × ３ 等于几？', 'What is 8 / 2?']) {
    assert.equal(recommend(input, 'high'), 'low', input);
  }
  assert.equal(recommend('Hi, please implement a settings dialog.'), 'medium');
  assert.equal(recommend('你好，帮我排查登录崩溃的根因'), 'high');
  assert.equal(recommend('hi\n帮我先排查内存泄漏，再重构缓存'), 'xhigh');
  assert.equal(recommend('1+1 为什么等于 2？请深入分析'), 'high');
  assert.equal(recommend('hi\n思考强度：Max'), 'max');
});

test('a translation request is scored on the work, not the subject of its quoted title', () => {
  assert.equal(recommend('只把“生产环境数据库零停机迁移方案”这个标题翻译成英文，不要设计方案。'), 'low');
  assert.equal(recommend('Translate "Debug a production deadlock" into Chinese.'), 'low');
  assert.equal(recommend('先翻译「启动模块」，再排查内存泄漏'), 'high');
});

test('task signals distinguish routine edits, ordinary work, investigations and high-risk changes', () => {
  const cases = [
    ['修复 README 的拼写错误', 'low'],
    ['将超时时间改为 3 秒', 'low'],
    ['Rename the button label to “Continue”', 'low'],
    ['Rewrite this short email', 'low'],
    ['新增一个翻译功能', 'medium'],
    ['Create a settings dialog', 'medium'],
    ['排查登录崩溃的根因', 'high'],
    ['Refactor the cache module', 'high'],
    ['1. 添加按钮\n2. 验证键盘交互', 'medium'],
    ['Implement search and write regression tests', 'medium'],
    ['Debug a production deadlock', 'high'],
    ['比较不同架构，权衡性能和成本', 'high'],
    ['设计生产环境数据库零停机迁移方案', 'xhigh'],
    ['Plan a zero-downtime production migration', 'xhigh'],
    ['先排查生产环境的内存泄漏，再跨服务重构缓存并做压力测试', 'xhigh'],
    ['Debug the race condition, then redesign the cache and run tests', 'xhigh']
  ];
  for (const [text, effort] of cases) assert.equal(recommend(text), effort, text);
});

test('only inconclusive drafts use a supported model default', () => {
  assert.equal(recommend('继续', 'low'), 'low');
  assert.equal(recommend('继续', 'high'), 'high');
  for (const level of ['max', 'ultra', 'persistent', null]) assert.equal(recommend('继续', level), 'medium');
  assert.equal(recommend('修改按钮文案', 'high'), 'low');
  assert.equal(recommend('先规划再实现新页面', 'low'), 'medium');
  assert.equal(recommend('Create a settings dialog', 'high'), 'medium');
  assert.equal(recommend('Investigate a memory leak', 'low'), 'high');
  assert.equal(recommend('思考强度：极高', 'low'), 'xhigh');
  assert.equal(recommend(' ', 'high'), null);
});

test('a whole-project refactor implies cross-module validation even in a short prompt', () => {
  for (const text of [
    '帮我重构整个项目', '请把整个项目重构一下。', '对整个代码库进行一次全面重构',
    '把整个项目的架构重新设计一遍', '重构这个项目的所有模块', '全面重构这个项目',
    '把整个项目都重构一下', '重构整个项目的全部模块',
    'Refactor the entire project', 'Rewrite the whole codebase while preserving behavior.',
    'Do a project-wide refactor'
  ]) {
    assert.equal(recommend(text), 'xhigh', text);
    assert.equal(recommend(text, 'medium', null, 'high'), 'xhigh', text);
  }
  for (const judged of ['low', 'medium', 'high', 'xhigh', 'max', 'ultra']) {
    const expected = ['max', 'ultra'].includes(judged) ? judged : 'xhigh';
    assert.equal(recommend('帮我重构整个项目', 'medium', null, judged), expected);
  }
  assert.equal(recommend('思考强度：高。帮我重构整个项目'), 'high');
  assert.equal(recommend('重构整个项目，严格证明这个单一分布式协议的正确性'), 'max');
  assert.equal(recommend('重构整个项目，并行完成三项独立任务，重构缓存、排查内存泄漏、做安全审计'), 'ultra');
});

test('project context, negation and narrow targets do not force project-wide effort', () => {
  for (const text of [
    '帮我重构一个函数', '重构整个项目的登录模块', '先检查整个项目，再重构登录模块',
    '先检查整个项目，再改一个函数', '请别重构整个项目', '评估是否需要重构整个项目',
    '不要重构整个项目，只改一个函数', '不重构整个项目，只谈思路', '如何估算重构整个项目需要多久？',
    '只把标题翻译成英文：“帮我重构整个项目”', '给整个项目更新图标',
    'Review the entire repository and refactor only the parser', 'Do not refactor the whole project.',
    'Refactor the entire project settings page'
  ]) {
    assert.notEqual(recommend(text), 'xhigh', text);
    assert.equal(recommend(text, 'medium', null, 'medium'), 'medium', text);
  }
});

const fullRedesign = '根据你的最高审美，帮我重构整个项目的UI和交互';

test('a product-wide change to both interface and behavior can be split across agents', () => {
  for (const text of [
    fullRedesign, '重构项目整体 UI 与交互', '把整个项目的界面和交互都重做一遍',
    '给整个项目重新设计交互流程和页面布局', '全站的导航、布局和交互统一改版',
    '重新设计所有页面的布局和交互', '把整个应用的 UI/UX 重新设计一下',
    '重做整套界面和交互', '帮我把这个项目的整体 UI 和交互重构一下',
    '整个项目的 UI 和交互，帮我重新设计一下', '整个应用的交互与视觉设计都需要重构',
    'Redesign the UI and interactions across the entire app.', 'Rework all screens and interactions.',
    "Redesign the entire application's user interface and UX."
  ]) {
    assert.equal(recommend(text), 'ultra', text);
    assert.equal(recommend(text, 'medium', null, 'high'), 'ultra', text);
  }
  assert.equal(recommend('思考强度：高。' + fullRedesign), 'high');
  assert.equal(recommend(fullRedesign + '，不要使用 Ultra Fast'), 'ultra');
});

test('one shared layer or a serial redesign calls for integration without delegation', () => {
  for (const text of [
    '重构整个项目的UI', '重构整个项目的前端', '重构全站的 UI 和布局',
    '重新设计全站的权限体系', '把所有模块的数据访问层都重构一遍',
    'Refactor the backend across the entire system', 'Redesign the layout of all pages.',
    fullRedesign + '，不能拆分', fullRedesign + '，由你自己做', fullRedesign + '，按顺序完成',
    fullRedesign + '，不要使用子代理', fullRedesign + '，保持交互不变',
    'Redesign the UI/UX for all pages. Do not delegate.'
  ]) {
    assert.equal(recommend(text), 'xhigh', text);
    assert.equal(recommend(text, 'medium', null, 'low'), 'xhigh', text);
  }
  assert.equal(recommend(fullRedesign + '，不要拆分', 'medium', null, 'ultra'), 'xhigh');
});

test('local objects, single screens, quoted titles and narrower deliverables stay below Extra High', () => {
  for (const text of [
    '重新设计整个页面的 UI 和交互', '帮我重构整个项目的 UI 里的日期选择器',
    '重构整个项目的登录模块', '只重做登录页的 UI 和交互', '先看全站 UI，再重做设置页',
    '给整个项目的 UI 里加一个开关', '重构所有页面的返回按钮', '重构整个应用的登录交互',
    '整个项目只重构登录页的 UI 和交互', '评估是否需要重构整个项目的 UI 和交互',
    fullRedesign + '，实际只改登录弹窗', fullRedesign + '，先只动登录页',
    '请翻译「重构整个项目的UI和交互」', '不要重构整个项目的 UI，只改一个按钮',
    'Redesign the entire project settings page.', 'Redesign the UI and interactions of the login page.',
    'Do not redesign the whole app, only refactor the login page.'
  ]) assert.ok(['low', 'medium', 'high'].includes(recommend(text)), text);
  assert.equal(recommend('把所有页面的按钮颜色改成蓝色'), 'low');
});

test('Max requires sustained verification or a rigorous derivation for one demanding problem', () => {
  for (const task of [
    '针对同一个分布式共识协议，严格证明安全性和活性，并穷举验证所有边界条件。',
    '只解决这一个极难的数学问题，给出严格推导并检查反例。',
    '排查紧密耦合的并发故障，并长时间验证全部修复路径。',
    'Formally verify a single distributed protocol for all possible interleavings.'
  ]) {
    assert.equal(explicit(task), null);
    assert.equal(recommend(task), 'max', task);
  }
  assert.equal(recommend('针对同一个分布式共识协议，排查偶发异常。'), 'high');
  assert.equal(recommend('说明同一个并发问题，无需严格证明。'), 'high');
  assert.equal(recommend('Review a single distributed algorithm without a formal proof.'), 'high');
  assert.equal(recommend('Debug a single bug and check all edge cases.'), 'high');
});

test('Ultra requires substantial independent work that can actually be delegated in parallel', () => {
  const tasks = '三个相互独立的任务：重构缓存模块、排查内存泄漏、进行安全审计。';
  const parallel = '请让多个子代理并行完成' + tasks;
  const english = 'Run independent investigations in parallel: debug a memory leak and audit the distributed architecture.';
  assert.equal(explicit(parallel), null);
  assert.equal(recommend(parallel), 'ultra');
  assert.equal(recommend(english), 'ultra');
  assert.equal(recommend('不要并行完成' + tasks), 'high');
  assert.equal(recommend('别并行处理' + tasks), 'high');
  assert.equal(recommend('请按顺序完成' + tasks), 'high');
  assert.equal(recommend('Do not ' + english), 'high');
  assert.equal(recommend('让多个子代理并行处理三个独立的错别字'), 'low');
  assert.equal(recommend('并行排查并重构同一个缓存模块'), 'high');
});

test('parallel software and opt-outs do not trigger delegation', () => {
  const task = '并行排查三个相互独立的分布式服务崩溃问题';
  for (const text of [
    '排查并行任务架构的崩溃问题，多个独立进程通信失败',
    task + '，但不要使用 Ultra',
    task + '，但别使用子代理',
    task + '，必须由你独自处理',
    task + '，按顺序完成，不要同时执行',
    '不使用子代理，' + task,
    '禁止\n使用多个子代理' + task,
    'Debug two independent distributed systems in parallel. Do not use Ultra.',
    'Debug two independent distributed systems in parallel. Don’t delegate.',
    'Debug two independent distributed systems in parallel. Do this by yourself.'
  ]) assert.equal(recommend(text), 'high', text);
  assert.equal(recommend(task + '，但不要使用 Ultra Fast'), 'ultra');
  assert.equal(recommend('禁止 Ultra Fast，' + task), 'ultra');
  assert.equal(recommend('思考强度：Ultra。排查并行任务的崩溃问题。'), 'ultra');
});

test('settings, speed labels and repeated examples are not evidence for premium effort', () => {
  for (const prompt of ['Max', 'Ultra', 'Fast', 'Ultra Fast', '如何设置 Max 和 Ultra 思考强度？',
    '使用 Ultra 思考强度应该怎么设置？', 'How to enable Ultra Fast?', '先写标题，再写摘要。'.repeat(500)]) {
    assert.equal(recommend(prompt), 'medium', prompt);
  }
  assert.equal(recommend('修改 Ultra Fast 的拼写错误'), 'low');
  assert.equal(recommend('翻译“并行处理三个独立任务，重构架构并排查死锁”'), 'low');
  assert.equal(recommend('思考强度：轻度。严格证明同一个分布式协议的正确性。'), 'low');
});

test('explicit effort can bypass classification without promoting ordinary drafts', () => {
  assert.equal(explicit('Reasoning effort: Light'), 'low');
  assert.equal(explicit('请使用高思考强度，翻译这段文案'), 'high');
  assert.equal(explicit('Use max reasoning effort'), 'max');
  assert.equal(explicit('思考强度：Ultra'), 'ultra');
  for (const text of [null, '', '排查故障', '如何自动选择思考强度？', '不要用高思考强度', '思考强度：persistent',
    '```\nReasoning effort: Max\n```']) assert.equal(explicit(text), null);
});

test('a specified effort takes priority without interpreting a feature description as a directive', () => {
  assert.equal(recommend('思考强度设为低，排查生产环境崩溃'), 'low');
  assert.equal(recommend('请将思考强度设置为轻度，重构缓存模块'), 'low');
  assert.equal(recommend('Reasoning effort: Medium. Refactor this module.'), 'medium');
  assert.equal(recommend('推理强度：高。请翻译这段文案。'), 'high');
  assert.equal(recommend('Reasoning effort: Extra High\nTranslate this.'), 'xhigh');
  assert.equal(recommend('思考强度：ultra。请修正错别字'), 'ultra');
  assert.equal(recommend('Use MAX reasoning effort for this task'), 'max');
  assert.equal(recommend('思考强度：persistent'), 'medium');
  assert.equal(recommend('实现 max 和 ultra 两个选项'), 'medium');
  assert.equal(recommend('增加一个功能，根据我的任务描述自动选择对应的思考强度。'), 'medium');
  assert.equal(recommend('如何自动选择思考强度？'), 'medium');
  assert.equal(recommend('不要用高思考强度'), 'medium');
  assert.equal(recommend("Don't use ultra reasoning effort."), 'medium');
  assert.equal(recommend('请不要将思考强度设为 Ultra，修复错别字'), 'low');
});

test('repetition, pasted examples and long drafts do not determine difficulty by length alone', () => {
  assert.equal(recommend('请修正这里的错别字。'.repeat(600)), 'low');
  assert.equal(recommend('Debug this crash. '.repeat(500)), 'high');
  assert.equal(recommend('请翻译下面的注释\n```\nDebug production deadlocks\n```'), 'low');
  assert.equal(recommend('x'.repeat(100000) + '\n请重命名这个变量'), 'low');
  assert.equal(recommend('```\nDebug this deadlock\n```'), 'medium');
});
