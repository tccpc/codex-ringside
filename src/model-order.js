// Ringside's ordering for execution bounds, not a benchmark or a catalog index.
// Use stable IDs so sorting the judge menu or switching accounts cannot move a cap.
const RINGSIDE_MODEL_ORDER = Object.freeze([
  'gpt-5.6-luna', 'gpt-6-luna', 'gpt-6.1-terra',
  'gpt-6-sol', 'gpt-6.1-sol', 'gpt-6.2-sol',
  'gpt-6-astra', 'gpt-6.2-astra', 'gpt-6.3-astra'
]);

// Cover gaps in the account or picker catalog without crossing either bound.
// Stable sort prefers the lower model when two are equally close.
function ringsideModelCandidates(preferred, min, max) {
  if (!min && !max) return [preferred];
  const order = RINGSIDE_MODEL_ORDER;
  const lo = min ? order.indexOf(min) : 0;
  const hi = max ? order.indexOf(max) : order.length - 1;
  if (lo < 0 || hi < lo) return [];
  const rank = order.indexOf(preferred);
  const distance = id => Math.abs(order.indexOf(id) - rank);
  return order.slice(lo, hi + 1).sort((a, b) => distance(a) - distance(b));
}

if (typeof window === 'undefined' && typeof module !== 'undefined') {
  module.exports = { RINGSIDE_MODEL_ORDER, ringsideModelCandidates };
}
