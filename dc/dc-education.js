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
 const body=$("dcDataRows");body.innerHTML="";
 state.dataRows.forEach((r,i)=>{const tr=document.createElement("tr");[i+1,r.experiment,r.sourceVoltage,r.currentMA,r.voltage,(r.meterValues||[]).map(m=>m.mode+":"+(m.value===null?"—":m.value)).join(" | "),r.time].forEach(v=>{const td=document.createElement("td");td.textContent=v??"—";tr.appendChild(td);});const td=document.createElement("td"),b=document.createElement("button");b.className="dc-btn";b.textContent="حذف";b.onclick=()=>{state.dataRows.splice(i,1);persist();render();};td.appendChild(b);tr.appendChild(td);body.appendChild(tr);});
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
const chartCard=$("dcViChart").closest(".dc-edu-card");
const chartControls=document.createElement("div");chartControls.className="dc-chart-controls";chartControls.setAttribute("aria-label","تنظیمات نمودار");
chartControls.innerHTML='<label>نوع نمودار<select id="dcChartType"></select></label><label>محور افقی<select id="dcChartX"><option value="currentMA">جریان (mA)</option><option value="sourceVoltage">ولتاژ منبع (V)</option><option value="voltage">ولتاژ اندازه‌گیری (V)</option><option value="experiment">نام آزمایش</option><option value="index">شماره ردیف</option></select></label><label>محور عمودی<select id="dcChartY"><option value="voltage">ولتاژ اندازه‌گیری (V)</option><option value="currentMA">جریان (mA)</option><option value="sourceVoltage">ولتاژ منبع (V)</option></select></label><p class="dc-chart-status" id="dcChartStatus" data-state="info" role="status" aria-live="polite"></p>';
chartCard.querySelector("h3")?.after(chartControls);
const chartType=$("dcChartType"),chartX=$("dcChartX"),chartY=$("dcChartY"),chartStatus=$("dcChartStatus");
const chartCatalog=[
 ["scatter","پراکندگی (Scatter)",2,"numeric"],["line","خطی (Line)",2,"any"],["smoothLine","خطی هموار (Smooth Line)",3,"any"],["stepLine","خط پله‌ای (Step Line)",2,"any"],["area","ناحیه‌ای (Area)",2,"any"],["stackedArea","ناحیه‌ای انباشته",3,"multi"],["column","ستونی (Column)",1,"any"],["bar","میله‌ای افقی (Bar)",1,"any"],["groupedColumn","ستونی گروهی",2,"multi"],["stackedColumn","ستونی انباشته",3,"multi"],["combo","ترکیبی میله‌ای و خطی",2,"multi"],["bubble","حبابی (Bubble)",3,"bubble"],["histogram","هیستوگرام",5,"numericY"],["frequencyPolygon","چندضلعی فراوانی",5,"numericY"],["boxPlot","جعبه‌ای (Box Plot)",5,"numericY"],["violin","ویولن (Violin)",8,"numericY"],["radar","راداری (Radar)",3,"multi"],["pie","دایره‌ای (Pie)",2,"category"],["doughnut","حلقه‌ای (Doughnut)",2,"category"],["polarArea","قطبی ناحیه‌ای",3,"category"],["pareto","پارتو (Pareto)",3,"category"],["waterfall","آبشاری (Waterfall)",3,"any"],["funnel","قیفی (Funnel)",3,"category"],["treemap","درختی (Treemap)",3,"category"],["heatmap","نقشه حرارتی (Heatmap)",4,"multi"],["lollipop","آبنباتی (Lollipop)",1,"any"],["dotPlot","نقطه‌ای (Dot Plot)",1,"any"],["rangeArea","ناحیه‌ای بازه‌ای (Range Area)",2,"range"],["candlestick","شمعی (Candlestick)",4,"ohlc"],["sankey","جریان (Sankey)",3,"flow"],["gantt","گانت (Gantt)",2,"time"]
];
chartCatalog.forEach(([id,label])=>{const o=document.createElement("option");o.value=id;o.textContent=label;chartType.append(o);});
chartType.value="scatter";
const numericKeys=["sourceVoltage","currentMA","voltage"];
const chartNumber=(row,key,index)=>{if(key==="index")return index+1;const v=row?.[key];return v===null||v===undefined||v===""?NaN:Number(v);};
const svgNode=(svg,name,attrs={},content)=>{const e=document.createElementNS("http://www.w3.org/2000/svg",name);Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,String(v)));if(content!==undefined)e.textContent=content;svg.append(e);return e;};
const chartQuantile=(values,q)=>{const a=[...values].sort((x,y)=>x-y),p=(a.length-1)*q,i=Math.floor(p),f=p-i;return a[i]+(a[i+1]===undefined?0:(a[i+1]-a[i])*f);};
function chart(){
 const svg=$("dcViChart"),stats=$("dcFitStats"),rows=state.dataRows||[];svg.innerHTML="";svg.setAttribute("viewBox","0 0 720 340");
 const validRows=rows.filter(r=>numericKeys.every(k=>r[k]!==null&&r[k]!==undefined&&r[k]!==""&&Number.isFinite(Number(r[k]))));
 const categories=new Set(rows.map(r=>r.experiment||"بدون نام"));
 const xNumeric=chartX.value!=="experiment",xValues=rows.map((r,i)=>chartNumber(r,chartX.value,i)),yValues=rows.map((r,i)=>chartNumber(r,chartY.value,i));
 const multiReady=rows.length>=3&&validRows.length>=3;
 const readiness=kind=>{
  if(kind==="numeric")return rows.length>=2&&xNumeric&&xValues.every(Number.isFinite)&&yValues.every(Number.isFinite);
  if(kind==="any")return rows.length>=1&&yValues.every(Number.isFinite)&&(!xNumeric||xValues.every(Number.isFinite));
  if(kind==="multi")return multiReady;
  if(kind==="bubble")return rows.length>=3&&xNumeric&&yValues.every(Number.isFinite)&&rows.every(r=>Number.isFinite(Number(r.sourceVoltage)));
  if(kind==="numericY")return rows.length>=5&&yValues.every(Number.isFinite);
  if(kind==="category")return categories.size>=2&&rows.length>=2&&yValues.every(Number.isFinite);
  if(kind==="range"||kind==="ohlc"||kind==="flow"||kind==="time")return false;
  return false;
 };
 const reason=kind=>{
  if(kind==="numeric")return "نیازمند دست‌کم دو ردیف عددی و محور افقی عددی است.";
  if(kind==="multi")return "نیازمند دست‌کم سه ردیف کامل و چند متغیر عددی هم‌زمان است.";
  if(kind==="bubble")return "نیازمند سه متغیر عددی و دست‌کم سه ردیف است.";
  if(kind==="numericY")return "برای تحلیل توزیع، دست‌کم پنج مقدار عددی لازم است.";
  if(kind==="category")return "برای مقایسه دسته‌ها، دست‌کم دو آزمایش با داده عددی لازم است.";
  if(kind==="range")return "داده‌های حداقل و حداکثر در جدول ثبت داده وجود ندارد.";
  if(kind==="ohlc")return "داده‌های بازشدن، بیشینه، کمینه و بسته‌شدن موجود نیست.";
  if(kind==="flow")return "ستون‌های مبدأ، مقصد و مقدار جریان موجود نیست.";
  if(kind==="time")return "ستون‌های زمان شروع و پایان موجود نیست.";
  return "داده کافی برای این نمودار ثبت نشده است.";
 };
 let firstEnabled=null;
 [...chartType.options].forEach(o=>{const item=chartCatalog.find(x=>x[0]===o.value),enough=rows.length>=item[2],enabled=enough&&readiness(item[3]);o.disabled=!enabled;if(enabled&&!firstEnabled)firstEnabled=o.value;o.title=enabled?item[1]:(enough?reason(item[3]):"حداقل "+item[2]+" ردیف داده لازم است.");});
 if(chartType.selectedOptions[0]?.disabled&&firstEnabled)chartType.value=firstEnabled;
 const selected=chartCatalog.find(x=>x[0]===chartType.value)||chartCatalog[0],type=selected[0],canDraw=rows.length>=selected[2]&&readiness(selected[3]);
 if(!rows.length||!canDraw){chartStatus.dataset.state="warning";chartStatus.textContent=rows.length?"برای این نمودار "+(rows.length<selected[2]?"حداقل "+selected[2]+" ردیف داده لازم است.":reason(selected[3])):"هنوز داده‌ای ثبت نشده است. ابتدا یک اندازه‌گیری معتبر ثبت کنید؛ گزینه‌های نمودار متناسب با داده‌های موجود فعال می‌شوند.";stats.textContent="";return;}
 chartStatus.dataset.state="info";chartStatus.textContent="تعداد ردیف‌ها: "+rows.length+" · دسته‌های آزمایش: "+categories.size+" · محور افقی: "+chartX.selectedOptions[0]?.textContent+" · محور عمودی: "+chartY.selectedOptions[0]?.textContent;
 const W=720,H=340,L=72,R=28,T=26,B=58,pw=W-L-R,ph=H-T-B,valuesY=rows.map((r,i)=>chartNumber(r,chartY.value,i)).filter(Number.isFinite),yMin=Math.min(0,...valuesY),yMax=Math.max(1,...valuesY),ySpan=yMax-yMin||1,xIsCategory=chartX.value==="experiment",xCats=[...new Set(rows.map(r=>r.experiment||"بدون نام"))],xv=rows.map((r,i)=>chartNumber(r,chartX.value,i)),xMin=Math.min(0,...xv.filter(Number.isFinite)),xMax=Math.max(1,...xv.filter(Number.isFinite)),xSpan=xMax-xMin||1;
 const xAt=i=>xIsCategory?L+(Math.max(0,xCats.indexOf(rows[i].experiment||"بدون نام"))+.5)*pw/xCats.length:L+(xv[i]-xMin)/xSpan*pw,yAt=v=>T+ph-(v-yMin)/ySpan*ph;
 const axisColor="#8a8175",gridColor="rgba(130,120,105,.22)";
 for(let i=0;i<=4;i++){const yy=T+i*ph/4;svgNode(svg,"line",{x1:L,y1:yy,x2:L+pw,y2:yy,stroke:gridColor});svgNode(svg,"text",{x:L-10,y:yy+4,"text-anchor":"end",fill:axisColor,"font-size":11},(yMax-i*ySpan/4).toFixed(2));}
 svgNode(svg,"line",{x1:L,y1:T,x2:L,y2:T+ph,stroke:axisColor});svgNode(svg,"line",{x1:L,y1:T+ph,x2:L+pw,y2:T+ph,stroke:axisColor});
 svgNode(svg,"text",{x:L+pw/2,y:H-10,"text-anchor":"middle",fill:axisColor,"font-size":12},chartX.selectedOptions[0]?.textContent||"");
 svgNode(svg,"text",{x:15,y:T+ph/2,transform:"rotate(-90 15 "+(T+ph/2)+")","text-anchor":"middle",fill:axisColor,"font-size":12},chartY.selectedOptions[0]?.textContent||"");
 const points=rows.map((r,i)=>({x:xAt(i),y:yAt(chartNumber(r,chartY.value,i)),value:chartNumber(r,chartY.value,i),row:r,index:i,label:chartX.value==="experiment"?(r.experiment||"بدون نام"):String(chartNumber(r,chartX.value,i))})).filter(p=>Number.isFinite(p.value));
 const pathFor=pts=>pts.map((p,i)=>(i?"L":"M")+p.x.toFixed(2)+" "+p.y.toFixed(2)).join(" ");
 const drawBars=horizontal=>{const step=(horizontal?ph:pw)/Math.max(1,points.length),bar=Math.min(42,step*.62),scaleMax=Math.max(1,...points.map(p=>Math.abs(p.value)));points.forEach((p,i)=>{if(horizontal){const width=Math.abs(p.value)/scaleMax*pw;svgNode(svg,"rect",{x:L,y:T+i*step+step/2-bar/2,width:Math.max(1,width),height:bar,rx:3,fill:"#d79a4b"});svgNode(svg,"text",{x:L-6,y:T+i*step+step/2+4,"text-anchor":"end",fill:axisColor,"font-size":10},p.label);}else{const zero=yAt(0);svgNode(svg,"rect",{x:p.x-bar/2,y:Math.min(p.y,zero),width:bar,height:Math.max(1,Math.abs(zero-p.y)),rx:3,fill:"#d79a4b"});}});};
 if(["pie","doughnut","polarArea","pareto","funnel","treemap"].includes(type)){
  const grouped=new Map();rows.forEach((r,i)=>{const k=r.experiment||"بدون نام";grouped.set(k,(grouped.get(k)||0)+Math.max(0,chartNumber(r,chartY.value,i)));});
  const items=[...grouped.entries()],total=items.reduce((a,x)=>a+x[1],0)||1;
  if(type==="pareto"){
   items.sort((a,b)=>b[1]-a[1]);const peak=Math.max(1,...items.map(x=>x[1])),step=pw/items.length;let cumulative=0;const linePoints=[];
   items.forEach(([label,value],i)=>{const x=L+i*step+step*.12,h=value/peak*ph;svgNode(svg,"rect",{x,y:T+ph-h,width:step*.76,height:h,rx:3,fill:"#d79a4b"});svgNode(svg,"text",{x:x+step*.38,y:H-28,"text-anchor":"middle",fill:axisColor,"font-size":10},label);cumulative+=value;linePoints.push({x:x+step*.38,y:T+ph-cumulative/total*ph});});
   svgNode(svg,"path",{d:pathFor(linePoints),fill:"none",stroke:"#4cae9a","stroke-width":3});linePoints.forEach(p=>svgNode(svg,"circle",{cx:p.x,cy:p.y,r:4,fill:"#4cae9a"}));stats.textContent="نمودار پارتو: مرتب‌سازی نزولی و خط تجمعی · دسته‌ها: "+items.length;
  }else if(["pie","doughnut","polarArea"].includes(type)){let angle=-Math.PI/2;const cx=W/2,cy=H/2,rad=120;items.forEach(([label,value],i)=>{const next=angle+value/total*Math.PI*2,x1=cx+rad*Math.cos(angle),y1=cy+rad*Math.sin(angle),x2=cx+rad*Math.cos(next),y2=cy+rad*Math.sin(next),large=next-angle>Math.PI?1:0,d="M "+cx+" "+cy+" L "+x1+" "+y1+" A "+rad+" "+rad+" 0 "+large+" 1 "+x2+" "+y2+" Z";svgNode(svg,"path",{d,fill:["#d79a4b","#4cae9a","#6489c8","#c87575","#9b83bd"][i%5],stroke:"white","stroke-width":2});svgNode(svg,"text",{x:cx+(rad+28)*Math.cos((angle+next)/2),y:cy+(rad+28)*Math.sin((angle+next)/2),fill:axisColor,"font-size":12,"text-anchor":"middle"},label);angle=next;});if(type==="doughnut")svgNode(svg,"circle",{cx,cy,r:57,fill:"var(--site-surface)"});}
  else{items.forEach(([label,value],i)=>{const h=type==="funnel"?Math.max(16,54-i*10):type==="treemap"?Math.max(20,Math.sqrt(value/total)*pw):26,x=type==="treemap"?L+(i%3)*pw/3:L,y=type==="treemap"?T+Math.floor(i/3)*85:T+i*40,w=type==="treemap"?pw/3-4:Math.max(20,value/total*pw);svgNode(svg,"rect",{x,y,width:w,height:h,fill:["#d79a4b","#4cae9a","#6489c8","#c87575"][i%4],rx:4});svgNode(svg,"text",{x:x+4,y:y+h/2+4,fill:"#fff","font-size":11},label);});}
  stats.textContent="مجموع دسته‌ها: "+items.length+" · مقدار کل: "+total.toFixed(3);
 }else if(type==="histogram"||type==="frequencyPolygon"){
  const vals=valuesY,bins=6,min=Math.min(...vals),max=Math.max(...vals),span=max-min||1,counts=Array(bins).fill(0);vals.forEach(v=>counts[Math.min(bins-1,Math.floor((v-min)/span*bins))]++);const peak=Math.max(1,...counts),pts=counts.map((n,i)=>({x:L+(i+.5)*pw/bins,y:T+ph-n/peak*ph}));if(type==="histogram")counts.forEach((n,i)=>svgNode(svg,"rect",{x:L+i*pw/bins+2,y:T+ph-n/peak*ph,width:pw/bins-4,height:n/peak*ph,fill:"#d79a4b",rx:2}));else svgNode(svg,"path",{d:pathFor(pts),fill:"none",stroke:"#4cae9a","stroke-width":3});stats.textContent="تعداد نمونه: "+vals.length+" · بازه‌ها: "+bins;
 }else if(type==="boxPlot"||type==="violin"){
  const vals=valuesY,min=Math.min(...vals),max=Math.max(...vals),q1=chartQuantile(vals,.25),med=chartQuantile(vals,.5),q3=chartQuantile(vals,.75),cx=L+pw/2;
  if(type==="boxPlot"){svgNode(svg,"line",{x1:cx,y1:yAt(min),x2:cx,y2:yAt(max),stroke:"#4cae9a","stroke-width":3});svgNode(svg,"rect",{x:cx-45,y:yAt(q3),width:90,height:Math.max(2,yAt(q1)-yAt(q3)),fill:"#d79a4b",opacity:.75,stroke:axisColor});svgNode(svg,"line",{x1:cx-45,y1:yAt(med),x2:cx+45,y2:yAt(med),stroke:"#fff","stroke-width":3});}
  else{const bands=12,half=[];for(let i=0;i<bands;i++){const v=min+(max-min)*i/(bands-1),density=vals.filter(n=>Math.abs(n-v)<(max-min||1)/5).length;half.push({x:cx-density/Math.max(1,vals.length)*150,y:yAt(v)});}const d=pathFor(half)+" "+pathFor([...half].reverse().map(p=>({x:2*cx-p.x,y:p.y}))).replace(/^M/,"L")+" Z";svgNode(svg,"path",{d,fill:"#d79a4b",opacity:.65,stroke:"#a46b2c"});svgNode(svg,"line",{x1:cx-30,y1:yAt(med),x2:cx+30,y2:yAt(med),stroke:"#fff","stroke-width":3});}
  stats.textContent="کمینه: "+min.toFixed(3)+" · Q1: "+q1.toFixed(3)+" · میانه: "+med.toFixed(3)+" · Q3: "+q3.toFixed(3)+" · بیشینه: "+max.toFixed(3);
 }else if(type==="radar"){
  const metrics=numericKeys.map(k=>{const vals=rows.map(r=>Number(r[k])).filter(Number.isFinite),mx=Math.max(1,...vals);return {key:k,value:vals.reduce((a,v)=>a+v,0)/Math.max(1,vals.length)/mx};}),cx=W/2,cy=H/2,rad=120,pts=metrics.map((m,i)=>({x:cx+Math.cos(-Math.PI/2+i*2*Math.PI/metrics.length)*m.value*rad,y:cy+Math.sin(-Math.PI/2+i*2*Math.PI/metrics.length)*m.value*rad}));svgNode(svg,"polygon",{points:pts.map(p=>p.x+","+p.y).join(" "),fill:"#d79a4b",opacity:.35,stroke:"#d79a4b","stroke-width":3});pts.forEach((p,i)=>svgNode(svg,"text",{x:cx+Math.cos(-Math.PI/2+i*2*Math.PI/metrics.length)*145,y:cy+Math.sin(-Math.PI/2+i*2*Math.PI/metrics.length)*145,fill:axisColor,"font-size":12,"text-anchor":"middle"},metrics[i].key));stats.textContent="مقادیر سه متغیر عددی پس از نرمال‌سازی.";
 }else if(type==="heatmap"){
  const cellW=pw/3,cellH=ph/Math.max(1,rows.length),max=Math.max(1,...rows.flatMap(r=>numericKeys.map(k=>Number(r[k]||0))));rows.forEach((r,i)=>numericKeys.forEach((k,j)=>{const v=Number(r[k]||0),alpha=Math.max(.08,v/max);svgNode(svg,"rect",{x:L+j*cellW,y:T+i*cellH,width:cellW-2,height:cellH-2,fill:"#c27b3f",opacity:alpha});}));stats.textContent="سه شاخص عددی در "+rows.length+" ردیف.";
 }else if(type==="bubble"||type==="scatter"||type==="dotPlot"){
  points.forEach(p=>{const size=type==="bubble"?Math.max(4,Math.min(18,Number(p.row.sourceVoltage)||4)):type==="dotPlot"?6:5;svgNode(svg,"circle",{cx:p.x,cy:p.y,r:size,fill:"#d79a4b",opacity:.82,stroke:"#fff","stroke-width":1});});stats.textContent="نقاط داده: "+points.length+(type==="bubble"?" · اندازه حباب متناسب با ولتاژ منبع است.":"");
 }else if(type==="bar"){drawBars(true);stats.textContent="میله‌ها: "+points.length;
 }else if(type==="groupedColumn"||type==="stackedColumn"||type==="stackedArea"){
  const step=pw/rows.length,series=rows.map(r=>[Number(r.sourceVoltage)||0,Number(r.voltage)||0]),maxSeries=Math.max(1,...series.flat()),maxStack=Math.max(1,...series.map(v=>v[0]+v[1])),scaleMax=type==="groupedColumn"?maxSeries:maxStack,scaleY=v=>T+ph-v/scaleMax*ph;
  if(type==="stackedArea"){const lower=series.map((v,i)=>({x:L+i*step+step/2,y:scaleY(v[0])})),upper=series.map((v,i)=>({x:L+i*step+step/2,y:scaleY(v[0]+v[1])}));svgNode(svg,"path",{d:pathFor(upper)+" "+[...lower].reverse().map(p=>"L"+p.x+" "+p.y).join(" ")+" Z",fill:"#4cae9a",opacity:.35});svgNode(svg,"path",{d:pathFor(lower),fill:"none",stroke:"#d79a4b","stroke-width":2});}
  else rows.forEach((r,i)=>{const v1=series[i][0],v2=series[i][1],x=L+i*step;if(type==="groupedColumn"){const w=step*.28;[v1,v2].forEach((v,j)=>{const y=scaleY(v);svgNode(svg,"rect",{x:x+step*.18+j*w,y,width:w-2,height:Math.max(1,T+ph-y),fill:j?"#4cae9a":"#d79a4b"});});}else{const y1=scaleY(v1),y2=scaleY(v1+v2),base=T+ph;svgNode(svg,"rect",{x:x+step*.2,y:y1,width:step*.6,height:Math.max(1,base-y1),fill:"#d79a4b"});svgNode(svg,"rect",{x:x+step*.2,y:y2,width:step*.6,height:Math.max(1,y1-y2),fill:"#4cae9a"});}});
  stats.textContent="دو سری ولتاژی: ولتاژ منبع و ولتاژ اندازه‌گیری.";
 }else if(type==="combo"){
  const maxI=Math.max(1,...rows.map(r=>Number(r.currentMA)||0)),maxV=Math.max(1,...rows.map(r=>Number(r.voltage)||0)),step=pw/rows.length,pts=rows.map((r,i)=>({x:L+i*step+step/2,y:T+ph-(Number(r.voltage)||0)/maxV*ph}));
  rows.forEach((r,i)=>svgNode(svg,"rect",{x:L+i*step+step*.25,y:T+ph-(Number(r.currentMA)||0)/maxI*ph,width:step*.5,height:(Number(r.currentMA)||0)/maxI*ph,fill:"#d79a4b"}));svgNode(svg,"path",{d:pathFor(pts),fill:"none",stroke:"#4cae9a","stroke-width":3});stats.textContent="ستون‌ها: جریان (mA) · خط: ولتاژ (V) با مقیاس مستقل.";
 }else if(type==="waterfall"){
  const cumulative=[0];points.forEach(p=>cumulative.push(cumulative[cumulative.length-1]+p.value));const minC=Math.min(0,...cumulative),maxC=Math.max(1,...cumulative),spanC=maxC-minC||1,wy=v=>T+ph-(v-minC)/spanC*ph,step=pw/Math.max(1,points.length),bar=Math.min(42,step*.62);
  points.forEach((p,i)=>{const a=cumulative[i],b=cumulative[i+1],top=Math.min(wy(a),wy(b)),bottom=Math.max(wy(a),wy(b)),x=L+i*step+step/2;svgNode(svg,"rect",{x:x-bar/2,y:top,width:bar,height:Math.max(2,bottom-top),fill:b>=a?"#4cae9a":"#c87575",rx:2});if(i<points.length-1)svgNode(svg,"line",{x1:x+bar/2,y1:wy(b),x2:x+step-bar/2,y2:wy(b),stroke:axisColor,"stroke-dasharray":"3 3"});});stats.textContent="مجموع تجمعی تغییرات: "+cumulative[cumulative.length-1].toFixed(3);
 }else if(type==="lollipop"){
  points.forEach(p=>{svgNode(svg,"line",{x1:p.x,y1:yAt(0),x2:p.x,y2:p.y,stroke:"#4cae9a","stroke-width":2});svgNode(svg,"circle",{cx:p.x,cy:p.y,r:6,fill:"#d79a4b"});});stats.textContent="نقاط آبنباتی: "+points.length;
 }else if(type==="column"){drawBars(false);stats.textContent="ستون‌ها: "+points.length;
 }else{
  if(type==="area"){const d=pathFor(points)+" L "+points[points.length-1].x+" "+yAt(0)+" L "+points[0].x+" "+yAt(0)+" Z";svgNode(svg,"path",{d,fill:"#d79a4b",opacity:.22});}
  if(type==="stepLine"){let d="";points.forEach((p,i)=>{if(!i)d="M "+p.x+" "+p.y;else d+=" H "+p.x+" V "+p.y;});svgNode(svg,"path",{d,fill:"none",stroke:"#4cae9a","stroke-width":3});}
  else if(type==="smoothLine"){const d=points.map((p,i)=>i===0?"M "+p.x+" "+p.y:"Q "+((points[i-1].x+p.x)/2)+" "+points[i-1].y+" "+p.x+" "+p.y).join(" ");svgNode(svg,"path",{d,fill:"none",stroke:"#4cae9a","stroke-width":3});}
  else svgNode(svg,"path",{d:pathFor(points),fill:"none",stroke:"#4cae9a","stroke-width":3});
  points.forEach(p=>svgNode(svg,"circle",{cx:p.x,cy:p.y,r:4,fill:"#d79a4b"}));stats.textContent="نقاط داده: "+points.length;
 }
 if(xNumeric&&points.length>=2){const xs=rows.map((r,i)=>chartNumber(r,chartX.value,i)),ys=rows.map((r,i)=>chartNumber(r,chartY.value,i)),mx=xs.reduce((a,b)=>a+b,0)/xs.length,my=ys.reduce((a,b)=>a+b,0)/ys.length,den=xs.reduce((a,v)=>a+(v-mx)**2,0);if(den>0){const slope=xs.reduce((a,v,i)=>a+(v-mx)*(ys[i]-my),0)/den,intercept=my-slope*mx,pred=xs.map(v=>slope*v+intercept),ssr=ys.reduce((a,v,i)=>a+(v-pred[i])**2,0),sst=ys.reduce((a,v)=>a+(v-my)**2,0),r2=sst?1-ssr/sst:1;if(["scatter","line","smoothLine","stepLine"].includes(type)){const fx1=L+(Math.min(...xs)-xMin)/xSpan*pw,fx2=L+(Math.max(...xs)-xMin)/xSpan*pw,fy1=Math.max(T,Math.min(T+ph,yAt(slope*Math.min(...xs)+intercept))),fy2=Math.max(T,Math.min(T+ph,yAt(slope*Math.max(...xs)+intercept)));svgNode(svg,"line",{x1:fx1,y1:fy1,x2:fx2,y2:fy2,stroke:"#4cae9a","stroke-width":2,"stroke-dasharray":"6 4"});}const slopeLabel=chartX.value==="currentMA"&&chartY.value==="voltage"?(slope*1000).toFixed(2)+" Ω":slope.toFixed(5);stats.textContent+=" · شیب برازش: "+slopeLabel+" · R²: "+r2.toFixed(5);}}
}
chartType.addEventListener("change",chart);chartX.addEventListener("change",chart);chartY.addEventListener("change",chart);
$("dcExperiments").addEventListener("change",()=>{if($("dcExperiments").value)load($("dcExperiments").value);});
$("dcRecord").addEventListener("click",record);$("dcClearData").addEventListener("click",()=>{state.dataRows=[];persist();render();});$("dcCsv").addEventListener("click",csv);
const saved=localStorage.getItem("logic-lab-dc-data-v1");if(saved){try{state.dataRows=JSON.parse(saved);}catch{state.dataRows=[];}}
const observer=new MutationObserver(()=>{if(state.experiment)renderCompare();});observer.observe($("dcScene"),{childList:true,subtree:true,characterData:true});
render();
