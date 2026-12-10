const { chromium } = require('playwright');
(async () => {
  let browser;
  try { browser = await chromium.launch(); }
  catch (e) { try { browser = await chromium.launch({channel:'msedge'}); } catch (e2) { browser = await chromium.launch({channel:'chrome'}); } }
  const out = {};
  for (const theme of ['light','dark']) for (const width of [390,768,1440]) {
    const page = await browser.newPage({viewport:{width,height:900}});
    const errors=[]; page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(t=>localStorage.setItem('logicLabTheme',t),theme);
    await page.goto('http://127.0.0.1:3456/',{waitUntil:'load',timeout:20000});
    await page.click('#welcomeEnter');
    const tabs=['simulator','dc','catalog'];
    const results={};
    for (const tab of tabs) {
      await page.click('[data-tab="'+tab+'"]'); await page.waitForTimeout(300);
      results[tab]=await page.evaluate(()=>{
        const visible=e=>!!(e.offsetWidth||e.offsetHeight||e.getClientRects().length);
        const docW=document.documentElement.scrollWidth;
        const selectors='h1,h2,h3,h4,p,button,label,a,.dc-ribbon-note,.dc-ribbon-group>span,.catalog-header,.catalog-card,.help-dialog';
        const clipped=[...document.querySelectorAll(selectors)].filter(e=>visible(e)&&e.clientWidth>0&&e.scrollWidth>e.clientWidth+3).map(e=>({tag:e.tagName,cls:typeof e.className==='string'?e.className:'',id:e.id,text:(e.innerText||e.getAttribute('aria-label')||'').trim().slice(0,55),client:e.clientWidth,scroll:e.scrollWidth})).slice(0,20);
        const buttons=[...document.querySelectorAll('#tab-'+(document.querySelector('[data-tab="'+(document.querySelector('.tab-btn.active')?.dataset.tab||'')+'"]')?.dataset.tab||'')+' button')].filter(visible);
        const buttonSizes=buttons.map(b=>Math.round(b.getBoundingClientRect().height)).filter(h=>h>0);
        return {docWidth:docW,viewport:innerWidth,overflow:docW>innerWidth+1,clipped,buttonCount:buttonSizes.length,buttonHeights:[...new Set(buttonSizes)].sort((a,b)=>a-b)};
      });
    }
    await page.click('[data-tab="simulator"]'); await page.click('.header-help-btn'); await page.waitForTimeout(250);
    results.help=await page.evaluate(()=>{
      const d=document.querySelector('.help-dialog'),r=d?.getBoundingClientRect();
      return {visible:!!d&&!document.querySelector('#helpOverlay').hidden,width:r?.width,viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth,overflow:document.documentElement.scrollWidth>innerWidth+1};
    });
    out[theme+'-'+width]={results,errors};
    await page.close();
  }
  await browser.close(); console.log(JSON.stringify(out,null,2));
})().catch(e=>{console.error(e);process.exit(1);});
