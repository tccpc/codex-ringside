'use strict';
// Fetches public Codex reset forecasts (LunarWerx) and localized reset status/history (Codex Resets)
// without sending any local or account data.

const FORECAST_BASE_URL = 'https://codex.lunarwerx.com';
const RESETS_BASE_URL = 'https://codex-resets.com';
const MIN_POLL_MS = 300000;
const RETRY_FALLBACK_MS = 60000;
const MIN_RETRY_MS = 5000;
const STALE_AFTER_MS = 15 * 60 * 1000;
const RECENT_RESET_MS = 2 * 60 * 60 * 1000;
const SCHEDULED_GRACE_MS = 2 * 60 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 10000;
const HINT_BOOST_DELTA = 0.015;
const DEFAULT_FORECAST_THRESHOLD = 40;
const MIN_FORECAST_THRESHOLD = 20;
const MAX_FORECAST_THRESHOLD = 80;
const THRESHOLD_STEP = 5;
const MAX_RECENT_RESETS = 4;
const TIME_MATCH_TOLERANCE_MS = 10 * 60 * 1000;

const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const cleanText = (value, maxLength = 240) => {
  if (typeof value !== 'string') return null;
  const trimmed = value.replace(/\s+/g, ' ').trim();
  return trimmed ? trimmed.slice(0, maxLength) : null;
};

function safeHttpsUrl(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function extractStatusId(url) {
  if (typeof url !== 'string') return null;
  const match = /\/status\/(\d+)/.exec(url);
  return match ? match[1] : null;
}

function toPercent(fraction) {
  if (!Number.isFinite(fraction) || fraction < 0 || fraction > 1) return null;
  return Math.round(fraction * 100);
}

function toSkillPercent(skill) {
  if (!Number.isFinite(skill)) return null;
  return Math.round(skill * 1000) / 10;
}

function clampThreshold(value) {
  if (!Number.isFinite(value)) return DEFAULT_FORECAST_THRESHOLD;
  const clamped = Math.min(MAX_FORECAST_THRESHOLD, Math.max(MIN_FORECAST_THRESHOLD, value));
  return Math.round(clamped / THRESHOLD_STEP) * THRESHOLD_STEP;
}

function parseRetryAfterMs(headerValue, now = Date.now()) {
  if (typeof headerValue !== 'string' || !headerValue.trim()) return RETRY_FALLBACK_MS;
  const raw = headerValue.trim();
  if (/^\d+(?:\.\d+)?$/.test(raw)) {
    return Math.max(MIN_RETRY_MS, Math.round(Number(raw) * 1000));
  }
  const timestamp = Date.parse(raw);
  if (Number.isFinite(timestamp)) {
    return Math.max(MIN_RETRY_MS, timestamp - now);
  }
  return RETRY_FALLBACK_MS;
}

function formatProbabilityWindow(raw, extra = {}) {
  const probability = toPercent(raw?.probability);
  if (probability === null) return null;
  return {
    ...extra,
    probability,
    low: toPercent(raw?.low),
    high: toPercent(raw?.high)
  };
}

function roundDays(days) {
  if (!Number.isFinite(days) || days < 0) return null;
  return Math.round(days * 10) / 10;
}

function parseZhResetsMarkdown(markdown) {
  if (typeof markdown !== 'string' || !markdown.trim()) return [];
  const entries = [];
  const headingPattern = /^###\s+`([^`]+)`\s*·\s*([^\r\n]+)$/gm;
  const matches = [...markdown.matchAll(headingPattern)];
  for (let i = 0; i < matches.length; i++) {
    const match = matches[i];
    const at = cleanText(match[1], 64);
    const label = cleanText(match[2], 64) ?? '';
    if (!at || !Number.isFinite(Date.parse(at))) continue;
    const start = match.index + match[0].length;
    const nextHeading = i + 1 < matches.length ? matches[i + 1].index : markdown.length;
    let body = markdown.slice(start, nextHeading);
    const sectionStop = body.search(/^##\s+/m);
    if (sectionStop >= 0) body = body.slice(0, sectionStop);

    const quoteLines = [];
    for (const line of body.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (trimmed.startsWith('>')) {
        const content = trimmed.replace(/^>\s?/, '').trim();
        if (content) quoteLines.push(content);
      }
    }
    const zhText = cleanText(quoteLines.join(' '), 220);
    const linkMatch = /\[[^\]]*\]\((https:\/\/[^)\s]+)\)/.exec(body);
    const url = linkMatch ? safeHttpsUrl(linkMatch[1]) : null;
    const id = extractStatusId(url);
    const resetType = /备用|预存|储备|重置卡|banked/i.test(label) ? 'banked' : 'regular';
    entries.push({ id, at, resetType, zhText, url });
  }
  return entries;
}

function createZhLookup(entries) {
  const byId = new Map();
  const byUrl = new Map();
  for (const entry of entries) {
    if (!entry.zhText) continue;
    if (entry.id && !byId.has(entry.id)) byId.set(entry.id, entry);
    if (entry.url && !byUrl.has(entry.url)) byUrl.set(entry.url, entry);
  }
  return ({ id, url, at }) => {
    const normalizedUrl = safeHttpsUrl(url);
    const statusId = (typeof id === 'string' && /^\d+$/.test(id) ? id : null) ?? extractStatusId(normalizedUrl);
    if (statusId && byId.has(statusId)) return byId.get(statusId);
    if (normalizedUrl && byUrl.has(normalizedUrl)) return byUrl.get(normalizedUrl);
    const targetMs = at ? Date.parse(at) : NaN;
    if (Number.isFinite(targetMs)) {
      let closest = null;
      let minDiff = TIME_MATCH_TOLERANCE_MS + 1;
      for (const entry of entries) {
        if (!entry.zhText) continue;
        const diff = Math.abs(Date.parse(entry.at) - targetMs);
        if (diff < minDiff) {
          minDiff = diff;
          closest = entry;
        }
      }
      if (closest) return closest;
    }
    return null;
  };
}

function normalizeScheduledReset(raw, lookupZh) {
  if (!isRecord(raw) || raw.status !== 'scheduled') return null;
  const announcedAt = cleanText(raw.announced_at, 64);
  if (!announcedAt || !Number.isFinite(Date.parse(announcedAt))) return null;
  const scheduledFor = cleanText(raw.scheduled_for, 64);
  const validScheduledFor = scheduledFor && Number.isFinite(Date.parse(scheduledFor)) ? scheduledFor : null;
  const url = safeHttpsUrl(raw.source?.url);
  const id = cleanText(raw.id, 64);
  const zhEntry = lookupZh({ id, url, at: announcedAt });
  const originalText = cleanText(raw.text, 220);
  return {
    id,
    resetType: raw.reset_type === 'banked' ? 'banked' : 'regular',
    announcedAt,
    scheduledFor: validScheduledFor,
    originalText,
    zhText: zhEntry?.zhText ?? null,
    url
  };
}

function normalizeActiveWatch(raw, now) {
  if (!isRecord(raw)) return null;
  const expiresAt = cleanText(raw.expires_at, 64);
  const expiresMs = expiresAt ? Date.parse(expiresAt) : NaN;
  if (!Number.isFinite(expiresMs) || expiresMs <= now) return null;
  const level = raw.level === 'strong' ? 'strong' : 'elevated';
  const chancePercent = Number.isFinite(raw.reset_chance_percent)
    ? Math.max(0, Math.min(100, Math.round(raw.reset_chance_percent)))
    : null;
  return {
    level,
    chancePercent,
    forecastWindow: cleanText(raw.forecast_window, 80),
    observedAt: cleanText(raw.observed_at, 64),
    expiresAt,
    originalText: cleanText(raw.text, 220),
    url: safeHttpsUrl(raw.source?.url)
  };
}

function mergeRecentResets({ resetsList, resets, zhEntries, lookupZh, previous }) {
  if (Array.isArray(resetsList?.data) && resetsList.data.length) {
    const valid = resetsList.data.filter(
      item => isRecord(item) && typeof item.announced_at === 'string' && Number.isFinite(Date.parse(item.announced_at))
    );
    return valid.slice(0, MAX_RECENT_RESETS).map((item, index) => {
      const url = safeHttpsUrl(item.source?.url);
      const id = cleanText(item.id, 64);
      const at = item.announced_at;
      const nextItem = valid[index + 1];
      const gapDays = nextItem
        ? roundDays((Date.parse(at) - Date.parse(nextItem.announced_at)) / 86400000)
        : null;
      const zhEntry = lookupZh({ id, url, at });
      const originalText = cleanText(item.text, 180);
      return {
        id,
        at,
        resetType: item.reset_type === 'banked' ? 'banked' : 'regular',
        gapDays,
        zhText: zhEntry?.zhText ?? null,
        originalText,
        text: zhEntry?.zhText ?? null,
        url
      };
    });
  }

  if (Array.isArray(resets?.resets) && resets.resets.length) {
    return resets.resets
      .filter(item => isRecord(item) && typeof item.at === 'string' && Number.isFinite(Date.parse(item.at)))
      .slice(0, MAX_RECENT_RESETS)
      .map(item => {
        const url = safeHttpsUrl(item.announcement?.url);
        const at = item.at;
        const zhEntry = lookupZh({ id: extractStatusId(url), url, at });
        const originalText = cleanText(item.announcement?.text, 180);
        const resetType = zhEntry?.resetType === 'banked' || /\bbanked\b/i.test(originalText ?? '')
          ? 'banked' : 'regular';
        return {
          id: extractStatusId(url),
          at,
          resetType,
          gapDays: Number.isFinite(item.gapDays) ? roundDays(item.gapDays) : null,
          zhText: zhEntry?.zhText ?? null,
          originalText,
          text: zhEntry?.zhText ?? null,
          url
        };
      });
  }

  if (zhEntries.length) {
    return zhEntries.slice(0, MAX_RECENT_RESETS).map((entry, index) => {
      const nextEntry = zhEntries[index + 1];
      const gapDays = nextEntry
        ? roundDays((Date.parse(entry.at) - Date.parse(nextEntry.at)) / 86400000)
        : null;
      return {
        id: entry.id,
        at: entry.at,
        resetType: entry.resetType,
        gapDays,
        zhText: entry.zhText,
        originalText: null,
        text: entry.zhText,
        url: entry.url
      };
    });
  }

  return Array.isArray(previous?.recentResets) ? previous.recentResets : [];
}

function pickLatestIso(candidates) {
  let latest = null;
  let latestMs = -Infinity;
  for (const raw of candidates) {
    const value = cleanText(raw, 64);
    if (!value) continue;
    const ms = Date.parse(value);
    if (Number.isFinite(ms) && ms > latestMs) {
      latestMs = ms;
      latest = value;
    }
  }
  return latest;
}

function buildForecastSnapshot({
  forecast = null,
  stats = null,
  resets = null,
  resetsStatus = null,
  resetsList = null,
  zhMarkdown = null,
  previous = null,
  now = Date.now(),
  forecastBaseUrl = FORECAST_BASE_URL,
  resetsBaseUrl = RESETS_BASE_URL
}) {
  const forecastObj = isRecord(forecast) ? forecast : null;
  const statsObj = isRecord(stats) ? stats : null;
  const statusData = isRecord(resetsStatus?.data) ? resetsStatus.data : null;
  const statusStats = isRecord(statusData?.stats) ? statusData.stats : null;

  const next24h = forecastObj ? formatProbabilityWindow(forecastObj.next24Hours) : null;
  const nearTerm = forecastObj
    ? formatProbabilityWindow(forecastObj.nearTerm, {
      hours: Number.isFinite(forecastObj.nearTerm?.hours) && forecastObj.nearTerm.hours > 0
        ? Math.round(forecastObj.nearTerm.hours) : 6
    })
    : null;
  const hasForecast = Boolean(next24h || nearTerm);
  const hasResets = Boolean(statusData || (Array.isArray(resetsList?.data) && resetsList.data.length));
  if (!hasForecast && !hasResets) return null;

  const zhEntries = parseZhResetsMarkdown(zhMarkdown);
  const lookupZh = createZhLookup(zhEntries);

  const prob24Raw = forecastObj?.next24Hours?.probability;
  const probNearRaw = forecastObj?.nearTerm?.probability;
  const withoutHints24 = forecastObj?.comparisons?.withoutHints?.twentyFourHours;
  const withoutHints6 = forecastObj?.comparisons?.withoutHints?.sixHours;
  const delta24Raw = Number.isFinite(prob24Raw) && Number.isFinite(withoutHints24) ? prob24Raw - withoutHints24 : 0;
  const delta6Raw = Number.isFinite(probNearRaw) && Number.isFinite(withoutHints6) ? probNearRaw - withoutHints6 : 0;
  const hintBoost = hasForecast && (delta24Raw >= HINT_BOOST_DELTA || delta6Raw >= HINT_BOOST_DELTA);
  const hintDelta24h = delta24Raw > 0 ? Math.max(0, Math.round(delta24Raw * 100)) : 0;

  const scheduledReset = statusData ? normalizeScheduledReset(statusData.scheduled_reset, lookupZh) : null;
  const activeWatch = statusData ? normalizeActiveWatch(statusData.active_watch, now) : null;

  const lastResetAt = pickLatestIso([
    statusStats?.last_reset_at,
    statusData?.latest_reset?.announced_at,
    statsObj?.lastResetAt,
    forecastObj?.lastResetAt,
    previous?.lastResetAt
  ]);
  const lastResetMs = lastResetAt ? Date.parse(lastResetAt) : NaN;
  const computedHours = Number.isFinite(lastResetMs) && now >= lastResetMs
    ? Math.round(((now - lastResetMs) / 3600000) * 10) / 10
    : null;
  const hoursSinceLastReset = computedHours
    ?? (Number.isFinite(statsObj?.hoursSinceLastReset) && statsObj.hoursSinceLastReset >= 0
      ? Math.round(statsObj.hoursSinceLastReset * 10) / 10 : null)
    ?? (Number.isFinite(statusStats?.days_since_last) && statusStats.days_since_last >= 0
      ? Math.round(statusStats.days_since_last * 240) / 10 : null);

  const gaps = isRecord(statsObj?.gaps) ? statsObj.gaps : null;
  const pickNumber = (...values) => {
    for (const value of values) {
      if (Number.isFinite(value)) return value;
    }
    return null;
  };

  const recentResets = mergeRecentResets({ resetsList, resets, zhEntries, lookupZh, previous });
  const latestResetType = statusData?.latest_reset?.reset_type === 'banked'
    ? 'banked'
    : (recentResets[0]?.resetType ?? previous?.latestResetType ?? 'regular');

  const currentAccuracy = isRecord(forecastObj?.liveAccuracy?.currentModel) ? forecastObj.liveAccuracy.currentModel : null;
  const fallbackAccuracy = isRecord(forecastObj?.liveAccuracy) ? forecastObj.liveAccuracy : null;
  const accuracy24hSkill = toSkillPercent(
    currentAccuracy?.twentyFourHours?.skill ?? fallbackAccuracy?.twentyFourHours?.skill
  );
  const accuracy6hSkill = toSkillPercent(
    currentAccuracy?.sixHours?.skill ?? fallbackAccuracy?.sixHours?.skill
  );

  const forecastOrigin = forecastBaseUrl.replace(/\/+$/, '');
  const resetsOrigin = resetsBaseUrl.replace(/\/+$/, '');

  return {
    enabled: true,
    status: 'ready',
    generatedAt: cleanText(forecastObj?.generatedAt ?? resetsStatus?.meta?.generated_at, 64) ?? new Date(now).toISOString(),
    fetchedAt: now,
    next24h,
    nearTerm,
    hintBoost,
    hintDelta24h,
    headline: cleanText(forecastObj?.headline, 220),
    scheduledReset,
    activeWatch,
    latestResetType,
    lastResetAt,
    hoursSinceLastReset,
    recentMedianDays: pickNumber(gaps?.recentMedianDays, statusStats?.avg_interval_days, previous?.recentMedianDays),
    recentMeanDays: pickNumber(gaps?.recentMeanDays, statusStats?.avg_interval_days, previous?.recentMeanDays),
    resetsLast7Days: pickNumber(statsObj?.resetsLast7Days, previous?.resetsLast7Days),
    resetsLast30Days: pickNumber(statsObj?.resetsLast30Days, previous?.resetsLast30Days),
    totalResets: pickNumber(statusStats?.total, statsObj?.totalResets, previous?.totalResets),
    recentResets,
    accuracy24hSkill,
    accuracy6hSkill,
    recording: cleanText(forecastObj?.recording, 32),
    error: null,
    sources: {
      forecastUrl: `${forecastOrigin}/`,
      resetsUrl: `${resetsOrigin}/zh-CN`
    },
    sourceUrl: `${forecastOrigin}/`
  };
}

function evaluateForecastAlert(snapshot, { threshold = DEFAULT_FORECAST_THRESHOLD, now = Date.now() } = {}) {
  if (!snapshot || snapshot.enabled === false || snapshot.status !== 'ready') {
    return { level: 'none', key: null };
  }
  const activeThreshold = clampThreshold(threshold);

  const scheduled = snapshot.scheduledReset;
  if (scheduled) {
    const scheduledMs = scheduled.scheduledFor ? Date.parse(scheduled.scheduledFor) : NaN;
    if (!Number.isFinite(scheduledMs) || now - scheduledMs <= SCHEDULED_GRACE_MS) {
      return { level: 'scheduled', key: `scheduled:${scheduled.id ?? scheduled.announcedAt}` };
    }
  }

  const lastResetMs = snapshot.lastResetAt ? Date.parse(snapshot.lastResetAt) : NaN;
  if (Number.isFinite(lastResetMs)) {
    const elapsed = now - lastResetMs;
    if (elapsed >= 0 && elapsed <= RECENT_RESET_MS) {
      return { level: 'landed', key: `landed:${snapshot.lastResetAt}` };
    }
  }

  const watch = snapshot.activeWatch;
  if (watch) {
    const expiresMs = watch.expiresAt ? Date.parse(watch.expiresAt) : NaN;
    if (!Number.isFinite(expiresMs) || expiresMs > now) {
      return { level: 'hint', key: `watch:${watch.observedAt ?? watch.expiresAt ?? snapshot.generatedAt}` };
    }
  }

  const prob24 = snapshot.next24h?.probability;
  const probNear = snapshot.nearTerm?.probability;
  const hintFloor = Math.max(25, Math.round(activeThreshold * 0.6));
  if (snapshot.hintBoost && ((Number.isFinite(prob24) && prob24 >= hintFloor)
    || (Number.isFinite(probNear) && probNear >= 15))) {
    return { level: 'hint', key: `hint:${snapshot.generatedAt ?? snapshot.fetchedAt}` };
  }
  if ((Number.isFinite(prob24) && prob24 >= activeThreshold)
    || (Number.isFinite(probNear) && probNear >= 20)) {
    return { level: 'high', key: `high:${snapshot.generatedAt ?? snapshot.fetchedAt}` };
  }
  return { level: 'normal', key: null };
}

function createResetForecastService({
  fetchImpl = fetch,
  now = Date.now,
  onUpdate = () => {},
  log = () => {},
  baseUrl = FORECAST_BASE_URL,
  resetsBaseUrl = RESETS_BASE_URL
} = {}) {
  const origin = baseUrl.replace(/\/+$/, '');
  const resetsOrigin = resetsBaseUrl.replace(/\/+$/, '');
  let enabled = true;
  let threshold = DEFAULT_FORECAST_THRESHOLD;
  let snapshot = null;
  let lastReadySnapshot = null;
  let nextFetchAt = 0;
  let fetching = false;
  let stopped = false;

  const publish = next => {
    snapshot = next;
    if (next?.status === 'ready') lastReadySnapshot = next;
    onUpdate(next);
  };

  async function fetchResource(url, accept, parser) {
    const response = await fetchImpl(url, {
      method: 'GET',
      headers: { Accept: accept },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });
    if (!response.ok) {
      const error = new Error(`HTTP ${response.status}`);
      error.status = response.status;
      error.retryAfterMs = response.status === 503 ? parseRetryAfterMs(response.headers?.get?.('retry-after'), now()) : null;
      throw error;
    }
    return parser(response);
  }

  const fetchJson = url => fetchResource(url, 'application/json', response => response.json());
  const fetchText = url => fetchResource(url, 'text/markdown, text/plain', response => response.text());

  function configure({ enabled: nextEnabled = true, threshold: nextThreshold = DEFAULT_FORECAST_THRESHOLD } = {}) {
    const normalizedEnabled = nextEnabled !== false;
    const normalizedThreshold = clampThreshold(nextThreshold);
    const wasEnabled = enabled;
    const thresholdChanged = normalizedThreshold !== threshold;
    enabled = normalizedEnabled;
    threshold = normalizedThreshold;

    if (!enabled) {
      if (wasEnabled || snapshot?.enabled !== false) {
        publish({ enabled: false, status: 'disabled', threshold, sourceUrl: `${origin}/` });
      }
      return;
    }

    if (!wasEnabled) {
      nextFetchAt = 0;
      const freshCached = lastReadySnapshot && Number.isFinite(lastReadySnapshot.fetchedAt)
        && now() - lastReadySnapshot.fetchedAt < STALE_AFTER_MS;
      if (freshCached) {
        publish({ ...lastReadySnapshot, enabled: true, threshold });
      } else {
        publish({ enabled: true, status: 'loading', threshold, sourceUrl: `${origin}/` });
      }
      return;
    }

    if (thresholdChanged && snapshot) {
      publish({ ...snapshot, enabled: true, threshold });
    }
  }

  async function tick() {
    if (stopped || !enabled || fetching || now() < nextFetchAt) return;
    fetching = true;
    if (!snapshot || snapshot.status === 'disabled') {
      publish({ enabled: true, status: 'loading', threshold, sourceUrl: `${origin}/` });
    }
    try {
      const [forecastResult, statsResult, statusResult, listResult, zhResult] = await Promise.allSettled([
        fetchJson(`${origin}/api/v1/forecast`),
        fetchJson(`${origin}/api/v1/stats`),
        fetchJson(`${resetsOrigin}/api/v1/status`),
        fetchJson(`${resetsOrigin}/api/v1/resets?limit=6`),
        fetchText(`${resetsOrigin}/zh-CN.md`)
      ]);
      if (stopped || !enabled) return;

      const forecast = forecastResult.status === 'fulfilled' ? forecastResult.value : null;
      const stats = statsResult.status === 'fulfilled' ? statsResult.value : null;
      const resetsStatus = statusResult.status === 'fulfilled' ? statusResult.value : null;
      const resetsList = listResult.status === 'fulfilled' ? listResult.value : null;
      const zhMarkdown = zhResult.status === 'fulfilled' ? zhResult.value : null;

      if (!forecast && !resetsStatus && !resetsList) {
        const retryMs = Number.isFinite(forecastResult.reason?.retryAfterMs)
          ? forecastResult.reason.retryAfterMs
          : (Number.isFinite(statusResult.reason?.retryAfterMs) ? statusResult.reason.retryAfterMs : RETRY_FALLBACK_MS);
        nextFetchAt = now() + retryMs;
        const previousReady = lastReadySnapshot ?? (snapshot?.status === 'ready' ? snapshot : null);
        const freshEnough = previousReady && Number.isFinite(previousReady.fetchedAt) && now() - previousReady.fetchedAt < STALE_AFTER_MS;
        if (!freshEnough) {
          publish({
            enabled: true,
            status: 'unavailable',
            threshold,
            error: '预测服务暂时不可用，稍后自动重试',
            sources: { forecastUrl: `${origin}/`, resetsUrl: `${resetsOrigin}/zh-CN` },
            sourceUrl: `${origin}/`
          });
        }
        return;
      }

      const previous = lastReadySnapshot ?? (snapshot?.status === 'ready' ? snapshot : null);
      const next = buildForecastSnapshot({
        forecast,
        stats,
        resetsStatus,
        resetsList,
        zhMarkdown,
        previous,
        now: now(),
        forecastBaseUrl: origin,
        resetsBaseUrl: resetsOrigin
      });
      const intervalSeconds = Number(forecast?.refreshIntervalSeconds);
      const pollMs = Number.isFinite(intervalSeconds) && intervalSeconds > 0
        ? Math.max(MIN_POLL_MS, intervalSeconds * 1000)
        : MIN_POLL_MS;
      nextFetchAt = now() + pollMs;

      if (!next) {
        if (!previous || now() - previous.fetchedAt >= STALE_AFTER_MS) {
          publish({
            enabled: true,
            status: 'unavailable',
            threshold,
            error: '预测数据格式异常，稍后自动重试',
            sources: { forecastUrl: `${origin}/`, resetsUrl: `${resetsOrigin}/zh-CN` },
            sourceUrl: `${origin}/`
          });
        }
        return;
      }

      publish({ ...next, threshold });
    } catch (error) {
      if (!stopped && enabled) {
        nextFetchAt = now() + RETRY_FALLBACK_MS;
        log(`reset-forecast: ${error?.message ?? error}`);
      }
    } finally {
      fetching = false;
    }
  }

  function stop() {
    stopped = true;
  }

  return {
    configure,
    tick,
    stop,
    getSnapshot: () => snapshot
  };
}

module.exports = {
  DEFAULT_FORECAST_THRESHOLD,
  FORECAST_BASE_URL,
  HINT_BOOST_DELTA,
  MAX_FORECAST_THRESHOLD,
  MIN_FORECAST_THRESHOLD,
  MIN_POLL_MS,
  RECENT_RESET_MS,
  RESETS_BASE_URL,
  RETRY_FALLBACK_MS,
  SCHEDULED_GRACE_MS,
  STALE_AFTER_MS,
  buildForecastSnapshot,
  clampThreshold,
  createResetForecastService,
  evaluateForecastAlert,
  parseRetryAfterMs,
  parseZhResetsMarkdown,
  safeHttpsUrl,
  toPercent
};
