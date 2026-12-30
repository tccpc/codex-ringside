'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { AppServerClient } = require('./app-server.cjs');
const { BackgroundStore, createPanelReceiver, readScreens } = require('./background.cjs');
const { CDP_PORT, RendererInjector } = require('./cdp.cjs');
const { createEffortService } = require('./effort-service.cjs');
const { formatUsage, unavailable } = require('./limits.cjs');
const { createResetForecastService } = require('./reset-forecast.cjs');
const { authFile, resolveCodexBin } = require('./resolve.cjs');
const { createUsageReader } = require('./usage.cjs');
const { createMeter } = require('./throughput.cjs');
const { version } = require('../package.json');

const SCAN_MS = 5000;
const POLL_MS = 60000;

const log = message => process.stdout.write(`[${new Date().toISOString()}] ${message}\n`);

// Only the timestamp is read. Account switchers such as Cockpit Tools rewrite this file.
function authStamp() {
  try {
    return fs.statSync(authFile()).mtimeMs;
  } catch {
    return null;
  }
}

function createPanelHandler(background) {
  const receive = createPanelReceiver(background);
  return async (text, notify) => {
    try {
      const message = JSON.parse(text);
      if (!await receive(message)) return null;
      const next = await background.rebuild();
      // An identical image won't trigger apply(), so finish the picker explicitly.
      if (!next && message?.upload?.done) await notify(null);
      return next;
    } catch (error) {
      await notify(error.message);
      return null;
    }
  };
}

async function runAgent({ appPath, root, signal, onQuickScan }) {
  let requestRescan = () => {};
  const injector = new RendererInjector({ port: CDP_PORT, onInvalidate: () => requestRescan([50, 600]) });
  injector.currentValue = { rings: [], message: '正在读取 Codex 剩余额度' };
  const background = new BackgroundStore({ root, readScreens: () => readScreens(root, appPath) });
  const forecast = createResetForecastService({
    onUpdate: snapshot => injector.updateForecast(snapshot).catch(() => {}),
    log
  });
  const syncForecastConfig = () => forecast.configure({
    enabled: background.config.resetForecast !== false,
    threshold: background.config.resetForecastThreshold ?? 40
  });
  syncForecastConfig();
  const effort = createEffortService({
    config: () => seenAuth === authStamp() ? background.config : {},
    publish: models => injector.setEffortModels(models)
  });
  injector.effortService = effort;
  const handlePanelMessage = createPanelHandler(background);
  let backgroundWork = Promise.resolve();
  let client = null;
  let reading = false;
  let nextRead = 0;
  let failures = 0;
  let connected = false;
  let seenAuth = authStamp();
  const showMeter = () => background.config.throughput === true && background.config.quickPicker !== false;
  const meter = createMeter(path.dirname(authFile()), injector, () =>
    !signal.aborted && showMeter() && seenAuth === authStamp(), () => seenAuth, root);
  let meterEnabled = showMeter();
  let ticking = false;
  let queuedTick = false;
  const quickTimers = new Set();
  const clearQuickTimers = () => {
    for (const id of quickTimers) clearTimeout(id);
    quickTimers.clear();
  };

  const dropClient = (loginChanged = false) => {
    if (client || loginChanged) meter.reset(undefined, loginChanged);
    effort.reset();
    const old = client;
    client = null;
    injector.onReadUsage = null;
    old?.stop();
  };
  const showUnavailable = () => injector.update(unavailable(injector.currentValue)).catch(() => {});

  async function scan() {
    try {
      await injector.scan();
      if (!connected && injector.sessions.size > 0) log('connected to Codex window');
      connected = injector.sessions.size > 0;
    } catch {
      connected = false;
      injector.clearSessions();
    }
    // No window to draw on means nothing to read: stop the app-server until Codex is back.
    if (injector.sessions.size === 0) {
      dropClient();
      nextRead = 0;
      injector.currentValue = unavailable(injector.currentValue);
    }
  }

  function checkAccount() {
    const stamp = authStamp();
    if (stamp === seenAuth) return;
    seenAuth = stamp;
    log('account file changed, reconnecting');
    dropClient(true);
    showUnavailable();
    nextRead = 0;
  }

  function createClient() {
    const current = new AppServerClient({ command: resolveCodexBin(appPath), version });
    let readDetails;
    let accountId;
    injector.onReadUsage = async (stamp, reply) => {
      const value = injector.currentValue;
      if (!readDetails || !current.rateLimits || value.stale || stamp !== String(value.updatedAt)) return;
      const report = await readDetails(current.rateLimits, value.updatedAt).catch(() => null);
      if (client === current && value === injector.currentValue && seenAuth === authStamp()) await reply(report);
    };
    current.on('rate-limits', data => {
      if (client !== current) return;
      if (!readDetails || data?.accountId !== accountId) {
        if (readDetails) {
          effort.reset();
          showUnavailable();
        }
        accountId = data?.accountId;
        meter.reset(accountId ?? null);
        readDetails = createUsageReader(path.dirname(authFile()));
      }
      effort.sync(current);
      injector.update({ ...formatUsage(data), updatedAt: Date.now(), stale: false }).catch(() => {});
    });
    current.on('server-exit', () => {
      if (client !== current) return;
      dropClient();
      nextRead = Date.now() + 10000;
      showUnavailable();
    });
    return current;
  }

  async function readUsage() {
    if (reading || Date.now() < nextRead || injector.sessions.size === 0) return;
    reading = true;
    try {
      if (client) {
        await client.refresh();
      } else {
        client = createClient();
        await client.start();
      }
      failures = 0;
      if (client) nextRead = Date.now() + POLL_MS;
    } catch {
      dropClient();
      failures++;
      nextRead = Date.now() + Math.min(POLL_MS, 10000 * failures);
      await showUnavailable();
    } finally {
      reading = false;
    }
  }

  // One job at a time: a panel change and a scan must not convert or prune images together.
  function queueBackground(job) {
    backgroundWork = backgroundWork
      .then(job)
      .then(next => {
        if (!next) return;
        const nextMeter = showMeter();
        if (nextMeter !== meterEnabled) {
          meterEnabled = nextMeter;
          meter.syncVisibility();
        }
        syncForecastConfig();
        if (client?.rateLimits) effort.sync(client);
        return injector.setBackground(next);
      })
      .catch(error => log(`background: ${error.message}`));
  }

  injector.onPanelMessage = (text, notify) => queueBackground(() => handlePanelMessage(text, notify));

  async function tick() {
    if (signal.aborted) return;
    if (ticking) {
      queuedTick = true;
      return;
    }
    ticking = true;
    try {
      do {
        queuedTick = false;
        await scan();
        checkAccount();
        readUsage().catch(() => {});
        if (injector.sessions.size > 0) {
          forecast.tick().catch(() => {});
          queueBackground(() => background.refresh());
        }
      } while (queuedTick && !signal.aborted);
    } finally {
      ticking = false;
    }
  }

  requestRescan = (delays = [50, 600], untilConnected = false) => {
    if (signal.aborted) return;
    clearQuickTimers();
    for (const ms of delays) {
      const id = setTimeout(() => {
        quickTimers.delete(id);
        if (signal.aborted || (untilConnected && injector.sessions.size > 0)) return;
        tick().catch(() => {});
      }, ms);
      quickTimers.add(id);
    }
  };
  onQuickScan?.(() => requestRescan([350, 800, 1400, 2200, 3200, 4500], true));

  const meterTimer = setInterval(() => {
    if (!meterEnabled) return;
    checkAccount();
    void meter.poll();
  }, 1000);
  const timer = setInterval(() => tick().catch(() => {}), SCAN_MS);
  signal.addEventListener('abort', () => {
    clearInterval(meterTimer);
    clearInterval(timer);
    clearQuickTimers();
    forecast.stop();
    dropClient();
    injector.stop();
  }, { once: true });
  await tick();
}

function loadSettings(root) {
  return JSON.parse(fs.readFileSync(path.join(root, 'settings.json'), 'utf8'));
}

async function main() {
  const { startWatcher } = require('./startup/watch.cjs');
  const { startAutoUpdater } = require('./update.cjs');
  const root = path.resolve(__dirname, '..');
  const settings = loadSettings(root);
  const abort = new AbortController();
  log(`codex-ringside ${version} started`);

  let quickScan = null;
  const watcher = startWatcher({ root, settings, log, onReopen: () => quickScan?.() });
  const shutdown = () => {
    abort.abort();
    watcher.stop();
    process.exit(0);
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);

  startAutoUpdater({ root, signal: abort.signal, log });
  await runAgent({ appPath: settings.app, root, signal: abort.signal, onQuickScan: fn => { quickScan = fn; } });
  await watcher.exited;
}

module.exports = { createPanelHandler, loadSettings, runAgent };

if (require.main === module) {
  main().catch(error => {
    log(`fatal: ${error.message}`);
    process.exitCode = 1;
  });
}
