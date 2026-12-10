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
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push('console.' + m.type() + ': ' + m.text().slice(0, 200)); });
  page.on('requestfailed', r => errors.push('requestfailed: ' + r.url().slice(0, 150)));
  await page.goto(url, { waitUntil: 'load', timeout: 20000 });
  await page.click('#welcomeEnter');
  await page.waitForTimeout(800);
  const probe = async (label, id, tab) => {
    if (tab) { await page.click(`[data-tab="${tab}"]`); await page.waitForTimeout(600); }
    return page.evaluate(id => {
      const el = document.getElementById(id);
      if (!el) return { id, found: false };
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const top = document.elementFromPoint(cx, cy);
      return {
        id, found: true, w: Math.round(r.width), h: Math.round(r.height),
        display: getComputedStyle(el).display, pe: getComputedStyle(el).pointerEvents,
        hitIsRail: !!top && (top === el || el.contains(top)),
        hitTag: top ? (top.tagName + '#' + (top.id || '') + '.' + String(top.className).slice(0, 40)) : null
      };
    }, id);
  };
  const out = [];
  out.push(await probe('sim-h', 'cameraPanHorizontal', 'simulator'));
  out.push(await probe('sim-v', 'cameraPanVertical', null));
  out.push(await probe('dc-h', 'dcCameraPanHorizontal', 'dc'));
  out.push(await probe('dc-v', 'dcCameraPanVertical', null));
  out.push(await page.evaluate(() => {
    const p = document.getElementById('tab-dc');
    return { hidden: p.hidden, cls: p.className, activeBtn: document.querySelector('.tab-btn.active')?.dataset.tab, hash: location.hash, dcBtnCount: document.querySelectorAll('[data-tab="dc"]').length };
  }));
  out.push(await page.evaluate(() => {
    const q = s => { const e = document.querySelector(s); if (!e) return s + ' missing'; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return { s, w: Math.round(r.width), h: Math.round(r.height), display: cs.display, position: cs.position, visibility: cs.visibility }; };
    return [q('#tab-dc'), q('#dcLab'), q('.dc-layout'), q('#dcStageWrap'), q('#dcStageWrap .dc-camera-rails'), q('#dcCameraPanHorizontal')];
  }));
  console.log(JSON.stringify({ out, errors }, null, 1));
  await browser.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
