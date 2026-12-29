// Runs in the Codex renderer. Keep project and thread metadata in this window.
function readRingsideProjects() {
  const sidebars = document.querySelectorAll('[data-sidebar-navigation-root]');
  const container = '[role="listitem"][data-sidebar-project-container-id]';
  const projectSelector = '[data-app-action-sidebar-project-row]';
  const rowSelector = '[data-app-action-sidebar-thread-row], [data-sidebar-archive-thread-id]';
  const collapsedSection = '[data-app-action-sidebar-section-collapsed="true"]';
  const projects = new Map();
  const projectByKey = new Map();
  const projectByPath = new Map();
  const states = new Map([
    ['unread', 'review'], ['working', 'running'], ['input', 'input'], ['approval', 'approval']
  ]);
  const priority = [...states.values()];
  const stateOf = row => states.get(row.getAttribute('data-sidebar-indicator'));
  const attr = (node, key) => node?.getAttribute('data-app-action-sidebar-' + key);
  const threadKey = row => {
    const kind = attr(row, 'thread-kind');
    if (kind && kind !== 'local') return null;
    return attr(row, 'thread-id') || row.getAttribute('data-sidebar-archive-thread-id');
  };

  // Read optional host metadata for group membership and localized action labels.
  // Leave navigation to the native controls.
  function propsWith(node, field) {
    if (!node) return null;
    const key = Object.keys(node).find(name => name.startsWith('__reactFiber$'));
    let fiber = key && node[key];
    for (let i = 0; fiber && i < 18; i++, fiber = fiber.return) {
      if (fiber.memoizedProps?.[field]) return fiber.memoizedProps;
    }
    return null;
  }

  function inferProject(row, id) {
    if (projectByKey.has(id)) return projectByKey.get(id);
    const entry = propsWith(row, 'entry')?.entry;
    return projectByPath.get(entry?.cwd || entry?.summary?.cwd);
  }

  function newTaskButton(header) {
    if (header.getAttribute('data-sidebar-project-mode') !== 'codex' ||
        !['local', 'remote'].includes(header.getAttribute('data-sidebar-project-destination')) ||
        header.getAttribute('aria-disabled') === 'true') return;
    const id = attr(header, 'project-id');
    const label = attr(header, 'project-label');
    const group = header.closest(container);
    if (group && group.getAttribute('data-sidebar-project-container-id') !== 'project:' + id) return;
    // The project actions menu is the first button. Never rely on button order
    // or click the header itself (that would only toggle the project's rows).
    for (const button of header.querySelectorAll('button[type="button"][aria-label]')) {
      if (button.disabled || button.getAttribute('aria-disabled') === 'true' ||
          button.hasAttribute('aria-haspopup') || button.closest(projectSelector) !== header) continue;
      const name = button.getAttribute('aria-label');
      if (!name) continue;
      const props = propsWith(button, 'onStartNewThread');
      if (props) {
        if (props.group?.projectId === id && !props.newThreadDisabledReason &&
            props.newThreadLabel === name && typeof props.onStartNewThread === 'function') return button;
      } else if (label && (name === '在 ' + label + ' 中开始新聊天' || name === 'Start new chat in ' + label)) {
        return button;
      }
    }
  }

  function newTask(id) {
    for (const sidebar of document.querySelectorAll('[data-sidebar-navigation-root]')) {
      for (const header of sidebar.querySelectorAll(projectSelector)) {
        if (attr(header, 'project-id') !== id) continue;
        const button = newTaskButton(header);
        if (!button) continue;
        button.click();
        return true;
      }
    }
    return false;
  }

  // A collapsed section (notably Recents) can retain a stale snapshot even
  // after a task has finished. Prefer live rows, then rows in folded projects.
  function rowRank(row) {
    if (row.closest(collapsedSection)) return 0;
    return row.closest('[inert], [hidden], [aria-hidden="true"], [data-sidebar-collapsed="true"]') ? 1 : 2;
  }

  // Recents can freeze a creation placeholder before it gets a conversation ID.
  // Its sidebar key still identifies the live summary, even without a project row.
  function collapsedRunningState(row, id) {
    const host = attr(row, 'thread-host-id');
    const data = propsWith(row.closest(collapsedSection), 'data')?.data;
    const bindings = data?.history?.catalog?.catalogReader?.appScope?.node?.familyBindings;
    if (!host || !(bindings instanceof Map)) return 'running';

    // Inspect only subscribed snapshots for this key. Never trigger a catalog load.
    let idle;
    for (const family of bindings.values()) {
      if (!(family instanceof Map)) continue;
      const signal = family.get(id)?.value;
      const item = signal?.last;
      if (!signal?.subs || item?.kind !== 'local' || item.key !== id) continue;
      const summary = item.summary;
      if (summary?.hostId !== host || !summary.conversationId || !summary.threadRuntimeStatus) continue;
      if (summary.threadRuntimeStatus.type !== 'idle' || typeof summary.hasUnreadTurn !== 'boolean') return 'running';
      if (idle && (idle.conversationId !== summary.conversationId || idle.hasUnreadTurn !== summary.hasUnreadTurn)) {
        return 'running';
      }
      idle = summary;
    }
    if (!idle) return 'running';
    return idle.hasUnreadTurn ? 'review' : undefined;
  }

  // Re-resolve on click so a re-render or a re-used sidebar row cannot open another thread.
  function openThread(id) {
    let target, bestRank = -1;
    for (const sidebar of document.querySelectorAll('[data-sidebar-navigation-root]')) {
      for (const row of sidebar.querySelectorAll(rowSelector)) {
        if (threadKey(row) !== id || row.getAttribute('aria-disabled') === 'true') continue;
        const button = row.querySelector('[data-interactive-row-button], [data-interactive-row-link]');
        if (button?.disabled || button?.getAttribute('aria-disabled') === 'true') continue;
        const rank = rowRank(row);
        if (rank > bestRank) {
          target = button || row;
          bestRank = rank;
        }
      }
    }
    target?.click();
  }

  for (const sidebar of sidebars) {
    for (const header of sidebar.querySelectorAll(projectSelector)) {
      const id = attr(header, 'project-id');
      if (!id) continue;
      const node = header.closest(container);
      const label = attr(header, 'project-label') || node?.getAttribute('aria-label') || id;
      const project = projects.get(id) || { id, label, tasks: [] };
      if (!project.newTask && newTaskButton(header)) project.newTask = () => newTask(id);
      if (projects.has(id)) continue;
      projects.set(id, project);
      const group = propsWith(node, 'group')?.group;
      if (!group || group.projectId !== id) continue;
      if (Array.isArray(group.threadKeys)) {
        for (const key of group.threadKeys) projectByKey.set(key, project);
      }
      const roots = Array.isArray(group.rootPaths) ? group.rootPaths : [];
      for (const path of [group.path, ...roots]) {
        if (!path) continue;
        const previous = projectByPath.get(path);
        projectByPath.set(path, previous === undefined || previous === project ? project : null);
      }
    }
  }

  const ungrouped = { id: 'ringside:ungrouped', label: '未分组', tasks: [] };
  const rows = [...sidebars].flatMap(sidebar => [...sidebar.querySelectorAll(rowSelector)]);
  for (const [id, copies] of Map.groupBy(rows, threadKey)) {
    if (!id || !copies.some(stateOf)) continue;
    let project, task, bestRank = -1;
    for (const row of copies) {
      // A hidden copy can still supply the project for a visible recent row.
      const list = row.closest('[data-app-action-sidebar-project-list-id]');
      const groupId = row.closest(container)?.getAttribute('data-sidebar-project-container-id');
      project = projects.get(attr(list, 'project-list-id') || groupId?.replace(/^project:/, '')) || project;
      const rank = rowRank(row);
      if (rank < bestRank) continue;
      const label = attr(row, 'thread-title') || row.querySelector('[data-thread-title]')?.textContent.trim();
      if (!label) continue;
      // No indicator on a newer copy means the task is already read.
      let state = stateOf(row);
      if (rank === 0 && state === 'running') state = collapsedRunningState(row, id);
      const active = attr(row, 'thread-active') === 'true' || row.getAttribute('aria-current') === 'page'
        || !!row.closest('[data-sidebar-active-conversation]');
      if (rank > bestRank) {
        bestRank = rank;
        task = { id, label, state, active, open: () => openThread(id) };
        project ??= inferProject(row, id);
      } else {
        task.active ||= active;
        if (priority.indexOf(state) > priority.indexOf(task.state)) task.state = state;
      }
    }
    if (task?.state) (project || ungrouped).tasks.push(task);
  }
  if (ungrouped.tasks.length) projects.set(ungrouped.id, ungrouped);
  return [...projects.values()];
}

// The macOS context menu is native. Add to this row's next menu model before
// Codex serializes it, leaving the system bridge and the built-in Pin action alone.
function prepareRingsideProjectMenu(target, actionFor) {
  const row = target?.closest?.('[data-app-action-sidebar-project-row]');
  if (!row?.closest('[data-sidebar-navigation-root]')) return;
  const id = row.getAttribute('data-app-action-sidebar-project-id');
  if (!id) return;
  const fiberKey = Object.keys(row).find(key => key.startsWith('__reactFiber$'));
  for (let f = row[fiberKey], depth = 0; f && depth < 20; f = f.return, depth++) {
    if (f.memoizedProps?.group?.projectId !== id) continue;
    for (let hook = f.memoizedState, i = 0; hook && i < 100; hook = hook.next, i++) {
      const owner = hook.memoizedState?.current;
      if (typeof owner?.prepareContextMenu !== 'function' || typeof owner.getContextMenuItems !== 'function') continue;
      if (!Object.getOwnPropertyDescriptor(owner, 'getContextMenuItems')?.writable) continue;
      const original = owner.getContextMenuItems;
      function restore() {
        if (owner.getContextMenuItems === withPin) owner.getContextMenuItems = original;
      }
      function withPin(...args) {
        restore();
        const items = original.apply(this, args);
        if (!Array.isArray(items) || !row.isConnected || row.getAttribute('data-app-action-sidebar-project-id') !== id) return items;
        const index = items.findIndex(item => item.id === 'pin-project' || item.id === 'unpin-project');
        if (index < 0 || !items.some(item => item.id === 'edit-project')) return items;
        const action = actionFor(id);
        return items.toSpliced(index + 1, 0, {
          id: 'ringside-bottom-pin',
          message: { id: action.pinned ? 'ringside.unpinFromBar' : 'ringside.pinToBar', defaultMessage: action.label },
          icon: items[index].icon, onSelect: action.select
        });
      }
      owner.getContextMenuItems = withPin;
      return restore;
    }
  }
}

// Re-query on every attempt: opening a draft may remount the sidebar. A folded
// project's own header is a target, but a folded sidebar or section is not.
function locateRingsideProject(id, attempt = 0) {
  if (!id) return null;
  let offscreen = null;
  for (const row of document.querySelectorAll('[data-sidebar-navigation-root] [data-app-action-sidebar-project-row]')) {
    if (row.getAttribute('data-app-action-sidebar-project-id') !== id) continue;
    const group = row.closest('[role="listitem"][data-sidebar-project-container-id]');
    if (group && group.getAttribute('data-sidebar-project-container-id') !== 'project:' + id) continue;
    if (row.closest('[inert], [hidden], [aria-hidden="true"], [data-sidebar-collapsed="true"], [data-app-action-sidebar-section-collapsed="true"]') ||
        row.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) === false) continue;
    const list = row.closest('[data-app-action-sidebar-scroll]') || row.closest('[data-sidebar-navigation-root]');
    const viewport = list.getBoundingClientRect();
    const rect = row.getBoundingClientRect();
    const top = Math.max(0, viewport.top);
    const bottom = Math.min(innerHeight, viewport.bottom);
    if (!rect.height || top >= bottom ||
        Math.max(0, viewport.left, rect.left) >= Math.min(innerWidth, viewport.right, rect.right)) continue;
    if (rect.top < bottom && rect.bottom > top) return row;
    if (list.scrollHeight > list.clientHeight) offscreen ??= row;
  }
  return offscreen;
}
