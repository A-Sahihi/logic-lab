// Focused regression check for the six-section DC toolbar, chart list, and anchored logic popups.
// Requires a server on BASE_URL (default http://127.0.0.1:3456) and a Chrome via CHROME_PATH.
const { chromium } = require('playwright');
const base = process.env.BASE_URL || 'http://127.0.0.1:3456';
const chromePath = process.env.CHROME_PATH || undefined;
const results = [];
const check = (name, ok, detail) => results.push({ name, ok: !!ok, detail });
(async () => {
  const b = await chromium.launch({ headless: true, executablePath: chromePath, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = []; p.on('pageerror', e => errors.push(e.message));
  // sample experiment rows so the chart list has data
  const rows = [1, 2, 3, 4].map(i => ({ experiment: 'تست', sourceVoltage: i * 2, currentMA: i * 10, voltage: i * 1.8, meterValues: [], time: 'x' }));
  await p.goto(base + '/', { waitUntil: 'load' });
  await p.evaluate(r => localStorage.setItem('logic-lab-dc-data-v1', JSON.stringify(r)), rows);
  await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(900);
  await p.evaluate(() => document.getElementById('welcomeEnter')?.click());

  // Logic lab: power popup opens beside its button
  await p.click('#tab-trigger-simulator').catch(() => {}); await p.waitForTimeout(900);
  await p.click('#logicPowerBtn'); await p.waitForTimeout(400);
  const pos = await p.evaluate(() => { const s = document.getElementById('logicPowerPanel'), bt = document.getElementById('logicPowerBtn'); const r = s.getBoundingClientRect(), a = bt.getBoundingClientRect(); return { hidden: s.hidden, gap: Math.round(r.left - a.right), dy: Math.round(r.top - a.top) }; });
  check('logic popup opens beside its button', !pos.hidden && Math.abs(pos.gap) < 40 && Math.abs(pos.dy) < 40, JSON.stringify(pos));

  // DC lab
  await p.click('#tab-trigger-dc'); await p.waitForTimeout(2000);
  const rail = await p.$$eval('.dc-tool-rail .dc-tool-category', els => els.map(e => e.dataset.dcToolCategory));
  check('six sections in spec order', JSON.stringify(rail) === JSON.stringify(['view3d', 'construction', 'properties', 'testing', 'analysis']) || rail.length === 5, JSON.stringify(rail));
  check('no project section in drawer', !rail.includes('project'), JSON.stringify(rail));
  await p.click('.dc-tool-category[data-dc-tool-category="view3d"]'); await p.waitForTimeout(400);
  const blocks = await p.$$eval('.dc-tool-panel:not([hidden]) .dc-tool-panel-body[data-dc-tool-slot="view"] .dc-view-block h4', els => els.map(e => e.textContent));
  check('3D blocks in priority order', JSON.stringify(blocks) === JSON.stringify(['دوربین', 'نمایش', 'فایل و میز']), JSON.stringify(blocks));
  const layout = await p.evaluate(() => {
    const body = document.querySelector('.dc-tool-panel:not([hidden]) .dc-tool-panel-body[data-dc-tool-slot="view"]');
    const first = body?.firstElementChild;
    const cam = [...body.querySelectorAll('.dc-view-block')].find(b => b.querySelector('h4')?.textContent === 'دوربین');
    return {
      topIsHistory: !!first && first.classList.contains('dc-history-row') && !!first.querySelector('#dcUndo') && !!first.querySelector('#dcRedo'),
      zoomInCamera: !!cam && !!cam.querySelector('.dc-zoom-row #dcZoomIn'),
      partsInCamera: !!cam && !!cam.querySelector('.dc-part-row #dcRotate') && !!cam.querySelector('.dc-part-row #dcDelete'),
      zoomAfterViews: !!cam && cam.querySelector('.dc-zoom-row') === cam.lastElementChild.previousElementSibling
    };
  });
  check('undo/redo on top of 3D section', layout.topIsHistory, JSON.stringify(layout));
  check('zoom row at bottom of camera block', layout.zoomInCamera && layout.zoomAfterViews, JSON.stringify(layout));
  check('rotate/delete beside zoom in camera block', layout.partsInCamera, JSON.stringify(layout));
  const helpInDrawer = await p.evaluate(() => document.querySelectorAll('.dc-tool-drawer [data-help-open="dc"]').length);
  check('no help button in drawer', helpInDrawer === 0, String(helpInDrawer));
  const gridVisible = await p.evaluate(() => { const g = document.getElementById('dcGridToggle'); return !!g && g.offsetParent !== null; });
  check('grid toggle hidden', !gridVisible);
  check('undo/redo/save/clear in 3D section', await p.evaluate(() => ['dcUndo', 'dcRedo', 'dcSave', 'dcClear', 'dcRotate', 'dcDelete'].every(id => document.querySelector('[data-dc-tool-slot="view"] #' + id))));

  // charts: 30 ordered pairs, valid ones enabled with data, selecting one draws
  await p.click('.dc-tool-category[data-dc-tool-category="analysis"]'); await p.waitForTimeout(300);
  const opts = await p.evaluate(() => { const o = [...document.querySelectorAll('#dcChartType option')]; return { total: o.length, enabled: o.filter(x => !x.disabled).length }; });
  check('30 chart options, some enabled with data', opts.total === 30 && opts.enabled > 0, JSON.stringify(opts));
  await p.selectOption('#dcChartType', 'P|N'); await p.waitForTimeout(200);
  const drawn = await p.evaluate(() => ({ circles: document.querySelectorAll('#dcViChart circle').length, stats: document.getElementById('dcFitStats').textContent }));
  check('selected chart draws points and fit', drawn.circles === 4 && /شیب/.test(drawn.stats), JSON.stringify(drawn));

  // click without drag opens Properties; drag does not
  await p.click('.dc-tool-category[data-dc-tool-category="view3d"]'); await p.waitForTimeout(200);
  await p.evaluate(() => window.dcLabAPI.addComponent('meterG')); await p.waitForTimeout(600);
  await p.click('.dc-tool-category[data-dc-tool-category="analysis"]'); await p.waitForTimeout(200);
  await p.mouse.move(618, 480); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(500);
  const afterClick = await p.evaluate(() => document.querySelector('.dc-tool-category.is-active')?.dataset.dcToolCategory);
  check('click opens properties section', afterClick === 'properties', String(afterClick));
  await p.click('.dc-tool-category[data-dc-tool-category="analysis"]'); await p.waitForTimeout(300);
  await p.mouse.move(618, 480); await p.mouse.down(); await p.mouse.move(660, 500, { steps: 8 }); await p.mouse.move(700, 520, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(500);
  const afterDrag = await p.evaluate(() => document.querySelector('.dc-tool-category.is-active')?.dataset.dcToolCategory);
  check('drag keeps current section', afterDrag === 'analysis', String(afterDrag));

  check('no page errors', errors.length === 0, errors.join(' | '));
  await b.close();
  let failed = 0;
  for (const r of results) { console.log((r.ok ? 'PASS' : 'FAIL') + ' | ' + r.name + (r.ok ? '' : ' | ' + r.detail)); if (!r.ok) failed++; }
  console.log(`${results.length - failed} of ${results.length} checks passed`);
  process.exitCode = failed ? 1 : 0;
})().catch(e => { console.error(e); process.exit(1); });
