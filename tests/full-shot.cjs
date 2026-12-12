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
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  await page.goto(url, { waitUntil: 'load', timeout: 20000 });
  await page.click('#welcomeEnter');
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.resolve(__dirname, 'screenshots', 'sim-full.png') });
  await page.click('[data-tab="dc"]');
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.resolve(__dirname, 'screenshots', 'dc-full.png') });
  const overflow = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth }));
  console.log(JSON.stringify({ overflow, errors }));
  await browser.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
