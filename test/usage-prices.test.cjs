'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { estimateUsd } = require('../src/usage-prices.cjs');

test('Standard estimates count cached reads, writes and reasoning exactly once', () => {
  const usage = { input: 12000, cached: 4000, write: 7000, output: 200, reasoning: 100 };
  for (const id of ['gpt-6.3-astra', 'gpt-6.2-astra']) {
    assert.equal(estimateUsd(id, usage), (1000 * 8 + 4000 * 0.4 + 7000 * 10 + 200 * 40) / 1e6);
  }
  assert.equal(estimateUsd('gpt-6.2-sol', usage), 0.0219);
  assert.equal(estimateUsd('gpt-6-astra', usage), 0.1115);
  assert.equal(estimateUsd('gpt-5.3-codex', usage), (8000 * 1.75 + 4000 * 0.175 + 200 * 14) / 1e6);
});

test('tiered rates cover the entire request above 272k input tokens only', () => {
  const usage = { input: 272000, cached: 200000, write: 70000, output: 1000 };
  assert.equal(estimateUsd('gpt-6.2-astra', usage), 0.836);
  const long = { ...usage, input: 272001 };
  assert.equal(estimateUsd('gpt-6.2-astra', long), (2001 * 16 + 200000 * 0.8 + 70000 * 20 + 1000 * 60) / 1e6);
  assert.equal(estimateUsd('gpt-5.4', long), (72001 * 5 + 200000 * 0.5 + 1000 * 22.5) / 1e6);
  assert.equal(estimateUsd('gpt-5.4-mini', long), (72001 * 0.75 + 200000 * 0.075 + 1000 * 4.5) / 1e6);
});

test('Fast prices include reads, writes and long context exactly once for the selected model', () => {
  const usage = { input: 272001, cached: 200000, write: 70000, output: 1000, serviceTier: 'fast' };
  assert.equal(estimateUsd('gpt-6.3-astra', usage), (2001 * 32 + 200000 * 1.6 + 70000 * 40 + 1000 * 120) / 1e6);
  const short = { ...usage, input: 272000 };
  assert.equal(estimateUsd('openai/gpt-5.5-2026-04-23', short), (72000 * 12.5 + 200000 * 1.25 + 1000 * 75) / 1e6);
  for (const id of ['gpt-5.5', 'gpt-5.4', 'gpt-5.4-mini']) {
    assert.equal(estimateUsd(id, usage), null);
    assert.ok(estimateUsd(id, short) > 0);
  }
  assert.equal(estimateUsd('gpt-5.3-codex', short), (72000 * 3.5 + 200000 * 0.35 + 1000 * 28) / 1e6);
  assert.equal(estimateUsd('gpt-5.4-nano', short), null);
  assert.equal(estimateUsd('gpt-5.5-pro', { ...short, cached: 0 }), null);
});

test('Ultrafast uses the request timestamp for the Pacific promotion cutoff', () => {
  const at = Date.parse('2027-03-01T08:00:00Z');
  const usage = { input: 10000, cached: 2000, write: 6000, output: 500, serviceTier: 'ultrafast', at };
  for (const id of ['gpt-6.2-astra', 'gpt-6.2-sol']) {
    const base = estimateUsd(id, { ...usage, serviceTier: 'default' });
    assert.equal(estimateUsd(id, { ...usage, at: at - 1 }), 3 * base);
    assert.equal(estimateUsd(id, usage), 6 * base);
  }
  assert.equal(estimateUsd('gpt-6-astra', { ...usage, at: at - 1 }), 6 * 0.122);
  assert.equal(estimateUsd('gpt-6.3-astra', usage), null);
});

test('provider and dated model aliases preserve fractional cents without guessing variants', () => {
  const usage = { input: 1, cached: 1, output: 0 };
  assert.equal(estimateUsd(' OpenAI/GPT-5.4-2026-03-05 ', usage), 0.25 / 1e6);
  assert.equal(estimateUsd('gpt-5.1-codex-mini', usage), 0.025 / 1e6);
  for (const model of [null, '', 'gpt-6', 'gpt-5.3-codex-spark', 'gpt-5.4-pro', 'constructor', '__proto__']) {
    assert.equal(estimateUsd(model, usage), null);
  }
});

test('incomplete and inconsistent token counts stay distinct from a free request', () => {
  const zero = { input: 0, cached: 0, output: 0 };
  assert.equal(estimateUsd('gpt-5.4-pro', zero), 0);
  for (const usage of [null, {}, { ...zero, input: -1 }, { ...zero, cached: '0' },
    { ...zero, output: 0.5 }, { ...zero, write: NaN }, { ...zero, input: 3, cached: 2, write: 2 }]) {
    assert.equal(estimateUsd('gpt-6.3-astra', usage), null);
  }
});
