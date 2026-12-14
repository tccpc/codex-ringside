'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { ringsideModelCandidates } = require('../src/model-order.js');

const source = fs.readFileSync(require.resolve('../src/task-routing.js'), 'utf8');
const choose = new Function('ringsideModelCandidates', source + '\nreturn ringsideTaskChoice;')(ringsideModelCandidates);
const levels = ['low', 'medium', 'high', 'xhigh', 'max', 'ultra'];

function fixture() {
  const model = (id, speeds) => ({ model: id, supportedReasoningEfforts: levels.map(reasoningEffort => ({ reasoningEffort })),
    serviceTiers: speeds.map(id => ({ id })) });
  const sol = model('gpt-6.2-sol', ['priority', 'ultrafast']);
  const astra = model('gpt-6.3-astra', ['fast']);
  const luna = model('gpt-6-luna', ['priority']);
  const models = [sol, astra, luna];
  const picker = {
    model: sol.model, models, modelOptions: models.map(model => ({ model, disabledReason: null })),
    powerSelections: levels.map(reasoningEffort => ({ model: sol.model, reasoningEffort })),
    onBeforeSelectModel: () => true
  };
  const prefs = {
    autoModel: true, simpleModel: luna.model, regularModel: sol.model, complexModel: astra.model,
    autoSpeed: true, allowFast: true, allowUltrafast: true, effortMin: 'low', effortMax: 'ultra'
  };
  const speed = { serviceTierAccess: { fast: true, ultrafast: true },
    serviceTierSettings: { availableOptions: [{ value: null }, { value: 'priority' }, { value: 'ultrafast' }] } };
  const entries = [speed];
  const route = (difficulty, desired = difficulty) => choose({ picker, entries, prefs, levels, difficulty, desired });
  return { route, picker, prefs, speed, entries, sol, astra, luna };
}

test('the execution model and speed use original task difficulty even if effort is fixed', () => {
  const { route, prefs, sol, astra, luna } = fixture();
  prefs.effortMin = prefs.effortMax = 'high';
  assert.deepEqual(route('low'), { model: luna.model, effort: 'high', tier: null });
  assert.deepEqual(route('medium'), { model: sol.model, effort: 'high', tier: 'priority' });
  assert.deepEqual(route('max'), { model: astra.model, effort: 'high', tier: 'fast' });
  prefs.autoModel = false;
  assert.deepEqual(route('high'), { model: sol.model, effort: 'high', tier: 'ultrafast' });
  prefs.autoSpeed = false;
  assert.deepEqual(route('high'), { model: sol.model, effort: 'high', tier: undefined });
});

test('only enabled, entitled speeds available on the target are offered, including Fast aliases', () => {
  const { route, prefs, speed, picker } = fixture();
  prefs.allowFast = false;
  assert.equal(route('medium').tier, null);
  assert.equal(route('high').tier, null);
  prefs.autoModel = false;
  assert.equal(route('high').tier, 'ultrafast');
  prefs.allowUltrafast = false;
  assert.equal(route('high').tier, null);
  prefs.allowFast = prefs.allowUltrafast = true;
  speed.serviceTierAccess.ultrafast = false;
  assert.equal(route('high').tier, 'priority');
  speed.serviceTierSettings.availableOptions = [{ value: null }];
  assert.equal(route('high').tier, null);
  speed.hasManagedNewThreadServiceTier = true;
  assert.equal(route('high').tier, undefined);
  speed.hasManagedNewThreadServiceTier = false;
  picker.serviceTierOptionsLoading = true;
  assert.equal(route('high').tier, undefined);
});

test('missing, restricted and incompatible execution models keep the original model', () => {
  for (const limit of [
    ({ picker }) => { picker.modelOptions = []; },
    ({ picker }) => { picker.modelOptions[1].disabledReason = 'quota'; },
    ({ picker, astra }) => { picker.hiddenModelIds = [astra.model]; },
    ({ picker, astra }) => { picker.lockedModelSlug = astra.model; },
    ({ astra }) => { astra.hidden = true; },
    ({ astra }) => { astra.supportedReasoningEfforts = []; },
    ({ entries }) => { entries.push({ isModelLocked: true }); },
    ({ entries }) => { entries.push({ isAutoReviewRequiredForModel: () => true }); },
    ({ astra, prefs }) => { astra.model = prefs.complexModel = 'gpt-daybreak'; }
  ]) {
    const f = fixture();
    limit(f);
    assert.equal(f.route('high').model, f.sol.model);
  }
});

test('a hidden effort cannot be chosen or forced outside the configured interval', () => {
  const { route, entries, astra, prefs } = fixture();
  entries.push(new Set(['medium', 'xhigh']));
  assert.deepEqual(route('high'), { model: astra.model, effort: 'medium', tier: 'fast' });
  prefs.effortMin = 'high';
  assert.equal(route('high').effort, 'xhigh');
  prefs.effortMax = 'high';
  assert.equal(route('high'), null);
});

test('Max and Ultra require enabled levels or an eligible preset for the actual target', () => {
  for (const level of ['max', 'ultra']) {
    const { route, picker, entries, astra } = fixture();
    // Only the current model's slider is present. The target advertises all
    // six levels in its catalog, including levels disabled in user settings.
    assert.equal(route(level).effort, 'xhigh');
    const preset = { model: astra.model, reasoningEffort: level };
    picker.powerSelections.push(preset);
    assert.equal(route(level).effort, level);
    const visible = new Set(['low', 'medium', 'high', 'xhigh']);
    entries.push(visible);
    assert.equal(route(level).effort, 'xhigh');
    visible.add(level);
    for (const key of ['isLocked', 'isCurrentOnly', 'disabled', 'disabledReason']) {
      preset[key] = true;
      assert.equal(route(level).effort, 'xhigh');
      delete preset[key];
    }
    picker.powerSelections.pop();
    assert.equal(route(level).effort, level);
    astra.supportedReasoningEfforts = [{ reasoningEffort: 'high' }];
    assert.equal(route(level).effort, 'high');
  }
});

test('a missing Max never implies Ultra unless Ultra is requested or is the configured floor', () => {
  const { route, prefs, entries, astra } = fixture();
  entries.push(new Set(levels));
  prefs.modelMin = prefs.modelMax = astra.model;
  astra.supportedReasoningEfforts = [{ reasoningEffort: 'high' }, { reasoningEffort: 'ultra' }];
  assert.equal(route('max').effort, 'high');
  assert.equal(route('ultra', 'max').effort, 'high');
  assert.equal(route('max', 'ultra').effort, 'ultra');
  prefs.effortMin = 'max';
  assert.equal(route('max'), null);
  prefs.effortMin = 'ultra';
  assert.equal(route('low').effort, 'ultra');
  prefs.effortMin = 'low';
  prefs.effortMax = 'max';
  assert.equal(route('ultra').effort, 'high');
});

test('execution bounds apply to all difficulties and do not change the effort or promote the speed', () => {
  const { route, prefs, picker, luna, sol, astra } = fixture();
  prefs.modelMin = sol.model;
  assert.deepEqual(route('low'), { model: sol.model, effort: 'low', tier: null });
  assert.equal(route('high').model, astra.model);
  prefs.modelMax = sol.model;
  assert.deepEqual(route('high'), { model: sol.model, effort: 'high', tier: 'ultrafast' });
  prefs.modelMin = '';
  prefs.modelMax = luna.model;
  assert.deepEqual(route('high'), { model: luna.model, effort: 'high', tier: 'priority' });
  picker.modelOptions.reverse();
  assert.equal(route('medium').model, luna.model);
  prefs.autoModel = false;
  assert.equal(route('high').model, sol.model);
});

test('only eligible in-range models can replace a disabled target, even when the current model is out of range', () => {
  const { route, prefs, picker, sol, astra, luna } = fixture();
  prefs.modelMax = sol.model;
  picker.model = astra.model;
  picker.modelOptions.find(item => item.model === sol).disabledReason = 'unavailable';
  assert.equal(route('high').model, luna.model);
  prefs.modelMin = sol.model;
  assert.equal(route('high'), null);
  prefs.modelMin = 'gpt-6.1-terra';
  assert.equal(route('low'), null);
  picker.modelOptions.find(item => item.model === sol).disabledReason = null;
  assert.equal(route('low').model, sol.model);
  sol.supportedReasoningEfforts = [{ reasoningEffort: 'medium' }];
  prefs.effortMin = 'high';
  assert.equal(route('high'), null);
});

test('execution ranking is deterministic and independent of the judge and picker order', () => {
  assert.deepEqual(ringsideModelCandidates('gpt-6.2-sol', 'gpt-6.1-sol', 'gpt-6-astra'),
    ['gpt-6.2-sol', 'gpt-6.1-sol', 'gpt-6-astra']);
  assert.deepEqual(ringsideModelCandidates('gpt-6.2-sol', 'gpt-6.2-astra', 'gpt-6-luna'), []);
  assert.deepEqual(ringsideModelCandidates('gpt-6.2-sol', 'no-such-model', ''), []);
  assert.deepEqual(ringsideModelCandidates('gpt-future-model', '', ''), ['gpt-future-model']);
});
