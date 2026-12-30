// Shared by the local reader and the injected picker.
function ringsideRateGroup(model, tier) {
  const speed = tier === 'priority' ? 'fast' : tier == null || tier === 'default' ? 'standard' : tier;
  return JSON.stringify([model, speed]);
}
if (typeof window === 'undefined' && typeof module !== 'undefined') module.exports = { ringsideRateGroup };
