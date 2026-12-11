const {chromium}=require('playwright');
const BASE=process.env.BASE_URL||'http://127.0.0.1:3456';
(async()=>{
 const browser=await chromium.launch({channel:'chrome'}),page=await browser.newPage({viewport:{width:1440,height:1000}});
 page.setDefaultTimeout(10000);const errors=[];page.on('pageerror',e=>errors.push(e.stack||e.message));
 await page.goto(BASE+'/',{waitUntil:'domcontentloaded',timeout:20000});await page.waitForSelector('#welcomeEnter');await page.click('#welcomeEnter');await page.waitForTimeout(500);
 await page.locator('[data-tab="simulator"]').click();await page.waitForTimeout(300);
 const drawerHandle=page.locator('#toolDrawerToggle');const handleOpen=await drawerHandle.evaluate(e=>({r:e.getBoundingClientRect().toJSON(),shadow:getComputedStyle(e).boxShadow,transform:getComputedStyle(e).transform}));if(handleOpen.r.width>27||handleOpen.r.height>33||handleOpen.shadow!=='none'||handleOpen.transform!=='none')throw Error('logic drawer handle size/flat style mismatch '+JSON.stringify(handleOpen));await drawerHandle.click();const handleClosed=await drawerHandle.evaluate(e=>e.getBoundingClientRect().toJSON());if(handleClosed.width>23||handleClosed.height>47)throw Error('collapsed drawer handle size mismatch '+JSON.stringify(handleClosed));await drawerHandle.click();
 const logicToggle=page.locator('#tab-simulator .ribbon-collapse-toggle');if(await logicToggle.count()!==1)throw Error('logic toolbar handle missing');
 await logicToggle.click();if(await logicToggle.getAttribute('aria-expanded')!=='false'||await page.locator('#tab-simulator .ribbon-collapse-content').isVisible())throw Error('logic toolbar collapse failed');
 await logicToggle.click();if(await logicToggle.getAttribute('aria-expanded')!=='true')throw Error('logic toolbar expand failed');
 for(const [id,value] of [['cameraPanHorizontal','70'],['cameraPanVertical','75']]){
  const before=await page.evaluate(()=>window.logicLabTestAPI.cameraPose());
  await page.locator('#'+id).evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));},value);
  const after=await page.evaluate(()=>window.logicLabTestAPI.cameraPose());
  if(before.every((v,i)=>Math.abs(v-after[i])<1e-5))throw Error(id+' did not move logic camera');
 }
 for(const id of ['camIsoBtn','camTopBtn','camSideBtn','camZoomInBtn','camZoomOutBtn']){const before=await page.evaluate(()=>window.logicLabTestAPI.renderCount());await page.locator('#'+id).click();await page.waitForTimeout(80);const after=await page.evaluate(()=>window.logicLabTestAPI.renderCount());if(after<=before)throw Error(id+' did not trigger an immediate render');}
 const logicCanvas=page.locator('#canvas3d'),logicRect=await logicCanvas.boundingBox();if(!logicRect)throw Error('logic 3D canvas missing');const poseBeforeDrag=await page.evaluate(()=>window.logicLabTestAPI.cameraPose()),framesBeforeDrag=await page.evaluate(()=>window.logicLabTestAPI.renderCount());await page.mouse.move(logicRect.x+logicRect.width*.5,logicRect.y+logicRect.height*.5);await page.mouse.down();await page.mouse.move(logicRect.x+logicRect.width*.5+65,logicRect.y+logicRect.height*.5+28,{steps:6});await page.mouse.up();await page.waitForTimeout(120);const poseAfterDrag=await page.evaluate(()=>window.logicLabTestAPI.cameraPose()),framesAfterDrag=await page.evaluate(()=>window.logicLabTestAPI.renderCount()),contextLost=await page.evaluate(()=>window.logicLabTestAPI.contextLost());if(poseBeforeDrag.every((v,i)=>Math.abs(v-poseAfterDrag[i])<1e-5)||framesAfterDrag<=framesBeforeDrag||contextLost)throw Error('logic orbit drag/render/context check failed');
 console.log('Logic toolbar, camera presets/zoom and both camera rails PASS');
 await page.locator('[data-tab="dc"]').click();await page.waitForTimeout(800);
 const dcToggle=page.locator('#tab-dc .dc-workbench-collapse');if(await dcToggle.count()!==1)throw Error('DC toolbar handle missing');
 await dcToggle.click();if(await dcToggle.getAttribute('aria-expanded')!=='false'||await page.locator('#tab-dc .dc-ribbon-pages').isVisible())throw Error('DC toolbar collapse failed');
 await dcToggle.click();if(await dcToggle.getAttribute('aria-expanded')!=='true')throw Error('DC toolbar expand failed');
 const stage=page.locator('#dcStageWrap');await stage.scrollIntoViewIfNeeded();await page.waitForTimeout(300);
 for(const [id,value] of [['dcCameraPanHorizontal','70'],['dcCameraPanVertical','75']]){
  const rail=page.locator('#'+id);
  const hit=await rail.evaluate(el=>{const r=el.getBoundingClientRect(),e=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return !!e&&(e===el||el.contains(e));});
  if(!hit)throw Error(id+' is not hit-testable');
  const before=await page.evaluate(()=>window.dc3dTestAPI.cameraPose());
  await rail.evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));},value);
  const after=await page.evaluate(()=>window.dc3dTestAPI.cameraPose());
  if(before.every((v,i)=>Math.abs(v-after[i])<1e-5))throw Error(id+' did not move DC camera');
 }
 const canvas=page.locator('#dcStageWrap canvas.dc-canvas3d'),rect=await canvas.boundingBox();if(!rect)throw Error('DC canvas missing');
 const x=rect.x+rect.width*.55,y=rect.y+rect.height*.5,beforeRight=await page.evaluate(()=>window.dc3dTestAPI.cameraPose());
 await page.mouse.move(x,y);await page.mouse.down({button:'right'});await page.mouse.move(x+65,y+30,{steps:5});await page.mouse.up({button:'right'});await page.waitForTimeout(100);
 const afterRight=await page.evaluate(()=>window.dc3dTestAPI.cameraPose());
 if(beforeRight.every((v,i)=>Math.abs(v-afterRight[i])<1e-5))throw Error('right mouse drag did not pan DC camera');
 if(errors.length)throw Error(errors.join('\n'));
 const mobile=await browser.newPage({viewport:{width:390,height:844}});mobile.setDefaultTimeout(10000);await mobile.goto(BASE+'/',{waitUntil:'domcontentloaded',timeout:20000});await mobile.waitForSelector('#welcomeEnter');await mobile.click('#welcomeEnter');await mobile.locator('[data-tab="simulator"]').click();const ml=mobile.locator('#tab-simulator .ribbon-collapse-toggle');await ml.click();if(await ml.getAttribute('aria-expanded')!=='false')throw Error('mobile logic toolbar collapse failed');await ml.click();await mobile.locator('[data-tab="dc"]').click();const md=mobile.locator('#tab-dc .dc-workbench-collapse');await md.click();if(await md.getAttribute('aria-expanded')!=='false')throw Error('mobile DC toolbar collapse failed');await md.click();console.log('Mobile toolbar collapse/expand PASS');await mobile.close();
 console.log('DC toolbar, both camera rails and right mouse pan PASS; page errors=0');
 await browser.close();
})().catch(e=>{console.error('FAIL',e.stack||e);process.exit(1);});
