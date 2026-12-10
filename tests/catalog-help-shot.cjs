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
  const out = {};
  for (const theme of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await ctx.addInitScript(t => localStorage.setItem('logicLabTheme', t), theme);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(url, { waitUntil: 'load', timeout: 20000 });
    await page.click('#welcomeEnter');
    await page.waitForTimeout(600);
    await page.click('[data-tab="catalog"]');
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(shots, `catalog-${theme}.png`) });
    await page.click('[data-tab="simulator"]');
    await page.waitForTimeout(500);
    await page.click('.header-help-btn');
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(shots, `help-${theme}.png`) });
    out[theme] = errors;
    await ctx.close();
  }
  console.log(JSON.stringify(out));
  await browser.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
