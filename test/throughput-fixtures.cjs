'use strict';
const { parser, snapshot } = require('../src/throughput.cjs');

// All event times are millisecond offsets from the same synthetic epoch.
const id = '00000000-0000-0000-0000-000000000001';
const group = JSON.stringify(['m', 'standard']);
const event = (ms, payload, type = 'event_msg') =>
  JSON.stringify({ timestamp: new Date(1000000 + ms), type, payload }) + '\n';
const start = (ms) => event(ms, { type: 'task_started', turn_id: String(ms) });
const settings = (ms, model = 'm', provider = 'openai', service_tier = 'default') =>
  event(ms, { model, model_provider_id: provider, service_tier }, 'turn_context');
const batch = (ms, n, model = 'm', extra = {}) =>
  event(ms, { response_id: 'r' + ms, model, usage: { output_tokens: n }, ...extra }, 'token_usage_record');
const count = (ms, total, n) =>
  event(ms, {
    type: 'token_count',
    info: { total_token_usage: { output_tokens: total }, last_token_usage: { output_tokens: n } }
  });
const done = (ms, delay = 0) => event(ms, { type: 'task_complete', time_to_first_token_ms: delay });
function measure(text) {
  const state = parser.init();
  for (const line of text.trim().split('\n')) parser.line(state, Buffer.from(line));
  return snapshot(state);
}
module.exports = { id, group, event, start, settings, batch, count, done, measure };
