const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(process.env.BASE_URL || 'http://127.0.0.1:3456/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#welcomeEnter');
  await page.click('#welcomeEnter');
  await page.locator('[data-tab="simulator"]').click();
  await page.waitForTimeout(350);

  const state = await page.evaluate(() => {
    const stage = document.querySelector('#boardStage');
    const alert = document.querySelector('#alertBanner');
    const top = document.querySelector('#tab-simulator .ribbon-bar');
    const names = ['#presetSelect', '#clearBoardBtn', '#instantGuideBtn'];
    return {
      statusStrip: !!document.querySelector('#tab-simulator .logic-status-inline'),
      legend: !!document.querySelector('#tab-simulator .legend'),
      boardStats: !!document.querySelector('#tab-simulator #boardStats'),
      workspaceToolbar: !!document.querySelector('#tab-simulator .workspace-toolbar'),
      bottomBar: !!document.querySelector('#tab-simulator .bottom-bar'),
      alertMovedToStage: !!alert && alert.parentElement === stage && alert.classList.contains('board-alert-overlay'),
      topControls: Object.fromEntries(names.map(sel => [sel, !!top?.querySelector(sel)])),
      drawerControls: ['#logicBreadboardBtn', '#logicPowerBtn'].every(sel => !!document.querySelector('#toolPalette '+sel)),
      ribbonGroups: top?.querySelectorAll('.ribbon-group').length || 0
    };
  });
  if (state.statusStrip || state.legend || state.boardStats || state.workspaceToolbar || state.bottomBar) {
    throw new Error('Lower logic status strip still exists: ' + JSON.stringify(state));
  }
  if (!state.alertMovedToStage) throw new Error('Safety alert was not preserved on the 3D work surface.');
  for (const [selector, present] of Object.entries(state.topControls)) {
    if (!present) throw new Error('Upper toolbar control disappeared: ' + selector);
  }
  if (state.ribbonGroups < 2) throw new Error('Upper ribbon groups were unexpectedly changed.');
  if (!state.drawerControls) throw new Error('Breadboard or power controls disappeared from the tool drawer.');

  const alertBox = await page.evaluate(() => {
    const alert = document.querySelector('#alertBanner');
    alert.textContent = 'TEST: safety alert';
    alert.classList.remove('hidden');
    const box = alert.getBoundingClientRect();
    const style = getComputedStyle(alert);
    const result = { visible: box.width > 0 && box.height > 0, position: style.position, bottom: style.bottom };
    alert.classList.add('hidden');
    alert.textContent = '';
    return result;
  });
  if (!alertBox.visible || alertBox.position !== 'absolute') throw new Error('Preserved safety alert does not display as an overlay: ' + JSON.stringify(alertBox));

  await page.locator('#clearBoardBtn').click();
  await page.waitForTimeout(150);
  if (errors.length) throw new Error('Browser errors after clear-board action: ' + errors.join(' | '));
  console.log(JSON.stringify({ status: 'PASS', removed: ['logic legend', 'hole/component/wire counts', 'lower help button', 'lower status strip'], preserved: ['preset selector', 'clear board', 'instant guide', 'breadboard and power controls', 'safety alert overlay'], browserErrors: errors.length }, null, 2));
  await browser.close();
})().catch(error => { console.error(error.stack || error); process.exit(1); });
