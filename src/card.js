// Runs inside the Codex renderer. cdp.cjs supplies the optional usage and forecast views.
function installCodexRingsideCard(createUsageView, createForecastView) {
  const VERSION = 26;
  const KEY = '__codexRingsideCard';
  const STALE_AFTER_MS = 150000;
  const TICKS = 30;
  const TICK_COLORS = {
    normal: [[34, 211, 238], [52, 224, 130]],
    warning: [[250, 204, 21], [249, 115, 22]],
    danger: [[251, 146, 60], [239, 68, 68]]
  };
  if (window[KEY]?.version === VERSION) {
    window[KEY].place();
    return;
  }
  window[KEY]?.destroy?.();

  const card = document.createElement('div');
  card.id = 'codex-ringside-card';
  card.tabIndex = 0;
  card.setAttribute('role', 'button');
  card.setAttribute('aria-label', 'Codex 剩余额度');
  card.setAttribute('aria-haspopup', 'dialog');

  const tooltip = document.createElement('div');
  tooltip.id = 'codex-ringside-tooltip';
  tooltip.setAttribute('role', 'dialog');
  tooltip.setAttribute('aria-label', 'Codex 剩余额度');
  tooltip.hidden = true;
  card.setAttribute('aria-controls', tooltip.id);

  const style = document.createElement('style');
  style.id = 'codex-ringside-style';
  const dark = `
    --ringside-track: #ffffff26; --ringside-text: #f2f4f2; --ringside-label: #b4b9b5;
  `;
  const darkTooltip = `
    --rs-surface: #1c2026; --rs-ink: #f1f4f8; --rs-muted: #a0acbb; --rs-edge: #d8e5fc1c;
    --rs-accent: #5ce2bf; --rs-violet: #bca3ff; --rs-amber: #ffbc69; --rs-red: #ff8380;
    --rs-well: #13171c; --rs-selected: #30383f; --rs-over: #e3edff0a;
    --rs-tint: 9%; --rs-glow: 10%; color-scheme: dark;
  `;
  style.textContent = `
    #codex-ringside-card {
      position: relative;
      --ringside-track: #dfe3e9; --ringside-text: #25313a; --ringside-label: #65737c;
      --ringside-hover: color-mix(in srgb, var(--ringside-text) 12%, transparent);
      box-sizing: border-box; width: 30px; flex: 0 0 auto; align-self: center; margin: 0 0 8px; padding: 0;
      display: flex; flex-direction: column; align-items: center; gap: 8px;
      border-radius: 4px; outline: none;
      color: var(--ringside-text); background: transparent; cursor: pointer; user-select: none;
      -webkit-app-region: no-drag; font-family: inherit; font-variant-numeric: tabular-nums; line-height: 1;
      transition: background-color 120ms ease, box-shadow 120ms ease, transform 120ms ease;
    }
    /* The spread also grows the corners, so the outer radius is 4 + 3 = 7px; the width matches the rail buttons' 36px. */
    #codex-ringside-card:is(:hover, [data-pinned]) { background: var(--ringside-hover); box-shadow: 0 0 0 3px var(--ringside-hover); }
    #codex-ringside-card:active { transform: scale(.96); }
    /* Keep the native menu trigger in place for the explicit action inside the popover. */
    [data-codex-ringside-host] { height: auto !important; min-height: 36px; padding: 3px !important; }
    [data-codex-ringside-host] > :not(#codex-ringside-card) { display: none !important; }
    [data-codex-ringside-host] > #codex-ringside-card { margin: 0; pointer-events: none; }
    @media (prefers-reduced-motion: reduce) { #codex-ringside-card { transition: none; } }
    html.dark #codex-ringside-card, html[data-theme="dark"] #codex-ringside-card { ${dark} }
    @media (prefers-color-scheme: dark) {
      html:not(.light):not([data-theme="light"]) #codex-ringside-card { ${dark} }
    }
    #codex-ringside-card[hidden], #codex-ringside-card [hidden], #codex-ringside-tooltip[hidden], #codex-ringside-tooltip [hidden] { display: none !important; }
    #codex-ringside-card:focus-visible { outline: 1px solid var(--ringside-text); outline-offset: 2px; }
    #codex-ringside-card .ringside-meter { position: relative; flex: 0 0 auto; width: 30px; height: 30px; }
    #codex-ringside-card .ringside-meter[data-tone="normal"] { --ringside-glow: #34e08280; }
    #codex-ringside-card .ringside-meter[data-tone="warning"] { --ringside-glow: #f9731680; }
    #codex-ringside-card .ringside-meter[data-tone="danger"] { --ringside-glow: #ef444480; }
    #codex-ringside-card svg { display: block; width: 100%; height: 100%; overflow: visible; }
    #codex-ringside-card .ringside-track { fill: none; stroke: var(--ringside-track); stroke-width: 3.6; }
    #codex-ringside-card .ringside-ticks { stroke-width: 2.5; filter: drop-shadow(0 0 1.5px var(--ringside-glow, transparent)); }
    #codex-ringside-card .ringside-center {
      position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center;
    }
    #codex-ringside-card .ringside-number { font-size: 8px; line-height: 9px; font-weight: 600; letter-spacing: -.3px; white-space: nowrap; }
    #codex-ringside-card .ringside-label { font-size: 6.5px; line-height: 8px; color: var(--ringside-label); white-space: nowrap; }
    #codex-ringside-tooltip {
      --rs-surface: #fcfdfd; --rs-ink: #1c2934; --rs-muted: #657380; --rs-edge: #23384c1a;
      --rs-accent: #007660; --rs-violet: #6748ae; --rs-amber: #ac5d08; --rs-red: #c63932;
      --rs-well: #eef2f4; --rs-selected: #ffffff; --rs-over: #2840600d;
      --rs-tint: 6%; --rs-glow: 8%; color-scheme: light;
      box-sizing: border-box; position: fixed; z-index: 2147483000;
      width: 396px; max-width: calc(100vw - 16px); max-height: calc(100vh - 16px);
      display: flex; flex-direction: column; overflow: hidden;
      padding: 15px 16px 13px; border: 1px solid var(--rs-edge); border-radius: 17px;
      background:
        radial-gradient(ellipse 230px 136px at 0 0, color-mix(in srgb, var(--rs-accent) var(--rs-glow), transparent), transparent),
        radial-gradient(ellipse 175px 128px at 100% 0, color-mix(in srgb, var(--rs-violet) var(--rs-glow), transparent), transparent),
        var(--rs-surface);
      color: var(--rs-ink); box-shadow: 0 14px 48px #09131f26, 0 2px 8px #09131f14, inset 0 1px #ffffff0a;
      -webkit-app-region: no-drag; font: 12px/1.45 -apple-system, BlinkMacSystemFont, sans-serif;
      font-variant-numeric: tabular-nums; letter-spacing: normal; text-align: left;
    }
    html.dark #codex-ringside-tooltip, html[data-theme="dark"] #codex-ringside-tooltip { ${darkTooltip} }
    @media (prefers-color-scheme: dark) {
      html:not(.light):not([data-theme="light"]) #codex-ringside-tooltip { ${darkTooltip} }
    }
    #codex-ringside-tooltip .ringside-header {
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
    }
    #codex-ringside-tooltip .ringside-title {
      display: flex; align-items: center; gap: 7px; font-size: 13px; font-weight: 650;
      line-height: 20px; white-space: nowrap;
    }
    #codex-ringside-tooltip .ringside-details .ringside-title { font-size: 14px; }
    #codex-ringside-tooltip .ringside-icon { display: block; flex: none; }
    #codex-ringside-tooltip .ringside-title .ringside-icon { color: var(--rs-accent); }
    #codex-ringside-tooltip .ringside-badge {
      display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px;
      border: 1px solid color-mix(in srgb, currentColor 14%, transparent);
      background: color-mix(in srgb, currentColor 9%, transparent); color: var(--rs-violet);
      font-size: 11px; font-weight: 600; border-radius: 20px;
    }
    #codex-ringside-tooltip .ringside-sections {
      display: grid; grid-template-columns: repeat(auto-fit, minmax(min(155px, 100%), 1fr));
      gap: 12px; align-items: center; margin-top: 13px;
    }
    #codex-ringside-tooltip .ringside-section {
      --gauge: var(--rs-accent); display: flex; align-items: center; gap: 10px;
    }
    #codex-ringside-tooltip .ringside-section[data-tone="warning"] { --gauge: var(--rs-amber); }
    #codex-ringside-tooltip .ringside-section[data-tone="danger"] { --gauge: var(--rs-red); }
    #codex-ringside-tooltip .ringside-section[data-tone="muted"] { --gauge: var(--rs-muted); }
    #codex-ringside-tooltip .ringside-dial {
      flex: none; display: grid; place-items: center; width: 60px; height: 60px;
      background: radial-gradient(circle, color-mix(in srgb, var(--gauge) 8%, transparent), transparent 72%);
    }
    #codex-ringside-tooltip .ringside-quota-gauge, #codex-ringside-tooltip .ringside-section-percent { grid-area: 1 / 1; }
    #codex-ringside-tooltip .ringside-quota-gauge { width: 100%; height: 100%; color: var(--gauge); }
    #codex-ringside-tooltip .ringside-section-percent {
      color: var(--gauge); font-size: 16px; font-weight: 680; letter-spacing: -.04em;
    }
    #codex-ringside-tooltip .ringside-quota-label { font-size: 12.5px; font-weight: 600; margin-bottom: 4px; }
    #codex-ringside-tooltip .ringside-dim { color: var(--rs-muted); font-size: 11px; }
    #codex-ringside-tooltip .ringside-message { margin-top: 10px; }
    #codex-ringside-tooltip .ringside-footer { margin-top: 13px; padding-top: 12px; border-top: 1px solid var(--rs-edge); }
    #codex-ringside-tooltip .ringside-meta {
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
      flex-wrap: wrap; grid-column: 1 / -1;
    }
    #codex-ringside-tooltip .ringside-row { display: flex; align-items: center; justify-content: space-between; gap: 9px; }
    #codex-ringside-tooltip .ringside-row:only-child { flex: 1; }
    #codex-ringside-tooltip .ringside-row[data-label]::before {
      content: attr(data-label); color: var(--rs-muted); font-size: 11px;
    }
    #codex-ringside-tooltip .ringside-credit-balance { font-size: 14px; line-height: 18px; font-weight: 650; }
    #codex-ringside-tooltip .ringside-meta-value { font-size: 12px; line-height: 16px; font-weight: 500; }
    #codex-ringside-tooltip .ringside-sr { font-size: 0; opacity: 0; }
    @media (min-width: 386px) {
      #codex-ringside-tooltip .ringside-section:first-child + .ringside-meta {
        grid-column: auto; flex-direction: column; align-items: stretch; gap: 7px;
        border-left: 1px solid var(--rs-edge); padding: 2px 0 2px 21px;
      }
    }
    @media (max-width: 385px) {
      #codex-ringside-tooltip { padding: 12px; }
      #codex-ringside-tooltip .ringside-sections { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
      #codex-ringside-tooltip .ringside-section:only-child, #codex-ringside-tooltip .ringside-section:first-child:has(+ .ringside-meta) { grid-column: 1 / -1; }
      #codex-ringside-tooltip .ringside-section { gap: 6px; }
      #codex-ringside-tooltip .ringside-dial { width: 48px; height: 48px; }
      #codex-ringside-tooltip .ringside-section-percent { font-size: 13px; }
      #codex-ringside-tooltip .ringside-section .ringside-dim { font-size: 10px; }
    }
    @media (max-width: 350px) {
      #codex-ringside-tooltip .ringside-sections:has(.ringside-section + .ringside-section) .ringside-section {
        flex-direction: column; text-align: center;
      }
      #codex-ringside-tooltip .ringside-quota-label { margin-bottom: 1px; }
    }
    #codex-ringside-tooltip .ringside-content {
      overflow: auto; overscroll-behavior: contain; scrollbar-width: thin;
    }
    #codex-ringside-tooltip .ringside-view-tabs { flex: none; }
    #codex-ringside-tooltip .ringside-actions { flex: none; display: flex; gap: 8px; }
    #codex-ringside-tooltip button {
      flex: 1; padding: 7px 10px; border: 1px solid var(--rs-edge); border-radius: 8px;
      font: 500 11.5px/1.35 -apple-system, BlinkMacSystemFont, sans-serif; text-align: center; white-space: nowrap;
      color: inherit; background: var(--rs-over); cursor: pointer;
      transition: background-color 120ms ease, color 120ms ease, border-color 120ms ease;
    }
    #codex-ringside-tooltip .ringside-actions button {
      display: flex; align-items: center; justify-content: center; gap: 5px; padding-inline: 4px;
    }
    @media (max-width: 350px) {
      #codex-ringside-tooltip .ringside-actions { gap: 4px; }
      #codex-ringside-tooltip .ringside-actions button { flex-basis: auto; }
    }
    @media (max-width: 300px) {
      #codex-ringside-tooltip .ringside-actions .ringside-icon { display: none; }
    }
    #codex-ringside-tooltip .ringside-actions button:hover {
      color: var(--rs-accent); background: color-mix(in srgb, var(--rs-accent) 10%, transparent);
      border-color: color-mix(in srgb, var(--rs-accent) 30%, transparent);
    }
    #codex-ringside-tooltip button:focus-visible { outline: 2px solid var(--rs-accent); outline-offset: -2px; }
  `;

  let value = { rings: [], message: '正在读取 Codex 剩余额度', note: null, stale: false, updatedAt: null };
  let container = null;
  let nativeTrigger = null;
  let eventTarget = null;
  let placementTimer = null;
  let hoverTimer = null;
  let hideTimer = null;
  let suppressFocusTooltip = false;
  let forwardingNativeAction = false;
  let disposed = false;

  const element = (className, text, tag = 'div') => {
    const node = document.createElement(tag);
    node.className = className;
    if (text != null) node.textContent = text;
    return node;
  };
  const visible = node => {
    if (!node?.isConnected) return false;
    const rect = node.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && getComputedStyle(node).visibility !== 'hidden';
  };
  const percentText = percent => (Number.isFinite(percent) ? `${percent}%` : '—');
  const paths = {
    rings: 'M20.7 7a10 10 0 1 1-5.1-4.3 M17 10a5.4 5.4 0 1 1-6.4-3.2 M12 12l8-9',
    spark: 'M10 2l2.5 7.5L20 12l-7.5 2.5L10 22l-2.5-7.5L1 12l6.5-2.5z M19 2v5m-2.5-2.5h5',
    effort: 'M3 18a10 10 0 1 1 18 0H3Z M12 14l4-5 M12 14a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
    layout: 'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2Z M3 9h18M9 9v11',
    menu: 'M4 6h16M4 12h16M4 18h10',
    pulse: 'M2 12h5l3-9 4 18 3-9h5',
    tokens: 'M12 2 2 7l10 5 10-5zM2 12l10 5 10-5M2 17l10 5 10-5',
    dollar: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M15 8.5c-1-1.6-6-1.5-6 1 0 3 6 1.7 6 5 0 2.5-5 2.6-6 1M12 6v12',
    search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
    info: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5M12 7.5v.2',
    radar: 'M12 12m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0M16.2 7.8a6 6 0 0 1 0 8.4M7.8 16.2a6 6 0 0 1 0-8.4M19.1 4.9a10 10 0 0 1 0 14.2M4.9 19.1a10 10 0 0 1 0-14.2',
    external: 'M14 3h7v7M10 14 21 3M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5'
  };
  function icon(name, size = 14) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'ringside-icon');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', size);
    svg.setAttribute('height', size);
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = `<path d="${paths[name]}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`;
    return svg;
  }
  const content = element('ringside-content');
  const details = element('ringside-details');
  const actions = element('ringside-actions ringside-footer');
  function action(label, symbol, section) {
    const button = document.createElement('button');
    button.type = 'button';
    button.append(icon(symbol), label);
    button.setAttribute('aria-haspopup', section ? 'dialog' : 'menu');
    button.addEventListener('click', section ? () => openSettings(section, button) : openUsageMenu);
    actions.append(button);
    return button;
  }
  const effortButton = action('自动选择', 'effort', 'new');
  const appearanceButton = action('外观与布局', 'layout', 'appearance');
  const usageButton = action('用量菜单', 'menu');
  const usage = createUsageView?.(element, style, () => { if (!tooltip.hidden) positionTooltip(); }, icon);
  const forecast = createForecastView?.(element, style, () => { if (!tooltip.hidden) positionTooltip(); }, icon);
  const quotaPane = element('ringside-quota-pane');
  quotaPane.append(details);
  content.append(quotaPane);
  if (forecast) {
    quotaPane.append(forecast.summaryBanner);
    quotaPane.id = 'ringside-tip-panel-quota';
    quotaPane.setAttribute('role', 'tabpanel');
    quotaPane.setAttribute('aria-labelledby', 'ringside-tip-tab-quota');
    forecast.bindTabChange(tab => {
      quotaPane.hidden = tab !== 'quota';
      content.scrollTop = 0;
      if (!tooltip.hidden) positionTooltip();
    });
    tooltip.append(forecast.tabBar);
    content.append(forecast.radarRoot);
  }
  if (usage) quotaPane.append(usage.root);
  tooltip.append(content, actions);

  function renderActions() {
    effortButton.hidden = appearanceButton.hidden = !window.__codexRingsideBackground?.togglePanel;
    usageButton.hidden = !nativeTrigger;
    actions.hidden = effortButton.hidden && usageButton.hidden;
  }

  // Filled ticks run clockwise from 12 o'clock; the unused part of the circle stays a solid track.
  function ringSvg(percent, tone) {
    const filled = Number.isFinite(percent) && percent > 0 ? Math.max(1, Math.round(percent / 100 * TICKS)) : 0;
    const [from, to] = TICK_COLORS[tone] ?? TICK_COLORS.normal;
    const ticks = Array.from({ length: filled }, (_, index) => {
      const angle = ((index + 0.5) / TICKS) * 2 * Math.PI - Math.PI / 2;
      const point = radius => [Math.cos(angle), Math.sin(angle)].map(axis => (22 + radius * axis).toFixed(2));
      const [x1, y1] = point(17);
      const [x2, y2] = point(21.9);
      const progress = filled > 1 ? index / (filled - 1) : 0;
      const color = from.map((channel, i) => Math.round(channel + (to[i] - channel) * progress));
      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="rgb(${color.join(',')})"/>`;
    }).join('');
    const used = (filled / TICKS) * 100;
    return '<svg viewBox="0 0 44 44" aria-hidden="true">'
      + `<circle class="ringside-track" cx="22" cy="22" r="19.5" pathLength="100" stroke-dasharray="${100 - used} 100"`
      + ` stroke-dashoffset="${-used}" transform="rotate(-90 22 22)"/><g class="ringside-ticks">${ticks}</g></svg>`;
  }

  function buildMeter(ring) {
    const meter = element('ringside-meter');
    meter.dataset.tone = ring.tone;
    meter.innerHTML = ringSvg(ring.percent, ring.tone);
    const center = element('ringside-center');
    // "100%" is too wide for the ring's inner circle; the tooltip still shows the full text.
    const number = ring.percent === 100 ? '100' : percentText(ring.percent);
    center.append(element('ringside-number', number), element('ringside-label', ring.label));
    meter.append(center);
    meter.setAttribute('role', 'meter');
    meter.setAttribute('aria-label', ring.name ?? ring.label);
    meter.setAttribute('aria-valuemin', '0');
    meter.setAttribute('aria-valuemax', '100');
    if (Number.isFinite(ring.percent)) meter.setAttribute('aria-valuenow', String(ring.percent));
    return meter;
  }

  function renderTooltip() {
    const sections = element('ringside-sections');
    for (const ring of value.rings ?? []) {
      const section = element('ringside-section');
      section.dataset.tone = ring.tone;
      const dial = element('ringside-dial');
      const percent = Number.isFinite(ring.percent) ? Math.max(0, Math.min(100, ring.percent)) : 0;
      dial.innerHTML = `<svg class="ringside-quota-gauge" viewBox="0 0 64 64" aria-hidden="true">
        <g fill="none" stroke-width="5" transform="rotate(-90 32 32)">
          <circle cx="32" cy="32" r="28" stroke="var(--rs-edge)"/>
          <circle cx="32" cy="32" r="28" pathLength="100" stroke="currentColor" stroke-linecap="round"
            stroke-dasharray="${percent} 100" opacity="${percent > 0 ? 1 : 0}"/>
        </g></svg>`;
      dial.append(element('ringside-section-percent', percentText(ring.percent)));
      const description = element('');
      description.append(element('ringside-quota-label', ring.name ?? ring.label));
      if (ring.resetsAt) description.append(element('ringside-dim', `${ring.resetsAt} 重置`));
      section.append(dial, description);
      sections.append(section);
    }
    const header = element('ringside-header');
    const title = element('ringside-title');
    title.append(icon('rings', 18), 'Codex 剩余额度');
    header.append(title);
    if (value.plan) {
      const badge = element('ringside-badge');
      badge.append(icon('spark', 12), `${value.plan} 套餐`);
      header.append(badge);
    }
    const lines = [header];
    if (value.credits || value.note) {
      const meta = element('ringside-meta');
      if (value.credits) {
        const credits = element('ringside-row');
        credits.append(element('ringside-dim', '额度余额'), element('ringside-credit-balance', value.credits.label));
        meta.append(credits);
      }
      if (value.note) {
        const parts = /^([^：:]+)([：:]\s*)(.+)$/.exec(value.note);
        if (parts) {
          const note = element('ringside-row');
          note.dataset.label = parts[1];
          const val = element('ringside-meta-value', parts[3], 'span');
          val.prepend(element('ringside-sr', `${parts[1]}${parts[2]}`, 'span'));
          note.append(val);
          meta.append(note);
        } else {
          meta.append(element('ringside-dim', value.note));
        }
      }
      sections.append(meta);
    }
    if (sections.childElementCount) lines.push(sections);
    if (value.message) lines.push(element('ringside-dim ringside-message', value.message));
    details.replaceChildren(...lines);
    renderActions();
  }

  function render() {
    if (!value.rings?.length && value.credits) {
      const balance = element('ringside-center');
      const compact = value.credits.unlimited ? '∞' : new Intl.NumberFormat('zh-CN', {
        notation: 'compact', maximumFractionDigits: 1
      }).format(value.credits.balance);
      balance.append(element('ringside-number', compact), element('ringside-label', '额度'));
      const meter = element('ringside-meter');
      meter.setAttribute('aria-label', `额度余额：${value.credits.label}`);
      meter.append(balance);
      card.replaceChildren(meter, ...(forecast ? [forecast.dot] : []));
    } else {
      const rings = value.rings?.length ? value.rings : [{ label: '额度', name: '额度', percent: null, tone: 'muted' }];
      card.replaceChildren(...rings.map(buildMeter), ...(forecast ? [forecast.dot] : []));
    }
    renderTooltip();
    forecast?.setQuotaContext(value);
    if (value.stale) usage?.reset();
    if (!tooltip.hidden) {
      usage?.request(value);
      positionTooltip();
    }
  }

  // A dead agent must not leave a healthy-looking number on screen.
  function expire() {
    if (disposed || value.stale || !Number.isFinite(value.updatedAt) || Date.now() - value.updatedAt < STALE_AFTER_MS) return;
    value = {
      ...value,
      stale: true,
      credits: null,
      plan: null,
      note: null,
      message: '额度数据已过期，正在等待重新连接',
      rings: (value.rings ?? []).map(ring => ({ ...ring, percent: null, tone: 'muted', resetsAt: null }))
    };
    render();
  }
  const freshnessTimer = setInterval(expire, 1000);

  const panelOpen = () => document.getElementById('codex-ringside-panel')?.hidden === false;
  function openSettings(section, button) {
    const tab = forecast?.activeTab();
    const scrollTop = content.scrollTop;
    hideTooltip();
    window.__codexRingsideBackground?.togglePanel(eventTarget, section, () => {
      pinTooltip();
      if (tooltip.hidden) return;
      if (tab === 'radar' && !forecast.tabBar.hidden) forecast.selectTab(tab);
      content.scrollTop = scrollTop;
      button.focus({ preventScroll: true });
    });
  }

  function openUsageMenu() {
    if (!nativeTrigger?.isConnected) return;
    hideTooltip();
    // Current clients open on pointerdown; older triggers may open on click. Pass both
    // through the untouched native handlers, only for this explicit menu action.
    forwardingNativeAction = true;
    try {
      nativeTrigger.focus();
      const pointer = { bubbles: true, cancelable: true, button: 0, pointerType: 'mouse', isPrimary: true };
      nativeTrigger.dispatchEvent(new PointerEvent('pointerdown', { ...pointer, buttons: 1 }));
      nativeTrigger.dispatchEvent(new PointerEvent('pointerup', { ...pointer, buttons: 0 }));
      nativeTrigger.click();
    } finally {
      forwardingNativeAction = false;
      hideTooltip();
    }
  }

  function positionTooltip() {
    const rect = (nativeTrigger ?? card).getBoundingClientRect();
    const left = Math.max(8, Math.min(rect.right + 12, innerWidth - tooltip.offsetWidth - 8));
    tooltip.style.left = `${left}px`;
    // On narrow windows the tooltip must leave the ring clickable.
    const stacked = left < rect.right && left + tooltip.offsetWidth > rect.left;
    const above = rect.top > innerHeight - rect.bottom;
    const available = above ? rect.top : innerHeight - rect.bottom;
    tooltip.style.maxHeight = stacked ? `${Math.max(0, available - 16)}px` : '';
    const top = stacked ? (above ? rect.top - tooltip.offsetHeight - 8 : rect.bottom + 8)
      : rect.top + rect.height / 2 - tooltip.offsetHeight / 2;
    tooltip.style.top = `${Math.max(8, Math.min(top, innerHeight - tooltip.offsetHeight - 8))}px`;
  }
  function hideTooltip() {
    clearTimeout(hoverTimer);
    clearTimeout(hideTimer);
    hoverTimer = null;
    if (tooltip.hidden) return;
    card.removeAttribute('data-pinned');
    tooltip.hidden = true;
    forecast?.resetTab();
    quotaPane.hidden = false;
  }
  function showTooltip() {
    clearTimeout(hoverTimer);
    clearTimeout(hideTimer);
    if (!tooltip.hidden || disposed || suppressFocusTooltip || forwardingNativeAction || document.hidden
      || !visible(card) || panelOpen() || nativeTrigger?.getAttribute('aria-expanded') === 'true') return;
    renderActions();
    usage?.request(value);
    tooltip.hidden = false;
    positionTooltip();
    content.scrollTop = 0;
  }
  function pinTooltip() {
    showTooltip();
    if (!tooltip.hidden) card.setAttribute('data-pinned', '');
  }
  function togglePinned() {
    if (panelOpen()) return window.__codexRingsideBackground?.togglePanel(eventTarget);
    if (card.hasAttribute('data-pinned')) hideTooltip();
    else pinTooltip();
  }
  function scheduleTooltip() {
    clearTimeout(hoverTimer);
    clearTimeout(hideTimer);
    hoverTimer = setTimeout(showTooltip, 350);
  }

  function scheduleHide() {
    clearTimeout(hoverTimer);
    clearTimeout(hideTimer);
    if (card.hasAttribute('data-pinned')) return;
    hideTimer = setTimeout(() => {
      if (!tooltip.contains(document.activeElement) || !document.activeElement.matches(':focus-visible')) hideTooltip();
    }, 180);
  }

  // Exact accessible labels cover old builds; the indicator + description covers other locales.
  // Never select the profile menu or a navigation destination merely because it has an SVG.
  function findNativeTrigger(container) {
    return [...(container?.querySelectorAll('button[aria-haspopup="menu"]') ?? [])].find(button =>
      visible(button) && !button.hasAttribute('data-sidebar-destination') && (
        /^(usage|用量|使用量)$/i.test(button.getAttribute('aria-label')?.trim() ?? '')
        || (button.hasAttribute('aria-description') && button.querySelector('[data-transition-phase]'))
      )) ?? null;
  }

  const suppressNativeTooltip = event => event.stopPropagation();
  const onBlur = event => {
    if (!event.relatedTarget && tooltip.matches(':hover')) return;
    if (!tooltip.contains(event.relatedTarget) && !eventTarget?.contains(event.relatedTarget)) hideTooltip();
  };
  const intercept = event => {
    event.preventDefault();
    event.stopPropagation();
  };
  const onPointerDown = event => {
    // Radix opens before click. Only the popover's usage action may reach it.
    if (forwardingNativeAction || ![0, 2].includes(event.button)) return;
    intercept(event);
    suppressFocusTooltip = true;
    eventTarget?.focus();
    suppressFocusTooltip = false;
  };
  const onClick = event => {
    if (forwardingNativeAction) return;
    intercept(event);
    togglePinned();
  };
  const onKeyDown = event => {
    if (event.key === 'Tab' && !event.shiftKey && !tooltip.hidden) {
      const first = [...tooltip.querySelectorAll('button')].find(visible);
      if (first) {
        event.preventDefault();
        first.focus();
      }
      return;
    }
    if (!['Enter', ' ', 'ArrowDown', 'ContextMenu'].includes(event.key) && !(event.shiftKey && event.key === 'F10')) return;
    intercept(event);
    if (event.repeat) return;
    if (event.key === 'ArrowDown') {
      pinTooltip();
      (usageButton.hidden ? effortButton : usageButton).focus();
    } else togglePinned();
  };
  function bindTarget(target) {
    if (eventTarget === target) return;
    const listeners = { mouseenter: scheduleTooltip, mouseleave: scheduleHide, focus: showTooltip,
      blur: onBlur, pointerdown: onPointerDown, keydown: onKeyDown, click: onClick, contextmenu: onClick,
      pointerover: suppressNativeTooltip, pointermove: suppressNativeTooltip, focusin: suppressNativeTooltip };
    for (const [name, handler] of Object.entries(listeners)) {
      const capture = ['pointerdown', 'keydown', 'click', 'contextmenu'].includes(name);
      eventTarget?.removeEventListener(name, handler, capture);
      target?.addEventListener(name, handler, capture);
    }
    eventTarget = target;
  }

  function place() {
    if (disposed || !document.body) return;
    if (!style.isConnected) (document.head ?? document.documentElement).appendChild(style);
    if (!tooltip.isConnected) document.body.appendChild(tooltip);
    const rail = [...document.querySelectorAll('nav[data-app-navigation-rail]')].find(visible) ?? null;
    const railTrigger = findNativeTrigger(rail);
    // In the wide sidebar the native button lives in a footer outside the navigation element.
    const sidebar = railTrigger ? null : [...document.querySelectorAll('[data-sidebar-navigation-root]')].find(visible) ?? null;
    const sidebarTrigger = findNativeTrigger(sidebar);
    const nextContainer = sidebarTrigger ? sidebar : rail;
    if (container !== nextContainer) {
      if (container) resizeObserver.unobserve(container);
      container = nextContainer;
      if (container) resizeObserver.observe(container);
    }
    const nextTrigger = railTrigger ?? sidebarTrigger;
    if (nativeTrigger !== nextTrigger) {
      nativeTrigger?.removeAttribute('data-codex-ringside-host');
      nativeTrigger = nextTrigger;
      hideTooltip();
    }
    if (nativeTrigger) {
      if (!nativeTrigger.hasAttribute('data-codex-ringside-host')) nativeTrigger.setAttribute('data-codex-ringside-host', '');
      card.removeAttribute('tabindex');
      card.setAttribute('role', 'group');
      card.removeAttribute('aria-haspopup');
      card.hidden = false;
      if (card.parentElement !== nativeTrigger) nativeTrigger.append(card);
      bindTarget(nativeTrigger);
      if (nativeTrigger.getAttribute('aria-expanded') === 'true') hideTooltip();
      else if (!tooltip.hidden) positionTooltip();
      return;
    }
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    card.setAttribute('aria-haspopup', 'dialog');
    bindTarget(card);
    // Own a sibling just before the rail's footer; never move React-owned nodes.
    const footer = rail && [...rail.children]
      .filter(child => child !== card && visible(child) && getComputedStyle(child).position !== 'absolute')
      .at(-1);
    if (!footer) {
      card.hidden = true;
      hideTooltip();
      return;
    }
    card.hidden = false;
    if (card.parentElement !== rail || card.nextElementSibling !== footer) rail.insertBefore(card, footer);
    if (!tooltip.hidden) positionTooltip();
  }
  function schedulePlacement() {
    if (disposed || placementTimer !== null) return;
    placementTimer = setTimeout(() => {
      placementTimer = null;
      place();
    }, 100);
  }

  const ownNode = node => card.contains(node) || tooltip.contains(node) || node === style;
  const observer = new MutationObserver(records => {
    if (records.some(record => !ownNode(record.target))) schedulePlacement();
  });
  const resizeObserver = new ResizeObserver(schedulePlacement);
  const onEscape = event => {
    if (event.key !== 'Escape') return;
    if (tooltip.contains(document.activeElement)) {
      suppressFocusTooltip = true;
      eventTarget?.focus();
      suppressFocusTooltip = false;
    }
    hideTooltip();
  };
  const onOutsidePointer = event => {
    if (!tooltip.contains(event.target) && !eventTarget?.contains(event.target)) hideTooltip();
  };

  observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true,
    attributeFilter: ['aria-expanded', 'aria-label', 'aria-description', 'hidden'] });
  tooltip.addEventListener('mouseenter', () => clearTimeout(hideTimer));
  tooltip.addEventListener('mouseleave', scheduleHide);
  tooltip.addEventListener('focusout', onBlur);
  document.addEventListener('keydown', onEscape);
  document.addEventListener('pointerdown', onOutsidePointer, true);
  window.addEventListener('resize', schedulePlacement);
  document.addEventListener('visibilitychange', hideTooltip);

  window[KEY] = {
    version: VERSION,
    place,
    update(next) {
      if (tooltip.hidden && next.updatedAt !== value.updatedAt) usage?.reset();
      value = { ...value, ...next };
      expire();
      render();
      place();
    },
    showUsage(stamp, report) {
      if (!value.stale && stamp === String(value.updatedAt)) usage?.receive(stamp, report);
    },
    updateForecast(next) {
      forecast?.update(next);
    },
    configureForecast(enabled, threshold) {
      forecast?.configure(enabled, threshold);
    },
    status() {
      return {
        version: VERSION,
        placed: container?.contains(card) === true && !card.hidden && visible(card),
        replacesNative: nativeTrigger?.contains(card) === true,
        credits: value.credits ?? null,
        plan: value.plan ?? null,
        rings: value.rings,
        message: value.message,
        stale: value.stale ?? false,
        updatedAt: value.updatedAt ?? null,
        forecast: forecast?.status() ?? null,
        cardCount: document.querySelectorAll('#codex-ringside-card').length
      };
    },
    destroy() {
      disposed = true;
      observer.disconnect();
      resizeObserver.disconnect();
      clearTimeout(placementTimer);
      clearInterval(freshnessTimer);
      hideTooltip();
      bindTarget(null);
      nativeTrigger?.removeAttribute('data-codex-ringside-host');
      document.removeEventListener('keydown', onEscape);
      document.removeEventListener('pointerdown', onOutsidePointer, true);
      window.removeEventListener('resize', schedulePlacement);
      document.removeEventListener('visibilitychange', hideTooltip);
      card.remove();
      tooltip.remove();
      style.remove();
      delete window[KEY];
    }
  };
  render();
  place();
}
