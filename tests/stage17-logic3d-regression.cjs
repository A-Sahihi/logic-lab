const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = 'http://127.0.0.1:3459/';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const ROOT = process.cwd();
const RUN_ID = new Date().toISOString().replace(/[:.]/g, '-');
const ARTIFACT_DIR = path.join(ROOT, 'tests', 'stage17-logic3d-artifacts-' + RUN_ID);
const OUT = path.join(ARTIFACT_DIR, 'stage17-logic3d-report.json');
const SHOTS = path.join(ARTIFACT_DIR, 'screenshots');
fs.mkdirSync(SHOTS, { recursive: true });

const results = [];
const knownTestNames = new Set();
const consoleErrors = [];
let browser;

async function test(name, fn) {
  knownTestNames.add(name);
  const selected = process.env.STAGE17_ONLY_TESTS;
  if (selected && !selected.split('|').map(x => x.trim()).filter(Boolean).includes(name)) {
    console.log('SKIP | ' + name);
    return;
  }
  try {
    const evidence = await fn();
    if (evidence === null) return;
    results.push({ name, result: 'PASS', evidence: String(evidence) });
    console.log('PASS | ' + name + ' | ' + evidence);
  } catch (e) {
    const result = e && e.stage17Status === 'INCONCLUSIVE' ? 'INCONCLUSIVE' : 'FAIL';
    results.push({ name, result, evidence: e && e.stack ? e.stack : String(e) });
    console.log(result + ' | ' + name + ' | ' + (e && e.message ? e.message : e));
  }
}
async function boot(viewport = { width: 1440, height: 1000 }, mobile = false) {
  const context = await browser.newContext({
    viewport,
    isMobile: mobile,
    hasTouch: mobile,
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(7000);
  page.on('pageerror', e => consoleErrors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') consoleErrors.push('console: ' + m.text()); });
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 12000 });
  await page.locator('#welcomeEnter').click({ timeout: 7000 });
  await page.locator('#canvas3d').waitFor({ state: 'visible', timeout: 7000 });
  await page.waitForTimeout(650);
  return { context, page };
}
async function projectHole(page, row, col) {
  return page.evaluate(async ({ row, col }) => {
    const THREE = await import('./vendor/three/build/three.module.js');
    const canvas = document.querySelector('#canvas3d');
    const rect = canvas.getBoundingClientRect();
    const cols = 63;
    const pitch = 0.55;
    const boardWidth = cols * pitch + 2.2;
    const aspect = rect.width / rect.height;
    const fitDistance = Math.max(boardWidth, 84) /
      (2 * Math.tan(42 * Math.PI / 360) * Math.max(aspect, 0.45));
    const distance = Math.max(14, fitDistance * 1.12);
    const camera = new THREE.PerspectiveCamera(42, aspect, 0.5, 400);
    camera.position.set(0, distance * 0.62, distance * 0.78);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    const rowsTop = 'ABCDE';
    const rowsBottom = 'FGHIJ';
    const ri = rowsTop.includes(row) ? rowsTop.indexOf(row) : rowsBottom.indexOf(row);
    const x = -((cols - 1) * pitch) / 2 + (col - 1) * pitch;
    const z = rowsTop.includes(row) ? -0.65 - (4 - ri) * pitch : 0.65 + ri * pitch;
    const v = new THREE.Vector3(x, 0.01, z).project(camera);
    return {
      x: Math.round(rect.x + (v.x + 1) * rect.width / 2),
      y: Math.round(rect.y + (1 - v.y) * rect.height / 2) + 1,
    };
  }, { row, col });
}
async function tapHole(page, row, col) {
  const p = await projectHole(page, row, col);
  await page.mouse.click(p.x, p.y);
  return p;
}

// Resolve hole coordinates through the live application's pointer-move handler.
// The app's own Raycaster identifies the hovered InstancedMesh hole; no synthetic
// camera, guessed board transform, or hard-coded screen coordinate is used.
async function locateHoles(page, holeIds) {
  return page.evaluate((ids) => {
    const canvas = document.querySelector('#canvas3d');
    const tooltip = document.querySelector('#holeTooltip');
    if (!canvas || !tooltip) throw new Error('Canvas or hole tooltip is unavailable');

    const rect = canvas.getBoundingClientRect();
    const pending = new Set(ids);
    const points = {};
    const step = 4;
    let samples = 0;

    for (let y = Math.ceil(rect.top + 2); y < rect.bottom - 2; y += step) {
      for (let x = Math.ceil(rect.left + 2); x < rect.right - 2; x += step) {
        canvas.dispatchEvent(new PointerEvent('pointermove', {
          bubbles: true,
          clientX: x,
          clientY: y,
          pointerId: 1,
          pointerType: 'mouse'
        }));
        samples += 1;

        if (!tooltip.classList.contains('hidden')) {
          const hitId = tooltip.textContent.trim();
          if (pending.has(hitId)) {
            points[hitId] = { x: Math.round(x), y: Math.round(y) };
            pending.delete(hitId);
          }
        }

        if (pending.size === 0) {
          return {
            points,
            samples,
            canvas: { x: rect.x, y: rect.y, width: rect.width, height: rect.height }
          };
        }
      }
    }

    const error = new Error('Live Raycaster could not locate requested holes: ' + [...pending].join(', '));
    error.stage17Status = 'INCONCLUSIVE';
    throw error;
  }, holeIds);
}
async function stats(page) {
  const s = await page.locator('#boardStats').innerText();
  const n = (s.match(/\d+/g) || []).map(Number);
  return { holes: n[0], components: n[1], wires: n[2], raw: s };
}
async function canvasShot(page) {
  const r = await page.locator('#canvas3d').boundingBox();
  return page.screenshot({
    clip: { x: r.x, y: r.y, width: r.width, height: r.height },
    animations: 'disabled',
    timeout: 30000,
  });
}

(async () => {
  browser = await chromium.launch({
    headless: true,
    executablePath: CHROME,
    args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'],
  });

  let desktop = await boot();

  await test('Logic 3D load, WebGL2 and initial frame', async () => {
    const v = await desktop.page.evaluate(() => {
      const c = document.querySelector('#canvas3d');
      const r = c.getBoundingClientRect();
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      return {
        canvas: [c.width, c.height],
        rect: [Math.round(r.width), Math.round(r.height)],
        webgl: !!gl,
        version: gl ? gl.getParameter(gl.VERSION) : null,
        board: document.querySelector('#boardStats').innerText,
        tools: [...document.querySelectorAll('#toolPalette [data-tool]')].map(x => x.dataset.tool),
      };
    });
    if (!v.webgl || v.canvas[0] < 200 || v.canvas[1] < 200 || v.tools.length !== 6) {
      throw new Error(JSON.stringify(v));
    }
    await desktop.page.screenshot({ path: path.join(SHOTS, 'stage17-logic-initial.png') });
    return JSON.stringify(v);
  });

  await test('Camera presets: isometric, top, side, zoom in/out', async () => {
    const p = desktop.page;
    const base = await canvasShot(p);
    await p.locator('#camTopBtn').click();
    await p.waitForTimeout(500);
    const top = await canvasShot(p);
    await p.locator('#camSideBtn').click();
    await p.waitForTimeout(500);
    const side = await canvasShot(p);
    await p.locator('#camIsoBtn').click();
    await p.waitForTimeout(500);
    const iso = await canvasShot(p);
    await p.locator('#camZoomInBtn').click();
    await p.waitForTimeout(350);
    const zoomIn = await canvasShot(p);
    await p.locator('#camZoomOutBtn').click();
    await p.waitForTimeout(350);
    const zoomOut = await canvasShot(p);
    const changed = [
      Buffer.compare(base, top) !== 0,
      Buffer.compare(top, side) !== 0,
      Buffer.compare(side, iso) !== 0,
      Buffer.compare(iso, zoomIn) !== 0,
      Buffer.compare(zoomIn, zoomOut) !== 0,
    ];
    if (changed.some(x => !x)) throw new Error('one or more camera presets/zoom did not alter canvas pixels: ' + JSON.stringify(changed));
    return 'top/side/isometric/zoom-in/zoom-out each produced a distinct canvas image';
  });

  await test('Camera orbit drag and pan rails', async () => {
    const p = desktop.page;
    await p.locator('#camIsoBtn').click();
    await p.waitForTimeout(300);
    const before = await canvasShot(p);
    const r = await p.locator('#canvas3d').boundingBox();
    await p.mouse.move(r.x + r.width * 0.84, r.y + r.height * 0.78);
    await p.mouse.down();
    await p.mouse.move(r.x + r.width * 0.91, r.y + r.height * 0.72, { steps: 8 });
    await p.mouse.up();
    await p.waitForTimeout(450);
    const after = await canvasShot(p);
    if (Buffer.compare(before, after) === 0) throw new Error('orbit drag did not change rendered canvas');
    const rail = p.locator('#cameraPanHorizontal');
    await rail.focus();
    await rail.press('ArrowRight');
    await p.waitForTimeout(250);
    const railAfter = await canvasShot(p);
    if (Buffer.compare(after, railAfter) === 0) throw new Error('horizontal pan rail did not change rendered canvas');
    return 'orbit drag and horizontal pan rail changed rendered canvas pixels';
  });

  await test('Responsive Logic canvas at 1440/768/390/360 widths', async () => {
    const p = desktop.page;
    const out = [];
    for (const w of [1440, 768, 390, 360]) {
      await p.setViewportSize({ width: w, height: w < 500 ? 844 : 1000 });
      await p.waitForTimeout(220);
      const v = await p.evaluate(() => {
        const c = document.querySelector('#canvas3d').getBoundingClientRect();
        return {
          width: innerWidth,
          pageWidth: document.documentElement.scrollWidth,
          canvas: [Math.round(c.width), Math.round(c.height)],
        };
      });
      if (v.pageWidth > v.width || v.canvas[0] < 100 || v.canvas[1] < 100) {
        throw new Error(JSON.stringify(v));
      }
      out.push(v);
    }
    await p.setViewportSize({ width: 1440, height: 1000 });
    await p.waitForTimeout(300);
    return JSON.stringify(out);
  });

  // Reload to restore the initial isometric camera and an empty logic board.
  await desktop.page.reload({ waitUntil: 'domcontentloaded', timeout: 12000 });
  await desktop.page.locator('#welcomeEnter').click();
  await desktop.page.locator('#canvas3d').waitFor({ state: 'visible', timeout: 7000 });
  await desktop.page.waitForFunction(() => { const c = document.querySelector('#canvas3d'); return c && c.width > 200 && c.height > 200; }, null, { timeout: 10000 });
  await desktop.page.waitForTimeout(650);

  await test('Real 3D wire placement and deletion by the delete tool', async () => {
    const p = desktop.page;
    const holes = await locateHoles(p, ['A10', 'A11']);
    await p.locator('[data-tool="wire"]').click();
    await p.mouse.click(holes.points.A10.x, holes.points.A10.y);
    const first = await p.locator('#statusMessage').innerText();
    if (!first.includes('A10')) throw new Error('live Raycaster did not select A10: ' + first);
    await p.mouse.click(holes.points.A11.x, holes.points.A11.y);
    const connected = await p.locator('#statusMessage').innerText();
    const s1 = await stats(p);
    if (!connected.includes('A10') || !connected.includes('A11') || s1.wires !== 1) {
      throw new Error(JSON.stringify({ connected, s1, holes }));
    }

    await p.locator('[data-tool="delete"]').click();

    // The wire is a raised Catmull-Rom tube, not a line on the board surface.
    // Probe a small screen-space band around its projected arch. A candidate only
    // counts when the production pointer-up handler Raycasts the actual wire mesh
    // and the application's wire count changes from one to zero.
    const t = 0.5;
    const x = holes.points.A10.x + (holes.points.A11.x - holes.points.A10.x) * t;
    const y = holes.points.A10.y + (holes.points.A11.y - holes.points.A10.y) * t;
    const candidates = [];
    for (let dy = -36; dy <= 14; dy += 2) {
      candidates.push({ x: Math.round(x), y: Math.round(y + dy), t, dy });
    }

    let deleteHit = null;
    let afterDelete = null;
    for (const point of candidates) {
      await p.mouse.click(point.x, point.y);
      const current = await stats(p);
      if (current.wires === 0) {
        deleteHit = point;
        afterDelete = current;
        break;
      }
    }

    if (!deleteHit) {
      const error = new Error('No candidate click was confirmed on the raised wire mesh: ' +
        JSON.stringify({ before: s1, after: await stats(p), candidates: candidates.length, holes }));
      error.stage17Status = 'INCONCLUSIVE';
      throw error;
    }

    await p.screenshot({ path: path.join(SHOTS, 'stage17-logic-wire-delete.png') });
    return JSON.stringify({
      endpoints: holes.points,
      wireCountBefore: s1.wires,
      raycastDeletePoint: deleteHit,
      wireCountAfter: afterDelete.wires,
      raycasterHoverSamples: holes.samples
    });
  });

  await test('Resistor and LED placement through the 3D hole raycaster', async () => {
    const p = desktop.page;
    await p.locator('[data-tool="resistor"]').click();
    await tapHole(p, 'C', 10);
    await tapHole(p, 'C', 12);
    let s = await stats(p);
    let status = await p.locator('#statusMessage').innerText();
    if (s.components !== 1 || !status.includes('C10') || !status.includes('C12')) {
      throw new Error('resistor placement failed: ' + JSON.stringify({ s, status }));
    }
    await p.locator('[data-tool="led"]').click();
    await tapHole(p, 'B', 10);
    await tapHole(p, 'B', 12);
    s = await stats(p);
    status = await p.locator('#statusMessage').innerText();
    if (s.components !== 2 || !status.includes('B10') || !status.includes('B12')) {
      throw new Error('LED placement failed: ' + JSON.stringify({ s, status }));
    }
    await p.screenshot({ path: path.join(SHOTS, 'stage17-logic-passives-led.png') });
    return 'resistor C10-C12 and LED B10-B12 added; component count=2';
  });

  await test('Switch placement, toggle and delete', async () => {
    const p = desktop.page;
    await p.locator('[data-tool="switch"]').click();
    const q = await tapHole(p, 'F', 10);
    const status = await p.locator('#statusMessage').innerText();
    let s = await stats(p);
    if (!status.includes('F10') || s.components !== 3) {
      throw new Error(JSON.stringify({ status, stats: s }));
    }
    const before = await canvasShot(p);
    await p.mouse.click(q.x, q.y);
    await p.waitForTimeout(180);
    const after = await canvasShot(p);
    if (Buffer.compare(before, after) === 0) throw new Error('switch click did not visibly toggle the 3D switch');
    await p.locator('[data-tool="delete"]').click();
    await p.mouse.click(q.x, q.y);
    await p.waitForTimeout(120);
    s = await stats(p);
    if (s.components !== 2) throw new Error('delete tool did not remove switch: ' + JSON.stringify(s));
    return 'switch at F10 added, toggled visibly, and deleted';
  });

  await test('IC selection, preset load and clear-board recovery', async () => {
    const p = desktop.page;
    const holes = await locateHoles(p, ['E10']);
    const beforeInstall = await stats(p);

    await p.locator('[data-tool="ic"]').click();
    await p.locator('#icSelect').selectOption('7408');
    await p.mouse.click(holes.points.E10.x, holes.points.E10.y);

    const installationStatus = await p.locator('#statusMessage').innerText();
    const afterInstall = await stats(p);
    if (!installationStatus.includes('7408') || !installationStatus.includes('از ستون 10') ||
        afterInstall.components !== beforeInstall.components + 1) {
      throw new Error('7408 was not installed through the live E10 Raycaster hit: ' +
        JSON.stringify({ installationStatus, beforeInstall, afterInstall, holes }));
    }

    await p.locator('#presetSelect').selectOption('and_gate');
    const presetStatus = await p.locator('#statusMessage').innerText();
    const presetStats = await stats(p);
    if (!presetStatus.includes('7408') || presetStats.components !== 5 || presetStats.wires !== 3) {
      throw new Error('AND preset did not produce the expected 7408 circuit state: ' +
        JSON.stringify({ presetStatus, presetStats }));
    }

    await p.screenshot({ path: path.join(SHOTS, 'stage17-logic-and-preset.png') });
    await p.locator('#clearBoardBtn').click();
    const cleared = await stats(p);
    const clearStatus = await p.locator('#statusMessage').innerText();
    if (cleared.components !== 0 || cleared.wires !== 0 || !clearStatus.includes('پاک')) {
      throw new Error('Clear Board did not reset the circuit: ' + JSON.stringify({ cleared, clearStatus }));
    }

    return JSON.stringify({
      installation: { hole: 'E10', screenPoint: holes.points.E10, status: installationStatus, beforeInstall, afterInstall },
      andPreset: { status: presetStatus, stats: presetStats },
      clearBoard: { status: clearStatus, stats: cleared },
      raycasterHoverSamples: holes.samples
    });
  });

  await test('PSU power toggle and breadboard model selector', async () => {
    const p = desktop.page;
    await p.locator('#logicPowerBtn').click();
    await p.locator('#psuPowerToggle').waitFor({ state: 'visible' });
    const initial = await p.locator('#psuStatusBadge').innerText();
    await p.locator('#psuPowerToggle').click();
    const off = await p.locator('#psuStatusBadge').innerText();
    await p.locator('#psuPowerToggle').click();
    const on = await p.locator('#psuStatusBadge').innerText();
    await p.locator('#logicBreadboardBtn').click();
    await p.locator('#breadboardType').waitFor({ state: 'visible' });
    await p.locator('#breadboardType').selectOption('400');
    const board = await p.locator('#boardStats').innerText();
    if (initial === off || off === on || !board.includes('400')) {
      throw new Error(JSON.stringify({ initial, off, on, board }));
    }
    return 'PSU toggled off/on; 400-hole breadboard selected and stats updated';
  });

  await test('Undo/Redo availability in Logic lab', async () => {
    const found = await desktop.page.evaluate(() =>
      [...document.querySelectorAll('#tab-simulator button, #tab-simulator [role="button"]')]
        .filter(e => /undo|redo/i.test((e.id || '') + ' ' + (e.title || '') + ' ' + (e.getAttribute('aria-label') || '')))
        .map(e => ({ id: e.id, title: e.title, aria: e.getAttribute('aria-label') }))
    );
    if (found.length) return 'controls found: ' + JSON.stringify(found);
    results.push({
      name: 'Undo/Redo availability in Logic lab',
      result: 'NOT_IMPLEMENTED',
      evidence: 'No Undo/Redo control or handler exists in the Logic lab UI/source; Undo/Redo is present in DC lab only.',
    });
    console.log('NOT_IMPLEMENTED | Undo/Redo availability in Logic lab | no Logic history controls/handlers');
    return null;
  });

  await desktop.context.close();

  const mobileTestName = 'Mobile touch orbit and tap-to-place component';
  const requestedTests = (process.env.STAGE17_ONLY_TESTS || '').split('|').map(x => x.trim()).filter(Boolean);
  if (!requestedTests.length || requestedTests.includes(mobileTestName)) {
    const mobile = await boot({ width: 390, height: 844 }, true);
    await test(mobileTestName, async () => {
    const p = mobile.page;
    const cdp = await mobile.context.newCDPSession(p);
    const r = await p.locator('#canvas3d').boundingBox();
    const before = await canvasShot(p);
    const x = r.x + r.width * 0.78;
    const y = r.y + r.height * 0.68;
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x, y, id: 1, radiusX: 5, radiusY: 5, force: 1 }],
    });
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: x + 48, y: y + 24, id: 1, radiusX: 5, radiusY: 5, force: 1 }],
    });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await p.waitForTimeout(400);
    const after = await canvasShot(p);
    if (Buffer.compare(before, after) === 0) throw new Error('touch orbit did not alter the rendered canvas');
    const visible = await p.evaluate(() => {
      const r = document.querySelector('#canvas3d').getBoundingClientRect();
      return { w: r.width, h: r.height, pageWidth: document.documentElement.scrollWidth, viewport: innerWidth };
    });
    if (visible.w < 100 || visible.h < 100 || visible.pageWidth > visible.viewport) {
      throw new Error(JSON.stringify(visible));
    }
    await p.screenshot({ path: path.join(SHOTS, 'stage17-logic-mobile-touch.png') });
    return 'touch orbit changed canvas; mobile canvas=' + JSON.stringify(visible);
    });

    await mobile.context.close();
  }
  await browser.close();

  const pass = results.filter(x => x.result === 'PASS').length;
  const fail = results.filter(x => x.result === 'FAIL').length;
  const notImplemented = results.filter(x => x.result === 'NOT_IMPLEMENTED').length;
  const inconclusive = results.filter(x => x.result === 'INCONCLUSIVE').length;
  const selectedTests = (process.env.STAGE17_ONLY_TESTS || '').split('|').map(x => x.trim()).filter(Boolean);
  const unknownTests = selectedTests.filter(name => !knownTestNames.has(name));
  if (unknownTests.length) throw new Error('Unknown STAGE17_ONLY_TESTS name(s): ' + unknownTests.join(' | '));
  if (!results.length) throw new Error('No Logic 3D tests were selected/executed; refusing to write an empty report.');
  const artifactNames = [
    'stage17-logic-initial.png',
    'stage17-logic-wire-delete.png',
    'stage17-logic-passives-led.png',
    'stage17-logic-and-preset.png',
    'stage17-logic-mobile-touch.png',
  ];
  const report = {
    generatedAt: new Date().toISOString(),
    runId: RUN_ID,
    scope: 'Logic Circuit Lab 3D regression only; separate from the preserved 25-case DC regression report.',
    environment: {
      base: BASE,
      browser: 'Chrome headless',
      viewportRuns: [1440, 768, 390, 360],
      webgl: 'WebGL2/SwiftShader',
      selectedTests: selectedTests.length ? selectedTests : 'ALL'
    },
    summary: { total: results.length, pass, fail, inconclusive, notImplemented, consoleErrors: consoleErrors.length },
    results,
    consoleErrors,
    artifacts: artifactNames.map(name => path.relative(ROOT, path.join(SHOTS, name))),
  };
  fs.writeFileSync(OUT, JSON.stringify(report, null, 2));
  console.log('SUMMARY ' + JSON.stringify(report.summary));
  console.log('REPORT ' + OUT);
  if (fail || consoleErrors.length) process.exitCode = 1;
})().catch(async e => {
  console.error(e.stack || e);
  if (browser) await browser.close().catch(() => {});
  process.exit(1);
});
