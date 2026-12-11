const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ channel: 'msedge' }).catch(() => chromium.launch());
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:3456/', { waitUntil: 'domcontentloaded' });
  const results = [];
  for (let i = 1; i <= 4; i++) {
    results.push(await page.evaluate(async index => {
      const video = document.createElement('video'); video.muted = true;
      video.src = `http://127.0.0.1:3456/assets/splash/splash-${index}.mp4`;
      await new Promise((resolve, reject) => { video.onloadedmetadata = resolve; video.onerror = () => reject(new Error('metadata load failed')); setTimeout(() => reject(new Error('metadata timeout')), 15000); });
      return { index, width: video.videoWidth, height: video.videoHeight, duration: Number(video.duration.toFixed(2)), mp4: video.canPlayType('video/mp4') };
    }, i));
  }
  console.log(JSON.stringify(results, null, 2)); await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
