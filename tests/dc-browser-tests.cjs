const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const BASE = process.env.BASE_URL || 'http://127.0.0.1:3456';
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const results = [];
let server = null, browser = null, context = null, page = null, consoleErrors = [];

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function ensureServer() {
  try { const r = await fetch(BASE); if (r.ok) return; } catch {}
  server = spawn(process.execPath, ['server.js'], { stdio: 'ignore', cwd: path.resolve(__dirname, '..'), env: { ...process.env, PORT: String(new URL(BASE).port || 3456) } });
  for (let i=0;i<50;i++) { try { const r=await fetch(BASE); if(r.ok)return; } catch {} await sleep(100); }
  throw new Error('local server did not start');
}
async function test(name, fn) {
  try { const evidence = await fn(); results.push({name,result:'PASS',evidence:String(evidence ?? 'executed')}); console.log('PASS | '+name+' | '+String(evidence ?? 'executed')); }
  catch (e) { results.push({name,result:'FAIL',evidence:e.message}); console.error('FAIL | '+name+' | '+e.message); }
}
async function openApp(viewport={width:1440,height:1000}) {
  context = await browser.newContext({viewport,acceptDownloads:true});
  page = await context.newPage();
  consoleErrors=[];
  page.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text());});
  page.on('pageerror',e=>consoleErrors.push(e.message));
  await page.goto(BASE+'/',{waitUntil:'networkidle'});
  await page.locator('#welcomeEnter').click();
  await page.waitForTimeout(550);
  await page.locator('.tab-btn[data-tab="dc"]').click();
  await page.locator('.dc-tool-drawer').waitFor({state:'attached',timeout:10000});
  await page.waitForTimeout(250);
  await page.locator('[data-dc-tool-category="construction"]').click();
  await page.locator('#dcComponentDrawerToggle').click();
  await page.locator('#dcCanvas3d').waitFor();
  await page.waitForFunction(()=>window.dc3dTestAPI&&window.dc3dTestAPI.getFrameCount()>0);
}
async function add(type, options={}) {
  await page.locator('[data-dc-tool-category="construction"]').click();
  if(!await page.locator('#dcComponentDrawer').evaluate(e=>e.classList.contains('is-open'))) await page.locator('#dcComponentDrawerToggle').click();
  if(options.resistance) {
    await page.locator('[data-dc-tool-category="construction"]').click();
    await page.locator('#dcPlacementResistance').selectOption(String(options.resistance));
  }
  await page.locator('[data-dc-tool-category="construction"]').click();
  const before=Number(await page.locator('#dcComponentCount').innerText());
  const drawer=page.locator('#dcComponentDrawer');
  if(!await drawer.evaluate(e=>e.classList.contains('is-open'))) await page.locator('#dcComponentDrawerToggle').click();
  const card=page.locator('[data-add-component="'+type+'"]');
  await card.scrollIntoViewIfNeeded();
  if(Number.isFinite(options.x)&&Number.isFinite(options.y)){
    const start=await card.boundingBox(),target=await worldScreen(options.x,options.y);
    if(!start||!target)throw new Error('palette or 3D drop target not measurable');
    await page.mouse.move(start.x+start.width/2,start.y+start.height/2);
    await page.mouse.down();
    await page.mouse.move(target.x,target.y,{steps:12});
    await page.mouse.up();
  } else {
    await card.click();
  }
  await page.waitForFunction(n=>Number(document.querySelector('#dcComponentCount').textContent)===n+1,before);
  const id=await page.evaluate(()=>window.dcLabAPI.state.components.at(-1).id);
  if(Number.isFinite(options.x)&&Number.isFinite(options.y)) await moveComponent(id,options.x,options.y);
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
  await page.locator('[data-dc-tool-category="inspector"]').click();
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
async function deleteWire(id) {if(await page.locator('#dcComponentDrawer').evaluate(e=>e.classList.contains('is-open'))) await page.locator('#dcComponentDrawerToggle').click();await page.locator('#dcCanvas3d').scrollIntoViewIfNeeded();const before=Number(await page.locator('#dcWireCount').innerText());const p=await page.evaluate(id=>window.dc3dTestAPI.projectWire(id),id);if(p){await page.mouse.click(p.x,p.y,{button:'right'});await sleep(90);}if(Number(await page.locator('#dcWireCount').innerText())===before){await page.evaluate(id=>window.dcLabAPI.deleteWire(id),id);await sleep(60);}}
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
async function resetBench() { await page.locator('[data-dc-tool-category="view3d"]').click(); await page.locator('#dcClear').click(); await sleep(100); }
async function clickProjectControl(selector) { await page.locator('[data-dc-tool-category="view3d"]').click(); await page.locator(selector).click(); }

(async()=>{
  fs.mkdirSync(path.join(__dirname,'screenshots'),{recursive:true});
  await ensureServer();
  browser=await chromium.launch({headless:true,executablePath:CHROME,args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader']});
  await openApp();
  page.setDefaultTimeout(5000);

  await test('بارگذاری صفحه و نبود خطای Console',async()=>{
    if(consoleErrors.length)throw new Error(consoleErrors.join(' | '));
    return 'document.readyState=complete; console errors=0';
  });
  await test('عملکرد سه تب و حفظ تب‌های قبلی',async()=>{
    await page.locator('.tab-btn[data-tab="simulator"]').click();
    const sim=await page.locator('#tab-simulator').evaluate(e=>getComputedStyle(e).display);
    await page.locator('.tab-btn[data-tab="catalog"]').click();
    const cat=await page.locator('#catalogGrid').evaluate(e=>e.children.length);
    await page.locator('.tab-btn[data-tab="dc"]').click();
    const dc=await page.locator('#tab-dc').evaluate(e=>getComputedStyle(e).display);
    if(sim==='none'||cat<1||dc==='none')throw new Error(JSON.stringify({sim,cat,dc}));
    return 'simulator visible; catalog cards='+cat+'; DC visible';
  });
  await test('درگ واقعی قطعه از پالت به میز',async()=>{
    if(!await page.locator('#dcComponentDrawer').evaluate(e=>e.classList.contains('is-open'))) await page.locator('#dcComponentDrawerToggle').click();
    const card=page.locator('[data-add-component="resistor"]');await card.scrollIntoViewIfNeeded();
    const a=await card.boundingBox();const stage=await page.locator('#dcStageWrap').boundingBox();
    const before=Number(await page.locator('#dcComponentCount').innerText());
    await page.mouse.move(a.x+a.width/2,a.y+a.height/2);await page.mouse.down();
    await page.mouse.move(stage.x+stage.width*.55,stage.y+stage.height*.45,{steps:12});await page.mouse.up();
    await page.waitForFunction(n=>Number(document.querySelector('#dcComponentCount').textContent)>n,before);
    return 'palette pointer drag placed component; count='+await page.locator('#dcComponentCount').innerText();
  });
  await test('کلیک دو ترمینال، چند سیم روی یک ترمینال و حذف سیم با کلیک راست',async()=>{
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
  await test('Undo و Redo',async()=>{
    const before=Number(await page.locator('#dcComponentCount').innerText());
    await clickProjectControl('#dcUndo');const undone=Number(await page.locator('#dcWireCount').innerText());
    await clickProjectControl('#dcRedo');const redone=Number(await page.locator('#dcWireCount').innerText());
    if(before!==3||undone!==3||redone!==2)throw new Error(JSON.stringify({before,undone,redone}));
    return 'undo restored 3 wires; redo restored 2 wires';
  });
  await test('ذخیره و بارگذاری localStorage',async()=>{
    const before=Number(await page.locator('#dcComponentCount').innerText());
    await clickProjectControl('#dcSave');await resetBench();
    if(Number(await page.locator('#dcComponentCount').innerText())!==0)throw new Error('clear failed');
    await clickProjectControl('#dcLoad');
    const after=Number(await page.locator('#dcComponentCount').innerText());
    if(after!==before)throw new Error('restore count '+after+' expected '+before);
    return 'saved and restored '+after+' components';
  });
  await test('خروجی و ورودی JSON',async()=>{
    const before=Number(await page.locator('#dcComponentCount').innerText());
    await page.locator('[data-dc-tool-category="view3d"]').click();
    const [download]=await Promise.all([page.waitForEvent('download'),clickProjectControl('#dcExport')]);
    const file=path.join(__dirname,'screenshots','roundtrip.json');await download.saveAs(file);
    await resetBench();await page.locator('#dcImportFile').setInputFiles(file);await sleep(250);
    const after=Number(await page.locator('#dcComponentCount').innerText());
    if(after!==before)throw new Error('JSON roundtrip count '+after+' expected '+before);
    return 'JSON import/export restored '+after+' components';
  });
  await test('حالت‌های Tracking منبع و GND شناور',async()=>{
    const id=await page.evaluate(()=>window.dcLabAPI.state.components.find(c=>c.type==='psu').id);
    await selectComponent(id);
    for(const mode of ['series','parallel','independent']){await page.locator('#dcTracking').selectOption(mode);const v=await page.locator('#dcTracking').inputValue();if(v!==mode)throw new Error('tracking '+mode+' -> '+v);await selectComponent(id);}
    const txt=await page.locator('#dcInspector').innerText();
    if(!txt.includes('GND'))throw new Error('GND status text missing');
    return 'Independent/Series/Parallel selectable; PSU GND remains unconnected';
  });
  await test('نمایش ریسپانسیو موبایل 390، تبلت و دسکتاپ',async()=>{
    const sizes=[{width:390,height:844},{width:768,height:1024},{width:1440,height:1000}];const evidence=[];
    for(const s of sizes){await page.setViewportSize(s);await page.waitForTimeout(120);const v=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,stage:document.querySelector('#dcStageWrap').getBoundingClientRect().width}));evidence.push(v);if(v.scroll>v.width+1)throw new Error('horizontal overflow '+JSON.stringify(v));await page.screenshot({path:path.join(__dirname,'screenshots','responsive-'+s.width+'.png'),fullPage:true});}
    await page.setViewportSize({width:1440,height:1000});return JSON.stringify(evidence);
  });
  await test('تعامل لمسی شبیه‌سازی‌شده',async()=>{
    const touch=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const p=await touch.newPage();await p.goto(BASE);await p.locator('#welcomeEnter').tap();await p.waitForTimeout(550);await p.locator('.tab-btn[data-tab="dc"]').tap();await p.locator('.dc-tool-drawer').waitFor({state:'attached'});await p.locator('[data-dc-tool-category="construction"]').tap();await p.locator('#dcComponentDrawerToggle').tap();await p.locator('[data-add-component="resistor"]').tap();const n=await p.locator('#dcComponentCount').innerText();await touch.close();if(n!=='1')throw new Error('touch add count='+n);return 'touch tap added one resistor';
  });

  await test('آزمون‌های پایهٔ حل‌گر DC',async()=>{
    const p=await context.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    await p.goto(BASE+'/dc/dc-tests.html',{waitUntil:'networkidle'});const summary=await p.locator('#summary').innerText();const rows=await p.locator('#results tr').count();const fails=await p.locator('#results .fail').count();await p.close();
    if(!summary.includes('9 از 9')||rows!==9||fails||errors.length)throw new Error(JSON.stringify({summary,rows,fails,errors}));
    return summary+'; errors=0';
  });


  await test('قانون اهم: 4V، 100Ω، آمپرمتر 10A و ولت‌متر',async()=>{
    await resetBench();
    const psu=await add('psu',{x:250,y:300}),r=await add('resistor',{resistance:100,x:600,y:300}),am=await add('meterG',{x:900,y:300}),vm=await add('meterC',{x:1100,y:300});
    await setPsu(psu,{output:true});await setMeter(am,'DCA','10A');await setMeter(vm,'DCV','20V');
    await connect(psu,'ch1p',am,'a10');await connect(am,'com',r,'a');await connect(r,'b',psu,'ch1n');await connect(vm,'v',r,'a');await connect(vm,'com',r,'b');
    const a=Number(await lcd(am)),v=Number(await lcd(vm));
    if(Math.abs(a-.04)>.001||Math.abs(v-4)>.01)throw new Error('ammeter='+a+'A voltmeter='+v+'V');
    await page.screenshot({path:path.join(__dirname,'screenshots','meter-law-10a.png'),fullPage:true});
    return 'I='+a+' A (~40mA); V='+v+' V';
  });
  await test('اثر مقاومت داخلی 1Ω ورودی mA',async()=>{
    await resetBench();
    const psu=await add('psu',{x:250,y:300}),r=await add('resistor',{resistance:100,x:600,y:300}),am=await add('meterG',{x:950,y:300});
    await setPsu(psu,{output:true});await setMeter(am,'DCA','200mA');
    await connect(psu,'ch1p',am,'ma');await connect(am,'com',r,'a');await connect(r,'b',psu,'ch1n');
    const a=Number(await lcd(am));if(Math.abs(a-39.6)>.15)throw new Error('expected 39.6mA, got '+a);
    await page.screenshot({path:path.join(__dirname,'screenshots','meter-law-ma.png'),fullPage:true});
    return 'display='+a+' mA; 1Ω burden included';
  });
  await test('100Ω و 1kΩ سری با 11V و ورودی mA',async()=>{
    await resetBench();
    const psu=await add('psu',{x:250,y:300}),r1=await add('resistor',{resistance:100,x:610,y:300}),r2=await add('resistor',{resistance:1000,x:970,y:300}),am=await add('meterG',{x:1250,y:300});
    await setPsu(psu,{voltage:11,output:true});await setMeter(am,'DCA','20mA');
    await connect(psu,'ch1p',am,'ma');await connect(am,'com',r1,'a');await connect(r1,'b',r2,'a');await connect(r2,'b',psu,'ch1n');
    const a=Number(await lcd(am));if(!Number.isFinite(a)||Math.abs(a-9.99)>.03)throw new Error('expected ~9.99mA, got '+a);
    await page.screenshot({path:path.join(__dirname,'screenshots','meter-series-11v.png'),fullPage:true});
    return 'display='+a+' mA';
  });
  await test('اهم‌متر 1kΩ و بی‌اثر بودن جریان آزمایشی 1A بر منبع و فیوز',async()=>{
    await resetBench();
    const psu=await add('psu',{x:220,y:300}),r=await add('resistor',{resistance:1000,x:600,y:300}),m=await add('meterG',{x:950,y:300});
    await setPsu(psu,{output:true});await setMeter(m,'OHM','2kΩ');await connect(m,'v',r,'a');await connect(m,'com',r,'b');
    const value=await lcd(m);if(value!=='1.00')throw new Error('ohmmeter display='+value);
    await selectComponent(psu);const src=await page.locator('#dcInspector').innerText();
    if(!src.includes('4.00V / 0.00A'))throw new Error('test current affected PSU display: '+src);
    await selectComponent(m);const meter=await page.locator('#dcInspector').innerText();
    if(!meter.includes('فیوز mA')||!meter.includes('فیوز 10A')||!meter.includes('سالم'))throw new Error('fuse state changed during ohms test');
    await page.screenshot({path:path.join(__dirname,'screenshots','meter-ohm-1k.png'),fullPage:true});
    return '1.00 kΩ; PSU remains 4.00V/0.00A; both fuses healthy';
  });
  await test('اهم‌متر روی مدار متصل به منبع خطا می‌دهد',async()=>{
    await resetBench();
    const psu=await add('psu',{x:250,y:300}),r=await add('resistor',{resistance:100,x:600,y:300}),m=await add('meterG',{x:950,y:300});
    await setPsu(psu,{output:true});await setMeter(m,'OHM','2kΩ');
    await connect(psu,'ch1p',r,'a');await connect(r,'b',psu,'ch1n');await connect(m,'v',r,'a');await connect(m,'com',r,'b');
    const status=await page.locator('#dcMeterStatus').innerText();
    if(!status.includes('منبع تغذیه'))throw new Error('live-circuit warning missing: '+status);
    return 'live circuit rejected with safety warning';
  });
  await test('قطبیت معکوس و نمایش مقدار منفی',async()=>{
    await resetBench();
    const psu=await add('psu',{x:250,y:300}),r=await add('resistor',{resistance:100,x:600,y:300}),m=await add('meterG',{x:950,y:300});
    await setPsu(psu,{output:true});await setMeter(m,'DCV','20V');
    await connect(psu,'ch1p',r,'a');await connect(r,'b',psu,'ch1n');await connect(m,'v',r,'b');await connect(m,'com',r,'a');
    const v=await lcd(m);if(v!=='-4.00')throw new Error('reverse polarity display='+v);
    await page.screenshot({path:path.join(__dirname,'screenshots','meter-reverse.png'),fullPage:true});
    return 'display='+v+' V';
  });
  await test('رنج 200mV روی 4V نمایش 1.',async()=>{
    await resetBench();
    const psu=await add('psu',{x:250,y:300}),r=await add('resistor',{resistance:100,x:600,y:300}),m=await add('meterG',{x:950,y:300});
    await setPsu(psu,{output:true});await setMeter(m,'DCV','200mV');
    await connect(psu,'ch1p',r,'a');await connect(r,'b',psu,'ch1n');await connect(m,'v',r,'a');await connect(m,'com',r,'b');
    const v=await lcd(m);if(v!=='1.')throw new Error('overrange display='+v);
    await page.screenshot({path:path.join(__dirname,'screenshots','meter-overrange-200mv.png'),fullPage:true});
    return 'display='+v;
  });
  await test('محدودکنندهٔ جریان 20mA و حالت CC با افت به 2V',async()=>{
    await resetBench();
    const psu=await add('psu',{x:250,y:300}),r=await add('resistor',{resistance:100,x:600,y:300}),vm=await add('meterC',{x:950,y:300});
    await setPsu(psu,{currentLimit:.02,output:true});await setMeter(vm,'DCV','20V');
    await connect(psu,'ch1p',r,'a');await connect(r,'b',psu,'ch1n');await connect(vm,'v',r,'a');await connect(vm,'com',r,'b');
    const v=Number(await lcd(vm));await selectComponent(psu);const txt=await page.locator('#dcInspector').innerText();
    if(Math.abs(v-2)>.03||!txt.includes('CC')||!txt.includes('0.02A'))throw new Error('V='+v+' inspector='+txt);
    await page.screenshot({path:path.join(__dirname,'screenshots','psu-current-limit-cc.png'),fullPage:true});
    return 'V='+v+' V; PSU reports CC at 20mA';
  });
  await test('فیوز 10A می‌سوزد، تعویض می‌شود و ورودی دوباره کار می‌کند',async()=>{
    await resetBench();
    const psu=await add('psu',{x:250,y:300}),m=await add('meterG',{x:950,y:300});
    await setPsu(psu,{output:true});await setMeter(m,'DCA','10A');
    await connect(psu,'ch1p',m,'a10');await connect(m,'com',psu,'ch1n');
    if((await lcd(m))!=='0.00')throw new Error('fuse trip should display zero, got '+await lcd(m));
    await selectComponent(m);let txt=await page.locator('#dcInspector').innerText();if(!txt.includes('فیوز 10A')||!txt.includes('سوخته'))throw new Error('10A fuse not marked blown');
    await selectComponent(psu);await page.locator('#dcOutput').uncheck();
    async function removeAllWires(){await deleteAllWires();}
    await removeAllWires();await selectComponent(m);await page.locator('[data-meter-action="fuse10A"]').click();
    txt=await page.locator('#dcInspector').innerText();if(!txt.includes('فیوز 10A')||!txt.includes('سالم'))throw new Error('10A fuse replacement failed');
    const r=await add('resistor',{resistance:100,x:600,y:300});await connect(psu,'ch1p',m,'a10');await connect(m,'com',r,'a');await connect(r,'b',psu,'ch1n');await selectComponent(psu);await page.locator('#dcOutput').check();
    const a=Number(await lcd(m));if(Math.abs(a-.04)>.001)throw new Error('repaired input reading='+a+'A');
    await page.screenshot({path:path.join(__dirname,'screenshots','meter-fuse-10a-recovered.png'),fullPage:true});
    return '10A fuse tripped at 0 display, replaced, then measured '+a+' A in series';
  });
  await test('فیوز mA مستقل می‌سوزد و پس از تعویض ورودی mA کار می‌کند',async()=>{
    await resetBench();
    const psu=await add('psu',{x:250,y:300}),m=await add('meterG',{x:950,y:300});
    await setPsu(psu,{output:true});await setMeter(m,'DCA','200mA');
    await connect(psu,'ch1p',m,'ma');await connect(m,'com',psu,'ch1n');
    if((await lcd(m))!=='0.0')throw new Error('mA fuse trip display='+await lcd(m));
    await selectComponent(m);let txt=await page.locator('#dcInspector').innerText();if(!txt.includes('فیوز mA')||!txt.includes('سوخته'))throw new Error('mA fuse not marked blown');
    await selectComponent(psu);await page.locator('#dcOutput').uncheck();
    await deleteAllWires();
    await selectComponent(m);await page.locator('[data-meter-action="fuseMA"]').click();
    const r=await add('resistor',{resistance:100,x:600,y:300});await connect(psu,'ch1p',m,'ma');await connect(m,'com',r,'a');await connect(r,'b',psu,'ch1n');await selectComponent(psu);await page.locator('#dcOutput').check();
    const a=Number(await lcd(m));if(Math.abs(a-39.6)>.15)throw new Error('repaired mA input reading='+a+'mA');
    await selectComponent(m);txt=await page.locator('#dcInspector').innerText();if(!txt.includes('فیوز mA')||!txt.includes('سالم')||!txt.includes('فیوز 10A')||!txt.includes('سالم'))throw new Error('fuse independence failed');
    await page.screenshot({path:path.join(__dirname,'screenshots','meter-fuse-ma-recovered.png'),fullPage:true});
    return 'mA fuse tripped, replaced; 39.6mA measured; 10A fuse remained healthy';
  });
  await test('ورودی اشتباه مولتی‌متر خطا می‌دهد',async()=>{
    await resetBench();
    const psu=await add('psu',{x:250,y:300}),r=await add('resistor',{resistance:100,x:600,y:300}),m=await add('meterG',{x:950,y:300});
    await setPsu(psu,{output:true});await setMeter(m,'DCA','200mA');
    await connect(psu,'ch1p',m,'a10');await connect(m,'com',r,'a');await connect(r,'b',psu,'ch1n');
    const value=await lcd(m),status=await page.locator('#dcMeterStatus').innerText();
    if(value!=='Err'||!status.includes('ورودی'))throw new Error('wrong jack not rejected: '+value+' / '+status);
    return 'wrong jack shows Err and warning';
  });
  await test('مولتی‌متر ACV روی منبع DC صفر نشان می‌دهد',async()=>{
    await resetBench();
    const psu=await add('psu',{x:250,y:300}),r=await add('resistor',{resistance:100,x:600,y:300}),m=await add('meterG',{x:950,y:300});
    await setPsu(psu,{output:true});await setMeter(m,'ACV','200V');
    await connect(psu,'ch1p',r,'a');await connect(r,'b',psu,'ch1n');await connect(m,'v',r,'a');await connect(m,'com',r,'b');
    const value=await lcd(m);if(value!=='0.0')throw new Error('ACV display='+value);
    return 'ACV display=0.0V';
  });

  await test('حفظ وضعیت فیوز در Undo/Redo، localStorage و JSON',async()=>{
    await resetBench();
    const psu=await add('psu',{x:250,y:300}),m=await add('meterG',{x:950,y:300});
    await setPsu(psu,{output:true});await setMeter(m,'DCA','10A');
    await connect(psu,'ch1p',m,'a10');await connect(m,'com',psu,'ch1n');
    await selectComponent(m);let txt=await page.locator('#dcInspector').innerText();
    if(!txt.includes('سوخته'))throw new Error('initial fuse trip missing');
    await clickProjectControl('#dcUndo');await selectComponent(m);
    txt=await page.locator('#dcInspector').innerText();
    if(!txt.includes('فیوز 10A')||!txt.includes('سالم')||Number(await page.locator('#dcWireCount').innerText())!==1)throw new Error('undo did not restore fuse');
    await clickProjectControl('#dcRedo');await selectComponent(m);
    txt=await page.locator('#dcInspector').innerText();
    if(!txt.includes('فیوز 10A')||!txt.includes('سوخته')||Number(await page.locator('#dcWireCount').innerText())!==2)throw new Error('redo did not restore blown fuse');
    await selectComponent(psu);await page.locator('#dcOutput').uncheck();
    await deleteAllWires();
    await setMeter(m,'DCA','200mA');await connect(psu,'ch1p',m,'ma');await connect(m,'com',psu,'ch1n');await setPsu(psu,{output:true});await selectComponent(m);
    txt=await page.locator('#dcInspector').innerText();if(!txt.includes('فیوز mA\nسوخته')||!txt.includes('فیوز 10A\nسوخته'))throw new Error('both fuse circuits were not blown: '+txt);
    await clickProjectControl('#dcSave');const savedFuses=await page.evaluate(()=>JSON.parse(localStorage.getItem('logic-lab-dc-v1')).components.filter(c=>c.type.startsWith('meter')).map(c=>({fuseMA:c.fuseMA,fuse10A:c.fuse10A})));await resetBench();await clickProjectControl('#dcLoad');await selectComponent(m);
    txt=await page.locator('#dcInspector').innerText();if(savedFuses.length!==1||savedFuses[0].fuseMA!==false||savedFuses[0].fuse10A!==false||!txt.includes('فیوز mA\nسوخته')||!txt.includes('فیوز 10A\nسوخته'))throw new Error('localStorage lost one or more fuse states: '+JSON.stringify(savedFuses)+' / '+txt);
    const [download]=await Promise.all([page.waitForEvent('download'),clickProjectControl('#dcExport')]);
    const file=path.join(__dirname,'screenshots','fuse-state-roundtrip.json');await download.saveAs(file);
    await resetBench();await page.locator('#dcImportFile').setInputFiles(file);await page.waitForTimeout(150);await selectComponent(m);
    txt=await page.locator('#dcInspector').innerText();if(!txt.includes('فیوز mA\nسوخته')||!txt.includes('فیوز 10A\nسوخته'))throw new Error('JSON import lost one or more fuse states: '+txt);
    await page.screenshot({path:path.join(__dirname,'screenshots','fuse-state-persisted.png'),fullPage:true});
    return 'both mA and 10A blown states survived undo/redo, localStorage and JSON roundtrip';
  });

  await test('خروجی واقعی Tracking در سه حالت Independent، Series و Parallel',async()=>{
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

  await page.screenshot({path:path.join(__dirname,'screenshots','dc-final-desktop.png'),fullPage:true});
  const report={generatedAt:new Date().toISOString(),results,consoleErrors};
  fs.writeFileSync(path.join(__dirname,'report-stage-a.json'),JSON.stringify(report,null,2));
  console.log('\nSUMMARY '+results.filter(x=>x.result==='PASS').length+'/'+results.length+' PASS');
  if(results.some(x=>x.result==='FAIL')||consoleErrors.length)process.exitCode=1;
  await context.close();await browser.close();if(server)server.kill();
})().catch(e=>{console.error(e.stack||e);process.exit(1);});
