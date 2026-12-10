const {chromium}=require("playwright");
const fs=require("fs");
(async()=>{
 const url=process.argv[2]||"http://127.0.0.1:3456/",phase=process.argv[3]||"after";
 const browser=await chromium.launch({headless:true,executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe",args:["--no-sandbox","--use-gl=swiftshader","--enable-unsafe-swiftshader"]});
 const page=await browser.newPage({viewport:{width:1440,height:1000},deviceScaleFactor:1});
 const errors=[];page.on("console",m=>{if(m.type()==="error")errors.push(m.text())});page.on("pageerror",e=>errors.push(e.message));
 await page.goto(url,{waitUntil:"domcontentloaded",timeout:60000});await page.locator('.tab-btn[data-tab="dc"]').click();await page.waitForFunction(()=>window.dcLabAPI&&document.querySelector("#dcCanvas3d"),{timeout:30000});
 const types=["resistor","psu","meterG","meterC","meterY"];
 for(const type of types){
   if(phase==="after")await page.locator('[data-dc-ribbon-tab="home"]').click();
   await page.locator("#dcClear").click();await page.locator('[data-add-component="'+type+'"]').click();
   await page.waitForFunction(()=>window.dcLabAPI.state.components.length===1,{timeout:10000});
   const id=await page.evaluate(()=>window.dcLabAPI.state.components[0].id);
   if(phase==="after"){
     await page.locator('[data-dc-ribbon-tab="view"]').click();
     await page.evaluate(()=>window.dc3dViewAPI.perspective());
     await page.evaluate(()=>window.dc3dViewAPI.setZoom(100));
   }else{await page.locator("#dcViewPerspective").click();}
   await page.waitForTimeout(300);
   await page.locator("#dcCanvas3d").screenshot({path:"tests/screenshots/gallery-"+phase+"-"+type+"-front.png"});
   if(phase==="after")await page.evaluate(()=>window.dc3dViewAPI.rotateView());
   else{const r=await page.locator("#dcCanvas3d").boundingBox();await page.mouse.move(r.x+r.width*.55,r.y+r.height*.52);await page.mouse.down();await page.mouse.move(r.x+r.width*.62,r.y+r.height*.48,{steps:8});await page.mouse.up();}
   await page.waitForTimeout(220);
   await page.locator("#dcCanvas3d").screenshot({path:"tests/screenshots/gallery-"+phase+"-"+type+"-threequarter.png"});
   if(phase==="after")await page.evaluate(()=>window.dc3dViewAPI.topView());else await page.locator("#dcViewTop").click();
   await page.waitForTimeout(220);
   await page.locator("#dcCanvas3d").screenshot({path:"tests/screenshots/gallery-"+phase+"-"+type+"-top.png"});
   if(phase==="after"){await page.evaluate(({id})=>window.dc3dViewAPI.focus(id),{id});}
   else{await page.evaluate(({id})=>window.dcLabAPI.selectComponent(id),{id});await page.locator("#dcViewFocus").click();}
   await page.waitForTimeout(250);
   await page.locator("#dcCanvas3d").screenshot({path:"tests/screenshots/gallery-"+phase+"-"+type+"-terminals.png"});
 }
 console.log(JSON.stringify({phase,url,errors,components:types.length},null,2));
 await browser.close();if(errors.length)process.exitCode=1;
})().catch(e=>{console.error(e.stack||e);process.exit(1)});