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

async function openSettings(name) {
  await page.locator('#native-usage').click();
  await page.locator('#codex-ringside-tooltip').getByRole('button', { name, exact: true }).click();
}

test('click pins the hover panel until a second click, Escape or an outside click', async () => {
  assert.equal((await status()).placed, true);
  assert.equal(await page.locator('#codex-ringside-card').count(), 1);
  assert.equal(await page.locator('#native-usage > [data-transition-phase]').isVisible(), false);
  assert.equal(await page.locator('#codex-ringside-card [role="meter"]').count(), 2);
  const ring = page.locator('#native-usage');
  const tip = page.locator('#codex-ringside-tooltip');
  await ring.hover();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  assert.equal(await tip.isVisible(), false);
  await hover();
  await page.mouse.move(800, 20);
  await tip.waitFor({ state: 'hidden', timeout: 1500 });
  await hover();
  await ring.click();
  await page.mouse.move(800, 20);
  await page.waitForTimeout(250);
  assert.equal(await tip.isVisible(), true);
  assert.equal(await page.locator('#codex-ringside-panel').isVisible(), false);
  await ring.click();
  assert.equal(await tip.isVisible(), false);
  await ring.click();
  await page.mouse.click(800, 20);
  assert.equal(await tip.isVisible(), false);
  await ring.click();
  await page.keyboard.press('Escape');
  assert.equal(await tip.isVisible(), false);
  assert.equal(await page.evaluate(() => window.nativeOpens), 0);
});

test('the usage action preserves the native menu and ArrowDown focuses it before activation', async () => {
  await hover();
  const action = page.locator('#codex-ringside-tooltip').getByRole('button', { name: '用量菜单' });
  await action.click();
  assert.equal(await page.locator('#native-menu').isVisible(), true);
  assert.equal(await page.locator('#codex-ringside-panel').isVisible(), false);
  assert.equal(await page.locator('#codex-ringside-tooltip').isVisible(), false);
  assert.equal(await page.evaluate(() => window.nativeOpens), 1);
  await page.locator('#manage-usage').click();
  assert.equal(await page.evaluate(() => window.managedUsage), true);
  await page.locator('#native-usage').focus();
  await page.keyboard.press('ArrowDown');
  assert.equal(await action.evaluate(node => node === document.activeElement), true);
  assert.equal(await page.evaluate(() => window.nativeOpens), 1);
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#native-menu').isVisible(), true);
  assert.equal(await page.evaluate(() => window.nativeOpens), 2);
});

test('keyboard, right click and accessible click pin the same panel without opening settings or the native menu', async () => {
  const ring = page.locator('#native-usage');
  const tip = page.locator('#codex-ringside-tooltip');
  for (const activate of [
    () => ring.click({ button: 'right' }),
    () => ring.evaluate(button => button.click()),
    ...['Enter', 'Space', 'Shift+F10', 'ContextMenu'].map(key => () => ring.press(key))
  ]) {
    await activate();
    await page.mouse.move(800, 20);
    await page.waitForTimeout(220);
    assert.equal(await tip.isVisible(), true);
    assert.equal(await page.locator('#codex-ringside-panel').isVisible(), false);
    assert.equal(await page.evaluate(() => window.nativeOpens), 0);
    await page.keyboard.press('Escape');
    assert.equal(await tip.isVisible(), false);
  }
});

test('hover shows quota details and both settings pages and the native menu are reachable across the gap', async () => {
  await page.evaluate(() => window.setState('single'));
  await hover();
  const tip = page.locator('#codex-ringside-tooltip');
  const detail = await tip.innerText();
  for (const text of ['Pro 套餐', '20%', '11/5 07:54 重置', '12,346', '重置卡：3 张可用']) assert.ok(detail.includes(text), text);
  assert.deepEqual(await tip.locator('.ringside-actions button').allTextContents(), ['自动选择', '外观与布局', '用量菜单']);
  const appearance = tip.getByRole('button', { name: '外观与布局' });
  await appearance.hover();
  await page.waitForTimeout(220);
  await appearance.click();
  assert.equal(await page.locator('#codex-ringside-panel').getByRole('radio', { name: '图片', exact: true }).isVisible(), true);
  assert.equal(await tip.isVisible(), false);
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
  await openSettings('外观与布局');
  assert.equal(await page.locator('#codex-ringside-panel').isVisible(), true);
  assert.equal(await page.evaluate(() => window.nativeOpens), 0);
  await page.keyboard.press('Escape');
  await page.evaluate(() => document.getElementById('native-usage').remove());
  await page.waitForFunction(() => window.__codexRingsideCard.status().placed && !window.__codexRingsideCard.status().replacesNative);
  await page.locator('#codex-ringside-card').click();
  const tip = page.locator('#codex-ringside-tooltip');
  assert.equal(await tip.getByRole('button', { name: '用量菜单' }).count(), 0);
  await tip.getByRole('button', { name: '自动选择' }).click();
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

  await openSettings('外观与布局');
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
    assert.ok(rect.y + rect.height < (await page.locator('#native-usage').boundingBox()).y);
    await page.locator('#codex-ringside-tooltip').getByRole('button', { name: '外观与布局' }).focus();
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
  const content = tip.locator('.ringside-content');
  const footer = tip.locator('.ringside-actions');
  const before = await footer.boundingBox();
  assert.ok(before.y + before.height <= 480);
  assert.ok(await content.evaluate(node => node.scrollHeight > node.clientHeight));
  await content.evaluate(node => { node.scrollTop = node.scrollHeight; });
  assert.deepEqual(await footer.boundingBox(), before);
  for (const area of [tip, content, footer, tip.locator('.ringside-summary'), tip.locator('.ringside-usage-list')]) {
    assert.ok(await area.evaluate(node => node.clientWidth > 0 && node.scrollWidth <= node.clientWidth));
  }
});

test('Back restores the scrolled usage view and its focus while reopening starts at the top', async () => {
  await page.setViewportSize({ width: 320, height: 380 });
  await mockUsage();
  await hover();
  const tip = page.locator('#codex-ringside-tooltip');
  const content = tip.locator('.ringside-content');
  const action = tip.getByRole('button', { name: '自动选择' });
  await tip.getByRole('button', { name: '近 7 天' }).click();
  const offset = await content.evaluate(node => {
    node.scrollTop = node.scrollHeight;
    return node.scrollTop;
  });
  assert.ok(offset > 0);
  await action.click();
  await page.getByRole('button', { name: '返回用量面板' }).click();
  await page.mouse.move(310, 370);
  await page.waitForTimeout(250);
  assert.equal(await action.evaluate(node => node === document.activeElement), true);
  assert.equal(await content.evaluate(node => node.scrollTop), offset);
  assert.equal(await tip.getByRole('button', { name: '近 7 天' }).getAttribute('aria-pressed'), 'true');
  await page.keyboard.press('Escape');
  await hover();
  assert.equal(await content.evaluate(node => node.scrollTop), 0);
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
  await tip.getByRole('button', { name: '外观与布局' }).click();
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
  await page.addStyleTag({ content: `
    .macos-window-backdrop { position: fixed; inset: 0; z-index: -1; background: #222; }
    [data-app-shell-surface-backing]::before { content: ""; position: absolute; inset: 0; z-index: -1; background: #171717; }
  ` });
  const backingFill = () => backing.evaluate(node => getComputedStyle(node, '::before').backgroundColor);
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
  assert.equal(await backingFill(), 'rgba(0, 0, 0, 0)');
  assert.equal(await shell.evaluate(node => getComputedStyle(node).backgroundImage), 'none');
  assert.equal(await picture.isVisible(), true);

  await page.evaluate(() => window.setBackground({ source: 'glass' }));
  assert.equal((await background()).nativeGlass, true);
  assert.equal(await picture.isVisible(), false);
  await openSettings('外观与布局');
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
  assert.equal(await backingFill(), 'rgb(23, 23, 23)');
  assert.match(await shell.evaluate(node => getComputedStyle(node).backgroundImage), /^linear-gradient/);
  assert.equal(await nativeBackdrop.evaluate(node => getComputedStyle(node).zIndex), '-1');
});

test('browser panels and embedded webviews keep the native solid surface instead of custom backgrounds', async () => {
  await page.evaluate(() => {
    const main = document.querySelector('[data-app-shell-main-surface]');
    main.style.borderTopLeftRadius = '12px';
    main.style.borderBottomLeftRadius = '12px';
    main.insertAdjacentHTML('beforeend', `
      <div id="browser-titlebar" data-app-shell-focus-area="right-panel"
        style="position:absolute; top:0; right:0; width:420px; height:48px; background:transparent;">标签栏</div>
      <aside id="right-panel" data-app-shell-focus-area="right-panel"
        style="position:absolute; top:48px; right:0; bottom:0; width:420px;">
        <div id="right-panel-surface" class="electron:bg-surface" style="position:absolute; inset:0; background:var(--color-surface);">
          <div id="browser-tab-panel" role="tabpanel" data-app-shell-tab-panel-controller="right" aria-hidden="false" style="position:absolute; inset:0;">
            <div id="browser-chrome" data-browser-sidebar-chrome-expanded="true" style="position:absolute; inset:0;">
              <div id="browser-new-tab" data-new-tab-scroll-root="true" style="position:absolute; inset:0; background:var(--color-surface);"></div>
            </div>
          </div>
          <div id="diff-tab-panel" role="tabpanel" data-app-shell-tab-panel-controller="right" aria-hidden="true" inert style="position:absolute; inset:0; background:var(--color-surface);"></div>
        </div>
      </aside>
    `);
    document.body.insertAdjacentHTML('beforeend', `
      <div data-embedded-frame-host-root="true" style="position:fixed; inset:0; pointer-events:none;">
        <div data-browser-host-root="" style="position:fixed; inset:0; pointer-events:none;">
          <div id="floating-webview-host" data-browser-sidebar-webview="tab-1" data-app-shell-focus-area="right-panel"
            style="position:fixed; right:0; top:88px; width:420px; bottom:0; opacity:0.35; visibility:visible;">
            <webview style="width:100%; height:100%;"></webview>
          </div>
          <div id="hidden-capture-host" data-browser-sidebar-webview="tab-2"
            style="position:fixed; left:0; top:0; width:300px; height:300px; opacity:0.001; visibility:visible; pointer-events:none;">
            <webview style="width:100%; height:100%;"></webview>
          </div>
        </div>
      </div>
    `);
  });

  await page.evaluate(() => window.setBackground({ source: 'image', image: 'fixture.png' }));
  await page.waitForFunction(() => document.querySelectorAll('#codex-ringside-backdrop .ringside-backdrop-shield').length > 0);

  const initial = await page.evaluate(() => {
    const main = document.querySelector('[data-app-shell-main-surface]');
    const titlebar = document.getElementById('browser-titlebar');
    const rightPanel = document.getElementById('right-panel');
    const rightSurface = document.getElementById('right-panel-surface');
    const shields = [...document.querySelectorAll('#codex-ringside-backdrop .ringside-backdrop-shield')]
      .map(node => ({ rect: node.getBoundingClientRect().toJSON(), bg: getComputedStyle(node).backgroundColor }));
    return {
      mainBg: getComputedStyle(main).backgroundColor,
      titlebarBg: getComputedStyle(titlebar).backgroundColor,
      rightPanelBg: getComputedStyle(rightPanel).backgroundColor,
      rightSurfaceBg: getComputedStyle(rightSurface).backgroundColor,
      rightSurfacePageLayer: rightSurface.hasAttribute('data-ringside-page-layer'),
      rightPanelRect: rightPanel.getBoundingClientRect().toJSON(),
      titlebarRect: titlebar.getBoundingClientRect().toJSON(),
      shields
    };
  });

  assert.equal(initial.mainBg, 'rgba(0, 0, 0, 0)');
  assert.equal(initial.titlebarBg, 'rgb(255, 255, 255)');
  assert.equal(initial.rightPanelBg, 'rgb(255, 255, 255)');
  assert.equal(initial.rightSurfaceBg, 'rgb(255, 255, 255)');
  assert.equal(initial.rightSurfacePageLayer, false);
  // Both titlebar and panel are shielded, and the hidden 0.001-opacity capture host at left:0 is ignored.
  assert.equal(initial.shields.every(shield => shield.bg === 'rgb(255, 255, 255)'), true);
  assert.equal(initial.shields.some(shield => shield.rect.left < 50), false);
  assert.equal(initial.shields.some(shield => Math.abs(shield.rect.width - initial.rightPanelRect.width) < 2
    && Math.abs(shield.rect.top - initial.rightPanelRect.top) < 2), true);
  assert.equal(initial.shields.some(shield => Math.abs(shield.rect.height - initial.titlebarRect.height) < 2
    && Math.abs(shield.rect.top - initial.titlebarRect.top) < 2), true);

  // Resizing the split browser panel updates the shield width on the next frame.
  await page.evaluate(() => {
    document.getElementById('browser-titlebar').style.width = '540px';
    document.getElementById('right-panel').style.width = '540px';
    document.getElementById('floating-webview-host').style.width = '540px';
  });
  await page.waitForFunction(() => [...document.querySelectorAll('#codex-ringside-backdrop .ringside-backdrop-shield')]
    .some(node => Math.abs(node.getBoundingClientRect().width - 540) < 2));

  // Switching the right panel from the browser tab to a non-browser tab restores the custom background there.
  await page.evaluate(() => {
    const browserTab = document.getElementById('browser-tab-panel');
    const diffTab = document.getElementById('diff-tab-panel');
    browserTab.setAttribute('aria-hidden', 'true');
    browserTab.setAttribute('inert', '');
    diffTab.setAttribute('aria-hidden', 'false');
    diffTab.removeAttribute('inert');
    document.getElementById('floating-webview-host').style.visibility = 'hidden';
  });
  await page.waitForFunction(() => document.querySelectorAll('#codex-ringside-backdrop .ringside-backdrop-shield').length === 0);
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('right-panel-surface')).backgroundColor), 'rgba(0, 0, 0, 0)');
  assert.equal(await page.evaluate(() => document.querySelectorAll('[data-ringside-browser-region]').length), 0);

  // Switching back to the browser tab re-shields it and clears data-ringside-page-layer on its ancestors.
  await page.evaluate(() => {
    const browserTab = document.getElementById('browser-tab-panel');
    const diffTab = document.getElementById('diff-tab-panel');
    browserTab.setAttribute('aria-hidden', 'false');
    browserTab.removeAttribute('inert');
    diffTab.setAttribute('aria-hidden', 'true');
    diffTab.setAttribute('inert', '');
    document.getElementById('floating-webview-host').style.visibility = 'visible';
  });
  await page.waitForFunction(() => document.querySelectorAll('#codex-ringside-backdrop .ringside-backdrop-shield').length > 0);
  assert.equal(await page.evaluate(() => document.getElementById('right-panel-surface').hasAttribute('data-ringside-page-layer')), false);

  // Turning off the background removes all browser region markers and shields.
  await page.evaluate(() => window.setBackground({ source: 'default' }));
  assert.equal(await page.evaluate(() => document.querySelectorAll('#codex-ringside-backdrop .ringside-backdrop-shield').length), 0);
  assert.equal(await page.evaluate(() => document.querySelectorAll('[data-ringside-browser-region]').length), 0);
});

test('appearance follows the host theme and rolls back a rejected theme change', async () => {
  await openSettings('外观与布局');
  const panel = page.locator('#codex-ringside-panel');
  const mode = name => panel.getByRole('radio', { name, exact: true });
  assert.equal(await mode('跟随系统').getAttribute('aria-checked'), 'true');
  await mode('深色').click();
  assert.equal(await panel.evaluate(node => getComputedStyle(node).colorScheme), 'dark');
  await page.evaluate(() => { window.failThemeWrite = true; });
  await mode('浅色').click();
  await panel.getByText('无法切换外观模式').waitFor({ timeout: 2000 });
  assert.equal(await mode('深色').getAttribute('aria-checked'), 'true');
  assert.equal(await mode('浅色').getAttribute('aria-checked'), 'false');
  assert.equal(await panel.evaluate(node => getComputedStyle(node).colorScheme), 'dark');
});

test('appearance fits with an image enabled and Escape backs out of crop, editor and settings in order', async () => {
  await page.setViewportSize({ width: 900, height: 760 });
  await page.evaluate(() => window.setBackground({ source: 'image', image: 'fixture.png' }));
  await openSettings('外观与布局');
  const panel = page.locator('#codex-ringside-panel');
  const edit = panel.getByRole('button', { name: '编辑图片' });
  const crop = panel.getByRole('button', { name: '裁剪', exact: true });
  await panel.getByRole('radio', { name: '跟随系统' }).waitFor({ timeout: 2000 });
  assert.ok(await panel.getByRole('tabpanel').evaluate(node => node.scrollHeight <= node.clientHeight + 1));
  assert.equal(await panel.getByRole('switch', { name: '显示生成速率' }).isVisible(), true);
  assert.equal(await panel.getByRole('radio', { name: '项目常显' }).isVisible(), true);
  assert.equal(await panel.getByRole('slider', { name: '高概率提醒阈值' }).isVisible(), true);
  assert.equal(await crop.isVisible(), false);
  await edit.press('Enter');
  await crop.press('Enter');
  assert.equal(await panel.getByRole('button', { name: '匹配窗口' }).isVisible(), true);
  assert.ok(await panel.locator('.ringside-frame').evaluate(frame => {
    const bounds = frame.getBoundingClientRect();
    return [...frame.querySelectorAll('.ringside-crop-handle')].every(handle => {
      const rect = handle.getBoundingClientRect();
      return rect.top >= bounds.top && rect.bottom <= bounds.bottom && rect.left >= bounds.left && rect.right <= bounds.right;
    });
  }));
  await page.keyboard.press('Escape');
  assert.ok(await crop.evaluate(node => node === document.activeElement));
  await page.keyboard.press('Escape');
  assert.equal(await edit.evaluate(node => node === document.activeElement), true);
  assert.equal(await crop.isVisible(), false);
  await page.keyboard.press('Escape');
  assert.equal(await panel.isVisible(), false);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'native-usage');
});

test('the reset radar threshold moves in five-point steps and survives disabling reminders', async () => {
  await openSettings('外观与布局');
  const panel = page.locator('#codex-ringside-panel');
  const toggle = panel.getByRole('switch', { name: '全站重置预测提醒' });
  const threshold = panel.getByRole('slider', { name: '高概率提醒阈值' });
  assert.equal(await threshold.inputValue(), '40');
  await threshold.press('ArrowRight');
  assert.equal(await threshold.inputValue(), '45');
  await toggle.click();
  assert.equal(await threshold.isVisible(), false);
  await toggle.click();
  assert.equal(await threshold.inputValue(), '45');
});

test('the background panel can replace a missing saved image and switch images without electronBridge', async () => {
  await page.evaluate(() => { delete window.electronBridge; });
  await page.evaluate(config => window.__codexRingsideBackground.apply({
    key: 'missing', config, image: null, screens: [], error: '无法读取图片'
  }), normalizeBackground({ source: 'image', image: '/missing.png' }));
  await openSettings('外观与布局');
  const panel = page.locator('#codex-ringside-panel');
  assert.equal(await panel.getByText('无法读取图片').isVisible(), true);
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser', { timeout: 2000 }),
    panel.getByRole('button', { name: '选择图片' }).click({ timeout: 2000 })
  ]);
  await chooser.setFiles(path.join(__dirname, '../src/presets/wallpaper.png'));
  await page.waitForFunction(() => window.__codexRingsideBackground.status().applied);
  await panel.getByRole('button', { name: '编辑图片' }).click();
  assert.equal(await panel.getByRole('button', { name: '更换图片' }).isVisible(), true);
  await panel.getByRole('button', { name: '返回外观与布局' }).click();

  await page.keyboard.press('Escape');
  assert.equal(await panel.isVisible(), false);
  await page.evaluate(() => window.__codexRingsideBackground.notify('无法读取图片：bad.png'));
  await openSettings('外观与布局');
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

test('a Recents-only placeholder stops spinning without a DOM change or opening the section', async () => {
  await mountTasks();
  await page.evaluate(() => {
    const section = document.querySelector('#recent');
    section.inert = true;
    section.setAttribute('data-app-action-sidebar-section-collapsed', 'true');
    const row = section.firstElementChild;
    const key = 'local:client-new-thread:example';
    row.dataset.appActionSidebarThreadId = key;
    row.dataset.appActionSidebarThreadHostId = 'local';
    row.querySelector('[data-thread-title]').textContent = '临时任务';
    const summary = { hostId: 'local', conversationId: 'example', threadRuntimeStatus: { type: 'active' }, hasUnreadTurn: false };
    const value = { subs: {}, last: { key, kind: 'local', summary } };
    const familyBindings = new Map([['history', new Map([[key, { value }]])]]);
    const catalogReader = { appScope: { node: { familyBindings } } };
    section.__reactFiber$mock = { memoizedProps: { data: { history: { catalog: { catalogReader } } } } };
    window.recentSummary = summary;
    window.__ringsideTaskTabs.place();
  });
  const task = tabs().locator('.task').filter({ hasText: '临时任务' });
  assert.equal(await task.getAttribute('data-state'), 'running');
  await page.evaluate(() => {
    window.recentSummary.threadRuntimeStatus.type = 'idle';
    window.recentSummary.hasUnreadTurn = true;
  });
  await tabs().locator('[data-state=review]').filter({ hasText: '临时任务' }).waitFor();
  await page.evaluate(() => { window.recentSummary.hasUnreadTurn = false; });
  await task.waitFor({ state: 'detached' });
  assert.equal(await tabs().locator('[data-state=running]').innerText(), '修复登录流程');
  assert.equal(await page.locator('#recent [data-sidebar-indicator=working]').count(), 1);
  assert.deepEqual(await page.evaluate(() => window.visits), []);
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
  await openSettings('外观与布局');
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

// Match the Codex home editor and the native picker's draft-specific API.
// A normal menu click could save a new default, so keep that path observable.
async function mountDraft(enabled = true, catalog = null) {
  page.setDefaultTimeout(3000);
  await page.evaluate(buildBootstrapScript());
  await page.evaluate(async ({ enabled, catalog }) => {
    if (enabled) await window.setBackground({ autoEffort: true });
    const root = document.createElement('div');
    root.dataset.codexComposerRoot = '';
    root.dataset.composerPlacement = 'home';
    root.innerHTML = `<div data-codex-composer="true" class="ProseMirror" contenteditable="true"></div>
      <button data-composer-navigation-target="reasoning" data-selected-reasoning-effort="medium">中</button>
      <button id="send">发送</button>`;
    document.querySelector('main').append(root);
    const button = root.querySelector('button');
    const calls = [];
    const model = catalog?.regularModel ?? 'test-model';
    const supportedReasoningEfforts = ['low', 'medium', 'high', 'xhigh'].map(reasoningEffort => ({ reasoningEffort }));
    const picker = {
      model, reasoningEffort: 'medium', models: [{ model, supportedReasoningEfforts }],
      powerSelections: supportedReasoningEfforts.map(option => ({ ...option, model })),
      onBeforeSelectModel: name => name === model, onSelectModel: () => calls.push('global')
    };
    const draft = { draftSettings: { isManuallyChanged: false, modelSettings: null },
      isNewThreadDraft: true, updateDraftSettings() {} };
    function select(effort, persist = true, name = picker.model, serviceTier) {
      picker.model = name;
      picker.reasoningEffort = button.dataset.selectedReasoningEffort = effort;
      selection.modelSettings = { model: name, reasoningEffort: effort };
      draft.draftSettings = { ...draft.draftSettings, isManuallyChanged: true, modelSettingsPersistAsDefault: persist,
        modelSettings: selection.modelSettings };
      if (catalog) updatePicker(serviceTier);
    }
    const selection = {
      modelSettings: { model, reasoningEffort: 'medium' },
      async selectComposerModelAndReasoningEffort(name, effort, before, options) {
        before();
        calls.push([name, effort, options]);
        select(effort, options.persistAsDefault, name, options.serviceTier);
        return true;
      }
    };
    const owner = { memoizedProps: { conversationId: null, surfacePlacement: { kind: 'home' } },
      updateQueue: { memoCache: { data: [[null, { conversationId: null, modelSelection: selection }], [draft]] } },
      return: { stateNode: root } };
    button.__reactFiber$fixture = { return: { memoizedProps: picker, return: owner } };
    window.nativeDraft = { root, button, calls, select, picker, draft, owner, selection };
    if (!catalog) return;

    // In model mode the slider contains only the active model. Other models
    // and their eligible tiers come from the catalog and account, respectively.
    picker.models = Object.values(catalog).map(model => ({
      model, hidden: false, defaultReasoningEffort: 'medium', supportedReasoningEfforts: [...supportedReasoningEfforts],
      serviceTiers: [{ id: 'priority', name: 'Fast' }, { id: 'ultrafast', name: 'Ultrafast' }]
    }));
    picker.modelOptions = picker.models.map(model => ({ model, disabledReason: null }));
    picker.selectionMode = 'model';
    picker.onBeforeSelectModel = name => picker.models.some(info => info.model === name);
    picker.onSelectServiceTier = () => calls.push('global');
    picker.selectedServiceTier = null;
    picker.serviceTierOptionsLoading = false;
    const speed = {
      serviceTierAccess: { fast: true, ultrafast: true }, hasManagedNewThreadServiceTier: false,
      serviceTierSettings: { isLoading: false, pendingServiceTier: null, selectedServiceTier: null,
        selectedServiceTierForModel: id => picker.models.find(info => info.model === id)?.serviceTiers
          .find(tier => tier.id === picker.selectedServiceTier)?.id ?? null }
    };
    function updatePicker(tier) {
      const info = picker.models.find(item => item.model === picker.model);
      picker.powerSelections = info.supportedReasoningEfforts.map(option => ({ ...option, model: picker.model }));
      picker.serviceTierOptions = [{ value: null, iconKind: null, tier: null }, ...info.serviceTiers.map(tier =>
        ({ value: tier.id, iconKind: tier.id === 'priority' ? 'fast' : tier.id, tier }))];
      if (tier !== undefined) draft.draftSettings.serviceTier = { value: tier ?? 'default' };
      picker.selectedServiceTier = tier === undefined ? speed.serviceTierSettings.selectedServiceTierForModel(info.model) : tier;
      speed.serviceTierSettings.selectedServiceTier = picker.selectedServiceTier;
      speed.serviceTierSettings.availableOptions = picker.serviceTierOptions;
    }
    updatePicker();
    window.nativeDraft.speed = speed;
    owner.updateQueue.memoCache.data.push([speed, new Set(supportedReasoningEfforts.map(item => item.reasoningEffort))]);
  }, { enabled, catalog });
  return page.locator('[data-codex-composer="true"]');
}

const effortCalls = () => page.evaluate(() => window.nativeDraft.calls);
const awaitEffort = value => page.waitForFunction(effort =>
  window.nativeDraft.button.dataset.selectedReasoningEffort === effort, value);

// Newer clients cache the same selection object several times. The draft
// context still carries the conversation ID, but no longer wraps the API.
async function useDirectSelection(thread = false) {
  await page.evaluate(thread => {
    const { owner, selection } = window.nativeDraft;
    const data = owner.updateQueue.memoCache.data;
    data[0] = [selection, { conversationId: null, isNewThreadDraft: !thread }];
    data.push([selection, selection]);
  }, thread);
}

test('automatic effort uses the directly cached selection only for the active draft', async () => {
  const editor = await mountDraft();
  await useDirectSelection();
  await editor.fill('排查崩溃');
  await awaitEffort('high');
  assert.deepEqual(await effortCalls(), [['test-model', 'high', { persistAsDefault: false }]]);
});

test('automatic effort is opt-in, stays in the draft and respects subsequent manual choices', async () => {
  const editor = await mountDraft(false);
  await page.evaluate(() => {
    const send = window.__codexRingsideSend;
    window.packets = [];
    window.__codexRingsideSend = text => { window.packets.push(JSON.parse(text)); return send(text); };
  });
  await editor.fill('请修改这个错别字');
  await page.waitForTimeout(250);
  assert.deepEqual(await effortCalls(), []);
  await openSettings('自动选择');
  const toggle = page.getByRole('switch', { name: '自动选择思考强度' });
  assert.equal(await toggle.getAttribute('aria-checked'), 'false');
  await toggle.click();
  assert.equal(await toggle.getAttribute('aria-checked'), 'true');
  await page.keyboard.press('Escape');
  await editor.focus();
  await awaitEffort('low');
  await page.evaluate(buildBootstrapScript());
  await editor.fill('先排查生产环境的内存泄漏，再跨服务重构缓存并做压力测试');
  await awaitEffort('xhigh');
  await page.evaluate(() => window.nativeDraft.select('medium'));
  await editor.fill('排查登录崩溃的根因');
  await page.waitForTimeout(250);
  assert.deepEqual(await effortCalls(), [
    ['test-model', 'low', { persistAsDefault: false }],
    ['test-model', 'xhigh', { persistAsDefault: false }]
  ]);
  assert.deepEqual(await page.evaluate(() => window.packets), [{ autoEffort: true }]);
  assert.equal(await editor.innerText(), '排查登录崩溃的根因');
});

test('automatic effort handles IME composition, dictation and quick sends without consuming Enter', async () => {
  const editor = await mountDraft();
  await editor.focus();
  await editor.dispatchEvent('compositionstart');
  await editor.evaluate(node => { node.textContent = '排查登录崩溃'; });
  await page.waitForTimeout(250);
  assert.deepEqual(await effortCalls(), []);
  await editor.dispatchEvent('compositionend');
  await awaitEffort('high');
  await editor.evaluate(node => { node.firstChild.data = '翻译一段文案'; });
  await awaitEffort('low');
  const sent = await editor.evaluate(node => {
    node.textContent = '给首页增加一个按钮';
    node.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste' }));
    const accepted = node.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    return [accepted, window.nativeDraft.picker.reasoningEffort];
  });
  assert.deepEqual(sent, [true, 'medium']);
  await editor.fill('排查崩溃');
  await page.locator('#send').click();
  assert.equal((await effortCalls()).at(-1)[1], 'high');
});

test('automatic effort skips conversations, unsupported or locked levels and incompatible pickers', async () => {
  const editor = await mountDraft();
  await editor.focus();
  await editor.evaluate(node => {
    const { picker, draft, root, owner, button, select } = window.nativeDraft;
    const trySend = () => {
      node.textContent = '排查崩溃';
      node.dispatchEvent(new InputEvent('input', { bubbles: true }));
      node.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    };
    const blocked = (object, key, value) => {
      const old = object[key];
      object[key] = value;
      trySend();
      object[key] = old;
    };
    blocked(root.dataset, 'composerPlacement', 'thread');
    blocked(owner.memoizedProps, 'conversationId', 'existing');
    blocked(root, 'inert', true);
    blocked(draft, 'isNewThreadDraft', false);
    blocked(picker, 'reasoningEffortDisabled', true);
    blocked(picker, 'lockedModelSlug', picker.model);
    blocked(picker, 'open', true);
    blocked(picker, 'models', []);
    blocked(picker.powerSelections[2], 'isLocked', true);
    blocked(picker.powerSelections[2], 'isCurrentOnly', true);
    blocked(picker, 'onBeforeSelectModel', () => false);
    blocked(button, '__reactFiber$fixture', null);
    blocked(owner, 'updateQueue', null);
    select('low');
    trySend();
  });
  await page.waitForTimeout(250);
  assert.deepEqual(await effortCalls(), []);
});

test('automatic effort waits for the picker and uses the current React tree after a remount', async () => {
  const editor = await mountDraft();
  await page.evaluate(() => {
    const { button, picker, selection } = window.nativeDraft;
    picker.lockedModelSlug = 'another-model';
    selection.modelSettings.isLoading = true;
    const current = button.__reactFiber$fixture;
    button.__reactFiber$fixture = { alternate: current, return: { stateNode: { current: {} } } };
  });
  await editor.fill('排查崩溃');
  await page.waitForTimeout(250);
  assert.deepEqual(await effortCalls(), []);
  await page.evaluate(() => { window.nativeDraft.selection.modelSettings.isLoading = false; });
  await awaitEffort('high');
  assert.deepEqual(await effortCalls(), [['test-model', 'high', { persistAsDefault: false }]]);
  await editor.evaluate(node => node.replaceWith(node.cloneNode(false)));
  await editor.fill('修复拼写错误');
  await awaitEffort('low');
});

test('automatic effort rechecks navigation and cancels pending work on disable and uninstall', async () => {
  const editor = await mountDraft();
  // Keep the pending edit from firing between Playwright calls on slow runners.
  const epoch = Date.now();
  await page.clock.install({ time: epoch });
  await page.clock.pauseAt(epoch + 1000);
  await editor.fill('排查崩溃');
  await page.evaluate(() => { window.nativeDraft.root.dataset.composerPlacement = 'thread'; });
  await page.clock.runFor(250);
  assert.deepEqual(await effortCalls(), []);
  await page.evaluate(() => { window.nativeDraft.root.dataset.composerPlacement = 'home'; });
  await editor.fill('修改错别字');
  await page.evaluate(() => window.setBackground({ autoEffort: false }));
  await page.clock.runFor(250);
  assert.deepEqual(await effortCalls(), []);
  await page.evaluate(() => window.setBackground({ autoEffort: true }));
  await page.clock.runFor(250);
  await awaitEffort('low');
  await editor.fill('排查崩溃');
  await page.evaluate(() => window.__ringsideAutoEffort.destroy());
  await editor.fill('给首页增加一个按钮');
  await page.clock.runFor(250);
  assert.equal((await effortCalls()).length, 1);
});

async function mountJudge(prefs = {}, catalog = null) {
  const editor = await mountDraft(true, catalog);
  await page.evaluate(async prefs => {
    window.judgments = [];
    window.__codexRingsideJudgeEffort = data => window.judgments.push(JSON.parse(data));
    window.__codexRingsideBackground.setEffortModels([
      { id: 'gpt-6.2-sol', label: 'GPT-6.2 Sol' }, { id: 'gpt-6.3-astra', label: 'GPT-6.3 Astra' },
      { id: 'gpt-6-luna', label: 'GPT-6 Luna' }
    ]);
    await window.setBackground({ effortJudge: 'gpt-6.2-sol', ...prefs });
  }, prefs);
  return editor;
}

const replyEffort = effort => page.evaluate(effort => {
  window.__ringsideAutoEffort.receive({ id: window.judgments[0].id, effort });
}, effort);

test('settings actions open the requested tab and keyboard navigation returns to the usage panel', async () => {
  await openSettings('外观与布局');
  const panel = page.getByRole('dialog', { name: 'Ringside 设置' });
  const appearance = panel.getByRole('tab', { name: '外观与布局' });
  const tasks = panel.getByRole('tab', { name: '自动选择' });
  const selected = () => panel.getByRole('tab', { selected: true }).innerText();
  assert.equal(await selected(), '外观与布局');
  await appearance.focus();
  await page.keyboard.press('ArrowRight');
  assert.equal(await selected(), '自动选择');
  assert.equal(await tasks.evaluate(tab => tab === document.activeElement), true);
  assert.equal(await panel.getByRole('tabpanel').count(), 1);
  assert.equal(await panel.getByRole('combobox', { name: '最高强度' }).isDisabled(), true);
  await page.keyboard.press('End');
  assert.equal(await selected(), '外观与布局');
  await page.keyboard.press('Home');
  assert.equal(await selected(), '自动选择');
  await panel.getByRole('button', { name: '关闭设置' }).click();
  assert.equal(await page.evaluate(() => document.activeElement.id), 'native-usage');
  assert.equal(await page.locator('#codex-ringside-tooltip').isVisible(), false);
  await page.keyboard.press('Enter');
  const tip = page.locator('#codex-ringside-tooltip');
  assert.equal(await tip.isVisible(), true);
  await tip.getByRole('button', { name: '外观与布局' }).press('Enter');
  assert.equal(await selected(), '外观与布局');
  await panel.getByRole('button', { name: '返回用量面板' }).press('Enter');
  assert.equal(await panel.isVisible(), false);
  assert.equal(await tip.isVisible(), true);
  await tip.getByRole('button', { name: '自动选择' }).click();
  assert.equal(await selected(), '自动选择');
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'native-usage');
  assert.equal(await tip.isVisible(), false);
});

test('effort scale supports clicking, dragging either endpoint and crossing without saving transient settings', async () => {
  await mountJudge({ effortJudge: '' });
  await page.evaluate(() => {
    const send = window.__codexRingsideSend;
    window.packets = [];
    window.__codexRingsideSend = text => { window.packets.push(JSON.parse(text)); return send(text); };
  });
  await openSettings('自动选择');
  const scale = page.locator('.ringside-scale');
  const active = () => scale.locator('[data-in-range]').allTextContents();
  const step = name => scale.getByText(name, { exact: true });
  const center = async name => {
    const { x, y, width, height } = await step(name).boundingBox();
    return [x + width / 2, y + height / 2];
  };
  assert.deepEqual(await active(), ['轻度', '中', '高', '极高']);
  await step('Ultra').click();
  assert.deepEqual(await active(), ['轻度', '中', '高', '极高', 'Max', 'Ultra']);
  await page.mouse.move(...await center('轻度'));
  await page.mouse.down();
  await page.mouse.move(...await center('高'), { steps: 5 });
  assert.deepEqual(await active(), ['高', '极高', 'Max', 'Ultra']);
  assert.deepEqual(await page.evaluate(() => window.packets), [{ effortMax: 'ultra' }]);
  await page.mouse.up();
  await step('Ultra').dragTo(step('中'));
  assert.deepEqual(await active(), ['中', '高']);
  assert.deepEqual(await page.evaluate(() => window.packets), [
    { effortMax: 'ultra' }, { effortMin: 'high', effortMax: 'ultra' }, { effortMin: 'medium', effortMax: 'high' }
  ]);
  await page.getByRole('combobox', { name: '最低强度' }).selectOption('max');
  assert.deepEqual(await active(), ['Max']);
  await step('Max').dragTo(step('Ultra'));
  assert.deepEqual(await active(), ['Max', 'Ultra']);
  await page.evaluate(buildBootstrapScript());
  assert.equal(await page.getByRole('combobox', { name: '最高强度' }).inputValue(), 'ultra');
  assert.equal(await page.getByRole('combobox', { name: '最低强度' }).inputValue(), 'max');
});

test('settings header stays visible on small screens with long models, in both color schemes', async () => {
  await mountExecution({ effortJudge: models.simpleModel });
  await page.setViewportSize({ width: 320, height: 430 });
  await page.evaluate(models => window.__codexRingsideBackground.setEffortModels(
    Object.values(models).map(id => ({ id, label: id.repeat(8) }))
  ), models);
  await openSettings('自动选择');
  const panel = page.locator('#codex-ringside-panel');
  const header = panel.locator('.ringside-toolbar');
  const fits = () => panel.evaluate(n => {
    const bounds = n.getBoundingClientRect();
    return bounds.left >= 0 && bounds.right <= innerWidth && bounds.top >= 0 && bounds.bottom <= innerHeight &&
      [...n.querySelectorAll('.ringside-page')].every(e => e.scrollWidth === e.clientWidth) &&
      [...n.querySelectorAll('button,select,input,.ringside-frame')].filter(e => e.checkVisibility()).every(e => {
        const r = e.getBoundingClientRect();
        return r.left >= bounds.left && r.right <= bounds.right;
      });
  });
  for (const dark of [false, true]) {
    await page.evaluate(dark => document.documentElement.classList.toggle('dark', dark), dark);
    assert.equal(await panel.evaluate(n => getComputedStyle(n).colorScheme), dark ? 'dark' : 'light');
    const body = panel.getByRole('tabpanel');
    const top = await header.boundingBox();
    await panel.getByRole('checkbox', { name: '允许 Ultra Fast' }).click();
    assert.deepEqual(await header.boundingBox(), top);
    assert.equal(await body.evaluate(n => n.scrollHeight > n.clientHeight && n.scrollTop > 0 &&
      n.scrollWidth === n.clientWidth), true);
    assert.ok(await fits());
    await panel.getByRole('tab', { name: '外观与布局' }).click();
    await page.evaluate(() => window.setBackground({ source: 'image', image: 'fixture.png' }));
    assert.ok(await fits());
    await panel.getByRole('button', { name: '编辑图片' }).click();
    assert.ok(await fits());
    await panel.getByRole('button', { name: '裁剪', exact: true }).click();
    assert.ok(await fits());
    await panel.getByRole('button', { name: '取消', exact: true }).click();
    await panel.getByRole('button', { name: '返回外观与布局' }).click();
    await panel.getByRole('tab', { name: '自动选择' }).click();
  }
});

test('the judge picker separates local rules from models and Escape dismisses only the menu', async () => {
  await mountJudge({ effortJudge: '' });
  await page.setViewportSize({ width: 320, height: 430 });
  await openSettings('自动选择');
  const panel = page.getByRole('dialog', { name: 'Ringside 设置' });
  const judge = panel.getByRole('combobox', { name: '判断模型' });
  await judge.click();
  const local = judge.locator('option:checked');
  assert.equal(await local.innerText(), '本机规则');
  assert.match(await judge.locator('legend').innerText(), /提交前发送草稿.*额外额度/);
  const recommended = judge.locator('optgroup option[data-recommended]');
  assert.equal(await recommended.getAttribute('value'), 'gpt-6-luna');
  assert.equal(await recommended.evaluate(node => getComputedStyle(node).textAlign), 'left');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Escape');
  assert.equal(await panel.isVisible(), true);
  assert.equal(await judge.evaluate(node => document.activeElement === node && !node.matches(':open')), true);
  assert.equal(await judge.inputValue(), '');
  await judge.click();
  await recommended.click();
  assert.equal(await judge.inputValue(), 'gpt-6-luna');
  await judge.click();
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  assert.equal(await judge.inputValue(), 'gpt-6.3-astra');
  await page.keyboard.press('Escape');
  assert.equal(await panel.isVisible(), false);
});

test('upgrading the settings panel rebinds the task bar and classifier in the open window', async () => {
  await mountTasks();
  await page.evaluate(() => { window.__codexRingsideBackground.version = 0; });
  const editor = await mountJudge();
  await tabs().getByRole('button', { name: '底部任务栏设置' }).click();
  assert.equal(await page.getByRole('tab', { name: '自动选择' }).isVisible(), true);
  await page.keyboard.press('Escape');
  await editor.fill('修正标题中的错别字');
  await page.locator('#ringside-judging').waitFor();
  assert.equal(await page.evaluate(() => window.judgments[0].model), 'gpt-6.2-sol');
});

test('effort bounds, judge choices and the disclosure appear together and retain a valid interval', async () => {
  const editor = await mountJudge({ effortJudge: '' });
  await openSettings('自动选择');
  const field = name => page.getByRole('combobox', { name });
  const min = field('最低强度'), max = field('最高强度'), judge = field('判断模型');
  assert.equal(await min.inputValue(), 'low');
  assert.equal(await max.inputValue(), 'xhigh');
  assert.equal(await judge.inputValue(), '');
  assert.match(await page.locator('#ringside-effort-warning').innerText(), /额外额度/);
  await min.selectOption('max');
  assert.equal(await max.inputValue(), 'max');
  await max.selectOption('high');
  assert.equal(await min.inputValue(), 'high');
  await judge.selectOption({ label: 'GPT-6.2 Sol' });
  await page.evaluate(buildBootstrapScript());
  assert.equal(await judge.inputValue(), 'gpt-6.2-sol');
  await page.keyboard.press('Escape');
  await editor.fill('修改一个错别字');
  await awaitEffort('high');
  await page.waitForTimeout(1650);
  assert.deepEqual(await page.evaluate(() => window.judgments), []);
  // Changing the bounds can reclassify the previous draft before the next fill on slow runners.
  await editor.clear();
  await page.evaluate(() => window.setBackground({ effortMin: 'medium', effortMax: 'high' }));
  await editor.fill('思考强度：Ultra。修改一个错别字');
  await page.waitForTimeout(250);
  assert.equal((await effortCalls()).length, 1);
  await editor.fill('思考强度：轻度。排查生产环境崩溃');
  await awaitEffort('medium');
  await page.waitForTimeout(1650);
  assert.deepEqual(await page.evaluate(() => window.judgments), []);
});

test('a judge sees a bounded first draft and its reply is clamped without changing the execution model', async () => {
  const editor = await mountJudge({ effortMin: 'medium', effortMax: 'high' });
  await editor.fill('修改一个错别字');
  await editor.fill('只修复拼写错误' + 'x'.repeat(6000) + '结尾');
  await page.locator('#ringside-judging').waitFor();
  const requests = await page.evaluate(() => window.judgments);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].model, 'gpt-6.2-sol');
  assert.equal(requests[0].text.length, 4096);
  assert.match(requests[0].text, /^只修复拼写错误.*结尾$/);
  assert.deepEqual(await effortCalls(), []);
  await replyEffort('ultra');
  await awaitEffort('high');
  assert.equal(await page.locator('#ringside-judging').count(), 0);
  assert.deepEqual(await effortCalls(), [['test-model', 'high', { persistAsDefault: false }]]);
  await page.locator('#send').focus();
  await editor.focus();
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => window.judgments.length), 1);
  assert.equal((await effortCalls()).length, 1);
});

test('after the first question no follow-up is classified, even with the same editor and a late reply', async () => {
  const editor = await mountJudge();
  await editor.fill('给首页增加按钮');
  await page.locator('#ringside-judging').waitFor();
  await editor.evaluate(node => {
    const { root, owner, draft } = window.nativeDraft;
    node.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Enter' }));
    root.dataset.composerPlacement = 'thread';
    owner.memoizedProps.conversationId = 'started';
    draft.isNewThreadDraft = false;
  });
  await replyEffort('xhigh');
  await editor.fill('接着排查生产环境故障');
  await page.evaluate(buildBootstrapScript());
  await editor.fill('继续。改一处错别字');
  await page.waitForTimeout(1850);
  assert.deepEqual(await effortCalls(), []);
  assert.equal(await page.locator('#ringside-judging').count(), 0);
  const packets = await page.evaluate(() => window.judgments);
  assert.equal(packets.length, 2);
  assert.deepEqual(packets[1], { id: packets[0].id, cancel: true });
});

test('manual overrides and disabling model judgment invalidate in-flight replies', async () => {
  const editor = await mountJudge();
  await editor.fill('修改一个错别字');
  await awaitEffort('low');
  await page.locator('#ringside-judging').waitFor();
  await page.evaluate(() => window.nativeDraft.select('medium'));
  await replyEffort('xhigh');
  await page.evaluate(() => window.setBackground({ effortJudge: '' }));
  await editor.fill('排查崩溃');
  await page.waitForTimeout(250);
  assert.equal((await effortCalls()).length, 1);
  assert.equal(await page.evaluate(() => window.nativeDraft.picker.reasoningEffort), 'medium');
});

test('an unavailable judge, early send or an invalid reply leaves the local decision in place', async () => {
  const editor = await mountJudge();
  await page.evaluate(() => window.__codexRingsideBackground.setEffortModels([]));
  await editor.fill('修复错别字');
  await awaitEffort('low');
  await page.waitForTimeout(1600);
  assert.deepEqual(await page.evaluate(() => window.judgments), []);
  await page.evaluate(() => window.__codexRingsideBackground.setEffortModels([{ id: 'gpt-6.2-sol' }]));
  await editor.fill('排查登录失败的根因');
  await page.locator('#send').click();
  await awaitEffort('high');
  await page.waitForTimeout(1700);
  assert.deepEqual(await page.evaluate(() => window.judgments), []);
  await editor.fill('Translate this');
  await page.locator('#ringside-judging').waitFor();
  await replyEffort('invalid');
  assert.equal(await page.evaluate(() => window.nativeDraft.picker.reasoningEffort), 'low');
  assert.equal(await page.locator('#ringside-judging').count(), 0);
});

test('a restored draft and a rapid account change never send existing text to the new login', async () => {
  const editor = await mountJudge();
  await editor.focus();
  await editor.evaluate(node => { node.textContent = '排查登录失败'; });
  await awaitEffort('high');
  await page.waitForTimeout(1600);
  assert.deepEqual(await page.evaluate(() => window.judgments), []);
  await editor.fill('修改一个错别字');
  await awaitEffort('low');
  await page.evaluate(() => {
    window.__codexRingsideBackground.setEffortModels([]);
    window.__codexRingsideBackground.setEffortModels([{ id: 'gpt-6.2-sol' }]);
  });
  await page.waitForTimeout(1800);
  assert.deepEqual(await page.evaluate(() => window.judgments), []);
  await editor.fill('增加一条记录');
  await page.locator('#ringside-judging').waitFor();
  await page.evaluate(() => window.__codexRingsideBackground.setEffortModels([]));
  assert.equal(await page.locator('#ringside-judging').count(), 0);
  await replyEffort('high');
  assert.equal(await page.evaluate(() => window.nativeDraft.picker.reasoningEffort), 'medium');
});

const models = { simpleModel: 'gpt-6-luna', regularModel: 'gpt-6.2-sol', complexModel: 'gpt-6.3-astra' };
const mountExecution = (prefs = {}) => mountJudge({
  ...models, autoModel: true, autoSpeed: true, allowFast: true, allowUltrafast: true, effortJudge: '', ...prefs
}, models);
const awaitChoice = (model, effort, tier) => page.waitForFunction(([name, level, speed]) => {
  const { picker, draft } = window.nativeDraft;
  return picker.model === name && picker.reasoningEffort === level && picker.selectedServiceTier === speed
    && draft.draftSettings.modelSettingsPersistAsDefault === false;
}, [model, effort, tier]);

async function mountSolAndAstra() {
  const routes = { simpleModel: 'gpt-6.2-sol', regularModel: 'gpt-6.3-astra' };
  const editor = await mountJudge({
    ...routes, complexModel: routes.regularModel, autoModel: true, effortJudge: 'gpt-6-luna',
    modelMin: routes.simpleModel, modelMax: routes.regularModel, effortMin: 'high', effortMax: 'ultra'
  }, routes);
  await page.evaluate(() => {
    const { select, draft } = window.nativeDraft;
    select('high');
    draft.draftSettings = { isManuallyChanged: false, modelSettings: null };
  });
  return editor;
}

test('a whole-project refactor stays at Astra Extra High after a low review until the scope narrows', async () => {
  const editor = await mountSolAndAstra();
  await editor.fill('帮我重构整个项目');
  await awaitChoice('gpt-6.3-astra', 'xhigh', null);
  await page.locator('#ringside-judging').waitFor();
  await replyEffort('high');
  assert.deepEqual(await effortCalls(), [['gpt-6.3-astra', 'xhigh', { persistAsDefault: false }]]);

  await editor.fill('帮我重构整个项目的登录模块');
  await awaitChoice('gpt-6.3-astra', 'high', null);
});

test('local selection keeps up with typing and background review can restart after a quick edit', async () => {
  const editor = await mountSolAndAstra();
  const epoch = Date.now();
  await page.clock.install({ time: epoch });
  await page.clock.pauseAt(epoch + 1000);
  const edit = text => editor.evaluate((node, value) => {
    node.focus();
    node.textContent = value;
    node.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
  }, text);
  await edit('翻译');
  await page.clock.runFor(10);
  await edit('翻译这段文字');
  await page.clock.runFor(10);
  assert.deepEqual(await effortCalls(), [['gpt-6.2-sol', 'high', { persistAsDefault: false }]]);
  await page.clock.runFor(350);
  assert.equal(await page.evaluate(() => window.judgments.length), 0);
  await page.clock.runFor(140);
  assert.equal(await page.evaluate(() => window.judgments.length), 1);
  assert.match(await page.locator('#ringside-judging').innerText(), /可直接发送/);
  await edit('翻译这段文字 ');
  assert.equal(await page.evaluate(() => window.judgments.length), 1);
  await edit('翻译这段文字，再排查登录崩溃');
  await page.clock.runFor(25);
  assert.equal((await effortCalls()).at(-1)[0], 'gpt-6.3-astra');
  await page.clock.runFor(500);
  const calls = await page.evaluate(() => window.judgments);
  assert.deepEqual(calls[1], { id: calls[0].id, cancel: true });
  assert.equal(calls[2].text, '翻译这段文字，再排查登录崩溃');
  await replyEffort('low');
  assert.equal((await effortCalls()).length, 2);
});

function sendImmediately(editor, text) {
  return editor.evaluate((node, value) => {
    node.focus();
    node.textContent = value;
    node.dispatchEvent(new InputEvent('input', { bubbles: true }));
    const accepted = node.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    const { picker } = window.nativeDraft;
    return [accepted, picker.model, picker.reasoningEffort];
  }, text);
}

test('a whole-project refactor sent immediately respects explicit effort and the upper bound', async () => {
  const editor = await mountSolAndAstra();
  const task = '帮我重构整个项目';
  const high = [true, 'gpt-6.3-astra', 'high'];
  assert.deepEqual(await sendImmediately(editor, task), [true, 'gpt-6.3-astra', 'xhigh']);
  assert.deepEqual(await sendImmediately(editor, '思考强度：高。' + task), high);
  await page.evaluate(() => window.setBackground({ effortMin: 'low', effortMax: 'high' }));
  assert.deepEqual(await sendImmediately(editor, task), high);
  assert.deepEqual(await page.evaluate(() => window.judgments), []);
});

test('a greeting submitted immediately uses the simple model with the high effort floor', async () => {
  const editor = await mountSolAndAstra();
  assert.deepEqual(await sendImmediately(editor, 'hi'), [true, 'gpt-6.2-sol', 'high']);
  assert.deepEqual(await effortCalls(), [['gpt-6.2-sol', 'high', { persistAsDefault: false }]]);
  assert.deepEqual(await page.evaluate(() => window.judgments), []);
});

test('greetings stay local, while appending a real task reclassifies the complete first draft', async () => {
  const editor = await mountSolAndAstra();
  await editor.fill('hi');
  await awaitChoice('gpt-6.2-sol', 'high', null);
  await page.waitForTimeout(1800);
  assert.deepEqual(await page.evaluate(() => window.judgments), []);
  await editor.fill('hi，帮我排查登录崩溃');
  await awaitChoice('gpt-6.3-astra', 'high', null);
  await page.locator('#ringside-judging').waitFor();
  await editor.fill('你好！');
  await awaitChoice('gpt-6.2-sol', 'high', null);
  await replyEffort('xhigh');
  assert.equal(await page.evaluate(() => window.nativeDraft.picker.model), 'gpt-6.2-sol');
  assert.equal(await page.evaluate(() => window.judgments[1].cancel), true);
});

test('draft routing uses task difficulty for model and speed even when effort is fixed', async () => {
  const editor = await mountExecution({ effortMin: 'medium', effortMax: 'medium' });
  await editor.fill('修复错别字');
  await awaitChoice(models.simpleModel, 'medium', null);
  await editor.fill('添加设置页面');
  await awaitChoice(models.regularModel, 'medium', 'priority');
  await editor.fill('排查内存泄漏');
  await awaitChoice(models.complexModel, 'medium', 'ultrafast');
  await editor.fill('重命名按钮');
  await awaitChoice(models.simpleModel, 'medium', null);
  assert.deepEqual(await effortCalls(), [
    [models.simpleModel, 'medium', { persistAsDefault: false, serviceTier: null }],
    [models.regularModel, 'medium', { persistAsDefault: false, serviceTier: 'priority' }],
    [models.complexModel, 'medium', { persistAsDefault: false, serviceTier: 'ultrafast' }],
    [models.simpleModel, 'medium', { persistAsDefault: false, serviceTier: null }]
  ]);
});

test('draft routing lets a late judgment replace the provisional model and speed within effort bounds', async () => {
  const editor = await mountExecution({ effortMin: 'medium', effortMax: 'high', effortJudge: models.regularModel });
  await editor.fill('修复拼写错误');
  await awaitChoice(models.simpleModel, 'medium', null);
  await page.locator('#ringside-judging').waitFor();
  assert.deepEqual(await page.evaluate(() => window.judgments.map(job => job.model)), [models.regularModel]);
  await replyEffort('xhigh');
  await awaitChoice(models.complexModel, 'high', 'ultrafast');
  await page.locator('#send').focus();
  await editor.focus();
  await page.waitForTimeout(250);
  assert.deepEqual(await effortCalls(), [
    [models.simpleModel, 'medium', { persistAsDefault: false, serviceTier: null }],
    [models.complexModel, 'high', { persistAsDefault: false, serviceTier: 'ultrafast' }]
  ]);
});

test('draft routing respects a manual speed change and ignores follow-ups in a reused editor', async () => {
  const editor = await mountExecution();
  await editor.fill('添加设置页面');
  await awaitChoice(models.regularModel, 'medium', 'priority');
  await page.evaluate(() => window.nativeDraft.select('medium', false, window.nativeDraft.picker.model, null));
  await editor.fill('排查偶发错误');
  await page.waitForTimeout(250);
  assert.equal((await effortCalls()).length, 1);
  assert.equal(await page.evaluate(() => window.nativeDraft.picker.selectedServiceTier), null);
  await page.evaluate(() => {
    const { root, owner, draft } = window.nativeDraft;
    root.dataset.composerPlacement = 'thread';
    owner.memoizedProps.conversationId = 'existing';
    draft.isNewThreadDraft = draft.draftSettings.isManuallyChanged = false;
  });
  await editor.fill('改一下错别字');
  await page.waitForTimeout(250);
  assert.equal((await effortCalls()).length, 1);
});

test('draft routing keeps the current model if a saved target is disabled or no longer listed', async () => {
  const editor = await mountExecution({ autoSpeed: false });
  await page.evaluate(models => {
    const { picker } = window.nativeDraft;
    picker.modelOptions.find(item => item.model.model === models.complexModel).disabledReason = { id: 'blocked' };
    picker.modelOptions = picker.modelOptions.filter(item => item.model.model !== models.simpleModel);
  }, models);
  await editor.fill('排查登录崩溃');
  await awaitChoice(models.regularModel, 'high', null);
  await editor.fill('改一下错别字');
  await awaitChoice(models.regularModel, 'low', null);
  await page.evaluate(() => {
    const { picker } = window.nativeDraft;
    picker.modelOptions.find(item => item.model.model === picker.model).disabledReason = { id: 'stale' };
  });
  await editor.fill('排查崩溃');
  await page.waitForTimeout(250);
  assert.deepEqual(await effortCalls(), [
    [models.regularModel, 'high', { persistAsDefault: false }],
    [models.regularModel, 'low', { persistAsDefault: false }]
  ]);
});

test('draft routing downgrades unavailable speeds and never moves up to a more expensive tier', async () => {
  const editor = await mountExecution();
  await page.evaluate(model => {
    window.nativeDraft.picker.models.find(item => item.model === model).serviceTiers = [{ id: 'priority', name: 'Fast' }];
  }, models.complexModel);
  await editor.fill('排查崩溃');
  await awaitChoice(models.complexModel, 'high', 'priority');
  await page.evaluate(() => window.setBackground({ allowFast: false }));
  // Changing preferences re-evaluates the focused draft. Observe that
  // downgrade before the next edit can replace the scheduled evaluation.
  await awaitChoice(models.complexModel, 'high', null);
  await editor.fill('增加一个按钮');
  await awaitChoice(models.regularModel, 'medium', null);
  await page.evaluate(model => {
    const { picker, speed } = window.nativeDraft;
    picker.models.find(item => item.model === model).serviceTiers.push({ id: 'ultrafast', name: 'Ultrafast' });
    speed.serviceTierAccess.ultrafast = false;
  }, models.complexModel);
  await editor.fill('重构登录服务');
  await awaitChoice(models.complexModel, 'high', null);
  assert.deepEqual((await effortCalls()).map(([, , options]) => options.serviceTier), ['priority', null, null, null]);
});

test('the two optional switches retain model choices and independent speed permissions', async () => {
  const editor = await mountJudge({ effortJudge: '' }, models);
  const panel = page.locator('#codex-ringside-panel');
  const toggle = name => panel.getByRole('switch', { name, exact: true });
  const choose = name => panel.getByRole('combobox', { name, exact: true });
  const check = name => panel.getByRole('checkbox', { name, exact: true });
  await openSettings('自动选择');
  const cross = toggle('跨模型自动选择'), speed = toggle('自动选择速度');
  assert.equal(await cross.getAttribute('aria-checked'), 'false');
  assert.equal(await speed.getAttribute('aria-checked'), 'false');
  await cross.click();
  assert.equal(await choose('简单任务').inputValue(), models.simpleModel);
  assert.equal(await choose('常规任务').inputValue(), models.regularModel);
  assert.equal(await choose('复杂任务').inputValue(), models.complexModel);
  await choose('复杂任务').selectOption(models.regularModel);
  await speed.click();
  assert.equal(await check('允许 Fast').isChecked(), false);
  assert.equal(await check('允许 Ultra Fast').isChecked(), false);
  await check('允许 Ultra Fast').check();
  await page.evaluate(buildBootstrapScript());
  await toggle('自动选择思考强度').click();
  assert.equal(await cross.count(), 0);
  assert.equal(await speed.count(), 0);
  await toggle('自动选择思考强度').click();
  assert.equal(await choose('复杂任务').inputValue(), models.regularModel);
  assert.equal(await check('允许 Fast').isChecked(), false);
  assert.equal(await check('允许 Ultra Fast').isChecked(), true);
  await page.keyboard.press('Escape');
  await editor.fill('诊断内存泄漏');
  await awaitChoice(models.regularModel, 'high', 'ultrafast');
  await editor.fill('添加一个菜单项');
  await awaitChoice(models.regularModel, 'medium', null);
  assert.deepEqual(await page.evaluate(() => window.judgments), []);
});

test('execution model bounds are independent from the recommended judge and preserve the three preferences', async () => {
  const editor = await mountExecution();
  const panel = page.locator('#codex-ringside-panel');
  const choice = name => panel.getByRole('combobox', { name, exact: true });
  const min = choice('最低模型'), max = choice('最高模型'), judge = choice('判断模型');
  await openSettings('自动选择');
  assert.deepEqual(await min.locator('option').evaluateAll(nodes => nodes.map(n => n.value)),
    ['', models.simpleModel, models.regularModel, models.complexModel]);
  assert.equal(await max.inputValue(), '');
  assert.equal(await judge.inputValue(), '');
  assert.equal(await judge.locator('option').nth(1).getAttribute('value'), models.simpleModel);
  await judge.selectOption(models.simpleModel);
  await max.selectOption(models.simpleModel);
  await min.selectOption(models.regularModel);
  assert.equal(await max.inputValue(), models.regularModel);
  assert.equal(await judge.inputValue(), models.simpleModel);
  assert.equal(await choice('简单任务').inputValue(), models.simpleModel);
  assert.equal(await choice('复杂任务').inputValue(), models.complexModel);
  assert.match(await panel.innerText(), /简单任务、复杂任务预计使用 GPT-6.2 Sol/);
  await page.keyboard.press('Escape');
  await editor.fill('把这行标题翻译一下');
  await awaitChoice(models.regularModel, 'low', null);
  await page.locator('#ringside-judging').waitFor();
  assert.equal(await page.evaluate(() => window.judgments[0].model), models.simpleModel);
  await replyEffort('high');
  await awaitChoice(models.regularModel, 'high', 'ultrafast');
  await openSettings('自动选择');
  await max.selectOption(models.simpleModel);
  assert.equal(await min.inputValue(), models.simpleModel);
  await max.selectOption('');
  await min.selectOption('');
  await judge.selectOption('');
  await page.evaluate(buildBootstrapScript());
  assert.equal(await choice('复杂任务').inputValue(), models.complexModel);
  await page.keyboard.press('Escape');
  await editor.fill('排查服务崩溃的根因');
  await awaitChoice(models.complexModel, 'high', 'ultrafast');
});

test('an execution-only model remains available as a bound but cannot receive a draft for judgment', async () => {
  await mountExecution({ effortJudge: models.simpleModel });
  await openSettings('自动选择');
  const field = name => page.getByRole('combobox', { name, exact: true });
  await page.evaluate(models => window.__codexRingsideBackground.setEffortModels([
    { id: models.simpleModel, label: 'GPT-6 Luna', canJudge: false },
    { id: models.complexModel, label: 'GPT-6.3 Astra' },
    { id: models.regularModel, label: 'GPT-6.2 Sol' }
  ]), models);
  assert.equal(await field('最低模型').locator('option[value="gpt-6-luna"]:enabled').count(), 1);
  assert.equal(await field('判断模型').locator('option[value="gpt-6-luna"]:enabled').count(), 0);
  assert.equal(await page.evaluate(() => window.__codexRingsideBackground.hasEffortModel('gpt-6-luna')), false);
  assert.match(await page.locator('#codex-ringside-panel').innerText(), /所选模型暂不可用/);
});

const singleProblem = '针对同一个分布式共识协议，严格证明安全性和活性，并穷举验证所有边界条件。';
const parallelWork = '请让多个子代理并行完成三个相互独立的任务：重构缓存模块、排查内存泄漏、进行安全审计。';

async function enablePremiumEfforts() {
  // Only the complex model supports all six levels. The initial slider still
  // describes the regular model until the draft API switches to the new one.
  await page.evaluate(model => {
    const { picker, owner } = window.nativeDraft;
    const target = picker.models.find(item => item.model === model);
    const visible = owner.updateQueue.memoCache.data.flat().find(item => item instanceof Set);
    for (const reasoningEffort of ['max', 'ultra']) {
      target.supportedReasoningEfforts.push({ reasoningEffort });
      visible.add(reasoningEffort);
    }
  }, models.complexModel);
}

async function mountSixLevelDraft(prefs) {
  const editor = await mountExecution(prefs);
  await enablePremiumEfforts();
  return editor;
}

const redesign = '根据你的最高审美，帮我重构整个项目的UI和交互';

test('a full UI and interaction redesign selects Astra Ultra on quick send without enabling speed or calling Luna', async () => {
  const editor = await mountSolAndAstra();
  await enablePremiumEfforts();
  assert.deepEqual(await sendImmediately(editor, redesign), [true, models.complexModel, 'ultra']);
  assert.deepEqual(await effortCalls(), [[models.complexModel, 'ultra', { persistAsDefault: false }]]);
  await editor.fill('重做全站的界面与交互');
  await page.waitForTimeout(700);
  assert.deepEqual(await page.evaluate(() => window.judgments), []);
  await editor.fill(redesign + '，但不要并行');
  await awaitChoice(models.complexModel, 'xhigh', null);
  await page.locator('#ringside-judging').waitFor();
  await replyEffort('ultra');
  assert.deepEqual((await effortCalls()).map(call => call[1]), ['ultra', 'xhigh']);
  await editor.fill('重构整个项目的登录模块');
  await awaitChoice(models.complexModel, 'high', null);
});

test('editing a global design task during Ultra confirmation rechecks only the current draft', async () => {
  const editor = await mountSixLevelDraft({ effortMax: 'ultra' });
  await page.evaluate(() => {
    const { selection } = window.nativeDraft;
    const select = selection.selectComposerModelAndReasoningEffort;
    const confirmation = Promise.withResolvers();
    selection.selectComposerModelAndReasoningEffort = (...args) => {
      if (args[1] !== 'ultra') return select(...args);
      window.nativeDraft.confirm = () => confirmation.resolve();
      return confirmation.promise.then(() => select(...args));
    };
  });
  await editor.fill(redesign);
  await page.waitForFunction(() => !!window.nativeDraft.confirm);
  await editor.fill('重构登录页的交互');
  await page.waitForTimeout(100);
  await page.evaluate(() => window.nativeDraft.confirm());
  await awaitChoice(models.complexModel, 'high', 'ultrafast');
  assert.deepEqual((await effortCalls()).map(call => call[1]), ['ultra', 'high']);
});

test('six-level drafts select Max for one hard problem and Ultra for independent parallel work locally', async () => {
  const editor = await mountSixLevelDraft({ effortMax: 'ultra' });
  await editor.fill(singleProblem);
  await awaitChoice(models.complexModel, 'max', 'ultrafast');
  await editor.fill(parallelWork);
  await awaitChoice(models.complexModel, 'ultra', 'ultrafast');
  assert.deepEqual(await effortCalls(), [
    [models.complexModel, 'max', { persistAsDefault: false, serviceTier: 'ultrafast' }],
    [models.complexModel, 'ultra', { persistAsDefault: false, serviceTier: 'ultrafast' }]
  ]);
  assert.deepEqual(await page.evaluate(() => window.judgments), []);
});

for (const effort of ['max', 'ultra']) {
  test(`six-level drafts apply a judge's ${effort} reply to the first question only`, async () => {
    const editor = await mountSixLevelDraft({ effortMax: 'ultra', effortJudge: models.simpleModel });
    await editor.fill('添加设置页面');
    await awaitChoice(models.regularModel, 'medium', 'priority');
    await page.locator('#ringside-judging').waitFor();
    assert.deepEqual(await page.evaluate(() => window.judgments.map(job => job.model)), [models.simpleModel]);
    await replyEffort(effort);
    await awaitChoice(models.complexModel, effort, 'ultrafast');
    await page.evaluate(() => {
      const { root, owner, draft } = window.nativeDraft;
      root.dataset.composerPlacement = 'thread';
      owner.memoizedProps.conversationId = 'started';
      draft.isNewThreadDraft = false;
    });
    await editor.fill('接着只修正一个错别字');
    await page.waitForTimeout(250);
    assert.deepEqual(await effortCalls(), [
      [models.regularModel, 'medium', { persistAsDefault: false, serviceTier: 'priority' }],
      [models.complexModel, effort, { persistAsDefault: false, serviceTier: 'ultrafast' }]
    ]);
  });
}

test('six-level drafts respect the default xhigh cap and unavailable native levels', async () => {
  const editor = await mountSixLevelDraft();
  await editor.fill(parallelWork);
  await awaitChoice(models.complexModel, 'xhigh', 'ultrafast');
  await editor.fill('添加设置页面');
  await awaitChoice(models.regularModel, 'medium', 'priority');
  await page.evaluate(async () => {
    const visible = window.nativeDraft.owner.updateQueue.memoCache.data.flat().find(item => item instanceof Set);
    // Ultra is closer to the desired Max than High, but it enables delegation.
    visible.delete('xhigh');
    visible.delete('max');
    await window.setBackground({ effortMax: 'ultra' });
  });
  await editor.fill(singleProblem);
  await awaitChoice(models.complexModel, 'high', 'ultrafast');
  await editor.fill('添加设置页面');
  await awaitChoice(models.regularModel, 'medium', 'priority');
  await page.evaluate(() => {
    const visible = window.nativeDraft.owner.updateQueue.memoCache.data.flat().find(item => item instanceof Set);
    visible.add('xhigh');
    visible.delete('ultra');
  });
  await editor.fill(parallelWork);
  await awaitChoice(models.complexModel, 'xhigh', 'ultrafast');
  assert.deepEqual((await effortCalls()).map(([, level]) => level), ['xhigh', 'medium', 'high', 'medium', 'xhigh']);
});

test('six-level drafts do not reopen a pending or declined native Ultra confirmation', async () => {
  const editor = await mountSixLevelDraft({ effortMax: 'ultra' });
  await page.evaluate(() => {
    const { selection } = window.nativeDraft;
    const original = selection.selectComposerModelAndReasoningEffort;
    const confirmation = Promise.withResolvers();
    window.nativeDraft.decline = () => confirmation.resolve(false);
    window.nativeDraft.prompts = 0;
    selection.selectComposerModelAndReasoningEffort = (...args) => {
      if (args[1] !== 'ultra') return original(...args);
      window.nativeDraft.prompts++;
      return confirmation.promise;
    };
  });
  await editor.fill(parallelWork);
  await page.waitForFunction(() => window.nativeDraft.prompts > 0);
  await editor.fill(parallelWork + '请分别输出结果。');
  await page.waitForTimeout(250);
  assert.equal(await page.evaluate(() => window.nativeDraft.prompts), 1);
  await page.evaluate(() => window.nativeDraft.decline());
  await page.locator('#send').focus();
  await editor.focus();
  await page.waitForTimeout(250);
  await editor.fill(parallelWork + '请分别输出结果和测试记录。');
  await page.waitForTimeout(250);
  assert.equal(await page.evaluate(() => window.nativeDraft.prompts), 1);
  await editor.fill('修复一个错别字');
  await awaitChoice(models.simpleModel, 'low', null);
});

test('an Ultra judge reply cannot override a request to avoid delegation', async () => {
  const editor = await mountSixLevelDraft({ effortMax: 'ultra', effortJudge: models.simpleModel });
  await editor.fill('并行排查三个相互独立的分布式服务崩溃问题，但不要使用子代理。');
  await awaitChoice(models.complexModel, 'high', 'ultrafast');
  await page.locator('#ringside-judging').waitFor();
  await replyEffort('ultra');
  await page.locator('#ringside-judging').waitFor({ state: 'detached' });
  await page.locator('#send').focus();
  await editor.focus();
  await page.waitForTimeout(250);
  assert.deepEqual(await effortCalls(), [
    [models.complexModel, 'high', { persistAsDefault: false, serviceTier: 'ultrafast' }]
  ]);
});

// Mirror the clipped, zoomed footer. The native context meter lives in the
// same absolute flex slot as the trigger. The menu must escape that clip.
const quick = '[data-ringside-quick-picker]';
const quickBar = () => page.locator(quick + ' .bar');
const grid = () => page.locator(quick + ' .menu');
const moreModels = () => quickBar().getByRole('button', { name: '全部模型与思考强度' });
async function layoutQuickPicker(thread = false) {
  await page.evaluate(thread => {
    const { button, root, owner, picker } = window.nativeDraft;
    const sendSettings = window.__codexRingsideSend;
    window.packets = [];
    window.__codexRingsideSend = text => { window.packets.push(JSON.parse(text)); return sendSettings(text); };
    if (thread) {
      root.dataset.composerPlacement = 'thread';
      owner.memoizedProps.conversationId = owner.updateQueue.memoCache.data[0][1].conversationId = 'thread-a';
      owner.updateQueue.memoCache.data[1] = [];
    }
    root.style.cssText = 'position:fixed; bottom:54px; left:64px; width:736px; zoom:1.1; overflow:hidden;';
    const footer = document.createElement('div');
    footer.style.cssText = 'display:flex;position:relative;align-items:center;height:32px';
    footer.innerHTML = '<button id="permissions" style="width:90px">权限</button>' +
      '<span style="position:absolute;right:48px;display:flex;align-items:center;pointer-events:none">' +
      '<span role="img" style="height:16px;width:16px;margin-right:4px"></span></span>';
    root.append(footer);
    button.style.cssText = 'width:132px;height:28px;pointer-events:auto';
    footer.lastElementChild.append(button);
    const send = root.querySelector('#send');
    send.style.marginLeft = 'auto';
    footer.append(send);
    picker.modelOptions.reverse();
    window.__ringsideQuickPicker.place();
  }, thread);
  await moreModels().waitFor();
}

test('quick picker accepts repeated direct references and rejects stale or ambiguous selections', async () => {
  await mountDraft(false, models);
  await useDirectSelection(true);
  await layoutQuickPicker(true);
  const level = quickBar().locator('.level[data-effort=high]');
  await level.evaluate(node => {
    const { owner, selection } = window.nativeDraft;
    const data = owner.updateQueue.memoCache.data;
    const context = data[0][1];
    context.conversationId = 'other';
    node.click();
    context.conversationId = 'thread-a';
    data.push([{ conversationId: 'other', modelSelection: selection }]);
    node.click();
    data.pop();
    data.push([{ ...selection }]);
    node.click();
    data.pop();
    selection.modelSettings.isLoading = true;
    node.click();
    selection.modelSettings.isLoading = false;
  });
  assert.deepEqual(await effortCalls(), []);
  await level.click();
  assert.deepEqual(await effortCalls(), [[models.regularModel, 'high', { persistAsDefault: false }]]);
});

test('quick picker changes a pair in one click, without automatic selection or a global default', async () => {
  const editor = await mountDraft(false, models);
  await enablePremiumEfforts();
  await layoutQuickPicker();
  await editor.fill('未发出的草稿');
  await moreModels().hover();
  await grid().waitFor();
  const popup = await grid().boundingBox();
  const strip = await quickBar().boundingBox();
  assert.ok(popup.y + popup.height <= strip.y && popup.y > 0 && popup.x >= 0 && popup.x + popup.width <= 900);
  assert.equal(await grid().getByRole('button', { name: 'GPT-6 Luna · Ultra', exact: true }).isDisabled(), true);
  await grid().getByRole('button', { name: 'GPT-6.3 Astra · Max', exact: true }).click();
  await awaitChoice(models.complexModel, 'max', null);
  assert.equal(await grid().isVisible(), false);
  assert.equal(await editor.innerText(), '未发出的草稿');
  assert.equal(await editor.evaluate(node => node === document.activeElement), true);
  await quickBar().getByRole('button', { name: 'GPT-6.3 Astra · 高', exact: true }).click();
  await quickBar().getByRole('button', { name: '切换到 GPT-6.2 Sol · 高' }).click();
  assert.deepEqual(await effortCalls(), [
    [models.complexModel, 'max', { persistAsDefault: false }],
    [models.complexModel, 'high', { persistAsDefault: false }],
    [models.regularModel, 'high', { persistAsDefault: false }]
  ]);
  assert.deepEqual(await page.evaluate(() => window.packets), []);
});

test('quick picker keeps labels aligned and previews the hovered effort without changing the selection', async () => {
  await mountDraft(false, models);
  await enablePremiumEfforts();
  await layoutQuickPicker();
  assert.deepEqual(await quickBar().locator('.model .name').allTextContents(), ['Astra', 'Sol']);
  await moreModels().hover();
  await grid().waitFor();
  assert.deepEqual(await grid().locator('.heading span').allTextContents(), ['模型', '轻度', '中', '高', '极高', 'Max', 'Ultra']);
  assert.deepEqual(await grid().locator('.version').allTextContents(), ['6.3', '6.2', '6']);
  const target = grid().getByRole('button', { name: 'GPT-6.3 Astra · 极高', exact: true });
  const highlighted = grid().locator('.heading [data-active]');
  await target.hover();
  assert.equal(await highlighted.innerText(), '极高');
  assert.equal(await grid().locator('.level[aria-pressed=true]').getAttribute('aria-label'), 'GPT-6.2 Sol · 中');
  await target.focus();
  await page.keyboard.press('ArrowRight');
  assert.equal(await highlighted.innerText(), 'Max');
  await page.keyboard.press('Escape');
  assert.deepEqual(await effortCalls(), []);

  await page.setViewportSize({ width: 320, height: 420 });
  await page.evaluate(() => {
    const { root } = window.nativeDraft;
    root.style.cssText += 'left:0; width:290px; color-scheme:dark;';
    root.querySelector('#permissions').style.width = '28px';
    window.__ringsideQuickPicker.place();
  });
  await moreModels().press('Enter');
  await grid().waitFor();
  assert.equal(await grid().evaluate(node => node.scrollWidth <= node.clientWidth), true);
  const col = await grid().locator('.heading [data-effort=xhigh]').boundingBox();
  const cell = await target.boundingBox();
  assert.ok(Math.abs((col.x + col.width / 2) - (cell.x + cell.width / 2)) < 1);
  assert.ok(cell.width >= 28 && cell.height >= 28);
});

test('quick picker shows both versions when two model shortcuts share a family', async () => {
  await mountDraft(false, { ...models, regularModel: 'gpt-6.2-astra' });
  await layoutQuickPicker();
  assert.deepEqual(await quickBar().locator('.version').allTextContents(), ['6.3', '6.2']);
  await quickBar().getByRole('button', { name: '切换到 GPT-6.3 Astra · 中' }).locator('svg').click();
  assert.deepEqual(await effortCalls(), [['gpt-6.3-astra', 'medium', { persistAsDefault: false }]]);
});

const astraPair = [models.complexModel, 'gpt-6.2-astra'];
const shortcutModels = () => quickBar().locator('.models .model:visible').evaluateAll(nodes =>
  nodes.map(node => node.dataset.model));

test('switching back to Astra 6.3 keeps Astra 6.2 in its slot ahead of Sol', async () => {
  await mountDraft(false, { ...models, simpleModel: astraPair[1] });
  await page.evaluate(id => window.nativeDraft.select('medium', true, id), astraPair[0]);
  await layoutQuickPicker();
  assert.deepEqual(await shortcutModels(), [astraPair[0], models.regularModel]);
  await moreModels().click();
  await grid().getByRole('button', { name: 'GPT-6.2 Astra · 中', exact: true }).click();
  await quickBar().locator('.more[data-model="gpt-6.2-astra"]').waitFor();
  assert.deepEqual(await shortcutModels(), astraPair);
  for (const id of [astraPair[0], astraPair[1], astraPair[0]]) {
    await quickBar().locator(`.model[data-model="${id}"]`).click();
    await quickBar().locator(`.more[data-model="${id}"]`).waitFor();
    assert.deepEqual(await shortcutModels(), astraPair);
  }
  assert.deepEqual(await page.evaluate(() => window.packets), []);
});

test('automatic model shortcuts favor frequent manual switches across threads without saving history', async () => {
  await mountDraft(false, { ...models, simpleModel: astraPair[1] });
  await layoutQuickPicker(true);
  const choose = async id => {
    await moreModels().click();
    await grid().locator(`.model[data-model="${id}"]`).click();
    await quickBar().locator(`.more[data-model="${id}"]`).waitFor();
  };
  await choose(astraPair[1]);
  await choose(models.regularModel);
  await choose(astraPair[1]);
  await choose(astraPair[0]);
  await choose(models.regularModel);
  await page.evaluate(() => {
    const { owner } = window.nativeDraft;
    owner.memoizedProps.conversationId = owner.updateQueue.memoCache.data[0][1].conversationId = 'thread-b';
    window.__ringsideQuickPicker.place();
  });
  assert.deepEqual(await shortcutModels(), [models.regularModel, astraPair[1]]);
  assert.deepEqual(await page.evaluate(() => window.packets), []);
});

test('pinning both model slots keeps a third current model accessible and never changes the draft', async () => {
  await mountDraft(false, { ...models, simpleModel: astraPair[1] });
  await enablePremiumEfforts();
  await layoutQuickPicker();
  await openSettings('外观与布局');
  const left = page.getByRole('combobox', { name: '左侧常显模型' });
  const right = page.getByRole('combobox', { name: '右侧常显模型' });
  assert.equal(await left.inputValue(), '');
  assert.equal(await right.inputValue(), '');
  await left.selectOption(astraPair[0]);
  await right.selectOption(astraPair[1]);
  assert.deepEqual(await shortcutModels(), [...astraPair, models.regularModel]);
  assert.equal(await moreModels().getAttribute('data-model'), models.regularModel);
  await left.selectOption(astraPair[1]);
  assert.equal(await right.inputValue(), astraPair[0]);
  assert.deepEqual(await shortcutModels(), [astraPair[1], astraPair[0], models.regularModel]);
  await right.selectOption(astraPair[1]);
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.__ringsideQuickPicker.destroy());
  await page.evaluate(buildBootstrapScript());
  for (const [width, expected] of [[600, [astraPair[0], models.regularModel]], [450, [models.regularModel]],
    [736, [...astraPair, models.regularModel]]]) {
    await page.evaluate(width => {
      window.nativeDraft.root.style.width = width + 'px';
      window.__ringsideQuickPicker.place();
    }, width);
    assert.deepEqual(await shortcutModels(), expected);
  }
  assert.deepEqual(await effortCalls(), []);
  await moreModels().press('Enter');
  assert.equal(await grid().locator('.level[aria-pressed=true]').getAttribute('data-model'), models.regularModel);
  await page.keyboard.press('Escape');
  for (const id of [astraPair[1], astraPair[0]]) {
    await quickBar().locator(`.model[data-model="${id}"]`).click();
    await quickBar().locator(`.more[data-model="${id}"]`).waitFor();
    assert.deepEqual(await shortcutModels(), astraPair);
  }
  assert.deepEqual(await effortCalls(), [astraPair[1], astraPair[0]].map(id => [id, 'medium', { persistAsDefault: false }]));
  assert.deepEqual(await page.evaluate(() => window.packets), [
    [astraPair[0], ''], astraPair, [astraPair[1], astraPair[0]], astraPair
  ].map(quickPickerModels => ({ quickPickerModels })));
});

test('pinned models follow native availability, restore in place and collapse in minimal mode', async () => {
  await mountDraft(false, { ...models, simpleModel: astraPair[1] });
  await page.evaluate(async pair => {
    window.nativeDraft.select('medium', true, pair[0]);
    await window.setBackground({ quickPickerModels: pair });
  }, astraPair);
  await layoutQuickPicker(true);
  const hide = ids => page.evaluate(ids => {
    window.nativeDraft.picker.hiddenModelIds = ids;
    window.nativeDraft.picker.modelOptions.reverse();
    window.__ringsideQuickPicker.place();
  }, ids);
  await hide([astraPair[1]]);
  assert.deepEqual(await shortcutModels(), [astraPair[0], models.regularModel]);
  await openSettings('外观与布局');
  const right = page.getByRole('combobox', { name: '右侧常显模型' });
  assert.equal(await right.inputValue(), astraPair[1]);
  assert.equal(await right.locator('option:checked:disabled').count(), 1);
  await hide([]);
  assert.equal(await right.locator('option:checked:enabled').count(), 1);
  assert.deepEqual(await shortcutModels(), astraPair);
  await page.getByRole('radio', { name: '极简', exact: true }).click();
  assert.equal(await right.isVisible(), false);
  assert.deepEqual(await shortcutModels(), [astraPair[0]]);
  await page.getByRole('radio', { name: '模型优先', exact: true }).click();
  assert.deepEqual(await shortcutModels(), astraPair);
  await right.selectOption('');
  await page.getByRole('combobox', { name: '左侧常显模型' }).selectOption('');
  assert.deepEqual(await page.evaluate(() => window.packets.at(-1)), { quickPickerModels: ['', ''] });
  assert.deepEqual(await shortcutModels(), [astraPair[0], models.regularModel]);
  assert.deepEqual(await effortCalls(), []);
});

test('one native more button replaces the duplicate model, effort and speed without losing native input', async () => {
  await mountDraft(false, models);
  await page.evaluate(() => {
    const { button } = window.nativeDraft;
    button.type = 'button';
    button.setAttribute('aria-haspopup', 'menu');
    button.innerHTML = '<span><span data-model-selection-label>GPT-6.2 Sol</span> 中 <span id="native-tier"></span></span>';
    window.nativeEvents = [];
    button.addEventListener('pointerdown', () => window.nativeEvents.push('pointerdown'));
    button.addEventListener('keydown', event => window.nativeEvents.push(event.key));
  });
  await layoutQuickPicker();
  const trigger = page.locator('[data-composer-navigation-target=reasoning]');
  const nativeState = () => trigger.evaluate(button => ({
    width: button.offsetWidth,
    clipped: getComputedStyle(button.firstElementChild).clipPath !== 'none',
    dots: getComputedStyle(button, '::after').backgroundImage.includes('radial-gradient'),
    title: button.title
  }));
  const condensed = { width: 28, clipped: true, dots: true, title: '更多模型设置' };
  const original = { width: 132, clipped: false, dots: false, title: '' };
  assert.deepEqual(await nativeState(), condensed);
  assert.equal(await quickBar().locator('.models button').count(), 2);
  assert.deepEqual(await quickBar().locator('.version').allTextContents(), ['6.3', '6.2']);
  const meter = page.locator('[data-codex-composer-root] span[role=img]');
  const meterX = (await meter.boundingBox()).x;
  for (const speed of ['Fast', 'Ultra Fast']) {
    await speedShortcut(speed).click();
    await trigger.evaluate((node, speed) => {
      const badge = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      badge.setAttribute('role', 'img');
      badge.setAttribute('aria-label', speed);
      node.querySelector('#native-tier').replaceChildren(badge);
      window.__ringsideQuickPicker.place();
    }, speed);
    assert.deepEqual(await nativeState(), condensed);
    assert.equal((await meter.boundingBox()).x, meterX);
    await quickBar().getByRole('button', { name: speed, exact: true, pressed: true }).waitFor();
  }
  await moreModels().click();
  await grid().waitFor();
  await trigger.click();
  await trigger.press('Enter');
  assert.equal(await grid().isVisible(), false);
  assert.deepEqual(await page.evaluate(() => window.nativeEvents), ['pointerdown', 'Enter']);
  await page.evaluate(() => window.__ringsideQuickPicker.configure(false));
  assert.deepEqual(await nativeState(), original);
  assert.equal(await trigger.locator('svg[aria-label="Ultra Fast"]').count(), 1);
  await page.evaluate(() => window.__ringsideQuickPicker.configure(true));
  assert.deepEqual(await nativeState(), condensed);
  await page.evaluate(() => window.__ringsideQuickPicker.destroy());
  assert.deepEqual(await nativeState(), original);
});

test('appearance settings restore the full native model button while keeping one-click controls', async () => {
  await mountDraft(false, models);
  await layoutQuickPicker();
  const native = page.locator('[data-composer-navigation-target=reasoning]');
  const width = () => native.evaluate(node => node.offsetWidth);
  const compact = page.getByRole('switch', { name: '精简原生模型按钮' });
  const shortcuts = page.getByRole('switch', { name: '模型与强度快捷栏' });
  await openSettings('外观与布局');
  assert.equal(await compact.getAttribute('aria-checked'), 'true');
  assert.equal(await width(), 28);
  await compact.click();
  assert.equal(await width(), 132);
  assert.equal(await native.getAttribute('title'), null);
  assert.equal(await quickBar().isVisible(), true);
  await shortcuts.click();
  assert.equal(await compact.isVisible(), false);
  assert.equal(await quickBar().isVisible(), false);
  await shortcuts.click();
  assert.equal(await compact.getAttribute('aria-checked'), 'false');
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.__ringsideQuickPicker.destroy());
  await page.evaluate(buildBootstrapScript());
  await moreModels().waitFor();
  assert.equal(await width(), 132);
  const strip = await quickBar().boundingBox();
  const meter = await page.locator('[data-codex-composer-root] [role=img]').boundingBox();
  assert.ok(strip.x + strip.width <= meter.x);
  await speedShortcut('Fast').click();
  await awaitChoice(models.regularModel, 'medium', 'priority');
  assert.equal(await width(), 132);
  await openSettings('外观与布局');
  await compact.click();
  assert.equal(await width(), 28);
  assert.deepEqual(await page.evaluate(() => window.packets), [
    { compactModelButton: false }, { quickPicker: false }, { quickPicker: true }, { compactModelButton: true }
  ]);
});

const speedShortcut = name => quickBar().getByRole('button', { name, exact: true });
const speedMenu = () => grid().getByRole('group', { name: '速度' });

test('quick speed icons change only the current draft tier and toggle back to Standard', async () => {
  const editor = await mountDraft(false, models);
  await layoutQuickPicker();
  await editor.fill('保持输入中的草稿和光标');
  await speedShortcut('Fast').click();
  await awaitChoice(models.regularModel, 'medium', 'priority');
  await speedShortcut('Ultra Fast').click();
  await awaitChoice(models.regularModel, 'medium', 'ultrafast');
  await quickBar().getByRole('button', { name: 'Ultra Fast', pressed: true }).waitFor();
  await speedShortcut('Ultra Fast').click();
  await awaitChoice(models.regularModel, 'medium', null);
  assert.equal(await editor.evaluate(node => node === document.activeElement), true);
  assert.equal(await editor.innerText(), '保持输入中的草稿和光标');
  await speedShortcut('Fast').press('ArrowUp');
  await page.keyboard.press('Enter');
  await awaitChoice(models.regularModel, 'medium', 'priority');
  await moreModels().hover();
  await speedMenu().getByRole('button', { name: '标准' }).click();
  assert.deepEqual(await effortCalls(), ['priority', 'ultrafast', null, 'priority', null].map(serviceTier =>
    [models.regularModel, 'medium', { persistAsDefault: false, serviceTier }]));
  assert.deepEqual(await page.evaluate(() => window.packets), []);
});

test('only an explicitly named speed shortcut switches models, keeping the thread effort', async () => {
  await mountDraft(false, models);
  await page.evaluate(models => {
    const { picker, select } = window.nativeDraft;
    for (const info of picker.models) {
      if (info.model !== models.regularModel) info.serviceTiers = [{ id: 'priority' }];
    }
    select('high', true, models.complexModel);
  }, models);
  await layoutQuickPicker(true);
  assert.equal(await speedShortcut('Ultra Fast').isDisabled(), true);
  await speedShortcut('Ultra Fast').hover();
  const combo = speedMenu().getByRole('button', { name: 'GPT-6.2 Sol + Ultra Fast', exact: true });
  await combo.waitFor();
  assert.deepEqual(await effortCalls(), []);
  await combo.click();
  await awaitChoice(models.regularModel, 'high', 'ultrafast');
  await speedShortcut('Fast').click();
  await awaitChoice(models.regularModel, 'high', 'priority');
  assert.deepEqual(await effortCalls(), ['ultrafast', 'priority'].map(serviceTier =>
    [models.regularModel, 'high', { persistAsDefault: false, serviceTier }]));
});

test('a model switch keeps the speed slot when no Ultra Fast model supports the new effort', async () => {
  const editor = await mountSixLevelDraft({ effortMax: 'ultra', quickPickerLayout: 'scale' });
  await page.evaluate(model => {
    window.nativeDraft.picker.models.find(item => item.model === model).serviceTiers = [{ id: 'priority' }];
  }, models.complexModel);
  await layoutQuickPicker();
  const start = await quickBar().boundingBox();
  await editor.fill(redesign);
  await awaitChoice(models.complexModel, 'ultra', 'priority');
  await quickBar().locator('.steps [data-effort=ultra][aria-pressed=true]').waitFor();
  assert.deepEqual(await quickBar().boundingBox(), start);
  assert.equal(await speedShortcut('Ultra Fast').isDisabled(), true);
  await moreModels().click();
  assert.equal(await speedMenu().locator('[data-speed=ultrafast]').count(), 0);
  assert.equal((await effortCalls()).length, 1);
});

test('quick speed shortcuts reject stale or restricted tiers and support the fast alias', async () => {
  await mountDraft(false, models);
  await layoutQuickPicker();
  await speedShortcut('Ultra Fast').evaluate(button => {
    const { speed, picker } = window.nativeDraft;
    const settings = speed.serviceTierSettings;
    for (const [object, key, value] of [
      [speed, 'hasManagedNewThreadServiceTier', true],
      [speed.serviceTierAccess, 'ultrafast', false],
      [settings, 'isLoading', true], [settings, 'pendingServiceTier', 'priority'],
      [settings, 'availableOptions', [{ value: null }]],
      [picker, 'serviceTierOptionsLoading', true],
      [picker.serviceTierOptions[2], 'disabledReason', 'unavailable'],
      [picker, 'serviceTierOptions', []], [picker, 'onBeforeSelectModel', () => false]
    ]) {
      const before = object[key];
      object[key] = value;
      button.click();
      object[key] = before;
    }
    picker.selectedServiceTier = settings.selectedServiceTier = 'ultrafast';
    button.click();
    picker.models.find(info => info.model === picker.model).serviceTiers[0].id = 'fast';
    picker.serviceTierOptions[1].value = 'fast';
    window.__ringsideQuickPicker.place();
  });
  assert.deepEqual(await effortCalls(), []);
  await speedShortcut('Fast').click();
  await awaitChoice(models.regularModel, 'medium', 'fast');
  assert.deepEqual(await effortCalls(), [[models.regularModel, 'medium', { persistAsDefault: false, serviceTier: 'fast' }]]);
});

test('manual quick speed overrides automatic routing and ignores a late judgment', async () => {
  const editor = await mountExecution({ effortJudge: models.regularModel });
  await layoutQuickPicker();
  await editor.fill('增加一条记录');
  await page.locator('#ringside-judging').waitFor();
  await speedShortcut('Ultra Fast').click();
  await awaitChoice(models.regularModel, 'medium', 'ultrafast');
  await replyEffort('high');
  await editor.fill('排查崩溃');
  await editor.press('Enter');
  await awaitChoice(models.regularModel, 'medium', 'ultrafast');
  assert.equal((await effortCalls()).length, 2);
  assert.equal(await page.evaluate(() => window.judgments.at(-1).cancel), true);
});

test('manual quick choice cancels the pending judge and survives edits even on the current level', async () => {
  const editor = await mountJudge({}, models);
  await layoutQuickPicker();
  await editor.fill('增加一条记录');
  await page.locator('#ringside-judging').waitFor();
  const before = await effortCalls();
  await quickBar().locator('.level[aria-pressed=true]').click();
  assert.equal(await page.locator('#ringside-judging').count(), 0);
  await replyEffort('xhigh');
  await editor.fill('排查崩溃');
  await editor.press('Enter');
  assert.deepEqual(await effortCalls(), before);
  assert.equal(await page.evaluate(() => window.judgments.at(-1).cancel), true);
});

test('quick picker revalidates thread identity, native locks and confirmation before committing', async () => {
  await mountDraft(false, models);
  await enablePremiumEfforts();
  await layoutQuickPicker(true);
  const level = quickBar().locator('.level[data-effort=high]');
  await level.evaluate(node => {
    const { owner, picker, button } = window.nativeDraft;
    const state = owner.updateQueue.memoCache.data[0][1];
    owner.memoizedProps.conversationId = state.conversationId = 'other';
    node.click();
    owner.memoizedProps.conversationId = state.conversationId = 'thread-a';
    const original = picker.onBeforeSelectModel;
    picker.onBeforeSelectModel = () => false;
    node.click();
    picker.onBeforeSelectModel = original;
    picker.powerSelections[2].isLocked = true;
    node.click();
    picker.powerSelections[2].isLocked = false;
    button.setAttribute('aria-expanded', 'true');
    node.click();
    button.setAttribute('aria-expanded', 'false');
    picker.hiddenModelIds = ['gpt-6-luna'];
    window.__ringsideQuickPicker.place();
  });
  assert.deepEqual(await effortCalls(), []);
  await moreModels().hover();
  await grid().waitFor();
  assert.equal(await grid().locator('[data-model="gpt-6-luna"]').count(), 0);
  await page.evaluate(() => {
    const { selection } = window.nativeDraft;
    const native = selection.selectComposerModelAndReasoningEffort;
    selection.selectComposerModelAndReasoningEffort = (...args) => args[1] === 'ultra'
      ? new Promise(resolve => { window.decline = () => resolve(false); }) : native(...args);
  });
  await grid().getByRole('button', { name: 'GPT-6.3 Astra · Ultra', exact: true }).click();
  await level.click();
  await page.evaluate(() => window.decline());
  assert.deepEqual(await effortCalls(), []);
  await level.click();
  assert.deepEqual(await effortCalls(), [[models.regularModel, 'high', { persistAsDefault: false }]]);
});

test('quick picker fits between native controls, supports keys, reinjection, opt-out and teardown', async () => {
  await mountDraft(false, models);
  await layoutQuickPicker();
  await page.evaluate(buildBootstrapScript());
  assert.equal(await page.locator(quick).count(), 1);
  for (const width of [736, 480, 365, 736]) {
    await page.evaluate(width => {
      window.nativeDraft.root.style.width = width + 'px';
      window.__ringsideQuickPicker.place();
    }, width);
    const left = await page.locator('#permissions').boundingBox();
    const right = await page.locator('[data-codex-composer-root] [role=img]').boundingBox();
    const bar = await quickBar().boundingBox();
    assert.ok(bar.x >= left.x + left.width && bar.x + bar.width <= right.x && bar.width > 20);
  }
  await moreModels().press('Enter');
  await grid().waitFor();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await awaitEffort('high');
  await moreModels().press('ArrowUp');
  await page.keyboard.press('Escape');
  assert.equal(await grid().isVisible(), false);
  await openSettings('外观与布局');
  const toggle = page.getByRole('switch', { name: '模型与强度快捷栏' });
  await toggle.click();
  assert.equal(await page.locator(quick).count(), 0);
  await toggle.click();
  await moreModels().waitFor();
  assert.deepEqual(await page.evaluate(() => window.packets), [{ quickPicker: false }, { quickPicker: true }]);
  await page.evaluate(() => window.__ringsideQuickPicker.destroy());
  assert.equal(await page.locator(quick).count(), 0);
  assert.equal(await page.locator('[data-composer-navigation-target=reasoning]').isVisible(), true);
});

test('quick picker follows the native selection and never reverts a change during a remount', async () => {
  await mountDraft(false, models);
  await layoutQuickPicker();
  await quickBar().locator('.level[data-effort=high]').evaluate((oldLevel, models) => {
    const { root, button, select } = window.nativeDraft;
    const oldModel = oldLevel.getRootNode().querySelector('.models .model');
    select('low', true, models.complexModel);
    oldLevel.click();
    oldModel.click();
    const replacement = button.cloneNode(true);
    replacement.__reactFiber$fixture = button.__reactFiber$fixture;
    button.replaceWith(replacement);
    oldLevel.click();
    window.__ringsideQuickPicker.place();
    root.style.width = '235px';
    window.__ringsideQuickPicker.place();
  }, models);
  assert.deepEqual(await effortCalls(), []);
  assert.equal(await quickBar().isVisible(), false);
  assert.equal(await page.locator('[data-composer-navigation-target=reasoning]').evaluate(node => node.offsetWidth), 132);
  await page.evaluate(() => { window.nativeDraft.root.style.width = '736px'; });
  await quickBar().getByRole('button', { name: 'GPT-6.3 Astra · 轻度', exact: true, pressed: true }).waitFor();
  assert.equal(await page.locator(quick).count(), 1);
  await page.evaluate(() => {
    window.nativeDraft.root.inert = true;
    window.__ringsideQuickPicker.place();
  });
  assert.equal(await page.locator(quick).count(), 0);
});

test('automatic routing slides the active model and scale together without moving buttons or delaying send', async () => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const editor = await mountExecution();
  await enablePremiumEfforts();
  await page.evaluate(() => window.setBackground({ quickPickerLayout: 'scale' }));
  await layoutQuickPicker();
  const measurements = await editor.evaluate(node => {
    const bar = document.querySelector('[data-ringside-quick-picker]').shadowRoot.querySelector('.bar');
    const position = (group, pseudo = '::after') =>
      new DOMMatrix(getComputedStyle(bar.querySelector(group), pseudo).transform);
    const measure = () => ({
      buttons: [...bar.querySelectorAll('button')].map(b => [b.dataset.speed || (b.classList.contains('model') ? b.dataset.model : b.dataset.effort), b.getBoundingClientRect().x]),
      model: position('.models').e,
      marker: position('.steps').e,
      fill: position('.steps', '::before').a
    });
    node.focus();
    const before = measure();
    node.textContent = '排查登录崩溃';
    node.dispatchEvent(new InputEvent('input', { bubbles: true }));
    const accepted = node.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    window.__ringsideQuickPicker.place();
    // Inspect actual CSS transitions on a single frame, independent of CI load.
    const animations = bar.getAnimations({ subtree: true });
    for (const animation of animations) {
      animation.pause();
      animation.currentTime = animation.effect.getTiming().duration / 3;
    }
    const during = measure();
    for (const animation of animations) animation.finish();
    return { before, during, after: measure(), accepted, model: window.nativeDraft.picker.model };
  });
  const { before, during, after } = measurements;
  assert.equal(measurements.accepted, true);
  assert.equal(measurements.model, models.complexModel);
  assert.deepEqual(before.buttons, during.buttons);
  assert.deepEqual(before.buttons, after.buttons);
  assert.ok(before.model > during.model && during.model > after.model);
  assert.ok(before.marker < during.marker && during.marker < after.marker);
  assert.ok(before.fill < during.fill && during.fill < after.fill);
  assert.equal((await effortCalls()).length, 1);

  await quickBar().locator('.steps [data-effort=low]').click();
  await quickBar().locator('.steps [data-effort=low][aria-pressed=true]').waitFor();
  assert.equal(await quickBar().getAttribute('data-automatic'), null);
});

test('automatic selection respects reduced motion even when Codex reorders the model menu', async () => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const editor = await mountExecution();
  await layoutQuickPicker();
  const shortcuts = quickBar().locator('.models .name');
  const names = await shortcuts.allTextContents();
  await page.evaluate(() => {
    const options = window.nativeDraft.picker.modelOptions;
    [options[0], options[1]] = [options[1], options[0]];
  });
  await editor.fill('排查登录崩溃');
  await quickBar().locator('.more[data-model="gpt-6.3-astra"]').waitFor();
  assert.deepEqual(await shortcuts.allTextContents(), names);
  assert.equal(await quickBar().evaluate(bar =>
    getComputedStyle(bar.querySelector('.models'), '::after').transitionDuration), '0s');
  assert.equal(await quickBar().evaluate(bar => bar.getAnimations({ subtree: true })
    .some(animation => animation.transitionProperty === 'transform')), false);
});

test('sending a message keeps the bar and meter still while the native picker is temporarily unavailable', async () => {
  await mountDraft(false, models);
  await layoutQuickPicker(true);
  await moreModels().click();
  await grid().waitFor();
  const frames = await page.evaluate(async () => {
    const { button, root, selection, picker } = window.nativeDraft;
    const host = root.querySelector('[data-ringside-quick-picker]');
    const bar = host.shadowRoot.querySelector('.bar');
    const meter = root.querySelector('[role=img]');
    const sample = () => [bar.getBoundingClientRect().x, bar.offsetWidth, meter.getBoundingClientRect().x, button.offsetWidth];
    const frames = [sample()];
    const paint = () => new Promise(resolve => requestAnimationFrame(() => { frames.push(sample()); resolve(); }));
    root.querySelector('#send').addEventListener('click', () => { button.disabled = true; });
    root.querySelector('#send').click();
    await paint();
    await paint();
    button.disabled = false;
    selection.modelSettings.isLoading = true;
    delete button.dataset.selectedReasoningEffort;
    await paint();
    await paint();
    button.dataset.selectedReasoningEffort = picker.reasoningEffort;
    selection.modelSettings.isLoading = false;
    picker.serviceTierOptionsLoading = true;
    await paint();
    await paint();
    bar.querySelector('.level[data-effort=high]').click();
    // Only the React state changes when loading finishes.
    picker.serviceTierOptionsLoading = false;
    return frames;
  });
  for (const frame of frames.slice(1)) assert.deepEqual(frame, frames[0]);
  assert.equal(await grid().isVisible(), false);
  assert.deepEqual(await effortCalls(), []);
  await quickBar().locator('.level[data-effort=high]').click();
  await awaitEffort('high');
  assert.equal((await effortCalls()).length, 1);
});

test('the first message can replace the entire composer without a frame of the native model label', async () => {
  await mountDraft(false, models);
  await layoutQuickPicker();
  const frames = await page.evaluate(async () => {
    const { button, root, owner, selection } = window.nativeDraft;
    const paint = () => new Promise(resolve => requestAnimationFrame(resolve));
    const next = root.cloneNode(true);
    next.querySelector('[data-ringside-quick-picker]').remove();
    next.dataset.composerPlacement = 'thread';
    const replacement = next.querySelector('[data-composer-navigation-target=reasoning]');
    replacement.removeAttribute('title');
    const sample = () => [replacement.offsetWidth, !!next.querySelector('[data-ringside-quick-picker]')?.shadowRoot?.querySelector('.bar')?.offsetWidth];
    const frames = [];
    root.remove();
    await paint();
    document.querySelector('main').append(next);
    await paint();
    frames.push(sample());
    replacement.__reactFiber$fixture = button.__reactFiber$fixture;
    owner.return.stateNode = next;
    owner.memoizedProps.conversationId = owner.updateQueue.memoCache.data[0][1].conversationId = 'new-thread';
    owner.updateQueue.memoCache.data[1] = [];
    selection.modelSettings.isLoading = true;
    await paint();
    frames.push(sample());
    selection.modelSettings.isLoading = false;
    return frames;
  });
  assert.deepEqual(frames, [[28, true], [28, true]]);
  assert.deepEqual(await effortCalls(), []);
  await quickBar().locator('.level[data-effort=high]').click();
  assert.deepEqual(await effortCalls(), [[models.regularModel, 'high', { persistAsDefault: false }]]);
  assert.equal(await page.locator(quick).count(), 1);
});

test('a permanently unavailable picker restores the native label and opt-out cancels a pending handoff', async () => {
  const epoch = Date.now();
  await page.clock.install({ time: epoch });
  await page.clock.pauseAt(epoch + 1000);
  await mountDraft(false, models);
  await layoutQuickPicker(true);
  const native = page.locator('[data-composer-navigation-target=reasoning]');
  const width = () => native.evaluate(node => node.offsetWidth);
  const disable = disabled => page.evaluate(disabled => {
    window.nativeDraft.button.disabled = disabled;
    window.__ringsideQuickPicker.place();
  }, disabled);
  await disable(true);
  await page.clock.runFor(900);
  assert.equal(await width(), 28);
  assert.equal(await page.locator(quick).evaluate(host => host.inert), true);
  await page.clock.runFor(700);
  assert.equal(await width(), 132);
  assert.equal(await page.locator(quick).count(), 0);
  await disable(false);
  assert.equal(await width(), 28);
  await disable(true);
  await page.evaluate(() => window.__ringsideQuickPicker.configure(false));
  assert.equal(await width(), 132);
  await disable(false);
  await page.clock.runFor(2000);
  assert.equal(await page.locator(quick).count(), 0);
  assert.deepEqual(await effortCalls(), []);
});

test('layout settings reorder real buttons, persist on reinjection and never change the selection', async () => {
  await mountDraft(false, models);
  await layoutQuickPicker();
  const order = () => quickBar().evaluate(bar => [...bar.children].map(node => node.className));
  const effortFirst = ['efforts', 'speeds', 'models'];
  assert.deepEqual(await order(), effortFirst);
  const modelBox = await moreModels().boundingBox();
  const levelBox = await quickBar().locator('.steps .level').first().boundingBox();
  assert.ok(levelBox.x < modelBox.x);
  await openSettings('外观与布局');
  const layouts = page.getByRole('radiogroup', { name: '快捷栏布局' });
  const pick = label => layouts.getByRole('radio', { name: label });
  assert.equal(await pick('强度优先').getAttribute('aria-checked'), 'true');
  await pick('模型优先').click();
  assert.deepEqual(await order(), ['models', 'efforts', 'speeds']);
  await pick('刻度').click();
  assert.deepEqual(await order(), effortFirst);
  assert.equal(await quickBar().locator('.scale-label').innerText(), '中');
  await pick('极简').click();
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.__ringsideQuickPicker.destroy());
  await page.evaluate(buildBootstrapScript());
  await quickBar().locator('.effort-toggle').waitFor();
  assert.equal(await quickBar().locator('.model:visible').count(), 1);
  await openSettings('外观与布局');
  await pick('强度优先').click();
  assert.deepEqual(await page.evaluate(() => window.packets), ['model','scale','minimal','effort'].map(quickPickerLayout => ({ quickPickerLayout })));
  assert.deepEqual(await effortCalls(), []);
});

test('effort-first keeps stable slots while models gain or lose support for a level', async () => {
  await mountDraft(false, models);
  await enablePremiumEfforts();
  await layoutQuickPicker();
  const ultra = quickBar().locator('.steps [data-effort=ultra]');
  const high = quickBar().locator('.steps [data-effort=high]');
  const start = await high.boundingBox();
  assert.equal(await ultra.isDisabled(), true);
  await quickBar().getByRole('button', { name: '切换到 GPT-6.3 Astra · 中' }).click();
  await quickBar().locator('.steps [data-effort=ultra]:enabled').waitFor();
  assert.ok(Math.abs(start.x - (await high.boundingBox()).x) <= 1);
  assert.deepEqual(await effortCalls(), [[models.complexModel, 'medium', { persistAsDefault: false }]]);
});

test('the scale previews on hover, commits once on release and cancels outside or with Escape', async () => {
  const editor = await mountDraft(false, models);
  await page.evaluate(() => window.setBackground({ quickPickerLayout: 'scale' }));
  await layoutQuickPicker();
  await editor.fill('保留草稿');
  const stop = level => quickBar().locator('.steps [data-effort=' + level + ']');
  const label = quickBar().locator('.scale-label');
  // The native effort changes immediately. The bar rebuilds its buttons on
  // the next frame, so wait for that selection before measuring another stop.
  const selected = level => quickBar().locator('.steps [data-effort=' + level + '][aria-pressed=true]').waitFor();
  const move = async level => {
    const r = await stop(level).boundingBox();
    await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
  };
  await move('low');
  assert.equal(await label.innerText(), '轻度');
  await page.mouse.down();
  await move('xhigh');
  assert.equal(await label.innerText(), '极高');
  assert.deepEqual(await effortCalls(), []);
  await page.mouse.up();
  await awaitEffort('xhigh');
  await selected('xhigh');
  assert.equal(await editor.evaluate(el => document.activeElement === el), true);
  await move('medium');
  await page.mouse.down();
  await move('high');
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await move('low');
  await page.mouse.down();
  await page.mouse.move(15, 15);
  await page.mouse.up();
  assert.equal(await label.innerText(), '极高');
  assert.equal((await effortCalls()).length, 1);
  await stop('medium').click();
  await awaitEffort('medium');
  await selected('medium');
  await stop('medium').press('ArrowRight');
  await page.keyboard.press('Enter');
  await awaitEffort('high');
  assert.deepEqual((await effortCalls()).map(([, effort]) => effort), ['xhigh', 'medium', 'high']);
});

test('the minimal effort popover only offers supported levels, then returns to the full model grid', async () => {
  await mountDraft(false, models);
  await enablePremiumEfforts();
  await page.evaluate(() => window.setBackground({ quickPickerLayout: 'minimal' }));
  await layoutQuickPicker();
  const toggle = quickBar().locator('.effort-toggle');
  await toggle.hover();
  await grid().waitFor();
  assert.equal(await grid().evaluate(menu => menu.scrollWidth <= menu.clientWidth), true);
  assert.equal(await grid().locator('.row:visible').count(), 1);
  assert.deepEqual(await grid().locator('button:visible').allTextContents(), ['轻度','中','高','极高']);
  await grid().getByRole('button', { name: 'GPT-6.2 Sol · 高', exact: true }).click();
  await awaitEffort('high');
  await toggle.press('Enter');
  await page.keyboard.press('Escape');
  assert.equal(await toggle.evaluate(el => el.matches(':focus')), true);
  await moreModels().hover();
  await grid().waitFor();
  assert.equal(await grid().locator('.row:visible').count(), 3);
  await grid().getByRole('button', { name: 'GPT-6.3 Astra · Max', exact: true }).click();
  await awaitChoice(models.complexModel, 'max', null);
  await quickBar().getByRole('button', { name: '思考强度 · Max' }).waitFor();
});

test('reset forecast shows summary strip, switches to localized Chinese radar tab with safe links and resets tab on close', async () => {
  await page.evaluate(() => {
    window.setForecastState({
      enabled: true,
      status: 'ready',
      threshold: 40,
      generatedAt: '2026-12-23T13:35:10.877Z',
      fetchedAt: Date.now(),
      next24h: { probability: 21, low: 8, high: 41 },
      nearTerm: { hours: 6, probability: 2, low: 1, high: 10 },
      hintBoost: false,
      hintDelta24h: 0,
      headline: 'A reset looks unlikely, and this wait is right on the average',
      scheduledReset: null,
      activeWatch: null,
      lastResetAt: '2026-12-19T22:21:11.000Z',
      hoursSinceLastReset: 100.8,
      recentMedianDays: 2.8,
      resetsLast7Days: 1,
      resetsLast30Days: 5,
      totalResets: 78,
      recentResets: [
        {
          at: '2026-12-19T22:21:11.000Z',
          resetType: 'regular',
          gapDays: 7.8,
          zhText: '回到100%。这个周末你会做什么？',
          originalText: 'Back to 100%. What will you do this weekend?',
          url: 'https://x.com/thsottiaux/status/1'
        },
        {
          at: '2026-11-26T07:26:16.000Z',
          resetType: 'banked',
          gapDays: 13.4,
          zhText: null,
          originalText: 'Unsafe English fallback text should stay in title only',
          url: 'javascript:alert(1)'
        }
      ],
      accuracy24hSkill: 15.5,
      sources: {
        forecastUrl: 'https://codex.lunarwerx.com/',
        resetsUrl: 'https://codex-resets.com/zh-CN'
      },
      sourceUrl: 'https://codex.lunarwerx.com/'
    });
  });

  // Normal state: no sidebar dot.
  assert.equal(await page.locator('#codex-ringside-card .ringside-forecast-dot').isVisible(), false);
  await hover();
  const strip = page.locator('#codex-ringside-tooltip .ringside-forecast-strip');
  assert.equal(await strip.isVisible(), true);
  assert.ok((await strip.innerText()).includes('24h 21%'));
  await strip.click();

  const radar = page.locator('#ringside-tip-panel-radar');
  assert.equal(await radar.isVisible(), true);
  const text = await radar.innerText();
  for (const snippet of ['21%', '8%–41%', '2%', '1%–10%', '暂无预告', '当前重置可能性温和', '距上次重置', '近期中位 2.8 天', '常规重置', '重置卡', '回到100%。这个周末你会做什么？', '官方已发放备用重置卡', 'Forecast', 'Resets']) {
    assert.ok(text.includes(snippet), snippet);
  }
  assert.ok(!text.includes('A reset looks unlikely'));
  assert.ok(!text.includes('Back to 100%'));
  assert.ok(!text.includes('Unsafe English fallback text'));
  assert.equal(await radar.locator('.ringside-reset-row').first().getAttribute('title'), 'Back to 100%. What will you do this weekend?');

  const links = await radar.locator('a').evaluateAll(nodes => nodes.map(a => ({ href: a.href, target: a.target, rel: a.rel })));
  assert.equal(links.length, 3);
  assert.ok(links.every(link => link.href.startsWith('https://') && link.target === '_blank' && link.rel.includes('noopener')));

  await page.getByRole('button', { name: '外观与布局', exact: true }).click();
  await page.getByRole('button', { name: '返回用量面板' }).click();
  assert.equal(await radar.isVisible(), true);

  // Closing the tooltip resets back to the quota tab.
  await page.keyboard.press('Escape');
  await hover();
  assert.equal(await page.locator('#ringside-tip-panel-quota').isVisible(), true);
  assert.equal(await radar.isVisible(), false);
});

test('reset forecast badge reacts to scheduled, hint, high and landed states, marks seen on radar view and follows settings', async () => {
  const baseForecast = {
    enabled: true,
    status: 'ready',
    threshold: 40,
    generatedAt: '2026-12-23T13:35:10.877Z',
    fetchedAt: Date.now(),
    next24h: { probability: 62, low: 41, high: 79 },
    nearTerm: { hours: 6, probability: 24, low: 12, high: 40 },
    hintBoost: true,
    hintDelta24h: 22,
    headline: 'Official hint detected',
    scheduledReset: null,
    activeWatch: null,
    lastResetAt: '2026-12-19T21:52:32.000Z',
    hoursSinceLastReset: 87.7,
    recentMedianDays: 2.8,
    recentResets: [],
    sources: {
      forecastUrl: 'https://codex.lunarwerx.com/',
      resetsUrl: 'https://codex-resets.com/zh-CN'
    },
    sourceUrl: 'https://codex.lunarwerx.com/'
  };

  // Low weekly quota + hint boost => purple pulsing badge + spend-freely copy.
  await page.evaluate(data => {
    window.setState('single'); // weekly quota 20%
    window.setForecastState(data);
  }, baseForecast);
  const dot = page.locator('#codex-ringside-card .ringside-forecast-dot');
  assert.equal(await dot.isVisible(), true);
  assert.equal(await dot.getAttribute('data-level'), 'hint');
  assert.equal(await dot.getAttribute('data-seen'), 'false');

  await hover();
  const stripText = await page.locator('#codex-ringside-tooltip .ringside-forecast-strip').innerText();
  assert.ok(stripText.includes('官方暗示') && stripText.includes('可放心消耗'), stripText);
  await page.locator('#ringside-tip-tab-radar').click();
  assert.equal(await dot.getAttribute('data-seen'), 'true');
  await page.keyboard.press('Escape');

  // Official scheduled reset => amber scheduled badge + countdown card.
  await page.evaluate(data => window.setForecastState({
    ...data,
    hintBoost: false,
    scheduledReset: {
      id: 'sched-1',
      resetType: 'regular',
      announcedAt: new Date(Date.now() - 3600 * 1000).toISOString(),
      scheduledFor: new Date(Date.now() + 4 * 3600 * 1000).toISOString(),
      zhText: '重置将于今日晚间前落地。',
      originalText: 'Reset landing later today.',
      url: 'https://x.com/thsottiaux/status/999'
    }
  }), baseForecast);
  assert.equal(await dot.getAttribute('data-level'), 'scheduled');
  assert.equal(await dot.getAttribute('data-seen'), 'false');
  await hover();
  assert.ok((await page.locator('#codex-ringside-tooltip .ringside-forecast-strip').innerText()).includes('官方已预告常规重置'));
  await page.locator('#ringside-tip-tab-radar').click();
  assert.ok((await page.locator('#ringside-tip-panel-radar').innerText()).includes('重置将于今日晚间前落地。'));
  await page.keyboard.press('Escape');

  // High probability without hint => amber badge.
  await page.evaluate(data => window.setForecastState({ ...data, generatedAt: '2026-12-23T14:00:00.000Z', hintBoost: false }), baseForecast);
  assert.equal(await dot.getAttribute('data-level'), 'high');
  assert.equal(await dot.getAttribute('data-seen'), 'false');

  // Recently landed reset => green badge.
  await page.evaluate(data => window.setForecastState({
    ...data,
    hintBoost: false,
    lastResetAt: new Date(Date.now() - 10 * 60 * 1000).toISOString()
  }), baseForecast);
  assert.equal(await dot.getAttribute('data-level'), 'landed');

  // Raising threshold hides high-probability alert when not landed.
  await page.evaluate(data => window.setForecastState({
    ...data,
    hintBoost: false,
    next24h: { probability: 45, low: 30, high: 60 },
    nearTerm: { hours: 6, probability: 5, low: 1, high: 12 },
    threshold: 60
  }), baseForecast);
  assert.equal(await dot.isVisible(), false);

  // Turning off the switch in Appearance hides dot, tabs and strip.
  await hover();
  await page.locator('#ringside-tip-tab-radar').click();
  await page.getByRole('button', { name: '外观与布局', exact: true }).click();
  const toggle = page.locator('#codex-ringside-panel').getByRole('switch', { name: '全站重置预测提醒' });
  await toggle.click();
  assert.equal(await toggle.getAttribute('aria-checked'), 'false');
  await page.getByRole('button', { name: '返回用量面板' }).click();
  assert.equal(await page.locator('#ringside-tip-panel-quota').isVisible(), true);
  assert.equal(await page.locator('#codex-ringside-tooltip .ringside-view-tabs').isVisible(), false);
  assert.equal(await page.locator('#codex-ringside-tooltip .ringside-forecast-strip').isVisible(), false);
});

test('throughput follows the active composer, stays open over the gap and tears down', async () => {
  await mountDraft(false, models);
  await layoutQuickPicker(true);
  assert.equal(await page.evaluate(() => window.__ringsideMeter.target()), null);
  await page.evaluate(() => window.setBackground({ throughput: true }));
  const data = { speed: '42.3', live: true, n: 123, span: 10, seconds: 3, tool: 0 };
  const update = id => page.evaluate(({ id, data }) => {
    const meter = window.__ringsideMeter;
    meter.render({ ...meter.target(), id }, data);
  }, { id, data });
  assert.equal(await page.evaluate(() => window.__ringsideMeter.target().id), 'thread-a');
  await update('thread-a');
  const chip = page.locator('#ringside-throughput');
  const details = chip.locator('aside');
  await chip.hover();
  await details.waitFor();
  assert.equal(await details.getByText('每周额度', { exact: false }).count(), 0);
  await details.hover();
  await page.waitForTimeout(300);
  assert.ok(await details.isVisible());
  await update('old-thread');
  assert.equal(await chip.count(), 1);
  assert.match(await chip.innerText(), /42.3 tok/);
  await update('thread-a');
  await page.evaluate(() => window.setBackground({ throughput: false }));
  assert.equal(await chip.count(), 0);
  await page.evaluate(() => window.setBackground({ throughput: true }));
  assert.equal(await chip.innerText(), '— tok/s');
  await page.evaluate(() => window.__ringsideQuickPicker.destroy());
  assert.equal(await chip.count(), 0);
});

test('throughput reserves space until measured, ignores late data and restores per-thread speed', async () => {
  await mountDraft(false, models);
  await layoutQuickPicker(true);
  assert.equal(await page.evaluate(() => window.__ringsideMeter.target()), null);
  await page.evaluate(() => window.setBackground({ throughput: true }));
  const frames = await page.evaluate(async () => {
    const { root, button, owner } = window.nativeDraft;
    const paint = () => new Promise(resolve => requestAnimationFrame(resolve));
    const data = { speed: '31.5', live: false, n: 123, span: 10, seconds: 4, tool: 0 };
    const meter = window.__ringsideMeter;
    function setThread(id) {
      owner.memoizedProps.conversationId = owner.updateQueue.memoCache.data[0][1].conversationId = id;
      window.__ringsideQuickPicker.place();
    }
    const chip = () => document.querySelector('[data-ringside-quick-picker]')?.shadowRoot
      ?.getElementById('ringside-throughput') ?? document.getElementById('ringside-throughput');
    const visible = () => !!chip()?.checkVisibility({ visibilityProperty: true });
    meter.render({ ...meter.target(), id: 'thread-a' }, data);
    const state = [visible()];
    const next = root.cloneNode(true);
    next.querySelector('[data-ringside-quick-picker]').remove();
    const replacement = next.querySelector('[data-composer-navigation-target=reasoning]');
    root.remove();
    await paint();
    state.push(visible());
    document.querySelector('main').append(next);
    await paint();
    meter.render({ ...meter.target(), id: 'thread-a' }, data);
    state.push(visible());
    replacement.__reactFiber$fixture = button.__reactFiber$fixture;
    owner.return.stateNode = next;
    setThread('thread-b');
    await paint();
    state.push(chip()?.firstChild.data);
    meter.render({ ...meter.target(), id: 'thread-a' }, data);
    state.push(chip()?.firstChild.data);
    const width = 80;
    meter.render(meter.target(), { ...data, speed: '25.2' });
    await paint();
    state.push(visible(), chip().getBoundingClientRect().right < replacement.getBoundingClientRect().left);
    state.push(chip().offsetWidth >= width);
    setThread('thread-a');
    state.push(chip()?.firstChild.data);
    return state;
  });
  assert.deepEqual(frames, [true, false, false, '— tok/s', '— tok/s', true, true, true, '31.5 tok/s']);
});

test('live message start is scoped to the active turn, retained once and replaced by official TTFT', async () => {
  await mountDraft(false, models);
  await layoutQuickPicker(true);
  await page.evaluate(() => window.setBackground({ throughput: true }));
  const results = await page.evaluate(() => {
    const meter = window.__ringsideMeter;
    const start = Date.now() - 12000;
    const send = (turnId, type, delay, threadId = 'thread-a', origin = location.origin) => {
      const params = { threadId, turnId, item: { type }, startedAtMs: start + delay };
      window.dispatchEvent(new MessageEvent('message', { source: window, origin,
        data: { type: 'mcp-notification', method: 'item/started', params } }));
    };
    const read = () => document.querySelector('[data-ringside-quick-picker]').shadowRoot
      .getElementById('ringside-throughput').querySelector('aside').textContent;
    const draw = (turnId, patch) => meter.render(meter.target(),
      { turnId, startedAt: start, live: true, seconds: 12, tool: 0, speed: '32.1', span: 5, n: 160, ...patch });
    draw('a');
    send('other', 'agentMessage', 20);
    send('a', 'agentMessage', 10, 'thread-b');
    send('a', 'agentMessage', 100, 'thread-a', 'https://example.com');
    const pending = read();
    send('a', 'agentMessage', 3162);
    const live = read();
    send('a', 'agentMessage', 9000);
    draw('a');
    const duplicate = read();
    draw('a', { ttft: 3199, live: false });
    const final = read();
    send('b', 'reasoning', 100);
    send('b', 'agentMessage', 5000);
    draw('b');
    const thinking = read();
    draw('c', { blockedAt: start + 2000 });
    send('c', 'agentMessage', 4000);
    const tools = read();
    meter.reset();
    draw('a');
    return { pending, live, duplicate, final, thinking, tools, reset: read() };
  });
  assert.match(results.pending, /首 Token 延迟—/);
  assert.match(results.live, /≈ 3\.16 秒/);
  assert.equal(results.duplicate, results.live);
  assert.match(results.final, /首 Token 延迟3\.20 秒/);
  assert.doesNotMatch(results.final, /≈/);
  assert.match(results.thinking, /首段回复耗时5\.00 秒/);
  assert.match(results.tools, /首 Token 延迟—/);
  assert.match(results.reset, /首 Token 延迟—/);
});

test('a draft keeps the same label width and eight metric rows without invented values', async () => {
  await mountDraft(false, models);
  await layoutQuickPicker();
  await page.evaluate(() => window.setBackground({ throughput: true }));
  const chip = page.locator('#ringside-throughput');
  await chip.hover();
  const tip = chip.locator('aside');
  const empty = await tip.innerText();
  assert.equal((empty.match(/—/g) || []).length, 8);
  assert.doesNotMatch(empty, /等待|暂无|测速中|历史参考|已完成/);
  assert.equal(await chip.evaluate(e => e.firstChild.data), '— tok/s');
  const width = (await chip.boundingBox()).width;
  const height = (await tip.boundingBox()).height;
  await layoutQuickPicker(true);
  await page.evaluate(() => {
    const meter = window.__ringsideMeter;
    meter.render(meter.target(), { n: 210, speed: '42.0', span: 5, seconds: 8, tool: 0, live: true });
  });
  await chip.hover();
  assert.equal((await chip.boundingBox()).width, width);
  assert.equal((await tip.boundingBox()).height, height);
  for (const patch of [null, { n: 0, speed: null }, { speed: null }, { group: 'other' }]) {
    await page.evaluate(patch => {
      const meter = window.__ringsideMeter;
      meter.render(meter.target(), patch && {n: 5, speed: '10.0', ...patch});
    }, patch);
    assert.equal(await chip.evaluate(e => e.firstChild.data), '— tok/s');
  }
  await page.evaluate(() => {
    const meter = window.__ringsideMeter;
    meter.render(meter.target(), {n: 20, speed: '20.0', firstMessage: 2000, startedAt: 1000, live: false});
  });
  assert.match(await tip.textContent(), /首 Token 延迟—/);
});

test('the scale layout paints the throughput text even though its tick buttons use a zero font size', async () => {
  await mountDraft(false, models);
  await layoutQuickPicker(true);
  await page.evaluate(() => window.setBackground({ quickPickerLayout: 'scale', throughput: true }));
  const chip = quickBar().locator('#ringside-throughput');
  for (const speed of [null, '42.0', '123.4', '8.5']) {
    const result = await chip.evaluate((node, speed) => {
      const meter = window.__ringsideMeter;
      meter.render(meter.target(), speed && { speed, live: true, n: 120 });
      // The chip's background can remain visible even when the text has zero width.
      const range = document.createRange();
      range.selectNodeContents(node.firstChild);
      const text = range.getBoundingClientRect();
      const box = node.getBoundingClientRect();
      return { label: node.firstChild.data, width: text.width, fits: text.left >= box.left && text.right <= box.right };
    }, speed);
    assert.equal(result.label, (speed ?? '—') + ' tok/s');
    assert.ok(result.width > 0 && result.fits, JSON.stringify(result));
  }
});

test('Escape keeps the throughput panel closed until pointer re-entry', async () => {
  await mountDraft(false, models);
  await layoutQuickPicker(true);
  await page.evaluate(() => window.setBackground({ throughput: true }));
  const chip = page.locator('#ringside-throughput');
  const details = chip.locator('aside');
  await chip.hover();
  await chip.focus();
  await details.waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await details.isVisible(), false);
  await page.evaluate(() => {
    const meter = window.__ringsideMeter;
    meter.render(meter.target(), { n: 40, speed: '40.0', live: true });
  });
  assert.equal(await details.isVisible(), false);
  await page.mouse.move(0, 0);
  await chip.hover();
  assert.ok(await details.isVisible());
});

test('throughput shares the toolbar row across continuous fractional resizes', async () => {
  await mountDraft(false, models);
  await layoutQuickPicker(true);
  await page.evaluate(() => window.setBackground({ throughput: true }));
  const result = await page.evaluate(async () => {
    const { root } = window.nativeDraft;
    const picker = window.__ringsideQuickPicker;
    const meter = window.__ringsideMeter;
    const widths = Array.from({ length: 42 }, (_, i) => 810.5 - i * 13.25);
    let visible = 0, hidden = 0;
    for (const width of [...widths, ...widths.reverse()]) {
      root.style.width = width + 'px';
      // Exercise the real ResizeObserver and scheduled layout, without forcing place().
      await new Promise(resolve => requestAnimationFrame(resolve));
      const target = meter.target();
      if (target) meter.render(target, { n: 120, speed: width > 510 ? '129.9' : '32.1', live: true });
      await new Promise(resolve => requestAnimationFrame(resolve));
      const { bar, shadow } = picker.meterLayout();
      const chip = shadow.getElementById('ringside-throughput');
      if (!chip?.offsetWidth) { hidden++; continue; }
      visible++;
      const rect = chip.getBoundingClientRect();
      if (!bar.contains(chip) || rect.left < document.querySelector('#permissions').getBoundingClientRect().right)
        throw Error('Throughput outside toolbar bounds at width ' + width);
      for (const button of bar.querySelectorAll('button')) {
        if (button.offsetWidth && rect.right > button.getBoundingClientRect().left + 0.5)
          throw Error('Overlapping control at width ' + width);
      }
    }
    return { visible, hidden };
  });
  assert.ok(result.visible > 20 && result.hidden > 0, JSON.stringify(result));
});

test('throughput fits beside six effort levels, both speeds and both Astra versions at 120% zoom', async () => {
  await mountDraft(false, { ...models, regularModel: astraPair[1] });
  await enablePremiumEfforts();
  await layoutQuickPicker(true);
  await page.evaluate(async model => {
    const { root, button, select } = window.nativeDraft;
    select('xhigh', true, model);
    // A 736px composer with the permission control, context meter, mic and send.
    root.style.zoom = '1.2';
    root.style.left = '0';
    root.querySelector('#permissions').style.width = '104px';
    button.parentElement.style.right = '80px';
    button.style.margin = '0';
    await window.setBackground({ throughput: true });
    window.__ringsideQuickPicker.place();
    const meter = window.__ringsideMeter;
    meter.render(meter.target(), { n: 120, speed: '123.4', live: true });
  }, astraPair[0]);
  const bar = quickBar();
  const chip = bar.locator('#ringside-throughput');
  assert.ok(await chip.isVisible());
  assert.equal(await chip.innerText(), '123.4 tok/s');
  assert.equal(await bar.locator('.level:visible').count(), 6);
  assert.equal(await bar.locator('.speed:visible').count(), 2);
  assert.equal(await bar.locator('.model svg:visible').count(), 2);
  assert.deepEqual(await bar.locator('.version:visible').allTextContents(), ['6.3', '6.2']);
  assert.ok(await bar.locator('.name').evaluateAll(nodes => nodes.every(n => n.scrollWidth <= n.clientWidth)));
  const left = await page.locator('#permissions').boundingBox();
  const right = await page.locator('[data-codex-composer-root] [role=img]').boundingBox();
  const box = await bar.boundingBox();
  assert.ok(box.x >= left.x + left.width && box.x + box.width <= right.x);
  await chip.hover();
  await chip.getByText('生成速度', { exact: true }).waitFor();
});

test('throughput tightens spacing before yielding and never costs a shortcut', async () => {
  await mountDraft(false, models);
  await layoutQuickPicker(true);
  const compare = await page.evaluate(async () => {
    const picker = window.__ringsideQuickPicker;
    const widths = [820, 740, 690, 650, 620, 600, 570, 530, 480, 420, 360, 820];
    async function sample(throughput) {
      await window.setBackground({ throughput });
      return widths.map(width => {
        window.nativeDraft.root.style.width = width + 'px';
        picker.place();
        const { bar, meterSlot } = picker.meterLayout();
        const buttons = [...bar.querySelectorAll('button')].map(button => {
          const rect = button.getBoundingClientRect();
          return [rect.left, rect.width];
        });
        return { buttons, visible: !!meterSlot.offsetWidth };
      });
    }
    return [await sample(false), await sample(true)];
  });
  const [off, on] = compare;
  assert.ok(on[0].visible && on.at(-1).visible);
  assert.deepEqual(on[0].buttons, off[0].buttons);
  assert.ok(on.some((row, i) => row.visible && row.buttons.some(([, width], j) => width < off[i].buttons[j][1])));
  assert.ok(on.some(row => !row.visible));
  for (const [i, row] of on.entries()) {
    if (!row.visible) assert.deepEqual(row, off[i]);
    else assert.deepEqual(row.buttons.map(([, w]) => w > 0), off[i].buttons.map(([, w]) => w > 0));
  }
});

test('continuous requests retain recent speed across remounts but reset turn details', async () => {
  await mountDraft(false, models);
  await layoutQuickPicker(true);
  await page.evaluate(() => window.setBackground({ throughput: true }));
  const frames = await page.evaluate(() => {
    const meter = window.__ringsideMeter;
    const target = meter.target();
    const shadow = window.__ringsideQuickPicker.meterLayout().shadow;
    const chip = () => shadow.getElementById('ringside-throughput');
    const label = () => chip().firstChild.data;
    meter.render(target, { end: true, n: 100, speed: '50.0', avg: '50.0', ttft: 200, active: 2000 });
    const result = [label()];
    meter.render(target, { live: true, n: 0, speed: '50.0', span: 2, active: 0, ttft: null });
    result.push(label(), chip().querySelector('aside').textContent);
    meter.clear();
    meter.sync(shadow);
    result.push(label());
    meter.render(target, { live: true, n: 40, speed: '46.7', avg: '40.0' });
    result.push(label());
    meter.render(target, null);
    result.push(label());
    return result;
  });
  const details = frames.splice(2, 1)[0];
  assert.deepEqual(frames, ['50.0 tok/s', '50.0 tok/s', '50.0 tok/s', '46.7 tok/s', '— tok/s']);
  assert.match(details, /近期均速近 2 秒50\.0tok\/s/);
  assert.match(details, /本轮均速—tok\/s/);
  assert.match(details, /输出 Token—首 Token 延迟—生成耗时—/);
});

test('same-thread send keeps the label inert until the native picker recovers', async () => {
  await mountDraft(false, models);
  await layoutQuickPicker(true);
  await page.evaluate(() => window.setBackground({ throughput: true }));
  const frames = await page.evaluate(async () => {
    const { root, button, selection, picker, owner } = window.nativeDraft;
    const meter = window.__ringsideMeter;
    const shortcuts = window.__ringsideQuickPicker;
    const { shadow } = shortcuts.meterLayout();
    const target = meter.target();
    meter.render(target, { n: 100, speed: '50.0', end: true });
    const chip = () => shadow.getElementById('ringside-throughput');
    const initial = chip();
    const label = () => chip()?.firstChild.data;
    initial.focus();
    const tip = initial.querySelector('aside');
    const open = () => tip.matches(':popover-open');
    const paint = () => new Promise(resolve => requestAnimationFrame(resolve));
    const samples = [];
    root.querySelector('#send').addEventListener('click', () => { button.disabled = true; });
    root.querySelector('#send').click();
    const during = async () => {
      shortcuts.place();
      for (let i = 0; i < 3; i++) {
        await paint();
        meter.render(target, null); // Late poll must not replace the held value.
        samples.push([label(), chip() === initial, !!chip()?.offsetWidth, meter.target(), open()]);
      }
    };
    await during();
    button.disabled = false;
    selection.modelSettings.isLoading = true;
    delete button.dataset.selectedReasoningEffort;
    await during();
    selection.modelSettings.isLoading = false;
    button.dataset.selectedReasoningEffort = picker.reasoningEffort;
    shortcuts.place();
    const restored = label();
    meter.render(meter.target(), { n: 90, speed: '45.0', live: true });
    const updated = label();
    button.disabled = true;
    owner.memoizedProps.conversationId = owner.updateQueue.memoCache.data[0][1].conversationId = 'thread-b';
    shortcuts.place();
    return { samples, restored, updated, removed: !chip() };
  });
  for (const sample of frames.samples) assert.deepEqual(sample, ['50.0 tok/s', true, true, null, false]);
  assert.equal(frames.restored, '50.0 tok/s');
  assert.equal(frames.updated, '45.0 tok/s');
  assert.equal(frames.removed, true);
});

test('throughput label follows the width allocated by the shortcut bar', async () => {
  await mountDraft(false, models);
  await layoutQuickPicker(true);
  await page.evaluate(() => window.setBackground({ throughput: true }));
  const widths = await page.evaluate(() => {
    const { meterSlot, shadow } = window.__ringsideQuickPicker.meterLayout();
    const chip = shadow.getElementById('ringside-throughput');
    const measure = () => [meterSlot.offsetWidth, chip.offsetWidth];
    const initial = measure();
    meterSlot.style.width = '96px';
    const meter = window.__ringsideMeter;
    meter.render(meter.target(), { n: 100, speed: '123.4', live: true });
    return [initial, measure()];
  });
  assert.deepEqual(widths, [[80, 80], [96, 96]]);
});
