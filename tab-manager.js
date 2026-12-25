const TABS=["simulator","catalog","dc"];
const eventFor={simulator:"sim",catalog:"catalog",dc:"dc"};
let active=null;
export function activateTab(name,{updateHash=true}={}){
 if(!TABS.includes(name))name="simulator";
 if(active===name)return;
 if(active)document.dispatchEvent(new CustomEvent(eventFor[active]+":deactivate"));
 active=name;
 document.querySelectorAll(".tab-btn[role=tab]").forEach(btn=>{const selected=btn.dataset.tab===name;btn.classList.toggle("active",selected);btn.setAttribute("aria-selected",String(selected));btn.tabIndex=selected?0:-1;});
 document.querySelectorAll(".tab-panel[role=tabpanel]").forEach(panel=>{const selected=panel.id==="tab-"+name;panel.classList.toggle("active",selected);panel.hidden=!selected;panel.setAttribute("aria-hidden",String(!selected));});
 if(updateHash)history.replaceState(null,"","#"+name);
 document.dispatchEvent(new CustomEvent(eventFor[name]+":activate"));
}
export function initTabManager(){
 const nav=document.querySelector(".main-tabs");if(!nav)return;
 nav.querySelectorAll(".tab-btn").forEach(btn=>{btn.setAttribute("aria-controls","tab-"+btn.dataset.tab);btn.id="tab-trigger-"+btn.dataset.tab;btn.addEventListener("click",()=>activateTab(btn.dataset.tab));btn.addEventListener("keydown",e=>{if(!["ArrowLeft","ArrowRight","Home","End"].includes(e.key))return;e.preventDefault();const buttons=[...nav.querySelectorAll(".tab-btn")],i=buttons.indexOf(btn);const next=e.key==="Home"?0:e.key==="End"?buttons.length-1:(i+(e.key==="ArrowRight"?1:-1)+buttons.length)%buttons.length;buttons[next].focus();activateTab(buttons[next].dataset.tab);});});
 document.querySelectorAll(".tab-panel").forEach(panel=>{panel.setAttribute("role","tabpanel");panel.setAttribute("aria-labelledby","tab-trigger-"+panel.id.replace("tab-",""));});
 ["simulator","catalog","dc"].forEach(name=>document.addEventListener(eventFor[name]+":activate",()=>localStorage.setItem("logic-lab-active-tab",name)));
 // Start with no lab selected. The user opens a lab by choosing its tab.
 document.querySelectorAll(".tab-btn[role=tab]").forEach(btn=>{btn.classList.remove("active");btn.setAttribute("aria-selected","false");btn.tabIndex=-1;});
 document.querySelectorAll(".tab-panel[role=tabpanel]").forEach(panel=>{panel.classList.remove("active");panel.hidden=true;panel.setAttribute("aria-hidden","true");});
 if(location.hash)history.replaceState(null,"",location.pathname+location.search);
}