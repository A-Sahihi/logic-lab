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
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(url, { waitUntil: 'load', timeout: 20000 });
  await page.click('#welcomeEnter');
  await page.click('[data-tab="dc"]');
  await page.waitForTimeout(800);
  const zoomInRibbon = await page.evaluate(() => !!document.querySelector('[data-dc-ribbon-page="view"] #dcZoomIn'));
  const zoomInBottom = await page.evaluate(() => !!document.querySelector('.dc-workspace #dcZoomIn'));
  const meterInRibbon = await page.evaluate(() => !!document.querySelector('[data-dc-ribbon-page="home"] #dcMeterStatus'));
  await page.screenshot({ path: path.resolve(__dirname, 'screenshots', 'dc-layout-check.png'), fullPage: false });
  console.log(JSON.stringify({ zoomInRibbon, zoomInBottom, meterInRibbon, errors }));
  await browser.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
