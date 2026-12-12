const { chromium } = require('playwright');
(async () => {
  let browser;
  try { browser = await chromium.launch(); }
  catch (e) { try { browser = await chromium.launch({channel:'msedge'}); } catch (e2) { browser = await chromium.launch({channel:'chrome'}); } }
  const out = {};
  for (const theme of ['light','dark']) for (const width of [390,1440]) {
    const page = await browser.newPage({viewport:{width,height:900}});
    const errors=[]; page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(t=>localStorage.setItem('logicLabTheme',t),theme);
    await page.goto('http://127.0.0.1:3456/',{waitUntil:'load'});
    await page.click('#welcomeEnter'); await page.click('[data-tab="dc"]'); await page.waitForTimeout(350);
    const group=await page.locator('#tab-dc .dc-ribbon-group').filter({has:page.locator('.dc-color-picks')}).evaluate(g=>{
      const b=g.querySelector('.dc-ribbon-group-collapse'), sw=g.querySelector('.dc-color-picks');
      const r=x=>{const z=x.getBoundingClientRect();return {x:z.x,y:z.y,right:z.right,bottom:z.bottom,width:z.width,height:z.height};};
      const a=r(b),c=r(sw);
      return {group:r(g),button:a,swatches:c,overlap:a.x<c.right&&a.right>c.x&&a.y<c.bottom&&a.bottom>c.y};
    });
    out[theme+'-'+width]={group,docWidth:await page.evaluate(()=>document.documentElement.scrollWidth),errors};
    await page.close();
  }
  await browser.close(); console.log(JSON.stringify(out,null,2));
})().catch(e=>{console.error(e);process.exit(1);});
