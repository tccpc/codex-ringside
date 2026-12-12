// Self-contained renderer shared by the two Ringside packages. Project names,
// task titles and navigation callbacks never leave the desktop document.
function installRingsideTaskTabs(readProjects, settings, app) {
  const KEY = '__ringsideTaskTabs';
  const VERSION = 6;
  const HEIGHT = 38;
  if (window[KEY]?.version === VERSION) {
    window[KEY].place();
    return;
  }
  window[KEY]?.destroy?.();

  const root = document.documentElement;
  const attribute = 'data-ringside-task-tabs';
  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  };
  const host = element('nav');
  host.id = 'ringside-task-tabs';
  host.setAttribute('aria-label', '项目任务');
  host.hidden = true;
  const shadow = host.attachShadow({ mode: 'open' });
  const style = element('style');
  // Both apps size the shell against the viewport, independently of body.
  // Codex applies CSS zoom to the shell but not to our fixed bottom strip.
  const layout = element('style');
  layout.id = 'ringside-task-layout';
  const shell = app === 'codex'
    ? `[data-app-shell-page-surface] { height: calc((100svh - ${HEIGHT}px) / var(--codex-window-zoom, 1)) !important; }`
    : `body > #root > .w-screen { height: calc(100dvh - ${HEIGHT}px) !important; }`;
  layout.textContent = `
    html[${attribute}] { --ringside-task-height: ${HEIGHT}px; }
    html[${attribute}] ${shell}
    [data-ringside-located] {
      background-color: color-mix(in srgb, #5095fa 18%, transparent) !important;
      box-shadow: inset 3px 0 #5095fa !important;
    }
    #ringside-task-tabs[hidden] { display: none !important; }
    #ringside-task-tabs { color-scheme: light dark; }
    :is(html,body):is(.dark, [data-theme="dark"], [data-agy-theme="dark"]) #ringside-task-tabs { color-scheme: dark; }
    :is(html,body):is(.light, [data-theme="light"], [data-agy-theme="light"]) #ringside-task-tabs { color-scheme: light; }
  `;
  style.textContent = `
    :host {
      position: fixed; inset: auto 0 0; height: ${HEIGHT}px; z-index: 30; box-sizing: border-box;
      display: flex; align-items: center; padding: 0 6px; gap: 3px;
      border-top: 1px solid var(--edge); background: light-dark(#f8f9fbea, #191b20ea);
      backdrop-filter: blur(22px) saturate(125%); color: light-dark(#252b35, #e6e9ee);
      --edge: light-dark(#1a263421, #ffffff23); --hover: light-dark(#1527490d, #ffffff12);
      --muted: light-dark(#576171, #b2b9c7); --accent: light-dark(#2563ce, #85b6ff);
      font: 12px/1.3 -apple-system, BlinkMacSystemFont, sans-serif; text-align: left;
      white-space: nowrap; user-select: none; -webkit-app-region: no-drag;
    }
    [hidden] { display: none !important; }
    .lane, button { display: flex; align-items: center; }
    .lane {
      height: 100%; flex: 1 1 auto; gap: 3px;
      /* Exclude settings, the divider and track spacing before sharing the row.
         Even when scrolling, keep one icon and both arrows accessible. */
      --available: calc(100% - 42px);
      --icons: calc(3px + var(--items) * 29px);
      --share: calc(3px + var(--items) * min(56px, var(--available) / var(--total)));
      --extra: calc(var(--available) - var(--total) * 29px);
      min-width: clamp(min(90px, var(--icons)), var(--share), var(--icons) + var(--extra));
    }
    .pinned:has(+ .regular:not([hidden])) {
      flex-grow: 0; padding-right: 3px; border-right: 1px solid var(--edge);
    }
    /* Share space across all buttons, regardless of project boundaries. */
    .track {
      display: grid; grid-auto-flow: column; grid-auto-columns: minmax(26px, max-content);
      align-items: center; justify-content: start; gap: 3px; padding-inline: 3px;
      flex: 1 1 auto; min-width: 0; height: 100%; overflow: auto hidden;
      scrollbar-width: none; overscroll-behavior-x: contain; scroll-padding-inline: 4px;
    }
    .group { display: contents; }
    .group + .group .project { position: relative; margin-left: 6px; }
    .group + .group .project::before {
      content: ""; position: absolute; left: -6px; height: 18px; width: 1px; background: var(--edge);
    }
    button {
      appearance: none; flex: none; justify-content: center; box-sizing: border-box;
      height: 28px; gap: 6px; padding: 0 9px; color: inherit; background: transparent;
      border: 1px solid transparent; border-radius: 7px; font: inherit; cursor: pointer;
    }
    button:hover { background: var(--hover); }
    button:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
    button:disabled { opacity: .3; cursor: default; }
    button span { overflow: hidden; text-overflow: ellipsis; }
    .control { color: var(--muted); width: 26px; padding: 0; }
    .group button {
      --spacing: clamp(4px, 8vw / var(--total), 9px);
      min-width: 0; gap: min(6px, var(--spacing)); padding-inline: var(--spacing);
    }
    .group .project { color: var(--muted); font-size: 11.5px; padding-inline: min(6px, var(--spacing)); font-weight: 600; }
    .pinned .project svg { color: var(--accent); }
    .project[aria-expanded=true] { background: var(--hover); color: inherit; }
    .menu {
      position: fixed; inset: auto; bottom: ${HEIGHT + 5}px; margin: 0; padding: 5px;
      box-sizing: border-box; width: min(188px, 100vw - 16px); max-height: calc(100dvh - 54px);
      overflow: auto; background: light-dark(#fff, #272a31); color: inherit;
      border: 1px solid var(--edge); border-radius: 11px; box-shadow: 0 5px 22px #0003;
      -webkit-app-region: no-drag;
    }
    .menu .heading { padding: 5px 9px 6px; font-size: 11px; color: var(--muted); overflow: hidden; text-overflow: ellipsis; }
    .menu button { width: 100%; height: 30px; justify-content: flex-start; gap: 9px; }
    .menu button:focus-visible { outline: none; background: var(--hover); }
    .menu svg { color: var(--muted); }
    .task { background: var(--hover); }
    .task:hover { border-color: var(--edge); }
    .task[aria-current=page] {
      background: light-dark(white, #393e48); border-color: var(--edge);
      box-shadow: 0 1px 3px #0001, inset 0 -2px var(--accent); font-weight: 550;
    }
    svg { flex: none; width: 14px; height: 14px; }
    [data-state=running] svg { color: var(--accent); animation: turn 1.35s linear infinite; }
    [data-state=review] svg { color: light-dark(#008465, #57dcb2); }
    [data-state=approval] svg, [data-state=input] svg { color: light-dark(#b15c07, #ffc36b); }
    @keyframes turn { to { transform: rotate(1turn); } }
    @media (prefers-reduced-motion: reduce) { [data-state=running] svg { animation: none; } }
  `;
  const icons = {
    folder: 'M2 6a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2Z',
    pin: 'M6 3h12M8 3v6l-3 4v2h14v-2l-3-4V3m-4 12v6',
    unpin: 'M3 3l18 18M9 3h9m-2 0v6l3 4M7 10l-2 3v2h10m-3 0v6',
    create: 'M12 4v16M4 12h16',
    running: 'M12 3a9 9 0 1 1-9 9',
    review: 'M21 12a9 9 0 1 1-9-9 9 9 0 0 1 9 9ZM8 12l3 3 5-6',
    approval: 'M21 12a9 9 0 1 1-9-9 9 9 0 0 1 9 9ZM12 7v6m0 3v.3',
    input: 'M3 4h18v13H9l-6 4ZM8 9h8m-8 4h4',
    previous: 'm15 5-7 7 7 7', next: 'm9 5 7 7-7 7',
    settings: 'M3 7h3m6 0h9M3 17h9m6 0h3M12 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0Zm6 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z'
  };
  const labels = { running: '运行中', review: '待验收（未读）', approval: '待确认', input: '待输入' };
  function button(type, icon, title, onClick, label) {
    const node = element('button', type);
    node.type = 'button';
    node.title = title;
    node.setAttribute('aria-label', title);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const path = document.createElementNS(svg.namespaceURI, 'path');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    path.setAttribute('d', icons[icon]);
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', icon === 'running' ? '3.4' : '2');
    path.setAttribute('stroke-linejoin', 'round');
    path.setAttribute('stroke-linecap', 'round');
    svg.append(path);
    node.append(svg);
    if (label) node.append(element('span', '', label));
    node.addEventListener('click', onClick);
    return node;
  }

  // The project ID can be a local path. Only store an opaque stable key.
  function pinKey(id) {
    let value = 0xcbf29ce484222325n;
    for (const char of id) value = BigInt.asUintN(64, (value ^ BigInt(char.codePointAt(0))) * 0x100000001b3n);
    return value.toString(16).padStart(16, '0');
  }

  const options = button('control', 'settings', '底部任务栏设置', () => settings.togglePanel(options, 'tasks'));
  const menu = element('div', 'menu');
  menu.setAttribute('role', 'menu');
  menu.popover = 'manual';
  let menuOwner = null;
  let mode, pinned, signature, current, timer;
  let actions = new Map();
  let projects = new Map();
  let failed = false;

  // Pinned groups have their own scroll area. Scrolling the rest of the bar
  // never carries a pinned project out of view.
  function createLane(name) {
    const lane = element('div', 'lane ' + name);
    const track = element('div', 'track');
    const scroll = direction => track.scrollBy({ left: direction * Math.max(80, track.clientWidth * .8) });
    const prefix = name === 'pinned' ? '固定区' : '';
    const previous = button('control', 'previous', prefix + '向左滚动', () => scroll(-1));
    const next = button('control', 'next', prefix + '向右滚动', () => scroll(1));
    lane.append(previous, track, next);
    function updateArrows() {
      previous.disabled = track.scrollLeft <= 1;
      next.disabled = track.scrollWidth - track.clientWidth - track.scrollLeft <= 1;
    }
    function measure() {
      if (host.hidden || lane.hidden) return;
      const spare = previous.hidden ? 0 : previous.offsetWidth + next.offsetWidth + 6;
      const fits = track.scrollWidth <= track.clientWidth + spare + 1;
      if (previous.hidden !== fits) previous.hidden = next.hidden = fits;
      updateArrows();
    }
    track.addEventListener('scroll', updateArrows);
    track.addEventListener('wheel', event => {
      if (event.ctrlKey || !event.deltaY || Math.abs(event.deltaX) >= Math.abs(event.deltaY) || previous.hidden) return;
      event.preventDefault();
      track.scrollLeft += event.deltaY * (event.deltaMode === 1 ? 18 : 1);
    }, { passive: false });
    return { lane, track, measure };
  }

  const fixed = createLane('pinned');
  const regular = createLane('regular');
  const lanes = [fixed, regular];
  shadow.append(style, fixed.lane, regular.lane, options, menu);
  const resize = new ResizeObserver(() => lanes.forEach(lane => lane.measure()));
  resize.observe(host);
  for (const { lane } of lanes) resize.observe(lane);
  shadow.addEventListener('keydown', event => {
    if (!event.target.closest('.track') || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    const items = [...shadow.querySelectorAll('.track button')];
    const index = items.indexOf(event.target);
    const to = { Home: 0, End: items.length - 1, ArrowLeft: index - 1, ArrowRight: index + 1 };
    items[(to[event.key] + items.length) % items.length]?.focus();
  });

  function closeMenu(restoreFocus = false) {
    if (!menuOwner) return;
    const owner = menuOwner;
    menuOwner = null;
    owner.setAttribute('aria-expanded', 'false');
    menu.hidePopover();
    menu.replaceChildren();
    if (restoreFocus) owner.focus({ preventScroll: true });
  }
  function outside(event) {
    if (menuOwner && !event.composedPath().includes(menu)) closeMenu();
  }
  const dismiss = () => closeMenu();
  document.addEventListener('pointerdown', outside, true);
  window.addEventListener('blur', dismiss);
  window.addEventListener('resize', dismiss);
  menu.addEventListener('keydown', event => {
    event.stopPropagation();
    if (['Escape', 'Tab'].includes(event.key)) {
      event.preventDefault();
      closeMenu(true);
    } else if (['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      const items = [...menu.querySelectorAll('button:enabled')];
      const index = items.indexOf(shadow.activeElement);
      const to = { ArrowUp: index - 1, ArrowDown: index + 1, Home: 0, End: items.length - 1 };
      items[(to[event.key] + items.length) % items.length].focus();
    }
  });

  // Native context menus are prepared in the app's bubbling handler. Only
  // decorate the project that received this event, even with the bar hidden.
  function pinAction(id) {
    const key = pinKey(id);
    const wasPinned = pinned.has(key);
    return {
      pinned: wasPinned,
      label: wasPinned ? '取消底栏固定' : '固定到底栏',
      select() {
        if (window[KEY] !== api || pinned.has(key) !== wasPinned) return;
        const keys = new Set(pinned);
        if (wasPinned) keys.delete(key);
        else keys.add(key);
        settings.setTaskTabs({ mode: mode === 'off' && !wasPinned ? 'active' : mode, pinned: [...keys] });
        const buttons = shadow.querySelectorAll('.project');
        const node = [...buttons].find(n => n.ringsideKey === 'project:' + id);
        node?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    };
  }
  let restoreMenu, restoreTimer;
  function restoreProjectMenu() {
    clearTimeout(restoreTimer);
    restoreMenu?.();
    restoreMenu = null;
  }
  function onProjectMenu(event) {
    if (event.type === 'keydown' && event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return;
    restoreProjectMenu();
    restoreMenu = prepareRingsideProjectMenu(event.target, pinAction);
    // Codex may await project metadata before requesting its menu. Antigravity
    // snapshots the array synchronously during dispatch.
    if (restoreMenu) restoreTimer = setTimeout(restoreProjectMenu, app === 'agy' ? 0 : 2500);
  }
  document.addEventListener('contextmenu', onProjectMenu, true);
  document.addEventListener('keydown', onProjectMenu, true);

  // Let the native composer keep keyboard focus. Its route change can remount
  // the sidebar, so resolve by project ID again after the transition.
  let located, revealTimers = [];
  function stopReveal() {
    for (const timer of revealTimers) clearTimeout(timer);
    revealTimers = [];
    located?.removeAttribute('data-ringside-located');
    located = null;
    document.removeEventListener('wheel', stopReveal, true);
    document.removeEventListener('pointerdown', stopReveal, true);
  }
  function revealProject(id) {
    stopReveal();
    const locate = attempt => {
      const node = locateRingsideProject(id, attempt);
      if (node !== located) located?.removeAttribute('data-ringside-located');
      located = node;
      if (!node) return;
      node.setAttribute('data-ringside-located', '');
      node.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant', container: 'nearest' });
    };
    document.addEventListener('wheel', stopReveal, { capture: true, passive: true });
    document.addEventListener('pointerdown', stopReveal, true);
    revealTimers = [0, 120, 350, 800].map((ms, i) => setTimeout(() => locate(i), ms));
    revealTimers.push(setTimeout(stopReveal, 1650));
  }

  function startTask(id, owner) {
    closeMenu();
    // Never fall back to the global New Chat action, which can target another project.
    const project = projects.get(id);
    if (!project) return;
    if (project.newTask?.()) requestAnimationFrame(place);
    else showMenu(id, owner, true);
    revealProject(id);
  }

  function showMenu(id, owner, unavailable = false) {
    closeMenu();
    const project = projects.get(id);
    if (!project) return;
    const action = pinAction(id);
    const isPinned = action.pinned;
    const label = isPinned ? '取消固定' : '固定到底栏';
    const create = button('', 'create', '新建任务', () => startTask(id, owner), '新建任务');
    create.disabled = unavailable || !project.newTask;
    if (create.disabled) create.lastChild.textContent = '暂时无法新建任务';
    const pin = button('', isPinned ? 'unpin' : 'pin', label, () => {
      closeMenu(true);
      action.select();
    }, label);
    for (const item of [create, pin]) item.setAttribute('role', 'menuitem');
    menuOwner = owner;
    owner.setAttribute('aria-expanded', 'true');
    menu.setAttribute('aria-label', project.label);
    menu.replaceChildren(element('div', 'heading', project.label), create, pin);
    menu.showPopover();
    const left = Math.min(owner.getBoundingClientRect().left, innerWidth - menu.offsetWidth - 8);
    menu.style.left = Math.max(8, left) + 'px';
    (create.disabled ? pin : create).focus({ preventScroll: true });
  }

  function projectButton({ id, label, newTask }) {
    const isPinned = pinned.has(pinKey(id));
    const action = newTask ? '新建任务' : '暂时无法新建任务';
    const title = label + ' · ' + action + ' · 右键' + (isPinned ? '取消固定' : '固定到底栏');
    const node = button('project', isPinned ? 'pin' : 'folder', title, event => {
      if (event.ctrlKey || event.button !== 0) return;
      startTask(id, node);
    }, label);
    node.ringsideKey = 'project:' + id;
    node.setAttribute('aria-haspopup', 'menu');
    node.setAttribute('aria-expanded', 'false');
    const open = event => {
      event.preventDefault();
      event.stopPropagation();
      showMenu(id, node);
    };
    node.addEventListener('contextmenu', open);
    node.addEventListener('keydown', event => {
      if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) open(event);
    });
    return node;
  }

  function render(groups) {
    // Refresh callbacks even when a remounted sidebar looks identical.
    projects = new Map(groups.map(project => [project.id, project]));
    actions = new Map(groups.flatMap(group => group.tasks.map(task => [task.id, task.open])));
    const nextSignature = JSON.stringify([mode, [...pinned], groups, groups.map(group => !!group.newTask)]);
    if (signature === nextSignature) return;
    signature = nextSignature;
    closeMenu(true);
    const focused = shadow.activeElement?.ringsideKey;
    let focusTarget, selected;
    const pinnedGroups = new Map();
    const others = document.createDocumentFragment();
    for (const project of groups) {
      const group = element('div', 'group');
      group.setAttribute('role', 'group');
      group.setAttribute('aria-label', project.label);
      const name = projectButton(project);
      if (name.ringsideKey === focused) focusTarget = name;
      group.append(name);
      for (const task of project.tasks) {
        const taskId = task.id;
        const title = [project.label, task.label, labels[task.state]].join(' · ');
        const tab = button('task', task.state, title, () => {
          actions.get(taskId)?.();
          requestAnimationFrame(place);
        }, task.label);
        tab.dataset.state = task.state;
        tab.ringsideKey = 'task:' + taskId;
        if (task.active) {
          tab.setAttribute('aria-current', 'page');
          selected = tab;
        }
        if (tab.ringsideKey === focused) focusTarget = tab;
        group.append(tab);
      }
      const key = pinKey(project.id);
      if (pinned.has(key)) pinnedGroups.set(key, group);
      else others.append(group);
    }
    const offsets = lanes.map(({ track }) => track.scrollLeft);
    host.hidden = !groups.length;
    root.toggleAttribute(attribute, !host.hidden);
    // Pin order should stay stable as the apps re-sort their sidebars.
    fixed.track.replaceChildren(...[...pinned].map(key => pinnedGroups.get(key)).filter(Boolean));
    regular.track.replaceChildren(others);
    host.style.setProperty('--total', projects.size + actions.size);
    for (const { lane, track } of lanes) {
      lane.hidden = !track.childElementCount;
      lane.style.setProperty('--items', track.querySelectorAll('button').length);
    }
    lanes.forEach(({ track, measure }, index) => {
      measure();
      track.scrollLeft = offsets[index];
    });
    focusTarget?.focus({ preventScroll: true });
    if (selected && current !== selected.ringsideKey) {
      selected.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    current = selected?.ringsideKey;
  }

  function place() {
    if (window[KEY] !== api || !document.body) return;
    if (!layout.isConnected) (document.head || root).append(layout);
    if (!host.isConnected) document.body.append(host);
    try {
      const groups = mode === 'off' ? [] : readProjects();
      render(groups.filter(p => p.tasks.length || mode === 'always' || pinned.has(pinKey(p.id))));
      failed = false;
    } catch {
      // An incompatible host must not stop quota or background refreshes.
      failed = true;
      render([]);
    }
  }

  function configure(value) {
    const nextMode = value?.mode ?? 'active';
    const keys = value?.pinned ?? [];
    if (mode === nextMode && pinned.size === keys.length && keys.every(key => pinned.has(key))) return;
    mode = nextMode;
    pinned = new Set(keys);
    clearInterval(timer);
    // Hidden project activity can change without a DOM mutation.
    if (mode !== 'off') timer = setInterval(() => { if (!document.hidden) place(); }, 1000);
    place();
  }
  const api = {
    version: VERSION, place, configure,
    status() {
      return { mode, visible: !host.hidden, groups: projects.size, tasks: actions.size, failed };
    },
    destroy() {
      clearInterval(timer);
      restoreProjectMenu();
      stopReveal();
      closeMenu();
      resize.disconnect();
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('contextmenu', onProjectMenu, true);
      document.removeEventListener('keydown', onProjectMenu, true);
      window.removeEventListener('blur', dismiss);
      window.removeEventListener('resize', dismiss);
      document.removeEventListener('visibilitychange', place);
      root.removeAttribute(attribute);
      layout.remove();
      host.remove();
      actions.clear();
      projects.clear();
      delete window[KEY];
    }
  };
  window[KEY] = api;
  document.addEventListener('visibilitychange', place);
  configure(settings.getTaskTabs());
}
