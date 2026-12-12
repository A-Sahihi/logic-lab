const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const root = path.resolve(__dirname, '..');
const port = Number(process.env.PORT) || 3458;
const baseUrl = process.env.BASE_URL || 'http://127.0.0.1:' + port;

async function waitForServer(url, child) {
  for (let i = 0; i < 40; i++) {
    if (child && child.exitCode !== null) throw new Error('Local server exited before becoming ready.');
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch (_) {}
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  throw new Error('Local server did not become ready at ' + url);
}

(async () => {
  let serverProcess = null;
  let browser = null;
  try {
    if (!process.env.BASE_URL) {
      serverProcess = spawn(process.execPath, ['server.js'], {
        cwd: root,
        env: { ...process.env, PORT: String(port) },
        stdio: 'ignore',
        windowsHide: true
      });
      await waitForServer(baseUrl + '/', serverProcess);
    }

    browser = await chromium.launch({
      headless: true,
      executablePath: process.env.CHROME_PATH || undefined
    });
    const results = [];
    const modes = [
      { name: 'desktop', viewport: { width: 1440, height: 900 }, expected: 'welcome-forest-fog.mp4', initialTheme: 'dark', targetTheme: 'light' },
      { name: 'mobile', viewport: { width: 390, height: 844 }, expected: 'short.mp4', initialTheme: 'light', targetTheme: 'dark' }
    ];

    for (const mode of modes) {
      const page = await browser.newPage({ viewport: mode.viewport, deviceScaleFactor: 1 });
      const pageErrors = [];
      page.on('pageerror', error => pageErrors.push(error.message));
      await page.addInitScript(theme => {
        try { localStorage.setItem('logicLabTheme', theme); } catch (_) {}
      }, mode.initialTheme);
      await page.goto(baseUrl + '/', { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => {
        const video = document.getElementById('welcomeBackgroundVideo');
        return video && video.currentSrc && video.readyState >= 2 && !video.paused && video.currentTime > 0;
      }, { timeout: 15000 });
      await page.waitForTimeout(600);

      const initial = await page.evaluate(() => {
        const video = document.getElementById('welcomeBackgroundVideo');
        const card = document.querySelector('.welcome-card');
        const logo = document.querySelector('.welcome-logo');
        const theme = document.getElementById('themePicker');
        return {
          videoSrc: new URL(video.currentSrc).pathname,
          videoReadyState: video.readyState,
          videoWidth: video.videoWidth,
          videoHeight: video.videoHeight,
          videoDuration: Number.isFinite(video.duration) ? video.duration : null,
          videoPaused: video.paused,
          videoCurrentTime: Number(video.currentTime.toFixed(2)),
          themeRoot: document.documentElement.dataset.siteTheme,
          themeBody: document.body.dataset.siteTheme,
          themePickerInGate: !!theme && !!theme.closest('#welcomeGate'),
          themePickerInHeader: !!theme && !!theme.closest('.topbar'),
          headerPresent: !!document.querySelector('.topbar'),
          cardBackdrop: getComputedStyle(card).backdropFilter,
          logoFilter: getComputedStyle(logo).filter,
          logoTransform: getComputedStyle(logo).transform,
          logoSrc: new URL(logo.src).pathname,
          logoBackground: getComputedStyle(logo).backgroundColor,
          cardRect: {
            width: Math.round(card.getBoundingClientRect().width),
            height: Math.round(card.getBoundingClientRect().height)
          }
        };
      });

      const mediaResponse = await page.request.get(baseUrl + (mode.name === 'desktop' ? '/assets/welcome-forest-fog.mp4' : '/assets/splash/short.mp4'), {
        headers: { Range: 'bytes=0-1' }
      });
      const mediaHeaders = {
        status: mediaResponse.status(),
        contentType: mediaResponse.headers()['content-type'],
        acceptRanges: mediaResponse.headers()['accept-ranges'],
        contentRange: mediaResponse.headers()['content-range']
      };

      const alternateViewport = mode.name === 'desktop'
        ? { width: 390, height: 844 }
        : { width: 1440, height: 900 };
      const alternateSource = mode.name === 'desktop' ? 'short.mp4' : 'welcome-forest-fog.mp4';
      await page.setViewportSize(alternateViewport);
      await page.waitForFunction(expected =>
        document.getElementById('welcomeBackgroundVideo').currentSrc.endsWith('/' + expected),
        alternateSource
      );
      const switchedSource = await page.evaluate(() =>
        new URL(document.getElementById('welcomeBackgroundVideo').currentSrc).pathname
      );
      await page.setViewportSize(mode.viewport);
      await page.waitForFunction(expected =>
        document.getElementById('welcomeBackgroundVideo').currentSrc.endsWith('/' + expected),
        mode.expected
      );
      const restoredSource = await page.evaluate(() =>
        new URL(document.getElementById('welcomeBackgroundVideo').currentSrc).pathname
      );
      const responsiveSwitch = { switchedSource, restoredSource };

      let screenshotPath = null;
      if (process.env.SAVE_SCREENSHOTS === '1') {
        screenshotPath = path.join(__dirname, 'screenshots', 'splash-' + mode.name + '.png');
        fs.mkdirSync(path.dirname(screenshotPath), { recursive: true });
        await page.screenshot({ path: screenshotPath, fullPage: false });
      }

      await page.locator('#welcomeEnter').click();
      await page.waitForTimeout(600);
      const afterEnter = await page.evaluate(() => ({
        gateClosed: document.getElementById('welcomeGate').classList.contains('is-closed'),
        bodyTheme: document.body.dataset.siteTheme,
        themeControlHiddenWithGate: getComputedStyle(document.getElementById('welcomeGate')).display === 'none'
      }));

      await page.locator('#themePickerTrigger').click();
      await page.locator('[data-theme-choice=\"' + mode.targetTheme + '\"]').click();
      const afterThemeChange = await page.evaluate(() => ({ root: document.documentElement.dataset.siteTheme, body: document.body.dataset.siteTheme, stored: localStorage.getItem('logicLabTheme') }));

      results.push({
        mode: mode.name,
        expectedSource: mode.expected,
        targetTheme: mode.targetTheme,
        sourceMatches: initial.videoSrc.endsWith('/' + mode.expected),
        initial,
        mediaHeaders,
        afterThemeChange,
        responsiveSwitch,
        afterEnter,
        pageErrors,
        screenshotPath
      });
      await page.close();
    }

    console.log(JSON.stringify(results, null, 2));
    const failed = results.some(result => {
      const expectedAlternate = result.mode === 'desktop' ? '/short.mp4' : '/welcome-forest-fog.mp4';
      return !result.sourceMatches ||
        result.initial.videoReadyState < 2 ||
        result.initial.videoPaused ||
        result.initial.videoCurrentTime <= 0 ||
        result.initial.themeRoot !== (result.mode === 'desktop' ? 'dark' : 'light') ||
        result.initial.themeBody !== (result.mode === 'desktop' ? 'dark' : 'light') ||
        result.initial.themePickerInGate ||
        !result.initial.themePickerInHeader ||
        !result.initial.headerPresent ||
        !result.initial.cardBackdrop.includes('blur(7px)') ||
        result.initial.logoTransform !== 'none' ||
        result.initial.logoFilter.includes('255, 247, 224') ||
        !result.initial.logoSrc.endsWith('/assets/welcome-logo-new.png') ||
        result.initial.logoBackground !== 'rgba(0, 0, 0, 0)' ||
        result.mediaHeaders.status !== 206 ||
        result.mediaHeaders.contentType !== 'video/mp4' ||
        result.mediaHeaders.acceptRanges !== 'bytes' ||
        result.afterThemeChange.root !== result.targetTheme ||
        result.afterThemeChange.body !== result.targetTheme ||
        result.afterThemeChange.stored !== result.targetTheme ||
        !result.responsiveSwitch.switchedSource.endsWith(expectedAlternate) ||
        !result.responsiveSwitch.restoredSource.endsWith('/' + result.expectedSource) ||
        !result.afterEnter.gateClosed ||
        result.afterEnter.bodyTheme !== (result.mode === 'desktop' ? 'dark' : 'light') ||
        !result.afterEnter.themeControlHiddenWithGate ||
        result.pageErrors.length > 0;
    });
    if (failed) process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
    if (serverProcess && !process.env.BASE_URL) {
      serverProcess.kill();
    }
  }
})();
