import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { initTabManager } from './tab-manager.js?v=20261225-0308';
import { configurePBRRenderer, createPBRStudioEnvironment, createBrushedTitaniumTexture, createBrushedTitaniumMaterial, createPBRMaterialFactories, createPBRStudioLighting, configureTexture, getPBRPixelRatio, getPBRShadowMapSize } from './three-pbr.js';

const sharedPBRMaterials = createPBRMaterialFactories();

// ============================================================
// Component Definitions & 74xx IC Specs
// ============================================================
const WIRE_COLORS = [
  { name: 'قرمز', value: '#ef4444', role: 'اتصال پایه ۱۴ (VCC) به منبع تغذیه مثبت (+5V)' },
  { name: 'مشکی', value: '#1e293b', role: 'اتصال پایه ۷ (GND) به زمین / منفی منبع تغذیه' },
  { name: 'آبی', value: '#3b82f6', role: 'انتقال سیگنال‌های ورودی (کلیدهای 0/1 به ورودی گیت)' },
  { name: 'سبز', value: '#22c55e', role: 'انتقال سیگنال خروجی گیت‌ها (به مقاومت و LED)' },
  { name: 'زرد', value: '#eab308', role: 'اتصالات میانی بین گیت‌ها یا سیگنال کلاک (Clock)' },
  { name: 'نارنجی', value: '#f97316', role: 'سیگنال‌های کنترلی (Enable، Preset، Clear و انتخابگر)' }
];

const LED_COLORS = [
  { name: 'قرمز', value: '#ef4444' },
  { name: 'سبز', value: '#22c55e' },
  { name: 'زرد', value: '#eab308' },
  { name: 'آبی', value: '#3b82f6' }
];

const RESISTOR_TYPES = [
  { label: '220Ω', value: 220, bands: ['#ef4444', '#ef4444', '#78350f', '#eab308'] },
  { label: '330Ω', value: 330, bands: ['#f97316', '#f97316', '#78350f', '#eab308'] },
  { label: '1kΩ', value: 1000, bands: ['#78350f', '#111827', '#ef4444', '#eab308'] },
  { label: '4.7kΩ', value: 4700, bands: ['#eab308', '#9333ea', '#ef4444', '#eab308'] },
  { label: '10kΩ', value: 10000, bands: ['#78350f', '#111827', '#f97316', '#eab308'] }
];

const IC_SPECS = {
  '7400': {
    name: '7400 (NAND ۲ورودی)',
    pins: 14,
    desc: '۴ گیت NAND دو ورودی (پایه ۱۴: +5V، پایه ۷: GND)',
    gates: [
      { type: 'NAND', in: [1, 2], out: 3 },
      { type: 'NAND', in: [4, 5], out: 6 },
      { type: 'NAND', in: [9, 10], out: 8 },
      { type: 'NAND', in: [12, 13], out: 11 }
    ]
  },
  '7402': {
    name: '7402 (NOR ۲ورودی)',
    pins: 14,
    desc: '۴ گیت NOR دو ورودی (پایه ۱ خروجی، ۲ و ۳ ورودی | پایه ۱۴: +5V، ۷: GND)',
    gates: [
      { type: 'NOR', in: [2, 3], out: 1 },
      { type: 'NOR', in: [5, 6], out: 4 },
      { type: 'NOR', in: [8, 9], out: 10 },
      { type: 'NOR', in: [11, 12], out: 13 }
    ]
  },
  '7404': {
    name: '7404 (NOT معکوس‌کننده)',
    pins: 14,
    desc: '۶ گیت NOT مستقل (پایه ۱۴: +5V، پایه ۷: GND)',
    gates: [
      { type: 'NOT', in: [1], out: 2 },
      { type: 'NOT', in: [3], out: 4 },
      { type: 'NOT', in: [5], out: 6 },
      { type: 'NOT', in: [9], out: 8 },
      { type: 'NOT', in: [11], out: 10 },
      { type: 'NOT', in: [13], out: 12 }
    ]
  },
  '7406': {
    name: '7406 (Hex Inverter Buffer)',
    pins: 14,
    desc: '۶ بافر معکوس‌کننده با خروجی کلکتور باز (پایه ۱۴: +5V، ۷: GND)',
    gates: [
      { type: 'NOT', in: [1], out: 2 },
      { type: 'NOT', in: [3], out: 4 },
      { type: 'NOT', in: [5], out: 6 },
      { type: 'NOT', in: [9], out: 8 },
      { type: 'NOT', in: [11], out: 10 },
      { type: 'NOT', in: [13], out: 12 }
    ]
  },
  '7407': {
    name: '7407 (Hex Buffer)',
    pins: 14,
    desc: '۶ بافر غیرمعکوس‌کننده تقویت‌کننده جریان (پایه ۱۴: +5V، ۷: GND)',
    gates: [
      { type: 'BUF', in: [1], out: 2 },
      { type: 'BUF', in: [3], out: 4 },
      { type: 'BUF', in: [5], out: 6 },
      { type: 'BUF', in: [9], out: 8 },
      { type: 'BUF', in: [11], out: 10 },
      { type: 'BUF', in: [13], out: 12 }
    ]
  },
  '7408': {
    name: '7408 (AND ۲ورودی)',
    pins: 14,
    desc: '۴ گیت AND دو ورودی (پایه ۱۴: +5V، پایه ۷: GND)',
    gates: [
      { type: 'AND', in: [1, 2], out: 3 },
      { type: 'AND', in: [4, 5], out: 6 },
      { type: 'AND', in: [9, 10], out: 8 },
      { type: 'AND', in: [12, 13], out: 11 }
    ]
  },
  '7410': {
    name: '7410 (NAND ۳ورودی)',
    pins: 14,
    desc: '۳ گیت NAND سه ورودی (پایه ۱۴: +5V، پایه ۷: GND)',
    gates: [
      { type: 'NAND', in: [1, 2, 13], out: 12 },
      { type: 'NAND', in: [3, 4, 5], out: 6 },
      { type: 'NAND', in: [9, 10, 11], out: 8 }
    ]
  },
  '7411': {
    name: '7411 (AND ۳ورودی)',
    pins: 14,
    desc: '۳ گیت AND سه ورودی (پایه ۱۴: +5V، پایه ۷: GND)',
    gates: [
      { type: 'AND', in: [1, 2, 13], out: 12 },
      { type: 'AND', in: [3, 4, 5], out: 6 },
      { type: 'AND', in: [9, 10, 11], out: 8 }
    ]
  },
  '7414': {
    name: '7414 (Schmitt Trigger NOT)',
    pins: 14,
    desc: '۶ معکوس‌کننده اشمیت‌تریگر؛ در این شبیه‌ساز عملکرد منطقی آن به‌صورت NOT ایده‌آل نمایش داده می‌شود. پایه ۱۴: +5V، پایه ۷: GND.',
    gates: [
      { type: 'NOT', in: [1], out: 2 },
      { type: 'NOT', in: [3], out: 4 },
      { type: 'NOT', in: [5], out: 6 },
      { type: 'NOT', in: [9], out: 8 },
      { type: 'NOT', in: [11], out: 10 },
      { type: 'NOT', in: [13], out: 12 }
    ]
  },
  '74132': {
    name: '74132 (Schmitt NAND)',
    pins: 14,
    desc: '۴ گیت NAND دوورودی با ورودی اشمیت‌تریگر؛ رفتار منطقی NAND ایده‌آل شبیه‌سازی می‌شود. پایه ۱۴: +5V، پایه ۷: GND.',
    gates: [
      { type: 'NAND', in: [1, 2], out: 3 },
      { type: 'NAND', in: [4, 5], out: 6 },
      { type: 'NAND', in: [9, 10], out: 8 },
      { type: 'NAND', in: [12, 13], out: 11 }
    ]
  },
  '7430': {
    name: '7430 (NAND ۸ورودی)',
    pins: 14,
    desc: 'یک گیت NAND هشت‌ورودی؛ پایه‌های ورودی ۱ تا ۶ و ۱۱ و ۱۲، خروجی پایه ۸، تغذیه پایه ۱۴ و زمین پایه ۷.',
    gates: [
      { type: 'NAND', in: [1, 2, 3, 4, 5, 6, 11, 12], out: 8 }
    ]
  },
  '7420': {
    name: '7420 (NAND ۴ورودی)',
    pins: 14,
    desc: '۲ گیت NAND چهار ورودی (پایه ۱۴: +5V، پایه ۷: GND)',
    gates: [
      { type: 'NAND', in: [1, 2, 4, 5], out: 6 },
      { type: 'NAND', in: [9, 10, 12, 13], out: 8 }
    ]
  },
  '7421': {
    name: '7421 (AND ۴ورودی)',
    pins: 14,
    desc: '۲ گیت AND چهار ورودی (پایه ۱۴: +5V، پایه ۷: GND)',
    gates: [
      { type: 'AND', in: [1, 2, 4, 5], out: 6 },
      { type: 'AND', in: [9, 10, 12, 13], out: 8 }
    ]
  },
  '7427': {
    name: '7427 (NOR ۳ورودی)',
    pins: 14,
    desc: '۳ گیت NOR سه ورودی (پایه ۱۴: +5V، پایه ۷: GND)',
    gates: [
      { type: 'NOR', in: [1, 2, 13], out: 12 },
      { type: 'NOR', in: [3, 4, 5], out: 6 },
      { type: 'NOR', in: [9, 10, 11], out: 8 }
    ]
  },
  '7432': {
    name: '7432 (OR ۲ورودی)',
    pins: 14,
    desc: '۴ گیت OR دو ورودی (پایه ۱۴: +5V، پایه ۷: GND)',
    gates: [
      { type: 'OR', in: [1, 2], out: 3 },
      { type: 'OR', in: [4, 5], out: 6 },
      { type: 'OR', in: [9, 10], out: 8 },
      { type: 'OR', in: [12, 13], out: 11 }
    ]
  },
  '4011': {
    name: '4011 (CMOS NAND ۲ورودی)',
    pins: 14,
    desc: '۴ گیت NAND دو ورودی CMOS (پایه ۱۴: VDD، پایه ۷: VSS)',
    gates: [
      { type: 'NAND', in: [1, 2], out: 3 },
      { type: 'NAND', in: [5, 6], out: 4 },
      { type: 'NAND', in: [8, 9], out: 10 },
      { type: 'NAND', in: [12, 13], out: 11 }
    ]
  },
  '7486': {
    name: '7486 (XOR ۲ورودی)',
    pins: 14,
    desc: '۴ گیت XOR دو ورودی (پایه ۱۴: +5V، پایه ۷: GND)',
    gates: [
      { type: 'XOR', in: [1, 2], out: 3 },
      { type: 'XOR', in: [4, 5], out: 6 },
      { type: 'XOR', in: [9, 10], out: 8 },
      { type: 'XOR', in: [12, 13], out: 11 }
    ]
  },
  '74266': {
    name: '74266 (XNOR ۲ورودی)',
    pins: 14,
    desc: '۴ گیت XNOR دو ورودی (پایه ۱۴: +5V، پایه ۷: GND)',
    gates: [
      { type: 'XNOR', in: [1, 2], out: 3 },
      { type: 'XNOR', in: [4, 5], out: 6 },
      { type: 'XNOR', in: [9, 10], out: 8 },
      { type: 'XNOR', in: [12, 13], out: 11 }
    ]
  },
  '7474': {
    name: '7474 (Dual D Flip-Flop)',
    pins: 14,
    desc: '۲ فلیپ‌فلاپ D با پایه‌های Set/Reset و Clock (پایه ۱۴: +5V، ۷: GND)',
    gates: []
  },
  '7447': {
    name: '7447 (BCD به 7-Segment)',
    pins: 16,
    desc: 'دیکدر BCD به نمایشگر ۷ قسمتی ۱۶ پایه (پایه ۱۶: +5V، پایه ۸: GND)',
    gates: []
  },
  '7476': {
    name: '7476 (Dual JK Flip-Flop)',
    pins: 16,
    desc: '۲ فلیپ‌فلاپ JK با ورودی‌های J, K, CLK (پایه ۵: +5V، پایه ۱۳: GND)',
    vccPin: 5,
    gndPin: 13,
    gates: []
  },
  '7483': {
    name: '7483 (جمع‌کننده ۴ بیتی)',
    pins: 16,
    desc: 'جمع‌کننده کامل باینری ۴ بیتی ۱۶ پایه (پایه ۵: +5V، پایه ۱۲: GND)',
    vccPin: 5,
    gndPin: 12,
    gates: []
  },
  '74138': {
    name: '74138 (دیکدر ۳ به ۸)',
    pins: 16,
    desc: 'دیکدر/دی‌مالتی‌پلکسر ۳ به ۸ خط ۱۶ پایه (پایه ۱۶: +5V، پایه ۸: GND)',
    gates: []
  },
  '74151': {
    name: '74151 (مالتی‌پلکسر ۸ به ۱)',
    pins: 16,
    desc: 'انتخابگر داده ۸ به ۱ با خروجی مکمل ۱۶ پایه (پایه ۱۶: +5V، پایه ۸: GND)',
    gates: []
  }
};

// Common LS-TTL variants. Their ideal Boolean behavior matches the base 74xx part.
Object.assign(IC_SPECS, {
  '74LS00': { ...IC_SPECS['7400'], name: '74LS00 (چهار NAND دوورودی)' },
  '74LS02': { ...IC_SPECS['7402'], name: '74LS02 (چهار NOR دوورودی)' },
  '74LS04': { ...IC_SPECS['7404'], name: '74LS04 (شش معکوس‌کننده NOT)' },
  '74LS08': { ...IC_SPECS['7408'], name: '74LS08 (چهار AND دوورودی)' },
  '74LS32': { ...IC_SPECS['7432'], name: '74LS32 (چهار OR دوورودی)' },
  '74LS86': { ...IC_SPECS['7486'], name: '74LS86 (چهار XOR دوورودی)' }
});

// ============================================================
// Application State
// ============================================================
const state = {
  boardType: '830',
  psuType: '5v',
  psuOn: true,
  psuVoltage: 5.0,
  psuVccHole: null,
  psuGndHole: null,
  pendingPsuTerminal: null,

  activeTool: 'wire',
  wireColor: '#ef4444',
  ledColor: '#ef4444',
  resistorIdx: 1,
  icType: '7408',

  pendingStartHole: null,
  hoveredHoleId: null,
  moveSelection: null,
  wires: [],
  switches: [],
  leds: [],
  resistors: [],
  ics: [],

  holes: [],               // Array of { holeId, netId, pos: THREE.Vector3 }
  holeById: new Map(),     // holeId -> { index, holeId, netId, pos }
  holeState: new Map()     // holeId -> 'HIGH' | 'LOW' | 'FLOAT'
};

let uidCounter = 1;
const nextId = (p) => `${p}-${uidCounter++}`;

// ============================================================
// Three.js Scene Globals
// ============================================================
let scene, camera, renderer, controls, raycaster, pointer;
let simRenderCount = 0;
let boardGroup, holesMesh, componentsGroup;
let simRaf = 0, simActive = false;
let psuVccJackPos = new THREE.Vector3(-10, 0.8, -5.5);
let psuGndJackPos = new THREE.Vector3(-8.5, 0.8, -5.5);
const PITCH = 0.55; // Spacing between breadboard holes in 3D units

document.addEventListener('DOMContentLoaded', () => {
  initTabManager();
  initSidebarControls();
  initRibbonCollapse();
  initSidebarCardToggles();
  initViewportDrawers();
  init3DScene();
  window.logicLabTestAPI = { cameraPose: () => camera.position.toArray(), renderStats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, geometries: renderer.info.memory.geometries }), renderCount: () => simRenderCount, contextLost: () => renderer.getContext().isContextLost(), panBy: panCamera };
  Object.assign(window.logicLabTestAPI, { recordHistory, undoBoard, redoBoard, boardState: () => state, icSpecs: IC_SPECS, getIcPinHole, getBoardConfig, setActiveTool: (tool) => document.querySelector(`#toolPalette .tool-btn[data-tool="${tool}"]`)?.click(), setIcType: (code) => window.selectIcType?.(code) });
  document.getElementById('logicUndoBtn')?.addEventListener('click', undoBoard);
  document.getElementById('logicRedoBtn')?.addEventListener('click', redoBoard);
  document.addEventListener('keydown', (e) => {
    if (!document.getElementById('tab-simulator')?.classList.contains('active')) return;
    const t = e.target;
    if (t?.closest?.('input,select,textarea') || t?.isContentEditable) return;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && k === 'z') { e.preventDefault(); undoBoard(); }
    else if (((e.ctrlKey || e.metaKey) && k === 'y') || ((e.ctrlKey || e.metaKey) && e.shiftKey && k === 'z')) { e.preventDefault(); redoBoard(); }
  });
  build3DBreadboard();
  renderSubOptions();
  updateSimulation();
  // Coming back from another tab: the canvas was hidden (0×0) while away, so it must be
  // resized and redrawn after the panel is visible. Done now and again on the next frame,
  // so the first paint after the tab switch is not left blank until a manual reload.
  const refreshSimView = () => { if (!simActive) return; onWindowResize(); controls.update(); renderSimOnce(); };
  document.addEventListener('sim:activate', () => {
    simActive = true;
    refreshSimView();
    requestAnimationFrame(refreshSimView);
  });
  document.addEventListener('sim:deactivate', () => { simActive = false; if (simRaf) cancelAnimationFrame(simRaf); simRaf = 0; });
  controls.addEventListener('start', animate);
  if (document.getElementById('tab-simulator')?.classList.contains('active')) {
    simActive = true;
    onWindowResize();
    renderSimOnce();
  }
});

// ============================================================
// Sidebar Controls
// ============================================================
function initSidebarControls() {
  const bbSelect = document.getElementById('breadboardType');
  const allBbOptions = Array.from(bbSelect.options).map(o => ({ value: o.value, text: o.textContent }));

  document.getElementById('breadboardSearch')?.addEventListener('input', (e) => {
    const q = e.target.value.trim().toLowerCase();
    const filtered = allBbOptions.filter(o => o.text.toLowerCase().includes(q) || o.value.includes(q));
    bbSelect.innerHTML = filtered.length > 0
      ? filtered.map(o => `<option value="${o.value}" ${o.value === state.boardType ? 'selected' : ''}>${o.text}</option>`).join('')
      : `<option value="${state.boardType}">موردی یافت نشد</option>`;
  });

  bbSelect.addEventListener('change', (e) => {
    state.boardType = e.target.value;
    clearBoardData();
    build3DBreadboard();
    updateSimulation();
    setStatus(`بردبرد سه‌بعدی به مدل ${e.target.value} سوراخه تغییر یافت.`);
  });

  const psuTypeEl = document.getElementById('psuType');
  const psuSlider = document.getElementById('psuSlider');
  psuTypeEl.addEventListener('change', (e) => {
    state.psuType = e.target.value;
    if (state.psuType === 'var') {
      psuSlider.classList.remove('hidden');
      state.psuVoltage = parseFloat(psuSlider.value);
    } else {
      psuSlider.classList.add('hidden');
      state.psuVoltage = 5.0;
    }
    updatePsuDisplay();
    updateSimulation();
  });

  psuSlider.addEventListener('input', (e) => {
    state.psuVoltage = parseFloat(e.target.value);
    updatePsuDisplay();
    updateSimulation();
  });

  document.getElementById('psuPowerToggle').addEventListener('click', () => {
    state.psuOn = !state.psuOn;
    updatePsuDisplay();
    updateSimulation();
  });

  document.getElementById('psuVccBtn').addEventListener('click', () => {
    state.pendingPsuTerminal = state.pendingPsuTerminal === 'vcc' ? null : 'vcc';
    state.pendingStartHole = null;
    updatePsuTerminalButtons();
    setStatus('روی یکی از سوراخ‌های ریل + بردبرد سه‌بعدی کلیک کنید تا گیره سوسماری قرمز وصل شود.');
  });

  document.getElementById('psuGndBtn').addEventListener('click', () => {
    state.pendingPsuTerminal = state.pendingPsuTerminal === 'gnd' ? null : 'gnd';
    state.pendingStartHole = null;
    updatePsuTerminalButtons();
    setStatus('روی یکی از سوراخ‌های ریل − بردبرد سه‌بعدی کلیک کنید تا گیره سوسماری مشکی وصل شود.');
  });

  document.getElementById('toolPalette').addEventListener('click', (e) => {
    const btn = e.target.closest('.tool-btn');
    if (!btn) return;
    document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.activeTool = btn.dataset.tool;
    if (controls) controls.enableRotate = state.activeTool !== 'move';
    state.moveSelection = null;
    state.pendingStartHole = null;
    state.pendingPsuTerminal = null;
    updatePsuTerminalButtons();
    renderSubOptions();
    updateToolHint();
    updateHoleColors();
  });

  document.getElementById('clearBoardBtn').addEventListener('click', () => {
    recordHistory(() => clearBoardData());
    updateSimulation();
    setStatus('تمام قطعات و سیم‌ها از روی بردبرد سه‌بعدی پاک شدند.');
  });

  document.getElementById('presetSelect').addEventListener('change', (e) => {
    if (!e.target.value) return;
    if (!e.target.value) return;
    loadPreset(e.target.value);
    e.target.value = '';
  });

  // Camera buttons
  document.getElementById('camIsoBtn')?.addEventListener('click', () => setCameraView(0, 14, 15));
  document.getElementById('camTopBtn')?.addEventListener('click', () => setCameraView(0, 20, 0.5));
  document.getElementById('camSideBtn')?.addEventListener('click', () => setCameraView(12, 8, 12));
  document.getElementById('camZoomInBtn')?.addEventListener('click', () => zoomCamera(0.8));
  document.getElementById('camZoomOutBtn')?.addEventListener('click', () => zoomCamera(1.25));
  initCameraRails();
}

// Absolute-position pan rails: camera movement follows thumb position without accumulated drag drift.
const RAIL_CENTER = 50; const RAIL_PAN_SPAN = 6; const railPan = { x: 0, y: 0 };
function initCameraRails() {
 const horizontal=document.getElementById('cameraPanHorizontal'), vertical=document.getElementById('cameraPanVertical');
 const bindRail=(rail,axis)=>{if(!rail)return;const key=axis==='horizontal'?'x':'y';rail.addEventListener('input',()=>{const next=(Number(rail.value)-RAIL_CENTER)/RAIL_CENTER;const delta=next-railPan[key];railPan[key]=next;if(Math.abs(delta)<1e-6)return;if(axis==='horizontal')panCamera(delta*RAIL_PAN_SPAN,0);else panCamera(0,delta*RAIL_PAN_SPAN);});};
 bindRail(horizontal,'horizontal');bindRail(vertical,'vertical');
 // Rail drags lower the render resolution like mouse drags do, so they stay responsive.
 [horizontal,vertical].forEach(rail=>{if(!rail)return;const start=()=>controls&&controls.dispatchEvent({type:'start'}),end=()=>controls&&controls.dispatchEvent({type:'end'});rail.addEventListener('pointerdown',start);rail.addEventListener('pointerup',end);rail.addEventListener('pointercancel',end);});
}

function initRibbonCollapse() {
  const ribbon = document.querySelector('#tab-simulator .ribbon-bar');
  if (!ribbon || ribbon.querySelector('.ribbon-collapse-toggle')) return;
  const button = document.createElement('button');
  button.type = 'button'; button.className = 'ribbon-collapse-toggle';
  button.setAttribute('aria-controls', 'tab-simulator-ribbon-content');
  button.setAttribute('aria-expanded', 'true');
  button.setAttribute('aria-label', 'Collapse toolbar'); button.title = button.getAttribute('aria-label');
  button.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 10l5-5 5 5"/></svg>';
  const content = document.createElement('div'); content.className = 'ribbon-collapse-content'; content.id = 'tab-simulator-ribbon-content';
  [...ribbon.children].forEach(child => content.appendChild(child)); ribbon.append(content, button);
  let open = true; try { open = localStorage.getItem('logicLabRibbonOpen') !== 'false'; } catch (_) {}
  const apply = () => { ribbon.classList.toggle('is-collapsed', !open); button.setAttribute('aria-expanded', String(open)); button.setAttribute('aria-label', open ? 'Collapse toolbar' : 'Expand toolbar'); button.title = button.getAttribute('aria-label'); button.querySelector('svg').style.transform = open ? 'none' : 'rotate(180deg)'; };
  apply(); button.addEventListener('click', () => { open = !open; try { localStorage.setItem('logicLabRibbonOpen', String(open)); } catch (_) {} apply(); });
}

function resetCameraRails() {
  railPan.x = 0;
  railPan.y = 0;
  ['cameraPanHorizontal', 'cameraPanVertical'].forEach(id => {
    const rail = document.getElementById(id);
    if (rail) rail.value = String(RAIL_CENTER);
  });
}

function initSidebarCardToggles() {
  const cards = document.querySelectorAll('#tab-simulator .sidebar .panel-card');
  cards.forEach((card, index) => {
    const header = card.querySelector('.panel-header');
    const heading = header?.querySelector('h2');
    if (!header || !heading) return;
    const key = 'logicLabSidebarCard' + index + 'Open';
    let open = true;
    try {
      const saved = localStorage.getItem(key);
      if (saved !== null) open = saved === 'true';
    } catch (_) {}
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'panel-card-toggle';
    button.setAttribute('aria-expanded', String(open));
    button.setAttribute('aria-label', (open ? 'بستن بخش ' : 'باز کردن بخش ') + heading.textContent.trim());
    button.innerHTML = '<span aria-hidden="true">' + (open ? '⌄' : '‹') + '</span>';
    button.title = button.getAttribute('aria-label');
    header.appendChild(button);
    const apply = () => {
      card.classList.toggle('is-collapsed', !open);
      button.setAttribute('aria-expanded', String(open));
      button.setAttribute('aria-label', (open ? 'بستن بخش ' : 'باز کردن بخش ') + heading.textContent.trim());
      button.title = button.getAttribute('aria-label');
      button.querySelector('span').textContent = open ? '⌄' : '‹';
    };
    apply();
    button.addEventListener('click', () => {
      open = !open;
      try { localStorage.setItem(key, String(open)); } catch (_) {}
      apply();
    });
  });
}

function initViewportDrawers() {
  const drawers = [
    { id: 'toolDrawer', buttonId: 'toolDrawerToggle', key: 'logicLabToolDrawerOpenV3' }
  ];
  drawers.forEach(({ id, buttonId, key }) => {
    const drawer = document.getElementById(id);
    const button = document.getElementById(buttonId);
    if (!drawer || !button) return;
    let open = false;
    try {
      const saved = localStorage.getItem(key);
      if (saved !== null) open = saved === 'true';
    } catch (_) {}
    const apply = () => {
      drawer.classList.toggle('is-collapsed', !open);
      button.setAttribute('aria-expanded', String(open));
      const label = 'کشوی ابزارها';
      button.title = (open ? 'بستن ' : 'باز کردن ') + label;
      const chevron = button.querySelector('.drawer-chevron');
      if (chevron) chevron.textContent = open ? '‹' : '›';
    };
    apply();
    button.addEventListener('click', () => {
      open = !open;
      try { localStorage.setItem(key, String(open)); } catch (_) {}
      apply();
      requestAnimationFrame(onWindowResize);
    });
    // Auto-close the Logic tool drawer when the user clicks anywhere outside it.
    // Capture phase ensures clicks on the 3D canvas and other controls are also handled.
    document.addEventListener('click', event => {
      if (!open) return;
      const target = event.target;
      if (drawer.contains(target) || button.contains(target)) return;
      // Defer until the clicked control has completed its own handler.
      window.setTimeout(() => {
        if (!open) return;
        open = false;
        try { localStorage.setItem(key, 'false'); } catch (_) {}
        apply();
        requestAnimationFrame(onWindowResize);
      }, 0);
    }, true);
  });
}

function panCamera(horizontal, vertical) {
 const distance=camera.position.distanceTo(controls.target),forward=new THREE.Vector3();camera.getWorldDirection(forward);
 const right=new THREE.Vector3().crossVectors(forward,new THREE.Vector3(0,1,0)).normalize();if(right.lengthSq()<0.001)right.set(1,0,0);
 const screenUp=new THREE.Vector3().crossVectors(new THREE.Vector3(0,1,0),right).normalize();
 const movement=right.multiplyScalar(horizontal*distance*0.025).add(screenUp.multiplyScalar(vertical*distance*0.025));
 camera.position.add(movement);controls.target.add(movement);
 // Direct rail movement must not inherit residual OrbitControls damping.
 const dampingWasEnabled=controls.enableDamping;controls.enableDamping=false;controls.update();controls.enableDamping=dampingWasEnabled;renderSimOnce();
}

function zoomCamera(factor) {
  const offset = camera.position.clone().sub(controls.target);
  const nextDist = THREE.MathUtils.clamp(
    offset.length() * factor,
    controls.minDistance,
    controls.maxDistance
  );
  offset.setLength(nextDist);
  camera.position.copy(controls.target).add(offset);
  controls.update();
  renderSimOnce();
  animate();
}

function setCameraView(x,y,z){camera.position.set(x,y,z);controls.target.set(0,0,0);controls.update();resetCameraRails();renderSimOnce();animate();}

function updatePsuDisplay() {
  document.getElementById('psuVoltageText').textContent = `${state.psuVoltage.toFixed(1)}V`;
  const badge = document.getElementById('psuStatusBadge');
  badge.textContent = state.psuOn ? 'روشن' : 'خاموش';
  badge.className = `psu-status ${state.psuOn ? 'on' : 'off'}`;
}

function updatePsuTerminalButtons() {
  document.getElementById('psuVccBtn').classList.toggle('active', state.pendingPsuTerminal === 'vcc');
  document.getElementById('psuGndBtn').classList.toggle('active', state.pendingPsuTerminal === 'gnd');
}

function renderSubOptions() {
  const container = document.getElementById('subOptions');
  if (state.activeTool === 'wire') {
    const activeWire = WIRE_COLORS.find(c => c.value === state.wireColor) || WIRE_COLORS[0];
    container.innerHTML = `
      <label class="hint-text" style="margin-top:0">رنگ سیم رابط / سوسماری:</label>
      <div class="color-swatches">
        ${WIRE_COLORS.map(c => `
          <button class="swatch ${state.wireColor === c.value ? 'active' : ''}"
            style="background:${c.value}" title="${c.name}"
            onclick="selectWireColor('${c.value}')"></button>
        `).join('')}
      </div>
      <div class="wire-role-box">
        <div><strong>${activeWire.name}:</strong> ${activeWire.role}</div>
        <div class="wire-role-list">
          ${WIRE_COLORS.map(c => `<span>• <strong>${c.name}:</strong> ${c.role}</span>`).join('')}
        </div>
      </div>
    `;
  } else if (state.activeTool === 'led') {
    container.innerHTML = `
      <label class="hint-text" style="margin-top:0">رنگ ال‌ای‌دی:</label>
      <div class="color-swatches">
        ${LED_COLORS.map(c => `
          <button class="swatch ${state.ledColor === c.value ? 'active' : ''}"
            style="background:${c.value}" title="${c.name}"
            onclick="selectLedColor('${c.value}')"></button>
        `).join('')}
      </div>
    `;
  } else if (state.activeTool === 'resistor') {
    container.innerHTML = `
      <div class="control-group" style="margin-bottom:0">
        <label>مقدار مقاومت:</label>
        <select class="select-control" onchange="selectResistor(this.value)">
          ${RESISTOR_TYPES.map((r, i) => `
            <option value="${i}" ${state.resistorIdx === i ? 'selected' : ''}>${r.label}</option>
          `).join('')}
        </select>
      </div>
    `;
  } else if (state.activeTool === 'ic') {
    container.innerHTML = `
      <div class="control-group" style="margin-bottom:0">
        <label>مدل آی‌سی (سری 74xx):</label>
        <input type="text" id="icSearch" class="select-control search-input" placeholder="جستجوی نام یا کد آی‌سی (مثلاً 7408 یا AND)..." />
        <select id="icSelect" class="select-control" onchange="selectIcType(this.value)">
          ${Object.entries(IC_SPECS).map(([code, spec]) => `
            <option value="${code}" ${state.icType === code ? 'selected' : ''}>${spec.name}</option>
          `).join('')}
        </select>
      </div>
      <p id="icDescText" class="hint-text">${IC_SPECS[state.icType].desc}</p>
    `;
    document.getElementById('icSearch')?.addEventListener('input', (e) => {
      const q = e.target.value.trim().toLowerCase();
      const sel = document.getElementById('icSelect');
      const matches = Object.entries(IC_SPECS).filter(([code, spec]) =>
        code.toLowerCase().includes(q) || spec.name.toLowerCase().includes(q) || spec.desc.toLowerCase().includes(q)
      );
      if (matches.length > 0) {
        sel.innerHTML = matches.map(([code, spec]) =>
          `<option value="${code}" ${state.icType === code ? 'selected' : ''}>${spec.name}</option>`
        ).join('');
        if (!matches.some(([code]) => code === state.icType)) {
          state.icType = matches[0][0];
          sel.value = state.icType;
          document.getElementById('icDescText').textContent = IC_SPECS[state.icType].desc;
        }
      } else {
        sel.innerHTML = `<option value="${state.icType}">آی‌سی یافت نشد</option>`;
      }
    });
  } else {
    container.innerHTML = `<p class="hint-text" style="margin-top:0">روی قطعه یا سیم سه‌بعدی کلیک کنید.</p>`;
  }
}

window.selectWireColor = (c) => { state.wireColor = c; renderSubOptions(); };
window.selectLedColor = (c) => { state.ledColor = c; renderSubOptions(); };
window.selectResistor = (i) => { state.resistorIdx = parseInt(i, 10); };
window.selectIcType = (code) => { state.icType = code; renderSubOptions(); };

function updateToolHint() {
  const hints = {
    wire: 'ابزار «سیم رابط» فعال است. دو سوراخ روی بردبرد سه‌بعدی را کلیک کنید تا سیم خمیده نصب شود.',
    switch: 'ابزار «کلید ورودی» فعال است. روی یک سوراخ کلیک کنید تا کلید سه‌بعدی 0/1 قرار گیرد.',
    led: 'ابزار «ال‌ای‌دی» فعال است. ابتدا سوراخ آند (+) و سپس سوراخ کاتد (−) را کلیک کنید.',
    resistor: 'ابزار «مقاومت» فعال است. دو سوراخ را برای دو سر مقاومت سه‌بعدی کلیک کنید.',
    ic: 'ابزار «آی‌سی» فعال است. روی سوراخ ردیف E یا F کلیک کنید تا آی‌سی ۱۴ پایه روی شیار میانی نصب شود.',
    move: 'ابزار «جابه‌جایی قطعه» فعال است. روی بدنه یا یکی از پایه‌های قطعه کلیک کنید، سپس سوراخ مقصد را انتخاب کنید.',
    delete: 'ابزار «حذف» فعال است. روی هر قطعه یا سیم سه‌بعدی کلیک کنید تا حذف شود.'
  };
  setStatus(hints[state.activeTool] || '');
}

function setStatus(msg) {
  document.getElementById('statusMessage').textContent = msg;
}

// ============================================================
// Three.js 3D Scene Setup
// ============================================================
function init3DScene() {
  const canvas = document.getElementById('canvas3d');
  const stage = document.getElementById('boardStage');

  scene = new THREE.Scene();
  scene.background = new THREE.Color('#252c33');

  camera = new THREE.PerspectiveCamera(42, stage.clientWidth / stage.clientHeight, 0.05, 1000000);
  camera.position.set(0, 14, 15);

  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, logarithmicDepthBuffer: true });
  renderer.setSize(stage.clientWidth, stage.clientHeight);
  renderer.setPixelRatio(2);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  controls = new OrbitControls(camera, renderer.domElement);
  // Damping off: the camera follows the pointer immediately (no trailing lag).
  controls.enableDamping = false;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI / 2 - 0.06;
  controls.minDistance = 0.5;
  controls.maxDistance = Infinity;
  controls.screenSpacePanning = true;
  controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
  // Right-drag pans the camera; keep the browser context menu from interrupting it.
  renderer.domElement.addEventListener('contextmenu', e => e.preventDefault());
  // Orbiting does not change the scene, so skip the shadow pass for those frames and render at
  // pixel ratio 1 while the gesture lasts; full quality returns when it ends.
  let restorePixelRatio = null;
  controls.addEventListener('change', () => { if (!renderer) return; renderer.shadowMap.autoUpdate = false; renderSimOnce(); renderer.shadowMap.autoUpdate = true; });
  controls.addEventListener('start', () => { if (renderer && restorePixelRatio === null) { restorePixelRatio = renderer.getPixelRatio(); renderer.setPixelRatio(1); } });
  controls.addEventListener('end', () => { if (renderer && restorePixelRatio !== null) { renderer.setPixelRatio(restorePixelRatio); restorePixelRatio = null; renderSimOnce(); } });
  // Mouse drag rotates the scene; touch gestures are handled by OrbitControls.
  controls.touches.ONE = THREE.TOUCH.ROTATE;
  controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
  // OrbitControls fires 'change' whenever a drag, wheel or rail move changes the camera.
  // Render on that event so the first drag/move is visible immediately (before, the view
  // only refreshed on the next pointerdown, which is why the first click seemed to do nothing).
  controls.addEventListener('change', () => renderSimOnce());

  // Image-based studio reflections give the titanium and component plastics physically based highlights.
  const studioEnvironment = createPBRStudioEnvironment(renderer, { intensity: 0.9 });
  scene.environment = studioEnvironment.texture;
  scene.environmentIntensity = studioEnvironment.intensity;

  // Balanced neutral studio lighting; preserve component colors instead of tinting the canvas.
  const studioLights = createPBRStudioLighting({ hemisphereSky: 0xe8edf2, hemisphereGround: 0x343b43, hemisphereIntensity: 1.25, keyColor: 0xffffff, keyIntensity: 2.0, fillColor: 0xc9d5e2, fillIntensity: 0.48, shadowMapSize: getPBRShadowMapSize("auto", 2048) });
  const hemi = studioLights.hemisphere;
  scene.add(hemi);

  const dirLight = studioLights.key;
  dirLight.position.set(10, 22, 14);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(2048, 2048);
  dirLight.shadow.bias = -0.0008;
  dirLight.shadow.normalBias = 0.03;
  dirLight.shadow.camera.left = -25;
  dirLight.shadow.camera.right = 25;
  dirLight.shadow.camera.top = 15;
  dirLight.shadow.camera.bottom = -15;
  scene.add(dirLight);

  // Shared industrial workbench: brushed titanium deck, graphite chassis and machined edge hardware.
  const benchGroup = new THREE.Group();
  const benchTitaniumTexture = createBrushedTitaniumTexture(renderer, { repeatX: 8, repeatY: 5 });
  const benchMat = createBrushedTitaniumMaterial(benchTitaniumTexture, {
    color: 0xd9e0e5, roughness: 0.3, metalness: 0.86, bumpScale: 0.007,
    envMapIntensity: 1.28, clearcoat: 0.28, clearcoatRoughness: 0.22
  });
  const benchChassisMat = new THREE.MeshPhysicalMaterial({
    color: 0x252d34, metalness: 0.74, roughness: 0.34, clearcoat: 0.34, clearcoatRoughness: 0.22
  });
  const benchTrimMat = new THREE.MeshPhysicalMaterial({
    color: 0x9aa5ae, metalness: 0.92, roughness: 0.24, clearcoat: 0.48, clearcoatRoughness: 0.18
  });
  const benchAccentMat = new THREE.MeshStandardMaterial({ color: 0x65727c, metalness: 0.82, roughness: 0.3 });
  const benchBase = new THREE.Mesh(new RoundedBoxGeometry(144, 0.72, 96, 8, 0.28), benchChassisMat);
  benchBase.position.set(0, -1.98, 0);
  benchBase.castShadow = false;
  benchBase.receiveShadow = false;
  const benchGeo = new RoundedBoxGeometry(142, 0.18, 94, 8, 0.07);
  const bench = new THREE.Mesh(benchGeo, benchMat);
  bench.position.set(0, -1.53, 0);
  bench.castShadow = false;
  bench.receiveShadow = false;
  benchGroup.add(benchBase, bench);

  const addBenchRail = (size, position, material = benchTrimMat) => {
    const bevel = Math.min(0.055, Math.min(...size) * 0.42);
    const rail = new THREE.Mesh(new RoundedBoxGeometry(size[0], size[1], size[2], 4, bevel), material);
    rail.position.set(...position);
    rail.castShadow = false;
    rail.receiveShadow = false;
    benchGroup.add(rail);
  };
  addBenchRail([138, 0.065, 0.14], [0, -1.43, -46.65]);
  addBenchRail([138, 0.065, 0.14], [0, -1.43, 46.65]);
  addBenchRail([0.14, 0.065, 90], [-70.65, -1.43, 0]);
  addBenchRail([0.14, 0.065, 90], [70.65, -1.43, 0]);
  addBenchRail([130, 0.025, 0.045], [0, -1.415, -45.8], benchAccentMat);
  addBenchRail([130, 0.025, 0.045], [0, -1.415, 45.8], benchAccentMat);

  for (const x of [-68.5, 68.5]) {
    for (const z of [-44.5, 44.5]) {
      const fastener = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.105, 28), benchTrimMat);
      fastener.position.set(x, -1.385, z);
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.018, 0.055), benchAccentMat);
      slot.position.set(x, -1.326, z);
      benchGroup.add(fastener, slot);
    }
  }
  // The deck stays below the interaction plane and does not participate in picking or shadows.
  scene.add(benchGroup);

  const gridHelper = new THREE.GridHelper(84, 42, 0x74604f, 0x59483d);
  gridHelper.position.y = .012;
  gridHelper.visible = false;
  scene.add(gridHelper);

  boardGroup = new THREE.Group();
  componentsGroup = new THREE.Group();
  scene.add(boardGroup);
  scene.add(componentsGroup);

  raycaster = new THREE.Raycaster();
  pointer = new THREE.Vector2();

  // Pointer Events (distinguish click vs orbit drag)
  let downPos = { x: 0, y: 0 };
  let movingPointer = false;
  canvas.addEventListener('pointerdown',e=>{
    downPos={x:e.clientX,y:e.clientY};
    movingPointer=false;
    if(e.button!==0||state.activeTool==='delete'||state.pendingPsuTerminal)return;
    if(primeMoveDrag(e)){
      movingPointer=true;
      try{canvas.setPointerCapture(e.pointerId);}catch(_){}
      if(controls)controls.enabled=false;
    }
  });
  canvas.addEventListener('pointerup',e=>{
    const dist=Math.hypot(e.clientX-downPos.x,e.clientY-downPos.y);
    if(e.button!==0)return;
    try{if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);}catch(_){}
    if(movingPointer){
      if(dist>=8&&state.moveSelection)finishMoveDrag(e);
      else if(dist<8)onCanvasClick(e);
      movingPointer=false;
      if(controls)controls.enabled=true;
      return;
    }
    if(state.activeTool==='move'){
      if(dist<8)onCanvasClick(e);
      return;
    }
    if(dist<8)onCanvasClick(e);
  });
  canvas.addEventListener('pointercancel',e=>{
    try{if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);}catch(_){}
    movingPointer=false;
    if(controls)controls.enabled=true;
  });
  canvas.addEventListener('pointermove', onCanvasHover);
  if (typeof ResizeObserver !== 'undefined') {
    const stageResizeObserver = new ResizeObserver(() => { if (simActive) onWindowResize(); });
    stageResizeObserver.observe(stage);
  } else {
    window.addEventListener('resize', () => { if (simActive) onWindowResize(); }, { passive: true });
  }
}

function onWindowResize() {
  const stage = document.getElementById('boardStage');
  if (!stage || !renderer || !camera || stage.clientWidth === 0) return;
  camera.aspect = stage.clientWidth / stage.clientHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(2);
  renderer.setSize(stage.clientWidth, stage.clientHeight);
  // Resizing clears the canvas buffer; redraw so the board does not stay blank.
  if (simActive) renderSimOnce();
}

function renderSimOnce() {
  if (simActive && renderer && scene && camera) { renderer.render(scene, camera); simRenderCount++; }
}

function animate() {
  if (!simActive || simRaf) return;
  const tick = () => {
    simRaf = 0;
    if (!simActive) return;
    const changed = controls.update();
    renderSimOnce();
    if (changed) simRaf = requestAnimationFrame(tick);
  };
  simRaf = requestAnimationFrame(tick);
}

// ============================================================
// 3D Breadboard & Bench PSU Builder
// ============================================================
function getBoardConfig() {
  switch (state.boardType) {
    case '100': return { cols: 10, hasRails: false, railGroups: 0, totalHoles: 100 };
    case '140': return { cols: 14, hasRails: false, railGroups: 0, totalHoles: 140 };
    case '350': return { cols: 35, hasRails: false, railGroups: 0, totalHoles: 350 };
    case '500': return { cols: 40, hasRails: true, railGroups: 5, totalHoles: 500 };
    case '700': return { cols: 50, hasRails: true, railGroups: 10, totalHoles: 700 };
    case '1000': return { cols: 80, hasRails: true, railGroups: 10, totalHoles: 1000 };
    case '170': return { cols: 17, hasRails: false, railGroups: 0, totalHoles: 170 };
    case '200': return { cols: 20, hasRails: false, railGroups: 0, totalHoles: 200 };
    case '270': return { cols: 27, hasRails: false, railGroups: 0, totalHoles: 270 };
    case '300': return { cols: 30, hasRails: false, railGroups: 0, totalHoles: 300 };
    case '400': return { cols: 30, hasRails: true, railGroups: 5, totalHoles: 400 };
    case '630': return { cols: 63, hasRails: false, railGroups: 0, totalHoles: 630 };
    case '800': return { cols: 60, hasRails: true, railGroups: 10, totalHoles: 800 };
    case '840': return { cols: 64, hasRails: true, railGroups: 10, totalHoles: 840 };
    case '1660': return { cols: 146, hasRails: true, railGroups: 10, totalHoles: 1660 };
    case '2420': return { cols: 222, hasRails: true, railGroups: 10, totalHoles: 2420 };
    default:    return { cols: 63, hasRails: true, railGroups: 10, totalHoles: 830 };
  }
}

function build3DBreadboard() {
  // Clear old board meshes
  while (boardGroup.children.length > 0) {
    boardGroup.remove(boardGroup.children[0]);
  }
  state.holes = [];
  state.holeById.clear();

  const cfg = getBoardConfig();
  const boardWidth = cfg.cols * PITCH + 2.2;
  const boardDepth = cfg.hasRails ? 9.6 : 6.8;
  const boardHeight = 0.65;

  // Main injection-moulded ABS body: lightly textured, matte and non-metallic.
  const bodyGeo = new RoundedBoxGeometry(boardWidth, boardHeight, boardDepth, 3, 0.075);
  const bodyMat = new THREE.MeshPhysicalMaterial({ color: 0xe9edf0, roughness: 0.62, metalness: 0.0, clearcoat: 0.12, clearcoatRoughness: 0.58, envMapIntensity: 0.42 });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.position.y = -boardHeight / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  boardGroup.add(body);

  // Central DIP Ravine Groove
  const ravineGeo = new THREE.BoxGeometry(boardWidth - 0.8, 0.12, 0.55);
  const ravineMat = new THREE.MeshStandardMaterial({ color: 0x77818a, roughness: 0.82, metalness: 0.04 });
  const ravine = new THREE.Mesh(ravineGeo, ravineMat);
  ravine.position.set(0, -0.02, 0);
  boardGroup.add(ravine);

  const startX = -((cfg.cols - 1) * PITCH) / 2;

  // Helper to register a hole
  const addHole = (holeId, netId, x, z) => {
    const idx = state.holes.length;
    const h = { index: idx, holeId, netId, pos: new THREE.Vector3(x, 0.01, z) };
    state.holes.push(h);
    state.holeById.set(holeId, h);
  };

  // Main Rows A-E (top, negative Z) and F-J (bottom, positive Z)
  const topRows = ['A', 'B', 'C', 'D', 'E'];
  const botRows = ['F', 'G', 'H', 'I', 'J'];

  for (let c = 1; c <= cfg.cols; c++) {
    const x = startX + (c - 1) * PITCH;
    topRows.forEach((r, ri) => {
      const z = -0.65 - (4 - ri) * PITCH; // E is closest to ravine (-0.65), A is -2.85
      addHole(`${r}${c}`, `col-${c}-top`, x, z);
    });
    botRows.forEach((r, ri) => {
      const z = 0.65 + ri * PITCH; // F is closest to ravine (+0.65), J is +2.85
      addHole(`${r}${c}`, `col-${c}-bot`, x, z);
    });
  }

  // Power Rails (Top & Bottom)
  if (cfg.hasRails) {
    const addRailStripe = (z, colorHex) => {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(boardWidth - 1.2, 0.02, 0.08),
        new THREE.MeshBasicMaterial({ color: colorHex })
      );
      stripe.position.set(0, 0.02, z);
      boardGroup.add(stripe);
    };

    // Top rail (-Z)
    addRailStripe(-4.35, 0xef4444);
    addRailStripe(-3.35, 0x3b82f6);
    // Bottom rail (+Z)
    addRailStripe(3.35, 0xef4444);
    addRailStripe(4.35, 0x3b82f6);

    const railWidth = (cfg.cols - 1) * PITCH;
    const totalRailHoles = cfg.railGroups * 5;
    const step = railWidth / Math.max(1, totalRailHoles + (cfg.railGroups - 1) * 0.6);

    const buildRailHoles = (posName, zPos, zNeg) => {
      let cursorX = startX;
      for (let g = 0; g < cfg.railGroups; g++) {
        for (let h = 0; h < 5; h++) {
          const idx = g * 5 + h + 1;
          addHole(`rail-${posName}-pos-${idx}`, `rail-${posName}-pos`, cursorX, zPos);
          addHole(`rail-${posName}-neg-${idx}`, `rail-${posName}-neg`, cursorX, zNeg);
          cursorX += step;
        }
        cursorX += step * 0.6;
      }
    };

    buildRailHoles('top', -4.05, -3.6);
    buildRailHoles('bot', 3.6, 4.05);
  }

  // Create InstancedMesh for all holes
  // Recessed circular contact apertures read more like real plated breadboard sockets.
  const holeGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.06, 16);
  const holeMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.46, metalness: 0.08, clearcoat: 0.12, clearcoatRoughness: 0.4 });
  holesMesh = new THREE.InstancedMesh(holeGeo, holeMat, state.holes.length);
  holesMesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);

  const dummy = new THREE.Object3D();
  const defaultColor = new THREE.Color(0x1a202c);
  state.holes.forEach((h, i) => {
    dummy.position.copy(h.pos);
    dummy.updateMatrix();
    holesMesh.setMatrixAt(i, dummy.matrix);
    holesMesh.setColorAt(i, defaultColor);
  });
  holesMesh.instanceMatrix.needsUpdate = true;
  if (holesMesh.instanceColor) holesMesh.instanceColor.needsUpdate = true;
  boardGroup.add(holesMesh);

  // 3D Lab Power Supply Unit sitting behind the breadboard
  build3DPowerSupply(boardDepth);

  // Disable dense board self-shadowing to avoid crawling shadow acne during pans.
  boardGroup.traverse((object) => { if (object.isMesh) { object.castShadow = false; object.receiveShadow = false; } });

  // Scale the initial camera distance for both compact and extra-wide boards.
  const verticalHalfFov = THREE.MathUtils.degToRad(camera.fov / 2);
  const fitDistance = Math.max(boardWidth, 84) / (2 * Math.tan(verticalHalfFov) * Math.max(camera.aspect, 0.45));
  const cameraDistance = Math.max(14, fitDistance * 1.12);
  controls.maxDistance = Infinity;
  setCameraView(0, cameraDistance * 0.62, cameraDistance * 0.78);
}

function build3DPowerSupply(boardDepth) {
  const psuZ = -boardDepth / 2 - 2.6;
  const psuGroup = new THREE.Group();
  psuGroup.position.set(-4, 0.7, psuZ);

  const chassis = new THREE.Mesh(
    new RoundedBoxGeometry(6.5, 2.1, 3.2, 5, 0.16),
    new THREE.MeshPhysicalMaterial({ color: 0x343b43, roughness: 0.38, metalness: 0.58, clearcoat: 0.22, clearcoatRoughness: 0.36, envMapIntensity: 1.0 })
  );
  chassis.castShadow = true;
  psuGroup.add(chassis);

  // Recessed LCD bezel and a restrained, manufacturer-neutral instrument face.
  const screenBezel = new THREE.Mesh(
    new RoundedBoxGeometry(2.82, 1.08, 0.16, 4, 0.09),
    new THREE.MeshPhysicalMaterial({ color: 0x111820, roughness: 0.32, metalness: 0.18, clearcoat: 0.32 })
  );
  screenBezel.position.set(-1.3, 0.35, 1.58);
  psuGroup.add(screenBezel);
  const displayCanvas = document.createElement('canvas');
  displayCanvas.width = 512; displayCanvas.height = 192;
  const displayCtx = displayCanvas.getContext('2d');
  const displayGradient = displayCtx.createLinearGradient(0, 0, 0, 192);
  displayGradient.addColorStop(0, '#12394a'); displayGradient.addColorStop(1, '#071b27');
  displayCtx.fillStyle = displayGradient; displayCtx.fillRect(0, 0, 512, 192);
  displayCtx.fillStyle = '#9ed7df'; displayCtx.font = '600 27px Arial';
  displayCtx.textAlign = 'left'; displayCtx.fillText('DC POWER SUPPLY', 24, 42);
  displayCtx.fillStyle = '#78c7d2'; displayCtx.font = '500 19px Arial';
  displayCtx.fillText('VOLTAGE', 26, 91); displayCtx.fillText('CURRENT', 280, 91);
  displayCtx.strokeStyle = 'rgba(125,205,216,.45)'; displayCtx.lineWidth = 2;
  displayCtx.beginPath(); displayCtx.moveTo(24, 108); displayCtx.lineTo(488, 108); displayCtx.stroke();
  displayCtx.fillStyle = '#d1f4ef'; displayCtx.font = '700 31px monospace';
  displayCtx.fillText('DC', 28, 158); displayCtx.fillText('A', 284, 158);
  const displayTexture = configureTexture(new THREE.CanvasTexture(displayCanvas), renderer);
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(2.58, 0.84),
    new THREE.MeshPhysicalMaterial({ map: displayTexture, emissive: 0x164052, emissiveMap: displayTexture, emissiveIntensity: 0.42, roughness: 0.28, metalness: 0.0, clearcoat: 0.55 })
  );
  screen.position.set(-1.3, 0.35, 1.67);
  psuGroup.add(screen);

  // Red + and Black - Banana Jacks
  const jackGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.35, 24);
  const jackCollarGeo = new THREE.CylinderGeometry(0.27, 0.27, 0.09, 24);
  const jackCollarMat = new THREE.MeshPhysicalMaterial({ color: 0xb8c1ca, metalness: 0.92, roughness: 0.2, envMapIntensity: 1.3 });
  const vccCollar = new THREE.Mesh(jackCollarGeo, jackCollarMat);
  vccCollar.rotation.x = Math.PI / 2; vccCollar.position.set(1.3, -0.3, 1.78); psuGroup.add(vccCollar);
  const gndCollar = new THREE.Mesh(jackCollarGeo, jackCollarMat);
  gndCollar.rotation.x = Math.PI / 2; gndCollar.position.set(2.3, -0.3, 1.78); psuGroup.add(gndCollar);
  const vccJack = new THREE.Mesh(jackGeo, new THREE.MeshPhysicalMaterial({ color: 0xdc2626, roughness: 0.32, clearcoat: 0.3 }));
  vccJack.rotation.x = Math.PI / 2;
  vccJack.position.set(1.3, -0.3, 1.7);
  psuGroup.add(vccJack);

  const gndJack = new THREE.Mesh(jackGeo, new THREE.MeshPhysicalMaterial({ color: 0x171d24, roughness: 0.32, clearcoat: 0.3 }));
  gndJack.rotation.x = Math.PI / 2;
  gndJack.position.set(2.3, -0.3, 1.7);
  psuGroup.add(gndJack);

  boardGroup.add(psuGroup);

  psuVccJackPos = new THREE.Vector3(-4 + 1.3, 0.4, psuZ + 1.75);
  psuGndJackPos = new THREE.Vector3(-4 + 2.3, 0.4, psuZ + 1.75);
}

// ============================================================
// Raycasting & 3D Interactions
// ============================================================
function updatePointer(e) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
}

function onCanvasHover(e) {
  updatePointer(e);
  raycaster.setFromCamera(pointer, camera);

  const tooltip = document.getElementById('holeTooltip');
  const stageRect = document.getElementById('boardStage').getBoundingClientRect();

  const hits = raycaster.intersectObject(holesMesh, false);
  if (hits.length > 0) {
    const hole = state.holes[hits[0].instanceId];
    if (state.hoveredHoleId !== hole.holeId) {
      state.hoveredHoleId = hole.holeId;
      updateHoleColors();
    }
    tooltip.textContent = hole.holeId;
    tooltip.style.left = `${e.clientX - stageRect.left}px`;
    tooltip.style.top = `${e.clientY - stageRect.top}px`;
    tooltip.classList.remove('hidden');
  } else {
    if (state.hoveredHoleId !== null) {
      state.hoveredHoleId = null;
      updateHoleColors();
    }
    tooltip.classList.add('hidden');
  }
}

function primeMoveDrag(e){
  updatePointer(e);
  raycaster.setFromCamera(pointer,camera);
  const hits=raycaster.intersectObjects(componentsGroup.children,true);
  if(!hits.length)return false;
  const hit=hits[0];
  let obj=hit.object;
  while(obj&&!obj.userData?.kind)obj=obj.parent;
  if(!obj?.userData?.kind)return false;
  const {kind,id}=obj.userData;
  if(!findPlacedPart(kind,id))return false;
  let endpoint=hit.object.userData?.endpoint||null;
  let anchorHoleId=hit.object.userData?.holeId||obj.userData?.anchorHoleId;
  if(kind==='wire'){
    const w=state.wires.find(x=>x.id===id);
    const p=state.holeById.get(w?.from)?.pos,q=state.holeById.get(w?.to)?.pos;
    if(w&&p&&q)endpoint=hit.point.distanceTo(p)<=hit.point.distanceTo(q)?'from':'to';
    anchorHoleId=endpoint==='from'?w?.from:w?.to;
  }
  if(kind==='psu'){
    endpoint=obj.userData?.terminal;
    anchorHoleId=endpoint==='vcc'?state.psuVccHole:state.psuGndHole;
    const jack=endpoint==='vcc'?psuVccJackPos:psuGndJackPos;
    const board=state.holeById.get(anchorHoleId)?.pos;
    if(jack&&board&&hit.point.distanceTo(jack)<hit.point.distanceTo(board))return false;
  }
  if(!anchorHoleId)return false;
  state.moveSelection={kind,id,anchorHoleId,endpoint,implicit:state.activeTool!=='move'};
  setStatus('قطعه یا سر انتخاب‌شده است. حالا سوراخ مقصد را کلیک کنید یا قطعه را بکشید و روی مقصد رها کنید.');
  return true;
}
function finishMoveDrag(e){
  updatePointer(e);
  raycaster.setFromCamera(pointer,camera);
  const hits=raycaster.intersectObject(holesMesh,false);
  if(hits.length){
    const h=state.holes[hits[0].instanceId];
    if(h)moveSelectedPartTo(h.holeId);
  }else setStatus('قطعه را روی یکی از سوراخ‌های برد رها کنید.');
}
function onCanvasClick(e){updatePointer(e);raycaster.setFromCamera(pointer,camera);const hits=raycaster.intersectObjects(componentsGroup.children,true);if(hits.length){const hit=hits[0];let obj=hit.object;while(obj&&!obj.userData?.kind)obj=obj.parent;if(obj?.userData?.kind){const {kind,id}=obj.userData;if(state.activeTool!=='delete'&&!state.pendingPsuTerminal&&findPlacedPart(kind,id)){let endpoint=hit.object.userData?.endpoint||null,anchorHoleId=hit.object.userData?.holeId||obj.userData?.anchorHoleId;if(kind==='wire'){const w=state.wires.find(x=>x.id===id),p=state.holeById.get(w?.from)?.pos,q=state.holeById.get(w?.to)?.pos;if(w&&p&&q)endpoint=hit.point.distanceTo(p)<=hit.point.distanceTo(q)?'from':'to';anchorHoleId=endpoint==='from'?w?.from:w?.to;}if(kind==='psu'){endpoint=obj.userData?.terminal;anchorHoleId=endpoint==='vcc'?state.psuVccHole:state.psuGndHole;const jack=endpoint==='vcc'?psuVccJackPos:psuGndJackPos,board=state.holeById.get(anchorHoleId)?.pos;if(jack&&board&&hit.point.distanceTo(jack)<hit.point.distanceTo(board))return;}if(anchorHoleId){
  let switchValueBeforeClick=null;
  if(kind==='switch'&&state.activeTool!=='move'){
    const sw=state.switches.find(x=>x.id===id);
    if(sw){switchValueBeforeClick=sw.value;sw.value=1-sw.value;updateSimulation();}
  }
  state.moveSelection={kind,id,anchorHoleId,endpoint,implicit:state.activeTool!=='move',switchValueBeforeClick};
  setStatus('قطعه یا سر انتخاب‌شده است. حالا سوراخ مقصد را کلیک کنید یا قطعه را بکشید و روی مقصد رها کنید.');
}return;}if(state.activeTool==='delete'){recordHistory(()=>{if(kind==='wire')state.wires=state.wires.filter(x=>x.id!==id);if(kind==='ic')state.ics=state.ics.filter(x=>x.id!==id);if(kind==='led')state.leds=state.leds.filter(x=>x.id!==id);if(kind==='resistor')state.resistors=state.resistors.filter(x=>x.id!==id);if(kind==='switch')state.switches=state.switches.filter(x=>x.id!==id);});updateSimulation();return;}if(kind==='switch'){const sw=state.switches.find(x=>x.id===id);if(sw){sw.value=1-sw.value;updateSimulation();return;}}if(kind==='ic'){const ic=state.ics.find(x=>x.id===id);if(ic){setStatus(`${IC_SPECS[ic.type].name}: ${IC_SPECS[ic.type].desc} | تغذیه: ${ic.powered?'متصل ✓':'قطع'}`);return;}}}}const hh=raycaster.intersectObject(holesMesh,false);if(hh.length){const h=state.holes[hh[0].instanceId];handleHoleClick(h.holeId);}}

function findPlacedPart(kind,id){if(kind==='ic'){const x=state.ics.find(v=>v.id===id);return x?{kind,id,anchorHoleId:getIcPinHole(x,1)}:null;}if(kind==='resistor'){const x=state.resistors.find(v=>v.id===id);return x?{kind,id,anchorHoleId:x.holeA}:null;}if(kind==='led'){const x=state.leds.find(v=>v.id===id);return x?{kind,id,anchorHoleId:x.anode}:null;}if(kind==='switch'){const x=state.switches.find(v=>v.id===id);return x?{kind,id,anchorHoleId:x.hole}:null;}if(kind==='wire'){const x=state.wires.find(v=>v.id===id);return x?{kind,id,anchorHoleId:x.from}:null;}if(kind==='psu')return (id==='vcc'&&state.psuVccHole)||(id==='gnd'&&state.psuGndHole)?{kind,id,anchorHoleId:id==='vcc'?state.psuVccHole:state.psuGndHole}:null;return null;}
function findPartAtHole(holeId) {
  for (const ic of state.ics) {
    const pins=IC_SPECS[ic.type]?.pins||14;
    for(let p=1;p<=pins;p++) if(getIcPinHole(ic,p)===holeId) return {kind:'ic',id:ic.id,anchorHoleId:holeId};
  }
  for(const r of state.resistors) if(r.holeA===holeId||r.holeB===holeId) return {kind:'resistor',id:r.id,anchorHoleId:holeId};
  for(const l of state.leds) if(l.anode===holeId||l.cathode===holeId) return {kind:'led',id:l.id,anchorHoleId:holeId};
  for(const sw of state.switches) if(sw.hole===holeId) return {kind:'switch',id:sw.id,anchorHoleId:holeId};
  for(const w of state.wires) if(w.from===holeId||w.to===holeId)return {kind:'wire',id:w.id,anchorHoleId:holeId,endpoint:w.from===holeId?'from':'to'};
  if(state.psuVccHole===holeId)return {kind:'psu',id:'vcc',anchorHoleId:holeId,endpoint:'vcc'};
  if(state.psuGndHole===holeId)return {kind:'psu',id:'gnd',anchorHoleId:holeId,endpoint:'gnd'};
  return null;
}
function holeOffset(fromId,toId) {
  const a=fromId.match(/^([A-J])(\d+)$/),b=toId.match(/^([A-J])(\d+)$/);
  if(!a||!b||!state.holeById.has(fromId)||!state.holeById.has(toId)) return null;
  return {row:b[1].charCodeAt(0)-a[1].charCodeAt(0),col:Number(b[2])-Number(a[2])};
}
function shiftedHole(holeId,offset) {
  const m=holeId.match(/^([A-J])(\d+)$/); if(!m)return null;
  const row=String.fromCharCode(m[1].charCodeAt(0)+offset.row),col=Number(m[2])+offset.col;
  const id=row+col; return state.holeById.has(id)?id:null;
}
function moveSelectedPartTo(targetHole) {
 const sel=state.moveSelection;if(!sel)return;const {kind,id,anchorHoleId,endpoint}=sel;let reason='مقصد انتخاب‌شده معتبر نیست.';
 if(kind==='ic'){
  const ic=state.ics.find(x=>x.id===id),count=IC_SPECS[ic?.type]?.pins||14;let pin=1;for(let p=1;p<=count;p++)if(getIcPinHole(ic,p)===anchorHoleId){pin=p;break;}
  const m=targetHole.match(/^([EF])(\d+)$/),row=pin<=count/2?'F':'E';
  if(ic&&m&&m[1]===row){const start=Number(m[2])-(pin<=count/2?pin-1:count-pin),span=count/2-1,cfg=getBoardConfig();const overlap=state.ics.some(o=>o.id!==id&&!(start+span<o.startCol||start>o.startCol+((IC_SPECS[o.type]?.pins||14)/2-1)));
   if(start>=1&&start+span<=cfg.cols&&!overlap){recordHistory(()=>{ic.startCol=start;state.moveSelection=null;updateSimulation();});setStatus('آی‌سی منتقل شد.');return;}reason='فضای مقصد کافی نیست یا با آی‌سی دیگری تداخل دارد.';
  }else reason='مقصد آی‌سی باید در ردیف متناظر پایهٔ انتخاب‌شده باشد.';
 }else if(kind==='switch'){
  const sw=state.switches.find(x=>x.id===id);if(sw&&state.holeById.has(targetHole)&&!state.switches.some(x=>x.id!==id&&x.hole===targetHole)){recordHistory(()=>{sw.hole=targetHole;state.moveSelection=null;updateSimulation();});setStatus('کلید ورودی منطقی منتقل شد.');return;}reason='سوراخ مقصد معتبر نیست یا کلید دیگری آنجاست.';
 }else if(kind==='wire'){
  const w=state.wires.find(x=>x.id===id);if(w&&endpoint&&state.holeById.has(targetHole)&&targetHole!==(endpoint==='from'?w.to:w.from)){recordHistory(()=>{w[endpoint]=targetHole;state.moveSelection=null;updateSimulation();});setStatus('فقط سر انتخاب‌شدهٔ سیم منتقل شد؛ سر دیگر ثابت ماند.');return;}reason='سر سیم نمی‌تواند روی سر دیگر خودش قرار بگیرد.';
 }else if(kind==='psu'){
  const key=endpoint==='vcc'?'psuVccHole':endpoint==='gnd'?'psuGndHole':null;if(key&&state[key]&&state.holeById.has(targetHole)){recordHistory(()=>{state[key]=targetHole;state.moveSelection=null;updateSimulation();});setStatus('سر متصل به برد منبع تغذیه منتقل شد؛ سمت منبع ثابت ماند.');return;}reason='فقط سر متصل به برد قابل جابه‌جایی است.';
 }else if((kind==='resistor'||kind==='led')&&state.holeById.has(targetHole)){
  const item=(kind==='resistor'?state.resistors:state.leds).find(x=>x.id===id),ka=kind==='resistor'?'holeA':'anode',kb=kind==='resistor'?'holeB':'cathode';const selected=item?.[ka]===anchorHoleId?ka:item?.[kb]===anchorHoleId?kb:null;
  if(item&&selected&&targetHole!==item[selected===ka?kb:ka]){recordHistory(()=>{item[selected]=targetHole;state.moveSelection=null;updateSimulation();});setStatus(kind==='resistor'?'سر انتخاب‌شدهٔ مقاومت منتقل شد؛ سر دیگر ثابت ماند.':'پایهٔ انتخاب‌شدهٔ LED منتقل شد؛ پایهٔ دیگر ثابت ماند.');return;}reason='مقصد باید سوراخی متفاوت از سر دیگر قطعه باشد.';
 }
 setStatus(reason+' انتخاب فعلی حفظ شد؛ مقصد دیگری انتخاب کنید.');
}
function handleHoleClick(holeId) {
  if (state.activeTool === 'move' || state.moveSelection?.implicit) { handleHoleClickRaw(holeId); return; }
  recordHistory(() => handleHoleClickRaw(holeId));
}

function handleHoleClickRaw(holeId) {
  if (state.moveSelection?.implicit) {
    const selection=state.moveSelection;
    if(selection.kind==='switch'&&selection.switchValueBeforeClick!==null&&selection.switchValueBeforeClick!==undefined){
      const sw=state.switches.find(x=>x.id===selection.id);
      if(sw)sw.value=selection.switchValueBeforeClick;
    }
    moveSelectedPartTo(holeId);
    if(state.moveSelection===selection&&selection.kind==='switch')updateSimulation();
    return;
  }
  if (state.activeTool === 'move') {
    if (state.moveSelection) {
      moveSelectedPartTo(holeId);
      return;
    }
    const part = findPartAtHole(holeId);
    if (part) {
      state.moveSelection = part;
      setStatus('قطعه انتخاب شد. حالا روی سوراخ مقصد کلیک کنید تا قطعه به آنجا منتقل شود.');
    } else {
      setStatus('ابتدا روی یکی از پایه‌ها یا بدنه قطعه موردنظر کلیک کنید تا انتخاب شود.');
    }
    return;
  }

  // 1. PSU Alligator Clips
  if (state.pendingPsuTerminal) {
    if (state.pendingPsuTerminal === 'vcc') {
      state.psuVccHole = holeId;
      setStatus(`گیره سوسماری قرمز (+VCC) به ${holeId} متصل شد.`);
    } else {
      state.psuGndHole = holeId;
      setStatus(`گیره سوسماری مشکی (GND) به ${holeId} متصل شد.`);
    }
    state.pendingPsuTerminal = null;
    updatePsuTerminalButtons();
    updateSimulation();
    return;
  }

  // 2. Logic Input Switch
  if (state.activeTool === 'switch') {
    const existing = state.switches.find(s => s.hole === holeId);
    if (existing) {
      existing.value = existing.value === 1 ? 0 : 1;
    } else {
      state.switches.push({ id: nextId('sw'), hole: holeId, value: 0 });
      setStatus(`کلید سه‌بعدی روی ${holeId} نصب شد. برای تغییر 0/1 رویش کلیک کنید.`);
    }
    updateSimulation();
    return;
  }

  // 3. 14-pin or 16-pin DIP IC
  if (state.activeTool === 'ic') {
    const match = holeId.match(/^([A-J])(\d+)$/);
    if (!match) {
      setStatus('آی‌سی فقط روی ردیف‌های میانی (E یا F) قابل نصب است.');
      return;
    }
    const startCol = parseInt(match[2], 10);
    const spec = IC_SPECS[state.icType];
    const pinCount = spec.pins || 14;
    const spanCols = (pinCount / 2) - 1;
    const cfg = getBoardConfig();
    if (startCol + spanCols > cfg.cols) {
      setStatus(`فضای کافی در سمت راست برای نصب آی‌سی ${pinCount} پایه وجود ندارد.`);
      return;
    }
    const overlap = state.ics.some(ic => {
      const otherSpan = ((IC_SPECS[ic.type]?.pins || 14) / 2) - 1;
      return !(startCol + spanCols < ic.startCol || startCol > ic.startCol + otherSpan);
    });
    if (overlap) {
      setStatus('این محل با یک آی‌سی دیگر تداخل دارد.');
      return;
    }
    state.ics.push({ id: nextId('ic'), type: state.icType, startCol });
    setStatus(`آی‌سی سه‌بعدی ${spec.name} از ستون ${startCol} تا ${startCol + spanCols} نصب شد.`);
    updateSimulation();
    return;
  }

  // 4. Two-Hole Tools: Wire, LED, Resistor
  if (['wire', 'led', 'resistor'].includes(state.activeTool)) {
    if (!state.pendingStartHole) {
      state.pendingStartHole = holeId;
      const label = state.activeTool === 'led' ? 'آند (+)' : 'نقطه اول';
      setStatus(`${label} انتخاب شد (${holeId}). حالا نقطه دوم را کلیک کنید.`);
      updateHoleColors();
      return;
    }

    const startHole = state.pendingStartHole;
    state.pendingStartHole = null;

    if (startHole === holeId) {
      setStatus('نقطه شروع و پایان نمی‌توانند یکسان باشند.');
      updateHoleColors();
      return;
    }

    if (state.activeTool === 'wire') {
      state.wires.push({ id: nextId('w'), from: startHole, to: holeId, color: state.wireColor });
      setStatus(`سیم رابط سه‌بعدی بین ${startHole} و ${holeId} وصل شد.`);
    } else if (state.activeTool === 'led') {
      state.leds.push({ id: nextId('led'), anode: startHole, cathode: holeId, color: state.ledColor });
      setStatus(`ال‌ای‌دی سه‌بعدی نصب شد: آند (+) روی ${startHole} و کاتد (−) روی ${holeId}.`);
    } else if (state.activeTool === 'resistor') {
      state.resistors.push({ id: nextId('res'), holeA: startHole, holeB: holeId, specIdx: state.resistorIdx });
      setStatus(`مقاومت سه‌بعدی ${RESISTOR_TYPES[state.resistorIdx].label} بین ${startHole} و ${holeId} نصب شد.`);
    }
    updateSimulation();
  }
}

// ============================================================
// Undo / redo for board edits (snapshot of placed parts and wires)
// ============================================================
const HISTORY_KEYS = ['wires', 'switches', 'leds', 'resistors', 'ics', 'psuVccHole', 'psuGndHole', 'psuOn', 'psuVoltage'];
const undoStack = [];
const redoStack = [];
const snapshotBoard = () => JSON.stringify(HISTORY_KEYS.reduce((o, k) => { o[k] = state[k]; return o; }, {}));
function restoreBoard(snap) {
  const data = JSON.parse(snap);
  HISTORY_KEYS.forEach(k => { state[k] = data[k]; });
  state.pendingStartHole = null;
  state.pendingPsuTerminal = null;
  state.moveSelection = null;
}
function refreshBoardUI() {
  render3DComponents();
  updateSimulation();
  updatePsuDisplay();
  updatePsuTerminalButtons();
  updateUndoButtons();
}
function updateUndoButtons() {
  const u = document.getElementById('logicUndoBtn');
  const r = document.getElementById('logicRedoBtn');
  if (u) u.disabled = undoStack.length === 0;
  if (r) r.disabled = redoStack.length === 0;
}
// Runs an edit and records one undo step only if the board actually changed.
function recordHistory(mutator) {
  const before = snapshotBoard();
  const result = mutator();
  if (snapshotBoard() !== before) {
    undoStack.push(before);
    if (undoStack.length > 100) undoStack.shift();
    redoStack.length = 0;
  }
  updateUndoButtons();
  return result;
}
function undoBoard() {
  if (!undoStack.length) return;
  redoStack.push(snapshotBoard());
  restoreBoard(undoStack.pop());
  refreshBoardUI();
}
function redoBoard() {
  if (!redoStack.length) return;
  undoStack.push(snapshotBoard());
  restoreBoard(redoStack.pop());
  refreshBoardUI();
}

function clearBoardData() {
  state.wires = [];
  state.switches = [];
  state.leds = [];
  state.resistors = [];
  state.ics = [];
  state.psuVccHole = null;
  state.psuGndHole = null;
  state.pendingStartHole = null;
  state.moveSelection = null;
}

// ============================================================
// Digital Logic Simulation Engine
// ============================================================
function getIcPinHole(ic, pin) {
  const pinCount = IC_SPECS[ic.type]?.pins || 14;
  const half = pinCount / 2;
  if (pin >= 1 && pin <= half) return `F${ic.startCol + (pin - 1)}`;
  return `E${ic.startCol + (pinCount - pin)}`;
}

function buildConnectedGroups() {
  const parent = new Map();
  const find = (x) => {
    if (!parent.has(x)) parent.set(x, x);
    if (parent.get(x) !== x) parent.set(x, find(parent.get(x)));
    return parent.get(x);
  };
  const union = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };

  state.holes.forEach(h => find(h.netId));
  state.wires.forEach(w => {
    const h1 = state.holeById.get(w.from);
    const h2 = state.holeById.get(w.to);
    if (h1 && h2) union(h1.netId, h2.netId);
  });
  state.resistors.forEach(r => {
    const h1 = state.holeById.get(r.holeA);
    const h2 = state.holeById.get(r.holeB);
    if (h1 && h2) union(h1.netId, h2.netId);
  });

  return { find };
}

function evalGate(type, inputs) {
  if (inputs.some(v => v === null)) return null;
  switch (type) {
    case 'NOT':  return inputs[0] === 1 ? 0 : 1;
    case 'BUF':  return inputs[0] === 1 ? 1 : 0;
    case 'AND':  return inputs.every(v => v === 1) ? 1 : 0;
    case 'OR':   return inputs.some(v => v === 1) ? 1 : 0;
    case 'NAND': return inputs.every(v => v === 1) ? 0 : 1;
    case 'NOR':  return inputs.some(v => v === 1) ? 0 : 1;
    case 'XOR':  return (inputs.reduce((s, v) => s + v, 0) % 2 === 1) ? 1 : 0;
    case 'XNOR': return (inputs.reduce((s, v) => s + v, 0) % 2 === 0) ? 1 : 0;
    default: return null;
  }
}

function updateSimulation() {
  if (renderer?.shadowMap) renderer.shadowMap.needsUpdate = true;
  const { find } = buildConnectedGroups();
  const groupState = new Map();
  const alerts = [];

  const setGroup = (holeId, level) => {
    const h = state.holeById.get(holeId);
    if (!h) return;
    const root = find(h.netId);
    const cur = groupState.get(root);
    if (!cur || cur === 'FLOAT') groupState.set(root, level);
  };

  const getGroup = (holeId) => {
    const h = state.holeById.get(holeId);
    if (!h) return 'FLOAT';
    return groupState.get(find(h.netId)) || 'FLOAT';
  };

  const psuActive = state.psuOn && state.psuVoltage >= 3.0;
  if (state.psuOn && state.psuVoltage > 5.5 && state.ics.length > 0) {
    alerts.push('هشدار: ولتاژ منبع تغذیه بالای ۵.۵ ولت است و به آی‌سی‌های TTL آسیب می‌زند!');
  }

  if (psuActive) {
    if (state.psuVccHole) setGroup(state.psuVccHole, 'HIGH');
    if (state.psuGndHole) setGroup(state.psuGndHole, 'LOW');
  }

  state.switches.forEach(sw => {
    setGroup(sw.hole, sw.value === 1 ? 'HIGH' : 'LOW');
  });

  for (let pass = 0; pass < 8; pass++) {
    state.ics.forEach(ic => {
      const spec = IC_SPECS[ic.type];
      const pinCount = spec.pins || 14;
      const vccPin = spec.vccPin || pinCount;
      const gndPin = spec.gndPin || (pinCount / 2);
      const vccHole = getIcPinHole(ic, vccPin);
      const gndHole = getIcPinHole(ic, gndPin);
      const hasPower = psuActive &&
        state.psuVoltage <= 5.5 &&
        getGroup(vccHole) === 'HIGH' &&
        getGroup(gndHole) === 'LOW';

      ic.powered = hasPower;
      ic.burned = state.psuOn && state.psuVoltage > 5.5 &&
        getGroup(vccHole) === 'HIGH' && getGroup(gndHole) === 'LOW';

      if (!hasPower) return;

      IC_SPECS[ic.type].gates.forEach(g => {
        const inVals = g.in.map(p => {
          const st = getGroup(getIcPinHole(ic, p));
          if (st === 'HIGH') return 1;
          if (st === 'LOW') return 0;
          return null;
        });
        const outVal = evalGate(g.type, inVals);
        if (outVal !== null) {
          setGroup(getIcPinHole(ic, g.out), outVal === 1 ? 'HIGH' : 'LOW');
        }
      });
    });
  }

  let ledWithoutResistor = false;
  state.leds.forEach(led => {
    const a = getGroup(led.anode);
    const c = getGroup(led.cathode);
    led.lit = (a === 'HIGH' && c === 'LOW');
    if (led.lit && state.resistors.length === 0) ledWithoutResistor = true;
  });

  if (ledWithoutResistor) {
    alerts.push('توصیه آزمایشگاهی: برای جلوگیری از سوختن LED، یک مقاومت ۲۲۰ یا ۳۳۰ اهم در مسیر آن قرار دهید.');
  }

  state.holeState.clear();
  state.holes.forEach(h => {
    state.holeState.set(h.holeId, getGroup(h.holeId));
  });

  const banner = document.getElementById('alertBanner');
  if (alerts.length > 0) {
    banner.textContent = alerts[0];
    banner.classList.remove('hidden');
  } else {
    banner.classList.add('hidden');
  }

  const cfg = getBoardConfig();
  const compCount = state.ics.length + state.leds.length + state.resistors.length + state.switches.length;
  const boardStats = document.getElementById('boardStats');
  if (boardStats) {
    boardStats.textContent =
      `سوراخ‌ها: ${cfg.totalHoles} | قطعات: ${compCount} | سیم‌ها: ${state.wires.length}`;
  }

  updateHoleColors();
  render3DComponents();
  renderSimOnce();
  window.dispatchEvent(new Event('logiclab:board-updated'));
}

function updateHoleColors() {
  if (!holesMesh) return;
  const hoverNet = state.hoveredHoleId ? state.holeById.get(state.hoveredHoleId)?.netId : null;

  const colDefault = new THREE.Color(0x1a202c);
  const colHover = new THREE.Color(0xfacc15);
  const colStart = new THREE.Color(0xf97316);
  const colHigh = new THREE.Color(0xef4444);
  const colLow = new THREE.Color(0x3b82f6);

  state.holes.forEach((h, i) => {
    let c = colDefault;
    const st = state.holeState.get(h.holeId);
    if (st === 'HIGH') c = colHigh;
    else if (st === 'LOW') c = colLow;
    if (hoverNet && h.netId === hoverNet) c = colHover;
    if (state.pendingStartHole === h.holeId) c = colStart;
    holesMesh.setColorAt(i, c);
  });
  if (holesMesh.instanceColor) holesMesh.instanceColor.needsUpdate = true;
}

// ============================================================
// 3D Component Mesh Builders
// ============================================================
function render3DComponents() {
  while (componentsGroup.children.length > 0) {
    componentsGroup.remove(componentsGroup.children[0]);
  }

  const pinMat = sharedPBRMaterials.metal(0xc7d0d8, { metalness: 0.92, roughness: 0.22, clearcoat: 0.16, envMapIntensity: 1.25 });

  // 1. 3D Jumper Wires
  state.wires.forEach(w => {
    const h1 = state.holeById.get(w.from);
    const h2 = state.holeById.get(w.to);
    if (!h1 || !h2) return;

    const p1 = h1.pos.clone();
    const p2 = h2.pos.clone();
    const dist = p1.distanceTo(p2);
    const arcH = Math.min(2.6, 0.5 + dist * 0.22);
    const mid = p1.clone().add(p2).multiplyScalar(0.5);
    mid.y += arcH;

    const curve = new THREE.CatmullRomCurve3([
      p1.clone().add(new THREE.Vector3(0, 0.05, 0)),
      p1.clone().add(new THREE.Vector3(0, arcH * 0.65, 0)),
      mid,
      p2.clone().add(new THREE.Vector3(0, arcH * 0.65, 0)),
      p2.clone().add(new THREE.Vector3(0, 0.05, 0))
    ]);

    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 24, 0.065, 8, false),
      sharedPBRMaterials.polymer(w.color, { roughness: 0.58, metalness: 0.0, clearcoat: 0.18, clearcoatRoughness: 0.48 })
    );
    tube.castShadow = true;
    tube.userData = { kind: 'wire', id: w.id };
    componentsGroup.add(tube);
  });

  // 2. 3D Alligator Clip Leads from Power Supply
  const drawAlligator = (startPos, holeId, colorHex) => {
    const h = state.holeById.get(holeId);
    if (!h) return;
    const endPos = h.pos.clone();
    const mid = startPos.clone().add(endPos).multiplyScalar(0.5);
    mid.y += 1.8;

    const curve = new THREE.CatmullRomCurve3([startPos, mid, endPos.clone().add(new THREE.Vector3(0, 0.2, 0))]);
    const cable = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 24, 0.075, 8, false),
      sharedPBRMaterials.polymer(colorHex, { roughness: 0.62, metalness: 0.0, clearcoat: 0.12, clearcoatRoughness: 0.55 })
    );
    cable.castShadow = true;
    cable.userData = { kind: 'psu', id: colorHex === 0xef4444 ? 'vcc' : 'gnd', terminal: colorHex === 0xef4444 ? 'vcc' : 'gnd' };
    componentsGroup.add(cable);

    // Metallic alligator jaw
    const clip = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 0.45, 6),
      pinMat
    );
    clip.position.copy(endPos).add(new THREE.Vector3(0, 0.22, 0));
    clip.rotation.x = Math.PI;
    componentsGroup.add(clip);
  };

  if (state.psuVccHole) drawAlligator(psuVccJackPos, state.psuVccHole, 0xef4444);
  if (state.psuGndHole) drawAlligator(psuGndJackPos, state.psuGndHole, 0x1e293b);

  // 3. 3D 14-Pin / 16-Pin DIP ICs
  state.ics.forEach(ic => {
    const pinCount = IC_SPECS[ic.type]?.pins || 14;
    const spanCols = (pinCount / 2) - 1;
    const hLeft = state.holeById.get(`E${ic.startCol}`);
    const hRight = state.holeById.get(`F${ic.startCol + spanCols}`);
    if (!hLeft || !hRight) return;

    const center = hLeft.pos.clone().add(hRight.pos).multiplyScalar(0.5);
    const width = spanCols * PITCH + 0.45;
    const depth = 1.05;
    const height = 0.42;

    const icGroup = new THREE.Group();
    icGroup.userData = { kind: 'ic', id: ic.id, anchorHoleId: getIcPinHole(ic, 1) };

    // IC Epoxy Body with Canvas Label
    const tex = createIcLabelTexture(ic.type);
    const topMat = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.48, metalness: 0.0, clearcoat: 0.2, clearcoatRoughness: 0.38 });
    const sideMat = new THREE.MeshPhysicalMaterial({ color: ic.burned ? 0x450a0a : 0x11161d, roughness: 0.42, metalness: 0.0, clearcoat: 0.24, clearcoatRoughness: 0.34 });
    const icMesh = new THREE.Mesh(
      new RoundedBoxGeometry(width, height, depth, 3, 0.075),
      [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]
    );
    icMesh.position.set(center.x, 0.35, center.z);
    icMesh.castShadow = true;
    icGroup.add(icMesh);

    // Metallic Pins dipping into E & F rows
    const pinGeo = new THREE.BoxGeometry(0.08, 0.38, 0.08);
    for (let p = 1; p <= pinCount; p++) {
      const pHole = state.holeById.get(getIcPinHole(ic, p));
      if (!pHole) continue;
      const pin = new THREE.Mesh(pinGeo, pinMat);
      pin.position.set(pHole.pos.x, 0.18, pHole.pos.z);
      pin.userData.holeId = getIcPinHole(ic, p);
      icGroup.add(pin);
    }

    componentsGroup.add(icGroup);
  });

  // 4. 3D Resistors
  state.resistors.forEach(r => {
    const h1 = state.holeById.get(r.holeA);
    const h2 = state.holeById.get(r.holeB);
    if (!h1 || !h2) return;

    const p1 = h1.pos.clone();
    const p2 = h2.pos.clone();
    const mid = p1.clone().add(p2).multiplyScalar(0.5);
    const resY = 0.42;
    const spec = RESISTOR_TYPES[r.specIdx];

    const resGroup = new THREE.Group();
    resGroup.userData = { kind: 'resistor', id: r.id, anchorHoleId: r.holeA };

    // Leads
    const leadMid = mid.clone(); leadMid.y = resY;
    const leadACurve = new THREE.CatmullRomCurve3([p1.clone(),p1.clone().add(new THREE.Vector3(0,resY,0)),leadMid.clone()]);
    const leadBCurve = new THREE.CatmullRomCurve3([p2.clone(),p2.clone().add(new THREE.Vector3(0,resY,0)),leadMid.clone()]);
    const leadA = new THREE.Mesh(new THREE.TubeGeometry(leadACurve, 8, 0.035, 6, false), pinMat);
    const leadB = new THREE.Mesh(new THREE.TubeGeometry(leadBCurve, 8, 0.035, 6, false), pinMat);
    leadA.userData = { holeId: r.holeA, endpoint: 'a' }; leadB.userData = { holeId: r.holeB, endpoint: 'b' };
    resGroup.add(leadA,leadB);

    // Ceramic Body
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.14, 0.54, 4, 16),
      sharedPBRMaterials.ceramic(0xe7cfa8, { roughness: 0.34, metalness: 0.0, clearcoat: 0.16, clearcoatRoughness: 0.3 })
    );
    body.position.set(mid.x, resY, mid.z);
    const dir = p2.clone().sub(p1).normalize();
    body.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    body.castShadow = true;
    resGroup.add(body);

    // Color Bands
    spec.bands.forEach((bColor, idx) => {
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.146, 0.146, 0.07, 16),
        sharedPBRMaterials.standard(bColor)
      );
      const offset = (idx - 1.5) * 0.17;
      band.position.copy(body.position).add(dir.clone().multiplyScalar(offset));
      band.quaternion.copy(body.quaternion);
      resGroup.add(band);
    });

    componentsGroup.add(resGroup);
  });

  // 5. 3D LEDs
  state.leds.forEach(led => {
    const h1 = state.holeById.get(led.anode);
    const h2 = state.holeById.get(led.cathode);
    if (!h1 || !h2) return;

    const mid = h1.pos.clone().add(h2.pos).multiplyScalar(0.5);
    const ledGroup = new THREE.Group();
    ledGroup.userData = { kind: 'led', id: led.id, anchorHoleId: led.anode };

    // Legs
    [h1.pos, h2.pos].forEach((p, legIndex) => {
      const legCurve = new THREE.CatmullRomCurve3([
        p.clone(),
        p.clone().add(new THREE.Vector3(0, 0.35, 0)),
        new THREE.Vector3(mid.x, 0.45, mid.z)
      ]);
      const leg = new THREE.Mesh(new THREE.TubeGeometry(legCurve, 8, 0.03, 6, false), pinMat);
      leg.userData = { holeId: legIndex === 0 ? led.anode : led.cathode, endpoint: legIndex === 0 ? 'anode' : 'cathode' };
      ledGroup.add(leg);
    });

    const baseColor = new THREE.Color(led.color);
    const lensMat = new THREE.MeshPhysicalMaterial({
      color: led.lit ? baseColor : 0x64748b,
      emissive: led.lit ? baseColor : 0x000000,
      emissiveIntensity: led.lit ? 2.2 : 0,
      transparent: true,
      opacity: led.lit ? 0.95 : 0.72,
      roughness: 0.18,
      metalness: 0.0,
      clearcoat: 0.8,
      clearcoatRoughness: 0.12,
      envMapIntensity: 0.7
    });

    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.36, 20), lensMat);
    cyl.position.set(mid.x, 0.62, mid.z);
    ledGroup.add(cyl);

    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 12), lensMat);
    dome.position.set(mid.x, 0.8, mid.z);
    ledGroup.add(dome);

    if (led.lit) {
      const glowLight = new THREE.PointLight(baseColor, 2.5, 4.5);
      glowLight.position.set(mid.x, 1.0, mid.z);
      ledGroup.add(glowLight);
    }

    componentsGroup.add(ledGroup);
  });

  // 6. 3D Tactile Logic Input Switches
  state.switches.forEach(sw => {
    const h = state.holeById.get(sw.hole);
    if (!h) return;

    const swGroup = new THREE.Group();
    swGroup.userData = { kind: 'switch', id: sw.id, anchorHoleId: sw.hole };

    const base = new THREE.Mesh(
      new RoundedBoxGeometry(0.46, 0.25, 0.46, 3, 0.055),
      new THREE.MeshPhysicalMaterial({ color: 0x303943, roughness: 0.42, metalness: 0.28, clearcoat: 0.2, clearcoatRoughness: 0.38 })
    );
    base.position.set(h.pos.x, 0.16, h.pos.z);
    base.castShadow = true;
    base.userData.holeId = sw.hole;
    swGroup.add(base);

    const capColor = sw.value === 1 ? 0xef4444 : 0x3b82f6;
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.16, 0.22, 16),
      new THREE.MeshPhysicalMaterial({
        color: capColor,
        emissive: capColor,
        emissiveIntensity: 0.28,
        roughness: 0.3,
        metalness: 0.05,
        clearcoat: 0.45,
        clearcoatRoughness: 0.2
      })
    );
    cap.position.set(h.pos.x, 0.36, h.pos.z);
    cap.userData.holeId = sw.hole;
    swGroup.add(cap);

    componentsGroup.add(swGroup);
  });
}

function createIcLabelTexture(code) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#11161d';
  ctx.fillRect(0, 0, 512, 192);

  // Manufacturer-neutral package marking: no invented brand prefix or logo.
  ctx.fillStyle = '#65717d';
  ctx.beginPath();
  ctx.arc(0, 96, 29, -Math.PI / 2, Math.PI / 2);
  ctx.fill();
  ctx.fillStyle = '#e4e9ed';
  ctx.font = '700 68px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(code, 270, 96);
  ctx.fillStyle = '#cbd5df';
  ctx.beginPath();
  ctx.arc(450, 42, 8, 0, Math.PI * 2);
  ctx.fill();

  return configureTexture(new THREE.CanvasTexture(canvas), renderer);
}

// ============================================================
// Preset Lab Circuits
// ============================================================
function loadPreset(name) {
  recordHistory(() => loadPresetRaw(name));
}

function loadPresetRaw(name) {
  if (state.boardType === '170') {
    state.boardType = '830';
    document.getElementById('breadboardType').value = '830';
    build3DBreadboard();
  }
  clearBoardData();

  state.psuOn = true;
  state.psuVoltage = 5.0;
  updatePsuDisplay();

  // The supply's alligator leads energize the two top power rails.
  state.psuVccHole = 'rail-top-pos-1';
  state.psuGndHole = 'rail-bot-neg-1';

  const addWire = (from, to, color) => {
    state.wires.push({ id: nextId('w'), from, to, color });
  };
  const connectIcPower = (ic, positiveRail, negativeRail) => {
    addWire(getIcPinHole(ic, 14), positiveRail, '#ef4444');
    addWire(getIcPinHole(ic, 7), negativeRail, '#1e293b');
  };
  const addOutputIndicator = (outputHole, color) => {
    const match = outputHole.match(/^([A-J])(\d+)$/);
    if (!match) throw new Error('Invalid preset output pin: ' + outputHole);
    const row = match[1];
    const column = Number(match[2]);
    const resistorEnd = `${row}${column + 8}`;
    const ledCathode = `${row}${column + 10}`;

    // The resistor is directly in series between the IC output and the LED.
    state.resistors.push({
      id: nextId('res'),
      holeA: outputHole,
      holeB: resistorEnd,
      specIdx: 1
    });
    state.leds.push({
      id: nextId('led'),
      anode: resistorEnd,
      cathode: ledCathode,
      color
    });
    addWire(ledCathode, 'rail-bot-neg-12', '#1e293b');
  };

  const singleGatePresets = {
    not_gate:   { ic: '7404', inputs: [{ pin: 1, value: 0 }], output: 2, color: '#22c55e', label: 'NOT' },
    and_gate:   { ic: '7408', inputs: [{ pin: 1, value: 1 }, { pin: 2, value: 1 }], output: 3, color: '#ef4444', label: 'AND' },
    or_gate:    { ic: '7432', inputs: [{ pin: 1, value: 1 }, { pin: 2, value: 0 }], output: 3, color: '#3b82f6', label: 'OR' },
    nand_gate:  { ic: '7400', inputs: [{ pin: 1, value: 1 }, { pin: 2, value: 0 }], output: 3, color: '#eab308', label: 'NAND' },
    nand_4011:  { ic: '4011', inputs: [{ pin: 1, value: 1 }, { pin: 2, value: 0 }], output: 3, color: '#22c55e', label: 'NAND' },
    and_7411:   { ic: '7411', inputs: [{ pin: 1, value: 1 }, { pin: 2, value: 1 }, { pin: 13, value: 1 }], output: 12, color: '#ef4444', label: 'AND' }
  };

  if (name === 'empty') {
    setStatus('برد خالی آماده است. قطعه‌ها را از نوار ابزار اضافه کنید.');
  } else if (name === 'nand_two_level') {
    // NAND(A,B) feeds both inputs of a second NAND, producing AND(A,B).
    const firstIc = { id: nextId('ic'), type: '7400', startCol: 4 };
    const secondIc = { id: nextId('ic'), type: '7400', startCol: 14 };
    state.ics.push(firstIc, secondIc);

    connectIcPower(firstIc, 'rail-top-pos-2', 'rail-bot-neg-2');
    connectIcPower(secondIc, 'rail-top-pos-5', 'rail-bot-neg-5');
    addWire(getIcPinHole(firstIc, 1), 'rail-top-pos-3', '#ef4444');
    addWire(getIcPinHole(firstIc, 2), 'rail-top-pos-4', '#ef4444');
    addWire(getIcPinHole(firstIc, 3), getIcPinHole(secondIc, 1), '#eab308');
    addWire(getIcPinHole(firstIc, 3), getIcPinHole(secondIc, 2), '#eab308');

    const outputHole = getIcPinHole(secondIc, 3);
    const resistorEnd = 'F24';
    const ledCathode = 'F26';
    state.resistors.push({ id: nextId('res'), holeA: outputHole, holeB: resistorEnd, specIdx: 1 });
    state.leds.push({ id: nextId('led'), anode: resistorEnd, cathode: ledCathode, color: '#14b8a6' });
    addWire(ledCathode, 'rail-bot-neg-12', '#1e293b');
    setStatus('مدار دوطبقهٔ NAND با دو آی‌سی 7400 آماده شد؛ ورودی‌ها ثابت و LED خروجی از مسیر مقاومت ۳۳۰ اهم متصل است.');
  } else if (singleGatePresets[name]) {
    const preset = singleGatePresets[name];
    const ic = { id: nextId('ic'), type: preset.ic, startCol: 10 };
    state.ics.push(ic);

    connectIcPower(ic, 'rail-top-pos-2', 'rail-bot-neg-2');
    preset.inputs.forEach((input, index) => {
      const rail = input.value ? `rail-top-pos-${3 + index}` : `rail-bot-neg-${3 + index}`;
      addWire(getIcPinHole(ic, input.pin), rail, input.value ? '#ef4444' : '#1e293b');
    });

    addOutputIndicator(getIcPinHole(ic, preset.output), preset.color);
    setStatus(`مدار گیت ${preset.label} با آی‌سی ${preset.ic} آماده شد؛ ورودی‌ها با سیم به ریل‌های تغذیه متصل‌اند و خروجی از مقاومت ۳۳۰ اهم به یک LED می‌رسد.`);
  }

  updateSimulation();
}
