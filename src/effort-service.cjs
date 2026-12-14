'use strict';
const { judgeEffort } = require('./effort-judge.cjs');
const { createRingsideReviewBudget } = require('./effort-timing.js');

const LEVELS = ['low', 'medium', 'high', 'xhigh', 'max', 'ultra'];
const FEATURED = { 'gpt-6-luna': 'GPT-6 Luna', 'gpt-6.2-sol': 'GPT-6.2 Sol' };

// Keep the account's model list separate from the user's saved preference.
// Only ChatGPT sign-in is eligible. Never silently fall back to a paid API key.
async function readEffortModels(client) {
  const { account } = await client.request('account/read', { refreshToken: false });
  if (account?.type !== 'chatgpt') return [];
  const models = new Map();
  let cursor;
  do {
    const page = await client.request('model/list', {
      modelProvider: 'openai', includeHidden: false, limit: 100, cursor
    });
    for (const item of page.data) {
      const id = item?.model;
      if (typeof id !== 'string' || !/^gpt-[A-Za-z0-9][A-Za-z0-9._-]{0,123}$/.test(id) ||
          item.hidden || /cyber|daybreak/i.test(id) || !Array.isArray(item.supportedReasoningEfforts)) continue;
      const efforts = item.supportedReasoningEfforts.map(option => option?.reasoningEffort);
      if (!efforts.some(level => LEVELS.includes(level))) continue;
      const display = typeof item.displayName === 'string' ? item.displayName.trim() : '';
      const label = FEATURED[id] ?? (display || id).replace(/^(GPT-[\d.]+)-/, '$1 ');
      // Execution can use any supported effort. The judge always requests low.
      models.set(id, efforts.includes('low') ? { id, label } : { id, label, canJudge: false });
    }
    cursor = page.nextCursor;
  } while (cursor);
  const preferred = Object.keys(FEATURED).map(id => models.get(id)).filter(Boolean);
  return preferred.concat([...models.values()].filter(item => !FEATURED[item.id]));
}

function createEffortService({ config, publish, judge = judgeEffort, now = Date.now }) {
  let client, loading, nextRefresh = 0, models = [];
  const jobs = new Map();
  const budgets = new WeakMap();

  function canJudge(id) {
    return models.some(model => model.id === id && model.canJudge !== false);
  }

  function cancel(session) {
    const job = jobs.get(session);
    jobs.delete(session);
    job?.abort();
  }

  function reset() {
    for (const session of jobs.keys()) cancel(session);
    client = loading = null;
    nextRefresh = 0;
    models = [];
    publish(models);
  }

  // Never hold up the usage poll or an edit to background settings.
  function sync(current) {
    const prefs = config();
    if (client && (current !== client || !prefs.autoEffort)) reset();
    if (!current || !prefs.autoEffort) return;
    for (const [session, job] of jobs) {
      if (job.model !== prefs.effortJudge || prefs.effortMin === prefs.effortMax) cancel(session);
    }
    client = current;
    if (loading || now() < nextRefresh) return loading;
    const request = readEffortModels(client).catch(() => []);
    loading = request;
    return request.then(list => {
      if (loading !== request) return;
      loading = null;
      models = list;
      for (const [session, job] of jobs) {
        if (!canJudge(job.model)) cancel(session);
      }
      nextRefresh = now() + (list.length ? 600000 : 60000);
      return publish(list);
    });
  }

  // Renderer messages cannot choose a command, provider, output schema or an
  // arbitrary model. Check the actual persisted choice before every request.
  async function classify(session, payload) {
    if (typeof payload !== 'string' || payload.length > 26000) return;
    let packet;
    try { packet = JSON.parse(payload); } catch { return; }
    const { id, model, text } = packet ?? {};
    if (typeof id !== 'string' || !/^[a-zA-Z0-9-]{1,64}$/.test(id)) return;
    if (packet.cancel === true) {
      if (jobs.get(session)?.id === id) cancel(session);
      return;
    }
    const prefs = config();
    const fallback = { id, effort: null };
    if (!prefs.autoEffort || prefs.effortMin === prefs.effortMax || !model || model !== prefs.effortJudge ||
        !canJudge(model) || typeof text !== 'string' || !text.trim() || text.length > 4096) return fallback;
    const budget = budgets.get(session) ?? createRingsideReviewBudget();
    if (!budget.take(now(), jobs.has(session))) return fallback;
    budgets.set(session, budget);
    cancel(session);
    const job = Object.assign(new AbortController(), { id, model });
    jobs.set(session, job);
    try {
      const effort = await judge({ command: client.command, model, text, signal: job.signal });
      if (jobs.get(session) !== job || !config().autoEffort || config().effortJudge !== model) return;
      return LEVELS.includes(effort) ? { id, effort } : fallback;
    } catch {
      if (!job.signal.aborted) return fallback;
    } finally {
      if (jobs.get(session) === job) jobs.delete(session);
    }
  }

  return { sync, classify, cancel, reset };
}

module.exports = { createEffortService, readEffortModels };
