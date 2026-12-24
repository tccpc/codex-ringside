'use strict';

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const MAX_LAUNCH_AGE_MS = 8000;
const MAX_STARTUP_WAIT_MS = 30000;
const UPDATE_GAP_MS = 180000;
const SOFT_RESTART_GAP_MS = 60000;
const UPDATE_COOLDOWN_MS = 10000;
const UPDATE_BACKGROUND_GRACE_MS = 3000;
const UPDATE_IDLE_MS = 1000;
const QUIT_TIMEOUT_MS = 10000;

// Decides whether a freshly opened Codex may be swapped for one with the debugging port.
// All side effects go through `adapter`, so every guard below is testable without a real app.
class StartupController {
  constructor(adapter, {
    now = Date.now,
    sleep = delay,
    lastAttemptAt = 0,
    lastUpdateAttemptAt = 0,
    cooldownMs = 120000,
    updateCooldownMs = UPDATE_COOLDOWN_MS,
    allowClientRestart = true
  } = {}) {
    Object.assign(this, { adapter, now, sleep, lastAttemptAt, lastUpdateAttemptAt, cooldownMs, updateCooldownMs });
    this.allowClientRestart = allowClientRestart === true;
    this.seen = new Set();
    this.waiting = new Map();
    this.host = null;
    this.baselined = false;
    this.busy = false;
    this.stopped = false;
    this.pendingLaunch = false;
  }

  stop() {
    this.stopped = true;
  }

  remember(apps) {
    for (const app of apps) {
      this.seen.add(app.key);
      this.waiting.delete(app.key);
    }
  }

  isReplacement(app, previous) {
    if (!previous || app.key === previous.key || app.pid === previous.pid) return false;
    if (!(app.launchedAt > previous.launchedAt)) return false;
    if (!app.bundleID || app.bundleID !== previous.bundleID) return false;
    const gap = previous.goneAt === null ? 0 : this.now() - previous.goneAt;
    if (app.build && previous.build && app.build !== previous.build) {
      return gap >= 0 && gap <= UPDATE_GAP_MS;
    }
    // In-app soft restarts and pre-staged updates keep the on-disk CFBundleVersion.
    // Recover only when the previous instance was already running with a debug port.
    if (previous.debugPort !== null && app.build && previous.build && app.build === previous.build) {
      return gap >= 0 && gap <= SOFT_RESTART_GAP_MS;
    }
    return false;
  }

  // The updater replaces the bundle on disk before the old process necessarily exits.
  // Pin its build at first sight, keep it across brief process overlaps, and match the replacement.
  observeHost({ apps }) {
    const previous = this.host;
    if (previous && !apps.some(app => app.key === previous.key)) previous.goneAt ??= this.now();
    if (apps.length !== 1) return false;
    const [app] = apps;
    if (app.key !== previous?.key) {
      const { key, pid, launchedAt, bundleID, build, debugPort } = app;
      const desktopUpdate = this.isReplacement(app, previous);
      this.host = { key, pid, launchedAt, bundleID, build, debugPort, desktopUpdate, goneAt: null };
    } else {
      this.host.bundleID ??= app.bundleID;
      this.host.build ??= app.build;
      this.host.debugPort ??= app.debugPort;
      this.host.goneAt = null;
    }
    return this.host.desktopUpdate;
  }

  // The idle clock is system-wide. An update or soft restart can start while the user is
  // working in another app, or right after clicking an in-app restart button before the
  // replacement displays a foreground window. Once a foreground window is shown, any new
  // input cancels the handoff.
  untouched(snapshot, age, launch, canDiscountInput) {
    if (launch.desktopUpdate && snapshot.inputIdleMs >= 0 && Number.isInteger(snapshot.inputStamp)) {
      if (canDiscountInput) launch.earlyStamp = snapshot.inputStamp;
      if (launch.earlyStamp === snapshot.inputStamp) return true;
    }
    return snapshot.inputIdleMs >= age;
  }

  inCooldown(desktopUpdate) {
    const now = this.now();
    if (!this.lastAttemptAt) return false;
    if (!desktopUpdate) return now - this.lastAttemptAt < this.cooldownMs;
    if (now - this.lastAttemptAt < this.updateCooldownMs) return true;
    return Boolean(this.lastUpdateAttemptAt && now - this.lastUpdateAttemptAt < this.cooldownMs);
  }

  async waitForLaunch(app, snapshot, reason) {
    this.pendingLaunch = true;
    const launch = this.waiting.get(app.key);
    if (launch.reason === reason) return;
    launch.reason = reason;
    await this.adapter.record('waiting-for-launch', {
      reason, processKey: app.key, ageMs: this.now() - app.launchedAt,
      inputIdleMs: snapshot.inputIdleMs, desktopUpdate: launch.desktopUpdate
    });
  }

  async tick() {
    if (this.busy || this.stopped) return;
    this.busy = true;
    this.pendingLaunch = false;
    try {
      await this.evaluate();
    } catch (error) {
      await this.adapter.record('error', { message: error.message }).catch(() => {});
    } finally {
      this.busy = false;
    }
  }

  async evaluate() {
    const snapshot = await this.adapter.snapshot();
    if (!this.allowClientRestart) {
      this.seen = new Set(snapshot.apps.map(app => app.key));
      this.baselined = true;
      await this.adapter.record('observing', { existingApps: snapshot.apps.length });
      return;
    }
    const desktopUpdate = this.observeHost(snapshot);
    // Anything already running when we start is somebody's work session: never touch it.
    if (!this.baselined) {
      this.remember(snapshot.apps);
      this.baselined = true;
      await this.adapter.record('watching', { existingApps: snapshot.apps.length });
      return;
    }

    const live = new Set(snapshot.apps.map(app => app.key));
    for (const key of this.waiting.keys()) if (!live.has(key)) this.waiting.delete(key);
    const fresh = snapshot.apps.filter(app => !this.seen.has(app.key));
    if (this.seen.size > 256) this.seen = new Set([...this.seen].filter(key => live.has(key)));
    const candidates = [];
    for (const app of fresh) {
      if (app.argumentsKnown && app.debugPort !== null) {
        this.remember([app]);
        continue;
      }
      const age = this.now() - app.launchedAt;
      // Discover within eight seconds; a known, untouched launch can take longer after an update.
      const pending = this.waiting.get(app.key);
      const maxAge = pending ? MAX_STARTUP_WAIT_MS : MAX_LAUNCH_AGE_MS;
      const timely = age >= 0 && age <= maxAge;
      // Preserve window history even while two processes overlap. Unknown visibility
      // cannot establish that an input was received before the first window.
      const launch = pending ?? {};
      launch.desktopUpdate = Boolean(launch.desktopUpdate || desktopUpdate || this.isReplacement(app, this.host));
      const foregroundWindow = snapshot.frontmostPid === app.pid && app.onscreen !== false;
      const canDiscountInput = snapshot.frontmostPid > 0 && app.onscreen !== null
        && !launch.foregroundWindowSeen && !foregroundWindow;
      launch.foregroundWindowSeen ||= foregroundWindow;
      if (!timely || !this.untouched(snapshot, age, launch, canDiscountInput)) {
        this.remember([app]);
        await this.adapter.record('skipped-active-or-background', {
          reason: timely ? 'user-input' : 'launch-window-expired', processKey: app.key,
          ageMs: age, inputIdleMs: snapshot.inputIdleMs, desktopUpdate: launch.desktopUpdate
        });
        continue;
      }
      this.waiting.set(app.key, launch);
      candidates.push(app);
    }
    // Updaters can briefly overlap the exiting process with its replacement.
    if (snapshot.apps.length !== 1) {
      for (const app of candidates) await this.waitForLaunch(app, snapshot, 'multiple-instances');
      return;
    }
    const app = candidates[0];
    if (!app) return;
    // Give the replacement time to activate. An updater can also leave a new
    // instance in the background indefinitely. Never activate that instance.
    const launch = this.waiting.get(app.key);
    const isUpdate = Boolean(launch?.desktopUpdate || desktopUpdate);
    const backgroundUpdate = isUpdate && !launch.foregroundWindowSeen
      && snapshot.frontmostPid > 0 && snapshot.frontmostPid !== app.pid
      && this.now() - app.launchedAt >= UPDATE_BACKGROUND_GRACE_MS;
    if (!app.argumentsKnown || !app.finishedLaunching || (snapshot.frontmostPid !== app.pid && !backgroundUpdate)) {
      await this.waitForLaunch(app, snapshot, !app.argumentsKnown ? 'arguments-unavailable'
        : !app.finishedLaunching ? 'still-launching' : 'background');
      return;
    }
    if (isUpdate && !backgroundUpdate && snapshot.inputIdleMs < UPDATE_IDLE_MS) {
      await this.waitForLaunch(app, snapshot, 'waiting-for-idle');
      return;
    }
    if (this.inCooldown(isUpdate)) {
      this.remember([app]);
      await this.adapter.record('skipped-cooldown', { desktopUpdate: isUpdate });
      return;
    }
    if (await this.adapter.portInUse()) {
      await this.waitForLaunch(app, snapshot, 'port-in-use');
      return;
    }
    // Remember attempted and rejected processes, so a running window is never revisited later.
    this.remember([app]);
    await this.handoff(app, snapshot, isUpdate);
  }

  async handoff(app, snapshot, desktopUpdate) {
    if (this.stopped) return;
    // The receipt must be durable before quitting, so a crash here cannot become a restart loop.
    const attemptedAt = this.now();
    this.lastAttemptAt = attemptedAt;
    if (desktopUpdate) this.lastUpdateAttemptAt = attemptedAt;
    const attemptDetails = { lastAttemptAt: this.lastAttemptAt, processKey: app.key, desktopUpdate };
    if (this.lastUpdateAttemptAt) attemptDetails.lastUpdateAttemptAt = this.lastUpdateAttemptAt;
    await this.adapter.record('attempt', attemptDetails);
    if (this.stopped) return;

    const quit = await this.adapter.quit(app, snapshot.inputStamp, snapshot.frontmostPid);
    if (!quit.accepted) {
      await this.adapter.record('quit-refused', { desktopUpdate, reason: quit.reason });
      return;
    }

    const absent = await this.waitForExit(app, desktopUpdate);
    if (!absent) return;

    await this.sleep(250);
    const beforeLaunch = await this.adapter.snapshot();
    if (this.stopped || beforeLaunch.apps.length) {
      this.remember(beforeLaunch.apps);
      await this.adapter.record('reopen-canceled', { desktopUpdate });
      return;
    }

    // Past a successful quit, input only suppresses focus; the app itself is always reopened.
    const opened = await this.adapter.launch();
    if (!opened.launched) {
      await this.adapter.record('launch-failed', { desktopUpdate });
      return;
    }
    if (opened.key) this.seen.add(opened.key);
    if (this.stopped) return;

    const beforeShow = await this.adapter.snapshot();
    this.observeHost(beforeShow);
    this.remember(beforeShow.apps);
    const undisturbed = snapshot.frontmostPid === app.pid
      && absent.inputStamp === snapshot.inputStamp
      && beforeLaunch.inputStamp === snapshot.inputStamp
      && beforeShow.inputStamp === snapshot.inputStamp
      && beforeShow.frontmostPid === beforeLaunch.frontmostPid
      && !beforeShow.apps.some(current => current.key !== opened.key);
    const shown = undisturbed && !this.stopped
      ? await this.adapter.show(opened, snapshot.inputStamp, beforeLaunch.frontmostPid)
      : { shown: false };
    await this.adapter.record('reopened', { shown: !!shown.shown, processKey: opened.key, desktopUpdate });
  }

  async waitForExit(app, desktopUpdate) {
    const deadline = this.now() + QUIT_TIMEOUT_MS;
    while (!this.stopped && this.now() < deadline) {
      await this.sleep(200);
      const current = await this.adapter.snapshot();
      if (current.apps.some(other => other.key !== app.key)) {
        this.remember(current.apps);
        await this.adapter.record('another-instance-started', { desktopUpdate });
        return null;
      }
      if (current.apps.length === 0) return current;
    }
    if (!this.stopped) await this.adapter.record('quit-timeout', { desktopUpdate });
    return null;
  }
}

module.exports = { StartupController };
