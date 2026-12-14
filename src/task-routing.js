// The shortcut bar and automatic routing share the native availability checks.
// Only automatic routing applies the user's difficulty range and model bounds.
function ringsidePickerCatalog(picker, entries, levels) {
  const { model, powerSelections } = picker;
  const visible = entries.find(value => value instanceof Set && value.size &&
    [...value].every(id => levels.includes(id) || ['none', 'minimal', 'persistent'].includes(id)));

  function candidate(target) {
    if (target === model) return picker.models?.find(item => item.model === model);
    if (!target || !/^gpt-[a-z0-9][a-z0-9._-]*$/i.test(target) ||
        /cyber|daybreak/i.test(target) || /cyber|daybreak/i.test(model) ||
        picker.daybreak?.enabled || picker.lockedModelSlug === target || picker.hiddenModelIds?.includes(target) ||
        typeof picker.onBeforeSelectModel !== 'function' ||
        entries.some(item => item?.isAeon || item?.isModelLocked)) return;
    const option = picker.modelOptions?.find(option => option.model?.model === target);
    if (!option || option.disabledReason != null || option.model.hidden || option.disabled || option.isLocked) return;
    const policy = entries.find(item => typeof item?.isAutoReviewRequiredForModel === 'function');
    if (policy?.configData?.isConfigDataPending || policy?.isAutoReviewRequiredForModel(target) ||
        policy?.isAutoReviewRequiredForSelectedModel) return;
    return option.model;
  }

  function supported(info) {
    if (!info) return [];
    return levels.filter(level => {
      if (!info.supportedReasoningEfforts?.some(option => option.reasoningEffort === level)) return false;
      const preset = powerSelections.find(item => item.model === info.model && item.reasoningEffort === level);
      if (preset?.isLocked || preset?.isCurrentOnly || preset?.disabled || preset?.disabledReason != null) return false;
      if (visible) return visible.has(level);
      // Max and Ultra have separate visibility settings. Without those
      // settings, another model's slider cannot establish eligibility.
      if (level === 'max' || level === 'ultra') return !!preset;
      // Model-specific sliders list only the current model. A target need
      // not be on that slider, but the effort must be a selectable level.
      return !!preset || (info.model !== model && powerSelections.some(item =>
        item.reasoningEffort === level && !item.isLocked && !item.isCurrentOnly));
    });
  }

  return { candidate, supported };
}

// Choose a draft-local execution model and speed. The judge can only suggest
// difficulty. All model IDs, tier permissions and effort bounds come from the
// user's settings and the live native picker.
function ringsideTaskChoice({ picker, entries, prefs, levels, difficulty, desired }) {
  const { model } = picker;
  const group = difficulty === 'low' ? 'simple' : difficulty === 'medium' ? 'regular' : 'complex';
  const bounded = prefs.autoModel && (prefs.modelMin || prefs.modelMax);
  const targets = prefs.autoModel
    ? ringsideModelCandidates(prefs[group + 'Model'], prefs.modelMin, prefs.modelMax) : [];
  // Without bounds keep the existing fallback to the current model. With
  // bounds it can only be used if the interval itself includes it.
  if (!bounded && !targets.includes(model)) targets.push(model);
  const range = levels.slice(levels.indexOf(prefs.effortMin), levels.indexOf(prefs.effortMax) + 1);
  const speed = entries.find(item => item?.serviceTierSettings && item.serviceTierAccess);
  const { candidate, supported } = ringsidePickerCatalog(picker, entries, levels);
  let info, options = [];
  for (const target of targets) {
    info = candidate(target);
    // Never promote an unavailable single-agent effort to Ultra by proximity.
    options = supported(info).filter(level => range.includes(level) &&
      (level !== 'ultra' || desired === 'ultra' || prefs.effortMin === 'ultra'));
    if (options.length) break;
  }
  if (!options.length) return null;
  const distance = level => Math.abs(levels.indexOf(level) - levels.indexOf(desired));
  const effort = options.reduce((best, level) => distance(level) < distance(best) ? level : best);

  function serviceTier() {
    // Omission preserves the native preference. null explicitly selects Standard.
    if (!prefs.autoSpeed || !speed || speed.hasManagedNewThreadServiceTier ||
        picker.serviceTierOptionsLoading || speed.serviceTierSettings.isLoading ||
        speed.serviceTierSettings.pendingServiceTier != null) return;
    const offered = id => info.serviceTiers?.some(tier => tier.id === id) &&
      (info.model !== model || speed.serviceTierSettings.availableOptions?.some(option => option.value === id));
    if (group === 'complex' && prefs.allowUltrafast && speed.serviceTierAccess.ultrafast === true &&
        offered('ultrafast')) return 'ultrafast';
    if (group !== 'simple' && prefs.allowFast && speed.serviceTierAccess.fast === true) {
      if (offered('priority')) return 'priority';
      if (offered('fast')) return 'fast';
    }
    return null;
  }

  return { model: info.model, effort, tier: serviceTier() };
}
