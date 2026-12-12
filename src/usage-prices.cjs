'use strict';

// OpenAI Standard text prices (USD per million tokens), checked 2026-12-12.
// https://developers.openai.com/api/docs/pricing.md
// Older Codex models: https://developers.openai.com/api/docs/models/<model-id>
// Columns: ordinary input, cache read, output, optional 30-minute cache write.
const tiered = {
  'gpt-6.3-astra': [8, 0.4, 40, 10],
  'gpt-6.2-astra': [8, 0.4, 40, 10],
  'gpt-6.2-sol': [2, 0.1, 10, 2.5],
  'gpt-6.1-sol': [2, 0.1, 10, 2.5],
  'gpt-6.1-terra': [1, 0.05, 5, 1.25],
  'gpt-6-astra': [10, 1, 50, 12.5],
  'gpt-6-sol': [2, 0.2, 10, 2.5],
  'gpt-6-luna': [0.1, 0.01, 0.5, 0.125],
  'gpt-5.6-sol': [5, 0.5, 30, 6.25],
  'gpt-5.6-terra': [2, 0.2, 12, 2.5],
  'gpt-5.6-luna': [0.2, 0.02, 1.2, 0.25],
  'gpt-5.5': [5, 0.5, 30],
  'gpt-5.5-pro': [30, null, 180],
  'gpt-5.4': [2.5, 0.25, 15],
  'gpt-5.4-pro': [30, null, 180]
};

const fixed = {
  'gpt-5.4-mini': [0.75, 0.075, 4.5],
  'gpt-5.4-nano': [0.2, 0.02, 1.25],
  'gpt-5.3-codex': [1.75, 0.175, 14],
  'gpt-5.2-codex': [1.75, 0.175, 14],
  'gpt-5.2': [1.75, 0.175, 14],
  'gpt-5.2-pro': [21, null, 168],
  'gpt-5.1-codex-max': [1.25, 0.125, 10],
  'gpt-5.1-codex-mini': [0.25, 0.025, 2],
  'gpt-5.1-codex': [1.25, 0.125, 10],
  'gpt-5.1': [1.25, 0.125, 10],
  'gpt-5-codex': [1.25, 0.125, 10],
  'gpt-5': [1.25, 0.125, 10],
  'gpt-5-mini': [0.25, 0.025, 2],
  'gpt-5-nano': [0.05, 0.005, 0.4],
  'codex-mini-latest': [1.5, 0.375, 6],
  'gpt-4.1': [2, 0.5, 8],
  'gpt-4.1-mini': [0.4, 0.1, 1.6],
  'gpt-4o': [2.5, 1.25, 10],
  'gpt-4o-mini': [0.15, 0.075, 0.6]
};

// Estimate each request before aggregation. Excludes tools, nonstandard service
// tiers and regional premiums. Output already includes reasoning tokens.
function estimateUsd(model, usage) {
  if (typeof model !== 'string' || !usage) return null;
  const name = model.trim().toLowerCase().replace(/^openai\//, '');
  const id = name.startsWith('gpt-5') ? name.replace(/-\d{4}-\d{2}-\d{2}$/, '') : name;
  const hasTiers = Object.hasOwn(tiered, id);
  if (!hasTiers && !Object.hasOwn(fixed, id)) return null;
  const [normal, read, generated, written = normal] = (hasTiers ? tiered : fixed)[id];
  const { input, cached, write = 0, output } = usage;
  if (![input, cached, write, output].every(n => Number.isSafeInteger(n) && n >= 0)
    || cached + write > input || (cached > 0 && read === null)) return null;

  // https://developers.openai.com/api/docs/guides/prompt-caching
  // Cache reads and writes are disjoint subsets of input. Assume default retention.
  const inputCost = (input - cached - write) * normal + cached * (read ?? 0) + write * written;
  const long = hasTiers && input > 272000;
  return (inputCost * (long ? 2 : 1) + output * generated * (long ? 1.5 : 1)) / 1e6;
}

module.exports = { estimateUsd };
