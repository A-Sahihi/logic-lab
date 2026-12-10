const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const url = 'file:///' + path.resolve(__dirname, '..', 'index.html').replace(/\\/g, '/');
  let browser;
  try { browser = await chromium.launch(); }
  catch (e) {
    try { browser = await chromium.launch({ channel: 'msedge' }); }
    catch (e2) { browser = await chromium.launch({ channel: 'chrome' }); }
  }
  const result = {};
  for (const theme of ['light', 'dark']) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await context.addInitScript(t => localStorage.setItem('logicLabTheme', t), theme);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(url, { waitUntil: 'load', timeout: 20000 });
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.resolve(__dirname, 'screenshots', `welcome-gate-${theme}.png`) });
    const gateVisible = await page.isVisible('#welcomeGate');
    await page.click('#welcomeEnter');
    await page.waitForTimeout(700);
    const gateHidden = await page.evaluate(() => getComputedStyle(document.getElementById('welcomeGate')).display === 'none');
    await page.screenshot({ path: path.resolve(__dirname, 'screenshots', `after-gate-${theme}.png`) });
    result[theme] = { gateVisible, gateHidden, errors };
    await context.close();
  }
  console.log(JSON.stringify(result));
  await browser.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
