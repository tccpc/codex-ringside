// Injected with card.js. Renders the global Codex reset probability badge, banner and Chinese radar tab.
function createRingsideForecastView(element, style, reposition, icon) {
  const DEFAULT_THRESHOLD = 40;
  const RECENT_RESET_MS = 2 * 60 * 60 * 1000;
  const SCHEDULED_GRACE_MS = 2 * 60 * 60 * 1000;
  const FORECAST_URL = 'https://codex.lunarwerx.com/';
  const RESETS_URL = 'https://codex-resets.com/zh-CN';

  style.textContent += `
    #codex-ringside-card .ringside-forecast-dot[hidden] { display: none !important; }
    #codex-ringside-card .ringside-forecast-dot {
      position: absolute; top: -2px; right: -2px; width: 8px; height: 8px;
      border-radius: 50%; pointer-events: none; z-index: 2;
      background: var(--dot-color, #f59e0b);
      box-shadow: 0 0 0 1.5px var(--ringside-dot-ring, #1c2026), 0 0 6px var(--dot-glow, #f59e0b99);
    }
    html:not(.dark):not([data-theme="dark"]) #codex-ringside-card .ringside-forecast-dot {
      --ringside-dot-ring: #fcfdfd;
    }
    #codex-ringside-card .ringside-forecast-dot:is([data-level="high"], [data-level="scheduled"]) {
      --dot-color: #f59e0b; --dot-glow: #f59e0baa;
    }
    #codex-ringside-card .ringside-forecast-dot[data-level="hint"] {
      --dot-color: #a78bfa; --dot-glow: #a78bfaaa;
    }
    #codex-ringside-card .ringside-forecast-dot[data-level="landed"] {
      --dot-color: #34d399; --dot-glow: #34d399aa;
    }
    #codex-ringside-card .ringside-forecast-dot[data-seen="false"] {
      animation: ringside-forecast-pulse 2s ease-in-out infinite;
    }
    @keyframes ringside-forecast-pulse {
      0%, 100% { transform: scale(1); opacity: 1; }
      50% { transform: scale(1.22); opacity: 0.72; }
    }
    @media (prefers-reduced-motion: reduce) {
      #codex-ringside-card .ringside-forecast-dot[data-seen="false"] { animation: none; }
    }

    #codex-ringside-tooltip .ringside-view-tabs {
      display: flex; gap: 2px; padding: 2px; margin-bottom: 10px;
      border-radius: 9px; background: var(--rs-well);
      box-shadow: inset 0 0 0 1px var(--rs-over);
    }
    #codex-ringside-tooltip .ringside-view-tabs button {
      position: relative; display: flex; align-items: center; justify-content: center; gap: 5px;
      flex: 1; padding: 4px 8px; border: none; border-radius: 7px;
      font-size: 11.5px; line-height: 1.3; font-weight: 500;
      background: transparent; color: var(--rs-muted);
    }
    #codex-ringside-tooltip .ringside-view-tabs button:hover {
      color: var(--rs-ink); background: var(--rs-over);
    }
    #codex-ringside-tooltip .ringside-view-tabs button[aria-selected="true"] {
      font-weight: 650; color: var(--rs-ink); background: var(--rs-selected);
      box-shadow: 0 1px 4px #09131f21;
    }
    #codex-ringside-tooltip .ringside-tab-dot {
      width: 6px; height: 6px; border-radius: 50%; flex: none;
      background: var(--rs-amber);
    }
    #codex-ringside-tooltip .ringside-tab-dot[data-level="hint"] { background: var(--rs-violet); }
    #codex-ringside-tooltip .ringside-tab-dot[data-level="landed"] { background: var(--rs-accent); }

    #codex-ringside-tooltip .ringside-forecast-strip {
      display: flex; align-items: center; justify-content: space-between; gap: 6px;
      width: 100%; margin-top: 10px; padding: 6px 9px; border-radius: 10px;
      font-size: 11px; line-height: 1.35; text-align: left; white-space: normal;
      border: 1px solid var(--rs-edge); background: var(--rs-over); color: var(--rs-ink);
    }
    #codex-ringside-tooltip .ringside-forecast-strip:hover {
      border-color: color-mix(in srgb, var(--rs-accent) 32%, transparent);
      background: color-mix(in srgb, var(--rs-accent) 8%, transparent);
    }
    #codex-ringside-tooltip .ringside-forecast-strip:is([data-level="high"], [data-level="scheduled"]) {
      border-color: color-mix(in srgb, var(--rs-amber) 38%, transparent);
      background: color-mix(in srgb, var(--rs-amber) 11%, transparent);
    }
    #codex-ringside-tooltip .ringside-forecast-strip[data-level="hint"] {
      border-color: color-mix(in srgb, var(--rs-violet) 40%, transparent);
      background: color-mix(in srgb, var(--rs-violet) 12%, transparent);
    }
    #codex-ringside-tooltip .ringside-forecast-strip[data-level="landed"] {
      border-color: color-mix(in srgb, var(--rs-accent) 42%, transparent);
      background: color-mix(in srgb, var(--rs-accent) 12%, transparent);
    }
    #codex-ringside-tooltip .ringside-strip-main {
      display: flex; align-items: center; gap: 6px; min-width: 0; flex: 1;
    }
    #codex-ringside-tooltip .ringside-strip-main .ringside-icon {
      color: var(--rs-accent);
    }
    #codex-ringside-tooltip .ringside-forecast-strip:is([data-level="high"], [data-level="scheduled"]) .ringside-icon {
      color: var(--rs-amber);
    }
    #codex-ringside-tooltip .ringside-forecast-strip[data-level="hint"] .ringside-icon { color: var(--rs-violet); }
    #codex-ringside-tooltip .ringside-strip-text {
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    }
    #codex-ringside-tooltip .ringside-strip-cta {
      flex: none; color: var(--rs-muted); font-size: 10.5px; font-weight: 550; white-space: nowrap;
    }

    #codex-ringside-tooltip .ringside-radar {
      display: flex; flex-direction: column; gap: 11px;
    }
    #codex-ringside-tooltip .ringside-radar-badge {
      color: var(--rs-violet);
    }
    #codex-ringside-tooltip .ringside-radar-badge:is([data-level="high"], [data-level="scheduled"]) {
      color: var(--rs-amber);
    }
    #codex-ringside-tooltip .ringside-radar-badge[data-level="landed"] { color: var(--rs-accent); }
    #codex-ringside-tooltip .ringside-radar-badge[data-level="normal"] { color: var(--rs-muted); }
    #codex-ringside-tooltip .ringside-radar-sections {
      margin-top: 2px;
    }
    #codex-ringside-tooltip .ringside-radar-callout {
      padding: 8px 10px; border-radius: 10px; font-size: 11.5px; line-height: 1.45;
      border: 1px solid var(--rs-edge); background: var(--rs-over); color: var(--rs-ink);
    }
    #codex-ringside-tooltip .ringside-radar-callout:is([data-level="high"], [data-level="scheduled"]) {
      border-color: color-mix(in srgb, var(--rs-amber) 34%, transparent);
      background: color-mix(in srgb, var(--rs-amber) 9%, transparent);
    }
    #codex-ringside-tooltip .ringside-radar-callout[data-level="hint"] {
      border-color: color-mix(in srgb, var(--rs-violet) 36%, transparent);
      background: color-mix(in srgb, var(--rs-violet) 10%, transparent);
    }
    #codex-ringside-tooltip .ringside-radar-callout[data-level="landed"] {
      border-color: color-mix(in srgb, var(--rs-accent) 36%, transparent);
      background: color-mix(in srgb, var(--rs-accent) 10%, transparent);
    }
    #codex-ringside-tooltip .ringside-radar-sub {
      margin-top: 3px; font-size: 10.5px; color: var(--rs-muted);
    }
    #codex-ringside-tooltip .ringside-scheduled-card {
      display: flex; flex-direction: column; gap: 3px;
      padding: 8px 10px; border-radius: 10px; text-decoration: none; color: inherit;
      border: 1px solid color-mix(in srgb, var(--rs-amber) 40%, transparent);
      background: color-mix(in srgb, var(--rs-amber) 11%, transparent);
    }
    #codex-ringside-tooltip a.ringside-scheduled-card:hover {
      border-color: color-mix(in srgb, var(--rs-amber) 58%, transparent);
    }
    #codex-ringside-tooltip .ringside-pace {
      display: flex; flex-direction: column; gap: 5px;
    }
    #codex-ringside-tooltip .ringside-pace-head {
      display: flex; justify-content: space-between; align-items: baseline; gap: 8px;
      font-size: 11px;
    }
    #codex-ringside-tooltip .ringside-pace-track {
      height: 5px; border-radius: 4px; background: var(--rs-edge); overflow: hidden;
    }
    #codex-ringside-tooltip .ringside-pace-fill {
      height: 100%; border-radius: inherit;
      background: linear-gradient(90deg, color-mix(in srgb, var(--rs-accent) 70%, transparent), var(--rs-accent));
    }
    #codex-ringside-tooltip .ringside-pace-fill[data-over="true"] {
      background: linear-gradient(90deg, var(--rs-amber), #f97316);
    }
    #codex-ringside-tooltip .ringside-reset-list {
      display: flex; flex-direction: column; gap: 5px;
    }
    #codex-ringside-tooltip .ringside-reset-title {
      font-size: 11px; font-weight: 600; color: var(--rs-muted);
    }
    #codex-ringside-tooltip .ringside-reset-row {
      display: flex; flex-direction: column; gap: 2px;
      padding: 6px 8px; border-radius: 8px;
      border: 1px solid var(--rs-edge); background: var(--rs-well);
      color: inherit; text-decoration: none;
    }
    #codex-ringside-tooltip a.ringside-reset-row:hover {
      border-color: color-mix(in srgb, var(--rs-accent) 36%, transparent);
      background: var(--rs-over);
    }
    #codex-ringside-tooltip .ringside-reset-meta {
      display: flex; align-items: center; justify-content: space-between; gap: 6px;
      font-size: 10.5px; color: var(--rs-muted);
    }
    #codex-ringside-tooltip .ringside-reset-left {
      display: flex; align-items: center; gap: 5px; min-width: 0;
    }
    #codex-ringside-tooltip .ringside-reset-tag {
      display: inline-flex; align-items: center; padding: 1px 5px; border-radius: 4px;
      font-size: 9.5px; font-weight: 600; line-height: 1.3; flex: none;
      color: var(--rs-accent); background: color-mix(in srgb, var(--rs-accent) 13%, transparent);
    }
    #codex-ringside-tooltip .ringside-reset-tag[data-type="banked"] {
      color: var(--rs-violet); background: color-mix(in srgb, var(--rs-violet) 14%, transparent);
    }
    #codex-ringside-tooltip .ringside-reset-tag[data-type="scheduled"] {
      color: var(--rs-amber); background: color-mix(in srgb, var(--rs-amber) 16%, transparent);
    }
    #codex-ringside-tooltip .ringside-reset-date {
      color: var(--rs-ink); font-weight: 600;
    }
    #codex-ringside-tooltip .ringside-reset-text {
      font-size: 11px; line-height: 1.38; color: var(--rs-ink);
      display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
    }
    #codex-ringside-tooltip .ringside-radar-foot {
      display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 6px;
      padding-top: 2px; font-size: 10.5px; color: var(--rs-muted);
    }
    #codex-ringside-tooltip .ringside-radar-links {
      display: inline-flex; align-items: center; gap: 6px;
    }
    #codex-ringside-tooltip .ringside-radar-link {
      color: var(--rs-accent); text-decoration: none; display: inline-flex; align-items: center; gap: 2px;
    }
    #codex-ringside-tooltip .ringside-radar-link:hover { text-decoration: underline; }
    #codex-ringside-tooltip .ringside-radar-empty {
      padding: 18px 10px; text-align: center; color: var(--rs-muted); font-size: 12px;
    }
    @media (max-width: 385px) {
      #codex-ringside-tooltip .ringside-view-tabs { margin-bottom: 8px; }
      #codex-ringside-tooltip .ringside-forecast-strip { padding: 5px 7px; font-size: 10.5px; }
      #codex-ringside-tooltip .ringside-strip-cta { display: none; }
    }
  `;

  let enabled = true;
  let threshold = DEFAULT_THRESHOLD;
  let snapshot = null;
  let quotaContext = null;
  let currentTab = 'quota';
  let onTabChange = null;
  const seenKeys = new Set();

  const dot = element('ringside-forecast-dot', null, 'span');
  dot.setAttribute('aria-hidden', 'true');
  dot.hidden = true;

  const tabBar = element('ringside-view-tabs');
  tabBar.setAttribute('role', 'tablist');
  tabBar.setAttribute('aria-label', '额度与重置预测视图');
  tabBar.hidden = true;

  const quotaTab = element('', '额度与用量', 'button');
  quotaTab.type = 'button';
  quotaTab.id = 'ringside-tip-tab-quota';
  quotaTab.setAttribute('role', 'tab');
  quotaTab.setAttribute('aria-selected', 'true');

  const radarTab = element('', null, 'button');
  radarTab.type = 'button';
  radarTab.id = 'ringside-tip-tab-radar';
  radarTab.setAttribute('role', 'tab');
  radarTab.setAttribute('aria-selected', 'false');
  const radarTabLabel = element('', '重置雷达', 'span');
  const radarTabDot = element('ringside-tab-dot', null, 'span');
  radarTabDot.setAttribute('aria-hidden', 'true');
  radarTabDot.hidden = true;
  radarTab.append(icon('radar', 12), radarTabLabel, radarTabDot);
  tabBar.append(quotaTab, radarTab);

  const summaryBanner = element('ringside-forecast-strip', null, 'button');
  summaryBanner.type = 'button';
  summaryBanner.hidden = true;
  const stripMain = element('ringside-strip-main', null, 'span');
  const stripIcon = icon('radar', 13);
  const stripText = element('ringside-strip-text', null, 'span');
  stripMain.append(stripIcon, stripText);
  const stripCta = element('ringside-strip-cta', '详情 ›', 'span');
  summaryBanner.append(stripMain, stripCta);

  const radarRoot = element('ringside-radar');
  radarRoot.id = 'ringside-tip-panel-radar';
  radarRoot.setAttribute('role', 'tabpanel');
  radarRoot.setAttribute('aria-labelledby', radarTab.id);
  radarRoot.hidden = true;

  const isAlertLevel = level => level === 'scheduled' || level === 'landed' || level === 'hint' || level === 'high';
  const safeUrl = raw => {
    if (typeof raw !== 'string' || !raw.trim()) return null;
    try {
      const parsed = new URL(raw.trim());
      return parsed.protocol === 'https:' ? parsed.toString() : null;
    } catch {
      return null;
    }
  };

  function clampThreshold(value) {
    if (!Number.isFinite(value)) return DEFAULT_THRESHOLD;
    return Math.round(Math.min(80, Math.max(20, value)) / 5) * 5;
  }

  function evaluateAlert() {
    if (!enabled || !snapshot || snapshot.enabled === false || snapshot.status !== 'ready') {
      return { level: 'none', key: null };
    }
    const now = Date.now();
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

  function pickLowestQuota() {
    const rings = (quotaContext?.rings ?? []).filter(ring => Number.isFinite(ring.percent));
    if (!rings.length) return null;
    const weekly = rings.find(ring => ring.label === '周' || /周/.test(ring.name ?? ''));
    if (weekly) return { label: weekly.name || '周额度', percent: weekly.percent };
    const lowest = [...rings].sort((a, b) => a.percent - b.percent)[0];
    return { label: lowest.name || lowest.label || '当前额度', percent: lowest.percent };
  }

  function formatElapsedSince(iso) {
    const ms = iso ? Date.parse(iso) : NaN;
    if (!Number.isFinite(ms)) return null;
    const diffMin = Math.max(0, Math.round((Date.now() - ms) / 60000));
    if (diffMin < 60) return `${diffMin} 分钟前`;
    const diffHours = diffMin / 60;
    if (diffHours < 48) return `${diffHours.toFixed(1)} 小时前`;
    return `${(diffHours / 24).toFixed(1)} 天前`;
  }

  function formatCountdown(iso) {
    const ms = iso ? Date.parse(iso) : NaN;
    if (!Number.isFinite(ms)) return null;
    const diffMin = Math.round((ms - Date.now()) / 60000);
    if (diffMin <= 0) return '已到预计时间';
    if (diffMin < 60) return `约 ${diffMin} 分钟后`;
    const hours = Math.floor(diffMin / 60);
    const minutes = diffMin % 60;
    if (hours < 24) return minutes ? `约 ${hours} 小时 ${minutes} 分钟后` : `约 ${hours} 小时后`;
    const days = Math.floor(hours / 24);
    const remHours = hours % 24;
    return remHours ? `约 ${days} 天 ${remHours} 小时后` : `约 ${days} 天后`;
  }

  function formatResetDate(iso) {
    const ms = iso ? Date.parse(iso) : NaN;
    if (!Number.isFinite(ms)) return '—';
    return new Intl.DateTimeFormat('zh-CN', {
      month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false
    }).format(new Date(ms));
  }

  function buildStatusCallout(alert) {
    const quota = pickLowestQuota();
    const shortLabel = quota ? quota.label.replace(/\s+/g, '') : null;
    const lowQuota = quota && quota.percent <= 40;
    const prob24 = snapshot?.next24h?.probability;
    const activeThreshold = clampThreshold(threshold);

    if (alert.level === 'scheduled' && snapshot?.scheduledReset) {
      const scheduled = snapshot.scheduledReset;
      const typeName = scheduled.resetType === 'banked' ? '备用重置卡' : '常规重置';
      const when = scheduled.scheduledFor ? formatResetDate(scheduled.scheduledFor) : null;
      const left = scheduled.scheduledFor ? formatCountdown(scheduled.scheduledFor) : null;
      const shortParts = [`官方已预告${typeName}`];
      if (when) shortParts.push(`预计 ${when} 前`);
      if (lowQuota) shortParts.push(`${shortLabel}剩 ${quota.percent}%，可放心消耗`);
      const detail = when
        ? `官方已预告${typeName}，预计 ${when} 前到位${left ? `（${left}）` : ''}。`
        : `官方已预告即将发放${typeName}，具体生效时间以原帖为准。`;
      const sub = lowQuota
        ? `当前${shortLabel}仅剩 ${quota.percent}%，可以放心消耗额度。`
        : '建议留意重置落地动态。';
      return { short: shortParts.join(' · '), main: detail, sub };
    }

    if (alert.level === 'landed') {
      const ago = formatElapsedSince(snapshot?.lastResetAt) ?? '刚刚';
      const isBanked = snapshot?.latestResetType === 'banked';
      return {
        short: isBanked
          ? `刚刚发放备用重置卡（${ago}）· 可在用量菜单查看`
          : `刚刚完成全站重置（${ago}）· 查看额度是否回满`,
        main: isBanked
          ? `检测到官方近期发放了备用重置卡（${ago}），可在用量菜单按需兑换。`
          : `检测到官方近期完成了全站重置（${ago}），建议确认当前账号额度是否已恢复。`,
        sub: null
      };
    }

    if (alert.level === 'hint') {
      const watch = snapshot?.activeWatch;
      const prefix = watch
        ? (watch.level === 'strong' ? '检测到强重置前兆' : '检测到重置前兆')
        : `24h 重置概率 ${prob24 ?? '—'}%（官方暗示）`;
      const short = lowQuota ? `${prefix} · ${shortLabel}剩 ${quota.percent}%，可放心消耗` : `${prefix} · 建议关注重置动态`;
      const main = watch
        ? `官方动态出现${watch.level === 'strong' ? '较强' : '疑似'}重置前兆信号${Number.isFinite(watch.chancePercent) ? `（估算概率 ${watch.chancePercent}%）` : ''}。`
        : `模型捕捉到官方暗示推高了重置概率${snapshot?.hintDelta24h > 0 ? `（24h 提升 +${snapshot.hintDelta24h}%）` : ''}。`;
      const sub = lowQuota
        ? `当前${shortLabel}仅剩 ${quota.percent}%，高概率即将重置，不必刻意省着用。`
        : '后续可留意最新重置公告。';
      return { short, main, sub };
    }

    if (alert.level === 'high') {
      const prefix = `24h 重置概率 ${prob24 ?? '—'}%`;
      return {
        short: lowQuota ? `${prefix} · ${shortLabel}剩 ${quota.percent}%，可放心消耗` : `${prefix} · 建议关注重置动态`,
        main: `未来 24 小时重置概率已达 ${prob24 ?? '—'}%（高于 ${activeThreshold}% 提醒阈值）。`,
        sub: lowQuota ? `当前${shortLabel}仅剩 ${quota.percent}%，可放心消耗额度。` : '建议留意重置动态。'
      };
    }

    const elapsedDays = Number.isFinite(snapshot?.hoursSinceLastReset) ? snapshot.hoursSinceLastReset / 24 : null;
    const medianDays = Number.isFinite(snapshot?.recentMedianDays) && snapshot.recentMedianDays > 0
      ? snapshot.recentMedianDays : null;
    const main = Number.isFinite(prob24)
      ? (prob24 < 15 ? '当前重置可能性较低' : '当前重置可能性温和')
      : '暂未收到官方重置预告';
    let sub = '按常规节奏使用即可。';
    if (elapsedDays !== null && medianDays !== null) {
      sub = elapsedDays >= medianDays
        ? `距上次重置已过 ${elapsedDays.toFixed(1)} 天，已高于近期中位 ${medianDays.toFixed(1)} 天，按常规节奏使用即可。`
        : `距上次重置已过 ${elapsedDays.toFixed(1)} 天（近期中位 ${medianDays.toFixed(1)} 天），按常规节奏使用即可。`;
    } else if (elapsedDays !== null) {
      sub = `距上次重置已过 ${elapsedDays.toFixed(1)} 天，按常规节奏使用即可。`;
    }
    return { short: null, main, sub };
  }

  function dialSvg(percent, tone) {
    const clamped = Number.isFinite(percent) ? Math.max(0, Math.min(100, percent)) : 0;
    const dial = element('ringside-dial');
    const section = element('ringside-section');
    section.dataset.tone = tone;
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'ringside-quota-gauge');
    svg.setAttribute('viewBox', '0 0 64 64');
    svg.setAttribute('aria-hidden', 'true');
    const group = document.createElementNS(ns, 'g');
    group.setAttribute('fill', 'none');
    group.setAttribute('stroke-width', '5');
    group.setAttribute('transform', 'rotate(-90 32 32)');
    const track = document.createElementNS(ns, 'circle');
    track.setAttribute('cx', '32');
    track.setAttribute('cy', '32');
    track.setAttribute('r', '28');
    track.setAttribute('stroke', 'var(--rs-edge)');
    const arc = document.createElementNS(ns, 'circle');
    arc.setAttribute('cx', '32');
    arc.setAttribute('cy', '32');
    arc.setAttribute('r', '28');
    arc.setAttribute('pathLength', '100');
    arc.setAttribute('stroke', 'currentColor');
    arc.setAttribute('stroke-linecap', 'round');
    arc.setAttribute('stroke-dasharray', `${clamped} 100`);
    arc.setAttribute('opacity', clamped > 0 ? '1' : '0');
    group.append(track, arc);
    svg.append(group);
    dial.append(svg, element('ringside-section-percent', Number.isFinite(percent) ? `${percent}%` : '—'));
    section.append(dial);
    return section;
  }

  function renderRadar(alert) {
    radarRoot.replaceChildren();
    if (!snapshot || snapshot.status === 'loading') {
      radarRoot.append(element('ringside-radar-empty', '正在读取全站重置预测…'));
      return;
    }
    if (snapshot.status === 'unavailable' || snapshot.status !== 'ready') {
      radarRoot.append(element('ringside-radar-empty', snapshot.error || '暂时无法获取预测数据，稍后自动重试'));
      return;
    }

    const header = element('ringside-header');
    const title = element('ringside-title');
    title.append(icon('radar', 16), '全站重置雷达');
    header.append(title);
    if (alert.level === 'scheduled') {
      const badge = element('ringside-badge ringside-radar-badge', '官方已预告');
      badge.dataset.level = 'scheduled';
      header.append(badge);
    } else if (alert.level === 'landed') {
      const badge = element('ringside-badge ringside-radar-badge', snapshot.latestResetType === 'banked' ? '新发重置卡' : '刚刚重置');
      badge.dataset.level = 'landed';
      header.append(badge);
    } else if (snapshot.hintBoost || alert.level === 'hint') {
      const delta = snapshot.hintDelta24h > 0 ? ` +${snapshot.hintDelta24h}%` : '';
      const badge = element('ringside-badge ringside-radar-badge', snapshot.activeWatch ? '前兆线索' : `官方暗示${delta}`);
      badge.dataset.level = 'hint';
      header.append(badge);
    } else if (alert.level === 'high') {
      const badge = element('ringside-badge ringside-radar-badge', '高概率窗口');
      badge.dataset.level = 'high';
      header.append(badge);
    } else {
      const badge = element('ringside-badge ringside-radar-badge', '暂无预告');
      badge.dataset.level = 'normal';
      header.append(badge);
    }
    radarRoot.append(header);

    if (snapshot.next24h || snapshot.nearTerm) {
      const sections = element('ringside-sections ringside-radar-sections');
      if (snapshot.next24h) {
        const sec24 = dialSvg(snapshot.next24h.probability, 'normal');
        if (alert.level === 'hint' || (snapshot.hintBoost && snapshot.next24h.probability < clampThreshold(threshold))) {
          sec24.style.setProperty('--gauge', 'var(--rs-violet)');
        } else if (alert.level === 'high' || alert.level === 'scheduled' || snapshot.next24h.probability >= clampThreshold(threshold)) {
          sec24.dataset.tone = 'warning';
        }
        const desc = element('');
        desc.append(element('ringside-quota-label', '未来 24 小时'));
        const range = Number.isFinite(snapshot.next24h.low) && Number.isFinite(snapshot.next24h.high)
          ? `区间 ${snapshot.next24h.low}%–${snapshot.next24h.high}%` : '统计概率估算';
        desc.append(element('ringside-dim', range));
        sec24.append(desc);
        sections.append(sec24);
      }
      if (snapshot.nearTerm) {
        const hours = snapshot.nearTerm.hours ?? 6;
        const secNear = dialSvg(snapshot.nearTerm.probability, snapshot.nearTerm.probability >= 20 ? 'warning' : 'muted');
        const desc = element('');
        desc.append(element('ringside-quota-label', `未来 ${hours} 小时`));
        const range = Number.isFinite(snapshot.nearTerm.low) && Number.isFinite(snapshot.nearTerm.high)
          ? `区间 ${snapshot.nearTerm.low}%–${snapshot.nearTerm.high}%` : '短期概率估算';
        desc.append(element('ringside-dim', range));
        secNear.append(desc);
        sections.append(secNear);
      }
      radarRoot.append(sections);
    }

    if (snapshot.scheduledReset) {
      const scheduled = snapshot.scheduledReset;
      const url = safeUrl(scheduled.url);
      const card = element('ringside-scheduled-card', null, url ? 'a' : 'div');
      if (url) {
        card.href = url;
        card.target = '_blank';
        card.rel = 'noopener noreferrer';
      }
      if (scheduled.originalText) card.title = scheduled.originalText;
      const meta = element('ringside-reset-meta');
      const left = element('ringside-reset-left', null, 'span');
      const tag = element('ringside-reset-tag', '重置预告', 'span');
      tag.dataset.type = 'scheduled';
      const label = scheduled.scheduledFor ? `预计 ${formatResetDate(scheduled.scheduledFor)} 前` : '待执行预告';
      left.append(tag, element('ringside-reset-date', label, 'span'));
      const rightText = (scheduled.scheduledFor ? (formatCountdown(scheduled.scheduledFor) ?? '') : '') + (url ? ' ↗' : '');
      meta.append(left, element('', rightText, 'span'));
      card.append(meta);
      const text = scheduled.zhText
        ?? (scheduled.resetType === 'banked' ? '官方已预告将发放备用重置卡，生效时间以原帖为准。' : '官方已预告即将执行全站常规重置，生效时间以原帖为准。');
      card.append(element('ringside-reset-text', text));
      radarRoot.append(card);
    }

    const calloutInfo = buildStatusCallout(alert);
    const callout = element('ringside-radar-callout');
    if (isAlertLevel(alert.level)) callout.dataset.level = alert.level;
    if (snapshot.headline) callout.title = snapshot.headline;
    callout.append(element('', calloutInfo.main));
    if (calloutInfo.sub) callout.append(element('ringside-radar-sub', calloutInfo.sub));
    radarRoot.append(callout);

    if (Number.isFinite(snapshot.hoursSinceLastReset)) {
      const elapsedDays = snapshot.hoursSinceLastReset / 24;
      const medianDays = Number.isFinite(snapshot.recentMedianDays) && snapshot.recentMedianDays > 0
        ? snapshot.recentMedianDays : null;
      const pace = element('ringside-pace');
      const paceHead = element('ringside-pace-head');
      const elapsedLabel = snapshot.hoursSinceLastReset < 24
        ? `${snapshot.hoursSinceLastReset.toFixed(1)} 小时`
        : `${elapsedDays.toFixed(1)} 天`;
      paceHead.append(
        element('', `距上次重置 ${elapsedLabel}`, 'span'),
        element('ringside-dim', medianDays ? `近期中位 ${medianDays.toFixed(1)} 天` : '', 'span')
      );
      pace.append(paceHead);
      if (medianDays) {
        const track = element('ringside-pace-track');
        const fill = element('ringside-pace-fill');
        const ratio = Math.min(100, Math.round((elapsedDays / medianDays) * 100));
        fill.style.width = `${ratio}%`;
        if (elapsedDays >= medianDays) fill.dataset.over = 'true';
        track.append(fill);
        pace.append(track);
      }
      const counts = [];
      if (Number.isFinite(snapshot.resetsLast7Days)) counts.push(`近 7 天 ${snapshot.resetsLast7Days} 次`);
      if (Number.isFinite(snapshot.resetsLast30Days)) counts.push(`近 30 天 ${snapshot.resetsLast30Days} 次`);
      if (Number.isFinite(snapshot.totalResets)) counts.push(`累计 ${snapshot.totalResets} 次`);
      if (counts.length) pace.append(element('ringside-dim', counts.join(' · ')));
      radarRoot.append(pace);
    }

    if (Array.isArray(snapshot.recentResets) && snapshot.recentResets.length) {
      const list = element('ringside-reset-list');
      list.append(element('ringside-reset-title', '最近全站重置记录'));
      for (const item of snapshot.recentResets.slice(0, 4)) {
        const url = safeUrl(item.url);
        const row = element('ringside-reset-row', null, url ? 'a' : 'div');
        if (url) {
          row.href = url;
          row.target = '_blank';
          row.rel = 'noopener noreferrer';
        }
        if (item.originalText) row.title = item.originalText;
        const meta = element('ringside-reset-meta');
        const left = element('ringside-reset-left', null, 'span');
        const isBanked = item.resetType === 'banked';
        const tag = element('ringside-reset-tag', isBanked ? '重置卡' : '常规重置', 'span');
        tag.dataset.type = isBanked ? 'banked' : 'regular';
        left.append(tag, element('ringside-reset-date', formatResetDate(item.at), 'span'));
        const right = [];
        if (Number.isFinite(item.gapDays)) right.push(`间隔 ${item.gapDays.toFixed(1)} 天`);
        meta.append(left, element('', right.join(' ') + (url ? ' ↗' : ''), 'span'));
        row.append(meta);
        const displayText = item.zhText
          ?? (isBanked ? '官方已发放备用重置卡，可在用量菜单按需兑换。' : '官方确认全站常规重置已完成。');
        row.append(element('ringside-reset-text', displayText));
        list.append(row);
      }
      radarRoot.append(list);
    }

    const foot = element('ringside-radar-foot');
    const skillParts = [];
    if (Number.isFinite(snapshot.accuracy24hSkill)) {
      const sign = snapshot.accuracy24hSkill >= 0 ? '+' : '';
      skillParts.push(`24h 技巧分 ${sign}${snapshot.accuracy24hSkill.toFixed(1)}%`);
    }
    foot.append(element('', skillParts.length ? `统计估算 · ${skillParts.join(' · ')}` : '统计估算，非官方排期', 'span'));
    const links = element('ringside-radar-links', null, 'span');
    const forecastLink = element('ringside-radar-link', 'Forecast', 'a');
    forecastLink.href = safeUrl(snapshot.sources?.forecastUrl ?? snapshot.sourceUrl) ?? FORECAST_URL;
    forecastLink.target = '_blank';
    forecastLink.rel = 'noopener noreferrer';
    forecastLink.title = 'Codex Forecast 统计预测';
    forecastLink.append(icon('external', 10));
    const resetsLink = element('ringside-radar-link', 'Resets', 'a');
    resetsLink.href = safeUrl(snapshot.sources?.resetsUrl) ?? RESETS_URL;
    resetsLink.target = '_blank';
    resetsLink.rel = 'noopener noreferrer';
    resetsLink.title = 'Codex Resets 中文公告';
    resetsLink.append(icon('external', 10));
    links.append(forecastLink, element('', '·', 'span'), resetsLink);
    foot.append(links);
    radarRoot.append(foot);
  }

  function render() {
    const active = enabled && snapshot && snapshot.enabled !== false && snapshot.status !== 'disabled';
    if (!active) {
      dot.hidden = true;
      tabBar.hidden = true;
      summaryBanner.hidden = true;
      radarRoot.hidden = true;
      if (currentTab !== 'quota') {
        currentTab = 'quota';
        onTabChange?.('quota');
      }
      reposition?.();
      return;
    }

    const alert = evaluateAlert();
    const isAlert = isAlertLevel(alert.level);
    if (currentTab === 'radar' && alert.key) seenKeys.add(alert.key);
    const seen = alert.key ? seenKeys.has(alert.key) : true;

    dot.hidden = !isAlert;
    if (isAlert) {
      dot.dataset.level = alert.level;
      dot.dataset.seen = String(seen);
    } else {
      dot.removeAttribute('data-level');
      dot.removeAttribute('data-seen');
    }

    tabBar.hidden = false;
    quotaTab.setAttribute('aria-selected', String(currentTab === 'quota'));
    radarTab.setAttribute('aria-selected', String(currentTab === 'radar'));
    radarTabDot.hidden = !isAlert;
    if (isAlert) radarTabDot.dataset.level = alert.level;
    else radarTabDot.removeAttribute('data-level');

    if (snapshot.status === 'ready') {
      summaryBanner.hidden = currentTab !== 'quota';
      if (isAlert) summaryBanner.dataset.level = alert.level;
      else summaryBanner.removeAttribute('data-level');
      const callout = buildStatusCallout(alert);
      if (callout.short) {
        stripText.textContent = callout.short;
      } else {
        const parts = ['全站重置概率'];
        if (snapshot.next24h) parts.push(`24h ${snapshot.next24h.probability}%`);
        if (snapshot.nearTerm) parts.push(`${snapshot.nearTerm.hours ?? 6}h ${snapshot.nearTerm.probability}%`);
        if (!snapshot.next24h && !snapshot.nearTerm && Number.isFinite(snapshot.hoursSinceLastReset)) {
          parts.push(`距上次 ${(snapshot.hoursSinceLastReset / 24).toFixed(1)} 天`);
        }
        stripText.textContent = parts.join(' · ');
      }
    } else {
      summaryBanner.hidden = true;
    }

    radarRoot.hidden = currentTab !== 'radar';
    if (currentTab === 'radar') renderRadar(alert);
    reposition?.();
  }

  function selectTab(next) {
    if (next !== 'quota' && next !== 'radar') return;
    currentTab = next;
    onTabChange?.(next);
    render();
  }

  quotaTab.addEventListener('click', () => selectTab('quota'));
  radarTab.addEventListener('click', () => selectTab('radar'));
  summaryBanner.addEventListener('click', () => selectTab('radar'));
  tabBar.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const target = event.key === 'Home' ? 'quota'
      : event.key === 'End' ? 'radar'
        : currentTab === 'quota' ? 'radar' : 'quota';
    selectTab(target);
    (target === 'quota' ? quotaTab : radarTab).focus();
  });

  return {
    dot,
    tabBar,
    summaryBanner,
    radarRoot,
    bindTabChange(handler) {
      onTabChange = handler;
    },
    configure(nextEnabled, nextThreshold) {
      enabled = nextEnabled !== false;
      threshold = clampThreshold(nextThreshold);
      render();
    },
    update(nextSnapshot) {
      snapshot = nextSnapshot ?? null;
      if (snapshot && Number.isFinite(snapshot.threshold)) {
        threshold = clampThreshold(snapshot.threshold);
      }
      if (snapshot && typeof snapshot.enabled === 'boolean' && !snapshot.enabled) {
        enabled = false;
      }
      render();
    },
    setQuotaContext(value) {
      quotaContext = value;
      if (enabled && snapshot?.status === 'ready') render();
    },
    activeTab: () => currentTab,
    selectTab,
    resetTab() {
      if (currentTab !== 'quota') selectTab('quota');
    },
    status() {
      const alert = evaluateAlert();
      return {
        enabled,
        threshold,
        status: snapshot?.status ?? 'idle',
        level: alert.level,
        seen: alert.key ? seenKeys.has(alert.key) : true,
        tab: currentTab
      };
    }
  };
}
