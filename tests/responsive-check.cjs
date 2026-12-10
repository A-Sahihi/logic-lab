const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const url = 'http://127.0.0.1:3456/';
  let browser;
  try { browser = await chromium.launch(); }
  catch (e) {
    try { browser = await chromium.launch({ channel: 'msedge' }); }
    catch (e2) { browser = await chromium.launch({ channel: 'chrome' }); }
  }
  const shots = path.resolve(__dirname, 'screenshots');
  const sizes = [
    { name: 'desk', viewport: { width: 1440, height: 900 }, mobile: false },
    { name: 'phone', viewport: { width: 390, height: 844 }, mobile: true }
  ];
  const result = {};
  for (const size of sizes) {
    for (const theme of ['light', 'dark']) {
      const ctx = await browser.newContext({ viewport: size.viewport, isMobile: size.mobile, hasTouch: size.mobile });
      await ctx.addInitScript(t => localStorage.setItem('logicLabTheme', t), theme);
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push('pageerror: ' + e.message));
      page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 160)); });
      await page.goto(url, { waitUntil: 'load', timeout: 20000 });
      await page.click('#welcomeEnter');
      await page.waitForTimeout(800);
      const key = `${size.name}-${theme}`;
      await page.screenshot({ path: path.join(shots, `home-${key}.png`) });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      const topbarText = await page.evaluate(() => {
        const el = document.querySelector('.topbar');
        const cs = el ? getComputedStyle(el) : null;
        return cs ? { color: cs.color, bg: cs.backgroundColor } : null;
      });
      // Full-screen toggle on the logic tab
      const fsOk = await page.evaluate(() => !!document.querySelector('#tab-simulator .fs-toggle-btn'));
      await page.click('#tab-simulator .fs-toggle-btn').catch(() => {});
      await page.waitForTimeout(400);
      const fsState = await page.evaluate(() => ({
        native: document.fullscreenElement?.id || null,
        pseudo: document.getElementById('tab-simulator')?.classList.contains('is-pseudo-fullscreen') || false
      }));
      await page.screenshot({ path: path.join(shots, `sim-fs-${key}.png`) });
      await page.keyboard.press('Escape');
      await page.waitForTimeout(200);
      await page.click('#tab-simulator .fs-toggle-btn').catch(() => {});
      await page.waitForTimeout(200);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(200);
      await page.click('[data-tab="dc"]');
      await page.waitForTimeout(700);
      await page.screenshot({ path: path.join(shots, `dc-${key}.png`) });
      const dcOverflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      result[key] = { overflow, dcOverflow, fsOk, fsState, topbarText, errors };
      await ctx.close();
    }
  }
  console.log(JSON.stringify(result, null, 1));
  await browser.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
