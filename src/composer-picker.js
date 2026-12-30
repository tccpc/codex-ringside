// The DOM can refer to the previous React tree. Resolve the current owner and
// its selection API again on every action, including after a tab switch.
const RINGSIDE_COMPOSER = '[data-codex-composer-root]';
const RINGSIDE_MODEL_BUTTON = 'button[data-composer-navigation-target="reasoning"]';
const RINGSIDE_PICKER = RINGSIDE_MODEL_BUTTON + '[data-selected-reasoning-effort]';
const RINGSIDE_LEVELS = ['low', 'medium', 'high', 'xhigh', 'max', 'ultra'];

function ringsideModelSelection(entries, conversationId) {
  // A scoped wrapper is authoritative, even if it belongs to a previous tab.
  const wrapped = entries.filter(item => item != null && Object.hasOwn(item, 'modelSelection'));
  if (wrapped.length) return wrapped.find(item => item.conversationId === conversationId)?.modelSelection;

  // Newer composers cache the API directly, often in several slots. Only
  // accept one distinct API on this owner and reject conflicting scope data.
  let selection;
  for (const item of entries) {
    const direct = typeof item?.selectComposerModelAndReasoningEffort === 'function';
    if ((direct || typeof item?.isNewThreadDraft === 'boolean') && Object.hasOwn(item, 'conversationId') &&
        (item.conversationId ?? null) !== conversationId) return;
    if (!direct) continue;
    if (selection && selection !== item) return;
    selection = item;
  }
  return selection;
}

function ringsideComposerPicker(button, root, { identityOnly = false } = {}) {
  if (!button.isConnected || button.closest(RINGSIDE_COMPOSER) !== root) return;
  const home = root.dataset.composerPlacement === 'home';
  if (!home && root.dataset.composerPlacement !== 'thread') return;
  let fiber = button[Object.keys(button).find(key => key.startsWith('__reactFiber$'))];
  let top = fiber;
  while (top?.return) top = top.return;
  if (top?.stateNode?.current && top.stateNode.current !== top) fiber = fiber.alternate;
  let picker;
  for (let f = fiber; f && f.stateNode !== root; f = f.return) {
    const props = f.memoizedProps;
    if (props?.onSelectModel && Array.isArray(props.powerSelections)) picker = props;
    if (!picker || !props || !Object.hasOwn(props, 'conversationId')) continue;
    const { conversationId } = props;
    if (props.home?.modelSettingsSource === 'tpp' ||
        (home ? conversationId != null : !conversationId)) return;

    // The owner remains identifiable while model settings reload on send.
    if (identityOnly) return { conversationId };

    // onSelectModel may persist an account default. The owner's API accepts
    // persistAsDefault: false for both a home draft and an existing thread.
    const entries = f.updateQueue?.memoCache?.data?.flat();
    if (!entries) continue;
    const selection = ringsideModelSelection(entries, conversationId ?? null);
    if (typeof selection?.selectComposerModelAndReasoningEffort !== 'function') continue;
    const draft = home && entries.find(item => item?.isNewThreadDraft === true &&
      typeof item.updateDraftSettings === 'function');
    if (home && !draft?.draftSettings) continue;
    const { modelSettings } = selection;
    if (!modelSettings || modelSettings.isLoading || !picker.model || modelSettings.model !== picker.model ||
        modelSettings.reasoningEffort !== picker.reasoningEffort ||
        picker.reasoningEffort !== button.dataset.selectedReasoningEffort) return;
    // The callback is stable per draft, even when an editor is reused.
    return { picker, selection, entries, conversationId,
      draft: draft?.draftSettings, draftKey: draft?.updateDraftSettings };
  }
}
