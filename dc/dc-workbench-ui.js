(() => {
  "use strict";
  const root = document.getElementById("dcLab");
  if (!root) return;
  const $ = (s, scope = root) => scope.querySelector(s);
  const $$ = (s, scope = root) => [...scope.querySelectorAll(s)];
  const slot = (selector, name) => { const n=$(selector), target=$('[data-dc-slot="' + name + '"]'); if(n&&target)target.append(n); return n; };
  const toolbar = $(".dc-toolbar");
  const workbenchShell = $(".dc-workbench-shell");
  if (workbenchShell && !workbenchShell.querySelector('.dc-workbench-collapse')) {
    const toggle = document.createElement('button'); toggle.type = 'button'; toggle.className = 'dc-workbench-collapse';
    toggle.setAttribute('aria-expanded', 'true'); toggle.setAttribute('aria-label', 'Collapse toolbar'); toggle.title = toggle.getAttribute('aria-label'); toggle.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 10l5-5 5 5"/></svg>';
    workbenchShell.prepend(toggle); let open = true; try { open = localStorage.getItem('dcWorkbenchRibbonOpen') !== 'false'; } catch (_) {}
    const sync = () => { workbenchShell.classList.toggle('is-collapsed', !open); toggle.setAttribute('aria-expanded', String(open)); toggle.setAttribute('aria-label', open ? 'Collapse toolbar' : 'Expand toolbar'); toggle.title = toggle.getAttribute('aria-label'); toggle.querySelector('svg').style.transform = open ? 'none' : 'rotate(180deg)'; };
    sync(); toggle.addEventListener('click', () => { open = !open; try { localStorage.setItem('dcWorkbenchRibbonOpen', String(open)); } catch (_) {} sync(); });
  }
  ["dcUndo","dcRedo","dcSave","dcLoad"].forEach(id=>slot("#"+id,"quick"));
  ["dcRotate","dcDelete"].forEach(id=>slot("#"+id,"edit"));
  ["dcExport","dcImportButton","dcImportFile"].forEach(id=>slot("#"+id,"files"));slot("#dcClear","edit");
  slot("#dcExperiments","experiments");
  ["dcViewTop","dcViewPerspective","dcViewReset","dcViewFocus"].forEach(id=>slot("#"+id,"camera"));
  const colors=$(".dc-color-picks"); if(colors)$('[data-dc-slot="wiring"]').append(colors);
  if(toolbar && !toolbar.querySelector("button,select,input,textarea"))toolbar.remove();
  const titles={dcUndo:"واگرد (Ctrl+Z)",dcRedo:"ازنو (Ctrl+Y)",dcSave:"ذخیرهٔ میز (Ctrl+S)",dcLoad:"بارگذاری ذخیره",dcRotate:"چرخش قطعه (R)",dcDelete:"حذف قطعه (Delete)",dcExport:"خروجی JSON",dcImportButton:"ورود JSON",dcClear:"پاک کردن میز",dcViewTop:"نمای بالا",dcViewPerspective:"نمای پرسپکتیو",dcViewReset:"بازنشانی دوربین",dcViewFocus:"تمرکز روی قطعه (F)"};
  const iconPaths={dcUndo:"M3 7h8a4 4 0 1 1 0 8H9M3 7l4-4M3 7l4 4",dcRedo:"M13 7H5a4 4 0 1 0 0 8h2M13 7 9 3m4 4-4 4",dcSave:"M3 3h10l3 3v10H3zM5 3v5h8V3M5 16v-5h8v5",dcLoad:"M4 3h8l4 4v9H4zM12 3v4h4",dcRotate:"M4 7a6 6 0 1 1-1 5M4 7V3M4 7h4",dcDelete:"M4 5h8l-1 11H5zM3 5h10M6 5V3h4v2",dcExport:"M8 3v9m-3-3 3 3 3-3M3 13v4h10v-4",dcImportButton:"M8 13V4m-3 3 3-3 3 3M3 13v4h10v-4",dcClear:"M3 3l10 10M13 3 3 13",dcViewTop:"M3 11l5-8 5 8z",dcViewPerspective:"M3 4l10 2v8l-10-2z",dcViewReset:"M4 8a5 5 0 1 1 1 5M4 8V4M4 8h4",dcViewFocus:"M3 3h4M3 3v4M13 3h-4M13 3v4M3 13h4M3 13v-4M13 13h-4M13 13v-4"};
  Object.entries(titles).forEach(([id,title])=>{const n=document.getElementById(id);if(n){n.title=title;if(iconPaths[id]){const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");svg.setAttribute("viewBox","0 0 16 16");svg.setAttribute("class","dc-icon");svg.setAttribute("aria-hidden","true");const path=document.createElementNS("http://www.w3.org/2000/svg","path");path.setAttribute("d",iconPaths[id]);svg.append(path);n.prepend(svg);n.classList.add("dc-office-command");}}});
  $$(".dc-ribbon-tab").forEach(t=>t.title="نمایش فرمان‌های بخش "+t.textContent.trim());
  $$("[data-dc-insert]").forEach(b=>b.title="درج "+b.textContent.trim());
  $$("[data-dc-bottom]",document).forEach(b=>b.title="نمایش پنل "+b.textContent.trim());
  const activateRibbon=name=>{
    $$("[data-dc-ribbon-tab]").forEach(t=>{const a=t.dataset.dcRibbonTab===name;t.classList.toggle("is-active",a);t.setAttribute("aria-selected",String(a));});
    $$("[data-dc-ribbon-page]").forEach(p=>{const a=p.dataset.dcRibbonPage===name;p.hidden=!a;p.classList.toggle("is-active",a);});
  };
  $$(".dc-ribbon-tab").forEach(t=>t.addEventListener("click",()=>{if(!t.hidden)activateRibbon(t.dataset.dcRibbonTab);}));
  $$("[data-dc-insert]").forEach(b=>b.addEventListener("click",()=>window.dcLabAPI?.addComponent(b.dataset.dcInsert)));
  const library=$(".dc-palette-panel");
  const dcLayout=$(".dc-layout");
  const toolDrawer=document.createElement("aside");toolDrawer.className="dc-tool-drawer stage-drawer is-collapsed";toolDrawer.setAttribute("aria-label","\u06a9\u0634\u0648\u06cc \u06cc\u06a9\u067e\u0627\u0631\u0686\u0647 \u0627\u0628\u0632\u0627\u0631\u0647\u0627\u06cc \u0622\u0632\u0645\u0627\u06cc\u0634\u06af\u0627\u0647 DC");
  const toolGroups=[["view3d","3D","نمای سه‌بعدی",[["view","دوربین و نما"]]],["construction","P","ساخت مدار",[["parts","قطعات"],["wiring","اتصالات"]]],["properties","i","مشخصات",[["inspector","مشخصات و تنظیمات"]]],["testing","V","ابزار آزمایش",[["measurement","اندازه‌گیری"],["experiments","آزمایش‌ها و راهنما"]]],["analysis","A","تحلیل و نتایج",[["analysis","تحلیل"]]]];
  const rail=document.createElement("div");rail.className="dc-tool-rail";rail.setAttribute("role","toolbar");rail.setAttribute("aria-label","\u062f\u0633\u062a\u0647\u200c\u0628\u0646\u062f\u06cc \u0627\u0628\u0632\u0627\u0631\u0647\u0627");
  const toolToggle=document.createElement("button");toolToggle.type="button";toolToggle.className="dc-tool-drawer-toggle";toolToggle.setAttribute("aria-expanded","false");toolToggle.setAttribute("aria-label","\u0628\u0627\u0632 \u06a9\u0631\u062f\u0646 \u06a9\u0634\u0648\u06cc \u0627\u0628\u0632\u0627\u0631\u0647\u0627");toolToggle.textContent="\u2039";rail.append(toolToggle);
  const toolPanels=document.createElement("div");toolPanels.className="dc-tool-panels";
  const toolCategories=[];const childButtons=[];const groupOf={};const lastChild={};
  toolGroups.forEach(([gkey,icon,label,children],gi)=>{children.forEach(([ck])=>{groupOf[ck]=gkey;});lastChild[gkey]=children[0][0];const button=document.createElement("button");button.type="button";button.className="dc-tool-category"+(gi===0?" is-active":"");button.dataset.dcToolCategory=gkey;button.setAttribute("aria-pressed",String(gi===0));button.setAttribute("aria-label",label);button.title=label;const mark=document.createElement("b");mark.textContent=icon;const caption=document.createElement("span");caption.textContent=label;button.append(mark,caption);rail.append(button);toolCategories.push(button);children.forEach(([ck,clabel],ci)=>{const panel=document.createElement("section");panel.className="dc-tool-panel";panel.dataset.dcToolPanel=ck;panel.hidden=!(gi===0&&ci===0);panel.setAttribute("aria-label",label+" – "+clabel);const heading=document.createElement("h3");heading.className="dc-tool-panel-title";heading.textContent=label;panel.append(heading);if(children.length>1){const nav=document.createElement("nav");nav.className="dc-tool-subtabs";children.forEach(([sk,sl])=>{const sb=document.createElement("button");sb.type="button";sb.className="dc-tool-subtab"+(sk===ck?" is-active":"");sb.dataset.dcToolSubtab=sk;sb.setAttribute("aria-pressed",String(sk===ck));sb.textContent=sl;sb.addEventListener("click",()=>showToolCategory(sk));nav.append(sb);childButtons.push(sb);});panel.append(nav);}const body=document.createElement("div");body.className="dc-tool-panel-body";body.dataset.dcToolSlot=ck;panel.append(body);toolPanels.append(panel);});});
  toolDrawer.append(rail,toolPanels);
  // Horizontal resize: drag the drawer's right edge (no corner handles).
  const stageEl=$("#dcStageWrap");
  const resizeHandle=document.createElement("div");resizeHandle.className="dc-tool-resize";resizeHandle.setAttribute("role","separator");resizeHandle.setAttribute("aria-orientation","vertical");resizeHandle.setAttribute("aria-label","تغییر عرض کشوی ابزارها");resizeHandle.title="کشیدن برای تغییر عرض";
  toolDrawer.append(resizeHandle);
  // Open/close handle (same style as the Logic Lab drawer tab). It forwards to the existing toolToggle, so the old top toggle is only hidden.
  const drawerHandle=document.createElement("button");drawerHandle.type="button";drawerHandle.className="dc-drawer-handle stage-drawer-handle";drawerHandle.setAttribute("aria-label","\u0628\u0627\u0632 \u0648 \u0628\u0633\u062a\u0647 \u06a9\u0631\u062f\u0646 \u06a9\u0634\u0648\u06cc \u0627\u0628\u0632\u0627\u0631\u0647\u0627");drawerHandle.innerHTML='<span class="drawer-chevron" aria-hidden="true">\u2039</span>';drawerHandle.addEventListener("click",()=>toolToggle.click());toolDrawer.append(drawerHandle);
  const TOOL_W_KEY="logic-lab-dc-tool-width",TOOL_W_MIN=220;
  const applyToolWidth=w=>{if(!stageEl)return;const stageW=stageEl.clientWidth;const max=stageW>0?Math.max(TOOL_W_MIN,stageW-80):700;const v=Math.round(Math.min(max,Math.max(TOOL_W_MIN,w)));stageEl.style.setProperty("--dc-tool-w",v+"px");return v;};
  try{const saved=Number(localStorage.getItem(TOOL_W_KEY));if(saved)applyToolWidth(saved);}catch(_){}
  resizeHandle.addEventListener("pointerdown",event=>{
    if(toolDrawer.classList.contains("is-collapsed"))return;
    event.preventDefault();
    const startX=event.clientX,startW=toolDrawer.getBoundingClientRect().width;
    resizeHandle.setPointerCapture(event.pointerId);toolDrawer.classList.add("is-resizing");
    const move=ev=>applyToolWidth(startW+(ev.clientX-startX));
    const up=()=>{resizeHandle.removeEventListener("pointermove",move);resizeHandle.removeEventListener("pointerup",up);resizeHandle.removeEventListener("pointercancel",up);toolDrawer.classList.remove("is-resizing");try{localStorage.setItem(TOOL_W_KEY,String(Math.round(toolDrawer.getBoundingClientRect().width)));}catch(_){}};
    resizeHandle.addEventListener("pointermove",move);resizeHandle.addEventListener("pointerup",up);resizeHandle.addEventListener("pointercancel",up);
  });
const stageWrap=$("#dcStageWrap");if(stageWrap){stageWrap.prepend(toolDrawer);}else if(dcLayout){dcLayout.insertBefore(toolDrawer,dcLayout.firstElementChild);}
  const setToolDrawerOpen=open=>{toolDrawer.classList.toggle("is-collapsed",!open);toolToggle.setAttribute("aria-expanded",String(open));toolToggle.setAttribute("aria-label",open?"\u0628\u0633\u062a\u0646 \u06a9\u0634\u0648\u06cc \u0627\u0628\u0632\u0627\u0631\u0647\u0627":"\u0628\u0627\u0632 \u06a9\u0631\u062f\u0646 \u06a9\u0634\u0648\u06cc \u0627\u0628\u0632\u0627\u0631\u0647\u0627");toolToggle.textContent=open?"\u2039":"\u203a";toolToggle.title=toolToggle.getAttribute("aria-label");};
  let revealChild=()=>{};
  const showToolCategory=key=>{const gkey=groupOf[key]||key;lastChild[gkey]=key;toolPanels.querySelectorAll("[data-dc-tool-panel]").forEach(panel=>{panel.hidden=panel.dataset.dcToolPanel!==key;});toolCategories.forEach(button=>{const active=button.dataset.dcToolCategory===gkey;button.classList.toggle("is-active",active);button.setAttribute("aria-pressed",String(active));});childButtons.forEach(b=>{const on=b.dataset.dcToolSubtab===key;b.classList.toggle("is-active",on);b.setAttribute("aria-pressed",String(on));});revealChild(key);setToolDrawerOpen(true);};
  toolCategories.forEach(button=>button.addEventListener("click",()=>showToolCategory(lastChild[button.dataset.dcToolCategory])));
  // A component selection is emitted on pointerup, just before the browser's click.
  // Remember it so the outside-click handler does not undo the Inspector opening.
  let lastComponentClickAt=0;
  window.addEventListener("dc:component-clicked",()=>{lastComponentClickAt=performance.now();showToolCategory("inspector");});
  toolToggle.addEventListener("click",()=>setToolDrawerOpen(toolDrawer.classList.contains("is-collapsed")));
  toolDrawer.addEventListener("keydown",event=>{if(event.key==="Escape"&&!toolDrawer.classList.contains("is-collapsed")){event.preventDefault();setToolDrawerOpen(false);toolToggle.focus();}});
  // Auto-close the DC tool drawer whenever the user clicks outside the drawer.
  document.addEventListener("click",event=>{
    if(toolDrawer.classList.contains("is-collapsed"))return;
    if(toolDrawer.contains(event.target))return;
    // A 3D part is selected on pointerup; the following click targets the canvas.
    // Do not interpret that same interaction as a request to close the drawer.
    const clicked3DCanvas=event.target?.tagName==="CANVAS"&&stageWrap?.contains(event.target);
    if(clicked3DCanvas&&performance.now()-lastComponentClickAt<500)return;
    // Defer ordinary outside clicks until the remaining click handlers finish.
    window.setTimeout(()=>{
      if(!toolDrawer.classList.contains("is-collapsed"))setToolDrawerOpen(false);
    },0);
  },true);

const insertPage=$("[data-dc-ribbon-page=insert]"),insertGroup=$(".dc-ribbon-group",insertPage),insertBody=$(".dc-ribbon-group-body",insertGroup);
const placement=document.createElement("div");placement.className="dc-placement-options";
const resistance=$("#dcPlacementResistance",root),tolerance=$("#dcTolerancePlacement",root);
if(resistance){const w=document.createElement("label");w.className="dc-placement-field";w.append("مقاومت بعدی ",resistance);placement.append(w);}
if(tolerance){const w=document.createElement("label");w.className="dc-placement-field";w.append(tolerance,document.createTextNode(" تلورانس ±۵٪"));placement.append(w);}
insertBody?.append(placement);
$$(".dc-placement-options").forEach(n=>{if(n!==placement&&!n.contains(placement)&&!placement.contains(n))n.remove();});
const filesSlot=$("[data-dc-slot=files]");const advanced=document.createElement("details");advanced.className="dc-advanced-tools";advanced.open=true;advanced.innerHTML="<summary>ابزارهای پیشرفتهٔ JSON</summary><div class=dc-advanced-tools-body></div>";const advancedBody=$(".dc-advanced-tools-body",advanced);["dcExport","dcImportButton","dcImportFile"].forEach(id=>{const n=$("#"+id);if(n)advancedBody.append(n);});filesSlot?.append(advanced);
  const libraryToggle=$("#dcComponentDrawerToggle"),libraryClose=$("#dcComponentDrawerClose"),librarySearch=$(".dc-library-search",library);
  const libraryCategories=$$("[data-dc-category]",library),libraryCards=$$(".dc-part-card",library);
  let activeLibraryCategory="all";
  const filterLibrary=()=>{
    const query=(librarySearch?.value||"").trim().toLocaleLowerCase();
    libraryCards.forEach(card=>{
      const category=card.dataset.componentCategory||"";
      const search=(card.dataset.search||card.textContent||"").toLocaleLowerCase();
      card.hidden=!((activeLibraryCategory==="all"||category===activeLibraryCategory)&&(!query||search.includes(query)));
    });
  };
  const setLibraryOpen=open=>{
    if(!library||!libraryToggle)return;
    library.classList.toggle("is-open",open);
    library.setAttribute("aria-hidden",String(!open));
    library.inert=!open;
    libraryToggle.setAttribute("aria-expanded",String(open));
    libraryToggle.title=open?"بستن کتابخانه قطعات":"بازکردن کتابخانه قطعات";
    if(open)librarySearch?.focus();
  };
  libraryCards.forEach(card=>card.addEventListener("pointerdown",()=>{
    const closeAfterPlacement=()=>{
      window.removeEventListener("pointercancel",closeAfterPlacement);
      queueMicrotask(()=>setLibraryOpen(false));
    };
    window.addEventListener("pointerup",closeAfterPlacement,{once:true});
    window.addEventListener("pointercancel",closeAfterPlacement,{once:true});
  }));
  libraryToggle?.addEventListener("click",()=>setLibraryOpen(!library?.classList.contains("is-open")));
  libraryClose?.addEventListener("click",()=>{setLibraryOpen(false);libraryToggle?.focus();});
  librarySearch?.addEventListener("input",filterLibrary);
  libraryCategories.forEach(button=>button.addEventListener("click",()=>{
    activeLibraryCategory=button.dataset.dcCategory||"all";
    libraryCategories.forEach(item=>{const active=item===button;item.classList.toggle("is-active",active);item.setAttribute("aria-pressed",String(active));});
    filterLibrary();
  }));
  filterLibrary();
  library?.addEventListener("keydown",event=>{if(event.key==="Escape"){event.preventDefault();setLibraryOpen(false);libraryToggle?.focus();}});
  let layout={};try{layout=JSON.parse(localStorage.getItem("logic-lab-dc-workbench-layout-v1")||"{}");}catch{}
  const saveLayout=()=>localStorage.setItem("logic-lab-dc-workbench-layout-v1",JSON.stringify(layout));
  $$(".dc-ribbon-group").forEach((group,index)=>{const key="groupCollapsed"+index,button=document.createElement("button");button.type="button";button.className="dc-ribbon-group-collapse";button.textContent=layout[key]?"›":"⌄";button.title="جمع یا بازکردن گروه «"+(group.querySelector(":scope > span")?.textContent||"فرمان‌ها")+"»";button.setAttribute("aria-expanded",String(!layout[key]));group.classList.toggle("is-collapsed",!!layout[key]);button.addEventListener("click",()=>{layout[key]=!layout[key];group.classList.toggle("is-collapsed",layout[key]);button.setAttribute("aria-expanded",String(!layout[key]));button.textContent=layout[key]?"›":"⌄";saveLayout();});group.prepend(button);});
  const collapse=(panel,key)=>{if(!panel)return;const b=document.createElement("button");b.type="button";b.className="dc-panel-collapse";const sync=()=>{panel.classList.toggle("is-collapsed",!!layout[key]);b.textContent=layout[key]?"بازکردن پنل":"جمع‌کردن";b.setAttribute("aria-expanded",String(!layout[key]));};b.addEventListener("click",()=>{layout[key]=!layout[key];sync();saveLayout();});panel.prepend(b);sync();};
  const edu=document.querySelector("#tab-dc .dc-education"),cards=edu?[...edu.querySelectorAll(".dc-edu-card")]:[];
const dock=document.createElement("section");dock.className="dc-bottom-dock is-collapsed";dock.setAttribute("aria-label","پنل اطلاعات و تحلیل");
dock.innerHTML='<div class="dc-bottom-head"><strong>پنل اطلاعات و تحلیل</strong><div class="dc-bottom-tabs" role="tablist" aria-label="محتوای پنل"><button type="button" role="tab" data-dc-bottom="inspector" aria-selected="true">قطعهٔ انتخاب‌شده</button><button type="button" role="tab" data-dc-bottom="explanation" aria-selected="false">توضیح آزمایش</button><button type="button" role="tab" data-dc-bottom="table" aria-selected="false">جدول داده</button><button type="button" role="tab" data-dc-bottom="chart" aria-selected="false">نمودار V-I</button><button type="button" role="tab" data-dc-bottom="theory" aria-selected="false">محاسبهٔ تئوری</button><button type="button" role="tab" data-dc-bottom="safety" aria-selected="false">راهنما و ایمنی</button></div><button type="button" class="dc-bottom-collapse" aria-expanded="false" aria-label="بازکردن پنل">⌃</button></div><div class="dc-bottom-content"></div>';
const content=$(".dc-bottom-content",dock),inspector=$("#dcInspector");
const liveGuide=null;const panels={inspector,live:liveGuide,explanation:cards[0],theory:cards[1],table:cards[2],chart:cards[3],safety:cards[4]};
Object.entries(panels).forEach(([key,node])=>{if(node){node.dataset.dcPanelContent=key;if(key!=="inspector")node.dataset.dcEducation=key;content.append(node);}});
if(workbenchShell){const ribbonPages=$(".dc-ribbon-pages",workbenchShell);if(ribbonPages)ribbonPages.insertAdjacentElement("afterend",dock);else workbenchShell.append(dock);}else if(edu)edu.replaceWith(dock);else root.append(dock);if(edu)edu.remove();document.querySelector(".dc-selection-table-wrap")?.remove();
const bottomToggle=$(".dc-bottom-collapse",dock);
const setDockOpen=open=>{dock.classList.toggle("is-collapsed",!open);bottomToggle.setAttribute("aria-expanded",String(open));bottomToggle.setAttribute("aria-label",open?"بستن پنل":"بازکردن پنل");bottomToggle.textContent=open?"⌄":"⌃";};
const updateLiveGuide=()=>{if(!liveGuide)return;const data=window.dcLabAPI?.getLiveGuide?.();if(!data)return;const h=$("h3",liveGuide),p=$("p",liveGuide),ol=$("ol",liveGuide);h.textContent=data.title||"راهنمای لحظه‌ای";p.textContent=data.message||"";ol.replaceChildren();(data.steps||[]).forEach(step=>{const li=document.createElement("li");li.textContent=step;ol.append(li);});};
   let activeBottomKey="inspector";const showBottom=(key,open=true)=>{activeBottomKey=key;Object.entries(panels).forEach(([name,node])=>{if(node)node.hidden=name!==key;});$$("[data-dc-bottom]",dock).forEach(t=>{const yes=t.dataset.dcBottom===key;t.classList.toggle("is-active",yes);t.setAttribute("aria-selected",String(yes));});if(open)setDockOpen(true);if(key==="live")updateLiveGuide();};
$$("[data-dc-bottom]",dock).forEach(t=>t.addEventListener("click",()=>showBottom(t.dataset.dcBottom,true)));
$$("[data-dc-bottom-tab]").forEach(t=>t.addEventListener("click",()=>showBottom(t.dataset.dcBottomTab,true)));
bottomToggle.addEventListener("click",()=>setDockOpen(dock.classList.contains("is-collapsed")));
showBottom("inspector",false);
   window.addEventListener("dc:state-change",updateLiveGuide);window.addEventListener("dc:status-change",updateLiveGuide);document.addEventListener("click",event=>{if(event.target.closest("#tab-dc"))requestAnimationFrame(updateLiveGuide);},true);document.addEventListener("change",event=>{if(event.target.closest("#tab-dc"))requestAnimationFrame(updateLiveGuide);},true);updateLiveGuide();
   const syncZoom=value=>{if(value!=null){const label=$("#dcZoomLabel");if(label)label.textContent=Math.round(value)+"%";}};
   const bindViewControls=()=>{const view=window.dc3dViewAPI;if(!view)return;const grid=$("#dcGridToggle"),labels=$("#dcLabelsToggle"),quality=$("#dcQuality");if(grid){grid.checked=false;grid.addEventListener("change",()=>view.setGridVisible(grid.checked));view.setGridVisible(false);}if(labels){labels.checked=true;labels.addEventListener("change",()=>view.setLabelsVisible(labels.checked));view.setLabelsVisible(true);}if(quality){quality.value="auto";quality.addEventListener("change",()=>view.setQuality(quality.value));view.setQuality("auto");}syncZoom(view.getZoom());};
   window.addEventListener("dc:view-ready",bindViewControls);if(window.dc3dViewAPI)bindViewControls();
   window.addEventListener("dc:camera-change",e=>syncZoom(e.detail?.zoom));
   const bindPanRail=(id,axis)=>{const rail=$("#"+id);if(!rail)return;let previous=Number(rail.value)||50;let active=false;const reset=()=>{rail.value="50";previous=50;active=false;};rail.addEventListener("pointerdown",()=>{previous=Number(rail.value)||50;active=true;});rail.addEventListener("input",()=>{const current=Number(rail.value),delta=current-previous;previous=current;if(delta)window.dc3dViewAPI?.panBy(axis==="horizontal"?delta*.025:0,axis==="vertical"?-delta*.025:0);});rail.addEventListener("pointerup",reset);rail.addEventListener("pointercancel",reset);rail.addEventListener("change",()=>{if(active)reset();});};bindPanRail("dcCameraPanHorizontal","horizontal");bindPanRail("dcCameraPanVertical","vertical");
  const contextTab=$(".dc-context-tab");
  if(inspector&&contextTab){const observer=new MutationObserver(()=>{const selected=!$(".dc-inspector-empty",inspector);contextTab.hidden=!selected;const target=$('[data-dc-slot="context"]');if(selected&&target){const summary=inspector.textContent.replace(/جمع‌کردن/g,"").trim();contextTab.textContent=summary.includes("مولتی‌متر")?"ابزار مولتی‌متر":summary.includes("منبع")?"ابزار منبع تغذیه":"ابزار مقاومت";target.textContent=summary;if(activeBottomKey==="inspector"||dock.classList.contains("is-collapsed"))showBottom("inspector",true);}else{target?.replaceChildren();if($('[data-dc-ribbon-tab="context"]')?.classList.contains("is-active"))activateRibbon("home");}});observer.observe(inspector,{childList:true,subtree:true,characterData:true});}
  const active=()=>!document.getElementById("tab-dc")?.hidden&&document.getElementById("tab-dc")?.classList.contains("active")&&root.contains(document.activeElement);
  root.addEventListener("keydown",e=>{if(!active())return;if(["INPUT","SELECT","TEXTAREA"].includes(document.activeElement.tagName)||document.activeElement.isContentEditable)return;const k=e.key.toLowerCase();if((e.ctrlKey||e.metaKey)&&k==="s"){e.preventDefault();document.getElementById("dcSave")?.click();}else if(k==="f"){document.getElementById("dcViewFocus")?.click();}else if(k==="escape"){if(library?.classList.contains("is-open")){setLibraryOpen(false);libraryToggle?.focus();}else if(!dock.classList.contains("is-collapsed"))setDockOpen(false);}});
  root.addEventListener("focusin",e=>{if(e.target.matches("button,input,select,[tabindex]"))e.target.classList.add("dc-focus-visible");});root.addEventListener("focusout",e=>e.target.classList.remove("dc-focus-visible"));
  const setButtonTooltips=()=>$$("button:not([title])",root).forEach(b=>{const label=b.getAttribute("aria-label")||b.textContent.trim()||(b.dataset.wireColor?"انتخاب سیم "+b.dataset.wireColor:"فرمان آزمایشگاه");b.title=label;});setButtonTooltips();const tooltipObserver=new MutationObserver(setButtonTooltips);tooltipObserver.observe(root,{childList:true,subtree:true});
  $$("input,select",root).forEach(c=>{if(!c.title)c.title=c.getAttribute("aria-label")||c.previousElementSibling?.textContent?.trim()||"تنظیم آزمایشگاه";});
  $("#dcExperiments").title="بارگذاری یکی از شش آزمایش آماده";$("#dcQuality").title="تنظیم کیفیت گرافیک صحنه";
  activateRibbon("home");
  // Move original controls and panels to their drawer categories without cloning.
  const drawerSlot=key=>toolDrawer.querySelector('[data-dc-tool-slot="'+key+'"]');
  const moveNode=(node,key)=>{const target=drawerSlot(key);if(node&&target){target.append(node);return node;}return null;};
  const moveSelector=(selector,key)=>moveNode($(selector,root),key);
  const moveGroup=(selector,key)=>moveNode($(selector,workbenchShell),key);
  const quickSlot=$('[data-dc-slot="quick"]',workbenchShell),projectSlot=drawerSlot('project');
  if(quickSlot&&projectSlot)while(quickSlot.firstChild)projectSlot.append(quickSlot.firstChild);
  moveGroup('[data-dc-ribbon-page="home"] .dc-ribbon-group:has([data-dc-slot="edit"])','project');
  moveGroup('[data-dc-ribbon-page="home"] .dc-ribbon-group:has([data-dc-slot="wiring"])','wiring');
  moveGroup('[data-dc-ribbon-page="home"] .dc-ribbon-group:has(#dcMeterStatus)','measurement');
  moveGroup('[data-dc-ribbon-page="home"] .dc-ribbon-group:has([data-dc-slot="files"])','project');
  moveGroup('[data-dc-ribbon-page="insert"] .dc-ribbon-group','parts');
  moveGroup('[data-dc-ribbon-page="view"] .dc-ribbon-group:has([data-dc-slot="camera"])','view');
  moveGroup('[data-dc-ribbon-page="view"] .dc-ribbon-group:has(#dcZoomOut)','view');
  moveGroup('[data-dc-ribbon-page="view"] .dc-ribbon-group:has(#dcGridToggle)','view');
  moveGroup('[data-dc-ribbon-page="analysis"] .dc-ribbon-group','analysis');
  moveGroup('[data-dc-ribbon-page="experiments"] .dc-ribbon-group','experiments');
  moveSelector('#dcComponentDrawerToggle','parts');moveSelector('#dcComponentDrawer','parts');
  moveSelector('#dcInspector','inspector');moveSelector('#dcExperiments','experiments');
  cards.forEach((card,index)=>{if(card){card.hidden=false;moveNode(card,index===0||index===4?'experiments':'analysis');}});
  if(liveGuide){liveGuide.hidden=false;moveNode(liveGuide,'experiments');}
  moveSelector('.dc-workspace-head [data-help-open="dc"]','experiments');
  
  ['dcViewTop','dcViewPerspective','dcViewReset','dcViewFocus','dcZoomOut','dcZoomReset','dcZoomIn','dcGridToggle','dcLabelsToggle','dcQuality'].forEach(id=>moveSelector('#'+id,'view'));
  revealChild=key=>{
    if(key==='analysis'||key==='experiments'||key==='inspector'){
      const nodes=key==='analysis'?cards.slice(1,4):key==='experiments'?[cards[0],cards[4],liveGuide]:[inspector];
      nodes.forEach(node=>{if(node)node.hidden=false;});if(key==='experiments')updateLiveGuide();
    }
  };
  root.addEventListener('click',event=>{const button=event.target.closest('[data-dc-bottom-tab]');if(!button)return;event.preventDefault();event.stopImmediatePropagation();const key=button.dataset.dcBottomTab;const category=key==='explanation'?'experiments':'analysis';showToolCategory(category);const target=key==='explanation'?cards[0]:({theory:cards[1],table:cards[2],chart:cards[3]})[key];if(target){target.hidden=false;target.scrollIntoView({block:'nearest',behavior:'smooth'});}},true);
  // 3D section: ordered by how often a user reaches for each control while working in the scene.
  const viewBody=$('.dc-tool-panel-body[data-dc-tool-slot="view"]');
  if(viewBody){
    const pick=id=>$("#"+id);
    const toggle=id=>pick(id)?.closest(".dc-view-toggle")||pick(id);
    const grid=pick("dcGridToggle");if(grid){grid.checked=false;grid.dispatchEvent(new Event("change"));(grid.closest("label,.dc-view-toggle")||grid).style.setProperty("display","none");}
    const counters=[...viewBody.children].filter(n=>n.tagName==="SPAN");
    const row=(cls,ids)=>{const r=document.createElement("div");r.className=cls;ids.forEach(id=>{const n=pick(id);if(n)r.append(n);});return r;};
    const block=(title,nodes)=>{const d=document.createElement("div");d.className="dc-view-block";const h=document.createElement("h4");h.textContent=title;d.append(h);nodes.filter(Boolean).forEach(n=>d.append(n));viewBody.append(d);return d;};
    // Top of the section, first thing the user sees: Undo/Redo, zoom and the selected-part buttons, without headings.
    const top=document.createElement("div");top.className="dc-view-top";
    top.append(row("dc-history-row",["dcUndo","dcRedo"]),row("dc-zoom-row",["dcZoomReset"]),row("dc-part-row",["dcRotate","dcDelete"]));
    // Zoom +/−: inside the 3D viewport (bottom-right), same handlers as before.
    const zoomGroup=document.createElement("div");zoomGroup.className="viewport-zoom";zoomGroup.setAttribute("role","group");zoomGroup.setAttribute("aria-label","\u0628\u0632\u0631\u06af\u200c\u0646\u0645\u0627\u06cc\u06cc");
    ["dcZoomIn","dcZoomOut"].forEach(id=>{const n=document.getElementById(id);if(n){n.classList.remove("dc-btn");n.classList.add("viewport-zoom-btn");zoomGroup.append(n);}});
    $("#dcStageWrap")?.append(zoomGroup);
    // Camera block: the four views.
    block("دوربین",["dcViewTop","dcViewPerspective","dcViewFocus","dcViewReset"].map(pick));
    const withText=(control,text)=>{if(!control)return null;const l=document.createElement("label");l.className="dc-view-toggle";const t=document.createElement("span");t.textContent=text;l.append(t,control);return l;};
    block("نمایش",[withText(pick("dcLabelsToggle"),"برچسب‌ها"),withText(pick("dcQuality"),"کیفیت")]);
    block("فایل و میز",["dcSave","dcLoad","dcExport","dcImportButton","dcImportFile","dcClear"].map(pick));
    viewBody.querySelectorAll(":scope > .dc-ribbon-group,:scope > .dc-camera-presets").forEach(n=>n.remove());
    viewBody.querySelectorAll(":scope > input,:scope > select,:scope > label").forEach(n=>n.remove());
    viewBody.prepend(top);
    counters.forEach(n=>viewBody.append(n));
  }
  // The help button and the grid toggle are not part of the drawer.
  $$('[data-help-open="dc"]').forEach(n=>{if(n.closest(".dc-tool-drawer"))n.remove();});
  const dcRails=$(".dc-camera-rails"),dcStage=$("#dcStageWrap");if(dcRails&&dcStage)dcStage.append(dcRails);
  // Put each view control inside its own label so the text and the control read together.
  const viewToggles=$$(".dc-view-toggle");[["#dcGridToggle",0],["#dcLabelsToggle",1],["#dcQuality",2]].forEach(([sel,i])=>{const control=$(sel),label=viewToggles[i];if(control&&label)label.prepend(control);});
  // Environment counters (parts, wires, zoom) move into the 3D panel; the top stats strip is removed.
  const headStats=$$(".dc-workspace-head > span").pop();if(headStats)moveNode(headStats,"view");
  $(".dc-workspace-head")?.remove();
  dock.remove();workbenchShell.querySelector('.dc-quick-access')?.remove();workbenchShell.querySelector('.dc-ribbon-tabs')?.remove();workbenchShell.querySelector('.dc-ribbon-pages')?.remove();workbenchShell.querySelector('.dc-workbench-collapse')?.remove();setLibraryOpen(false);

})();