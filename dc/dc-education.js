const api=window.dcLabAPI;
if(!api)throw new Error("DC lab API unavailable");
const {state,uid,terminalKeys,solveAndRender,pushHistory,setToast}=api;
const $=id=>document.getElementById(id);
const EX={
ohm:{title:"قانون اهم",goal:"بررسی رابطه V=IR برای یک مقاومت 100Ω.",values:[100],kind:"series",target:0,steps:["منبع را روی 4V تنظیم کنید.","آمپرمتر را سری و ولت‌متر را موازی ببندید.","ولتاژ را تغییر دهید و هر بار داده را ثبت کنید."],theory:"در 4V و 100Ω، جریان ایده‌آل 40mA است؛ شنت 0.01Ω ورودی 10A آن را به حدود 39.996mA کاهش می‌دهد."},
series:{title:"مدار سری",goal:"بررسی جریان یکسان و تقسیم ولتاژ در سه مقاومت سری.",values:[100,100,1000],kind:"series",target:0,steps:["سه مقاومت را به‌صورت زنجیره‌ای سری کنید.","جریان کل را با آمپرمتر سری بخوانید.","افت ولتاژ هر مقاومت را مقایسه کنید."],theory:"مقاومت معادل 1.2kΩ است؛ جریان با شنت 10A حدود 3.33mA خواهد بود."},
parallel:{title:"مدار موازی",goal:"مقایسه ولتاژ شاخه‌ها و جریان کل مدار موازی.",values:[100,220],kind:"parallel",target:0,steps:["دو مقاومت را بین دو گره مشترک موازی کنید.","آمپرمتر را پیش از انشعاب قرار دهید.","ولتاژ شاخه‌ها و جریان کل را بررسی کنید."],theory:"مقاومت معادل 100Ω || 220Ω حدود 68.75Ω است."},
divider:{title:"تقسیم‌کننده ولتاژ",goal:"بررسی تقسیم ولتاژ بین دو مقاومت سری برابر.",values:[100,100],kind:"series",target:1,steps:["دو مقاومت را سری کنید.","ولت‌متر را موازی مقاومت دوم قرار دهید.","ولتاژ خروجی باید نزدیک نصف ورودی باشد."],theory:"با دو مقاومت برابر، ولتاژ خروجی نظری حدود نصف ولتاژ منبع است."},
mixed:{title:"مدار مختلط سری-موازی",goal:"محاسبه مقاومت معادل یک مقاومت سری با دو مقاومت موازی.",values:[100,220,470],kind:"mixed",target:0,steps:["مقاومت 100Ω را در مسیر اصلی قرار دهید.","مقاومت‌های 220Ω و 470Ω را موازی کنید.","جریان کل و افت ولتاژ را اندازه بگیرید."],theory:"مقاومت معادل برابر 100Ω + (220Ω || 470Ω) ≈ 249.28Ω است."},
three:{title:"آزمایش سه‌مولتی‌متری",goal:"اندازه‌گیری هم‌زمان جریان کل و افت ولتاژ دو مقاومت با سه مولتی‌متر.",values:[100,220,1000],kind:"series",target:0,three:true,steps:["سه مقاومت را سری قرار دهید.","مولتی‌متر اول را آمپرمتر سری کنید.","دو مولتی‌متر دیگر را موازی مقاومت اول و دوم قرار دهید.","سه نمایشگر را هم‌زمان مقایسه کنید."],theory:"در 4V جریان حدود 3.03mA است؛ افت دو مقاومت اول حدود 0.303V و 0.667V خواهد بود."}
};
function make(type,x,y,value){
 const id=uid(type==="resistor"?"R":type==="psu"?"PSU":"DMM");
 if(type==="resistor")state.components.push({id,type,x,y,rotation:0,nominal:value,actual:value,toleranceEnabled:false,tolerance:5,terminals:{a:id+":a",b:id+":b"}});
 else if(type==="psu")state.components.push({id,type,x,y,rotation:0,terminals:Object.fromEntries(terminalKeys(type).map(k=>[k,id+":"+k]))});
 else{const model={meterG:"MS8200G",meterC:"MS8200C",meterY:"DT-9205A"}[type];state.components.push({id,type,x,y,rotation:0,model,mode:"DCV",range:"20V",powered:true,hold:false,holdSnapshot:null,fuseMA:true,fuse10A:true,status:"آماده اندازه‌گیری",terminals:Object.fromEntries(terminalKeys(type).map(k=>[k,id+":"+k]))});}
 return state.components[state.components.length-1];
}
function wire(a,ka,b,kb,color="red"){state.wires.push({id:uid("W"),from:a.terminals[ka],to:b.terminals[kb],color});}
function load(key){
 const cfg=EX[key];if(!cfg)return;
 pushHistory();state.components=[];state.wires=[];state.selectedId=null;state.tracking="independent";state.power=true;state.output=true;state.ch1={voltage:4,currentLimit:1};state.ch2={voltage:4,currentLimit:1};state.nextId=1;
 const psu=make("psu",600,150),resistorXs=cfg.values.length===3?[300,600,900]:cfg.values.length===2?[420,780]:[600],rs=cfg.values.map((v,i)=>make("resistor",resistorXs[i],700,v));
 const am=make("meterG",300,960);am.mode="DCA";am.range="200mA";
 const vms=cfg.three?[make("meterC",600,960),make("meterY",900,960)]:[make("meterC",900,960)];
 wire(psu,"ch1p",am,"ma");
 if(cfg.kind==="parallel"){rs.forEach(r=>{wire(am,"com",r,"a");wire(r,"b",psu,"ch1n","black");});}
 else if(cfg.kind==="mixed"){wire(am,"com",rs[0],"a");wire(rs[0],"b",rs[1],"a");wire(rs[0],"b",rs[2],"a");wire(rs[1],"b",rs[2],"b","black");wire(rs[2],"b",psu,"ch1n","black");}
 else{wire(am,"com",rs[0],"a");for(let i=0;i<rs.length-1;i++)wire(rs[i],"b",rs[i+1],"a");wire(rs[rs.length-1],"b",psu,"ch1n","black");}
 if(cfg.three){wire(vms[0],"v",rs[0],"a");wire(vms[0],"com",rs[0],"b","black");wire(vms[1],"v",rs[1],"a");wire(vms[1],"com",rs[1],"b","black");}
 else{const target=rs[cfg.target]||rs[0];wire(vms[0],"v",target,"a");wire(vms[0],"com",target,"b","black");}
 state.experiment=key;state.selectedId=null;solveAndRender();render();
 setToast("آزمایش «"+cfg.title+"» بارگذاری شد.");
}
function meterReadings(){return state.components.filter(c=>c.type.startsWith("meter")).map(m=>({id:m.id,mode:m.mode,value:state.meterReadings[m.id]?.value??null,error:state.meterReadings[m.id]?.error||null}));}
function render(){
 const cfg=EX[state.experiment];
 $("dcExpTitle").textContent=cfg?cfg.title:"آزمایش آماده";$("dcExpGoal").textContent=cfg?cfg.goal:"یکی از شش آزمایش را از منوی بالا بارگذاری کنید.";
 $("dcExpParts").innerHTML="";$("dcExpSteps").innerHTML="";
 if(cfg){["منبع تغذیه GPS-2303",...cfg.values.map((v,i)=>"مقاومت "+(i+1)+" · "+v+"Ω"),"آمپرمتر 10A",...(cfg.three?["ولت‌متر اول","ولت‌متر دوم"]:["ولت‌متر"])].forEach(t=>{const e=document.createElement("span");e.textContent=t;$("dcExpParts").appendChild(e);});cfg.steps.forEach(t=>{const e=document.createElement("li");e.textContent=t;$("dcExpSteps").appendChild(e);});}
 $("dcExpTheory").textContent=cfg?cfg.theory:"";renderCompare();renderRows();chart();
}
function renderCompare(){
 const box=$("dcTheoryCompare");box.innerHTML="";
 if(!state.experiment){box.textContent="ابتدا یک آزمایش آماده بارگذاری کنید.";return;}
 const cfg=EX[state.experiment],am=state.components.find(c=>c.type.startsWith("meter")&&c.mode==="DCA"),vms=state.components.filter(c=>c.type.startsWith("meter")&&c.mode==="DCV");
 if(!am||!vms.length){box.textContent="اجزای آزمایش کامل نیستند.";return;}
 let req=cfg.values.reduce((a,b)=>a+b,0);
 if(cfg.kind==="parallel")req=1/cfg.values.reduce((a,b)=>a+1/b,0);
 if(cfg.kind==="mixed")req=cfg.values[0]+1/(1/cfg.values[1]+1/cfg.values[2]);
 const shunt=am.range==="10A"?.01:1,i=state.ch1.voltage/(req+shunt),r=cfg.values[cfg.target]||cfg.values[0],v=cfg.kind==="parallel"?state.ch1.voltage*req/(req+shunt):i*r;
 const mi=(state.meterReadings[am.id]?.value??NaN)*1000,mv=state.meterReadings[vms[0].id]?.value;
 [["جریان تئوری",i*1000,mi,"mA"],["ولتاژ تئوری",v,mv,"V"]].forEach(([label,theory,measured,unit])=>{const e=document.createElement("div");e.className="dc-theory-item";e.textContent=label+": "+theory.toFixed(3)+" "+unit;const b=document.createElement("b");const error=Number.isFinite(measured)?Math.abs((measured-theory)/theory)*100:null;b.textContent="اندازه‌گیری: "+(Number.isFinite(measured)?measured.toFixed(3):"—")+" · خطا: "+(error===null?"—":error.toFixed(2)+"٪");e.appendChild(b);box.appendChild(e);});
}
function renderRows(){
 const [yk,xk]=chartPair,X=CHART_Q[xk],Y=CHART_Q[yk],unit=q=>q.label+(q.unit?" ("+q.unit+")":"");
 const head=$("dcDataHead");if(head){head.innerHTML="";["#","آزمایش",unit(X),unit(Y),"نظری: "+Y.label,"زمان",""].forEach(t=>{const th=document.createElement("th");th.textContent=t;head.append(th);});}
 const body=$("dcDataRows");body.innerHTML="";
 const fmt=v=>Number.isFinite(v)?v.toFixed(3):"—";
 state.dataRows.forEach((r,i)=>{
  const t=theoryQuantities(Number(r.sourceVoltage));
  const val=k=>k==="N"?i+1:CHART_Q[k].get(r,i);
  const cells=[i+1,r.experiment,fmt(val(xk)),fmt(val(yk)),t&&yk!=="N"?fmt(t[yk]):"—",r.time];
  const tr=document.createElement("tr");cells.forEach(v=>{const td=document.createElement("td");td.textContent=v??"—";tr.appendChild(td);});
  const td=document.createElement("td"),b=document.createElement("button");b.className="dc-btn";b.textContent="حذف";b.onclick=()=>{state.dataRows.splice(i,1);persist();render();};td.appendChild(b);tr.appendChild(td);body.appendChild(tr);
 });
}
function persist(){localStorage.setItem("logic-lab-dc-data-v1",JSON.stringify(state.dataRows));}
function record(){
 const cfg=EX[state.experiment],m=meterReadings(),am=m.find(x=>x.mode==="DCA"),vm=m.find(x=>x.mode==="DCV");
 if(!cfg||!am||!vm||am.error||vm.error||!Number.isFinite(am.value)||!Number.isFinite(vm.value)){setToast("اندازه‌گیری معتبر در دسترس نیست.");return;}
 state.dataRows.push({experiment:cfg.title,sourceVoltage:state.ch1.voltage,currentMA:Number((am.value*1000).toFixed(4)),voltage:Number(vm.value.toFixed(4)),meterValues:m.map(meter=>({mode:meter.mode,value:meter.value,error:meter.error})),time:new Date().toLocaleString("fa-IR")});persist();render();setToast("ردیف داده ثبت شد.");
}
function csv(){
 const rows=[["ردیف","آزمایش","ولتاژ منبع (V)","جریان (mA)","ولتاژ اندازه‌گیری (V)","سایر قرائت‌های مولتی‌متر","زمان"],...state.dataRows.map((r,i)=>[i+1,r.experiment,r.sourceVoltage,r.currentMA,r.voltage,(r.meterValues||[]).map(m=>m.mode+":"+m.value).join(" | "),r.time])];
 const data="\uFEFF"+rows.map(row=>row.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\r\n");
 const blob=new Blob([data],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="logic-lab-dc-data.csv";a.click();URL.revokeObjectURL(url);
}
const CHART_Q={Vs:{label:"ولتاژ منبع",unit:"V",get:r=>Number(r.sourceVoltage)},V:{label:"ولتاژ اندازه‌گیری",unit:"V",get:r=>Number(r.voltage)},I:{label:"جریان",unit:"mA",get:r=>Number(r.currentMA)},R:{label:"مقاومت (V/I)",unit:"Ω",get:r=>Number(r.currentMA)?Number(r.voltage)/(Number(r.currentMA)/1000):NaN},P:{label:"توان (V×I)",unit:"mW",get:r=>Number(r.voltage)*Number(r.currentMA)},N:{label:"شمارهٔ ردیف",unit:"",get:(r,i)=>i+1}};
let chartPair=["V","I"];
function chartPoints(yk,xk){return state.dataRows.map((r,i)=>({x:CHART_Q[xk].get(r,i),y:CHART_Q[yk].get(r,i)})).filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y));}
function fillChartSelect(){
 const sel=$("dcChartType");if(!sel)return;
 const previous=sel.value||"V|I";sel.innerHTML="";let ready=0,total=0;
 Object.keys(CHART_Q).forEach(y=>Object.keys(CHART_Q).forEach(x=>{if(x===y)return;total++;const n=chartPoints(y,x).length;if(n>=2)ready++;const o=document.createElement("option");o.value=y+"|"+x;o.textContent=CHART_Q[y].label+" در برابر "+CHART_Q[x].label+(n?" ("+n+" نقطه)":" (بدون داده)");sel.append(o);}));
 sel.value=previous;
 const count=$("dcChartCount");if(count)count.textContent=total+" نمودار قابل انتخاب · "+ready+" نمودار آمادهٔ رسم";
 if(!sel.dataset.bound){sel.dataset.bound="1";sel.addEventListener("change",()=>{const [yk,xk]=sel.value.split("|");chartPair=[yk,xk];chart();});}
}
// Theoretical values of every chart quantity for one source voltage, using the loaded experiment.
function theoryQuantities(Vs){
 const cfg=EX[state.experiment];if(!cfg||!Number.isFinite(Vs))return null;
 let req=cfg.values.reduce((a,b)=>a+b,0);
 if(cfg.kind==="parallel")req=1/cfg.values.reduce((a,b)=>a+1/b,0);
 if(cfg.kind==="mixed")req=cfg.values[0]+1/(1/cfg.values[1]+1/cfg.values[2]);
 const am=state.components.find(c=>c.type.startsWith("meter")&&c.mode==="DCA");
 const shunt=am&&am.range==="10A"?.01:1;
 const iA=Vs/(req+shunt),r=cfg.values[cfg.target]||cfg.values[0];
 const v=cfg.kind==="parallel"?Vs*req/(req+shunt):iA*r;
 return {Vs,V:v,I:iA*1000,R:iA?v/iA:NaN,P:v*iA*1000,N:NaN};
}
function theoryPoints(yk,xk){
 return state.dataRows.map((r,i)=>{const t=theoryQuantities(Number(r.sourceVoltage));if(!t)return null;const val=k=>k==="N"?i+1:t[k];return {x:val(xk),y:val(yk)};}).filter(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y));
}
function linearFit(pts){
 if(pts.length<2)return null;const n=pts.length;const mx=pts.reduce((a,p)=>a+p.x,0)/n,my=pts.reduce((a,p)=>a+p.y,0)/n;
 const vx=pts.reduce((a,p)=>a+(p.x-mx)**2,0);if(!vx)return null;
 const slope=pts.reduce((a,p)=>a+(p.x-mx)*(p.y-my),0)/vx;return {slope,intercept:my-slope*mx};
}
function renderChartTheory(){
 const box=$("dcChartTheory");if(!box)return;
 const [yk,xk]=chartPair,X=CHART_Q[xk],Y=CHART_Q[yk];
 box.innerHTML="";
 const note=text=>{const p=document.createElement("p");p.textContent=text;box.append(p);};
 const title=document.createElement("b");title.textContent="نمودار انتخاب‌شده: "+Y.label+" در برابر "+X.label;box.append(title);
 if(!EX[state.experiment]){note("برای شیب نظری، یک آزمایش آماده بارگذاری کنید. جدول و نمودار با داده‌های ثبت‌شده کار می‌کنند.");return;}
 const tf=linearFit(theoryPoints(yk,xk)),mf=linearFit(chartPoints(yk,xk));
 const unit=(Y.unit||"")+"/"+(X.unit||"-");
 if(!tf){note("شیب نظری برای این نمودار محاسبه نمی‌شود؛ حداقل دو ردیف با منبع ولتاژ متفاوت ثبت کنید.");return;}
 note("شیب نظری: "+tf.slope.toFixed(4)+" "+unit);
 if(mf&&tf.slope){const diff=Math.abs(mf.slope-tf.slope)/Math.abs(tf.slope)*100;note("شیب اندازه‌گیری: "+mf.slope.toFixed(4)+" "+unit+" · اختلاف: "+diff.toFixed(2)+"٪");}
 else note("شیب اندازه‌گیری: حداقل دو نقطهٔ ثبت‌شده لازم است.");
}
function chart(){
 fillChartSelect();renderChartTheory();renderRows();
 const svg=$("dcViChart"),stats=$("dcFitStats"),[yk,xk]=chartPair,X=CHART_Q[xk],Y=CHART_Q[yk];
 const pts=chartPoints(yk,xk);
 svg.innerHTML="";
 if(pts.length<2){
  stats.textContent=pts.length===0?"برای این نمودار داده‌ای نیست. با دکمهٔ «ثبت» در جدول، اندازه‌گیری را ذخیره کنید.":"برای رسم و برازش حداقل دو نقطه لازم است؛ فعلاً "+pts.length+" نقطه ثبت شده.";
  return;
 }
 const W=640,H=300,L=60,R=20,T=20,B=45,pw=W-L-R,ph=H-T-B;
 const xs=pts.map(p=>p.x),ys=pts.map(p=>p.y);
 const xmin=Math.min(0,...xs),xmax=Math.max(0,...xs),ymin=Math.min(0,...ys),ymax=Math.max(0,...ys);
 const xr=(xmax-xmin)||1,yr=(ymax-ymin)||1;
 const x=v=>L+(v-xmin)/xr*pw,y=v=>T+ph-(v-ymin)/yr*ph;
 const el=(name,attrs)=>{const e=document.createElementNS("http://www.w3.org/2000/svg",name);Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,v));svg.appendChild(e);return e;};
 el("line",{x1:L,y1:T,x2:L,y2:T+ph,stroke:"#78664f","stroke-width":1.5});el("line",{x1:L,y1:T+ph,x2:L+pw,y2:T+ph,stroke:"#78664f","stroke-width":1.5});
 el("text",{x:L+pw,y:H-10,"text-anchor":"end",fill:"#78664f","font-size":13}).textContent=X.label+(X.unit?" ("+X.unit+")":"");
 el("text",{x:8,y:T+12,fill:"#78664f","font-size":13}).textContent=Y.label+(Y.unit?" ("+Y.unit+")":"");
 pts.forEach(p=>el("circle",{cx:x(p.x),cy:y(p.y),r:5,fill:"#e9a94f"}));
 const mx=xs.reduce((a,b)=>a+b,0)/xs.length,my=ys.reduce((a,b)=>a+b,0)/ys.length,vx=xs.reduce((a,v)=>a+(v-mx)**2,0);
 if(vx>0){const slope=xs.reduce((a,v,i)=>a+(v-mx)*(ys[i]-my),0)/vx,intercept=my-slope*mx,pred=xs.map(v=>slope*v+intercept),ssr=ys.reduce((a,v,i)=>a+(v-pred[i])**2,0),sst=ys.reduce((a,v)=>a+(v-my)**2,0),r2=sst?1-ssr/sst:1;
  el("line",{x1:x(xmin),y1:y(slope*xmin+intercept),x2:x(xmax),y2:y(slope*xmax+intercept),stroke:"#4bc4b1","stroke-width":1.5});
  stats.textContent="برازش خطی: شیب = "+slope.toFixed(4)+" "+(Y.unit||"")+"/"+(X.unit||"-")+" · R² = "+r2.toFixed(5)+" · نقاط: "+pts.length;}
 else stats.textContent="همهٔ نقاط مقدار یکسان روی محور افقی دارند؛ برازش خطی ممکن نیست. نقاط: "+pts.length;
}
chartType.addEventListener("change",chart);chartX.addEventListener("change",chart);chartY.addEventListener("change",chart);
$("dcExperiments").addEventListener("change",()=>{if($("dcExperiments").value)load($("dcExperiments").value);});
$("dcRecord").addEventListener("click",record);$("dcClearData").addEventListener("click",()=>{state.dataRows=[];persist();render();});$("dcCsv").addEventListener("click",csv);
const saved=localStorage.getItem("logic-lab-dc-data-v1");if(saved){try{state.dataRows=JSON.parse(saved);}catch{state.dataRows=[];}}
const observer=new MutationObserver(()=>{if(state.experiment)renderCompare();});observer.observe($("dcScene"),{childList:true,subtree:true,characterData:true});
render();
