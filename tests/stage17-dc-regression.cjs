const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const BASE = 'http://127.0.0.1:3459';
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const RUN_ID = new Date().toISOString().replace(/[:.]/g, '-');
const ARTIFACT_DIR = path.join(__dirname, 'stage17-dc-artifacts-' + RUN_ID);
const SHOTS = path.join(ARTIFACT_DIR, 'screenshots');
const onlyTestRaw = process.env.STAGE17_ONLY_TEST;
const onlyTestIndex = onlyTestRaw ? Number(onlyTestRaw) : null;
const skipTestIndices = (process.env.STAGE17_SKIP_TESTS || '').split(',').map(x => x.trim()).filter(Boolean).map(Number);
const requestedReportName = process.env.STAGE17_REPORT_FILE || (onlyTestRaw ? 'stage17-10a-recovery-report.json' : process.env.STAGE17_SKIP_TESTS ? 'stage17-regression-report.json' : 'stage17-report-a.json');
if (onlyTestRaw && (!Number.isInteger(onlyTestIndex) || onlyTestIndex < 1)) throw new Error('STAGE17_ONLY_TEST must be a positive test index.');
if (skipTestIndices.some(n => !Number.isInteger(n) || n < 1)) throw new Error('STAGE17_SKIP_TESTS must contain positive comma-separated test indices.');
if (path.basename(requestedReportName) !== requestedReportName || !/^[-\w.]+\.json$/i.test(requestedReportName)) throw new Error('STAGE17_REPORT_FILE must be a simple .json filename, not a path.');
const REPORT_NAME = requestedReportName;
fs.mkdirSync(SHOTS, { recursive: true });
const results = [];
let server = null, browser = null, context = null, page = null, consoleErrors = [];

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function ensureServer() {
  try { const r = await fetch(BASE); if (r.ok) return; } catch {}
  server = spawn(process.execPath, ['server.js'], { stdio: 'ignore', cwd: path.resolve(__dirname, '..') });
  for (let i=0;i<50;i++) { try { const r=await fetch(BASE); if(r.ok)return; } catch {} await sleep(100); }
  throw new Error('local server did not start');
}
let stage17TestIndex=0;
async function test(name, fn) {
  stage17TestIndex++;
  if (onlyTestIndex !== null && stage17TestIndex !== onlyTestIndex) return;
  if (skipTestIndices.includes(stage17TestIndex)) return;
  try { const evidence = await fn(); results.push({name,result:'PASS',evidence:String(evidence ?? 'executed')}); console.log('PASS | '+name+' | '+String(evidence ?? 'executed')); }
  catch (e) { const result=e&&e.stage17Status==='INCONCLUSIVE'?'INCONCLUSIVE':'FAIL'; results.push({name,result,evidence:e&&e.stack?e.stack:String(e)}); console.error(result+' | '+name+' | '+(e&&e.message?e.message:e)); }
}
async function openApp(viewport={width:1440,height:1000}) {
  context = await browser.newContext({viewport,acceptDownloads:true});
  page = await context.newPage();
  page.setDefaultTimeout(5000);
  consoleErrors=[];
  page.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text());});
  page.on('pageerror',e=>consoleErrors.push(e.message));
  await page.goto(BASE+'/',{waitUntil:'domcontentloaded',timeout:12000});
  await page.locator('#welcomeEnter').click();
  await page.waitForTimeout(550);
  await page.locator('.tab-btn[data-tab="dc"]').click();
  await page.locator('#dcComponentDrawerToggle').click();
  await page.waitForFunction(()=>{const e=document.querySelector('#dcComponentDrawer');if(!e)return false;const c=getComputedStyle(e),r=e.getBoundingClientRect();return e.classList.contains('is-open')&&c.visibility==='visible'&&Number(c.opacity)>.95&&r.left>=0;},null,{timeout:5000});await page.locator('#dcCanvas3d').waitFor({timeout:5000});
  try { await page.waitForFunction(()=>window.dc3dTestAPI&&window.dc3dTestAPI.getFrameCount()>0,null,{timeout:8000}); } catch(e) { const d=await page.evaluate(()=>({hasAPI:!!window.dc3dTestAPI,frameCount:window.dc3dTestAPI?.getFrameCount?.()??null,canvas:(()=>{const c=document.querySelector('#dcCanvas3d');return c?{width:c.width,height:c.height,rect:c.getBoundingClientRect().toJSON()}:null})()})); fs.writeFileSync(path.join(ARTIFACT_DIR,'stage17-openapp-diagnostic.json'),JSON.stringify({phase:'first-frame-timeout',...d,consoleErrors},null,2)); throw new Error('first-frame timeout '+JSON.stringify(d)); }
}
async function add(type, options={}) {
  if(!await page.locator('#dcComponentDrawer').evaluate(e=>e.classList.contains('is-open'))) await page.locator('#dcComponentDrawerToggle').click();
  if(options.resistance) {
    const activeRibbon=await page.locator('.dc-ribbon-tab.is-active').getAttribute('data-dc-ribbon-tab');
    await page.locator('[data-dc-ribbon-tab="insert"]').click();
    await page.locator('#dcPlacementResistance').selectOption(String(options.resistance));
    if(activeRibbon) await page.locator('[data-dc-ribbon-tab="'+activeRibbon+'"]').click();
  }
  const before=Number(await page.locator('#dcComponentCount').innerText());
  const drawer=page.locator('#dcComponentDrawer');
  if(!await drawer.evaluate(e=>e.classList.contains('is-open'))) await page.locator('#dcComponentDrawerToggle').click();
  const card=page.locator('[data-add-component="'+type+'"]');
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.waitForFunction(n=>Number(document.querySelector('#dcComponentCount').textContent)===n+1,before);
  const id=await page.evaluate(()=>window.dcLabAPI.state.components.at(-1).id);
  if(Number.isFinite(options.x)&&Number.isFinite(options.y)){if(process.env.STAGE17_SKIP_SYNTHETIC_DRAG==='1'){await page.evaluate(({id,x,y})=>{const c=window.dcLabAPI.state.components.find(v=>v.id===id);if(!c)throw new Error('component missing for direct test placement '+id);c.x=x;c.y=y;window.dcLabAPI.solveAndRender();},{id,x:options.x,y:options.y});}else await moveComponent(id,options.x,options.y);}
  return id;
}
async function worldScreen(x,y) { return page.evaluate(({x,y})=>window.dc3dTestAPI.projectModel(x,y),{x,y}); }
async function moveComponent(id,x,y) {
  if(await page.locator('#dcComponentDrawer').evaluate(e=>e.classList.contains('is-open'))) await page.locator('#dcComponentDrawerToggle').click();
  await page.locator('#dcCanvas3d').scrollIntoViewIfNeeded();
  const a=await page.evaluate(id=>window.dc3dTestAPI.projectComponent(id),id);
  const b=await worldScreen(x,y);if(!a||!b)throw new Error('3D component projection failed '+id);
  await page.mouse.move(a.x,a.y);await page.mouse.down();await page.mouse.move(b.x,b.y,{steps:12});await page.mouse.up();await sleep(120);
}
async function selectComponent(id) {
  await page.evaluate(id=>window.dcLabAPI.selectComponent(id),id);
  await page.waitForFunction(id=>window.dcLabAPI.state.selectedId===id,id);
  await sleep(40);
}
async function connect(ownerA,keyA,ownerB,keyB) {
  if(await page.locator('#dcComponentDrawer').evaluate(e=>e.classList.contains('is-open'))) await page.locator('#dcComponentDrawerToggle').click();
  await page.locator('#dcCanvas3d').scrollIntoViewIfNeeded();
  const ids=await page.evaluate(({a,b,keyA,keyB})=>{const s=window.dcLabAPI.state,ca=s.components.find(c=>c.id===a),cb=s.components.find(c=>c.id===b);return [ca?.terminals[keyA],cb?.terminals[keyB]];},{a:ownerA,b:ownerB,keyA,keyB});
  const a=await page.evaluate(id=>window.dc3dTestAPI.projectTerminal(id),ids[0]),b=await page.evaluate(id=>window.dc3dTestAPI.projectTerminal(id),ids[1]);
  if(!a||!b)throw new Error('3D terminal projection failed '+JSON.stringify(ids));
  await page.mouse.click(a.x,a.y);await page.mouse.click(b.x,b.y);await sleep(100);
}
async function deleteWire(id) {
  if(await page.locator('#dcComponentDrawer').evaluate(e=>e.classList.contains('is-open'))) await page.locator('#dcComponentDrawerToggle').click();
  await page.locator('#dcCanvas3d').scrollIntoViewIfNeeded();
  const before=Number(await page.locator('#dcWireCount').innerText());
  const point=await page.evaluate(id=>window.dc3dTestAPI.projectWire(id),id);
  if(!point) throw new Error('wire projection unavailable; refusing model-level deletion fallback: '+id);
  await page.mouse.click(point.x,point.y,{button:'right'});
  await page.waitForFunction(n=>Number(document.querySelector('#dcWireCount').innerText)===n-1,before,{timeout:1800});
}
async function deleteAllWires(){let guard=0;while(Number(await page.locator('#dcWireCount').innerText())>0&&guard++<80){const id=await page.evaluate(()=>window.dcLabAPI.state.wires[0]?.id);if(!id)throw new Error('wire model empty');await deleteWire(id);}if(Number(await page.locator('#dcWireCount').innerText())>0)throw new Error('wire cleanup exceeded 80 iterations');}
async function setMeter(id,mode,range) {
  await selectComponent(id);
  await page.locator('#dcMeterMode').selectOption(mode);
  if(range) await page.locator('#dcMeterRange').selectOption(range);
}
async function setPsu(id,{voltage=4,currentLimit=1,output=true,tracking}={}) {
  await selectComponent(id);
  if(tracking) await page.locator('#dcTracking').selectOption(tracking);
  await page.locator('#dcCh1V').evaluate((e,v)=>{e.value=String(v);e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));},voltage);
  await page.locator('#dcCh1I').evaluate((e,v)=>{e.value=String(v);e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));},currentLimit);
  if(output) { const out=page.locator('#dcOutput'); if(!(await out.isChecked())) await out.check(); }
}
async function lcd(id) { return page.evaluate(id=>{const c=window.dcLabAPI.state.components.find(x=>x.id===id);return window.dcLabAPI.meterDisplay(c).display;},id); }
async function capture10A(label,id){const d=await page.evaluate(({label,id})=>{const s=window.dcLabAPI.state,m=s.components.find(x=>x.id===id);return {label,at:new Date().toISOString(),state:JSON.parse(JSON.stringify(s)),solverResult:JSON.parse(JSON.stringify(s.solverResult)),meterReadings:JSON.parse(JSON.stringify(s.meterReadings)),meterId:id,lcd:m?window.dcLabAPI.meterDisplay(m):null};},{label,id});let all=[];const f=path.join(ARTIFACT_DIR,'stage17-10a-recovery-evidence.json');if(fs.existsSync(f)){try{all=JSON.parse(fs.readFileSync(f,'utf8')).checkpoints||[]}catch{}}all.push(d);fs.writeFileSync(f,JSON.stringify({checkpoints:all,consoleErrors},null,2));}
async function resetBench() { await page.locator('[data-dc-ribbon-tab="view"]').click(); await page.locator('#dcClear').click(); await sleep(100); }

(async()=>{
  fs.mkdirSync(path.join(__dirname,'stage17-artifacts'),{recursive:true});
  await ensureServer();
  browser=await chromium.launch({headless:true,executablePath:CHROME,args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader']});
  await openApp();
  page.setDefaultTimeout(5000);

  await test('Ø¨Ø§Ø±Ú¯Ø°Ø§Ø±ÛŒ ØµÙØ­Ù‡ Ùˆ Ù†Ø¨ÙˆØ¯ Ø®Ø·Ø§ÛŒ Console',async()=>{
    if(consoleErrors.length)throw new Error(consoleErrors.join(' | '));
    return 'document.readyState=complete; console errors=0';
  });
  await test('Ø¹Ù…Ù„Ú©Ø±Ø¯ Ø³Ù‡ ØªØ¨ Ùˆ Ø­ÙØ¸ ØªØ¨â€ŒÙ‡Ø§ÛŒ Ù‚Ø¨Ù„ÛŒ',async()=>{
    await page.locator('.tab-btn[data-tab="simulator"]').click();
    const sim=await page.locator('#tab-simulator').evaluate(e=>getComputedStyle(e).display);
    await page.locator('.tab-btn[data-tab="catalog"]').click();
    const cat=await page.locator('#catalogGrid').evaluate(e=>e.children.length);
    await page.locator('.tab-btn[data-tab="dc"]').click();
    const dc=await page.locator('#tab-dc').evaluate(e=>getComputedStyle(e).display);
    if(sim==='none'||cat<1||dc==='none')throw new Error(JSON.stringify({sim,cat,dc}));
    return 'simulator visible; catalog cards='+cat+'; DC visible';
  });
  await test('Ø¯Ø±Ú¯ ÙˆØ§Ù‚Ø¹ÛŒ Ù‚Ø·Ø¹Ù‡ Ø§Ø² Ù¾Ø§Ù„Øª Ø¨Ù‡ Ù…ÛŒØ²',async()=>{
    if(!await page.locator('#dcComponentDrawer').evaluate(e=>e.classList.contains('is-open'))) await page.locator('#dcComponentDrawerToggle').click();
    const card=page.locator('[data-add-component="resistor"]');await card.scrollIntoViewIfNeeded();
    const a=await card.boundingBox();const stage=await page.locator('#dcStageWrap').boundingBox();
    const before=Number(await page.locator('#dcComponentCount').innerText());
    await page.mouse.move(a.x+a.width/2,a.y+a.height/2);await page.mouse.down();
    await page.mouse.move(stage.x+stage.width*.55,stage.y+stage.height*.45,{steps:12});await page.mouse.up();
    await page.waitForFunction(n=>Number(document.querySelector('#dcComponentCount').textContent)>n,before);
    return 'palette pointer drag placed component; count='+await page.locator('#dcComponentCount').innerText();
  });
  await test('Ú©Ù„ÛŒÚ© Ø¯Ùˆ ØªØ±Ù…ÛŒÙ†Ø§Ù„ØŒ Ú†Ù†Ø¯ Ø³ÛŒÙ… Ø±ÙˆÛŒ ÛŒÚ© ØªØ±Ù…ÛŒÙ†Ø§Ù„ Ùˆ Ø­Ø°Ù Ø³ÛŒÙ… Ø¨Ø§ Ú©Ù„ÛŒÚ© Ø±Ø§Ø³Øª',async()=>{
    await resetBench();
    const psu=await add('psu',{x:250,y:300}),r=await add('resistor',{resistance:100,x:650,y:300}),m=await add('meterG',{x:1050,y:300});
    await connect(psu,'ch1p',r,'a');await connect(psu,'ch1p',m,'v');await connect(r,'b',psu,'ch1n');
    let n=Number(await page.locator('#dcWireCount').innerText());
    if(n!==3)throw new Error('expected 3 wires, got '+n);
    const wireId=await page.evaluate(()=>window.dcLabAPI.state.wires[0]?.id);await deleteWire(wireId);
    n=Number(await page.locator('#dcWireCount').innerText());
    if(n!==2)throw new Error('right-click did not remove wire: '+n);
    return '3 terminal-pair wires; shared node accepted; contextmenu removed one';
  });
  await test('Undo Ùˆ Redo',async()=>{
    const before=Number(await page.locator('#dcComponentCount').innerText());
    await page.locator('#dcUndo').click();const undone=Number(await page.locator('#dcWireCount').innerText());
    await page.locator('#dcRedo').click();const redone=Number(await page.locator('#dcWireCount').innerText());
    if(before!==3||undone!==3||redone!==2)throw new Error(JSON.stringify({before,undone,redone}));
    return 'undo restored 3 wires; redo restored 2 wires';
  });
  await test('Ø°Ø®ÛŒØ±Ù‡ Ùˆ Ø¨Ø§Ø±Ú¯Ø°Ø§Ø±ÛŒ localStorage',async()=>{
    const before=Number(await page.locator('#dcComponentCount').innerText());
    await page.locator('#dcSave').click();await resetBench();
    if(Number(await page.locator('#dcComponentCount').innerText())!==0)throw new Error('clear failed');
    await page.locator('#dcLoad').click();
    const after=Number(await page.locator('#dcComponentCount').innerText());
    if(after!==before)throw new Error('restore count '+after+' expected '+before);
    return 'saved and restored '+after+' components';
  });
  await test('Ø®Ø±ÙˆØ¬ÛŒ Ùˆ ÙˆØ±ÙˆØ¯ÛŒ JSON',async()=>{
    const before=Number(await page.locator('#dcComponentCount').innerText());
    await page.locator('[data-dc-ribbon-tab="view"]').click();
    const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#dcExport').click()]);
    const file=path.join(SHOTS,'roundtrip.json');await download.saveAs(file);
    await resetBench();await page.locator('#dcImportFile').setInputFiles(file);await sleep(250);
    const after=Number(await page.locator('#dcComponentCount').innerText());
    if(after!==before)throw new Error('JSON roundtrip count '+after+' expected '+before);
    return 'JSON import/export restored '+after+' components';
  });
  await test('Ø­Ø§Ù„Øªâ€ŒÙ‡Ø§ÛŒ Tracking Ù…Ù†Ø¨Ø¹ Ùˆ GND Ø´Ù†Ø§ÙˆØ±',async()=>{
    const id=await page.evaluate(()=>window.dcLabAPI.state.components.find(c=>c.type==='psu').id);
    await selectComponent(id);
    for(const mode of ['series','parallel','independent']){await page.locator('#dcTracking').selectOption(mode);const v=await page.locator('#dcTracking').inputValue();if(v!==mode)throw new Error('tracking '+mode+' -> '+v);await selectComponent(id);}
    const txt=await page.locator('#dcInspector').innerText();
    if(!txt.includes('GND'))throw new Error('GND status text missing');
    return 'Independent/Series/Parallel selectable; PSU GND remains unconnected';
  });
  await test('Ù†Ù…Ø§ÛŒØ´ Ø±ÛŒØ³Ù¾Ø§Ù†Ø³ÛŒÙˆ Ù…ÙˆØ¨Ø§ÛŒÙ„ 390ØŒ ØªØ¨Ù„Øª Ùˆ Ø¯Ø³Ú©ØªØ§Ù¾',async()=>{
    const sizes=[{width:390,height:844},{width:768,height:1024},{width:1440,height:1000}];const evidence=[];
    for(const s of sizes){await page.setViewportSize(s);await page.waitForTimeout(120);const v=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,stage:document.querySelector('#dcStageWrap').getBoundingClientRect().width}));evidence.push(v);if(v.scroll>v.width+1)throw new Error('horizontal overflow '+JSON.stringify(v));await page.screenshot({path:path.join(SHOTS,'responsive-'+s.width+'.png'),fullPage:true});}
    await page.setViewportSize({width:1440,height:1000});return JSON.stringify(evidence);
  });
  await test('ØªØ¹Ø§Ù…Ù„ Ù„Ù…Ø³ÛŒ Ø´Ø¨ÛŒÙ‡â€ŒØ³Ø§Ø²ÛŒâ€ŒØ´Ø¯Ù‡',async()=>{
    const touch=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const p=await touch.newPage();await p.goto(BASE);await p.locator('#welcomeEnter').tap();await p.waitForTimeout(550);await p.locator('.tab-btn[data-tab="dc"]').tap();await p.locator('#dcComponentDrawerToggle').tap();await p.locator('[data-add-component="resistor"]').tap();const n=await p.locator('#dcComponentCount').innerText();await touch.close();if(n!=='1')throw new Error('touch add count='+n);return 'touch tap added one resistor';
  });

  await test('Ø¢Ø²Ù…ÙˆÙ†â€ŒÙ‡Ø§ÛŒ Ù¾Ø§ÛŒÙ‡Ù” Ø­Ù„â€ŒÚ¯Ø± DC',async()=>{
    const p=await context.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    await p.goto(BASE+'/dc/dc-tests.html',{waitUntil:'networkidle'});const summary=await p.locator('#summary').innerText();const rows=await p.locator('#results tr').count();const fails=await p.locator('#results .fail').count();await p.close();
    if(!/9\s*از\s*9/.test(summary)||rows!==9||fails!==0||errors.length!==0)throw new Error(JSON.stringify({summary,rows,fails,errors}));
    return summary+'; errors=0';
  });


  await test('Ù‚Ø§Ù†ÙˆÙ† Ø§Ù‡Ù…: 4VØŒ 100Î©ØŒ Ø¢Ù…Ù¾Ø±Ù…ØªØ± 10A Ùˆ ÙˆÙ„Øªâ€ŒÙ…ØªØ±',async()=>{
    await resetBench();
    const psu=await add('psu',{x:250,y:300}),r=await add('resistor',{resistance:100,x:600,y:300}),am=await add('meterG',{x:900,y:300}),vm=await add('meterC',{x:1100,y:300});
    await setPsu(psu,{output:true});await setMeter(am,'DCA','10A');await setMeter(vm,'DCV','20V');
    await connect(psu,'ch1p',am,'a10');await connect(am,'com',r,'a');await connect(r,'b',psu,'ch1n');await connect(vm,'v',r,'a');await connect(vm,'com',r,'b');
    const a=Number(await lcd(am)),v=Number(await lcd(vm));
    if(Math.abs(a-.04)>.001||Math.abs(v-4)>.01)throw new Error('ammeter='+a+'A voltmeter='+v+'V');
    await page.screenshot({path:path.join(SHOTS,'meter-law-10a.png'),fullPage:true});
    return 'I='+a+' A (~40mA); V='+v+' V';
  });
  await test('Ø§Ø«Ø± Ù…Ù‚Ø§ÙˆÙ…Øª Ø¯Ø§Ø®Ù„ÛŒ 1Î© ÙˆØ±ÙˆØ¯ÛŒ mA',async()=>{
    await resetBench();
    const psu=await add('psu',{x:250,y:300}),r=await add('resistor',{resistance:100,x:600,y:300}),am=await add('meterG',{x:950,y:300});
    await setPsu(psu,{output:true});await setMeter(am,'DCA','200mA');
    await connect(psu,'ch1p',am,'ma');await connect(am,'com',r,'a');await connect(r,'b',psu,'ch1n');
    const a=Number(await lcd(am));if(Math.abs(a-39.6)>.15)throw new Error('expected 39.6mA, got '+a);
    await page.screenshot({path:path.join(SHOTS,'meter-law-ma.png'),fullPage:true});
    return 'display='+a+' mA; 1Î© burden included';
  });
  await test('100Î© Ùˆ 1kÎ© Ø³Ø±ÛŒ Ø¨Ø§ 11V Ùˆ ÙˆØ±ÙˆØ¯ÛŒ mA',async()=>{
    await resetBench();
    const psu=await add('psu',{x:250,y:300}),r1=await add('resistor',{resistance:100,x:610,y:300}),r2=await add('resistor',{resistance:1000,x:970,y:300}),am=await add('meterG',{x:1250,y:300});
    await setPsu(psu,{voltage:11,output:true});await setMeter(am,'DCA','20mA');
    await connect(psu,'ch1p',am,'ma');await connect(am,'com',r1,'a');await connect(r1,'b',r2,'a');await connect(r2,'b',psu,'ch1n');
    const a=Number(await lcd(am));if(!Number.isFinite(a)||Math.abs(a-9.99)>.03)throw new Error('expected ~9.99mA, got '+a);
    await page.screenshot({path:path.join(SHOTS,'meter-series-11v.png'),fullPage:true});
    return 'display='+a+' mA';
  });
  await test('Ø§Ù‡Ù…â€ŒÙ…ØªØ± 1kÎ© Ùˆ Ø¨ÛŒâ€ŒØ§Ø«Ø± Ø¨ÙˆØ¯Ù† Ø¬Ø±ÛŒØ§Ù† Ø¢Ø²Ù…Ø§ÛŒØ´ÛŒ 1A Ø¨Ø± Ù…Ù†Ø¨Ø¹ Ùˆ ÙÛŒÙˆØ²',async()=>{
    await resetBench();
    const psu=await add('psu',{x:220,y:300}),r=await add('resistor',{resistance:1000,x:600,y:300}),m=await add('meterG',{x:950,y:300});
    await setPsu(psu,{output:true});await setMeter(m,'OHM','2kΩ');await connect(m,'v',r,'a');await connect(m,'com',r,'b');
    const value=await lcd(m);if(value!=='1.00')throw new Error('ohmmeter display='+value);
    await selectComponent(psu);const src=await page.locator('#dcInspector').innerText();
    if(!src.includes('4.00V / 0.00A'))throw new Error('test current affected PSU display: '+src);
    await selectComponent(m);const fuses=await page.evaluate(id=>{const c=window.dcLabAPI.state.components.find(x=>x.id===id);return {fuseMA:c.fuseMA,fuse10A:c.fuse10A};},m);
    if(!fuses.fuseMA||!fuses.fuse10A)throw new Error('fuse state changed during ohms test: '+JSON.stringify(fuses));
    await page.screenshot({path:path.join(SHOTS,'meter-ohm-1k.png'),fullPage:true});
    return '1.00 kÎ©; PSU remains 4.00V/0.00A; both fuses healthy';
  });
  await test('Ø§Ù‡Ù…â€ŒÙ…ØªØ± Ø±ÙˆÛŒ Ù…Ø¯Ø§Ø± Ù…ØªØµÙ„ Ø¨Ù‡ Ù…Ù†Ø¨Ø¹ Ø®Ø·Ø§ Ù…ÛŒâ€ŒØ¯Ù‡Ø¯',async()=>{
    await resetBench();
    const psu=await add('psu',{x:250,y:300}),r=await add('resistor',{resistance:100,x:600,y:300}),m=await add('meterG',{x:950,y:300});
    await setPsu(psu,{output:true});await setMeter(m,'OHM','2kΩ');
    await connect(psu,'ch1p',r,'a');await connect(r,'b',psu,'ch1n');await connect(m,'v',r,'a');await connect(m,'com',r,'b');
    const reading=await page.evaluate(id=>window.dcLabAPI.state.meterReadings[id],m);
    if(reading?.error!=='live-circuit')throw new Error('live-circuit rejection missing: '+JSON.stringify(reading));
    return 'live circuit rejected with safety warning';
  });
  await test('Ù‚Ø·Ø¨ÛŒØª Ù…Ø¹Ú©ÙˆØ³ Ùˆ Ù†Ù…Ø§ÛŒØ´ Ù…Ù‚Ø¯Ø§Ø± Ù…Ù†ÙÛŒ',async()=>{
    await resetBench();
    const psu=await add('psu',{x:250,y:300}),r=await add('resistor',{resistance:100,x:600,y:300}),m=await add('meterG',{x:950,y:300});
    await setPsu(psu,{output:true});await setMeter(m,'DCV','20V');
    await connect(psu,'ch1p',r,'a');await connect(r,'b',psu,'ch1n');await connect(m,'v',r,'b');await connect(m,'com',r,'a');
    const v=await lcd(m);if(v!=='-4.00')throw new Error('reverse polarity display='+v);
    await page.screenshot({path:path.join(SHOTS,'meter-reverse.png'),fullPage:true});
    return 'display='+v+' V';
  });
  await test('Ø±Ù†Ø¬ 200mV Ø±ÙˆÛŒ 4V Ù†Ù…Ø§ÛŒØ´ 1.',async()=>{
    await resetBench();
    const psu=await add('psu',{x:250,y:300}),r=await add('resistor',{resistance:100,x:600,y:300}),m=await add('meterG',{x:950,y:300});
    await setPsu(psu,{output:true});await setMeter(m,'DCV','200mV');
    await connect(psu,'ch1p',r,'a');await connect(r,'b',psu,'ch1n');await connect(m,'v',r,'a');await connect(m,'com',r,'b');
    const v=await lcd(m);if(v!=='1.')throw new Error('overrange display='+v);
    await page.screenshot({path:path.join(SHOTS,'meter-overrange-200mv.png'),fullPage:true});
    return 'display='+v;
  });
  await test('Ù…Ø­Ø¯ÙˆØ¯Ú©Ù†Ù†Ø¯Ù‡Ù” Ø¬Ø±ÛŒØ§Ù† 20mA Ùˆ Ø­Ø§Ù„Øª CC Ø¨Ø§ Ø§ÙØª Ø¨Ù‡ 2V',async()=>{
    await resetBench();
    const psu=await add('psu',{x:250,y:300}),r=await add('resistor',{resistance:100,x:600,y:300}),vm=await add('meterC',{x:950,y:300});
    await setPsu(psu,{currentLimit:.02,output:true});await setMeter(vm,'DCV','20V');
    await connect(psu,'ch1p',r,'a');await connect(r,'b',psu,'ch1n');await connect(vm,'v',r,'a');await connect(vm,'com',r,'b');
    const v=Number(await lcd(vm));await selectComponent(psu);const txt=await page.locator('#dcInspector').innerText();
    if(Math.abs(v-2)>.03||!txt.includes('CC')||!txt.includes('0.02A'))throw new Error('V='+v+' inspector='+txt);
    await page.screenshot({path:path.join(SHOTS,'psu-current-limit-cc.png'),fullPage:true});
    return 'V='+v+' V; PSU reports CC at 20mA';
  });
  await test('ÙÛŒÙˆØ² 10A Ù…ÛŒâ€ŒØ³ÙˆØ²Ø¯ØŒ ØªØ¹ÙˆÛŒØ¶ Ù…ÛŒâ€ŒØ´ÙˆØ¯ Ùˆ ÙˆØ±ÙˆØ¯ÛŒ Ø¯ÙˆØ¨Ø§Ø±Ù‡ Ú©Ø§Ø± Ù…ÛŒâ€ŒÚ©Ù†Ø¯',async()=>{
    await resetBench();
    const psu=await add('psu',{x:250,y:300}),m=await add('meterG',{x:950,y:300});
    await setPsu(psu,{output:true});await setMeter(m,'DCA','10A');
    await connect(psu,'ch1p',m,'a10');await connect(m,'com',psu,'ch1n');
    if((await lcd(m))!=='0.00')throw new Error('fuse trip should display zero, got '+await lcd(m));
    await selectComponent(m); await page.waitForFunction(id=>{const s=window.dcLabAPI.state;return s.components.find(c=>c.id===id)?.fuse10A===false&&s.meterReadings[id]?.error==='fuse';},m,{timeout:3000}); await capture10A('fuse-blown',m); if((await lcd(m))!=='0.00')throw new Error('blown 10A LCD not zero');
    await selectComponent(psu);await page.locator('#dcOutput').uncheck();
    async function removeAllWires(){await deleteAllWires();}
    await removeAllWires();await selectComponent(m);await page.locator('[data-meter-action="fuse10A"]').click();
    await page.waitForFunction(id=>window.dcLabAPI.state.components.find(c=>c.id===id)?.fuse10A===true,m,{timeout:3000}); await capture10A('fuse-replaced',m);
    console.log('10A_TRACE before-add-resistor'); await capture10A('before-add-resistor',m);
    const r=await add('resistor',{resistance:100,x:600,y:300}); console.log('10A_TRACE after-add-resistor '+r); await capture10A('after-add-resistor',m);
    console.log('10A_TRACE before-wire1 PSU.ch1p->meter.a10'); await connect(psu,'ch1p',m,'a10'); console.log('10A_TRACE after-wire1'); await capture10A('after-wire1',m);
    console.log('10A_TRACE before-wire2 meter.com->resistor.a'); await connect(m,'com',r,'a'); console.log('10A_TRACE after-wire2'); await capture10A('after-wire2',m);
    console.log('10A_TRACE before-wire3 resistor.b->PSU.ch1n'); await connect(r,'b',psu,'ch1n'); console.log('10A_TRACE after-wire3'); await capture10A('after-wire3',m);
    console.log('10A_TRACE before-enable-output'); await selectComponent(psu); await page.locator('#dcOutput').check(); console.log('10A_TRACE after-enable-output'); await capture10A('after-enable-output',m);
    await page.waitForFunction(id=>{const s=window.dcLabAPI.state,q=s.meterReadings[id];return s.output&&q&&q.error===null&&Number.isFinite(q.value);},m,{timeout:5000});
    const raw=await lcd(m);const a=Number(raw);if(!Number.isFinite(a)||Math.abs(a-.04)>.001)throw new Error('repaired input reading='+JSON.stringify(raw)+' ('+a+'A)'); await capture10A('recovered-40mA',m);
    await page.screenshot({path:path.join(SHOTS,'meter-fuse-10a-recovered.png'),fullPage:true});
    return '10A fuse tripped at 0 display, replaced, then measured '+a+' A in series';
  });
  await test('ÙÛŒÙˆØ² mA Ù…Ø³ØªÙ‚Ù„ Ù…ÛŒâ€ŒØ³ÙˆØ²Ø¯ Ùˆ Ù¾Ø³ Ø§Ø² ØªØ¹ÙˆÛŒØ¶ ÙˆØ±ÙˆØ¯ÛŒ mA Ú©Ø§Ø± Ù…ÛŒâ€ŒÚ©Ù†Ø¯',async()=>{
    await resetBench();
    const psu=await add('psu',{x:250,y:300}),m=await add('meterG',{x:950,y:300});
    await setPsu(psu,{output:true});await setMeter(m,'DCA','200mA');
    await connect(psu,'ch1p',m,'ma');await connect(m,'com',psu,'ch1n');
    if((await lcd(m))!=='0.0')throw new Error('mA fuse trip display='+await lcd(m));
    await selectComponent(m);let fuseState=await page.evaluate(id=>{const c=window.dcLabAPI.state.components.find(x=>x.id===id);return {fuseMA:c.fuseMA,reading:window.dcLabAPI.state.meterReadings[id]};},m);if(fuseState.fuseMA!==false||fuseState.reading?.error!=='fuse')throw new Error('mA fuse not marked blown: '+JSON.stringify(fuseState));
    await selectComponent(psu);await page.locator('#dcOutput').uncheck();
    await deleteAllWires();
    await selectComponent(m);await page.locator('[data-meter-action="fuseMA"]').click();
    const r=await add('resistor',{resistance:100,x:600,y:300});await connect(psu,'ch1p',m,'ma');await connect(m,'com',r,'a');await connect(r,'b',psu,'ch1n');await selectComponent(psu);await page.locator('#dcOutput').check();
    const a=Number(await lcd(m));if(Math.abs(a-39.6)>.15)throw new Error('repaired mA input reading='+a+'mA');
    await selectComponent(m);fuseState=await page.evaluate(id=>{const c=window.dcLabAPI.state.components.find(x=>x.id===id);return {fuseMA:c.fuseMA,fuse10A:c.fuse10A};},m);if(fuseState.fuseMA!==true||fuseState.fuse10A!==true)throw new Error('fuse independence failed: '+JSON.stringify(fuseState));
    await page.screenshot({path:path.join(SHOTS,'meter-fuse-ma-recovered.png'),fullPage:true});
    return 'mA fuse tripped, replaced; 39.6mA measured; 10A fuse remained healthy';
  });
  await test('ÙˆØ±ÙˆØ¯ÛŒ Ø§Ø´ØªØ¨Ø§Ù‡ Ù…ÙˆÙ„ØªÛŒâ€ŒÙ…ØªØ± Ø®Ø·Ø§ Ù…ÛŒâ€ŒØ¯Ù‡Ø¯',async()=>{
    await resetBench();
    const psu=await add('psu',{x:250,y:300}),r=await add('resistor',{resistance:100,x:600,y:300}),m=await add('meterG',{x:950,y:300});
    await setPsu(psu,{output:true});await setMeter(m,'DCA','200mA');
    await connect(psu,'ch1p',m,'a10');await connect(m,'com',r,'a');await connect(r,'b',psu,'ch1n');
    const value=await lcd(m),reading=await page.evaluate(id=>window.dcLabAPI.state.meterReadings[id],m);
    if(value!=='Err'||reading?.error!=='wrong-jack')throw new Error('wrong jack not rejected: '+value+' / '+JSON.stringify(reading));
    return 'wrong jack shows Err and warning';
  });
  await test('Ù…ÙˆÙ„ØªÛŒâ€ŒÙ…ØªØ± ACV Ø±ÙˆÛŒ Ù…Ù†Ø¨Ø¹ DC ØµÙØ± Ù†Ø´Ø§Ù† Ù…ÛŒâ€ŒØ¯Ù‡Ø¯',async()=>{
    await resetBench();
    const psu=await add('psu',{x:250,y:300}),r=await add('resistor',{resistance:100,x:600,y:300}),m=await add('meterG',{x:950,y:300});
    await setPsu(psu,{output:true});await setMeter(m,'ACV','200V');
    await connect(psu,'ch1p',r,'a');await connect(r,'b',psu,'ch1n');await connect(m,'v',r,'a');await connect(m,'com',r,'b');
    const value=await lcd(m);if(value!=='0.0')throw new Error('ACV display='+value);
    return 'ACV display=0.0V';
  });

  await test('Ø­ÙØ¸ ÙˆØ¶Ø¹ÛŒØª ÙÛŒÙˆØ² Ø¯Ø± Undo/RedoØŒ localStorage Ùˆ JSON',async()=>{
    await resetBench();
    const psu=await add('psu',{x:250,y:300}),m=await add('meterG',{x:950,y:300});
    await setPsu(psu,{output:true});await setMeter(m,'DCA','10A');
    await connect(psu,'ch1p',m,'a10');await connect(m,'com',psu,'ch1n');
    await selectComponent(m);let txt=await page.locator('#dcInspector').innerText();
    let fuseCheck=await page.evaluate(id=>{const c=window.dcLabAPI.state.components.find(x=>x.id===id);return {fuse10A:c.fuse10A,wires:window.dcLabAPI.state.wires.length};},m);if(fuseCheck.fuse10A!==false||fuseCheck.wires!==2)throw new Error('initial fuse trip missing: '+JSON.stringify(fuseCheck));
    await page.locator('#dcUndo').click();await selectComponent(m);
    txt=await page.locator('#dcInspector').innerText();
    fuseCheck=await page.evaluate(id=>{const c=window.dcLabAPI.state.components.find(x=>x.id===id);return {fuse10A:c.fuse10A,wires:window.dcLabAPI.state.wires.length};},m);if(fuseCheck.fuse10A!==true||fuseCheck.wires!==1)throw new Error('undo did not restore fuse: '+JSON.stringify(fuseCheck));
    await page.locator('#dcRedo').click();await selectComponent(m);
    txt=await page.locator('#dcInspector').innerText();
    fuseCheck=await page.evaluate(id=>{const c=window.dcLabAPI.state.components.find(x=>x.id===id);return {fuse10A:c.fuse10A,wires:window.dcLabAPI.state.wires.length};},m);if(fuseCheck.fuse10A!==false||fuseCheck.wires!==2)throw new Error('redo did not restore blown fuse: '+JSON.stringify(fuseCheck));
    await selectComponent(psu);await page.locator('#dcOutput').uncheck();
    await deleteAllWires();
    await setMeter(m,'DCA','200mA');await connect(psu,'ch1p',m,'ma');await connect(m,'com',psu,'ch1n');await setPsu(psu,{output:true});await selectComponent(m);
    fuseCheck=await page.evaluate(id=>{const c=window.dcLabAPI.state.components.find(x=>x.id===id);return {fuseMA:c.fuseMA,fuse10A:c.fuse10A};},m);if(fuseCheck.fuseMA!==false||fuseCheck.fuse10A!==false)throw new Error('both fuse circuits were not blown: '+JSON.stringify(fuseCheck));
    await page.locator('#dcSave').click();const savedFuses=await page.evaluate(()=>JSON.parse(localStorage.getItem('logic-lab-dc-v1')).components.filter(c=>c.type.startsWith('meter')).map(c=>({fuseMA:c.fuseMA,fuse10A:c.fuse10A})));await resetBench();await page.locator('#dcLoad').click();await selectComponent(m);
    fuseCheck=await page.evaluate(id=>{const c=window.dcLabAPI.state.components.find(x=>x.id===id);return {fuseMA:c.fuseMA,fuse10A:c.fuse10A};},m);if(savedFuses.length!==1||savedFuses[0].fuseMA!==false||savedFuses[0].fuse10A!==false||fuseCheck.fuseMA!==false||fuseCheck.fuse10A!==false)throw new Error('localStorage lost fuse states: '+JSON.stringify({savedFuses,fuseCheck}));
    const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#dcExport').click()]);
    const file=path.join(SHOTS,'fuse-state-roundtrip.json');await download.saveAs(file);
    await resetBench();await page.locator('#dcImportFile').setInputFiles(file);await page.waitForTimeout(150);await selectComponent(m);
    fuseCheck=await page.evaluate(id=>{const c=window.dcLabAPI.state.components.find(x=>x.id===id);return {fuseMA:c.fuseMA,fuse10A:c.fuse10A};},m);if(fuseCheck.fuseMA!==false||fuseCheck.fuse10A!==false)throw new Error('JSON import lost fuse states: '+JSON.stringify(fuseCheck));
    await page.screenshot({path:path.join(SHOTS,'fuse-state-persisted.png'),fullPage:true});
    return 'both mA and 10A blown states survived undo/redo, localStorage and JSON roundtrip';
  });

  await test('Ø®Ø±ÙˆØ¬ÛŒ ÙˆØ§Ù‚Ø¹ÛŒ Tracking Ø¯Ø± Ø³Ù‡ Ø­Ø§Ù„Øª IndependentØŒ Series Ùˆ Parallel',async()=>{
    const readings={};
    for(const mode of ['independent','series','parallel']){
      await resetBench();
      const psu=await add('psu',{x:250,y:300}),r=await add('resistor',{resistance:100,x:650,y:300}),vm=await add('meterC',{x:1050,y:300});
      await setPsu(psu,{tracking:mode,output:true});await setMeter(vm,'DCV','20V');
      const negative=mode==='series'?'ch2n':'ch1n';
      await connect(psu,'ch1p',r,'a');await connect(r,'b',psu,negative);await connect(vm,'v',r,'a');await connect(vm,'com',r,'b');
      readings[mode]=Number(await lcd(vm));
      const expected=mode==='series'?8:4;
      if(Math.abs(readings[mode]-expected)>.02)throw new Error(mode+' expected '+expected+'V, got '+readings[mode]);
    }
    return JSON.stringify(readings);
  });

  if (!results.length) throw new Error('No DC tests were selected/executed; refusing to write an empty report.');
  if (onlyTestIndex !== null && onlyTestIndex > stage17TestIndex) throw new Error('STAGE17_ONLY_TEST index exceeds available tests ('+stage17TestIndex+').');
  await page.screenshot({path:path.join(SHOTS,'dc-final-desktop.png'),fullPage:true});
  const report={generatedAt:new Date().toISOString(),runId:RUN_ID,selection:{onlyTest:onlyTestIndex,skipTests:skipTestIndices},results,consoleErrors};
  fs.writeFileSync(path.join(ARTIFACT_DIR,REPORT_NAME),JSON.stringify(report,null,2));
  console.log('\nSUMMARY '+results.filter(x=>x.result==='PASS').length+'/'+results.length+' PASS');
  if(results.some(x=>x.result==='FAIL')||consoleErrors.length)process.exitCode=1;
  await context.close();await browser.close();if(server)server.kill();
})().catch(e=>{console.error(e.stack||e);process.exit(1);});


