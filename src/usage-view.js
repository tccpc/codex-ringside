// Injected with card.js. Only the window that opens the popover requests usage.
function createRingsideUsageView(element, style, reposition, icon) {
  style.textContent += `
    #codex-ringside-tooltip .ringside-usage {
      --rs-gap: 10px; padding-top: 11px; margin-top: 13px;
    }
    #codex-ringside-tooltip .ringside-periods {
      display: flex; flex-wrap: wrap; gap: 2px; border-radius: 9px; padding: 3px; margin: 9px 0 11px;
      background: var(--rs-well); box-shadow: inset 0 0 0 1px var(--rs-over);
    }
    #codex-ringside-tooltip .ringside-periods button {
      padding: 5px 4px; border: none; border-radius: 7px; background: transparent; color: var(--rs-muted);
    }
    #codex-ringside-tooltip .ringside-periods button:hover { color: var(--rs-ink); background: var(--rs-over); }
    #codex-ringside-tooltip .ringside-periods button[aria-pressed="true"] {
      font-weight: 650; color: var(--rs-accent); background: var(--rs-selected); box-shadow: 0 1px 4px #09131f21;
    }
    #codex-ringside-tooltip .ringside-summary {
      display: grid; grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0 var(--rs-gap); margin-bottom: 10px; font-size: 11.5px;
    }
    #codex-ringside-tooltip .ringside-summary > :nth-child(odd) { --series: var(--rs-accent); }
    #codex-ringside-tooltip .ringside-summary > :nth-child(even) { --series: var(--rs-violet); }
    #codex-ringside-tooltip .ringside-metric {
      display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center;
      gap: 5px; padding: 10px 11px; border-radius: 11px;
      background: linear-gradient(112deg, color-mix(in srgb, var(--series) var(--rs-tint), transparent),
        color-mix(in srgb, var(--series) 3%, transparent));
      border: 1px solid color-mix(in srgb, var(--series) 18%, transparent);
    }
    #codex-ringside-tooltip .ringside-metric-label {
      display: flex; align-items: center; gap: 5px; grid-column: span 2;
      font-weight: 550; color: var(--series); font-size: 11px;
    }
    #codex-ringside-tooltip .ringside-amount {
      display: block; color: var(--rs-ink); font-size: 21px; font-weight: 680;
      line-height: 26px; letter-spacing: -.035em; white-space: nowrap;
    }
    #codex-ringside-tooltip .ringside-trend {
      display: flex; margin-left: auto; width: 100%; max-width: 57px; height: 24px;
      align-items: end; color: var(--series);
    }
    #codex-ringside-tooltip .ringside-trend > i {
      height: 100%; flex: 1; display: flex; align-items: end;
    }
    #codex-ringside-tooltip .ringside-trend > i::after {
      content: ""; margin-inline: 10%; border-radius: 2px; background: currentColor;
      width: 80%; height: var(--height); opacity: var(--intensity);
    }
    #codex-ringside-tooltip .ringside-trend > i:hover::after { opacity: 1; }
    #codex-ringside-tooltip .ringside-subtotal {
      display: flex; align-items: baseline; gap: 3px; padding: 9px 5px 0;
      justify-content: space-between; font-weight: 550;
    }
    #codex-ringside-tooltip .ringside-subtotal:nth-last-child(-n+2) {
      padding-top: 5px; font-size: 10.5px; font-weight: 400; color: var(--rs-muted);
    }
    #codex-ringside-tooltip .ringside-ratio { margin-left: 5px; color: var(--series); font-weight: 500; }
    #codex-ringside-tooltip .ringside-breakdown-track {
      margin: 5px 5px 0; height: 4px; background: var(--rs-edge); border-radius: 3px;
    }
    #codex-ringside-tooltip .ringside-breakdown-track::before {
      content: ""; display: block; height: 100%; width: var(--ratio); border-radius: inherit;
      background: linear-gradient(90deg, color-mix(in srgb, var(--series) 70%, transparent), var(--series));
    }
    #codex-ringside-tooltip .ringside-usage-grid {
      display: grid; grid-template-columns: minmax(0, 1fr) 74px 73px;
      align-items: center; gap: 8px; text-align: right; padding: 0 5px;
    }
    #codex-ringside-tooltip .ringside-usage-head {
      border-bottom: 1px solid var(--rs-edge); margin-bottom: 4px;
    }
    #codex-ringside-tooltip .ringside-groups { display: flex; flex-wrap: wrap; gap: 15px; }
    #codex-ringside-tooltip .ringside-groups button {
      position: relative; flex: none; padding: 6px 1px 8px;
      font-size: 12px; border: none; border-radius: 0; color: var(--rs-muted); background: transparent;
    }
    #codex-ringside-tooltip .ringside-groups button:hover { color: var(--rs-ink); }
    #codex-ringside-tooltip .ringside-groups button[aria-pressed="true"] {
      color: var(--rs-accent); font-weight: 650;
    }
    #codex-ringside-tooltip .ringside-groups button[aria-pressed="true"]::after {
      content: ""; position: absolute; bottom: -1px; left: 0; right: 0; height: 2px;
      border-radius: 4px; background: currentColor;
    }
    #codex-ringside-tooltip .ringside-search-box {
      display: flex; align-items: center; gap: 7px; margin: 8px 0 4px; padding: 0 9px;
      color: var(--rs-muted); background: var(--rs-over); border: 1px solid var(--rs-edge); border-radius: 8px;
    }
    #codex-ringside-tooltip .ringside-search-box:focus-within { border-color: var(--rs-accent); }
    #codex-ringside-tooltip .ringside-usage-search {
      min-width: 0; flex: 1; color: var(--rs-ink); font: inherit; font-size: 11.5px;
      background: transparent; border: none; padding: 6px 0; margin: 0; outline: none; box-shadow: none;
    }
    #codex-ringside-tooltip .ringside-usage-search::placeholder { color: var(--rs-muted); }
    #codex-ringside-tooltip .ringside-usage-list {
      --row-color: var(--rs-accent); --row-height: 34px;
      max-height: calc(5 * var(--row-height)); overflow: auto; scrollbar-width: thin;
      scrollbar-color: var(--rs-edge) transparent;
    }
    #codex-ringside-tooltip .ringside-usage-list[data-group="models"] { --row-color: var(--rs-violet); }
    #codex-ringside-tooltip .ringside-usage-list:focus-visible { outline: 1px solid var(--rs-accent); }
    #codex-ringside-tooltip .ringside-usage-list .ringside-usage-grid {
      width: 100%; height: var(--row-height); box-sizing: border-box; border-radius: 6px; border: none;
      background: none; font-size: 11.5px; font-weight: 400;
    }
    #codex-ringside-tooltip .ringside-usage-list .ringside-usage-grid:hover { background: var(--rs-over); }
    #codex-ringside-tooltip .ringside-usage-list .ringside-usage-grid > :last-child { color: var(--rs-muted); }
    #codex-ringside-tooltip .ringside-item {
      display: flex; align-items: center; gap: 8px; min-width: 0;
    }
    #codex-ringside-tooltip .ringside-rank {
      font-weight: 550; font-size: 10px; color: var(--rs-muted); min-width: 13px;
    }
    #codex-ringside-tooltip .ringside-usage-grid:nth-child(-n+3) .ringside-rank { color: var(--row-color); }
    #codex-ringside-tooltip .ringside-item-label {
      flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-align: left;
      line-height: 17px; font-size: 12px;
    }
    #codex-ringside-tooltip .ringside-item-label::after {
      content: ""; display: block; margin-top: 4px; height: 3px; border-radius: 3px;
      background: linear-gradient(to right, var(--row-color) var(--share), var(--rs-over) var(--share));
    }
    #codex-ringside-tooltip .ringside-usage-note {
      margin-top: 7px; font-size: 10.5px; line-height: 16px; color: var(--rs-muted);
    }
    #codex-ringside-tooltip .ringside-usage-note .ringside-icon {
      display: inline-block; vertical-align: -2px; margin-right: 5px;
    }
    #codex-ringside-tooltip .ringside-no-usage { padding: 21px 0; text-align: center; }
    @media (max-height: 720px) {
      #codex-ringside-tooltip .ringside-usage-list { max-height: calc(4 * var(--row-height)); }
    }
    @media (max-height: 630px) {
      #codex-ringside-tooltip .ringside-usage-list { max-height: calc(3 * var(--row-height)); }
    }
    @media (max-width: 385px) {
      #codex-ringside-tooltip .ringside-usage-grid { grid-template-columns: minmax(0, 1fr) 67px 67px; gap: 5px; padding: 0 2px; }
      #codex-ringside-tooltip .ringside-groups { gap: 9px; }
      #codex-ringside-tooltip .ringside-usage { --rs-gap: 6px; }
      #codex-ringside-tooltip .ringside-metric { padding: 8px; }
      #codex-ringside-tooltip .ringside-amount { font-size: 17px; }
      #codex-ringside-tooltip .ringside-rank, #codex-ringside-tooltip .ringside-trend,
      #codex-ringside-tooltip .ringside-ratio { display: none; }
    }
  `;

  const exact = new Intl.NumberFormat('zh-CN');
  const compact = new Intl.NumberFormat('zh-CN', { notation: 'compact', maximumFractionDigits: 2 });
  const tokens = n => n < 10000 ? exact.format(n) : compact.format(n);
  function tokenValue(n, className = '') {
    const node = element(className, tokens(n), 'span');
    node.title = `${exact.format(n)} Tokens`;
    return node;
  }
  let date, time;
  const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
  const stamp = ms => `${date.format(ms)} ${time.format(ms)}`;
  function price(row) {
    if (row.tokens && row.unpriced === row.tokens) return '—';
    const amount = row.usd > 0 && row.usd < .01 ? '<$0.01' : money.format(row.usd);
    return row.unpriced ? amount + '*' : amount;
  }
  const button = (label, click) => {
    const node = element('', label, 'button');
    node.type = 'button';
    node.addEventListener('click', click);
    return node;
  };
  const select = (group, index) => [...group.children].forEach((node, i) => {
    node.setAttribute('aria-pressed', String(i === index));
  });

  const root = element('ringside-usage ringside-footer');
  root.hidden = true;
  const header = element('ringside-header');
  const dates = element('ringside-dim');
  const title = element('ringside-title');
  title.append(icon('pulse', 16), '本机用量');
  header.append(title, dates);
  const status = element('ringside-dim ringside-message');
  status.setAttribute('role', 'status');
  const body = element('ringside-usage-body');
  const periods = element('ringside-periods');
  const summary = element('ringside-summary');
  const columns = element('ringside-usage-grid ringside-usage-head');
  const groups = element('ringside-groups');
  columns.append(groups, element('ringside-dim', 'Tokens'), element('ringside-dim', '估算 USD'));
  const search = element('ringside-usage-search', null, 'input');
  search.type = 'search';
  search.setAttribute('aria-label', '搜索任务');
  search.addEventListener('input', () => renderList());
  const searchBox = element('ringside-search-box', null, 'label');
  const taskCount = element('ringside-dim');
  search.placeholder = '搜索任务名称或编号';
  searchBox.append(icon('search'), search, taskCount);
  const list = element('ringside-usage-list');
  list.tabIndex = 0;
  const note = element('ringside-usage-note');
  note.title = '按模型和请求当时的 API 单价估算。Fast（含 Priority）和 Ultrafast 分别计价，未记录模式时按标准价。缓存写入按 30 分钟计算，不含工具费。';
  body.append(periods, summary, columns, searchBox, list, note);
  root.append(header, status, body);

  let requested = null;
  let report = null;
  let periodIndex = 0;
  let dayIndex = 0; // The first day of the seven-day view is today.
  let group = 0;
  let rows = [];
  let rendered = 0;

  function choosePeriod(index) {
    periodIndex = Math.max(0, index - 1);
    dayIndex = index === 0 ? 0 : null;
    if (dayIndex !== null && group === 2) group = 0;
    render();
  }

  for (const [index, name] of ['任务', '模型', '每日'].entries()) {
    groups.append(button(name, () => {
      group = index;
      if (group === 2) dayIndex = null;
      render();
    }));
  }

  function selection() {
    const period = report.periods[periodIndex];
    return period.days[dayIndex] ?? period;
  }

  function addRows() {
    const selected = selection();
    const batch = document.createDocumentFragment();
    for (const row of rows.slice(rendered, rendered + 50)) {
      const index = rendered++;
      const daily = group === 2;
      const label = daily ? date.format(row.start) + (index === 0 ? ' · 今日' : '') + '  ›' : row.label;
      const item = daily ? button('', () => {
        dayIndex = index;
        group = 0;
        groups.firstChild.focus({ preventScroll: true });
        render();
      }) : element('');
      item.className = 'ringside-usage-grid';
      const text = element('ringside-item-label', label);
      const share = selected.tokens ? row.tokens / selected.tokens * 100 : 0;
      text.style.setProperty('--share', `${share}%`);
      text.title = `${daily ? stamp(row.start) + ' 起' : label} · ${share.toFixed(1)}%`;
      const name = element('ringside-item');
      if (!daily && !search.value.trim()) {
        const rank = element('ringside-rank', String(index + 1).padStart(2, '0'));
        rank.setAttribute('aria-hidden', 'true');
        name.append(rank);
      }
      name.append(text);
      item.append(name, tokenValue(row.tokens), element('', price(row)));
      batch.append(item);
    }
    list.append(batch);
  }

  list.addEventListener('scroll', () => {
    if (rendered < rows.length && list.scrollTop + list.clientHeight >= list.scrollHeight - 100) addRows();
  });

  function renderList(scrollTop = 0) {
    const selected = selection();
    const query = search.value.trim().toLowerCase();
    rows = group === 2 ? selected.days : group === 1 ? selected.models
      : query ? selected.tasks.filter(row => row.label.toLowerCase().includes(query)) : selected.tasks;
    list.dataset.group = ['tasks', 'models', 'days'][group];
    taskCount.textContent = `${rows.length} 项`;
    list.replaceChildren();
    rendered = 0;
    if (rows.length) {
      do { addRows(); } while (rendered < rows.length && list.scrollHeight < scrollTop + list.clientHeight);
    }
    else list.append(element('ringside-dim ringside-no-usage', query ? '没有匹配的任务' : '这段时间没有本机用量记录'));
    list.scrollTop = scrollTop;
    reposition();
  }

  function trend(selected, key) {
    const graph = element('ringside-trend');
    const slices = selected.trend;
    if (!slices?.length || !selected[key]) return graph;
    const peak = Math.max(...slices.map(row => row[key]));
    const step = (selected.until - selected.start) / slices.length;
    graph.setAttribute('aria-hidden', 'true');
    slices.forEach((row, i) => {
      const bar = element('', null, 'i');
      const ratio = peak ? row[key] / peak : 0;
      bar.style.setProperty('--height', `${Math.max(7, ratio * 100)}%`);
      bar.style.setProperty('--intensity', ratio ? .5 + .5 * ratio : .18);
      const value = key === 'tokens' ? `${exact.format(row.tokens)} Tokens` : `估算 ${price(row)}`;
      bar.title = `${stamp(selected.start + step * i)} 至 ${stamp(selected.start + step * (i + 1))} · ${value}`;
      graph.append(bar);
    });
    return graph;
  }

  function breakdown(label, amount, total) {
    const track = element('ringside-breakdown-track');
    const percent = total ? Math.min(100, 100 * amount / total) : 0;
    track.style.setProperty('--ratio', `${percent}%`);
    track.title = total ? `${label} ${percent.toFixed(1)}%` : '暂无记录';
    return { track, ratio: total ? `${percent.toFixed(1)}%` : '' };
  }

  function render(refresh = false) {
    const selected = selection();
    const isToday = dayIndex === 0 && periodIndex === 0;
    select(periods, dayIndex === null ? periodIndex + 1 : isToday ? 0 : -1);
    select(groups, group);
    dates.textContent = selected.end ? `${stamp(selected.start)} 至 ${stamp(selected.end)}`
      : dayIndex > 0 ? `${stamp(selected.start)} 至 24:00` : `${stamp(selected.start)} 至今`;
    const metric = (key, label, amount) => {
      const node = element('ringside-metric');
      const caption = element('ringside-metric-label');
      caption.append(icon(key === 'tokens' ? 'tokens' : 'dollar'), label);
      node.append(caption, amount, trend(selected, key));
      return node;
    };
    const subtotal = (label, amount, ratio) => {
      const node = element('ringside-subtotal');
      const caption = element('', label);
      if (ratio) caption.append(element('ringside-ratio', ratio, 'strong'));
      node.append(caption, tokenValue(amount));
      return node;
    };
    const cache = breakdown('缓存占输入', selected.cached, selected.input);
    const reasoning = breakdown('推理占输出', selected.reasoning, selected.output);
    summary.replaceChildren(metric('tokens', '总 Tokens', tokenValue(selected.tokens, 'ringside-amount')),
      metric('usd', '等价美元估算', element('ringside-amount', price(selected))),
      subtotal('输入', selected.input), subtotal('输出', selected.output),
      cache.track, reasoning.track,
      subtotal('其中缓存', selected.cached, cache.ratio), subtotal('其中推理', selected.reasoning, reasoning.ratio));
    searchBox.hidden = group !== 0 || selected.tasks.length <= 8;
    if (!refresh || searchBox.hidden) search.value = '';
    const speeds = [selected.hasFast && 'Fast', selected.hasUltrafast && 'Ultrafast'].filter(Boolean);
    const notes = [speeds.length ? `按 API 价估算，含 ${speeds.join('、')} 加价` : '按 API 标准价估算', '非实际扣费'];
    if (report.partial) notes.push('部分本机记录未能统计');
    if (report.unscoped) notes.push('记录未区分账号');
    note.replaceChildren(icon('info', 12), notes.join(' · '));
    if (selected.unpriced) {
      const value = tokenValue(selected.unpriced);
      note.append(' · * ', value, ' Tokens 未计价');
    }
    renderList(refresh ? list.scrollTop : 0);
  }

  function reset() {
    requested = report = null;
    root.hidden = true;
    periodIndex = dayIndex = group = 0;
    rows = [];
    search.value = dates.textContent = note.textContent = '';
    list.replaceChildren();
    summary.replaceChildren();
    periods.replaceChildren();
  }

  return {
    root, reset,
    request(value) {
      if (value.stale || !value.updatedAt || typeof window.__codexRingsideReadUsage !== 'function') return reset();
      if (requested === String(value.updatedAt)) return;
      requested = String(value.updatedAt);
      root.hidden = false;
      body.hidden = !report;
      status.hidden = !!report;
      status.textContent = '正在读取本机用量…';
      window.__codexRingsideReadUsage(requested);
    },
    receive(id, next) {
      if (id !== requested) return;
      const previous = report;
      report = next;
      body.hidden = !report;
      status.hidden = !!report;
      if (!report) {
        status.textContent = '暂时无法读取本机用量';
        rows = [];
        list.replaceChildren();
        dates.textContent = '';
        reposition();
        return;
      }
      const { timeZone } = report;
      date = new Intl.DateTimeFormat('zh-CN', { timeZone, month: 'numeric', day: 'numeric' });
      time = new Intl.DateTimeFormat('zh-CN', { timeZone, hour: '2-digit', minute: '2-digit', hour12: false });
      dates.title = `统计时区 · ${date.resolvedOptions().timeZone}`;
      const labels = ['今日', ...report.periods.map(period => period.label)];
      const changed = labels.length !== periods.childElementCount ||
        labels.some((label, i) => label !== periods.children[i].textContent);
      if (changed) {
        periods.replaceChildren(...labels.map((label, i) => button(label, () => choosePeriod(i))));
        periodIndex = dayIndex = 0;
        group = 0;
      } else if (previous && dayIndex > 0) {
        const selectedStart = previous.periods[periodIndex].days[dayIndex].start;
        dayIndex = report.periods[periodIndex].days.findIndex(day => day.start === selectedStart);
      }
      if (!report.periods[periodIndex].days[dayIndex]) dayIndex = null;
      render(!changed && !!previous);
    }
  };
}
