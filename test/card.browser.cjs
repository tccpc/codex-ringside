'use strict';
const { test, before, after, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');
const { normalizeBackground } = require('../src/background.cjs');

let browser, server, page, origin;
before(async () => {
  const root = path.resolve(__dirname, '..');
  server = http.createServer((request, response) => {
    const file = path.resolve(root, `.${new URL(request.url, 'http://localhost').pathname}`);
    if (!file.startsWith(`${root}${path.sep}`) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      response.writeHead(404).end();
      return;
    }
    response.setHeader('Content-Type', file.endsWith('.js') ? 'text/javascript' : 'text/html');
    response.end(fs.readFileSync(file));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({ headless: true });
});
after(async () => {
  await browser?.close();
  if (server) await new Promise(resolve => server.close(resolve));
});
beforeEach(async () => {
  page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  await page.goto(`${origin}/test/fixtures/card.html`);
  await page.waitForFunction(() => window.__codexRingsideCard?.status().replacesNative
    && window.__codexRingsideBackground?.state().key);
});
afterEach(async () => { await page?.close(); });

const status = () => page.evaluate(() => window.__codexRingsideCard.status());
const hover = async () => {
  await page.mouse.move(200, 10);
  await page.locator('#native-usage').hover();
  await page.locator('#codex-ringside-tooltip').waitFor({ state: 'visible' });
};

test('left click opens the original background panel without opening the native pointerdown menu', async () => {
  assert.equal((await status()).placed, true);
  assert.equal(await page.locator('#codex-ringside-card').count(), 1);
  assert.equal(await page.locator('#native-usage > [data-transition-phase]').isVisible(), false);
  assert.equal(await page.locator('#codex-ringside-card [role="meter"]').count(), 2);
  await page.locator('#native-usage').click();
  assert.equal(await page.locator('#native-menu').isVisible(), false);
  assert.equal(await page.locator('#codex-ringside-panel').isVisible(), true);
  assert.equal(await page.locator('#codex-ringside-tooltip').isVisible(), false);
  assert.equal(await page.locator('#codex-ringside-panel').getByRole('radio', { name: '图片', exact: true }).isVisible(), true);
  assert.equal(await page.evaluate(() => window.nativeOpens), 0);
  await page.locator('#native-usage').click();
  assert.equal(await page.locator('#codex-ringside-panel').isVisible(), false);
  assert.equal(await page.evaluate(() => window.nativeOpens), 0);
});

test('the separate usage action and ArrowDown preserve the native menu and manage-usage action', async () => {
  await hover();
  await page.locator('#codex-ringside-tooltip').getByRole('button', { name: '用量菜单' }).click();
  assert.equal(await page.locator('#native-menu').isVisible(), true);
  assert.equal(await page.locator('#codex-ringside-panel').isVisible(), false);
  assert.equal(await page.evaluate(() => window.nativeOpens), 1);
  await page.locator('#manage-usage').click();
  assert.equal(await page.evaluate(() => window.managedUsage), true);
  await page.locator('#native-usage').focus();
  await page.keyboard.press('ArrowDown');
  assert.equal(await page.locator('#native-menu').isVisible(), true);
  assert.equal(await page.evaluate(() => window.nativeOpens), 2);
});

test('Enter, Space and accessible click all open background settings without duplicate toggles', async () => {
  for (const key of ['Enter', 'Space']) {
    await page.locator('#native-usage').focus();
    await page.keyboard.press(key);
    assert.equal(await page.locator('#codex-ringside-panel').isVisible(), true);
    assert.equal(await page.locator('#native-menu').isVisible(), false);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#codex-ringside-panel').isVisible(), false);
  }
  await page.locator('#native-usage').evaluate(button => button.click());
  assert.equal(await page.locator('#codex-ringside-panel').isVisible(), true);
  assert.equal(await page.evaluate(() => window.nativeOpens), 0);
});

test('hover shows plan, balance, reset time and reset cards; settings stay clickable across the gap', async () => {
  await page.evaluate(() => window.setState('single'));
  await hover();
  const detail = await page.locator('#codex-ringside-tooltip').innerText();
  for (const text of ['Pro 套餐', '20%', '11/5 07:54 重置', '12,346', '重置卡：3 张可用']) assert.ok(detail.includes(text), text);
  await page.locator('#codex-ringside-tooltip').getByRole('button', { name: '背景设置' }).hover();
  await page.waitForTimeout(220);
  await page.locator('#codex-ringside-tooltip').getByRole('button', { name: '背景设置' }).click();
  assert.equal(await page.locator('#codex-ringside-panel').isVisible(), true);
  assert.equal(await page.locator('#codex-ringside-tooltip').isVisible(), false);
  assert.equal(await page.evaluate(() => window.nativeOpens), 0);
});

test('right click and Shift+F10 open background settings without opening the native menu', async () => {
  await page.locator('#native-usage').click({ button: 'right' });
  assert.equal(await page.locator('#codex-ringside-panel').isVisible(), true);
  await page.keyboard.press('Escape');
  await page.locator('#native-usage').focus();
  await page.keyboard.press('Shift+F10');
  assert.equal(await page.locator('#codex-ringside-panel').isVisible(), true);
  assert.equal(await page.evaluate(() => window.nativeOpens), 0);
});

test('React trigger replacement, rail remount and fallback do not leave duplicate cards', async () => {
  await page.evaluate(() => {
    const previous = document.getElementById('native-usage');
    const next = document.createElement('button');
    next.id = 'native-usage';
    next.setAttribute('aria-label', 'Usage');
    next.setAttribute('aria-haspopup', 'menu');
    next.innerHTML = '<span>◆</span>';
    window.wireNativeUsage(next);
    previous.replaceWith(next);
  });
  await page.waitForFunction(() => document.getElementById('native-usage').contains(document.getElementById('codex-ringside-card')));
  await page.locator('#native-usage').click();
  assert.equal(await page.locator('#codex-ringside-panel').isVisible(), true);
  assert.equal(await page.evaluate(() => window.nativeOpens), 0);
  await page.keyboard.press('Escape');
  await page.evaluate(() => document.getElementById('native-usage').remove());
  await page.waitForFunction(() => window.__codexRingsideCard.status().placed && !window.__codexRingsideCard.status().replacesNative);
  await page.locator('#codex-ringside-card').click();
  assert.equal(await page.locator('#codex-ringside-panel').isVisible(), true);
  await page.keyboard.press('Escape');
  await page.evaluate(() => {
    const oldRail = document.querySelector('nav');
    const next = oldRail.cloneNode(true);
    next.querySelector('#codex-ringside-card').remove();
    next.querySelector('.footer').insertAdjacentHTML('afterbegin', '<button id="native-usage" aria-label="使用量" aria-haspopup="menu"><span>◆</span></button>');
    oldRail.replaceWith(next);
  });
  await page.waitForFunction(() => window.__codexRingsideCard.status().replacesNative);
  assert.equal((await status()).cardCount, 1);
});

test('localized usage indicator is recognized without replacing the profile menu', async () => {
  await page.evaluate(() => {
    document.getElementById('native-usage').setAttribute('aria-label', 'Utilisation');
    document.querySelector('.footer').insertAdjacentHTML('beforeend', '<button id="profile" aria-haspopup="menu" aria-label="Profile"><span>Avatar</span></button>');
    window.__codexRingsideCard.place();
  });
  assert.equal((await status()).replacesNative, true);
  assert.equal(await page.locator('#profile').getAttribute('data-codex-ringside-host'), null);
});

test('a wide sidebar without a navigation rail keeps the usage button and background settings', async () => {
  await page.evaluate(() => {
    const rail = document.querySelector('nav[data-app-navigation-rail]');
    const footer = rail.querySelector('.footer');
    const sidebar = document.querySelector('[data-sidebar-navigation-root]');
    sidebar.replaceChildren(document.createElement('nav'), footer);
    footer.insertAdjacentHTML('afterbegin', '<button id="profile" aria-label="Profile" aria-haspopup="menu">Profile</button>');
    rail.remove();
  });
  await page.waitForFunction(() => window.__codexRingsideCard.status().placed, null, { timeout: 2000 });
  const usage = page.locator('#native-usage');
  assert.equal((await status()).replacesNative, true);
  assert.equal(await usage.locator('#codex-ringside-card').count(), 1);
  assert.equal(await page.locator('#profile').getAttribute('data-codex-ringside-host'), null);

  await usage.click();
  assert.equal(await page.locator('#codex-ringside-panel').isVisible(), true);
  assert.equal(await page.evaluate(() => window.nativeOpens), 0);
  await page.keyboard.press('Escape');
  await hover();
  await page.locator('#codex-ringside-tooltip').getByRole('button', { name: '用量菜单' }).click();
  assert.equal(await page.locator('#native-menu').isVisible(), true);
});

test('repeated injection is idempotent; destruction restores the original icon and native handlers', async () => {
  await page.evaluate(() => { installCodexRingsideCard(); installCodexRingsideCard(); });
  assert.equal((await status()).cardCount, 1);
  await page.evaluate(() => window.__codexRingsideCard.destroy());
  assert.equal(await page.locator('#codex-ringside-card, #codex-ringside-tooltip, #codex-ringside-style').count(), 0);
  assert.equal(await page.locator('#native-usage > span').isVisible(), true);
  assert.equal(await page.locator('#native-usage').getAttribute('data-codex-ringside-host'), null);
  await page.locator('#native-usage').click();
  assert.equal(await page.evaluate(() => window.nativeOpens), 1);
});

test('expired data clears credits and reset cards as well as the percentage', async () => {
  await page.evaluate(() => { window.setState('single'); window.__codexRingsideCard.update({ updatedAt: Date.now() - 151000 }); });
  await hover();
  const value = await status();
  assert.equal(value.stale, true);
  assert.equal(value.credits, null);
  assert.equal(value.rings[0].percent, null);
  const detail = await page.locator('#codex-ringside-tooltip').innerText();
  assert.ok(detail.includes('已过期'));
  assert.ok(!detail.includes('12,346') && !detail.includes('重置卡') && !detail.includes('Pro'));
});

test('credit-only and unlimited data are shown without inventing a percentage ring', async () => {
  for (const [state, label] of [['credits', '1,250'], ['unlimited', '不限额']]) {
    await page.evaluate(state => window.setState(state), state);
    assert.equal(await page.locator('#codex-ringside-card [role="meter"]').count(), 0);
    await hover();
    assert.ok((await page.locator('#codex-ringside-tooltip').innerText()).includes(label));
  }
});

test('tooltip fits a small viewport in both themes and Escape returns keyboard focus', async () => {
  await page.setViewportSize({ width: 320, height: 320 });
  for (const dark of [false, true]) {
    await page.evaluate(dark => document.documentElement.classList.toggle('dark', dark), dark);
    await hover();
    const rect = await page.locator('#codex-ringside-tooltip').boundingBox();
    assert.ok(rect.x >= 0 && rect.y >= 0 && rect.x + rect.width <= 320 && rect.y + rect.height <= 320);
    await page.locator('#codex-ringside-tooltip').getByRole('button', { name: '背景设置' }).focus();
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#codex-ringside-tooltip').isVisible(), false);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'native-usage');
  }
});

async function mockUsage(count, prepare) {
  const { usageFixture } = require('./fixtures/usage.cjs');
  const report = usageFixture(count);
  prepare?.(report);
  await page.evaluate(data => {
    window.usageRequests = [];
    window.__codexRingsideReadUsage = stamp => {
      window.usageRequests.push(stamp);
      window.__codexRingsideCard.showUsage(stamp, data);
    };
  }, report);
  return report.periods;
}

test('quota gauges follow the active windows in light and dark themes and disappear for credits only', async () => {
  await mockUsage();
  await hover();
  const tip = page.locator('#codex-ringside-tooltip');
  for (const [state, dark, tones] of [['single', false, ['warning']], ['low', true, ['danger', 'normal']], ['credits', true, []]]) {
    await page.evaluate(({ state, dark }) => {
      document.documentElement.classList.toggle('dark', dark);
      window.setState(state);
    }, { state, dark });
    assert.deepEqual(await tip.locator('.ringside-section').evaluateAll(nodes => nodes.map(node => node.dataset.tone)), tones);
    assert.equal(await tip.locator('.ringside-section .ringside-quota-gauge[aria-hidden="true"]:visible').count(), tones.length);
  }
});

test('breakdown bars compare cache hits to input and reasoning to output, including an empty day', async () => {
  const [week] = await mockUsage();
  await hover();
  const tip = page.locator('#codex-ringside-tooltip');
  const ratios = () => tip.locator('.ringside-summary .ringside-breakdown-track').evaluateAll(nodes =>
    nodes.map(node => parseFloat(getComputedStyle(node).getPropertyValue('--ratio'))));
  const today = week.days[0];
  assert.equal(await tip.locator('.ringside-trend i').count(), 24);
  assert.match(await tip.locator('.ringside-trend i').first().getAttribute('title'), /至 .*Tokens/);
  const [cached, reasoning] = await ratios();
  assert.ok(Math.abs(cached - 100 * today.cached / today.input) < 0.1);
  assert.ok(Math.abs(reasoning - 100 * today.reasoning / today.output) < 0.1);
  await tip.getByRole('button', { name: '每日' }).click();
  await tip.locator('.ringside-usage-list').getByRole('button').nth(week.days.findIndex(day => day.tokens === 0)).click();
  assert.deepEqual(await ratios(), [0, 0]);
  assert.equal(await tip.locator('.ringside-trend i').count(), 0);
});

test('a narrow popover fits large token counts, dollar estimates and long task names without horizontal scroll', async () => {
  await page.setViewportSize({ width: 320, height: 480 });
  await mockUsage(20, report => {
    const today = report.periods[0].days[0];
    Object.assign(today, { tokens: 1250000000, input: 1246000000, cached: 1210000000,
      output: 4000000, reasoning: 640000, usd: 1234.56 });
    Object.assign(today.tasks[0], { label: '跨项目统计明细'.repeat(12), tokens: 99999000, usd: 1024.25 });
  });
  await hover();
  const tip = page.locator('#codex-ringside-tooltip');
  assert.ok(await tip.getByRole('searchbox').isVisible());
  for (const area of [tip, tip.locator('.ringside-summary'), tip.locator('.ringside-usage-list')]) {
    assert.ok(await area.evaluate(node => node.clientWidth > 0 && node.scrollWidth <= node.clientWidth));
  }
});

test('hover loads local usage on demand, switching models, quota cycles, and individual days', async () => {
  const [week, five, cycle] = await mockUsage();
  const tip = page.locator('#codex-ringside-tooltip');
  const summary = tip.locator('.ringside-summary');
  const list = tip.locator('.ringside-usage-list');
  const click = name => tip.getByRole('button', { name, exact: true }).click({ timeout: 2000 });
  const tokens = async row => assert.equal(await summary.locator('.ringside-amount').first().getAttribute('title'),
    `${row.tokens.toLocaleString('en-US')} Tokens`);
  assert.deepEqual(await page.evaluate(() => window.usageRequests), []);
  await hover();
  await tokens(week.days[0]);
  assert.match(await summary.innerText(), /其中缓存/);
  assert.match(await summary.innerText(), /其中推理/);
  assert.match(await tip.innerText(), /\$4\.28\*/);
  assert.match(await tip.locator('.ringside-usage-note').innerText(), /含 Fast、Ultrafast 加价/);
  assert.match(await tip.innerText(), /未计价/);
  assert.match(await list.innerText(), /优化侧栏项目分组/);
  assert.ok(!JSON.stringify(await status()).includes('优化侧栏'));
  await click('模型');
  assert.match(await list.innerText(), /gpt-6.3-astra/);
  assert.match(await list.innerText(), /unlisted\s+4\.64万\s+—/);
  await click('5 小时额度');
  await tokens(five);
  await click('每周额度');
  await tokens(cycle);
  await click('今日');
  await click('每日');
  await tokens(week);
  assert.equal(await list.getByRole('button').count(), 7);
  await list.getByRole('button').nth(1).click();
  await tokens(week.days[1]);
  assert.match(await tip.locator('.ringside-usage-note').innerText(), /按 API 标准价估算/);
  await click('模型');
  assert.match(await list.innerText(), /gpt-5.4/);
  await click('每日');
  await list.getByRole('button').nth(2).click();
  assert.match(await list.innerText(), /没有本机用量记录/);
  assert.equal(await page.evaluate(() => window.usageRequests.length), 1);
  await click('用量菜单');
  assert.equal(await page.locator('#native-menu').isVisible(), true);
});

test('usage formats Chinese units with exact counts on hover and shows the agent’s calendar in another renderer zone', async () => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setTimezoneOverride', { timezoneId: 'America/Los_Angeles' });
  await mockUsage(5, report => {
    report.timeZone = 'Asia/Shanghai';
    const week = report.periods[2];
    Object.assign(week, {
      start: Date.parse('2026-01-01T22:30Z'), end: Date.parse('2026-01-08T22:30Z'),
      tokens: 1234567890, input: 1230567890, output: 4000000, cached: 100000000, reasoning: 9900, unpriced: 10000
    });
    week.tasks[0].tokens = 123456789;
    week.models[0].tokens = 4000500;
    week.days[0].start = Date.parse('2026-01-02T16:00Z');
    week.days[0].tokens = 10000;
  });
  await hover();
  const tip = page.locator('#codex-ringside-tooltip');
  const click = name => tip.getByRole('button', { name, exact: true }).click();
  await click('每周额度');
  assert.match(await tip.innerText(), /1\/2 06:30 至 1\/9 06:30/);
  const total = tip.locator('.ringside-amount').first();
  assert.equal(await total.innerText(), '12.35亿');
  assert.equal(await total.getAttribute('title'), '1,234,567,890 Tokens');
  assert.deepEqual(await tip.locator('.ringside-subtotal span').allTextContents(), ['12.31亿', '400万', '1亿', '9,900']);
  assert.match(await tip.innerText(), /1万 Tokens 未计价/);
  const row = tip.locator('.ringside-usage-list .ringside-usage-grid').first();
  assert.match(await row.innerText(), /1\.23亿/);
  await click('模型');
  assert.match(await row.innerText(), /400\.05万/);
  await click('每日');
  assert.match(await row.innerText(), /1\/3 · 今日.*\s+1万/);
});

test('large task lists are searchable and scan replays retain focus and never expose stale details', async () => {
  await mockUsage(80);
  await hover();
  const tip = page.locator('#codex-ringside-tooltip');
  await tip.getByRole('button', { name: '近 7 天' }).click();
  const input = tip.getByRole('searchbox');
  await input.fill('模拟任务 79');
  const list = tip.locator('.ringside-usage-list');
  assert.equal(await list.locator('.ringside-item-label').count(), 1);
  await page.evaluate(() => { installCodexRingsideCard(); window.setState('dual'); });
  assert.equal(await input.inputValue(), '模拟任务 79');
  assert.equal(await input.evaluate(node => document.activeElement === node), true);
  assert.equal(await page.evaluate(() => window.usageRequests.length), 1);
  await page.evaluate(() => window.__codexRingsideCard.update({ updatedAt: Date.now() + 1 }));
  assert.equal(await page.evaluate(() => window.usageRequests.length), 2);
  assert.equal(await input.inputValue(), '模拟任务 79');
  await page.evaluate(() => {
    window.setState('unavailable');
    window.__codexRingsideReadUsage(window.usageRequests[0]);
  });
  assert.ok(!((await tip.textContent()).includes('模拟任务')));
  assert.equal(await tip.locator('.ringside-usage').isVisible(), false);
});

test('a late or failed usage read cannot surface past task data or break the account actions', async () => {
  await mockUsage();
  await page.evaluate(() => {
    window.finishUsage = window.__codexRingsideReadUsage;
    window.__codexRingsideReadUsage = id => { window.pendingStamp = id; };
  });
  await hover();
  const tip = page.locator('#codex-ringside-tooltip');
  assert.match(await tip.innerText(), /正在读取本机用量/);
  await page.evaluate(() => {
    const old = window.pendingStamp;
    window.__codexRingsideCard.update({ updatedAt: Date.now() + 1 });
    window.finishUsage(old);
    window.__codexRingsideCard.showUsage(window.pendingStamp, null);
  });
  assert.doesNotMatch(await tip.textContent(), /优化侧栏/);
  assert.match(await tip.innerText(), /暂时无法读取本机用量/);
  await tip.getByRole('button', { name: '背景设置' }).click();
  assert.equal(await page.locator('#codex-ringside-panel').isVisible(), true);
});

test('keyboard users can reach usage filters and leave the popover on a narrow screen', async () => {
  await mockUsage();
  await page.setViewportSize({ width: 320, height: 320 });
  await page.locator('#native-usage').focus();
  await page.keyboard.press('Tab');
  const tip = page.locator('#codex-ringside-tooltip');
  assert.equal(await page.evaluate(() => document.activeElement.textContent), '今日');
  assert.ok(await tip.evaluate(node => node.scrollWidth <= node.clientWidth && node.offsetHeight <= 304));
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  assert.equal(await tip.getByRole('button', { name: '近 7 天' }).getAttribute('aria-pressed'), 'true');
  await page.keyboard.press('Escape');
  assert.equal(await tip.isVisible(), false);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'native-usage');
});

test('the macOS shell and opaque window layers stay behind custom backgrounds', async () => {
  const shell = page.locator('body > [data-app-shell-page-surface]');
  const backing = page.locator('[data-app-shell-surface-backing]');
  const picture = page.locator('.ringside-backdrop-image');
  await shell.evaluate(node => {
    node.style.backgroundImage = 'linear-gradient(#222, #222)';
    node.insertAdjacentHTML('afterbegin', '<div data-app-shell-surface-backing style="position:absolute; inset:0 0 0 212px; pointer-events:none; background:#222"></div>');
  });
  await page.addStyleTag({ content: '.macos-window-backdrop { position: fixed; inset: 0; z-index: -1; background: #222; }' });
  await page.evaluate(() => {
    const nativeBackdrop = document.createElement('div');
    nativeBackdrop.className = 'macos-window-backdrop';
    nativeBackdrop.style.opacity = '0';
    document.body.append(nativeBackdrop);
  });
  const nativeBackdrop = page.locator('.macos-window-backdrop');
  const background = () => page.evaluate(() => window.__codexRingsideBackground.status());

  await page.evaluate(() => window.setBackground({ source: 'image', image: 'fixture.png' }));
  assert.equal((await background()).applied, true);
  assert.equal(await backing.evaluate(node => getComputedStyle(node).backgroundColor), 'rgba(0, 0, 0, 0)');
  assert.equal(await shell.evaluate(node => getComputedStyle(node).backgroundImage), 'none');
  assert.equal(await picture.isVisible(), true);

  await page.evaluate(() => window.setBackground({ source: 'glass' }));
  assert.equal((await background()).nativeGlass, true);
  assert.equal(await picture.isVisible(), false);
  await page.locator('#native-usage').click();
  assert.match(await page.locator('.ringside-hint').innerText(), /实时透出/);

  await nativeBackdrop.evaluate(node => { node.style.opacity = '1'; });
  await page.waitForFunction(() => !window.__codexRingsideBackground.status().nativeGlass);
  assert.equal(await picture.isVisible(), true);
  assert.match(await page.locator('.ringside-hint').innerText(), /暂用模糊壁纸/);
  assert.equal(await page.locator('.ringside-backdrop-base').evaluate(node => getComputedStyle(node).opacity), '1');
  assert.equal(await nativeBackdrop.evaluate(node => getComputedStyle(node).zIndex), '-2');
  await page.evaluate(() => window.setBackground({ source: 'wallpaper' }));
  assert.equal((await background()).applied, true);
  assert.match(await picture.evaluate(node => getComputedStyle(node).backgroundImage), /^url\(/);
  await page.evaluate(() => window.setBackground({ source: 'glass' }));

  await nativeBackdrop.evaluate(node => {
    const replacement = node.cloneNode();
    replacement.style.opacity = '0';
    node.replaceWith(replacement);
  });
  await page.waitForFunction(() => window.__codexRingsideBackground.status().nativeGlass);
  assert.equal(await picture.isVisible(), false);
  await page.evaluate(() => document.documentElement.classList.add('electron-opaque'));
  assert.equal((await background()).nativeGlass, false);
  await picture.waitFor({ state: 'visible' });

  await page.evaluate(() => window.setBackground({ source: 'default' }));
  assert.equal((await background()).applied, false);
  assert.equal(await backing.evaluate(node => getComputedStyle(node).backgroundColor), 'rgb(34, 34, 34)');
  assert.match(await shell.evaluate(node => getComputedStyle(node).backgroundImage), /^linear-gradient/);
  assert.equal(await nativeBackdrop.evaluate(node => getComputedStyle(node).zIndex), '-1');
});

test('the background panel can replace a missing saved image and switch images without electronBridge', async () => {
  await page.evaluate(() => { delete window.electronBridge; });
  await page.evaluate(config => window.__codexRingsideBackground.apply({
    key: 'missing', config, image: null, screens: [], error: '无法读取图片'
  }), normalizeBackground({ source: 'image', image: '/missing.png' }));
  await page.locator('#native-usage').click();
  const panel = page.locator('#codex-ringside-panel');
  assert.equal(await panel.getByText('无法读取图片').isVisible(), true);
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser', { timeout: 2000 }),
    panel.getByRole('button', { name: '选择图片' }).click({ timeout: 2000 })
  ]);
  await chooser.setFiles(path.join(__dirname, '../src/presets/wallpaper.png'));
  await page.waitForFunction(() => window.__codexRingsideBackground.status().applied);
  assert.equal(await panel.getByRole('button', { name: '更换图片' }).isVisible(), true);

  await page.keyboard.press('Escape');
  assert.equal(await panel.isVisible(), false);
  await page.evaluate(() => window.__codexRingsideBackground.notify('无法读取图片：bad.png'));
  await page.locator('#native-usage').click();
  assert.equal(await panel.getByText('无法读取图片：bad.png').isVisible(), true);
});

const { buildBootstrapScript } = require('../src/cdp.cjs');
const tabs = () => page.locator('#ringside-task-tabs');
const tabStatus = () => page.evaluate(() => window.__ringsideTaskTabs.status());
async function mountTasks() {
  page.setDefaultTimeout(3500);
  await page.evaluate(() => {
    const sidebar = document.querySelector('[data-sidebar-navigation-root]');
    const shell = document.querySelector('[data-app-shell-page-surface]');
    shell.style.cssText = '--codex-window-zoom: 1.1; zoom: var(--codex-window-zoom); height: calc(100svh / var(--codex-window-zoom))';
    const row = (id, state, label) => `<div data-app-action-sidebar-thread-row data-app-action-sidebar-thread-id="${id}"
      data-app-action-sidebar-thread-active="${id === 'run'}" data-sidebar-indicator="${state}">
      <button data-interactive-row-button><span data-thread-title>${label}</span></button></div>`;
    sidebar.innerHTML = `
      <div id="recent">${row('run', 'working', '修复登录流程')}</div>
      <div data-app-action-sidebar-project-row data-app-action-sidebar-project-id="private-a"
        data-app-action-sidebar-project-label="移动端" data-sidebar-project-mode="codex" data-sidebar-project-destination="local">
        <button type="button" aria-haspopup="menu" aria-label="移动端 的项目操作"></button>
        <button type="button" aria-label="在 移动端 中开始新聊天"></button>
      </div>
      <div inert data-app-action-sidebar-project-list-id="private-a">
        ${row('run', 'working', '修复登录流程')}${row('result', 'unread', '验收动效')}
        ${row('schedule', 'scheduled', '未来的任务')}${row('past', 'idle', '已读')}
      </div>
      <div data-app-action-sidebar-project-row data-app-action-sidebar-project-id="b" data-app-action-sidebar-project-label="网站"
        data-sidebar-project-mode="codex" data-sidebar-project-destination="local">
        <button type="button" aria-label="Start new chat in 网站"></button>
      </div>
      <div data-app-action-sidebar-project-list-id="b">
        ${row('ask', 'input', '确认文案')}${row('approve', 'approval', '发布预览')}
      </div>
      <div data-app-action-sidebar-project-row data-app-action-sidebar-project-id="c" data-app-action-sidebar-project-label="空项目"></div>`;
    window.visits = [];
    sidebar.addEventListener('click', event => {
      const project = event.target.closest('[data-app-action-sidebar-project-row]');
      if (project) window.visits.push([project.dataset.appActionSidebarProjectId, event.target.getAttribute('aria-label')]);
      const row = event.target.closest('[data-app-action-sidebar-thread-row]');
      if (!row) return;
      window.visits.push([row.dataset.appActionSidebarThreadId, !!row.closest('#recent')]);
      if (row.dataset.sidebarIndicator === 'unread') row.removeAttribute('data-sidebar-indicator');
    });
  });
  await page.evaluate(buildBootstrapScript());
}

test('task tabs group unique running and review rows across recents and collapsed projects', async () => {
  await mountTasks();
  await page.evaluate(buildBootstrapScript());
  assert.equal(await tabs().count(), 1);
  assert.deepEqual(await tabStatus(), { mode: 'active', visible: true, groups: 2, tasks: 4, failed: false });
  assert.equal(await tabs().locator('[aria-current=page]').innerText(), '修复登录流程');
  assert.deepEqual(await tabs().locator('.group').first().locator('.task').allInnerTexts(), ['修复登录流程', '验收动效']);
  assert.equal(await tabs().locator('[data-state=input]').innerText(), '确认文案');
  assert.equal(await tabs().locator('[data-state=approval]').innerText(), '发布预览');
  await tabs().getByRole('button', { name: /运行中/ }).click();
  await tabs().getByRole('button', { name: /待验收/ }).click();
  await tabs().locator('[data-state=review]').waitFor({ state: 'detached', timeout: 2500 });
  assert.deepEqual(await page.evaluate(() => window.visits), [['run', true], ['result', false]]);
  const box = await tabs().boundingBox();
  assert.equal(box.y + box.height, 700);
  assert.equal(box.width, 900);
  const shell = page.locator('[data-app-shell-page-surface]');
  assert.ok(Math.abs((await shell.boundingBox()).height - box.y) < 1);
  await page.evaluate(() => window.__ringsideTaskTabs.destroy());
  assert.ok(Math.abs((await shell.boundingBox()).height - 700) < 1);
  assert.equal(await page.locator('#ringside-task-tabs, #ringside-task-layout').count(), 0);
});

test('a stale working row in collapsed Recents does not outlive the project task', async () => {
  await mountTasks();
  const task = tabs().locator('.task').filter({ hasText: '修复登录流程' });
  assert.equal(await task.getAttribute('data-state'), 'running');
  await page.evaluate(() => {
    const recent = document.querySelector('#recent');
    recent.inert = true;
    recent.setAttribute('data-app-action-sidebar-section-collapsed', 'true');
    const project = document.querySelector('[data-app-action-sidebar-project-list-id="private-a"]');
    project.inert = false;
    const row = project.querySelector('[data-app-action-sidebar-thread-id="run"]');
    row.dataset.appActionSidebarThreadActive = 'false';
    row.dataset.sidebarIndicator = 'unread';
  });
  await tabs().getByRole('button', { name: /移动端 · 修复登录流程 · 待验收/ }).waitFor();
  assert.equal(await task.getAttribute('aria-current'), null);
  await task.click();
  await task.waitFor({ state: 'detached' });
  assert.deepEqual(await page.evaluate(() => window.visits), [['run', false]]);

  // Folding the project must not resurrect the older Recents snapshot.
  await page.evaluate(() => {
    document.querySelector('[data-app-action-sidebar-project-list-id="private-a"]').inert = true;
  });
  await page.evaluate(buildBootstrapScript());
  assert.equal(await task.count(), 0);
  assert.equal(await tabs().locator('[data-state=review]').innerText(), '验收动效');
});

test('project pins, display modes and layout survive refresh and reset when the last task disappears', async () => {
  await mountTasks();
  const settings = tabs().getByRole('button', { name: '底部任务栏设置' });
  await settings.click();
  const panel = page.locator('#codex-ringside-panel');
  await panel.getByRole('radio', { name: '项目常显' }).click();
  assert.equal((await tabStatus()).groups, 3);
  await settings.click();
  assert.equal(await panel.isVisible(), false);
  await tabs().locator('.project').filter({ hasText: '移动端' }).click({ button: 'right' });
  await tabs().getByRole('menuitem', { name: '固定到底栏' }).click();
  const config = await page.evaluate(() => window.__codexRingsideBackground.getTaskTabs());
  assert.match(config.pinned[0], /^[a-f0-9]{16}$/);
  assert.ok(!JSON.stringify(config).includes('private-a'));
  await settings.click();
  await panel.getByRole('radio', { name: '仅有任务时' }).click();
  await page.keyboard.press('Escape');
  await page.evaluate(() => {
    document.querySelectorAll('[data-sidebar-indicator]').forEach(row => row.removeAttribute('data-sidebar-indicator'));
    window.__ringsideTaskTabs.destroy();
  });
  await page.evaluate(buildBootstrapScript());
  assert.deepEqual(await tabStatus(), { mode: 'active', visible: true, groups: 1, tasks: 0, failed: false });
  await tabs().locator('.pinned .project').click({ button: 'right' });
  await tabs().getByRole('menuitem', { name: '取消固定' }).click();
  assert.deepEqual(await page.evaluate(() => window.visits), []);
  assert.equal(await tabs().isVisible(), false);
  await page.locator('#native-usage').click();
  await panel.getByRole('radio', { name: '项目常显' }).click();
  assert.equal(await tabs().isVisible(), true);
  await panel.getByRole('radio', { name: '关闭标签栏' }).click();
  assert.equal(await tabs().isVisible(), false);
  assert.equal((await tabStatus()).mode, 'off');
});

test('pinned and regular tabs show full titles when possible and shrink together on resize', async () => {
  await page.setViewportSize({ width: 1280, height: 560 });
  await mountTasks();
  await page.evaluate(() => {
    document.querySelector('[data-app-action-sidebar-project-id="private-a"]')
      .setAttribute('data-app-action-sidebar-project-label', '移动端产品设计与跨平台应用开发项目组');
    document.querySelector('#recent [data-thread-title]').textContent = '修复登录流程中切换账号后未能正确恢复之前打开的任务列表和草稿的问题';
    window.__ringsideTaskTabs.place();
  });
  await tabs().locator('.project').first().click({ button: 'right' });
  await tabs().getByRole('menuitem', { name: '固定到底栏' }).click();
  const buttons = tabs().locator('.track button');
  const widths = () => buttons.evaluateAll(items => items.map(item => item.offsetWidth));
  const wide = await widths();
  assert.ok((await tabs().locator('.pinned').boundingBox()).width > 1280 * .45);
  assert.ok(await tabs().locator('.track span').evaluateAll(labels =>
    labels.every(label => label.clientWidth === label.scrollWidth)));

  await page.setViewportSize({ width: 350, height: 560 });
  assert.ok((await widths()).every((width, i) => width > 0 && width < wide[i]));
  assert.ok(await tabs().locator('.track').evaluateAll(tracks =>
    tracks.every(track => track.scrollWidth === track.clientWidth)));
  assert.equal(await tabs().getByRole('button', { name: /滚动/ }).count(), 0);
  assert.equal((await tabs().getByRole('button', { name: '底部任务栏设置' }).boundingBox()).width, 26);

  await page.setViewportSize({ width: 1280, height: 560 });
  assert.deepEqual(await widths(), wide);
});

test('a narrow task strip supports keyboard navigation without changing chats on focus', async () => {
  await page.setViewportSize({ width: 350, height: 560 });
  await mountTasks();
  assert.equal(await tabs().getByRole('button', { name: /滚动/ }).count(), 0);
  await tabs().locator('.task').first().focus();
  await page.keyboard.press('End');
  assert.deepEqual(await page.evaluate(() => window.visits), []);
  await page.keyboard.press('Enter');
  assert.deepEqual(await page.evaluate(() => window.visits), [['approve', false]]);
});

test('additional tasks shrink existing tabs before scrolling is needed for the icons', async () => {
  await mountTasks();
  const first = tabs().locator('.task').first();
  const wide = await first.boundingBox();
  await page.evaluate(() => {
    const row = document.querySelector('[data-app-action-sidebar-thread-id="ask"]');
    for (let i = 0; i < 12; i++) {
      const copy = row.cloneNode(true);
      copy.setAttribute('data-app-action-sidebar-thread-id', 'ask-' + i);
      row.after(copy);
    }
    window.__ringsideTaskTabs.place();
  });
  assert.equal(await tabs().locator('.task').count(), 16);
  assert.ok((await first.boundingBox()).width < wide.width);
  assert.equal(await tabs().getByRole('button', { name: /滚动/ }).count(), 0);
  await tabs().locator('.project').first().click({ button: 'right' });
  await tabs().getByRole('menuitem', { name: '固定到底栏' }).click();
  await page.setViewportSize({ width: 350, height: 560 });
  await tabs().getByRole('button', { name: '向右滚动' }).click();
  assert.ok(await tabs().locator('.pinned .track').evaluate(el => el.clientWidth === el.scrollWidth));
  assert.ok(await tabs().locator('.regular .track').evaluate(el => el.scrollLeft > 0));
  await page.setViewportSize({ width: 1300, height: 560 });
  await tabs().getByRole('button', { name: '向左滚动' }).waitFor({ state: 'hidden' });
});

test('left click creates a project chat, right click offers pinning and never starts a chat by itself', async () => {
  await mountTasks();
  const projects = tabs().locator('.project');
  const mobile = projects.filter({ hasText: '移动端' });
  const web = projects.filter({ hasText: '网站' });
  const menu = tabs().getByRole('menu');
  await mobile.click();
  await web.click();
  assert.deepEqual(await page.evaluate(() => window.visits), [
    ['private-a', '在 移动端 中开始新聊天'], ['b', 'Start new chat in 网站']
  ]);
  assert.equal(await tabs().locator('.pinned .project').count(), 0);
  await web.click({ button: 'right' });
  const rect = await menu.boundingBox();
  assert.ok(rect.x >= 0 && rect.x + rect.width <= 900 && rect.y + rect.height < 662);
  await page.keyboard.press('Escape');
  assert.equal(await menu.isVisible(), false);
  await page.keyboard.press('Shift+F10');
  await menu.getByRole('menuitem', { name: '新建任务' }).click();
  assert.deepEqual(await page.evaluate(() => window.visits.slice(2)), [['b', 'Start new chat in 网站']]);
  await web.click({ button: 'right' });
  await menu.getByRole('menuitem', { name: '固定到底栏' }).click();
  assert.equal(await tabs().locator('.pinned .project').innerText(), '网站');
  await web.click();
  assert.equal(await tabs().locator('.pinned .project').innerText(), '网站');
  await web.click({ button: 'right' });
  await page.mouse.click(400, 200);
  assert.equal(await menu.isVisible(), false);
  assert.deepEqual(await page.evaluate(() => window.visits.slice(3)), [['b', 'Start new chat in 网站']]);
});

test('disabled new chat actions never open another project, and still allow pinning', async () => {
  await mountTasks();
  const mobile = tabs().locator('.project').filter({ hasText: '移动端' });
  await page.locator('button[aria-label="在 移动端 中开始新聊天"]').evaluate(el => { el.disabled = true; });
  await page.evaluate(buildBootstrapScript());
  await mobile.click();
  assert.equal(await tabs().getByRole('menuitem', { name: '新建任务' }).isDisabled(), true);
  await tabs().getByRole('menuitem', { name: '固定到底栏' }).click();
  assert.deepEqual(await page.evaluate(() => window.visits), []);
  assert.equal(await tabs().locator('.pinned .project').innerText(), '移动端');
});

test('sidebar right click pins an empty project without changing native Pin or the project itself', async () => {
  await mountTasks();
  await page.evaluate(() => {
    const header = document.querySelector('[data-app-action-sidebar-project-id="c"]');
    header.textContent = '空项目';
    const original = Object.freeze([
      { id: 'pin-project', onSelect: () => window.visits.push('native-pin') },
      { id: 'edit-project' }
    ]);
    const owner = { prepareContextMenu() {}, getContextMenuItems: () => original };
    window.originalGetter = owner.getContextMenuItems;
    window.nativeOwner = owner;
    header.__reactFiber$fixture = {
      memoizedProps: { group: { projectId: 'c' } },
      memoizedState: { memoizedState: { current: owner } }
    };
    header.addEventListener('contextmenu', async event => {
      event.preventDefault();
      await owner.prepareContextMenu();
      window.menuModel = owner.getContextMenuItems();
    });
  });
  const open = () => page.locator('[data-app-action-sidebar-project-id="c"]').click({ button: 'right' });
  const label = () => page.evaluate(() => window.menuModel[1].message.defaultMessage);
  const choose = () => page.evaluate(() => window.menuModel[1].onSelect());
  assert.equal((await tabStatus()).groups, 2);
  await open();
  assert.deepEqual(await page.evaluate(() => window.menuModel.map(item => item.id)),
    ['pin-project', 'ringside-bottom-pin', 'edit-project']);
  assert.equal(await label(), '固定到底栏');
  assert.equal(await page.evaluate(() => window.originalGetter === window.nativeOwner.getContextMenuItems), true);
  await choose();
  assert.equal(await tabs().locator('.pinned .project').innerText(), '空项目');
  await open();
  assert.equal(await label(), '取消底栏固定');
  await choose();
  assert.equal((await tabStatus()).groups, 2);
  assert.deepEqual(await page.evaluate(() => window.visits), []);
  await page.evaluate(() => window.menuModel[0].onSelect());
  assert.deepEqual(await page.evaluate(() => window.visits), ['native-pin']);
  await page.evaluate(() => window.__ringsideTaskTabs.destroy());
  await open();
  assert.equal(await page.evaluate(() => window.menuModel.length), 2);
});

test('project clicks locate the correct sidebar header after remount and leave the draft focused', async () => {
  await mountTasks();
  await page.evaluate(() => {
    const sidebar = document.querySelector('[data-sidebar-navigation-root]');
    sidebar.setAttribute('data-app-action-sidebar-scroll', '');
    sidebar.style.cssText = 'overflow:auto;height:235px';
    const header = sidebar.querySelector('[data-app-action-sidebar-project-id="b"]');
    header.style.marginTop = '600px';
    header.style.marginBottom = '400px';
    const composer = document.createElement('input');
    composer.id = 'composer';
    document.querySelector('main').append(composer);
    header.addEventListener('click', () => {
      composer.focus();
      setTimeout(() => {
        header.replaceWith(header.cloneNode(true));
        sidebar.scrollTop = 0;
      }, 50);
    });
  });
  const sidebar = page.locator('[data-app-action-sidebar-scroll]');
  const target = sidebar.locator('[data-app-action-sidebar-project-id="b"]');
  assert.ok((await target.boundingBox()).y > (await sidebar.boundingBox()).height);
  await tabs().locator('.project').filter({ hasText: '网站' }).click();
  await page.waitForTimeout(240);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'composer');
  assert.equal(await target.getAttribute('data-ringside-located'), '');
  const row = await target.boundingBox();
  const list = await sidebar.boundingBox();
  assert.ok(row.y >= list.y && row.y + row.height <= list.y + list.height);
  await sidebar.evaluate(node => {
    node.dispatchEvent(new WheelEvent('wheel', { bubbles: true }));
    node.scrollTop = 0;
  });
  await page.waitForTimeout(650);
  assert.equal(await sidebar.evaluate(node => node.scrollTop), 0);
  assert.equal(await page.locator('[data-ringside-located]').count(), 0);
});
