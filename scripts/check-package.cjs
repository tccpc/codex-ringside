'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'ringside-package-'));
try {
  const [pack] = JSON.parse(execFileSync('npm', ['pack', '--json', '--ignore-scripts', '--pack-destination', temp], { cwd: root, encoding: 'utf8' }));
  const names = new Set(pack.files.map(file => file.path));
  const allowed = /^(?:package\.json|README(?:\.zh-CN)?\.md|LICENSE|NOTICE|CHANGELOG\.md|bin\/codex-ringside\.cjs|native\/bridge\.swift|src\/presets\/(?:default-background\.json|wallpaper\.png)|src\/(?:[\w-]+\/)*[\w-]+\.(?:cjs|js))$/;
  for (const name of names) assert.ok(allowed.test(name), `Unexpected published file: ${name}`);
  for (const name of ['package.json', 'README.md', 'README.zh-CN.md', 'LICENSE', 'NOTICE', 'CHANGELOG.md', 'bin/codex-ringside.cjs', 'native/bridge.swift', 'src/install.cjs', 'src/update.cjs', 'src/agent.cjs', 'src/card.js', 'src/background.js', 'src/startup/watch.cjs']) assert.ok(names.has(name), `Missing: ${name}`);
  for (const name of ['src/task-source.js', 'src/task-tabs.js', 'src/presets/default-background.json', 'src/presets/wallpaper.png']) assert.ok(names.has(name), `Missing: ${name}`);
  for (const name of ['src/composer-picker.js', 'src/quick-picker.js']) assert.ok(names.has(name), `Missing: ${name}`);
  for (const name of ['src/effort-rules.js', 'src/effort-timing.js', 'src/model-order.js', 'src/panel-style.js', 'src/task-routing.js', 'src/auto-effort.js', 'src/effort-judge.cjs', 'src/effort-service.cjs']) assert.ok(names.has(name), `Missing: ${name}`);
  for (const name of ['src/usage.cjs', 'src/usage-log.cjs', 'src/usage-prices.cjs', 'src/usage-view.js']) assert.ok(names.has(name), `Missing: ${name}`);
  for (const name of ['src/reset-forecast.cjs', 'src/reset-forecast-view.js']) assert.ok(names.has(name), `Missing: ${name}`);
  execFileSync('tar', ['-xzf', path.join(temp, pack.filename), '-C', temp]);
  const unpacked = path.join(temp, 'package');
  const pkg = JSON.parse(fs.readFileSync(path.join(unpacked, 'package.json'), 'utf8'));
  const preset = JSON.parse(fs.readFileSync(path.join(unpacked, 'src/presets/default-background.json'), 'utf8'));
  assert.equal(preset.source, 'image');
  assert.equal(preset.image, 'wallpaper.png', 'The published preset must not reference a developer path');
  const picture = fs.readFileSync(path.join(unpacked, 'src/presets', preset.image));
  assert.equal(picture.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.deepEqual(picture, fs.readFileSync(path.join(root, 'src/presets/wallpaper.png')));
  assert.equal(pkg.name, 'codex-ringside');
  assert.ok(!pkg.private);
  for (const name of ['preinstall', 'install', 'postinstall', 'prepare']) assert.ok(!pkg.scripts[name], `Unexpected lifecycle hook: ${name}`);
  const cli = path.join(unpacked, pkg.bin['codex-ringside']);
  assert.ok(fs.statSync(cli).mode & 0o111, 'CLI must be executable');
  assert.equal(execFileSync(process.execPath, [cli, '--version'], { encoding: 'utf8' }).trim(), pkg.version);
  assert.match(execFileSync(process.execPath, [cli, '--help'], { encoding: 'utf8' }), /codex-ringside/);
  if (process.platform === 'darwin') {
    execFileSync('/usr/bin/swiftc', ['-O', '-swift-version', '5', path.join(unpacked, 'native/bridge.swift'), '-o', path.join(temp, 'bridge')], { stdio: 'inherit', timeout: 180000 });
  }
  console.log(`Package OK: ${pack.filename}, ${names.size} files, ${pack.size} bytes`);
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
