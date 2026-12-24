'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const {
  MIN_POLL_MS,
  RETRY_FALLBACK_MS,
  buildForecastSnapshot,
  createResetForecastService,
  evaluateForecastAlert,
  parseRetryAfterMs,
  parseZhResetsMarkdown,
  safeHttpsUrl
} = require('../src/reset-forecast.cjs');

const sampleForecast = (overrides = {}) => ({
  apiVersion: '1',
  generatedAt: '2026-12-23T13:35:10.877Z',
  refreshIntervalSeconds: 300,
  lastResetAt: '2026-12-19T21:52:32.000Z',
  headline: 'A reset looks unlikely, and this wait is right on the average',
  next24Hours: { probability: 0.212, low: 0.08, high: 0.409 },
  nearTerm: { hours: 6, probability: 0.022, low: 0.01, high: 0.096 },
  comparisons: {
    withoutHints: { sixHours: 0.022, twentyFourHours: 0.212 }
  },
  liveAccuracy: {
    twentyFourHours: { skill: 0.10174 },
    sixHours: { skill: 0.11593 },
    currentModel: {
      twentyFourHours: { skill: 0.15498 },
      sixHours: { skill: 0.13102 }
    }
  },
  recording: 'saved',
  ...overrides
});

const sampleStats = () => ({
  lastResetAt: '2026-12-19T21:52:32.000Z',
  hoursSinceLastReset: 87.7,
  resetsLast7Days: 1,
  resetsLast30Days: 5,
  totalResets: 76,
  gaps: { recentMeanDays: 3.8, recentMedianDays: 2.8 }
});

const sampleResetsStatus = (overrides = {}) => ({
  data: {
    latest_reset: {
      id: '2134413765903069224',
      reset_type: 'regular',
      announced_at: '2026-12-19T22:21:11.000Z',
      text: 'Back to 100%. What will you do this weekend?',
      source: { type: 'x_post', author: 'thsottiaux', url: 'https://x.com/thsottiaux/status/2134413765903069224' }
    },
    scheduled_reset: null,
    active_watch: null,
    stats: {
      total: 78,
      last_reset_at: '2026-12-19T22:21:11.000Z',
      days_since_last: 4.2,
      avg_interval_days: 6
    },
    ...overrides
  },
  meta: { api_version: 'v1', generated_at: '2026-12-24T03:01:25.784Z' }
});

const sampleResetsList = () => ({
  data: [
    {
      id: '2134413765903069224',
      reset_type: 'regular',
      announced_at: '2026-12-19T22:21:11.000Z',
      text: 'Back to 100%. What will you do this weekend?',
      source: { type: 'x_post', author: 'thsottiaux', url: 'https://x.com/thsottiaux/status/2134413765903069224' }
    },
    {
      id: '2131602423676641488',
      reset_type: 'regular',
      announced_at: '2026-12-12T04:09:55.000Z',
      text: 'Happy GPT-6.3 Astra day. Reset landed.',
      source: { type: 'x_post', author: 'thsottiaux', url: 'https://x.com/thsottiaux/status/2131602423676641488' }
    },
    {
      id: '2125853628250599730',
      reset_type: 'banked',
      announced_at: '2026-11-26T07:26:16.000Z',
      text: 'Banked reset is online',
      source: { type: 'x_post', author: 'thsottiaux', url: 'javascript:alert(1)' }
    },
    {
      id: '2120999993079451919',
      reset_type: 'banked',
      announced_at: '2026-11-12T21:59:39.000Z',
      text: 'Banked reset credit activated',
      source: { type: 'x_post', author: 'thsottiaux', url: 'https://x.com/thsottiaux/status/2120999993079451919' }
    }
  ]
});

const sampleZhMarkdown = `
## Codex 重置公告

### \`2026-12-19T22:21:11.000Z\` · 常规重置

> 回到100%。
> 这个周末你会做什么？

[查看公告](https://x.com/thsottiaux/status/2134413765903069224)

### \`2026-12-12T04:09:55.000Z\` · 常规重置

> GPT-6.3 Astra 日快乐。重置已落地。

[查看公告](https://x.com/thsottiaux/status/2131602423676641488)

### \`2026-11-26T07:26:16.000Z\` · 备用重置额度

> 可自行兑换的预存重置已上线

[查看公告](https://x.com/thsottiaux/status/2125853628250599730)

## 常见问题
`;

test('safeHttpsUrl allows only https URLs', () => {
  assert.equal(safeHttpsUrl('https://codex.lunarwerx.com/'), 'https://codex.lunarwerx.com/');
  assert.equal(safeHttpsUrl('http://codex.lunarwerx.com/'), null);
  assert.equal(safeHttpsUrl('javascript:alert(1)'), null);
  assert.equal(safeHttpsUrl('not-a-url'), null);
});

test('parseRetryAfterMs handles seconds, HTTP dates and invalid headers', () => {
  const now = Date.parse('2026-12-23T12:00:00.000Z');
  assert.equal(parseRetryAfterMs('60', now), 60000);
  assert.equal(parseRetryAfterMs('1', now), 5000);
  assert.equal(parseRetryAfterMs('Wed, 23 Dec 2026 12:02:00 GMT', now), 120000);
  assert.equal(parseRetryAfterMs('invalid', now), RETRY_FALLBACK_MS);
  assert.equal(parseRetryAfterMs(null, now), RETRY_FALLBACK_MS);
});

test('parseZhResetsMarkdown extracts localized quotes, reset types, IDs and safe links', () => {
  const entries = parseZhResetsMarkdown(sampleZhMarkdown);
  assert.equal(entries.length, 3);
  assert.equal(entries[0].id, '2134413765903069224');
  assert.equal(entries[0].resetType, 'regular');
  assert.equal(entries[0].zhText, '回到100%。 这个周末你会做什么？');
  assert.equal(entries[2].resetType, 'banked');
  assert.equal(entries[2].zhText, '可自行兑换的预存重置已上线');
});

test('buildForecastSnapshot merges LunarWerx probabilities with Codex Resets Chinese records and degrades gracefully', () => {
  const now = Date.parse('2026-12-24T03:00:00.000Z');
  const merged = buildForecastSnapshot({
    forecast: sampleForecast(),
    stats: sampleStats(),
    resetsStatus: sampleResetsStatus(),
    resetsList: sampleResetsList(),
    zhMarkdown: sampleZhMarkdown,
    now
  });
  assert.equal(merged.status, 'ready');
  assert.deepEqual(merged.next24h, { probability: 21, low: 8, high: 41 });
  assert.equal(merged.totalResets, 78);
  assert.equal(merged.recentResets.length, 4);
  assert.equal(merged.recentResets[0].resetType, 'regular');
  assert.equal(merged.recentResets[0].zhText, '回到100%。 这个周末你会做什么？');
  assert.equal(merged.recentResets[0].gapDays, 7.8);
  assert.equal(merged.recentResets[2].resetType, 'banked');
  assert.equal(merged.recentResets[2].url, null);
  assert.equal(merged.recentResets[2].zhText, '可自行兑换的预存重置已上线');
  assert.equal(merged.recentResets[3].zhText, null);
  assert.equal(merged.sources.forecastUrl, 'https://codex.lunarwerx.com/');
  assert.equal(merged.sources.resetsUrl, 'https://codex-resets.com/zh-CN');

  // Works when LunarWerx is unavailable and only Codex Resets responds.
  const resetsOnly = buildForecastSnapshot({
    resetsStatus: sampleResetsStatus(),
    resetsList: sampleResetsList(),
    zhMarkdown: sampleZhMarkdown,
    now
  });
  assert.equal(resetsOnly.status, 'ready');
  assert.equal(resetsOnly.next24h, null);
  assert.equal(resetsOnly.recentResets[0].zhText, '回到100%。 这个周末你会做什么？');
});

test('evaluateForecastAlert ranks scheduled, landed, watch/hint, high and normal states correctly', () => {
  const now = Date.parse('2026-12-23T14:00:00.000Z');
  const base = buildForecastSnapshot({
    forecast: sampleForecast({
      lastResetAt: '2026-12-19T21:52:32.000Z',
      next24Hours: { probability: 0.21, low: 0.08, high: 0.41 }
    }),
    now
  });
  assert.equal(evaluateForecastAlert(base, { threshold: 40, now }).level, 'normal');
  assert.equal(evaluateForecastAlert(base, { threshold: 20, now }).level, 'high');

  const expiredWatch = buildForecastSnapshot({
    forecast: sampleForecast({ next24Hours: { probability: 0.15, low: 0.05, high: 0.3 } }),
    resetsStatus: sampleResetsStatus({
      active_watch: {
        level: 'strong',
        reset_chance_percent: 70,
        forecast_window: 'today',
        observed_at: '2026-12-22T10:00:00.000Z',
        expires_at: '2026-12-23T10:00:00.000Z',
        text: 'Old hint',
        source: { type: 'x_post', author: 'thsottiaux', url: 'https://x.com/thsottiaux/status/2' }
      }
    }),
    now
  });
  assert.equal(expiredWatch.activeWatch, null);
  assert.equal(evaluateForecastAlert(expiredWatch, { threshold: 40, now }).level, 'normal');

  const activeWatch = buildForecastSnapshot({
    forecast: sampleForecast({ next24Hours: { probability: 0.15, low: 0.05, high: 0.3 } }),
    resetsStatus: sampleResetsStatus({
      active_watch: {
        level: 'elevated',
        reset_chance_percent: 55,
        forecast_window: 'tonight',
        observed_at: '2026-12-23T13:00:00.000Z',
        expires_at: '2026-12-23T18:00:00.000Z',
        text: 'Watch hint',
        source: { type: 'x_post', author: 'thsottiaux', url: 'https://x.com/thsottiaux/status/3' }
      }
    }),
    now
  });
  assert.equal(evaluateForecastAlert(activeWatch, { threshold: 40, now }).level, 'hint');

  const scheduled = buildForecastSnapshot({
    resetsStatus: sampleResetsStatus({
      scheduled_reset: {
        id: '999',
        status: 'scheduled',
        reset_type: 'regular',
        announced_at: '2026-12-23T12:00:00.000Z',
        scheduled_for: '2026-12-24T00:00:00.000Z',
        text: 'Reset landing tomorrow',
        source: { type: 'x_post', author: 'thsottiaux', url: 'https://x.com/thsottiaux/status/999' }
      }
    }),
    now
  });
  assert.equal(evaluateForecastAlert(scheduled, { threshold: 40, now }).level, 'scheduled');

  const landed = buildForecastSnapshot({
    forecast: sampleForecast({
      lastResetAt: '2026-12-23T13:30:00.000Z',
      next24Hours: { probability: 0.65, low: 0.4, high: 0.85 }
    }),
    now
  });
  assert.equal(evaluateForecastAlert(landed, { threshold: 40, now }).level, 'landed');
  assert.equal(evaluateForecastAlert({ enabled: false, status: 'disabled' }, { threshold: 20, now }).level, 'none');
});

test('createResetForecastService fetches dual sources, throttles polling, respects 503 Retry-After and supports live toggles', async () => {
  let clock = Date.parse('2026-12-23T12:00:00.000Z');
  let mode = 'ok';
  const calls = [];
  const updates = [];

  const fetchImpl = async url => {
    calls.push(url);
    if (mode === '503') {
      return {
        ok: false,
        status: 503,
        headers: { get: name => (name.toLowerCase() === 'retry-after' ? '90' : null) }
      };
    }
    if (url.endsWith('/zh-CN.md')) {
      return { ok: true, status: 200, headers: { get: () => null }, text: async () => sampleZhMarkdown };
    }
    const body = url.includes('/api/v1/stats')
      ? sampleStats()
      : url.includes('/api/v1/status')
        ? sampleResetsStatus()
        : url.includes('/api/v1/resets')
          ? sampleResetsList()
          : sampleForecast();
    return {
      ok: true,
      status: 200,
      headers: { get: () => null },
      json: async () => body
    };
  };

  const service = createResetForecastService({
    fetchImpl,
    now: () => clock,
    onUpdate: snapshot => updates.push(snapshot)
  });

  await service.tick();
  assert.equal(calls.length, 5);
  assert.equal(updates.at(-1).status, 'ready');
  assert.equal(updates.at(-1).threshold, 40);
  assert.equal(updates.at(-1).recentResets[0].zhText, '回到100%。 这个周末你会做什么？');

  // Within the 300s poll window no extra request is issued.
  clock += 60000;
  await service.tick();
  assert.equal(calls.length, 5);

  // Changing threshold republishes immediately without refetching.
  const beforeThreshold = updates.length;
  service.configure({ enabled: true, threshold: 25 });
  assert.equal(calls.length, 5);
  assert.equal(updates.length, beforeThreshold + 1);
  assert.equal(updates.at(-1).threshold, 25);

  // Disabling immediately publishes disabled state and blocks future requests.
  clock += MIN_POLL_MS;
  service.configure({ enabled: false, threshold: 25 });
  assert.equal(updates.at(-1).status, 'disabled');
  await service.tick();
  assert.equal(calls.length, 5);

  // Re-enabling fetches immediately; 503 triggers Retry-After backoff while preserving fresh cache.
  mode = '503';
  service.configure({ enabled: true, threshold: 25 });
  await service.tick();
  assert.equal(calls.length, 10);
  assert.equal(service.getSnapshot().status, 'ready');

  clock += 30000;
  await service.tick();
  assert.equal(calls.length, 10);

  clock += 61000;
  mode = 'ok';
  await service.tick();
  assert.equal(calls.length, 15);
  assert.equal(service.getSnapshot().status, 'ready');
});
