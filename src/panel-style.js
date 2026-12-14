// Scoped to the settings dialog. The scrollable page keeps navigation in view.
function ringsidePanelStyle() {
  const dark = `
    color-scheme: dark;
    --paper: #212324; --ink: #f2f4f4; --muted: #b0b5b7; --soft: #2c2f30;
    --edge: #3b3e3f; --raised: #434647; --track: #55595a;
    --tint: #203b34; --accent: #65dfb9; --on: #18a77b; --shadow: #0006;
  `;
  return `
    #codex-ringside-panel {
      color-scheme: light;
      --paper: #fff; --ink: #1b2224; --muted: #656e71; --soft: #f4f5f5;
      --edge: #e5e8e8; --raised: #fff; --track: #cdd3d3;
      --tint: #ebf8f3; --accent: #087c60; --on: #008967; --shadow: #152b2921;
      --gutter: 20px;
      position: fixed; z-index: 2147483000; width: min(426px, 100vw - 16px);
      display: flex; flex-direction: column; max-height: calc(100vh - 16px); overflow: hidden;
      padding: 0; background: var(--paper); color: var(--ink);
      border: 1px solid color-mix(in srgb, var(--ink) 12%, transparent); border-radius: 19px;
      box-shadow: 0 14px 44px var(--shadow), 0 2px 9px color-mix(in srgb, var(--shadow) 60%, transparent);
      -webkit-app-region: no-drag; user-select: none;
      font: 13px/1.5 -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif;
      &, & * { box-sizing: border-box; }
      & button, & input, & select { color: inherit; font: inherit; cursor: pointer; margin: 0; }
      & button { background: none; padding: 0; border: 0; }
      & svg { flex: none; height: 18px; width: 18px; stroke: currentColor; fill: none;
        stroke-linejoin: round; stroke-linecap: round; stroke-width: 1.8; }
      & :is(button, input, select, summary):focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
      & .ringside-toolbar {
        display: flex; align-items: center; flex: none; gap: 14px;
        padding: 13px calc(var(--gutter) - 5px) 13px var(--gutter);
        border-bottom: 1px solid var(--edge);
      }
      & .ringside-brand { display: flex; gap: 7px; align-items: center; margin-right: auto;
        font-size: 16px; font-weight: 650; letter-spacing: -.4px; }
      & .ringside-brand svg { width: 23px; height: 23px; color: var(--accent); stroke-width: 2.2; }
      & .ringside-close { display: grid; place-items: center; width: 26px; height: 26px; border-radius: 50%; color: var(--muted); }
      & .ringside-close:hover { background: var(--soft); color: var(--ink); }
      & .ringside-segments { display: flex; gap: 2px; padding: 3px; border-radius: 10px; background: var(--soft); }
      & .ringside-segment { flex: 1; padding: 5px 3px; border-radius: 7px; color: var(--muted); font-size: 12px; font-weight: 500; }
      & .ringside-toolbar .ringside-segment { padding: 4px 13px; flex: auto; white-space: nowrap; }
      & .ringside-segment:hover { color: var(--ink); }
      & .ringside-segment:is([aria-checked="true"], [aria-selected="true"]) {
        color: var(--ink); background: var(--raised); font-weight: 600; box-shadow: 0 1px 4px var(--shadow), 0 0 1px var(--track);
      }
      & .ringside-page { min-height: 0; overflow: hidden auto; overscroll-behavior: contain;
        scrollbar-width: thin; scrollbar-color: var(--track) transparent; padding: 0 var(--gutter); }
      & :is(.ringside-group, .ringside-section) { display: flex; flex-direction: column; gap: 10px; }
      & .ringside-page > :is(.ringside-section, .ringside-group) { padding: 17px 0; }
      & .ringside-page > :is(.ringside-section, .ringside-group):not([hidden]) ~ :is(.ringside-section, .ringside-group) {
        border-top: 1px solid var(--edge);
      }
      & .ringside-panel-title, & .ringside-switch {
        display: flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 600;
      }
      & .ringside-switch { text-align: left; width: 100%; min-height: 24px; border-radius: 5px; }
      & .ringside-switch[aria-checked="true"] svg, & .ringside-panel-title svg { color: var(--accent); }
      & .ringside-knob {
        display: flex; margin-left: auto; flex: none; width: 35px; height: 21px; padding: 2.5px;
        background: var(--track); border-radius: 20px;
      }
      & .ringside-knob::before { content: ""; border-radius: 50%; background: white; width: 16px; height: 16px;
        box-shadow: 0 1px 3px #0003; }
      & .ringside-switch[aria-checked="true"] .ringside-knob { background: var(--on); }
      & .ringside-switch[aria-checked="true"] .ringside-knob::before { transform: translateX(14px); }
      & .ringside-switch:hover .ringside-knob { box-shadow: 0 0 0 4px var(--soft); }
      & .ringside-switch:focus-visible { outline: none; }
      & .ringside-switch:focus-visible .ringside-knob { outline: 2px solid var(--accent); outline-offset: 2px; }
      & :is(.ringside-hint, .ringside-effort-hint) { color: var(--muted); font-size: 12px; overflow-wrap: anywhere; text-wrap: pretty; }
      & .ringside-switch + .ringside-effort-hint, & .ringside-switch + div > .ringside-effort-hint:first-child { margin-top: -6px; }
      & .ringside-choice + .ringside-effort-hint { margin-top: -6px; }
      & .ringside-sr { position: absolute; overflow: hidden; width: 1px; height: 1px; clip-path: inset(50%); }
      & .ringside-status { padding: 6px 10px; background: var(--soft); border-radius: 8px; color: var(--ink); }
      & > .ringside-status { flex: none; max-height: 24vh; overflow: auto; margin: 10px var(--gutter) 0; }
      & .ringside-pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
      & .ringside-choice { display: flex; align-items: center; gap: 8px; min-width: 0; font-size: 13px; }
      & .ringside-caption { flex: none; }
      & .ringside-picker { display: flex; align-items: center; position: relative; min-width: 0; margin-left: auto; }
      & .ringside-picker select {
        min-width: 0; width: 100%; text-overflow: ellipsis; appearance: none; outline-offset: 0;
        text-align: right; padding: 5px 25px 5px 8px; border-radius: 7px;
        font-size: 13px; font-weight: 500; border: 0; background: transparent;
      }
      & .ringside-picker svg { position: absolute; right: 5px; pointer-events: none; width: 14px; height: 14px; color: var(--muted); stroke-width: 2.1; }
      & .ringside-picker select:enabled:hover { background: var(--soft); }
      & .ringside-section > .ringside-choice { font-weight: 500; }
      & .ringside-section > .ringside-choice select { background: var(--soft); padding-inline: 12px 29px; }
      & .ringside-pair .ringside-choice { flex-direction: column; align-items: stretch; gap: 4px; }
      & .ringside-pair .ringside-picker { margin: 0; }
      & .ringside-pair .ringside-caption { color: var(--muted); font-size: 12px; }
      & .ringside-pair .ringside-picker select { background: var(--soft); text-align: left; padding: 7px 26px 7px 10px; border-radius: 9px; }
      & .ringside-pair .ringside-picker svg, & .ringside-section > .ringside-choice svg { right: 9px; }
      & .ringside-section > .ringside-choice select:hover, & .ringside-pair .ringside-picker select:enabled:hover {
        box-shadow: inset 0 0 0 1px var(--track);
      }
      & .ringside-bounds {
        border: 1px solid color-mix(in srgb, var(--accent) 14%, transparent);
        border-radius: 13px; background: var(--tint); padding: 9px 9px 7px;
      }
      & .ringside-bounds .ringside-pair { gap: 16px; }
      & .ringside-bounds .ringside-choice { flex-direction: row; align-items: center; justify-content: space-between; padding-left: 7px; }
      & .ringside-bounds .ringside-caption { color: var(--ink); }
      & .ringside-bounds .ringside-picker select { color: var(--accent); text-align: center; font-weight: 600;
        padding: 4px 22px 4px 8px; background: var(--paper); border-radius: 7px; }
      & .ringside-bounds .ringside-picker svg { right: 6px; color: var(--accent); }
      /* Keep the native select, including keyboard navigation and viewport-aware placement. */
      @supports (appearance: base-select) and selector(::picker(select)) {
        & .ringside-picker select, & .ringside-picker select::picker(select) { appearance: base-select; }
        & .ringside-picker select {
          min-height: 0; align-items: center; justify-content: flex-end; gap: 7px;
          white-space: nowrap; overflow: hidden;
        }
        & .ringside-pair .ringside-picker select { justify-content: flex-start; }
        & .ringside-picker select > button { display: contents; }
        & .ringside-picker selectedcontent { min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        & .ringside-picker select::picker-icon { display: none; }
        & .ringside-choice .ringside-picker select:enabled:open {
          outline: none;
          box-shadow: 0 0 0 1px var(--on), 0 0 0 3px color-mix(in srgb, var(--accent) 10%, transparent);
        }
        & .ringside-picker select:open + svg { color: var(--accent); transform: rotate(180deg); }
        & .ringside-picker select::picker(select) {
          position-area: block-end span-inline-start;
          position-try-fallbacks: block-start span-inline-start, block-end span-inline-end, block-start span-inline-end;
          box-sizing: border-box; inline-size: min(224px, 100vw - 24px); min-inline-size: 0;
          margin-block: 6px; padding: 5px; border-radius: 14px;
          border: 1px solid color-mix(in srgb, var(--ink) 12%, transparent);
          background: color-mix(in srgb, var(--paper) 97%, white); color: var(--ink);
          box-shadow: 0 9px 30px var(--shadow), 0 2px 6px var(--shadow);
          font: inherit; font-weight: 450; text-align: left;
          overflow: hidden auto; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: var(--track) transparent;
        }
        & .ringside-bounds select::picker(select) { inline-size: 130px; }
        & .ringside-pair .ringside-choice:first-child select::picker(select) {
          position-area: block-end span-inline-end;
          position-try-fallbacks: block-start span-inline-end, block-end span-inline-start, block-start span-inline-start;
        }
        & .ringside-picker option {
          display: flex; align-items: center; gap: 8px; padding: 6px 11px;
          min-height: 33px; border-radius: 9px; font: inherit; font-size: 13px; font-weight: 450;
          white-space: normal; overflow-wrap: anywhere; background: transparent; color: var(--ink);
          text-align: left; cursor: pointer; outline: none;
        }
        & .ringside-picker option::checkmark {
          order: 1; content: ""; flex: none; width: 5px; height: 10px; margin: 0 4px 0 auto;
          border: solid currentColor; border-width: 0 2px 2px 0; transform: translateY(-1px) rotate(45deg);
        }
        & .ringside-picker option:hover { background: var(--soft); }
        & .ringside-picker option:checked { background: var(--tint); color: var(--accent); font-weight: 600; }
        & .ringside-picker option:focus-visible { outline: 1.5px solid var(--accent); outline-offset: -2px; }
        & .ringside-picker optgroup { border-top: 1px solid var(--edge); margin-top: 5px; font: inherit; padding: 0; }
        & .ringside-picker legend { padding: 8px 11px 4px; color: var(--muted); font-size: 11.5px; font-weight: 400; }
        /* The disclosure moves into the open picker, where it cannot be covered by the options. */
        & .ringside-choice:has(select:open optgroup) + .ringside-effort-hint { opacity: 0; }
        & .ringside-picker option[data-recommended]::after,
        & .ringside-picker select:has(option[data-recommended]:checked)::after {
          content: "推荐"; flex: none; font-size: 11px; font-weight: 550; line-height: 17px;
          padding: 0 6px; color: var(--accent); background: color-mix(in srgb, var(--accent) 10%, transparent);
          border-radius: 6px;
        }
      }
      & .ringside-scale { display: flex; margin-top: 6px; }
      & .ringside-step { position: relative; flex: 1; border-radius: 6px; padding: 19px 0 1px;
        font-size: 12px; font-weight: 500; color: var(--muted); }
      & .ringside-step::before, & .ringside-step:not(:last-child)::after {
        content: ""; position: absolute; left: 50%; top: 10px; background: var(--track);
      }
      & .ringside-step::before { width: 7px; height: 7px; border-radius: 50%; z-index: 1; transform: translate(-50%, -50%); }
      & .ringside-step::after { width: 100%; height: 2px; margin-top: -1px; }
      & .ringside-step[data-in-range] { color: var(--accent); }
      & .ringside-step[data-in-range]::before, & .ringside-step[data-connected]::after { background: var(--on); }
      & .ringside-step[data-endpoint] { font-weight: 650; touch-action: none; cursor: ew-resize; }
      & .ringside-step[data-endpoint]::before {
        box-sizing: border-box; width: 13px; height: 13px; background: var(--paper);
        border: 3px solid var(--on); box-shadow: 0 1px 3px var(--shadow);
      }
      & .ringside-step:enabled:hover::before { box-shadow: 0 0 0 4px color-mix(in srgb, var(--accent) 17%, transparent); }
      & .ringside-bounds:has(:disabled) { filter: grayscale(1); opacity: .72; }
      & .ringside-bounds :disabled { cursor: default; }
      & .ringside-routes .ringside-choice { min-height: 34px; }
      & .ringside-routes .ringside-choice + .ringside-choice { border-top: 1px solid var(--edge); }
      & .ringside-bars { display: flex; gap: 2px; align-items: flex-end; height: 12px; }
      & .ringside-bars i { width: 3px; height: 5px; border-radius: 1px; background: var(--accent); }
      & .ringside-bars i:nth-child(2) { height: 8px; }
      & .ringside-bars i:nth-child(3) { height: 11px; }
      & .ringside-choice:first-child .ringside-bars i:not(:first-child),
      & .ringside-choice:nth-child(2) .ringside-bars i:last-child { background: var(--track); }
      & .ringside-check { display: flex; gap: 8px; align-items: center; padding: 9px 12px; border-radius: 11px;
        font-weight: 600; line-height: 1.4; border: 1px solid var(--edge); cursor: pointer; }
      & .ringside-check svg { color: var(--muted); stroke-width: 2.4; }
      & .ringside-check small { display: block; color: var(--muted); font-size: 11px; font-weight: 400; }
      & .ringside-check input { appearance: none; width: 16px; height: 16px; margin-left: auto; border-radius: 5px;
        background: var(--paper); border: 1px solid var(--track); }
      & .ringside-check input:checked { background: var(--on); border-color: transparent; }
      & .ringside-check input:checked::after { content: ""; display: block; width: 4px; height: 8px;
        border: solid white; border-width: 0 1.8px 1.8px 0; transform: translate(5px, 1px) rotate(45deg); }
      & .ringside-check:has(:checked) { border-color: color-mix(in srgb, var(--accent) 32%, transparent); background: var(--tint); }
      & .ringside-check:has(:checked) svg { color: var(--accent); }
      & .ringside-check:hover { border-color: var(--accent); }
      & .ringside-field { display: flex; align-items: center; gap: 8px; }
      & .ringside-field-label { flex: 0 0 42px; color: var(--muted); }
      & .ringside-field input { flex: 1; min-width: 0; accent-color: var(--on); }
      & .ringside-field-value { flex: 0 0 42px; text-align: right; font-variant-numeric: tabular-nums; }
      & .ringside-actions { display: flex; flex-wrap: wrap; gap: 6px; }
      & .ringside-action { flex: 1; padding: 5px 6px; border: 1px solid var(--edge); border-radius: 9px; white-space: nowrap; }
      & .ringside-action:hover { border-color: var(--accent); }
      & .ringside-action-primary { color: white; background: var(--on); font-weight: 600; }
      & .ringside-tone-title { cursor: pointer; color: var(--muted); }
      & .ringside-tone .ringside-field { margin-top: 6px; }
      @media (prefers-reduced-motion: no-preference) {
        & .ringside-knob::before { transition: transform 150ms ease; }
        & :is(.ringside-check, .ringside-knob, .ringside-segment, .ringside-picker select) { transition: background-color 150ms, box-shadow 150ms; }
      }
      @media (max-width: 425px) {
        --gutter: 14px;
        & .ringside-toolbar { gap: 8px; }
        & .ringside-toolbar .ringside-segment { padding-inline: 9px; }
        & .ringside-bounds .ringside-pair { gap: 8px; }
        & .ringside-bounds .ringside-choice { padding-left: 1px; }
        & .ringside-check { gap: 5px; padding-inline: 8px; }
      }
      @media (max-width: 350px) {
        & .ringside-brand { font-size: 0; gap: 0; }
        & .ringside-check svg { display: none; }
        & .ringside-bounds .ringside-choice { flex-direction: column; }
      }
    }
    html.dark #codex-ringside-panel, html[data-theme="dark"] #codex-ringside-panel { ${dark} }
    @media (prefers-color-scheme: dark) {
      html:not(.light):not([data-theme="light"]) #codex-ringside-panel { ${dark} }
    }
    #codex-ringside-panel[data-task-settings] {
      left: auto !important; top: auto !important; right: 8px; bottom: 46px;
      max-height: calc(100vh - 54px);
    }
  `;
}
