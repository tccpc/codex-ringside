// A local shortcut for the active composer's native model, effort and speed.
// Nothing here reads editor text or requests a catalog from the backend.
function ringsideQuickOptions(button) {
  const root = button?.closest(RINGSIDE_COMPOSER);
  if (!root?.isConnected || !button.checkVisibility({ visibilityProperty: true }) ||
      button.closest('[inert],[hidden],[aria-hidden="true"],[data-app-shell-active-page="false"]') ||
      button.disabled || button.getAttribute('aria-disabled') === 'true' ||
      root.querySelectorAll(RINGSIDE_PICKER).length !== 1) return;
  const context = ringsideComposerPicker(button, root);
  if (!context) return;
  const { picker, entries, draftKey, conversationId } = context;
  const { model, reasoningEffort: effort, modelOptions } = picker;
  if (picker.disabled || picker.reasoningEffortDisabled || picker.modelOptionsDisabled || /cyber|daybreak/i.test(model) ||
      picker.lockedModelSlug === model || picker.daybreak?.enabled || picker.daybreak?.isSaving ||
      typeof picker.onBeforeSelectModel !== 'function' || !Array.isArray(modelOptions) ||
      entries.some(item => item?.isModelLocked || item?.isAeon)) return;

  const { candidate, supported } = ringsidePickerCatalog(picker, entries, RINGSIDE_LEVELS);
  const rows = [];
  for (const option of modelOptions) {
    const id = option.model?.model;
    if (!id || option.disabled || option.disabledReason != null || option.isLocked || option.model.hidden ||
        picker.hiddenModelIds?.includes(id) || rows.some(row => row.model === id)) continue;
    const info = candidate(id);
    const levels = supported(info);
    if (!levels.length) continue;
    const name = info.displayName || id;
    const label = name.replace(/^gpt-([\d.]+)[- ]/i, 'GPT-$1 ').replace(/ [a-z]/, s => s.toUpperCase());
    rows.push({ model: id, label, levels });
  }
  const current = rows.find(row => row.model === model);
  if (!current || !current.levels.includes(effort)) return;
  const speeds = ringsideQuickSpeeds(context, rows, current, effort);
  return { root, context, scope: draftKey ?? conversationId, rows, current, effort, speeds };
}

// The native speed menu can save an account default. Read its options here
// and apply a selected tier through the same draft/thread API as the grid.
function ringsideQuickSpeeds({ picker, entries }, rows, current, effort) {
  const speed = entries.find(item => item?.serviceTierSettings && item.serviceTierAccess);
  const settings = speed?.serviceTierSettings;
  // null means the tier list is in flight. An unavailable tier list is
  // undefined and should disappear immediately when access changes.
  if (picker.serviceTierOptionsLoading || settings?.isLoading || settings?.pendingServiceTier != null) return null;
  if (!settings || speed.hasManagedNewThreadServiceTier || typeof picker.onSelectServiceTier !== 'function' ||
      !Array.isArray(picker.serviceTierOptions) || !Array.isArray(settings.availableOptions)) return;

  const idOf = value => value === 'priority' ? 'fast' :
    [null, 'standard', 'default'].includes(value) ? 'standard' : value;
  const selected = idOf(picker.selectedServiceTier);
  if (selected !== idOf(settings.selectedServiceTier)) return null;
  const enabled = item => item && !item.disabled && !item.hidden && !item.isLocked &&
    !item.isCurrentOnly && item.disabledReason == null;
  const offered = value => [picker.serviceTierOptions, settings.availableOptions].every(options =>
    options.some(option => enabled(option) && idOf(option.value) === idOf(value) &&
      (option.tier == null || enabled(option.tier))));
  if (!offered(null)) return;
  const choices = [{ id: 'standard', value: null, model: current.model }];
  const unavailable = [];
  const tiers = row => {
    const list = picker.models.find(info => info.model === row.model)?.serviceTiers;
    return Array.isArray(list) ? list : [];
  };
  for (const id of ['fast', 'ultrafast']) {
    if (speed.serviceTierAccess[id] !== true) continue;
    const hasId = tier => idOf(tier?.id) === id;
    const eligible = tier => hasId(tier) && enabled(tier);
    const option = picker.serviceTierOptions.find(item => idOf(item?.value) === id);
    if (option && offered(option.value) && tiers(current).some(eligible)) {
      choices.push({ id, value: option.value, model: current.model });
    } else if (!option && !tiers(current).some(hasId)) {
      // A cross-model shortcut is explicitly named in the menu. Never
      // switch models from an icon, or substitute another effort level.
      let otherEffort = false;
      for (const row of rows) {
        const tier = tiers(row).find(eligible);
        if (!tier) continue;
        if (!row.levels.includes(effort)) { otherEffort = true; continue; }
        choices.push({ id, value: tier.id, model: row.model, label: row.label });
        break;
      }
      // Keep a disabled icon when only the effort makes this tier impossible.
      // It is never an actionable choice, even in the expanded menu.
      if (otherEffort && !choices.some(choice => choice.id === id)) unavailable.push(id);
    }
  }
  if ((choices.length > 1 || unavailable.length) && choices.some(choice => choice.id === selected && !choice.label)) {
    return { selected, choices, unavailable };
  }
}

function installRingsideQuickPicker(settings) {
  const KEY = '__ringsideQuickPicker';
  const VERSION = 13;
  if (window[KEY]?.version === VERSION) return window[KEY].place();
  window[KEY]?.destroy?.();

  const labels = { low: '轻度', medium: '中', high: '高', xhigh: '极高', max: 'Max', ultra: 'Ultra' };
  const speedLabels = { standard: '标准', fast: 'Fast', ultrafast: 'Ultra Fast' };
  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    node.className = className;
    if (text) node.textContent = text;
    return node;
  };
  const host = element('span', '');
  host.dataset.ringsideQuickPicker = '';
  const shadow = host.attachShadow({ mode: 'open' });
  // Keep the actual trigger, its native pointer/keyboard handlers and its
  // accessible name. Scope the visual change to our immediate sibling so
  // removing or remounting the bar also restores the original automatically.
  const nativeStyle = element('style', '');
  // Codex can briefly remove the selected effort attribute on send.
  const trigger = '[data-ringside-quick-picker][data-condensed] + ' + RINGSIDE_MODEL_BUTTON;
  const triggerSize = 28;
  nativeStyle.textContent = `
    ${trigger} {
      position: relative !important; display: inline-flex !important;
      justify-content: center !important; align-items: center !important;
      box-sizing: border-box !important; width: ${triggerSize}px !important;
      min-width: 0 !important; flex: 0 0 ${triggerSize}px !important;
      padding: 0 !important; gap: 0 !important; overflow: hidden !important;
      font-size: 0 !important; color: var(--color-text-secondary, inherit);
    }
    ${trigger} > * {
      position: absolute !important; clip-path: inset(50%) !important;
      pointer-events: none !important;
    }
    ${trigger}::after {
      content: ""; width: 15px; height: 6px; pointer-events: none;
      background: radial-gradient(circle, currentColor 1.15px, transparent 1.6px) center / 5px 6px repeat-x;
    }
    ${trigger}:is(:hover, :focus-visible, [aria-expanded=true]) { color: var(--color-text-primary, inherit); }
  `;
  const style = element('style', '');
  style.textContent = `
    :host {
      position: absolute; left: 0; top: 0; width: 0; height: 0; pointer-events: none !important;
      --ink: var(--color-text-primary, light-dark(#202020, #f5f5f5));
      --muted: var(--color-text-secondary, light-dark(#606060, #b9b9b9));
      --subtle: color-mix(in srgb, var(--ink) 56%, transparent);
      --edge: color-mix(in srgb, var(--ink) 11%, transparent);
      --hover: var(--color-background-secondary-soft-hover, light-dark(#0000000d, #ffffff14));
      --accent: color-mix(in srgb, var(--color-text-accent, light-dark(#0072df, #63a8f8)) 79%, var(--ink));
      --tint: color-mix(in srgb, var(--accent) 14%, transparent);
      --caption-size: 10.5px;
    }
    .bar, .menu {
      box-sizing: border-box; color: var(--muted);
      font: 430 11px/1.25 -apple-system, system-ui, "PingFang SC", sans-serif;
      white-space: nowrap; pointer-events: auto; user-select: none; -webkit-app-region: no-drag;
    }
    .bar, .models, .efforts, .steps, .speeds, button { display: flex; align-items: center; }
    .bar {
      position: absolute; transform: translate(-100%, -50%); width: max-content;
      --pad: 8px; --gap: 9px;
    }
    .bar[hidden], .bar:not([data-meter]) > .throughput { display: none; }
    .throughput { flex: none; width: 80px; margin-right: max(6px, var(--gap)); }
    button {
      appearance: none; justify-content: center; gap: 4px; cursor: pointer;
      border: 0; border-radius: 8px; background: transparent; color: inherit;
      padding: 0 var(--pad); margin: 0; font: inherit; line-height: 16px; height: 25px;
      min-width: 0; white-space: nowrap; transition: color .12s, background-color .12s;
    }
    button:enabled:hover, .more[aria-expanded=true] { background-color: var(--hover); color: var(--ink); }
    button:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
    button:disabled { cursor: default; }
    .model:disabled { color: var(--subtle); }
    .model svg { flex: none; width: 13px; height: 13px; }
    .name { overflow: hidden; text-overflow: ellipsis; }
    .version { color: var(--subtle); font-size: var(--caption-size); font-variant-numeric: tabular-nums; }
    .models .model { max-width: 116px; }
    .models .version { font-size: 10px; }
    .models .more .version { color: inherit; opacity: .84; }
    /* Inset the highlight without reducing the button's hit height. */
    .bar button { box-sizing: border-box; border-block: 2px solid transparent; background-clip: padding-box; }
    .bar button[aria-pressed=true] { color: var(--accent); background-color: transparent; }
    /* The highlights belong to persistent groups. Rebuilding the buttons
       cannot restart a slide or move a hit target under the pointer. */
    .bar :is(.models,.steps,.speeds) { position: relative; isolation: isolate; }
    .bar:not([data-layout=minimal]) .models::after,
    .bar:not([data-layout=scale]) .steps::after, .bar .speeds::after {
      content: ""; position: absolute; inset: 2px auto 2px 0; pointer-events: none;
      transform: translateX(var(--start, 0px)); width: var(--size, 0px);
      background: var(--tint); border-radius: 7px; z-index: -1;
    }
    .bar .speeds::after { background: light-dark(#db84001a, #ffa72921); }
    .bar .speeds:not(:has([aria-pressed=true]))::after { opacity: 0; }
    .summary { display: none; }
    .bar:not(.small) > div:not(:first-of-type):not(:empty)::before {
      content: ""; width: 1px; height: 11px; margin: 0 var(--gap);
      background: color-mix(in srgb, var(--ink) 18%, transparent);
    }
    .efforts button { min-width: 28px; }
    .bar .level:disabled { opacity: .32; }
    .bar .model:has(.version) { width: 82px; }
    .bar.snug .model:has(.version) { width: 76px; }
    .bar.dense .model:has(.version) { width: 59px; }
    .bar.small { gap: 6px; }
    .bar .speeds:empty { display: none; }
    .bar.snug { --pad: 5px; --gap: 4px; }
    .bar.snug[data-meter] { --pad: 4px; }
    .dense .model svg, .bar.pair .model:not(.more) + .model:not(.more),
    .bar.compact .model:not(.more), .bar.small .efforts,
    .bar.tiny .speeds button[aria-pressed=false], .bar.tiny .version { display: none; }
    .bar.tiny .speeds:not(:has([aria-pressed=true])) button:first-child { display: flex; }
    .bar.small .summary { display: inline; }
    .bar.small .more { max-width: 148px; }
    .bar.small .more:has(.version) { width: 108px; }
    .bar.tiny .more:has(.version) { width: 86px; }
    .scale-label {
      width: 38px; text-align: center; font-weight: 550; color: var(--accent);
      font-variant-numeric: tabular-nums; pointer-events: none;
    }
    [data-layout=scale] .steps {
      --step: 26px; touch-action: none;
      --rail: color-mix(in srgb, var(--ink) 18%, transparent);
      background: linear-gradient(var(--rail) 0 0) center / calc(100% - var(--step)) 3px no-repeat;
    }
    [data-layout=scale] .steps::before {
      content: ""; position: absolute; inset-inline: calc(var(--step) / 2); height: 3px;
      background: var(--accent); transform: scaleX(var(--fill)); transform-origin: left;
      border-radius: 2px; pointer-events: none; z-index: -1;
    }
    [data-layout=scale].snug .steps { --step: 22px; }
    [data-layout=scale] .steps .level {
      position: relative; min-width: 0; width: var(--step); padding: 0; font-size: 0;
      background-color: transparent; cursor: pointer;
    }
    [data-layout=scale] .level::after {
      content: ""; width: 6px; height: 6px; border-radius: 50%;
      background: light-dark(#b7bbc0, #797d82);
    }
    [data-layout=scale] .level:disabled { cursor: default; }
    [data-layout=scale] .level[data-filled]::after { background: var(--accent); }
    [data-layout=scale] .steps::after {
      content: ""; position: absolute; left: calc(var(--step) / 2 - 4.5px);
      width: 9px; height: 9px; border-radius: 50%; background: var(--accent); pointer-events: none;
      transform: translateX(calc(var(--step) * var(--index)));
      box-shadow: 0 0 0 3px var(--tint), 0 0 0 1px light-dark(#fff, #333);
    }
    [data-layout=scale] .level[aria-pressed=true]:not([data-marker])::after {
      box-shadow: 0 0 0 2px var(--accent); background: var(--ink);
    }
    .bar[data-layout=minimal] .model:not(.more) { display: none; }
    .bar[data-layout=minimal] .more { color: var(--ink); background: transparent; }
    .bar[data-layout=minimal] .more:is(:hover,[aria-expanded=true]) { background-color: var(--hover); }
    .effort-toggle { color: var(--ink); font-weight: 500; gap: 7px; width: 80px; }
    .gauge { display: flex; gap: 2px; align-items: end; height: 12px; }
    .gauge i { width: 2px; border-radius: 2px; background: var(--edge); }
    .gauge i[data-filled] { background: var(--accent); }
    .speeds svg { width: 14px; height: 14px; flex: none; }
    .speeds [data-speed=ultrafast] svg { width: 18px; }
    .bar .speeds button { width: 24px; padding: 0; }
    .bar .speeds button:disabled { opacity: .42; }
    .menu .speeds button[aria-pressed=true] { background-color: var(--tint); color: var(--accent); }
    .speeds [data-speed]:not([data-speed=standard])[aria-pressed=true] {
      color: light-dark(#965400, #ffcb74);
    }
    .menu .speeds [data-speed]:not([data-speed=standard])[aria-pressed=true] { background-color: light-dark(#db84001a, #ffa72921); }
    .speeds [aria-pressed=true] svg { fill: currentColor; }
    .menu {
      --name-width: 122px; container: quick-choices / inline-size;
      position: fixed; inset: auto; margin: 0; padding: 0 7px 7px;
      width: calc(16px + var(--name-width) + var(--count) * 42px);
      overflow: auto; overscroll-behavior: contain; scrollbar-width: thin; scroll-padding-top: 41px;
      background: var(--color-surface-elevated-secondary, light-dark(#fff, #2d2d2d));
      border: 1px solid var(--edge); border-radius: 18px;
      box-shadow: 0 12px 36px light-dark(#0002, #0004), 0 2px 7px #0001;
    }
    .row, .heading {
      --cell: 33px;
      display: grid; align-items: center;
      grid-template-columns: var(--name-width) repeat(var(--count), minmax(var(--cell), 1fr));
      min-width: calc(var(--name-width) + var(--count) * var(--cell));
    }
    .heading {
      position: sticky; top: 0; z-index: 1; background: inherit; height: 36px;
      margin-bottom: 4px; border-bottom: 1px solid var(--edge);
      text-align: center; font-size: var(--caption-size); color: var(--muted); font-weight: 480;
    }
    .heading span:first-child { text-align: left; padding-left: 10px; }
    .row { border-radius: 10px; height: 34px; }
    .row button { height: 100%; padding: 0; }
    .row .model {
      padding: 0 10px; gap: 6px; justify-content: start; font-size: 11.5px; color: var(--ink);
      border-radius: 10px; font-weight: 450;
    }
    .row .model svg { color: var(--muted); width: 14px; height: 14px; }
    .row .version { margin-left: auto; }
    .row .model[aria-pressed=true], .row .model[aria-pressed=true] svg { color: var(--accent); }
    .row:has([aria-pressed=true]) { background: color-mix(in srgb, var(--accent) 8%, transparent); }
    .row:is(:hover,:focus-within) { background: var(--hover); }
    .row .level { position: relative; color: transparent; font-size: var(--caption-size); transition: none; }
    .row .level::before {
      content: ""; position: absolute; width: 8px; height: 8px; border-radius: 50%;
      background: radial-gradient(circle, color-mix(in srgb, var(--ink) 34%, transparent) 2.2px, transparent 2.7px);
    }
    .row .level:disabled::before {
      width: 8px; height: 1.5px; border-radius: 1px; background: color-mix(in srgb, var(--ink) 19%, transparent);
    }
    .row .level[aria-pressed=true]::before { background: #087ef0; width: 15px; height: 15px; }
    .row .level[aria-pressed=true]::after {
      content: ""; position: absolute; width: 6px; height: 3px;
      border: solid white; border-width: 0 0 1.5px 1.5px; transform: translateY(-1px) rotate(-45deg);
    }
    .row .level:enabled:hover { background: transparent; }
    .row .level:enabled[aria-pressed=false]:is(:hover, :focus-visible) {
      color: var(--accent); font-weight: 600;
    }
    .row .level:enabled[aria-pressed=false]:is(:hover, :focus-visible)::before {
      width: calc(100% - 5px); height: 23px; border-radius: 7px; background: var(--tint);
    }
    .heading [data-active] { color: var(--accent); font-weight: 600; }
    .menu:has(.speeds) { padding-bottom: 0; scroll-padding-bottom: 43px; }
    .menu .speeds {
      position: sticky; bottom: 0; background: inherit; margin-top: 4px; border-top: 1px solid var(--edge);
      padding: 7px 2px; gap: 4px; --pad: 9px;
    }
    .menu .speeds > span { padding-left: 8px; margin-right: auto; font-size: var(--caption-size); }
    .menu .speeds button { min-height: 28px; height: auto; white-space: normal; overflow-wrap: anywhere; }
    .menu[data-levels-only] { container-type: normal; width: max-content; padding: 4px; border-radius: 13px; }
    .menu[data-levels-only] :is(.heading,.model,.speeds,.row:not(:has(.level[aria-pressed=true]))) { display: none; }
    .menu[data-levels-only] .row:has(.level[aria-pressed=true]) {
      display: flex; height: 28px; min-width: 0; background: none;
    }
    .menu[data-levels-only] .row .level { min-width: 29px; padding-inline: 7px; font-size: 11px; color: var(--muted); }
    .menu[data-levels-only] .row .level:disabled { display: none; }
    .menu[data-levels-only] .row .level:enabled:hover { background: var(--hover); color: var(--ink); }
    .menu[data-levels-only] .row .level[aria-pressed=true] { color: var(--accent); background: var(--tint); }
    .menu[data-levels-only] .row .level::before, .menu[data-levels-only] .row .level::after { content: none; }
    @container quick-choices (max-width: 324px) {
      .row, .heading { --name-width: 82px; --cell: 28px; }
      .row .model { padding: 0 6px; gap: 3px; font-size: 11px; }
      .row .model svg { display: none; }
      .heading span:first-child { padding-left: 6px; }
      .menu .speeds { justify-content: space-evenly; --pad: 5px; }
      .menu .speeds > span, .menu .speeds svg { display: none; }
    }
    @media (prefers-reduced-motion: no-preference) {
      .bar[data-automatic] :is(.models,.steps,.speeds)::after,
      .bar[data-automatic][data-layout=scale] .steps::before {
        transition: transform 210ms cubic-bezier(.22,.75,.24,1), width 180ms ease-out, opacity 140ms ease-out;
      }
      .menu:popover-open { animation: reveal .13s ease-out; }
      @keyframes reveal { from { opacity: .3; translate: 0 3px; } }
    }
  `;
  const bar = element('div', 'bar');
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', '模型与强度快捷栏');
  const meterSlot = element('span', 'throughput');
  const models = element('div', 'models');
  const efforts = element('div', 'efforts');
  const steps = element('div', 'steps');
  const scaleLabel = element('span', 'scale-label');
  scaleLabel.setAttribute('aria-hidden', 'true');
  const effortToggle = element('button', 'effort-toggle');
  effortToggle.type = 'button';
  effortToggle.setAttribute('aria-expanded', 'false');
  effortToggle.setAttribute('aria-controls', 'choices');
  const speedBar = element('div', 'speeds');
  speedBar.setAttribute('role', 'group');
  speedBar.setAttribute('aria-label', '速度');
  const more = element('button', 'model more');
  more.type = 'button';
  more.setAttribute('aria-pressed', 'true');
  more.setAttribute('aria-expanded', 'false');
  more.setAttribute('aria-controls', 'choices');
  const menu = element('div', 'menu');
  menu.id = 'choices';
  menu.popover = 'manual';
  menu.setAttribute('role', 'group');
  menu.setAttribute('aria-label', '选择模型与思考强度');
  shadow.append(style, bar, menu);

  let threadId, meterGroup, anchor, scope, signature, space, timer, frame, hover, leave, events, enabled, addedTitle;
  let compactNative = true;
  let layout = 'effort';
  let pins = [];
  const modelUses = new Map();
  let drag;
  const applying = new Set();
  const open = () => menu.matches(':popover-open');
  function close() {
    clearTimeout(hover);
    clearTimeout(leave);
    drag = null;
    if (open()) menu.hidePopover();
    effortToggle.setAttribute('aria-expanded', 'false');
    if (more.getAttribute('aria-expanded') === 'true') more.setAttribute('aria-expanded', 'false');
  }

  const marks = {
    fast: 'M14 2 4 13h7l-1 9 10-12h-7Z',
    ultrafast: 'M12 3 3 13h6l-1 8 9-11h-6ZM27 3l-9 10h6l-1 8 9-11h-6Z',
    astra: 'M12 2c1.5 6.7 3.3 8.5 10 10-6.7 1.5-8.5 3.3-10 10C10.5 15.3 8.7 13.5 2 12c6.7-1.5 8.5-3.3 10-10Z',
    sol: 'M17 12a5 5 0 1 0-10 0 5 5 0 1 0 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5',
    terra: 'M21 12a9 9 0 1 0-18 0 9 9 0 1 0 18 0ZM3 12h18m-9-9C7 7 7 17 12 21c5-4 5-14 0-18Z',
    luna: 'M20.8 14A9 9 0 1 1 10 3.2 7.6 7.6 0 0 0 20.8 14Z'
  };
  function symbol(name) {
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const path = document.createElementNS(icon.namespaceURI, 'path');
    icon.setAttribute('viewBox', name === 'ultrafast' ? '0 0 35 24' : '0 0 24 24');
    icon.setAttribute('aria-hidden', 'true');
    path.setAttribute('d', marks[name]);
    icon.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '1.8');
    path.setAttribute('stroke-linejoin', 'round');
    path.setAttribute('stroke-linecap', 'round');
    icon.append(path);
    return icon;
  }

  function modelLabel(item, row) {
    const match = row.label.match(/^GPT-([\d.]+) (Astra|Sol|Terra|Luna)$/i);
    if (!match) return item.append(element('span', 'name', row.label));
    const [, version, family] = match;
    item.append(symbol(family.toLowerCase()), element('span', 'name', family));
    item.append(element('span', 'version', version));
  }

  function choice(row, level, selected, modelOnly = false) {
    const item = element('button', modelOnly ? 'model' : 'level');
    if (modelOnly) modelLabel(item, row);
    else item.textContent = labels[level];
    item.type = 'button';
    item.disabled = !row.levels.includes(level);
    const name = row.label + ' · ' + labels[level];
    item.setAttribute('aria-label', modelOnly ? '切换到 ' + name : name);
    item.setAttribute('aria-pressed', String(selected));
    if (item.disabled) {
      item.title = row.label + ' 不支持' + labels[level];
      if (!modelOnly) item.textContent = '—';
    }
    item.dataset.model = row.model;
    item.dataset.effort = level;
    return item;
  }

  function renderSpeeds(speeds, effort) {
    speedBar.replaceChildren();
    if (!speeds) return;
    const footer = element('div', 'speeds');
    footer.setAttribute('role', 'group');
    footer.setAttribute('aria-label', '速度');
    footer.append(element('span', '', '速度'));
    for (const { id, model, label } of speeds.choices) {
      const name = speedLabels[id];
      const active = speeds.selected === id;
      const title = label ? label + ' + ' + name : name;
      const button = element('button', 'speed');
      button.type = 'button';
      button.dataset.speed = id;
      button.dataset.model = model;
      button.dataset.effort = effort;
      button.setAttribute('aria-pressed', String(active));
      button.setAttribute('aria-label', title);
      button.title = id === 'standard' ? '标准速度' : title + ' · 可能消耗更多额度';
      if (id !== 'standard') {
        button.append(symbol(id));
        const toggle = button.cloneNode(true);
        toggle.setAttribute('aria-label', name);
        if (label) {
          toggle.disabled = true;
          toggle.title = '当前模型不支持 ' + name + '，可在菜单中选择 ' + title;
        } else if (active) {
          toggle.title = name + ' 已开启，点击恢复标准速度';
        }
        speedBar.append(toggle);
      }
      button.append(title);
      footer.append(button);
    }
    for (const id of speeds.unavailable) {
      const toggle = element('button', 'speed');
      toggle.type = 'button';
      toggle.dataset.speed = id;
      toggle.disabled = true;
      toggle.setAttribute('aria-pressed', 'false');
      toggle.setAttribute('aria-label', speedLabels[id]);
      toggle.title = '当前思考强度不支持 ' + speedLabels[id];
      toggle.append(symbol(id));
      if (id === 'fast') speedBar.prepend(toggle);
      else speedBar.append(toggle);
    }
    if (speeds.choices.length > 1) menu.append(footer);
  }

  function previewScale(item) {
    if (layout !== 'scale') return;
    if (item) bar.removeAttribute('data-automatic');
    const marker = item?.matches('.level:enabled') ? item : steps.querySelector('[aria-pressed=true]');
    if (!marker) return;
    if (marker.hasAttribute('data-marker')) return;
    const buttons = [...steps.children];
    const index = buttons.indexOf(marker);
    scaleLabel.textContent = labels[marker.dataset.effort];
    steps.style.setProperty('--index', index);
    steps.style.setProperty('--fill', index / Math.max(1, buttons.length - 1));
    buttons.forEach((node, i) => {
      node.toggleAttribute('data-marker', node === marker);
      node.toggleAttribute('data-filled', i <= index);
    });
  }

  function renderEffort(current, effort, levels) {
    if (layout === 'minimal') {
      const gauge = element('span', 'gauge');
      gauge.setAttribute('aria-hidden', 'true');
      for (const [i, level] of RINGSIDE_LEVELS.entries()) {
        const mark = element('i', '');
        mark.style.height = 3 + i * 1.8 + 'px';
        mark.toggleAttribute('data-filled', i <= RINGSIDE_LEVELS.indexOf(effort));
        gauge.append(mark);
      }
      effortToggle.replaceChildren(gauge, labels[effort]);
      effortToggle.setAttribute('aria-label', '思考强度 · ' + labels[effort]);
      if (effortToggle.parentNode !== efforts) efforts.replaceChildren(effortToggle);
      return;
    }
    // Keep each effort in the same slot when switching between models.
    steps.replaceChildren(...levels.map(level => {
      const node = choice(current, level, effort === level);
      if (node.disabled) node.textContent = labels[level];
      return node;
    }));
    if (layout === 'scale') {
      if (scaleLabel.parentNode !== efforts) efforts.replaceChildren(scaleLabel, steps);
      previewScale();
    } else if (efforts.firstElementChild !== steps) efforts.replaceChildren(steps);
  }

  // The button positions are measured after the final responsive layout.
  // A new automatic choice can retarget an in-flight CSS transition.
  function highlight(group) {
    const selected = group.querySelector('[aria-pressed=true]');
    if (!selected?.offsetWidth) return;
    group.style.setProperty('--start', selected.offsetLeft + 'px');
    group.style.setProperty('--size', selected.offsetWidth + 'px');
  }

  function modelShortcuts(rows, current, previous) {
    const byId = new Map(rows.map(row => [row.model, row]));
    const [left, right] = pins.map(id => byId.get(id));
    // A third active model is still the grid trigger. Never displace a pin
    // or claim that one of the two pinned models is active in its place.
    if (left && right) return left === current || right === current ? [left, right] : [left, right, current];
    if (left && left !== current) return [left, current];
    if (right && right !== current) return [current, right];

    // Switching inside a pair must never evict its other member, even if
    // a different model was used more often in a previous conversation.
    const visible = previous.map(id => byId.get(id));
    if (visible.length === 2 && visible.includes(current) && visible.every(Boolean)) return visible;

    // Break ties by most recent manual switch. With no history, keep a
    // visible model before filling the slot from the native menu.
    const frequent = [...modelUses.keys()].reverse().sort((a, b) => modelUses.get(b) - modelUses.get(a));
    const other = [...frequent.map(id => byId.get(id)), ...visible, ...rows].find(row => row && row !== current);
    if (!other) return [current];
    if (left) return [current, other];
    if (right) return [other, current];
    const pair = rows.filter(row => row === current || row === other);
    if (pair[0].model === previous[1] || pair[1].model === previous[0]) pair.reverse();
    return pair;
  }

  const signatureOf = ({ current, effort, rows, speeds }) => JSON.stringify([layout, current.model, effort, rows, speeds]);
  function render(state) {
    const { rows, current, effort, speeds } = state;
    const next = signatureOf(state);
    if (signature === next) return;
    const automatic = signature && bar.dataset.layout === layout && !bar.hidden &&
      window.__ringsideAutoEffort?.isAutomatic?.(state.context.draftKey, current.model, effort,
        state.context.picker.selectedServiceTier);
    const modelChanged = more.dataset.model !== current.model;
    const effortChanged = more.dataset.effort !== effort;
    bar.toggleAttribute('data-automatic', !!automatic);
    const previous = signature && !bar.hidden ? [...models.children].map(button => button.dataset.model) : [];
    signature = next;
    space = null;
    close();
    if (bar.dataset.layout !== layout) {
      bar.dataset.layout = layout;
      if (layout === 'model') bar.replaceChildren(models, efforts, speedBar);
      else bar.replaceChildren(efforts, speedBar, models);
    }
    // Let the active model open the grid. Only the original Codex menu
    // needs a separate visible trigger.
    settings.setQuickPickerOptions?.(rows);
    const shortcuts = modelShortcuts(rows, current, previous);
    more.replaceChildren();
    more.dataset.model = current.model;
    more.dataset.effort = effort;
    modelLabel(more, current);
    more.append(element('span', 'summary', '· ' + labels[effort]));
    more.setAttribute('aria-label', current.label + ' · ' + labels[effort] + '，展开全部模型与思考强度');
    models.replaceChildren(...shortcuts.map(row => row === current ? more : choice(row, effort, false, true)));
    const levels = RINGSIDE_LEVELS.filter(level => rows.some(row => row.levels.includes(level)));
    renderEffort(current, effort, levels);
    const heading = element('div', 'heading');
    heading.append(element('span', '', '模型'));
    for (const level of levels) {
      const column = element('span', '', labels[level]);
      column.dataset.effort = level;
      column.toggleAttribute('data-active', level === effort);
      heading.append(column);
    }
    menu.style.setProperty('--count', levels.length);
    menu.replaceChildren(heading);
    for (const row of rows) {
      const group = element('div', 'row');
      group.append(choice(row, effort, row === current, true),
        ...levels.map(level => choice(row, level, row === current && effort === level)));
      menu.append(group);
    }
    renderSpeeds(speeds, effort);
    if (automatic && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // Fade only text that actually changes in place. Never fade the bar.
      const reveal = node => node.animate({ opacity: [.45, 1] }, { duration: 160, easing: 'ease-out' });
      if (effortChanged && layout === 'scale') reveal(scaleLabel);
      if (effortChanged && layout === 'minimal') reveal(effortToggle);
      if (modelChanged && (layout === 'minimal' || bar.classList.contains('compact') ||
          !previous.includes(current.model))) reveal(more);
    }
  }

  function highlightColumn(item) {
    const level = item?.closest('.level')?.dataset.effort ??
      menu.querySelector('.level[aria-pressed=true]')?.dataset.effort;
    for (const column of menu.querySelectorAll('.heading [data-effort]')) {
      column.toggleAttribute('data-active', column.dataset.effort === level);
    }
  }

  function positionMenu() {
    const compact = menu.hasAttribute('data-levels-only');
    const rect = (compact ? effortToggle : bar).getBoundingClientRect();
    const z = menu.currentCSSZoom || 1;
    const above = rect.top - 14;
    const below = innerHeight - rect.bottom - 14;
    menu.style.maxWidth = (innerWidth - 16) / z + 'px';
    menu.style.maxHeight = Math.max(above, below) / z + 'px';
    const { width, height } = menu.getBoundingClientRect();
    const x = compact ? rect.left + (rect.width - width) / 2 :
      layout === 'model' ? rect.left : rect.right - width;
    menu.style.left = Math.max(8, Math.min(innerWidth - 8 - width, x)) / z + 'px';
    menu.style.top = (above >= height || above >= below ? rect.top - 6 - height : rect.bottom + 6) / z + 'px';
  }

  function condense(active) {
    host.toggleAttribute('data-condensed', active);
    const title = '更多模型设置';
    if (active && !anchor.hasAttribute('title')) {
      anchor.title = title;
      addedTitle = true;
    } else if (!active && addedTitle) {
      if (anchor.title === title) anchor.removeAttribute('title');
      addedTitle = false;
    }
  }

  function fitBar(available, showMeter) {
    bar.className = 'bar';
    bar.toggleAttribute('data-meter', showMeter);
    // Tighten spacing and drop decorative icons before giving up the rate.
    // Only the pass without the meter may hide a shortcut.
    const sizes = showMeter ? ['snug', 'dense'] : ['snug', 'dense', 'pair', 'compact', 'small', 'tiny'];
    for (const size of sizes) {
      if (bar.offsetWidth <= available) return true;
      if (size === 'pair' && models.childElementCount < 3) continue;
      bar.classList.add(size);
    }
    return bar.offsetWidth <= available;
  }

  // Measure from the fixed right edge of the trigger, which doesn't move
  // as the native label changes length. Leave room for the context meter.
  function positionBar(root) {
    const rect = anchor.getBoundingClientRect();
    const z = host.currentCSSZoom || 1;
    const center = rect.top + rect.height / 2;
    let left = root.getBoundingClientRect().left;
    let right = rect.left;
    for (const node of root.querySelectorAll('button,[role=button],[role=combobox],[role=img],[data-codex-composer]')) {
      if (anchor.contains(node)) continue;
      const box = node.getBoundingClientRect();
      // In a very narrow footer the full native label can overlap a left
      // control. Do not oscillate between layouts by measuring against it.
      if (box.top >= center || box.bottom <= center || box.left >= rect.right || !box.width) continue;
      // The native context meter shares the model button's control slot.
      if (node.getAttribute('role') === 'img' && anchor.parentElement.contains(node)) {
        right = Math.min(right, box.left);
      } else left = Math.max(left, box.right);
    }
    const meterWidth = rect.left - right;
    const width = compactNative ? triggerSize : rect.width / z;
    const available = Math.floor((rect.right - meterWidth - left) / z - width) - 14;
    const withMeter = !!settings.getThroughput?.();
    if (withMeter !== (meterSlot.parentNode === bar)) {
      if (withMeter) bar.prepend(meterSlot);
      else meterSlot.remove();
      space = null;
    }
    if (space !== available) {
      if (space != null) bar.removeAttribute('data-automatic');
      space = available;
      bar.hidden = false;
      if (!withMeter || !fitBar(space, true)) bar.hidden = !fitBar(space, false);
      condense(compactNative && !bar.hidden);
      if (!bar.hidden) {
        highlight(models);
        highlight(speedBar);
        if (layout === 'model' || layout === 'effort') highlight(steps);
      }
    }
    if (bar.hidden) {
      window.__ringsideMeter?.clear();
      return close();
    }
    if (open() && menu.hasAttribute('data-levels-only') && !effortToggle.offsetWidth) close();
    const origin = host.getBoundingClientRect();
    bar.style.left = (anchor.getBoundingClientRect().left - meterWidth - origin.left) / z - 7 + 'px';
    bar.style.top = (center - origin.top) / z + 'px';
    window.__ringsideMeter?.sync(shadow);
    if (open()) positionMenu();
  }

  const resize = new ResizeObserver(schedule);
  const changes = new MutationObserver(schedule);
  // A first send can replace the entire home composer with a thread composer.
  // Re-anchor before the next paint instead of waiting for a focus event or poll.
  const mounts = new MutationObserver(records => {
    if (!anchor?.isConnected || host.nextElementSibling !== anchor || records.some(r => r.type === 'attributes')) place();
  });
  const pageFlags = ['data-app-shell-active-page', 'aria-hidden', 'inert', 'hidden'];
  function unbind() {
    window.__ringsideMeter?.clear();
    close();
    changes.disconnect();
    mounts.disconnect();
    resize.disconnect();
    condense(false);
    host.remove();
    anchor = space = null;
  }

  function bind(button, root) {
    if (anchor === button && host.nextElementSibling === button) return;
    unbind();
    anchor = button;
    anchor.before(host);
    resize.observe(root);
    resize.observe(anchor);
    resize.observe(anchor.parentElement);
    changes.observe(anchor, { attributes: true, childList: true, subtree: true, characterData: true });
    // Watch only the direct children along the path to the button, not edits
    // inside the transcript or composer.
    for (let node = anchor.parentElement; node; node = node.parentElement) {
      mounts.observe(node, { childList: true, attributeFilter: pageFlags });
    }
  }

  let retry, deadline;
  function resume() {
    clearTimeout(retry);
    retry = deadline = null;
    if (host.inert) host.inert = false;
  }
  function detach() {
    resume();
    unbind();
    if (scope != null) settings.setQuickPickerOptions?.([]);
    threadId = scope = signature = null;
  }

  // A send temporarily disables the picker and reloads its model and tiers.
  // Keep only the last rendered controls, inert, for a bounded handoff. Never
  // cache a selection handler or extend the deadline on repeated mutations.
  function hold(button) {
    if (!signature || (bar.hidden && !deadline)) return false;
    const now = performance.now();
    deadline ??= now + 1500;
    if (now >= deadline) return false;
    if (!host.inert) {
      close();
      host.inert = true;
    }
    if (button) {
      const root = button.closest(RINGSIDE_COMPOSER);
      if (!root) return false;
      // Keep the inert label only while the same composer still owns it.
      const owner = ringsideComposerPicker(button, root, { identityOnly: true });
      if (!owner || owner.conversationId !== threadId) window.__ringsideMeter?.clear();
      bind(button, root);
      positionBar(root);
    } else if (anchor) {
      unbind();
      // Only during a gap between composers, catch the new button even
      // when its ancestors and the button are inserted in separate commits.
      mounts.observe(document, { childList: true, subtree: true, attributeFilter: pageFlags });
    }
    retry ??= setTimeout(() => { retry = null; place(); }, Math.min(64, deadline - now));
    return true;
  }

  function place() {
    if (!enabled || window[KEY] !== api) return;
    try {
      const button = [...document.querySelectorAll(RINGSIDE_MODEL_BUTTON)].find(node =>
        node.checkVisibility({ visibilityProperty: true }) && !node.closest('[inert],[hidden],[aria-hidden=true],[data-app-shell-active-page=false]'));
      const state = ringsideQuickOptions(button);
      if ((!state || (state.speeds === null && speedBar.childElementCount)) && hold(button)) return;
      if (!state) return detach();
      resume();
      if (threadId !== state.context.conversationId) window.__ringsideMeter?.clear();
      threadId = state.context.conversationId;
      meterGroup = ringsideRateGroup(state.current.model, state.speeds?.selected ?? state.context.picker.selectedServiceTier);
      bind(button, state.root);
      if (scope !== state.scope) {
        signature = null;
        scope = state.scope;
      }
      if (state.context.picker.open || button.getAttribute('aria-expanded') === 'true') close();
      render(state);
      positionBar(state.root);
    } catch {
      // Leave the native controls alone on incompatible desktop versions.
      detach();
    }
  }
  function schedule() {
    if (!enabled || frame) return;
    frame = requestAnimationFrame(() => { frame = null; place(); });
  }

  function show(keyboard = false, levelsOnly = false) {
    clearTimeout(hover);
    clearTimeout(leave);
    place();
    if (!anchor || host.inert || applying.has(scope) || bar.hidden || anchor.getAttribute('aria-expanded') === 'true') return;
    if (levelsOnly && (layout !== 'minimal' || !effortToggle.offsetWidth)) return;
    if (open() && menu.hasAttribute('data-levels-only') !== levelsOnly) close();
    if (!open()) {
      menu.toggleAttribute('data-levels-only', levelsOnly);
      menu.setAttribute('aria-label', levelsOnly ? '选择思考强度' : '选择模型与思考强度');
      menu.showPopover();
      highlightColumn();
      (levelsOnly ? effortToggle : more).setAttribute('aria-expanded', 'true');
      positionMenu();
    }
    if (keyboard) menu.querySelector('.level[aria-pressed=true]')?.focus();
  }

  async function select(item) {
    close();
    if (!anchor || host.inert || applying.has(scope) || item.disabled || !shadow.contains(item)) return;
    const { model, effort, speed } = item.dataset;
    const state = ringsideQuickOptions(anchor);
    if (!state || state.scope !== scope || anchor.getAttribute('aria-expanded') === 'true') return;
    const { picker, selection, draftKey } = state.context;
    if (picker.open || !state.rows.find(row => row.model === model)?.levels.includes(effort)) return;
    // A single-axis shortcut must never restore an old model or effort
    // between a native change and the next frame. Grid cells specify both.
    if (item.classList.contains('model') && effort !== state.effort) return;
    if ((efforts.contains(item) || (menu.contains(item) && menu.hasAttribute('data-levels-only'))) &&
        model !== state.current.model) return;
    const options = { persistAsDefault: false };
    if (speed) {
      // A tier or permission can change without a DOM update. Don't treat
      // a stale click intended to turn Fast off as a request to turn it on.
      if (!state.speeds || signatureOf(state) !== signature) return;
      const { choices, selected } = state.speeds;
      const target = speedBar.contains(item) && speed === selected ? 'standard' : speed;
      const option = choices.find(choice => choice.id === target && choice.model === model);
      if (!option || (speedBar.contains(item) && model !== picker.model)) return;
      if (target !== selected) options.serviceTier = option.value;
    }
    const same = picker.model === model && picker.reasoningEffort === effort && options.serviceTier === undefined;
    if (!same && picker.onBeforeSelectModel(model) === false) return;
    const finish = window.__ringsideAutoEffort?.beginManual(draftKey);
    if (same) return;
    applying.add(state.scope);
    let applied = false;
    try {
      // A single native change preserves confirmations. Omitting serviceTier
      // keeps the native speed, while an explicit null restores Standard.
      applied = await selection.selectComposerModelAndReasoningEffort(model, effort, () => {}, options) !== false;
      if (applied && model !== state.current.model) {
        // Window-local only. Reinsert to remember recency without timestamps.
        const count = modelUses.get(model) ?? 0;
        modelUses.delete(model);
        modelUses.set(model, count + 1);
      }
    } finally {
      finish?.(applied);
      applying.delete(state.scope);
    }
  }

  // Pointer capture keeps the whole drag local to the scale. A release
  // outside a selectable stop cancels it. Only the final stop is applied.
  function scaleTarget(event) {
    const item = shadow.elementFromPoint(event.clientX, event.clientY);
    return item?.matches('.steps .level:enabled') ? item : null;
  }
  steps.addEventListener('pointerdown', event => {
    if (layout !== 'scale' || !event.isPrimary || event.button !== 0) return;
    const item = scaleTarget(event);
    if (!item) return;
    close();
    steps.setPointerCapture(event.pointerId);
    drag = event.pointerId;
    previewScale(item);
  });
  steps.addEventListener('pointermove', event => {
    if (layout === 'scale' && event.isPrimary) previewScale(scaleTarget(event));
  });
  steps.addEventListener('pointerleave', () => { if (drag == null) previewScale(); });
  steps.addEventListener('lostpointercapture', () => {
    drag = null;
    previewScale();
  });
  steps.addEventListener('pointerup', event => {
    if (drag !== event.pointerId) return;
    const item = scaleTarget(event);
    drag = null;
    if (item) select(item).catch(() => {}).finally(schedule);
  });
  steps.addEventListener('focusin', event => previewScale(event.target));
  steps.addEventListener('focusout', () => previewScale());
  for (const node of [models, effortToggle]) {
    node.addEventListener('pointerenter', event => {
      clearTimeout(hover);
      clearTimeout(leave);
      if (event.pointerType === 'mouse') hover = setTimeout(() => show(false, node === effortToggle), 140);
    });
  }
  speedBar.addEventListener('pointerover', event => {
    if (event.pointerType !== 'mouse' || !event.target.closest('button:disabled')) return;
    clearTimeout(leave);
    clearTimeout(hover);
    hover = setTimeout(show, 140);
  });
  menu.addEventListener('pointerenter', () => clearTimeout(leave));
  menu.addEventListener('pointerover', event => highlightColumn(event.target));
  menu.addEventListener('focusin', event => highlightColumn(event.target));
  menu.addEventListener('pointerleave', () => highlightColumn(shadow.activeElement));
  for (const node of [models, effortToggle, speedBar, menu]) {
    node.addEventListener('pointerleave', () => {
      clearTimeout(hover);
      leave = setTimeout(() => { if (!menu.matches(':focus-within')) close(); }, 210);
    });
  }
  shadow.addEventListener('pointerdown', event => {
    // Preserve the draft's caret when clicking a shortcut.
    event.stopPropagation();
    if (event.button === 0 && event.target.closest('button')) event.preventDefault();
  });
  shadow.addEventListener('click', event => {
    event.stopPropagation();
    const item = event.target.closest('button');
    if (!item) return;
    if (item === more || item === effortToggle) return show(event.detail === 0, item === effortToggle);
    if (event.detail === 0 && menu.contains(item)) {
      (menu.hasAttribute('data-levels-only') ? effortToggle : more).focus({ preventScroll: true });
    }
    select(item).catch(() => {}).finally(schedule);
  });
  shadow.addEventListener('keydown', event => {
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    const item = event.target;
    if (item === effortToggle) return show(true, true);
    if (layout === 'scale' && steps.contains(item) && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
      const buttons = [...steps.querySelectorAll('button:enabled')];
      return buttons[buttons.indexOf(item) + (event.key === 'ArrowRight' ? 1 : -1)]?.focus();
    }
    if (speedBar.contains(item)) {
      if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        show();
        return menu.querySelector('[data-speed="' + item.dataset.speed + '"]')?.focus();
      }
      const next = event.key === 'ArrowRight' ? item.nextElementSibling : item.previousElementSibling;
      return next?.focus();
    }
    if (!menu.contains(item)) return show(true);
    const row = item.parentElement;
    const vertical = ['ArrowUp', 'ArrowDown'].includes(event.key);
    const next = ['ArrowDown', 'ArrowRight'].includes(event.key) ? 'nextElementSibling' : 'previousElementSibling';
    const index = [...row.children].indexOf(item);
    for (let node = (vertical ? row : item)[next]; node; node = node[next]) {
      if (vertical && node.classList.contains('speeds')) return node.querySelector('[aria-pressed=true]')?.focus();
      const target = vertical ? node.children[index] : node;
      if (target?.matches('button:enabled') && target.offsetWidth) return target.focus();
    }
  });

  function configure(value, compact = compactNative, nextLayout = layout, nextPins = pins) {
    if (!['effort', 'scale', 'minimal', 'model'].includes(nextLayout)) nextLayout = 'effort';
    const pinsChanged = pins[0] !== nextPins[0] || pins[1] !== nextPins[1];
    const changed = compactNative !== compact || layout !== nextLayout || pinsChanged;
    // Returning a slot to Automatic should release the old pair immediately.
    if (pinsChanged) signature = null;
    compactNative = compact;
    layout = nextLayout;
    pins = nextPins;
    if (changed) {
      // Restore the native width before measuring the remaining space.
      if (!compactNative) condense(false);
      space = null;
    }
    if (value === enabled) {
      if (changed && enabled) place();
      return;
    }
    enabled = value;
    clearInterval(timer);
    if (!enabled) {
      events?.abort();
      nativeStyle.remove();
      cancelAnimationFrame(frame);
      frame = null;
      return detach();
    }
    (document.head || document.documentElement).append(nativeStyle);
    events = new AbortController();
    const { signal } = events;
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || (!open() && drag == null)) return;
      event.preventDefault();
      event.stopPropagation();
      if (menu.matches(':focus-within')) {
        (menu.hasAttribute('data-levels-only') ? effortToggle : more).focus({ preventScroll: true });
      }
      close();
    }, { capture: true, signal });
    document.addEventListener('pointerdown', event => {
      if (event.target !== host) close();
    }, { capture: true, signal });
    document.addEventListener('focusin', event => {
      if (event.target !== host) close();
      if (event.target.closest?.('[data-codex-composer]')) schedule();
    }, { capture: true, signal });
    window.addEventListener('blur', close, { signal });
    window.addEventListener('resize', schedule, { signal });
    // React can switch tabs or update permissions without changing the
    // trigger's attributes. Avoid watching mutations across the transcript.
    timer = setInterval(() => { if (!document.hidden) place(); }, 850);
    place();
  }
  const toolbarVisible = () => enabled && !host.inert && !bar.hidden && host.isConnected;
  const api = {
    version: VERSION, place, configure,
    meterGroup: () => meterGroup,
    meterLayout: () => ({
      shadow, bar, menu, meterSlot, zoom: host.currentCSSZoom || 1,
      visible: !host.inert && !bar.hidden && host.nextElementSibling === anchor &&
        !host.closest('[inert],[hidden],[aria-hidden=true],[data-app-shell-active-page=false]')
    }),
    meterDraft: () => toolbarVisible() &&
      anchor?.closest(RINGSIDE_COMPOSER)?.dataset.composerPlacement === 'home',
    activeThread: () => toolbarVisible() ? threadId : null,
    destroy() {
      window.__ringsideMeter?.destroy();
      configure(false);
      delete window[KEY];
    }
  };
  window[KEY] = api;
  configure(settings.getQuickPicker(), settings.getCompactModelButton?.(), settings.getQuickPickerLayout?.(),
    settings.getQuickPickerModels?.());
}
