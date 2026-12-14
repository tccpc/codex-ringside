// Shared by the editor and the agent. Allow one quick replacement after a
// cancellation or completion, then replenish one request every four seconds.
function createRingsideReviewBudget() {
  const interval = 4000;
  let reservedUntil = 0;

  function wait(now, busy = false) {
    const available = busy ? reservedUntil : reservedUntil - interval;
    return Math.max(0, available - now);
  }

  function take(now, busy = false) {
    if (wait(now, busy)) return false;
    reservedUntil = Math.max(reservedUntil, now) + interval;
    return true;
  }

  return { wait, take };
}

if (typeof window === 'undefined' && typeof module !== 'undefined') {
  module.exports = { createRingsideReviewBudget };
}
