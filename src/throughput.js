// Shared by the local reader and the injected picker.
function ringsideRateGroup(model, tier) {
  const speed = tier === 'priority' ? 'fast' : tier == null || tier === 'default' ? 'standard' : tier;
  return JSON.stringify([model, speed]);
}
if (typeof window === 'undefined' && typeof module !== 'undefined') module.exports = { ringsideRateGroup };

function installRingsideMeter() {
  if (window.__ringsideMeter?.version === 1) return;
  window.__ringsideMeter?.destroy?.();
  const layout = () => window.__ringsideQuickPicker?.meterLayout?.();
  let timer;
  const recent = new Map();
  // Paint the active thread immediately; don't wait for the next log poll.
  const key = 'ringside-throughput';
  let enabled = window.__codexRingsideBackground?.getThroughput?.() === true;
  // The renderer receives item starts before the JSONL item-completed record.
  // Keep timestamps only. Match both thread and turn against an account-checked
  // log snapshot, including when a notification arrives before the first poll.
  const starts = new Map();
  let displayed;
  function onStart(event) {
    if (!enabled || event.source !== window || event.origin !== location.origin) return;
    const msg = event.data;
    if (msg?.type !== 'mcp-notification' || msg.method !== 'item/started') return;
    const { threadId, turnId, item, startedAtMs } = msg.params ?? {};
    if (!threadId || !turnId || !Number.isSafeInteger(startedAtMs) || startedAtMs > Date.now()) return;
    if (threadId !== target()?.id || !['reasoning', 'agentMessage'].includes(item?.type)) return;
    const saved = starts.get(turnId);
    if (saved?.at != null) return;
    if (starts.size >= 16) starts.delete(starts.keys().next().value);
    const first = { threadId, reasoning: saved?.reasoning || item.type === 'reasoning' };
    if (item.type === 'agentMessage') first.at = startedAtMs;
    starts.set(turnId, first);
    if (first.at != null && displayed?.data?.turnId === turnId && displayed.data.live)
      render(displayed.request, displayed.data, true);
  }
  function latency(id, data) {
    const seconds = ms => (ms / 1000).toFixed(2) + ' 秒';
    if (Number.isFinite(data.ttft)) return ['首 Token 延迟', seconds(data.ttft)];
    if (!data.live) return ['首 Token 延迟', '—'];
    const saved = starts.get(data.turnId);
    const first = saved?.threadId === id ? saved : null;
    const at = data.firstMessage ?? first?.at;
    if (Number.isFinite(at) && at >= data.startedAt && (data.blockedAt == null || at < data.blockedAt)) {
      const delay = seconds(at - data.startedAt);
      return data.reasoningFirst || first?.reasoning ? ['首段回复耗时', delay] : ['首 Token 延迟', '≈ ' + delay];
    }
    return ['首 Token 延迟', '—'];
  }
  window.addEventListener('message', onStart);
  function clear() {
    displayed = null;
    clearTimeout(timer);
    layout()?.shadow?.getElementById(key)?.remove();
  }
  function target() {
    const picker = window.__ringsideQuickPicker;
    const id = enabled && picker?.activeThread?.();
    if (!enabled || (!id && !picker?.meterDraft?.())) return null;
    return { id: id ?? null, group: picker.meterGroup() };
  }
  function sync(shadow) {
    const next = target();
    const chip = shadow.getElementById(key);
    if (shadow.host.inert) return chip?._hide();
    if (next && chip?._thread === next.id && chip._group === next.group) return chip._place();
    if (chip) clear();
    if (!next) return;
    const cached = recent.get(next.id);
    const fresh = cached?.group === next.group && Date.now() - cached.at < 60000;
    render(next, fresh ? cached.data : null, true);
  }
  function render(request, m, preview = false) {
    const active = target();
    if (!active || request.id !== active.id || request.group !== active.group) return;
    const { id, group } = active;
    if (!id || (m?.group && m.group !== group)) m = null;
    if (!preview && id) {
      recent.delete(id);
      if (m?.speed) recent.set(id, { group, data: m, at: Date.now() });
      if (recent.size > 32) recent.delete(recent.keys().next().value);
    }
    m ??= {};
    const { shadow, bar, menu, meterSlot, visible } = layout() ?? {};
    let el = shadow?.getElementById(key);
    if (!visible || !meterSlot.isConnected || !bar.getBoundingClientRect().width) {
      el?.remove();
      return;
    }
    if (el && el._thread !== id) {
      el.remove();
      el = null;
    }
    if (!el) {
      el = document.createElement('span');
      el.id = key;
      el.style.cssText =
        'position:relative;font:500 11px/20px -apple-system,sans-serif;font-variant-numeric:tabular-nums;white-space:nowrap;padding:0 6px;border-radius:6px;color:var(--color-text-secondary,currentColor);background:color-mix(in srgb,currentColor 6%,transparent);';
      el._thread = id;
      el._group = group;
      meterSlot.append(el);
    }
    const btn = bar.querySelector('button');
    const font = getComputedStyle(btn || bar);
    const inset = parseFloat(font.borderTopWidth) || 2;
    const height = bar.offsetHeight - inset * 2;
    Object.assign(el.style, {
      cursor: 'default',
      display: 'flex',
      alignItems: 'center',
      gap: '4px',
      width: '100%',
      fontVariantNumeric: 'tabular-nums',
      boxSizing: 'border-box',
      justifyContent: 'center',
      height: height + 'px',
      font: font.font,
      borderRadius: '7px',
      padding: '0 6px'
    });
    const live = m?.live === true;
    const rate = v => Number.isFinite(Number(v)) && Number(v) > 0 ? String(v) : '—';
    const speed = rate(m.speed);
    const label = speed + ' tok/s';
    let tip = el.querySelector('aside');

    if (!tip) {
      el.removeAttribute('title');
      el.replaceChildren(document.createTextNode(label));
      el.tabIndex = 0;
      tip = document.createElement('aside');
      tip.id = 'ringside-speed-details';
      tip.popover = 'manual';

      tip.setAttribute('role', 'tooltip');
      tip.style.cssText =
        'position:fixed;inset:auto;margin:0;pointer-events:auto;white-space:normal;box-sizing:border-box;width:min(306px,calc(100vw - 16px));max-height:calc(100vh - 16px);overflow:auto;padding:0 7px 7px;border:1px solid var(--edge);border-radius:17px;color:var(--ink);font:12px/1.45 -apple-system,BlinkMacSystemFont,sans-serif;font-variant-numeric:tabular-nums;letter-spacing:normal;text-align:left;';
      const bridge = document.createElement('span');
      bridge.setAttribute('aria-hidden', 'true');
      bridge.style.cssText =
        'display:none;position:absolute;bottom:100%;height:12px;left:-12px;right:-12px;pointer-events:auto;clip-path:polygon(0 0,100% 0,calc(100% - 12px) 100%,12px 100%)';

      const hide = () => {
        clearTimeout(timer);
        if (tip.matches(':popover-open')) tip.hidePopover();
        bridge.style.display = 'none';
      };
      const show = () => {
        clearTimeout(timer);
        bridge.style.display = 'block';
        if (!tip.matches(':popover-open')) tip.showPopover();
        const r = el.getBoundingClientRect();
        const z = layout()?.zoom || 1;
        const center = (r.left + r.width / 2) / z;
        tip.style.left = Math.max(8, Math.min(innerWidth / z - tip.offsetWidth - 8, center - tip.offsetWidth / 2)) + 'px';
        tip.style.top = Math.max(8, r.top / z - tip.offsetHeight - 10) + 'px';
      };
      el.append(bridge, tip);
      el._hide = hide;
      el.onpointerenter = el.onfocus = () => {
        el._dismissed = false;
        show();
      };
      el.onpointerleave = el.onblur = () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          if (!el.matches(':hover')) hide();
        }, 220);
      };
      el.onkeydown = (e) => {
        if (e.key === 'Escape') {
          el._dismissed = true;
          el.blur();
          hide();
        }
      };
    }
    if (el.firstChild.data !== label) el.firstChild.data = label;
    let dot = el.querySelector('i');
    if (!dot) {
      dot = document.createElement('i');
      dot.style.cssText = 'order:-1;border-radius:50%;height:5px;width:5px;background:currentColor';
      el.append(dot);
    }
    dot.style.display = live && speed !== '—' ? 'block' : 'none';
    el.style.fontSize = label.length > 10 ? '10px' : font.fontSize;
    const theme = getComputedStyle(menu);
    const timing = m && latency(id, m);
    displayed = { request, data: m };
    const signature = JSON.stringify([
      timing,
      m,
      live,
      theme.backgroundColor,
      theme.color,
      theme.getPropertyValue('--accent')
    ]);
    if (tip._key !== signature) {
      tip._key = signature;
      for (const k of ['ink', 'muted', 'edge', 'accent', 'caption-size'])
        tip.style.setProperty('--' + k, theme.getPropertyValue('--' + k));
      tip.style.backgroundColor = theme.backgroundColor;
      tip.style.boxShadow = theme.boxShadow;
      tip.style.border = theme.border;
      tip.style.borderRadius = theme.borderRadius;
      tip.style.font = theme.font;
      tip.style.fontVariantNumeric = 'tabular-nums';
      tip.replaceChildren();
      function add(parent, style, text) {
        const v = document.createElement('div');
        v.style.cssText = style;
        if (text != null) v.textContent = text;
        parent.append(v);
        return v;
      }
      const row =
        'display:flex;align-items:center;justify-content:space-between;padding:0 10px;gap:8px;box-sizing:border-box;';
      const muted = 'color:var(--muted);font-size:var(--caption-size,10.5px);';
      const rule = '1px solid var(--edge)';
      const head = add(
        tip,
        row + muted + 'height:36px;border-bottom:' + rule + ';margin-bottom:4px;font-weight:480'
      );
      add(head, '', '生成速度');
      add(head, live ? 'color:var(--accent)' : '', live ? '正在输出' : m.n ? '已完成' : '');
      function metric(name, val, unit = '', highlight = false, note = '') {
        const line = add(
          tip,
          row +
            'height:34px;border-radius:10px;font-size:11.5px;font-weight:450;' +
            (highlight
              ? 'color:var(--accent);background:color-mix(in srgb,var(--accent) 8%,transparent)'
              : 'color:var(--ink)')
        );
        const left = add(line, 'display:flex;align-items:baseline;gap:8px', name);
        if (note) add(left, muted, note);
        const right = add(
          line,
          'display:flex;gap:5px;align-items:baseline;font-weight:' + (highlight ? 600 : 450),
          val
        );
        if (unit) add(right, 'font-size:11px;font-weight:430;' + (highlight ? '' : 'color:var(--muted)'), unit);
      }
      const duration = sec => !Number.isFinite(sec) ? '—' :
        sec >= 60 ? Math.floor(sec / 60) + ' 分 ' + Math.floor(sec % 60) + ' 秒' : sec.toFixed(1) + ' 秒';
      const span = speed !== '—' && m.span ? '近 ' + Number(m.span.toFixed(1)) + ' 秒' : '';
      metric('近期均速', speed, 'tok/s', true, span);
      metric(m.end ? '上轮均速' : '本轮均速', rate(m.avg), 'tok/s');
      metric('历史均速', rate(m.history), 'tok/s', false, m.steps ? '近 ' + m.steps + ' 次生成' : '');
      add(tip, 'border-top:' + rule + ';margin:4px 0');
      metric('输出 Token', m.n ? m.n.toLocaleString('en-US') : '—');
      metric(...timing);
      metric('生成耗时', m.active ? duration(m.active / 1000) : '—', '', false, m.active ? '估算' : '');
      metric('工具耗时', duration(m.tool));
      metric('总耗时', duration(m.seconds));
      el.setAttribute('aria-label', Array.from(tip.children, (n) => n.textContent).join(' '));
    }
    el._place = () => {
      if (!el.offsetWidth) {
        if (tip.matches(':popover-open')) tip.hidePopover();
        return;
      }
      if (!el._dismissed && el.matches(':hover,:focus-visible')) el.onpointerenter();
    };
    el._place();
  }

  window.__ringsideMeter = {
    version: 1,
    target,
    reset() {
      clear();
      recent.clear();
      starts.clear();
      const shadow = layout()?.shadow;
      if (shadow) sync(shadow);
    },
    configure(value) {
      if (enabled === value) return;
      enabled = value;
      window.__ringsideQuickPicker?.place();
      this.reset();
    },
    sync,
    render,
    clear,
    destroy() {
      window.removeEventListener('message', onStart);
      starts.clear();
      clear();
      recent.clear();
      delete window.__ringsideMeter;
    }
  };
  const shadow = layout()?.shadow;
  if (shadow) sync(shadow);
}
