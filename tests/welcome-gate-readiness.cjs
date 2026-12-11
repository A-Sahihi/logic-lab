const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
const root = path.resolve(__dirname, '..');
const port = Number(process.env.PORT) || 3459;
const baseUrl = process.env.BASE_URL || `http://127.0.0.1:${port}`;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
(async () => {
  let server;
  let browser;
  let delayedModule = false;
  try {
    if (!process.env.BASE_URL) {
      server = spawn(process.execPath, ['server.js'], { cwd: root, env: { ...process.env, PORT: String(port) }, stdio: 'ignore', windowsHide: true });
      for (let i = 0; i < 40; i++) {
        try { if ((await fetch(baseUrl)).ok) break; } catch (_) {}
        if (server.exitCode !== null) throw new Error('Local server exited early');
        await sleep(250);
      }
    }
    browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined });
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/simulator3d.js*', async route => {
      delayedModule = true;
      const response = await route.fetch();
      await sleep(5000);
      await route.fulfill({ response });
    });
    await page.goto(baseUrl, { waitUntil: 'commit' });
    const enter = page.locator('#welcomeEnter');
    await enter.waitFor({ state: 'visible' });
    const duringDelay = await page.evaluate(() => ({
      disabled: document.getElementById('welcomeEnter').disabled,
      gateVisible: getComputedStyle(document.getElementById('welcomeGate')).display !== 'none',
      readyState: document.readyState
    }));
    await page.evaluate(() => document.getElementById('welcomeEnter').click());
    const gateStayedOpen = await page.locator('#welcomeGate').isVisible();
    await page.waitForFunction(() => !document.getElementById('welcomeEnter').disabled, { timeout: 20000 });
    await enter.evaluate(button => button.click());
    await page.waitForFunction(() => document.getElementById('welcomeGate').classList.contains('is-closed'));
    const initialized = await page.evaluate(() => ({
      guideButton: !!document.getElementById('instantGuideBtn'),
      toolbarCollapse: !!document.querySelector('#tab-simulator .ribbon-collapse-toggle'),
      standaloneWireColorButton: !!document.getElementById('logicWireColorBtn'),
      gateClosed: document.getElementById('welcomeGate').classList.contains('is-closed')
    }));
    const result = { delayedModule, duringDelay, gateStayedOpen, initialized, errors };
    console.log(JSON.stringify(result, null, 2));
    if (!delayedModule || !duringDelay.disabled || !duringDelay.gateVisible || !gateStayedOpen || !initialized.guideButton || !initialized.toolbarCollapse || !initialized.gateClosed || errors.length) process.exitCode = 1;
    await page.close();
  } finally {
    if (browser) await browser.close();
    if (server && !process.env.BASE_URL) server.kill();
  }
})();

