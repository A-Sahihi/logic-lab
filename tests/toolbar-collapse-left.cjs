const { chromium } = require('playwright');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 const errors=[];
 async function check(viewport,label){
  const page=await browser.newPage({viewport});
  page.on('pageerror',e=>errors.push(label+': '+e.message));
  await page.goto(process.env.BASE_URL||'http://127.0.0.1:3461/',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('#welcomeEnter');
  await page.click('#welcomeEnter');
  await page.locator('[data-tab="simulator"]').click();
  await page.waitForSelector('#tab-simulator .ribbon-collapse-toggle');
  const open=await page.evaluate(()=>{
   const r=document.querySelector('#tab-simulator .ribbon-bar');
   const b=r.querySelector('.ribbon-collapse-toggle').getBoundingClientRect();
   const c=r.querySelector('.ribbon-collapse-content').getBoundingClientRect();
   const rb=r.getBoundingClientRect();
   return {buttonLeft:b.left,buttonRight:b.right,contentLeft:c.left,contentRight:c.right,ribbonLeft:rb.left,expanded:r.querySelector('.ribbon-collapse-toggle').getAttribute('aria-expanded'),controls:!!r.querySelector('#presetSelect')&&!!r.querySelector('#clearBoardBtn')};
  });
  if(!(open.buttonRight < open.contentLeft))throw new Error(label+' open toggle is not left of ribbon content: '+JSON.stringify(open));
  if(open.expanded!=='true'||!open.controls)throw new Error(label+' ribbon content or expanded state changed: '+JSON.stringify(open));
  await page.locator('#tab-simulator .ribbon-collapse-toggle').click();
  const closed=await page.evaluate(()=>{
   const r=document.querySelector('#tab-simulator .ribbon-bar'),b=r.querySelector('.ribbon-collapse-toggle').getBoundingClientRect(),rb=r.getBoundingClientRect();
   return {buttonLeft:b.left,buttonRight:b.right,ribbonLeft:rb.left,expanded:r.querySelector('.ribbon-collapse-toggle').getAttribute('aria-expanded'),contentDisplay:getComputedStyle(r.querySelector('.ribbon-collapse-content')).display};
  });
  if(closed.buttonLeft-ribbonOffset(closed)>28)throw new Error(label+' collapsed toggle is not at left edge: '+JSON.stringify(closed));
  if(closed.expanded!=='false'||closed.contentDisplay!=='none')throw new Error(label+' collapse interaction failed: '+JSON.stringify(closed));
  await page.locator('#tab-simulator .ribbon-collapse-toggle').click();
  const restored=await page.locator('#tab-simulator .ribbon-collapse-toggle').getAttribute('aria-expanded');
  if(restored!=='true')throw new Error(label+' expand interaction failed.');
  console.log(label+': PASS '+JSON.stringify({open,closed}));
  await page.close();
 }
 function ribbonOffset(v){return v.ribbonLeft;}
 await check({width:1440,height:900},'desktop');
 await check({width:390,height:844},'mobile');
 if(errors.length)throw new Error(errors.join('\n'));
 await browser.close();
})().catch(e=>{console.error(e.stack||e);process.exit(1);});
