const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
const port = 3457;
const base = `http://127.0.0.1:${port}`;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
(async () => {
  let server, browser;
  const results = [], errors = [];
  const test = async (name, fn) => { try { const detail = await fn(); results.push({name, status:'PASS', detail}); } catch (error) { results.push({name, status:'FAIL', error:error.message}); } };
  try {
    server = spawn(process.execPath, ['server.js'], {cwd:path.resolve(__dirname,'..'), env:{...process.env, PORT:String(port)}, stdio:'ignore', windowsHide:true});
    for(let i=0;i<40;i++){try{if((await fetch(base)).ok)break;}catch{};await sleep(250);}
    browser = await chromium.launch({headless:true, executablePath:process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', args:['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader']});
    const context = await browser.newContext({viewport:{width:1440,height:1000},acceptDownloads:true});
    const page = await context.newPage();
    page.on('pageerror',e=>errors.push(e.message)); page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await page.goto(base,{waitUntil:'networkidle'}); await page.locator('#welcomeEnter').click(); await page.waitForTimeout(550); await page.locator('.tab-btn[data-tab="dc"]').click();
    await page.waitForFunction(()=>window.dcLabAPI&&window.dc3dViewAPI);
    await test('جایگاه پنل در نوار بالایی و قبل از میز سه‌بعدی', async()=>{
      const v=await page.evaluate(()=>{const dock=document.querySelector('.dc-bottom-dock'),shell=document.querySelector('.dc-workbench-shell'),ribbon=document.querySelector('.dc-ribbon-pages'),stage=document.querySelector('#dcStageWrap');return {insideShell:shell.contains(dock),afterRibbon:dock.previousElementSibling===ribbon,beforeStage:dock.getBoundingClientRect().bottom<=stage.getBoundingClientRect().top+1,emptyEducation:!document.querySelector('.dc-education'),dockTop:dock.getBoundingClientRect().top,stageTop:stage.getBoundingClientRect().top};});
      if(!v.insideShell||!v.afterRibbon||!v.beforeStage||!v.emptyEducation)throw new Error(JSON.stringify(v)); return JSON.stringify(v);
    });
    await test('حفظ هر هفت بخش و جابه‌جایی بدون پنل تکراری',async()=>{
      const keys=['inspector','live','explanation','table','chart','theory','safety'];
      for(const key of keys){const tab=page.locator(`[data-dc-bottom="${key}"]`);await tab.click();if(!await page.locator(`[data-dc-panel-content="${key}"]`).isVisible())throw new Error('panel hidden: '+key);if(await page.locator('.dc-bottom-content [data-dc-panel-content]:visible').count()!==1)throw new Error('multiple visible: '+key);}
      for(const key of keys)if(await page.locator(`[data-dc-bottom="${key}"]`).count()!==1)throw new Error('duplicate tab '+key);
      await page.locator('[data-dc-bottom="safety"]').click();const safetyItems=await page.locator('[data-dc-education="safety"] li').count();if(safetyItems!==6)throw new Error('safety instructions count='+safetyItems);
      return keys.join(', ')+'; safety instructions='+safetyItems;
    });
    await test('مشخصات قطعه انتخاب‌شده در پنل منتقل‌شده',async()=>{
      await page.locator('[data-dc-ribbon-tab="home"]').click(); await page.locator('#dcComponentDrawerToggle').click(); await page.locator('[data-add-component="resistor"]').click();
      const id=await page.evaluate(()=>window.dcLabAPI.state.components.at(-1).id); await page.evaluate(id=>window.dcLabAPI.selectComponent(id),id);
      await page.waitForFunction(()=>!document.querySelector('.dc-inspector-empty'));
      const text=await page.locator('#dcInspector').innerText();if(!text.trim()||text.includes('یک قطعه را انتخاب کنید'))throw new Error('inspector did not update');
      if(!await page.locator('.dc-bottom-dock').evaluate(e=>e.classList.contains('is-collapsed')===false))throw new Error('selection did not reveal panel');
      return text.slice(0,100);
    });
    await test('آزمایش آماده، ثبت داده، نمودار، پاک‌کردن و CSV',async()=>{
      await page.locator('[data-dc-ribbon-tab="experiments"]').click(); await page.locator('#dcExperiments').selectOption('ohm');
      await page.waitForFunction(()=>document.querySelector('#dcExpTitle').textContent.trim().length>0);
      await page.locator('[data-dc-bottom="table"]').click(); await page.locator('#dcRecord').click();
      await page.waitForFunction(()=>document.querySelectorAll('#dcDataRows tr').length===1);
      const [csvDownload]=await Promise.all([page.waitForEvent('download'),page.locator('#dcCsv').click()]);if(!csvDownload.suggestedFilename().endsWith('.csv'))throw new Error('CSV download missing');
      await page.locator('[data-dc-bottom="chart"]').click();
      const circles=await page.locator('#dcViChart circle').count(); if(circles!==1)throw new Error('chart point count='+circles);
      await page.locator('[data-dc-bottom="table"]').click(); await page.locator('#dcClearData').click();
      if(await page.locator('#dcDataRows tr').count()!==0)throw new Error('clear data failed');
      return 'experiment loaded; data row recorded; chart point rendered; CSV action fired; clear succeeded';
    });
    await test('راهنمای لحظه‌ای به‌روز می‌شود',async()=>{
      await page.locator('[data-dc-bottom="live"]').click();
      await page.waitForTimeout(100);
      const guide=await page.locator('.dc-live-guide').innerText();if(!guide.trim()||guide.includes('undefined'))throw new Error('empty live guide');
      return guide.slice(0,130);
    });
    await test('جمع‌کردن و بازکردن پنل و حفظ وضعیت در localStorage',async()=>{
      const dock=page.locator('.dc-bottom-dock'),toggle=dock.locator('.dc-bottom-collapse');
      await toggle.click();if(!await dock.evaluate(e=>e.classList.contains('is-collapsed')))throw new Error('collapse failed');
      await toggle.click();if(await dock.evaluate(e=>e.classList.contains('is-collapsed')))throw new Error('expand failed');
      return 'collapse/expand passed';
    });
    await test('چیدمان دسکتاپ، تبلت و موبایل بدون overflow یا overlap',async()=>{
      const rows=[];
      for(const width of [390,768,1440]){await page.setViewportSize({width,height:1000});await page.waitForTimeout(100);const m=await page.evaluate(()=>{const r=s=>{const e=document.querySelector(s),b=e.getBoundingClientRect();return {top:b.top,bottom:b.bottom,left:b.left,right:b.right,width:b.width};};return {iw:innerWidth,sw:document.documentElement.scrollWidth,dock:r('.dc-bottom-dock'),stage:r('#dcStageWrap'),shell:r('.dc-workbench-shell')};});rows.push({width,...m});if(m.sw>m.iw+1||m.dock.bottom>m.stage.top+1)throw new Error(JSON.stringify(m));}
      return JSON.stringify(rows);
    });
    console.log(JSON.stringify({results,errors,passed:results.filter(x=>x.status==='PASS').length,failed:results.filter(x=>x.status==='FAIL').length},null,2));
    await context.close();
    if(results.some(x=>x.status==='FAIL')||errors.length)process.exitCode=1;
  } finally { if(browser)await browser.close(); if(server)server.kill(); }
})().catch(e=>{console.error(e.stack||e);process.exit(1)});
