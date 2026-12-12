(() => {
  const $ = (s, r=document) => r.querySelector(s);
  const $$ = (s, r=document) => [...r.querySelectorAll(s)];
  document.addEventListener('DOMContentLoaded', () => {
    // Two site-wide themes: dark and warm light.
    const themeButton=$('#themePickerTrigger'), themeMenu=$('#themePickerMenu');
    let savedTheme = null;
    try { savedTheme = localStorage.getItem('logicLabTheme'); } catch (_) {}
    const initialTheme = ['dark','light'].includes(savedTheme)
      ? savedTheme
      : (document.documentElement.dataset.siteTheme || 'light');
    document.documentElement.dataset.siteTheme = initialTheme;
    document.body.dataset.siteTheme = initialTheme;
    themeButton?.addEventListener('click',()=>{const open=themeMenu.hidden;themeMenu.hidden=!open;themeButton.setAttribute('aria-expanded',String(open));});
    $$('[data-theme-choice]').forEach(b=>b.addEventListener('click',()=>{document.documentElement.dataset.siteTheme=b.dataset.themeChoice;document.body.dataset.siteTheme=b.dataset.themeChoice;localStorage.setItem('logicLabTheme',b.dataset.themeChoice);themeMenu.hidden=true;themeButton?.setAttribute('aria-expanded','false');}));
    document.addEventListener('click',e=>{if(!e.target.closest('#themePicker')){if(themeMenu)themeMenu.hidden=true;themeButton?.setAttribute('aria-expanded','false');}});

    // Catalog: switch between logic and DC component collections and search within the active collection.
    window.catalogActiveLab='logic';
    const catalogSearch=$('#catalogSearch'), filterBar=$('#catalogFilters');
    function resetCatalogFilters(){filterBar?.querySelectorAll('.filter-chip').forEach((b,i)=>b.classList.toggle('active',i===0));}
    $$('[data-catalog-lab]').forEach(b=>b.addEventListener('click',()=>{
      window.catalogActiveLab=b.dataset.catalogLab;
      $$('[data-catalog-lab]').forEach(x=>x.classList.toggle('active',x===b));
      resetCatalogFilters(); if(catalogSearch)catalogSearch.value=''; window.renderCatalog?.('all');
    }));
    catalogSearch?.addEventListener('input',()=>window.renderCatalog?.(filterBar?.querySelector('.filter-chip.active')?.dataset.cat||'all'));

    // The logic lab no longer reserves a permanent side panel. Original controls are moved, not cloned.
    const stage=$('#boardStage'), sidebar=$('#tab-simulator .sidebar'), palette=$('#toolPalette');
    if(stage&&sidebar&&palette){
      const cards=$$('.panel-card',sidebar), sourceCard=cards[0], settingsCard=cards[1], statusCard=$('#inspectorCard');
      const bbGroup=$('#breadboardType')?.closest('.control-group');
      const psuGroup=$('#psuType')?.closest('.control-group');
      const psuBox=$('#psuBox'); const subOptions=$('#subOptions');
      const panelHost=stage.closest('.workspace')||stage.parentElement;
      const makePanel=(id,title)=>{let p=document.createElement('section');p.className='logic-float-panel';p.id=id;p.hidden=true;let h=document.createElement('h3');h.textContent=title;p.append(h);panelHost.append(p);return p;};
      const bbPanel=makePanel('logicBreadboardPanel','انتخاب بردبورد');
      const psuPanel=makePanel('logicPowerPanel','منبع تغذیه');
      const wirePanel=makePanel('logicWirePanel','تنظیمات ابزار');
      const statusPanel=makePanel('logicStatusPanel','وضعیت و راهنمای لحظه‌ای');
      if(bbGroup)bbPanel.append(bbGroup);
      if(psuGroup)psuPanel.append(psuGroup);
      if(psuBox)psuPanel.append(psuBox);
      if(subOptions)wirePanel.append(subOptions);
      if(statusCard){statusPanel.append(statusCard.querySelector('#statusMessage'));statusPanel.append(statusCard.querySelector('#selectedDetails'));}
      sidebar.hidden=true; sidebar.setAttribute('aria-hidden','true');
      if(getComputedStyle(panelHost).position==='static')panelHost.style.position='relative';
      const placePanelBesideButton=(panel,button)=>{
        const sr=panelHost.getBoundingClientRect(),br=button.getBoundingClientRect();
        const panelWidth=panel.offsetWidth||330,panelHeight=panel.offsetHeight||220;
        const rightSpace=sr.right-br.right-10,leftSpace=br.left-sr.left-10;
        let left=8,top=br.top-sr.top;
        if(rightSpace>=panelWidth)left=br.right-sr.left+10;
        else if(leftSpace>=panelWidth)left=br.left-sr.left-panelWidth-10;
        else{
          const below=br.bottom-sr.top+10,above=br.top-sr.top-panelHeight-10;
          if(below+panelHeight<=sr.height-8)top=below;
          else if(above>=8)top=above;
          else top=Math.max(8,Math.min(below,Math.max(8,sr.height-panelHeight-8)));
        }
        left=Math.max(8,Math.min(left,Math.max(8,sr.width-panelWidth-8)));
        top=Math.max(8,Math.min(top,Math.max(8,sr.height-panelHeight-8)));
        const controls=$$('.tool-btn,.instant-guide-btn',palette).filter(item=>item!==button&&!item.hidden);
        const overlapsControl=controls.some(item=>{
          const r=item.getBoundingClientRect(),x=r.left-sr.left,y=r.top-sr.top;
          return left<x+r.width+6&&left+panelWidth>x-6&&top<y+r.height+6&&top+panelHeight>y-6;
        });
        if(overlapsControl){
          const paletteRect=palette.getBoundingClientRect();
          const rightOfPalette=paletteRect.right-sr.left+10,leftOfPalette=paletteRect.left-sr.left-panelWidth-10;
          const below=paletteRect.bottom-sr.top+10,above=paletteRect.top-sr.top-panelHeight-10;
          if(rightOfPalette+panelWidth<=sr.width-8)left=rightOfPalette;
          else if(leftOfPalette>=8)left=leftOfPalette;
          else if(below+panelHeight<=sr.height-8)top=below;
          else if(above>=8)top=above;
          else top=Math.max(8,Math.min(below,Math.max(8,sr.height-panelHeight-8)));
        }
        const viewportTopLimit=window.innerHeight-sr.top-panelHeight-8;
        const hostTopLimit=sr.height-panelHeight-8;
        top=Math.max(8,Math.min(top,Math.max(8,Math.min(hostTopLimit,viewportTopLimit))));
        panel.style.left=left+'px';panel.style.right='auto';panel.style.top=top+'px';
      };
      let activeAnchoredPanel=null,activeAnchorButton=null;
      const addRailButton=(id,label,symbol,panel)=>{
        const b=document.createElement('button');b.type='button';b.className='tool-btn logic-rail-action';b.id=id;b.title=label;b.setAttribute('aria-label',label);b.innerHTML='<span class="tool-symbol">'+symbol+'</span>';palette.prepend(b);
        b.addEventListener('click',()=>{
          const willOpen=panel.hidden;
          [bbPanel,psuPanel,wirePanel,statusPanel].forEach(p=>p.hidden=true);
          $$('.logic-rail-action',palette).forEach(x=>x.classList.remove('active'));
          if(willOpen){panel.hidden=false;placePanelBesideButton(panel,b);activeAnchoredPanel=panel;activeAnchorButton=b;b.classList.add('active');}
          else{activeAnchoredPanel=null;activeAnchorButton=null;}
        });
      };
      window.addEventListener('resize',()=>{if(activeAnchoredPanel&&!activeAnchoredPanel.hidden&&activeAnchorButton)placePanelBesideButton(activeAnchoredPanel,activeAnchorButton);});
      addRailButton('logicBreadboardBtn','انتخاب بردبورد','▦',bbPanel);
      addRailButton('logicPowerBtn','انتخاب منبع تغذیه','⏚',psuPanel);
      [['logicBreadboardBtn',bbPanel],['logicPowerBtn',psuPanel]].forEach(([id,panel])=>{const b=document.getElementById(id);b?.addEventListener('click',()=>{if(!panel.hidden)anchorPanel(panel,b);});});
      const anchorPanel=(panel,anchor)=>{const s=stage.getBoundingClientRect(),a=anchor.getBoundingClientRect();const pw=panel.offsetWidth||300,ph=panel.offsetHeight||200;let left=a.right-s.left+10;if(left+pw>s.width-8)left=a.left-s.left-pw-10;left=Math.max(8,left);let top=a.top-s.top-6;top=Math.max(8,Math.min(top,s.height-ph-8));panel.style.left=left+'px';panel.style.right='auto';panel.style.top=top+'px';};
      const clear=$('#clearBoardBtn');
      // Wire and LED colors now open from their own tool buttons; no separate color button is needed.
      palette.addEventListener('click',e=>{
        const toolButton=e.target.closest('.tool-btn[data-tool]');
        if(!toolButton)return;
        const tool=toolButton.dataset.tool;
        [bbPanel,psuPanel,wirePanel,statusPanel].forEach(panel=>panel.hidden=true);
        $$('.logic-rail-action',palette).forEach(button=>button.classList.remove('active'));
        if(tool==='wire'||tool==='led'){
          const heading=wirePanel.querySelector('h3');
          if(heading)heading.textContent=tool==='led'?'انتخاب رنگ LED':'انتخاب رنگ سیم رابط';
          wirePanel.hidden=false;anchorPanel(wirePanel,toolButton);
        }
        if(tool==='ic'||tool==='resistor'){
          const heading=wirePanel.querySelector('h3');
          if(heading)heading.textContent=tool==='ic'?'انتخاب آی‌سی (سری 74xx)':'مقدار مقاومت';
          wirePanel.hidden=false;anchorPanel(wirePanel,toolButton);
        }
      });
      if(clear){const hint=document.createElement('button');hint.type='button';hint.id='instantGuideBtn';hint.className='instant-guide-btn';hint.textContent='✦ راهنمای لحظه‌ای';hint.title='راهنمای سریع وضعیت فعلی';clear.parentElement.append(hint);hint.style.setProperty('--guide-glow-hue',String(Math.floor(Math.random()*360))+'deg');hint.addEventListener('click',()=>{const willOpen=statusPanel.hidden;[bbPanel,psuPanel,wirePanel,statusPanel].forEach(p=>p.hidden=true);statusPanel.hidden=!willOpen;});}
      const toolDrawer=document.querySelector('#toolDrawer'),cameraControls=document.querySelector('#cameraControls');
      if(toolDrawer&&cameraControls){const separator=document.createElement('div');separator.className='drawer-separator';toolDrawer.insertBefore(separator,cameraControls);}
      const toolbar=document.querySelector('#tab-simulator .workspace-toolbar');
      if(toolbar){const alert=document.querySelector('#alertBanner');const stage=document.querySelector('#boardStage');if(alert&&stage){alert.classList.add('board-alert-overlay');stage.append(alert);}toolbar.remove();document.querySelector('#tab-simulator .bottom-bar')?.remove();}
      stage.addEventListener('click',e=>{if(e.target.closest('.logic-float-panel')||e.target.closest('.logic-rail-action'))return; if(!e.target.closest('.tool-palette'))[bbPanel,psuPanel,wirePanel,statusPanel].forEach(p=>p.hidden=true);});
      document.addEventListener('keydown',e=>{if(e.key==='Escape'){[bbPanel,psuPanel,wirePanel,statusPanel].forEach(p=>p.hidden=true);$$('.logic-rail-action',palette).forEach(x=>x.classList.remove('active'));activeAnchoredPanel=null;activeAnchorButton=null;}});
    }
  });
})();

// Keep the theme control on the Welcome screen; align only the remaining header controls.
document.addEventListener('DOMContentLoaded',()=>{
 const nav=document.querySelector('.main-tabs');
 if(nav){const dc=nav.querySelector('[data-tab="dc"]'),catalog=nav.querySelector('[data-tab="catalog"]'),help=nav.querySelector('.header-help-btn');if(dc&&catalog)nav.insertBefore(catalog,dc.nextSibling);if(help)nav.append(help);}
 // Reflow the existing DC inspector API into three readable columns after every selection change.
 const box=document.getElementById('dcInspector');
 if(box){const organize=()=>{
   if(box.querySelector('.dc-inspector-columns'))return;
   const nodes=[...box.children];if(!nodes.length)return;
   const title=nodes.find(n=>n.tagName==='H2');
   const nameCol=document.createElement('section'),infoCol=document.createElement('section'),controlCol=document.createElement('section');
   nameCol.className='dc-inspector-column dc-inspector-name';infoCol.className='dc-inspector-column dc-inspector-info';controlCol.className='dc-inspector-column dc-inspector-controls';
   const head=(t)=>{const h=document.createElement('h4');h.textContent=t;return h;};
   nameCol.append(head('قطعه'));if(title){title.className='dc-component-name';nameCol.append(title);}
   const infoButton=document.createElement('button');infoButton.type='button';infoButton.className='dc-btn dc-info-toggle';infoButton.textContent='اطلاعات';infoButton.setAttribute('aria-expanded','true');nameCol.append(infoButton);
   infoCol.append(head('اطلاعات فنی'));controlCol.append(head('کنترل‌ها'));
   nodes.forEach(n=>{if(n===title)return;const isInfo=n.classList.contains('dc-status')||n.classList.contains('dc-spec-grid')||n.classList.contains('dc-inspector-empty')||n.tagName==='P';(isInfo?infoCol:controlCol).append(n);});
   infoCol.hidden=false;infoButton.addEventListener('click',()=>{infoCol.hidden=!infoCol.hidden;infoButton.setAttribute('aria-expanded',String(!infoCol.hidden));});
   const grid=document.createElement('div');grid.className='dc-inspector-columns';grid.append(nameCol,infoCol,controlCol);box.append(grid);
 };
 const observer=new MutationObserver(()=>{if(!box.querySelector('.dc-inspector-columns'))organize();});observer.observe(box,{childList:true});organize();
 }
});
