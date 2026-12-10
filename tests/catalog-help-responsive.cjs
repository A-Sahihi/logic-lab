const { chromium } = require('playwright');
(async () => {
  let browser;
  try { browser = await chromium.launch(); }
  catch (e) {
    try { browser = await chromium.launch({ channel: 'msedge' }); }
    catch (e2) { browser = await chromium.launch({ channel: 'chrome' }); }
  }
  const out = {};
  for (const theme of ['light', 'dark']) {
    for (const width of [390, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 844 } });
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.addInitScript(t => localStorage.setItem('logicLabTheme', t), theme);
      await page.goto('http://127.0.0.1:3456/', { waitUntil: 'load' });
      await page.click('#welcomeEnter');
      await page.click('[data-tab="catalog"]');
      await page.waitForTimeout(300);
      const catalog = await page.evaluate(() => {
        const card = document.querySelector('.catalog-card');
        const badge = document.querySelector('.cat-badge');
        return { viewport: innerWidth, documentWidth: document.documentElement.scrollWidth,
          gridWidth: document.querySelector('#catalogGrid')?.getBoundingClientRect().width,
          cardWidth: card?.getBoundingClientRect().width,
          badgeColor: badge ? getComputedStyle(badge).color : null,
          badgeBackground: badge ? getComputedStyle(badge).backgroundColor : null };
      });
      await page.click('[data-tab="simulator"]');
      await page.click('.header-help-btn');
      await page.waitForTimeout(300);
      const help = await page.evaluate(() => {
        const d = document.querySelector('.help-dialog'); const h = d?.querySelector('h3');
        return { dialogWidth: d?.getBoundingClientRect().width,
          documentWidth: document.documentElement.scrollWidth,
          headingColor: h ? getComputedStyle(h).color : null,
          dialogBackground: d ? getComputedStyle(d).backgroundColor : null };
      });
      out[theme + '-' + width] = { catalog, help, errors };
      await page.close();
    }
  }
  await browser.close(); console.log(JSON.stringify(out, null, 2));
})().catch(e => { console.error(e); process.exit(1); });
