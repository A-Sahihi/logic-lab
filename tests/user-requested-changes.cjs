const {chromium}=require('playwright');
const {spawn}=require('child_process');
const path=require('path');
const BASE='http://127.0.0.1:3459';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 let server=null;
 try{const r=await fetch(BASE);if(!r.ok)throw 0;}catch{server=spawn(process.execPath,['server.js'],{cwd:path.resolve(__dirname,'..'),stdio:'ignore'});for(let i=0;i<50;i++){try{const r=await fetch(BASE);if(r.ok)break;}catch{}await sleep(100);}}
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 const results=[];page.setDefaultTimeout(7000);
 const test=async(name,fn)=>{try{const v=await fn();results.push({name,pass:true,evidence:v||'ok'});console.log('PASS',name);}catch(e){results.push({name,pass:false,error:e.message});console.log('FAIL',name,e.message);}};
 await page.goto(BASE,{waitUntil:'domcontentloaded'});await page.locator('#welcomeEnter').click();await sleep(500);
 await test('DC ribbon actions moved into 3D view',async()=>{
   await page.locator('.tab-btn[data-tab="dc"]').click();await page.locator('[data-dc-ribbon-tab="view"]').click();
   const ids=['dcZoomIn','dcZoomOut','dcZoomReset','dcViewTop','dcViewPerspective','dcViewReset','dcViewFocus','dcUndo','dcRedo','dcRotate','dcDelete','dcClear','dcSave','dcLoad','dcExport','dcImportButton','dcImportFile'];
   const misplaced=[];
   for(const id of ids){const n=page.locator('#'+id);if(await n.count()!==1)misplaced.push(id+':missing');else if(await n.evaluate(e=>e.closest('[data-dc-ribbon-page]')?.dataset.dcRibbonPage)!=='view')misplaced.push(id+':outside-view');}
   if(misplaced.length)throw Error(misplaced.join(','));
   const first=await page.locator('[data-dc-ribbon-page="view"] .dc-ribbon-group').first().locator('#dcZoomIn').count();
   if(first!==1)throw Error('zoom controls are not first');
   if(await page.locator('#dcGridToggle').count())throw Error('grid toggle still exists');
   if(await page.locator('[data-dc-ribbon-page="view"] [data-help-open="dc"]').count())throw Error('help button is still in view drawer');
   if(await page.locator('#dcLab [data-help-open="dc"]').count())throw Error('DC help button should be removed from this workspace');
   return 'all 17 commands are in view; zoom group first; grid removed; help not in drawer';
 });
 await test('3D action functionality preserved',async()=>{
   await page.locator('#dcComponentDrawerToggle').click();
   await page.locator('[data-add-component="resistor"]').click();
   await page.locator('#dcUndo').click();
   if(await page.locator('#dcComponentCount').innerText()!=='0')throw Error('undo failed');
   await page.locator('#dcRedo').click();
   if(await page.locator('#dcComponentCount').innerText()!=='1')throw Error('redo failed');
   await page.locator('#dcSave').click();await page.locator('#dcClear').click();await page.locator('#dcLoad').click();
   if(await page.locator('#dcComponentCount').innerText()!=='1')throw Error('save/load failed');
   return 'undo/redo/save/load/clear still work';
 });
 await test('experiment safety numbering remains inside card',async()=>{
   await page.locator('[data-dc-bottom="safety"]').click();
   const v=await page.locator('[data-dc-bottom="safety"]').evaluate(()=>getComputedStyle(document.querySelector('[data-dc-education="safety"] ol')).listStylePosition);
   if(v!=='inside')throw Error('list-style-position='+v);
   return 'ordered list markers render inside the safety card';
 });
 await test('chart selector availability and rendering synchronization',async()=>{
   await page.evaluate(()=>{localStorage.setItem('logic-lab-dc-data-v1',JSON.stringify([
    {experiment:'قانون اهم',sourceVoltage:4,currentMA:39.6,voltage:3.96,meterValues:[],time:'t1'},
    {experiment:'قانون اهم',sourceVoltage:5,currentMA:49.5,voltage:4.95,meterValues:[],time:'t2'},
    {experiment:'مدار سری',sourceVoltage:6,currentMA:19.8,voltage:1.98,meterValues:[],time:'t3'},
    {experiment:'مدار سری',sourceVoltage:7,currentMA:23.1,voltage:2.31,meterValues:[],time:'t4'},
    {experiment:'مدار موازی',sourceVoltage:8,currentMA:15.2,voltage:1.52,meterValues:[],time:'t5'}
   ]));});
   await page.reload({waitUntil:'domcontentloaded'});await page.locator('#welcomeEnter').click();await sleep(400);await page.locator('.tab-btn[data-tab="dc"]').click();await page.locator('[data-dc-bottom="chart"]').click();
   const count=await page.locator('#dcChartType option').count();if(count!==31)throw Error('chart types='+count);
   const disabled=await page.locator('#dcChartType option:disabled').count();if(disabled>=count)throw Error('all chart options disabled despite usable data');
   await page.locator('#dcChartType').selectOption('pie');if(await page.locator('#dcViChart path').count()<2)throw Error('pie slices not rendered');
   await page.locator('#dcChartType').selectOption('scatter');if(await page.locator('#dcViChart circle').count()<5)throw Error('scatter points not rendered');const fit=await page.locator('#dcViChart line[stroke-dasharray="6 4"]').count();if(fit!==1)throw Error('linear fit line missing');
   await page.locator('#dcChartType').selectOption('histogram');if(await page.locator('#dcViChart rect').count()<5)throw Error('histogram bins not rendered');
   const available=await page.locator('#dcChartType option:not(:disabled)').evaluateAll(os=>os.map(o=>o.value));for(const type of available){await page.locator('#dcChartType').selectOption(type);const nodes=await page.locator('#dcViChart').evaluate(e=>e.childElementCount);if(!nodes)throw Error(type+' produced an empty chart');}
   await page.locator('#dcChartX').selectOption('experiment');await page.locator('#dcChartType').selectOption('line');
   if(await page.locator('#dcChartStatus').innerText()==='')throw Error('no chart status');
   return '31 options; disabled states recomputed; pie/scatter/histogram/axis selection rendered';
 });
 await test('logic popups open adjacent to triggering buttons',async()=>{
   await page.locator('.tab-btn[data-tab="simulator"]').click();await sleep(250);
   for(const [id,panel] of [['logicPowerBtn','logicPowerPanel'],['logicWireColorBtn','logicWirePanel'],['logicBreadboardBtn','logicBreadboardPanel']]){
     const b=page.locator('#'+id);await b.click();const p=page.locator('#'+panel);
     if(await p.isHidden())throw Error(panel+' did not open');
     const br=await b.boundingBox(),pr=await p.boundingBox();
     const dx=Math.max(0,Math.max(pr.x-br.x-br.width,br.x-pr.x-pr.width));
     const dy=Math.max(0,Math.max(pr.y-br.y-br.height,br.y-pr.y-pr.height));
     if(dx>80||dy>120)throw Error(panel+' not anchored close to button '+JSON.stringify({br,pr,dx,dy}));
     await b.click();
   }
   return 'power, wire and breadboard panels positioned beside their trigger buttons';
 });
 await test('logic panel responsive anchoring after resize',async()=>{
   await page.locator('#logicPowerBtn').click();await page.setViewportSize({width:390,height:844});await sleep(250);
   const b=await page.locator('#logicPowerBtn').boundingBox(),p=await page.locator('#logicPowerPanel').boundingBox();
   if(p.x<0||p.y<0||p.x+p.width>390||p.y+p.height>844)throw Error('panel outside viewport '+JSON.stringify({b,p}));
   await page.locator('#logicPowerBtn').click();return 'anchored panel remains within mobile viewport';
 });
 if(errors.length)results.push({name:'browser console',pass:false,error:errors.join(' | ')});
 else results.push({name:'browser console',pass:true,evidence:'no page or console errors'});
 console.log(JSON.stringify({passed:results.filter(x=>x.pass).length,failed:results.filter(x=>!x.pass).length,results},null,2));
 await browser.close();if(server)server.kill();if(results.some(x=>!x.pass))process.exitCode=1;
})().catch(e=>{console.error(e.stack||e);process.exit(1)});
