// Local mode stays in the renderer. Only an explicitly selected judge gets an excerpt.
function installRingsideAutoEffort(recommend, settings) {
  const KEY = '__ringsideAutoEffort';
  const VERSION = 10;
  if (window[KEY]?.version === VERSION) return;
  window[KEY]?.destroy?.();

  const ROOT = '[data-codex-composer-root]';
  const EDITOR = '[data-codex-composer="true"][contenteditable="true"]';
  const PICKER = 'button[data-composer-navigation-target="reasoning"][data-selected-reasoning-effort]';
  const LOCAL_DELAY_MS = 16;
  const REVIEW_PAUSE_MS = 450;
  const PICKER_RETRIES_MS = [40, 80, 150, 300, 450];
  const RETRIES = PICKER_RETRIES_MS.length;
  const LEVELS = ['low', 'medium', 'high', 'xhigh', 'max', 'ultra'];
  const automatic = new WeakMap();
  const pendingUltra = new WeakMap();
  const declinedUltra = new WeakSet();
  const reviewBudget = createRingsideReviewBudget();
  let events, pending, timer, composing;
  let prefs, judgeTimer, request;
  let results = new WeakMap();

  function speedId(value) {
    if (value === 'priority') return 'fast';
    return !value || value === 'default' || value === 'standard' ? null : value;
  }

  function pendingBadge(button) {
    const badge = document.createElement('span');
    badge.id = 'ringside-judging';
    badge.setAttribute('role', 'status');
    badge.textContent = '可直接发送 · 模型复核中';
    badge.style.cssText = 'position:fixed;z-index:2147482999;pointer-events:none;padding:5px 10px;border-radius:10px;' +
      'background:var(--color-surface-elevated-secondary,#303630);color:var(--color-text-primary,#fff);' +
      'box-shadow:0 2px 10px #0002;font:12px/1.4 -apple-system,sans-serif';
    document.body.append(badge);
    const rect = button.getBoundingClientRect();
    badge.style.left = Math.max(6, Math.min(innerWidth - badge.offsetWidth - 6, rect.right - badge.offsetWidth)) + 'px';
    badge.style.top = (rect.bottom + badge.offsetHeight + 12 < innerHeight
      ? rect.bottom + 6 : Math.max(6, rect.top - badge.offsetHeight - 6)) + 'px';
    return badge;
  }

  function cancelJudge() {
    clearTimeout(judgeTimer);
    if (!request) return;
    const { id, badge, draftKey } = request;
    badge.remove();
    results.delete(draftKey);
    request = null;
    try { window.__codexRingsideJudgeEffort?.(JSON.stringify({ id, cancel: true })); } catch {}
    settings.setEffortStatus('');
  }

  function resetJudgments() {
    cancelJudge();
    clearTimeout(timer);
    pending = null;
    results = new WeakMap();
  }

  function receive({ id, effort }) {
    if (!request || id !== request.id) return;
    const { editor, root, draftKey, entry, badge } = request;
    badge.remove();
    request = null;
    clearTimeout(judgeTimer);
    if (home(editor) !== root || results.get(draftKey) !== entry) {
      settings.setEffortStatus('');
      return;
    }
    entry.effort = LEVELS.includes(effort) ? effort : null;
    settings.setEffortStatus(entry.effort ? '判断完成' : '判断未完成，已使用本机规则。');
    // Resolve the picker again. The user may have edited, switched models or
    // chosen an effort manually while the model was thinking.
    if (entry.effort) choose(editor, RETRIES, 'reply').catch(() => {});
  }

  function excerptOf(text) {
    return text.length > 4096 ? text.slice(0, 2047) + '…' + text.slice(-2048) : text;
  }

  function judgeDraft(editor, root, draftKey, button, text, phase) {
    const judge = prefs.effortJudge;
    if (!judge || !settings.hasEffortModel(judge) || typeof window.__codexRingsideJudgeEffort !== 'function') return;
    const excerpt = excerptOf(text);
    const previous = results.get(draftKey);
    if (previous?.text === excerpt) return previous.effort;
    if (phase === 'edit') {
      // Read again after the pause. Never send just because a setting changed.
      const delay = Math.max(REVIEW_PAUSE_MS, reviewBudget.wait(Date.now()) + 100);
      const review = { draftKey, excerpt };
      judgeTimer = setTimeout(() => choose(editor, RETRIES, 'ask', review).catch(() => {}), delay);
    } else if (phase === 'ask' && document.activeElement === editor && !document.hidden) {
      if (!reviewBudget.take(Date.now())) return;
      cancelJudge();
      const id = crypto.getRandomValues(new Uint32Array(4)).join('-');
      const entry = { text: excerpt };
      results.set(draftKey, entry);
      request = { id, editor, root, draftKey, entry, badge: pendingBadge(button) };
      settings.setEffortStatus('正在后台复核，可直接发送。');
      judgeTimer = setTimeout(() => receive({ id, effort: null }), 18000);
      try {
        window.__codexRingsideJudgeEffort(JSON.stringify({ id, model: judge, text: excerpt }));
      } catch {
        receive({ id, effort: null });
      }
    }
  }

  // The DOM can point to the previous React tree. Never call a stale handler
  // after navigation, or use a picker from a different composer.
  function currentFiber(button) {
    let fiber = button[Object.keys(button).find(key => key.startsWith('__reactFiber$'))];
    let top = fiber;
    while (top?.return) top = top.return;
    if (top?.stateNode?.current && top.stateNode.current !== top) fiber = fiber.alternate;
    return fiber;
  }

  function draftPicker(button, root) {
    let picker;
    for (let f = currentFiber(button); f && f.stateNode !== root; f = f.return) {
      const props = f.memoizedProps;
      if (props?.onSelectModel && Array.isArray(props.powerSelections)) picker = props;
      if (!picker || !props || !Object.hasOwn(props, 'conversationId')) continue;
      if (props.conversationId != null || props.home?.modelSettingsSource === 'tpp') return;

      // The menu's onSelectModel can persist a new default. Its owner also
      // has the draft-aware API. Locate both hooks by shape, never by index.
      const entries = f.updateQueue?.memoCache?.data?.flat();
      const draft = entries?.find(item => item?.isNewThreadDraft === true && typeof item.updateDraftSettings === 'function');
      const selection = entries?.find(item => item?.modelSelection && item.conversationId === null)?.modelSelection;
      if (!draft?.draftSettings || typeof selection?.selectComposerModelAndReasoningEffort !== 'function') continue;
      const { modelSettings } = selection;
      if (!modelSettings || modelSettings.isLoading || !picker.model || modelSettings.model !== picker.model ||
          modelSettings.reasoningEffort !== picker.reasoningEffort ||
          picker.reasoningEffort !== button.dataset.selectedReasoningEffort) return;
      // The host memoizes this callback by draft ID. The settings object
      // changes with every selection and the editor can outlive a draft.
      return { picker, selection, draft: draft.draftSettings, draftKey: draft.updateDraftSettings, entries };
    }
  }

  function home(editor) {
    if (!editor?.matches?.(EDITOR)) return;
    const root = editor.closest(ROOT);
    if (root?.isConnected && root.dataset.composerPlacement === 'home' &&
        !editor.closest('[inert],[hidden],[aria-hidden="true"],[data-app-shell-active-page="false"]')) return root;
  }

  async function choose(editor, attempt, phase, review) {
    const root = home(editor);
    if (!root || editor === composing || !editor.checkVisibility()) return;
    // A newly mounted editor can receive a paste before its model list loads.
    function retry() {
      if (attempt < RETRIES && editor === document.activeElement) schedule(editor, phase, attempt + 1);
    }
    const buttons = root.querySelectorAll(PICKER);
    const button = buttons[0];
    if (!button || button.disabled || button.getAttribute('aria-disabled') === 'true') return retry();
    if (buttons.length !== 1 || button.closest(ROOT) !== root || button.getAttribute('aria-expanded') === 'true') return;
    const context = draftPicker(button, root);
    if (!context) return retry();
    const { picker, selection, draft, draftKey, entries } = context;
    if (pendingUltra.has(draftKey)) {
      // Remember an edit, not the draft text. Never start another prompt.
      if (phase === 'edit' || phase === 'restore') pendingUltra.set(draftKey, true);
      return;
    }
    const { model, reasoningEffort: current } = picker;
    if (picker.open || picker.lockedModelSlug === model || picker.daybreak?.isSaving ||
        picker.modelOptions?.some(option => option.model?.model === model && option.disabledReason != null)) return;
    if (picker.disabled || picker.reasoningEffortDisabled || picker.modelOptionsDisabled) return retry();

    // The host marks both automatic and manual changes as manually changed.
    // Continue only while the draft still has our own non-persistent selection.
    const last = automatic.get(draftKey);
    if (draft.isManuallyChanged && (draft.modelSettings || draft.serviceTier) &&
        (draft.modelSettingsPersistAsDefault !== false || last?.model !== model || last.effort !== current ||
         (last.tier !== undefined && speedId(last.tier) !== speedId(picker.selectedServiceTier)))) return;
    const text = editor.innerText.trim();
    if (!text) {
      results.delete(draftKey);
      return;
    }
    // The same editor may now contain a restored draft from another tab.
    if (review && (review.draftKey !== draftKey || review.excerpt !== excerptOf(text))) return;
    const explicit = explicitRingsideEffort(text);
    const fixed = prefs.effortMin === prefs.effortMax;
    // Classify before clamping. A high floor or an explicit effort is not
    // evidence of a hard task. A model switch must not change the fallback.
    const fallback = prefs.autoModel || prefs.autoSpeed ? 'medium' :
      picker.models?.find(item => item.model === model)?.defaultReasoningEffort;
    const local = recommend(text, fallback, null);
    // An unambiguous parallel task can trigger native confirmation. Avoid
    // a second model request that could undo that choice during the prompt.
    const localOnly = explicit || fixed || isRingsideSimpleMessage(text) || local === 'ultra';
    const judged = !localOnly && judgeDraft(editor, root, draftKey, button, text, phase);
    if (phase === 'reply' && !judged) return;
    const difficulty = judged ? recommend(text, fallback, null, judged) : local;
    const choice = ringsideTaskChoice({ picker, entries, prefs, levels: LEVELS,
      difficulty, desired: explicit || difficulty });
    if (!choice) return;
    const { model: target, effort, tier } = choice;
    const speedChanged = tier !== undefined && speedId(tier) !== speedId(picker.selectedServiceTier);
    if (target === model && effort === current && !speedChanged) return;
    const enteringUltra = effort === 'ultra' && current !== 'ultra';
    if (enteringUltra && declinedUltra.has(draftKey)) return;
    if (picker.onBeforeSelectModel?.(target) === false) return;
    // Never call the speed menu separately. Like the model menu, it can
    // persist an account-wide default. The same draft API accepts all three.
    const options = { persistAsDefault: false };
    if (tier !== undefined) options.serviceTier = tier;
    // The host may ask for confirmation before entering Ultra. Keep its
    // prompt in charge and never reopen a dismissed prompt for this draft.
    if (enteringUltra) pendingUltra.set(draftKey, false);
    automatic.set(draftKey, choice);
    let applied = false;
    try {
      applied = await selection.selectComposerModelAndReasoningEffort(target, effort, () => {}, options) !== false;
    } finally {
      if (enteringUltra) {
        const edited = pendingUltra.get(draftKey);
        pendingUltra.delete(draftKey);
        if (!applied) declinedUltra.add(draftKey);
        if (edited && events && !pending && home(editor) === root && draftPicker(button, root)?.draftKey === draftKey) {
          schedule(editor, 'restore');
        }
      }
      if (!applied && automatic.get(draftKey) === choice) automatic.set(draftKey, last);
    }
  }

  function flush(phaseOverride) {
    clearTimeout(timer);
    if (!pending) return;
    const { editor, attempt, phase } = pending;
    pending = null;
    // An incompatible client must never interrupt editing or sending.
    choose(editor, phaseOverride ? RETRIES : attempt, phaseOverride ?? phase).catch(() => {});
  }

  function schedule(editor, phase = 'edit', attempt = 0) {
    if (!home(editor) || editor === composing) return;
    // Formatting changes in the editor can repeat the same input. Preserve a
    // running classification when the exact excerpt to review is unchanged.
    if (request?.editor === editor && request.entry.text === excerptOf(editor.innerText.trim())) return;
    cancelJudge();
    // Coalesce the current frame without postponing selection on every key.
    if (pending?.editor === editor && !pending.attempt && !attempt) {
      if (phase === 'edit') pending.phase = phase;
      return;
    }
    clearTimeout(timer);
    pending = { editor, phase, attempt };
    timer = setTimeout(flush, PICKER_RETRIES_MS[attempt - 1] ?? LOCAL_DELAY_MS);
  }

  // ProseMirror can insert pasted or dictated text without an input event.
  // Observe only new-task editors, never an entire window or chat history.
  const changes = new MutationObserver(records => {
    const target = records.at(-1).target;
    const element = target instanceof Element ? target : target.parentElement;
    const editor = element?.closest(EDITOR);
    // Host restoration and DOM-only dictation can update local effort. Only
    // user input, paste or IME completion should authorize a model request.
    if (editor !== pending?.editor) schedule(editor, 'restore');
  });
  function watch(editor, phase = 'focus') {
    if (!editor?.matches?.(EDITOR)) return;
    cancelJudge();
    changes.disconnect();
    clearTimeout(timer);
    pending = null;
    if (!home(editor)) return;
    changes.observe(editor, { childList: true, characterData: true, subtree: true });
    // Focusing a saved draft can restore the local choice. Only an edit
    // may schedule an outbound model request.
    schedule(editor, phase);
  }

  function configure(enabled, next) {
    if (!!events === enabled && (!enabled || Object.keys(next).every(key => prefs[key] === next[key]))) return;
    resetJudgments();
    prefs = next;
    if (!enabled) {
      events.abort();
      events = composing = null;
      changes.disconnect();
      return;
    }
    if (events) return watch(document.activeElement);
    events = new AbortController();
    const on = (type, handler) => document.addEventListener(type, handler, { capture: true, signal: events.signal });
    on('focusin', event => watch(event.target));
    on('paste', event => watch(event.target, 'edit'));
    on('input', event => { if (!event.isComposing) schedule(event.target); });
    on('compositionstart', event => {
      if (home(event.target)) {
        composing = event.target;
        cancelJudge();
      }
    });
    on('compositionend', event => {
      composing = null;
      schedule(event.target);
    });
    // Flush pending edits on a quick send. Never cancel or replay the action.
    on('keydown', event => {
      if (event.key !== 'Enter' || event.isComposing || event.shiftKey || !home(event.target)) return;
      cancelJudge();
      if (event.target === pending?.editor) flush('send');
    });
    on('pointerdown', event => {
      if (event.target.closest(ROOT) && !event.target.closest(EDITOR)) {
        cancelJudge();
        if (pending && home(pending.editor)?.contains(event.target) && !event.target.closest(PICKER)) flush('send');
      }
    });
    watch(document.activeElement);
  }

  window[KEY] = {
    version: VERSION,
    configure,
    receive,
    resetJudgments,
    destroy() {
      configure(false);
      delete window[KEY];
    }
  };
  configure(settings.getAutoEffort(), settings.getEffortSettings());
}
