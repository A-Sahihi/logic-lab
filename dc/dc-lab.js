import {
  createCircuit, addNode, addGround, addResistor, addVoltageSource, addCurrentSource
} from "./dc-model.js";
import { solveDC } from "./dc-solver.js";
import {
  DC_METER_MODE_OPTIONS, DC_METER_RANGES, dcMeterRange,
  dcMeterJackForRange, dcMeterFormat
} from "./dc-instruments.js";
import { createDCView3D } from "./dc-view3d.js?v=dc-hover-wires-r3-20261225";

(() => {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const $ = id => document.getElementById(id);
  const root = $("dcLab");
  if (!root) return;

  const COLORS = {
    red:"#e33b42", black:"#20242a", blue:"#3478c8",
    yellow:"#edc83d", teal:"#20a7a1", brown:"#a66a42"
  };
  const RESISTOR_VALUES = [10,47,100,220,470,1000,2200,4700,10000];
  const state = {
    components: [], wires: [], selectedId: null, wireColor:"red", toleranceOnPlacement:false,
    tracking:"independent", output:false, power:true,
    ch1:{voltage:4,currentLimit:1}, ch2:{voltage:4,currentLimit:1},
    zoom:1, panX:0, panY:0, nextId:1, meterReadings:{}, experiment:null, dataRows:[],
    solverResult:null
  };
  const history = { undo:[], redo:[], applying:false };
  let dcView = null;
  let selectedWireId = null;
  let wireStart = null, pointerWorld = {x:600,y:380}, previewWire = null;
  const pointers = new Map();
  let pinchStart = null, activeDrag = null, toastTimer = null;

  const clone = value => JSON.parse(JSON.stringify(value));
  const uid = prefix => prefix + state.nextId++;
  const terminalKeys = type => type === "resistor" ? ["a","b"] :
    type === "psu" ? ["ch2n","ch2p","gnd","ch1n","ch1p"] :
    ["com","v","ma","a10"];
  const componentById = id => state.components.find(item => item.id === id);
  const fmt = (value, digits=2) => Number.isFinite(value) ? value.toFixed(digits) : "—";
  const setToast = message => {
    const el = $("dcToast");
    el.textContent = message;
    el.classList.add("dc-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("dc-show"), 2200);
    window.dispatchEvent(new CustomEvent("dc:status-change",{detail:{message}}));
  };
  const snapshot = () => ({
    components:clone(state.components), wires:clone(state.wires),
    selectedId:state.selectedId, wireColor:state.wireColor, toleranceOnPlacement:state.toleranceOnPlacement,
    tracking:state.tracking, output:state.output, power:state.power,
    ch1:clone(state.ch1), ch2:clone(state.ch2), nextId:state.nextId,
    experiment:state.experiment, dataRows:clone(state.dataRows||[])
  });
  function restore(data) {
    Object.assign(state, clone(data));
    state.components=(state.components||[]).map(component=>({...component,rotation:Number.isFinite(Number(component.rotation))?Number(component.rotation):0}));
    state.dataRows=Array.isArray(data.dataRows)?data.dataRows:[];
    state.experiment=data.experiment||null;
    state.meterReadings = {};
    solveAndRender();
  }
  function pushHistory() {
    if (history.applying) return;
    history.undo.push(snapshot());
    if (history.undo.length > 80) history.undo.shift();
    history.redo.length = 0;
    updateHistoryButtons();
  }
  function undo() {
    if (!history.undo.length) return;
    history.applying = true;
    history.redo.push(snapshot());
    const previous = history.undo.pop();
    restore(previous);
    history.applying = false;
    updateHistoryButtons();
  }
  function redo() {
    if (!history.redo.length) return;
    history.applying = true;
    history.undo.push(snapshot());
    const next = history.redo.pop();
    restore(next);
    history.applying = false;
    updateHistoryButtons();
  }
  function updateHistoryButtons() {
    $("dcUndo").disabled = !history.undo.length;
    $("dcRedo").disabled = !history.redo.length;
  }

  function componentFootprint(type) { return type==="psu" ? [700,750] : type==="resistor" ? [250,150] : [238,112]; }
  function nextFreePosition(type) {
    const [w,d]=componentFootprint(type),gap=20;
    const preferred=type==="psu"?[[600,200],[600,100],[600,300],[300,200],[900,200]]:type==="resistor"?[[600,700],[300,700],[900,700],[600,500],[300,500],[900,500]]:[[300,900],[900,900],[600,900],[150,900],[1050,900],[300,500],[900,500],[600,500]];
    const fits=(x,y)=>state.components.every(c=>{const [cw,cd]=componentFootprint(c.type);return Math.abs(x-c.x)>=(w+cw)/2+gap||Math.abs(y-c.y)>=(d+cd)/2+gap;});
    for(const [x,y] of preferred)if(fits(x,y))return {x,y};
    for(const y of [150,390,630,870,1110])for(const x of [160,440,720,1000,1280,1560])if(fits(x,y))return {x,y};
    return {x:600+state.components.length*280,y:790};
  }
  function addComponent(type, x=null, y=null) {
    if(!Number.isFinite(x)||!Number.isFinite(y)){const position=nextFreePosition(type);x=position.x;y=position.y;}
    pushHistory();
    const prefix=type==="resistor"?"R":type==="psu"?"PSU":"DMM";
    const id=uid(prefix);
    if (type==="resistor") {
      const nominal=Number($("dcPlacementResistance").value);
      const toleranceEnabled=state.toleranceOnPlacement;
      const actual=nominal*(toleranceEnabled?(1+(Math.random()*0.1-0.05)):1);
      state.components.push({
        id,type,x,y,rotation:0,nominal,actual,toleranceEnabled,
        tolerance:5,terminals:{a:id+":a",b:id+":b"}
      });
    } else if (type==="psu") {
      state.components.push({
        id,type,x,y,rotation:0,
        terminals:Object.fromEntries(terminalKeys("psu").map(key=>[key,id+":"+key]))
      });
    } else {
      const defaults={meterG:"MS8200G",meterC:"MS8200C",meterY:"DT-9205A"};
      state.components.push({
        id,type,x,y,rotation:0,model:defaults[type]||"Digital Multimeter",
        mode:"DCV",range:"20V",powered:true,hold:false,holdSnapshot:null,
        fuseMA:true,fuse10A:true,status:"آماده اندازه‌گیری",
        terminals:Object.fromEntries(terminalKeys(type).map(key=>[key,id+":"+key]))
      });
    }
    state.selectedId=id;
    solveAndRender();
    setToast(type==="resistor"?"ماژول مقاومت اضافه شد.":type==="psu"?"منبع تغذیه اضافه شد.":"مولتی‌متر اضافه شد.");
  }

  function addWire(from, to) {
    if (from === to) { setToast("دو سر سیم باید دو ترمینال متفاوت باشند."); return; }
    if (state.wires.some(w => (w.from===from && w.to===to)||(w.from===to && w.to===from))) {
      setToast("این اتصال از قبل وجود دارد."); return;
    }
    pushHistory();
    state.wires.push({id:uid("W"),from,to,color:state.wireColor});
    wireStart = null;
    solveAndRender();
    setToast("اتصال الکتریکی برقرار شد.");
  }

  function deleteComponent(id) {
    const component = componentById(id);
    if (!component) return;
    pushHistory();
    const terminals = new Set(Object.values(component.terminals));
    state.wires = state.wires.filter(w => !terminals.has(w.from) && !terminals.has(w.to));
    state.components = state.components.filter(item=>item.id!==id);
    state.selectedId = null;
    wireStart = null;
    solveAndRender();
  }
  function deleteWire(id) {
    pushHistory();
    state.wires = state.wires.filter(w=>w.id!==id);
    solveAndRender();
  }

  function terminalPosition(component,key) {
    const meter=component.type.startsWith("meter");
    const local=component.type==="resistor"
      ? {a:{x:-102,y:0},b:{x:102,y:0}}
      : meter
        ? {com:{x:-66,y:116},v:{x:-22,y:116},ma:{x:22,y:116},a10:{x:66,y:116}}
        : {ch2n:{x:-160,y:83},ch2p:{x:-92,y:83},gnd:{x:0,y:83},ch1n:{x:92,y:83},ch1p:{x:160,y:83}};
    const scale=component.type==="meterC"?.86:1;
    const p=local[key],px=p.x*scale,py=p.y*scale,angle=component.rotation*Math.PI/180;
    return {
      x:component.x+px*Math.cos(angle)-py*Math.sin(angle),
      y:component.y+px*Math.sin(angle)+py*Math.cos(angle)
    };
  }

  function unionFind() {
    const parent = new Map();
    const find = x => {
      if (!parent.has(x)) parent.set(x,x);
      if (parent.get(x)!==x) parent.set(x,find(parent.get(x)));
      return parent.get(x);
    };
    const union = (a,b) => {
      const ra=find(a), rb=find(b);
      if (ra!==rb) parent.set(rb,ra);
    };
    state.components.forEach(c=>Object.values(c.terminals).forEach(find));
    state.wires.forEach(w=>union(w.from,w.to));
    if (state.tracking==="series") {
      const psu=state.components.find(c=>c.type==="psu");
      if (psu) union(psu.terminals.ch2p,psu.terminals.ch1n);
    } else if (state.tracking==="parallel") {
      const psu=state.components.find(c=>c.type==="psu");
      if (psu) {
        union(psu.terminals.ch2p,psu.terminals.ch1p);
        union(psu.terminals.ch2n,psu.terminals.ch1n);
      }
    }
    return find;
  }

  function meterTerminalConnected(meter,key) {
    return state.wires.some(w=>w.from===meter.terminals[key]||w.to===meter.terminals[key]);
  }

  function meterSourcePairs(psu) {
    if(!psu)return [];
    if(state.tracking==="series")return [[psu.terminals.ch1p,psu.terminals.ch1n],[psu.terminals.ch2p,psu.terminals.ch2n],[psu.terminals.ch1p,psu.terminals.ch2n]];
    return [[psu.terminals.ch1p,psu.terminals.ch1n],[psu.terminals.ch2p,psu.terminals.ch2n]];
  }

  function meterAcrossSource(meter,jack,nodeFor,psu) {
    const a=nodeFor(meter.terminals[jack]),b=nodeFor(meter.terminals.com);
    return meterSourcePairs(psu).some(([p,n])=>{
      const positive=nodeFor(p),negative=nodeFor(n);
      return (a===positive&&b===negative)||(a===negative&&b===positive);
    });
  }

  function meterTouchesSupply(meter) {
    const adjacency=new Map();
    const link=(a,b)=>{
      if(!adjacency.has(a))adjacency.set(a,new Set());
      if(!adjacency.has(b))adjacency.set(b,new Set());
      adjacency.get(a).add(b);adjacency.get(b).add(a);
    };
    state.wires.forEach(w=>link(w.from,w.to));
    state.components.filter(c=>c.type==="resistor").forEach(c=>link(c.terminals.a,c.terminals.b));
    const psu=state.components.find(c=>c.type==="psu");
    const supplyTerms=psu?new Set(Object.values(psu.terminals)):new Set();
    for(const key of ["com","v"]){
      const start=meter.terminals[key],seen=new Set([start]),stack=[start];
      while(stack.length){
        const current=stack.pop();
        if(supplyTerms.has(current))return true;
        for(const next of adjacency.get(current)||[])if(!seen.has(next)){seen.add(next);stack.push(next);}
      }
    }
    return false;
  }

  function measureResistance(circuit,positive,negative,meterId) {
    if(positive===negative)return 0;
    const test=clone(circuit);
    test.elements=test.elements.filter(e=>e.type==="resistor");
    test.grounds=[];
    addCurrentSource(test,meterId+"_OHM_TEST",positive,negative,1,{label:"1 A ohmmeter test current"});
    const solved=solveDC(test);
    if(!solved.ok)return Infinity;
    return (solved.nodes[positive]??0)-(solved.nodes[negative]??0);
  }

  function buildAndSolve(retryAfterFuse=false) {
    const circuit=createCircuit();
    const find=unionFind();
    const nodeFor=terminal=>find(terminal);
    state.components.forEach(c=>Object.values(c.terminals).forEach(t=>addNode(circuit,nodeFor(t))));
    for(const c of state.components){
      if(c.type==="resistor")addResistor(circuit,c.id,nodeFor(c.terminals.a),nodeFor(c.terminals.b),c.actual);
    }
    const psu=state.components.find(c=>c.type==="psu");
    if(psu){
      const gndConnected=state.wires.some(w=>w.from===psu.terminals.gnd||w.to===psu.terminals.gnd);
      if(gndConnected)addGround(circuit,nodeFor(psu.terminals.gnd),"PSU GND");
      const enabled=state.power&&state.output,ch1=state.ch1,ch2=state.ch2;
      if(state.tracking==="parallel"){
        addVoltageSource(circuit,psu.id+"_PAR",nodeFor(psu.terminals.ch1p),nodeFor(psu.terminals.ch1n),
          ch1.voltage,{currentLimit:ch1.currentLimit+ch2.currentLimit,enabled,label:"CH1+CH2 Parallel"});
      }else{
        addVoltageSource(circuit,psu.id+"_CH1",nodeFor(psu.terminals.ch1p),nodeFor(psu.terminals.ch1n),
          ch1.voltage,{currentLimit:ch1.currentLimit,enabled,label:"CH1"});
        addVoltageSource(circuit,psu.id+"_CH2",nodeFor(psu.terminals.ch2p),nodeFor(psu.terminals.ch2n),
          ch2.voltage,{currentLimit:ch2.currentLimit,enabled,label:"CH2"});
      }
    }

    state.meterReadings={};
    const meterPlans=[];
    for(const meter of state.components.filter(c=>c.type.startsWith("meter"))){
      meter.status="آماده اندازه‌گیری";
      if(!meter.powered||meter.mode==="OFF"){
        meter.status="خاموش";
        state.meterReadings[meter.id]={value:null,error:"off",status:"خاموش"};
        continue;
      }
      const comConnected=meterTerminalConnected(meter,"com");
      const vConnected=meterTerminalConnected(meter,"v");
      const maConnected=meterTerminalConnected(meter,"ma");
      const a10Connected=meterTerminalConnected(meter,"a10");
      const com=nodeFor(meter.terminals.com);
      if(meter.mode==="DCV"||meter.mode==="ACV"){
        if(!comConnected||!vConnected){
          const wrong=maConnected||a10Connected;
          meter.status=wrong?"ورودی اشتباه؛ برای ولتاژ از VΩ استفاده کنید.":"پروب‌ها وصل نیستند.";
          state.meterReadings[meter.id]={value:null,error:wrong?"wrong-jack":"no-probes",status:meter.status};
          continue;
        }
        const positive=nodeFor(meter.terminals.v);
        addResistor(circuit,meter.id+"_VM",positive,com,10e6,{label:"10 MΩ voltmeter input"});
        meterPlans.push({meter,kind:"voltage",positive,negative:com});
      }else if(meter.mode==="DCA"){
        const jack=dcMeterJackForRange(meter.range);
        const connected=jack==="a10"?a10Connected:maConnected;
        const otherConnected=jack==="a10"?maConnected:a10Connected;
        if(!comConnected||!connected||otherConnected){
          meter.status="پروب جریان را به COM و ورودی "+(jack==="a10"?"10A":"mA")+" وصل کنید.";
          state.meterReadings[meter.id]={value:null,error:"wrong-jack",status:meter.status};
          continue;
        }
        const fuseKey=jack==="a10"?"fuse10A":"fuseMA";
        if(!meter[fuseKey]){
          meter.status="فیوز "+(jack==="a10"?"10A":"mA")+" سوخته است؛ تعویض فیوز لازم است.";
          state.meterReadings[meter.id]={value:0,error:"fuse",status:meter.status};
          continue;
        }
        if(meterAcrossSource(meter,jack,nodeFor,psu)&&state.power&&state.output){
          meter[fuseKey]=false;
          meter.status="اتصال موازی آمپرمتر به منبع؛ فیوز "+(jack==="a10"?"10A":"mA")+" سوخت.";
          state.meterReadings[meter.id]={value:0,error:"fuse",status:meter.status};
          continue;
        }
        const input=nodeFor(meter.terminals[jack]);
        const resistance=jack==="a10"?.01:1;
        addResistor(circuit,meter.id+"_AM",input,com,resistance,{label:resistance+" Ω ammeter shunt"});
        meterPlans.push({meter,kind:"current",positive:input,negative:com,jack,fuseKey});
      }else if(meter.mode==="OHM"){
        if(!comConnected||!vConnected){
          meter.status="برای اندازه‌گیری مقاومت، پروب‌ها باید به COM و VΩ وصل باشند.";
          state.meterReadings[meter.id]={value:null,error:"wrong-jack",status:meter.status};
          continue;
        }
        if(meterTouchesSupply(meter)){
          meter.status="هشدار: مدار به منبع تغذیه متصل است؛ مقاومت را از منبع جدا کنید.";
          state.meterReadings[meter.id]={value:null,error:"live-circuit",status:meter.status};
          continue;
        }
        meterPlans.push({meter,kind:"resistance",positive:nodeFor(meter.terminals.v),negative:com});
      }
    }

    const result=solveDC(circuit);
    state.solverResult=result;
    state.nodeFor=nodeFor;
    state.lastCircuit=circuit;
    if(!result.ok){
      meterPlans.forEach(plan=>state.meterReadings[plan.meter.id]={value:null,error:"solver",status:"حل مدار ناموفق است."});
      return result;
    }

    let fuseChanged=false;
    for(const plan of meterPlans){
      const {meter,kind,positive,negative}=plan;
      let value=0;
      if(kind==="voltage"){
        value=(result.nodes[positive]??0)-(result.nodes[negative]??0);
        if(meter.mode==="ACV")value=0;
      }else if(kind==="current"){
        value=result.elements[meter.id+"_AM"]?.current??0;
        const threshold=plan.jack==="a10"?10.5:.25;
        if(Math.abs(value)>threshold){
          meter[plan.fuseKey]=false;
          meter.status="جریان بیش از ظرفیت فیوز؛ فیوز "+(plan.jack==="a10"?"10A":"mA")+" سوخت.";
          state.meterReadings[meter.id]={value:0,error:"fuse",status:meter.status};
          fuseChanged=true;
          continue;
        }
      }else if(kind==="resistance"){
        value=measureResistance(circuit,positive,negative,meter.id);
      }
      meter.status="اندازه‌گیری انجام شد.";
      state.meterReadings[meter.id]={value,error:null,status:meter.status};
    }
    if(fuseChanged&&!retryAfterFuse)return buildAndSolve(true);
    return result;
  }

  function terminalVoltage(terminalId) {
    if (!state.solverResult?.ok) return null;
    const node=state.nodeFor(terminalId);
    return state.solverResult.nodes[node] ?? 0;
  }
  function sourceState(channel) {
    const psu=state.components.find(c=>c.type==="psu");
    if (!psu || !state.power || !state.output || !state.solverResult?.ok) {
      return {voltage:0,current:0,cc:false};
    }
    const suffix=state.tracking==="parallel" ? "_PAR" : "_"+channel.toUpperCase();
    const id=psu.id+suffix;
    const result=state.solverResult.elements[id];
    if (!result) return {voltage:0,current:0,cc:false};
    let current=Math.abs(result.current);
    if (state.tracking==="parallel") current/=2;
    const voltage=channel==="ch1" ? Math.abs(terminalVoltage(psu.terminals.ch1p)-terminalVoltage(psu.terminals.ch1n))
      : Math.abs(terminalVoltage(psu.terminals.ch2p)-terminalVoltage(psu.terminals.ch2n));
    return {voltage,current,cc:!!result.currentLimited};
  }

  function solveAndRender() {
    buildAndSolve();
    render();
    renderInspector();
    updateHistoryButtons();
  }

  function describeComponent(c) {
    if (!c) return "";
    if (c.type==="resistor") return "مقاومت / Resistor: "+c.nominal+"Ω";
    if (c.type==="psu") return "منبع تغذیه DC / DC power supply";
    return "مولتی‌متر / Digital multimeter: "+(c.model||c.id);
  }
  function svgEl(tag,attrs={},parent) {
    const el=document.createElementNS(NS,tag);
    Object.entries(attrs).forEach(([k,v])=>el.setAttribute(k,String(v)));
    if (parent) parent.appendChild(el);
    let label="";
    if (attrs["data-component"]) label=describeComponent(componentById(attrs["data-component"]));
    else if (attrs["data-wire"]) {
      const wire=state.wires.find(item=>item.id===attrs["data-wire"]);
      label=wire ? "سیم رابط / Wire: "+wire.from+" → "+wire.to : "سیم رابط / Wire";
    } else if (attrs["data-terminal"]) {
      const owner=componentById(attrs["data-owner"]);
      const key=attrs["data-key"]||"";
      const names={a:"پایه A",b:"پایه B",com:"COM",v:"VΩ",ma:"mA",a10:"10A",ch1p:"CH1 مثبت",ch1n:"CH1 منفی",ch2p:"CH2 مثبت",ch2n:"CH2 منفی",gnd:"زمین"};
      label=(owner?describeComponent(owner)+" — ":"")+"ترمینال / Terminal: "+(names[key]||key);
    } else if (attrs["data-meter-control"]) {
      const names={power:"روشن/خاموش / Power",hold:"نگه‌داشتن عدد / Hold",range:"تغییر رنج / Range",mode:"انتخاب حالت / Mode"};
      label=names[attrs["data-meter-control"]]||"کنترل مولتی‌متر / Multimeter control";
    } else if (attrs["data-control"]) label="کنترل / Control: "+attrs["data-control"];
    if (label) {
      const title=document.createElementNS(NS,"title");
      title.textContent=label;
      el.appendChild(title);
    }
    return el;
  }
  function textEl(parent,x,y,text,attrs={}) {
    const el=svgEl("text",{x,y,...attrs},parent);
    el.textContent=text;
    return el;
  }
  function renderDesk(scene) {
    svgEl("rect",{x:0,y:0,width:1200,height:1120,fill:"url(#dcDesk)","data-dc-bg":"1"},scene);
    svgEl("path",{d:"M0 30 H1200 M0 1090 H1200",stroke:"#5b4430","stroke-opacity":".18","stroke-width":2},scene);
  }
  function renderResistor(c,parent) {
    const g=svgEl("g",{class:"dc-component"+(state.selectedId===c.id?" dc-selected":""),transform:`translate(${c.x} ${c.y}) rotate(${c.rotation})`,"data-component":c.id},parent);
    svgEl("rect",{x:-112,y:-40,width:232,height:90,rx:14,fill:"#000","fill-opacity":".35",filter:"url(#dcShadow)"},g);
    svgEl("rect",{class:"dc-hit",x:-116,y:-45,width:232,height:90,rx:14,fill:"#b6c4c5","fill-opacity":".12",stroke:"#c9d8d7","stroke-opacity":".65","stroke-width":2},g);
    svgEl("rect",{x:-106,y:-37,width:212,height:74,rx:11,fill:"#dce7e5","fill-opacity":".12",stroke:"#ffffff","stroke-opacity":".45"},g);
    svgEl("path",{d:"M-95 0 H-48 M48 0 H95",stroke:"#b7bfc3","stroke-width":5},g);
    svgEl("rect",{x:-50,y:-13,width:100,height:26,rx:12,fill:c.actual>=1000?"#f4f0e6":"#dfcba7",stroke:"#a99a7c","stroke-width":1.5},g);
    const bands=c.nominal===100?["#8b4513","#111","#8b4513","#d7b65b"]:
      c.nominal===220?["#c0392b","#e67e22","#8b4513","#d7b65b"]:
      c.nominal===470?["#d7b65b","#8b4513","#8b4513","#d7b65b"]:
      ["#8b4513","#111","#d7b65b","#d7b65b"];
    bands.forEach((color,i)=>svgEl("rect",{x:-39+i*21,y:-12,width:5,height:24,fill:color},g));
    svgEl("circle",{cx:-103,cy:0,r:13,fill:"#d8e4e5","fill-opacity":".22",stroke:"#d4e0e0","stroke-width":3},g);
    svgEl("circle",{cx:103,cy:0,r:13,fill:"#d8e4e5","fill-opacity":".22",stroke:"#d4e0e0","stroke-width":3},g);
    svgEl("circle",{cx:-103,cy:0,r:4,fill:"#26313a"},g);
    svgEl("circle",{cx:103,cy:0,r:4,fill:"#26313a"},g);
    textEl(g,0,-22,"µF  |  Ω",{class:"dc-label",fill:"#d6e0df","font-size":8,"text-anchor":"middle"});
    textEl(g,0,29,`${c.nominal>=1000?c.nominal/1000+"k":c.nominal}Ω`,{class:"dc-label",fill:"#fff","font-size":13,"text-anchor":"middle"});
    textEl(g,0,59,"LAB MODULE",{class:"dc-label",fill:"#9caeb0","font-size":7,"text-anchor":"middle"});
    [["a",-103],["b",103]].forEach(([key,x])=>{
      svgEl("circle",{class:"dc-terminal",cx:x,cy:0,r:8,fill:"#c7d3d7","data-terminal":c.terminals[key],"data-owner":c.id,"data-key":key},g);
    });
  }
  function drawSevenSegment(parent, centerX, topY, value) {
    const map={
      "0":["a","b","c","d","e","f"],"1":["b","c"],"2":["a","b","g","e","d"],
      "3":["a","b","g","c","d"],"4":["f","g","b","c"],"5":["a","f","g","c","d"],
      "6":["a","f","g","e","c","d"],"7":["a","b","c"],"8":["a","b","c","d","e","f","g"],
      "9":["a","b","c","d","f","g"]
    };
    const segments={
      a:"2,0 9,0 8,2 3,2", b:"9,1 11,3 11,9 9,10 8,8 8,3",
      c:"9,11 11,12 11,18 9,20 8,18 8,13", d:"2,20 9,20 8,18 3,18",
      e:"0,12 2,11 3,13 3,18 2,20 0,18", f:"0,3 2,1 3,3 3,8 2,10 0,9",
      g:"2,9 3,8 8,8 9,10 8,11 3,11"
    };
    const chars=String(value).replace("-"," ").split("");
    const width=chars.length*13;
    let cursor=centerX-width/2;
    chars.forEach(char=>{
      if(char==="."){
        svgEl("circle",{cx:cursor+2,cy:topY+19,r:1.5,fill:"#ff637d"},parent);
        cursor+=5;
        return;
      }
      if(char===" "){cursor+=8;return;}
      const active=map[char]||[];
      for(const key of active){
        svgEl("polygon",{points:segments[key],fill:"#ff637d",opacity:".96",transform:`translate(${cursor} ${topY})`},parent);
      }
      cursor+=13;
    });
  }

  function renderPsu(c,parent) {
    const g=svgEl("g",{class:"dc-component"+(state.selectedId===c.id?" dc-selected":""),transform:`translate(${c.x} ${c.y}) rotate(${c.rotation})`,"data-component":c.id},parent);
    svgEl("rect",{x:-198,y:-98,width:410,height:210,rx:16,fill:"#000","fill-opacity":".4",filter:"url(#dcShadow)"},g);
    svgEl("rect",{class:"dc-hit",x:-205,y:-105,width:410,height:210,rx:16,fill:"#b9c0c5",stroke:"#e0e4e7","stroke-width":2},g);
    svgEl("rect",{x:-198,y:-98,width:396,height:196,rx:12,fill:"url(#dcPsuBody)",stroke:"#7c858c"},g);
    const displays=[
      {key:"ch2",kind:"A",x:-148,value:sourceState("ch2").current},
      {key:"ch2v",kind:"V",x:-55,value:sourceState("ch2").voltage},
      {key:"ch1",kind:"A",x:48,value:sourceState("ch1").current},
      {key:"ch1v",kind:"V",x:148,value:sourceState("ch1").voltage}
    ];
    displays.forEach((d,i)=>{
      svgEl("rect",{x:d.x-42,y:-78,width:84,height:43,rx:4,fill:"#101317",stroke:"#68737b"},g);
      drawSevenSegment(g,d.x,-69,fmt(d.value,2));
      textEl(g,d.x,-83,i<2?(i===0?"A  CH2":"V  CH2"):(i===2?"A  CH1":"V  CH1"),{class:"dc-label",fill:"#333b43","font-size":9,"text-anchor":"middle"});
    });
    textEl(g,0,-18,"LABORATORY DC POWER SUPPLY",{class:"dc-label",fill:"#303941","font-size":11,"text-anchor":"middle"});
    textEl(g,0,-4,"GW INSTEK GPS-2303",{class:"dc-label",fill:"#303941","font-size":12,"text-anchor":"middle"});
    const ledStates=[{x:-184,label:"CV",active:state.power&&state.output&&!sourceState("ch2").cc},{x:-164,label:"CC",active:state.power&&state.output&&sourceState("ch2").cc},{x:164,label:"CV",active:state.power&&state.output&&!sourceState("ch1").cc},{x:184,label:"CC",active:state.power&&state.output&&sourceState("ch1").cc}];
    ledStates.forEach(led=>{
      svgEl("circle",{cx:led.x,cy:11,r:4,fill:led.active?(led.label==="CV"?"#27b45e":"#e0444d"):"#687078",class:"dc-led"},g);
      textEl(g,led.x,23,led.label,{class:"dc-label",fill:"#303941","font-size":6,"text-anchor":"middle"});
    });
    // Four functional rotary controls: click steps value; exact adjustment is available in inspector.
    const knobs=[
      {x:-145,label:"CURRENT",control:"ch2-current",v:state.ch2.currentLimit},
      {x:-65,label:"VOLTAGE",control:"ch2-voltage",v:state.ch2.voltage},
      {x:65,label:"CURRENT",control:"ch1-current",v:state.ch1.currentLimit},
      {x:145,label:"VOLTAGE",control:"ch1-voltage",v:state.ch1.voltage}
    ];
    knobs.forEach(k=>{
      svgEl("circle",{cx:k.x,cy:34,r:17,fill:"#707b83",stroke:"#e0e4e7","stroke-width":2,"data-control":k.control},g);
      svgEl("path",{d:`M${k.x} 34 l0 -11`,stroke:"#202a31","stroke-width":3,"stroke-linecap":"round","data-control":k.control},g);
      textEl(g,k.x,60,k.label,{class:"dc-label",fill:"#303941","font-size":7,"text-anchor":"middle"});
    });
    const ledOn=state.power&&state.output;
    svgEl("circle",{cx:-185,cy:42,r:6,fill:ledOn?"#35d06a":"#53605b",class:"dc-led","data-control":"output"},g);
    textEl(g,-170,45,"OUTPUT",{class:"dc-label",fill:"#303941","font-size":8,"data-control":"output"});
    svgEl("rect",{x:-196,y:68,width:84,height:22,rx:5,fill:state.output?"#2d8b55":"#56616a",stroke:"#d5dadd","data-control":"output"},g);
    textEl(g,-154,83,state.output?"OUTPUT ON":"OUTPUT OFF",{class:"dc-label",fill:"#fff","font-size":8,"text-anchor":"middle","data-control":"output"});
    svgEl("rect",{x:-55,y:68,width:100,height:22,rx:5,fill:state.power?"#68747d":"#424a50",stroke:"#d5dadd","data-control":"power"},g);
    textEl(g,-5,83,state.power?"POWER ON":"POWER OFF",{class:"dc-label",fill:"#fff","font-size":8,"text-anchor":"middle","data-control":"power"});
    svgEl("rect",{x:75,y:68,width:112,height:22,rx:5,fill:"#3b454e",stroke:"#d5dadd","data-control":"tracking"},g);
    textEl(g,131,83,state.tracking.toUpperCase(),{class:"dc-label",fill:"#fff","font-size":8,"text-anchor":"middle","data-control":"tracking"});
    const terminals=[
      ["ch2n",-160,"#22262b","CH2−"],["ch2p",-92,"#dc343c","CH2+"],
      ["gnd",0,"#328d56","GND"],["ch1n",92,"#3478c8","CH1−"],["ch1p",160,"#e4c63c","CH1+"]
    ];
    terminals.forEach(([key,x,color,label])=>{
      svgEl("circle",{cx:x,cy:83,r:11,fill:color,stroke:"#d7dde1","stroke-width":2},g);
      svgEl("circle",{class:"dc-terminal",cx:x,cy:83,r:7,fill:color,"data-terminal":c.terminals[key],"data-owner":c.id,"data-key":key},g);
      textEl(g,x,103,label,{class:"dc-label",fill:"#26313a","font-size":7,"text-anchor":"middle"});
    });
  }

  function meterDisplayData(meter) {
    if(!meter.powered||meter.mode==="OFF")return {display:"OFF",unit:""};
    if(meter.hold&&meter.holdSnapshot)return clone(meter.holdSnapshot);
    const reading=state.meterReadings[meter.id];
    if(!reading)return {display:"----",unit:""};
    if(reading.error==="fuse"){
      const zero=dcMeterFormat(0,meter.mode,meter.range);
      return zero||{display:"0.00",unit:""};
    }
    if(reading.error)return {display:"Err",unit:""};
    return dcMeterFormat(reading.value,meter.mode,meter.range);
  }

  function renderMeter(meter,parent) {
    const scale=meter.type==="meterC"?.86:1;
    const g=svgEl("g",{
      class:"dc-component dc-meter-component"+(state.selectedId===meter.id?" dc-selected":""),
      transform:`translate(${meter.x} ${meter.y}) rotate(${meter.rotation}) scale(${scale})`,
      "data-component":meter.id
    },parent);
    const yellow=meter.type==="meterY";
    const outer=yellow?"#e7c928":"#d94b37";
    const face=yellow?"#182c43":"#eef0ec";
    const ink=yellow?"#f4f7fa":"#28323a";
    svgEl("rect",{x:-99,y:-127,width:198,height:250,rx:25,fill:"#000","fill-opacity":".42",filter:"url(#dcShadow)"},g);
    svgEl("rect",{class:"dc-hit",x:-96,y:-125,width:192,height:244,rx:24,fill:outer,stroke:yellow?"#fff07a":"#f58a70","stroke-width":2},g);
    svgEl("rect",{x:-82,y:-112,width:164,height:214,rx:17,fill:face,stroke:yellow?"#101b2b":"#b9c0c3","stroke-width":2},g);
    textEl(g,0,-105,meter.model,{class:"dc-label",fill:ink,"font-size":9,"text-anchor":"middle"});
    svgEl("rect",{x:-67,y:-91,width:134,height:43,rx:4,fill:yellow?"#a9b9a7":"#b7c4b4",stroke:"#66716d","stroke-width":2},g);
    const lcd=meterDisplayData(meter);
    textEl(g,0,-61,lcd.display,{class:"dc-meter-lcd",fill:"#1e2b25","font-size":24,"text-anchor":"middle","letter-spacing":1});
    textEl(g,56,-80,lcd.unit||"",{class:"dc-label",fill:"#26352e","font-size":8,"text-anchor":"end"});
    textEl(g,0,-37,"DIGITAL MULTIMETER",{class:"dc-label",fill:ink,"font-size":7,"text-anchor":"middle"});
    const buttonSpecs=[
      {x:-47,label:"PWR",action:"power",fill:"#69747b"},
      {x:0,label:"HOLD",action:"hold",fill:"#edc83d"},
      {x:47,label:"RANGE",action:"range",fill:"#edc83d"}
    ];
    buttonSpecs.forEach(b=>{
      svgEl("circle",{cx:b.x,cy:-19,r:11,fill:b.fill,stroke:"#6a7378","stroke-width":1.5,"data-meter-control":b.action},g);
      textEl(g,b.x,-2,b.label,{class:"dc-label",fill:ink,"font-size":6,"text-anchor":"middle","data-meter-control":b.action});
    });
    svgEl("circle",{cx:0,cy:43,r:42,fill:yellow?"#101c2b":"#c9ceca",stroke:yellow?"#71849a":"#778187","stroke-width":2},g);
    svgEl("circle",{cx:0,cy:43,r:29,fill:yellow?"#253b53":"#8e999d",stroke:yellow?"#a9b7c2":"#eef1f1","stroke-width":2,"data-meter-control":"mode"},g);
    const modes=[{label:"OFF",x:0,y:1},{label:"DCV",x:39,y:27},{label:"ACV",x:31,y:76},{label:"Ω",x:-31,y:76},{label:"DCA",x:-39,y:27}];
    modes.forEach(m=>textEl(g,m.x,m.y,m.label,{class:"dc-label",fill:ink,"font-size":8,"font-weight":700,"text-anchor":"middle","data-meter-control":"mode"}));
    const pointerAngle=({DCV:-45,ACV:-135,DCA:45,OHM:135,OFF:0})[meter.mode]??0;
    const rad=pointerAngle*Math.PI/180;
    svgEl("path",{d:`M0 43 L${Math.sin(rad)*32} ${43-Math.cos(rad)*32}`,stroke:yellow?"#f8f9fb":"#29343a","stroke-width":4,"stroke-linecap":"round","pointer-events":"none"},g);
    textEl(g,0,94,meter.mode==="OHM"?"Ω":meter.mode,{class:"dc-label",fill:ink,"font-size":9,"text-anchor":"middle"});
    const jackSpecs=[
      ["com",-66,"#20242a","COM"],["v",-22,"#dc343c","VΩ"],["ma",22,"#dc343c","mA"],["a10",66,"#dc343c","10A"]
    ];
    jackSpecs.forEach(([key,x,color,label])=>{
      svgEl("circle",{cx:x,cy:116,r:10,fill:color,stroke:"#dce2e5","stroke-width":2},g);
      svgEl("circle",{class:"dc-terminal",cx:x,cy:116,r:7,fill:color,"data-terminal":meter.terminals[key],"data-owner":meter.id,"data-key":key},g);
      textEl(g,x,108,label,{class:"dc-label",fill:yellow?"#fff":"#202a30","font-size":6,"text-anchor":"middle"});
    });
    if(!meter.fuseMA||!meter.fuse10A){
      textEl(g,0,130,(!meter.fuseMA?"mA FUSE":"") + (!meter.fuseMA&&!meter.fuse10A?" / ":"") + (!meter.fuse10A?"10A FUSE":""),{class:"dc-label",fill:"#ffb4a8","font-size":7,"text-anchor":"middle"});
    }
  }

  function terminalOwner(id) {
    for (const component of state.components) {
      const key=Object.keys(component.terminals).find(name=>component.terminals[name]===id);
      if (key) return {component,key};
    }
    return null;
  }

  function wireRoutePoints(wire, wireIndex, routeUse) {
    const a=terminalWorld(wire.from), b=terminalWorld(wire.to);
    if (!a||!b) return [];
    const startOwner=terminalOwner(wire.from)?.component;
    const endOwner=terminalOwner(wire.to)?.component;
    const leave=(point,component,other)=>{
      const dx=point.x-(component?.x??point.x),dy=point.y-(component?.y??point.y);
      const length=Math.hypot(dx,dy);
      if (!component||length<1) {
        const d=Math.hypot(other.x-point.x,other.y-point.y)||1;
        return {x:point.x+(point.x-other.x)/d*38,y:point.y+(point.y-other.y)/d*38};
      }
      const ux=dx/length,uy=dy/length;
      const raw=component.type==="resistor"?[116,52]:component.type==="psu"?[205,108]:[102,132];
      const scale=component.type==="meterC"?.86:1,angle=(component.rotation||0)*Math.PI/180;
      const halfX=Math.abs(Math.cos(angle))*raw[0]*scale+Math.abs(Math.sin(angle))*raw[1]*scale;
      const halfY=Math.abs(Math.sin(angle))*raw[0]*scale+Math.abs(Math.cos(angle))*raw[1]*scale;
      const edgeX=Math.abs(ux)>0.001?halfX/Math.abs(ux):Infinity;
      const edgeY=Math.abs(uy)>0.001?halfY/Math.abs(uy):Infinity;
      const distance=Math.min(edgeX,edgeY)+22;
      return {x:component.x+ux*distance,y:component.y+uy*distance};
    };
    const portA=leave(a,startOwner,b), portB=leave(b,endOwner,a);
    const step=28, cols=Math.floor(1200/step)+1, rows=Math.floor(1120/step)+1, total=cols*rows;
    const nodeFor=p=>Math.max(0,Math.min(cols-1,Math.round(p.x/step)))+
      Math.max(0,Math.min(rows-1,Math.round(p.y/step)))*cols;
    const pointFor=n=>({x:(n%cols)*step,y:Math.floor(n/cols)*step});
    const start=nodeFor(portA), goal=nodeFor(portB);
    const blocked=new Uint8Array(total), closed=new Uint8Array(total);
    const halfSize=c=>{
      const raw=c.type==="resistor"?[116,52]:c.type==="psu"?[205,108]:[102,132];
      const scale=c.type==="meterC"?.86:1, angle=(c.rotation||0)*Math.PI/180;
      const w=raw[0]*scale,h=raw[1]*scale;
      return {x:Math.abs(Math.cos(angle))*w+Math.abs(Math.sin(angle))*h+30,
        y:Math.abs(Math.sin(angle))*w+Math.abs(Math.cos(angle))*h+30};
    };
    const excluded=new Set([startOwner?.id,endOwner?.id]);
    for (const c of state.components) {
      if (excluded.has(c.id)) continue;
      const box=halfSize(c);
      const minX=Math.max(0,Math.floor((c.x-box.x)/step)),maxX=Math.min(cols-1,Math.ceil((c.x+box.x)/step));
      const minY=Math.max(0,Math.floor((c.y-box.y)/step)),maxY=Math.min(rows-1,Math.ceil((c.y+box.y)/step));
      for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++)blocked[y*cols+x]=1;
    }
    blocked[start]=0;blocked[goal]=0;

    const prev=new Int32Array(total);prev.fill(-1);
    const cost=new Float64Array(total);cost.fill(Infinity);cost[start]=0;
    const heap=[];
    const push=item=>{
      let i=heap.length;heap.push(item);
      while(i>0){const parent=(i-1)>>1;if(heap[parent].f<=item.f)break;heap[i]=heap[parent];i=parent;}
      heap[i]=item;
    };
    const pop=()=>{
      const root=heap[0],last=heap.pop();
      if(heap.length){let i=0;while(true){let child=i*2+1;if(child>=heap.length)break;if(child+1<heap.length&&heap[child+1].f<heap[child].f)child++;if(heap[child].f>=last.f)break;heap[i]=heap[child];i=child;}heap[i]=last;}
      return root;
    };
    const heuristic=n=>{const p=pointFor(n),q=pointFor(goal);return (Math.abs(p.x-q.x)+Math.abs(p.y-q.y))/step;};
    push({n:start,f:heuristic(start)});
    const directions=[[1,0],[0,1],[-1,0],[0,-1]];
    const turn=wireIndex%4;
    while(heap.length){
      const current=pop(),n=current.n;
      if(closed[n])continue;
      if(n===goal)break;
      closed[n]=1;
      const x=n%cols,y=Math.floor(n/cols);
      for(let k=0;k<4;k++){
        const [dx,dy]=directions[(k+turn)%4],nx=x+dx,ny=y+dy;
        if(nx<0||nx>=cols||ny<0||ny>=rows)continue;
        const next=ny*cols+nx;
        if(blocked[next]||closed[next])continue;
        const nextCost=cost[n]+1+(routeUse.get(next)?18:0);
        if(nextCost>=cost[next])continue;
        cost[next]=nextCost;prev[next]=n;push({n:next,f:nextCost+heuristic(next)});
      }
    }
    const grid=[];
    if(start===goal)grid.push(pointFor(start));
    else if(prev[goal]!==-1){
      let n=goal;while(n!==-1){grid.push(pointFor(n));if(n===start)break;n=prev[n];}
      grid.reverse();
    } else {
      const corridorY=24+(wireIndex%6)*18;
      return [a,portA,{x:portA.x,y:corridorY},{x:portB.x,y:corridorY},portB,b];
    }
    for(const n of grid.map(p=>nodeFor(p)))routeUse.set(n,(routeUse.get(n)||0)+1);
    const points=[a,portA,...grid,portB,b],out=[];
    for(const p of points)if(!out.length||Math.hypot(p.x-out[out.length-1].x,p.y-out[out.length-1].y)>1)out.push(p);
    return out;
  }

  function wirePath(points) {
    if(!points.length)return "";
    return "M"+points.map((p,i)=>(i?"L":"")+p.x+" "+p.y).join(" ");
  }

  function render() {
    const svg=$("dcSvg");
    const scene=$("dcScene");
    scene.replaceChildren();
    const defs=svg.querySelector("defs");
    defs.innerHTML=`
      <linearGradient id="dcDesk" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#34261d"/><stop offset=".48" stop-color="#211a15"/><stop offset="1" stop-color="#120f0d"/>
      </linearGradient>
      <linearGradient id="dcPsuBody" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#e0e3e5"/><stop offset="1" stop-color="#aeb6bc"/>
      </linearGradient>
      <filter id="dcShadow" x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="8"/>
      </filter>`;
    const world=svgEl("g",{transform:`translate(${state.panX} ${state.panY}) scale(${state.zoom})`},scene);
    renderDesk(world);
    const wireLayer=svgEl("g",{},world);
    const routeUse=new Map();
    state.wires.forEach((wire,wireIndex)=>{
      const points=wireRoutePoints(wire,wireIndex,routeUse);
      if(!points.length) return;
      const d=wirePath(points);
      svgEl("path",{class:"dc-wire",d,stroke:COLORS[wire.color]||COLORS.red,"stroke-linejoin":"round","data-wire":wire.id},wireLayer);
      svgEl("path",{class:"dc-wire-highlight",d,stroke:"#ffffff","stroke-opacity":".3","stroke-linejoin":"round"},wireLayer);
    });
    if (wireStart) {
      const a=terminalWorld(wireStart);
      if (a) {
        const b=screenToWorldFromPoint(pointerWorld);
        const dx=b.x-a.x, bend=Math.max(35,Math.abs(dx)*.4);
        svgEl("path",{class:"dc-wire",d:`M${a.x} ${a.y} C${a.x+bend} ${a.y-30}, ${b.x-bend} ${b.y+30}, ${b.x} ${b.y}`,stroke:COLORS[state.wireColor],"stroke-dasharray":"8 5","pointer-events":"none"},wireLayer);
      }
    }
    const compLayer=svgEl("g",{},world);
    state.components.forEach(c=>{
      if(c.type==="resistor")renderResistor(c,compLayer);
      else if(c.type==="psu")renderPsu(c,compLayer);
      else renderMeter(c,compLayer);
    });
    const plugLayer=svgEl("g",{"pointer-events":"none"},world);
    state.wires.forEach(wire=>{
      [wire.from,wire.to].forEach(id=>{
        const p=terminalWorld(id); if(!p)return;
        svgEl("circle",{cx:p.x,cy:p.y,r:6.5,fill:COLORS[wire.color]||COLORS.red,stroke:"#dce4e8","stroke-width":1.5},plugLayer);
        svgEl("circle",{cx:p.x,cy:p.y,r:2.2,fill:"#30383e",stroke:"#f0f3f4","stroke-width":.7},plugLayer);
      });
    });
    const selected=componentById(state.selectedId);
    if (selected) {
      const g=svgEl("g",{},world);
      const labelOffset=selected.type==="psu"?-122:selected.type.startsWith("meter")?-143:-62;
      const p={x:selected.x,y:selected.y+labelOffset};
      textEl(g,p.x,p.y,selected.id,{class:"dc-label",fill:"#fff","font-size":13,"text-anchor":"middle",stroke:"#201710","stroke-width":3,"paint-order":"stroke"});
    }
    const zoomLabel=$("dcZoomLabel");if(zoomLabel)zoomLabel.textContent=Math.round(state.zoom*100)+"%";
    $("dcComponentCount").textContent=String(state.components.length);
    $("dcWireCount").textContent=String(state.wires.length);
    renderMeterStatus();
    if (dcView) dcView.render(state);
  }

  function terminalWorld(id) {
    for (const c of state.components) {
      const key=Object.keys(c.terminals).find(k=>c.terminals[k]===id);
      if (key) return terminalPosition(c,key);
    }
    return null;
  }
  function screenToWorldFromPoint(p) {
    return {x:(p.x-state.panX)/state.zoom,y:(p.y-state.panY)/state.zoom};
  }
  function svgPoint(event) {
    const svg=$("dcSvg"), point=svg.createSVGPoint();
    point.x=event.clientX; point.y=event.clientY;
    const matrix=svg.getScreenCTM();
    if (!matrix) return {x:600,y:380};
    const local=point.matrixTransform(matrix.inverse());
    return {x:local.x,y:local.y};
  }
  function worldPoint(event) {
    const p=svgPoint(event);
    return {x:(p.x-state.panX)/state.zoom,y:(p.y-state.panY)/state.zoom};
  }

  function renderMeterStatus() {
    const panel=$("dcMeterStatus");
    if(!panel)return;
    const meters=state.components.filter(c=>c.type.startsWith("meter"));
    if(!meters.length){
      panel.textContent="مولتی‌متر را اضافه کنید، حالت اندازه‌گیری و رنج را انتخاب کنید و سیم‌ها را به ورودی‌های درست وصل کنید.";
      return;
    }
    const warnings=meters.filter(m=>m.status&&m.status!=="آماده اندازه‌گیری"&&m.status!=="اندازه‌گیری انجام شد."&&m.status!=="خاموش").map(m=>m.model+": "+m.status);
    panel.textContent=warnings.length?warnings.join(" | "):"مولتی‌مترها آماده‌اند. برای ولتاژ از COM و VΩ، و برای جریان از COM و ورودی متناسب با رنج استفاده کنید.";
    panel.classList.toggle("dc-warning",warnings.length>0);
  }

  function renderMeterInspector(meter,box) {
    const modeOptions=DC_METER_MODE_OPTIONS.map(item=>`<option value="${item.value}" ${meter.mode===item.value?"selected":""}>${item.label}</option>`).join("");
    const rangeOptions=(DC_METER_RANGES[meter.mode]||[]).map(item=>`<option value="${item.value}" ${meter.range===item.value?"selected":""}>${item.value}</option>`).join("");
    const reading=state.meterReadings[meter.id];
    box.innerHTML=`<h2>مولتی‌متر ${meter.model}</h2>
      <div class="dc-field"><label for="dcMeterMode">حالت اندازه‌گیری</label><select id="dcMeterMode">${modeOptions}</select></div>
      <div class="dc-field"><label for="dcMeterRange">رنج دستی</label><select id="dcMeterRange">${rangeOptions||'<option value="">بدون رنج</option>'}</select></div>
      <div class="dc-field"><label for="dcMeterLay">چیدمان مولتی‌متر</label><select id="dcMeterLay"><option value="upright" ${meter.lay!=="flat"?"selected":""}>عمودی (ایستاده)</option><option value="flat" ${meter.lay==="flat"?"selected":""}>افقی (خوابیده)</option></select></div>
      <div class="dc-spec-grid">
        <div class="dc-spec"><small>وضعیت نمایشگر</small><strong>${meter.powered?"روشن":"خاموش"}</strong></div>
        <div class="dc-spec"><small>وضعیت Hold</small><strong>${meter.hold?"فعال":"غیرفعال"}</strong></div>
      </div>
      <div class="dc-status ${reading?.error?"dc-warning":""}">${meter.status||"آماده اندازه‌گیری"}</div>
      <h3>کنترل‌ها</h3>
      <button class="dc-btn" data-meter-action="power">${meter.powered?"خاموش کردن":"روشن کردن"} Power</button>
      <button class="dc-btn" data-meter-action="hold">${meter.hold?"آزاد کردن":"نگه‌داشتن"} Hold</button>
      <h3>فیوزها</h3>
      <div class="dc-spec-grid">
        <div class="dc-spec"><small>فیوز mA</small><strong>${meter.fuseMA?"سالم":"سوخته"}</strong><button class="dc-btn" data-meter-action="fuseMA" ${meter.fuseMA?"disabled":""}>تعویض فیوز mA</button></div>
        <div class="dc-spec"><small>فیوز 10A</small><strong>${meter.fuse10A?"سالم":"سوخته"}</strong><button class="dc-btn" data-meter-action="fuse10A" ${meter.fuse10A?"disabled":""}>تعویض فیوز 10A</button></div>
      </div>
      <div class="dc-status">ورودی‌ها: COM، VΩ، mA و 10A. ورودی انتخابی باید با حالت و رنج سلکتور تطابق داشته باشد. ولت‌متر 10MΩ و آمپرمتر به‌ترتیب 1Ω یا 0.01Ω مقاومت داخلی دارد.</div>
      <button class="dc-btn" data-inspector-action="rotate">چرخش ۹۰°</button>
      <button class="dc-btn dc-danger" data-inspector-action="delete">حذف مولتی‌متر</button>`;
    $("dcMeterMode").addEventListener("change",event=>{
      pushHistory();meter.mode=event.target.value;
      const defaults={DCV:"20V",ACV:"200V",DCA:"20mA",OHM:"2kΩ",OFF:meter.range};
      meter.range=defaults[meter.mode]||meter.range;
      meter.hold=false;meter.holdSnapshot=null;
      solveAndRender();
    });
    $("dcMeterLay").addEventListener("change",event=>{pushHistory();meter.lay=event.target.value;solveAndRender();});
    $("dcMeterRange").addEventListener("change",event=>{
      if(!event.target.value)return;
      pushHistory();meter.range=event.target.value;solveAndRender();
    });
    box.querySelectorAll("[data-meter-action]").forEach(button=>button.addEventListener("click",()=>{
      const action=button.dataset.meterAction;
      pushHistory();
      if(action==="power"){meter.powered=!meter.powered;meter.hold=false;meter.holdSnapshot=null;}
      if(action==="hold"){
        if(!meter.hold){meter.holdSnapshot=clone(meterDisplayData(meter));meter.hold=true;}
        else{meter.hold=false;meter.holdSnapshot=null;}
      }
      if(action==="fuseMA")meter.fuseMA=true;
      if(action==="fuse10A")meter.fuse10A=true;
      solveAndRender();
    }));
    box.querySelectorAll("[data-inspector-action]").forEach(button=>button.addEventListener("click",()=>{
      if(button.dataset.inspectorAction==="delete")deleteComponent(meter.id);
      if(button.dataset.inspectorAction==="rotate"){pushHistory();meter.rotation=(meter.rotation+90)%360;solveAndRender();}
    }));
  }

  function renderInspector() {
    const box=$("dcInspector");
    const c=componentById(state.selectedId);
    if (!c) {
      box.innerHTML=`<h2>مشخصات و کنترل‌ها</h2>
        <p class="dc-inspector-empty">یک قطعه را انتخاب کنید تا مشخصات و کنترل‌های آن نمایش داده شود. برای اتصال، ابتدا رنگ سیم را انتخاب و سپس دو ترمینال را کلیک کنید.</p>
        <div class="dc-status">مؤلفه‌های مدار: ${state.solverResult?.components?.length??0}<br>مؤلفه‌های شناور: ${state.solverResult?.diagnostics?.floatingComponentCount??0}</div>`;
      return;
    }
    if (c.type==="resistor") {
      box.innerHTML=`<h2>ماژول مقاومت</h2>
        <div class="dc-field"><label for="dcResValue">مقدار اسمی</label><select id="dcResValue">${RESISTOR_VALUES.map(v=>`<option value="${v}" ${v===c.nominal?"selected":""}>${v>=1000?v/1000+" kΩ":v+" Ω"}</option>`).join("")}</select></div>
        <div class="dc-status">تلورانس زمان قرارگیری: ${c.toleranceEnabled?"±۵٪ فعال":"غیرفعال"}</div>
        <div class="dc-spec-grid"><div class="dc-spec"><small>مقدار واقعی</small><strong>${c.actual>=1000?fmt(c.actual/1000,3)+" kΩ":fmt(c.actual,2)+" Ω"}</strong></div><div class="dc-spec"><small>مقدار اسمی</small><strong>${c.nominal} Ω</strong></div></div>
        <div class="dc-status">مقدار واقعی فقط هنگام قرارگیری قطعه تعیین می‌شود و با تغییر تنظیمات بعدی ثابت می‌ماند. برای تعیین نمونه جدید، قطعه را حذف و دوباره اضافه کنید.</div>
        <h3>مدیریت قطعه</h3><button class="dc-btn" data-inspector-action="rotate">چرخش ۹۰°</button> <button class="dc-btn dc-danger" data-inspector-action="delete">حذف قطعه</button>`;
      $("dcResValue").addEventListener("change",e=>{
        pushHistory(); c.nominal=Number(e.target.value);
        // New nominal selection represents replacing the resistor element.
        c.actual=c.nominal*(c.toleranceEnabled?(1+(Math.random()*0.1-0.05)):1);
        solveAndRender();
      });
    } else if (c.type==="psu") {
      const s1=sourceState("ch1"),s2=sourceState("ch2");
      box.innerHTML=`<h2>منبع تغذیه GW INSTEK GPS-2303</h2>
        <div class="dc-field"><div class="dc-field-row"><label>حالت Tracking</label><strong>${state.tracking.toUpperCase()}</strong></div><select id="dcTracking"><option value="independent">Independent</option><option value="series">Series</option><option value="parallel">Parallel</option></select></div>
        <label class="dc-field"><span><input id="dcPower" type="checkbox" ${state.power?"checked":""}> Power</span></label>
        <label class="dc-field"><span><input id="dcOutput" type="checkbox" ${state.output?"checked":""}> Output On/Off</span></label>
        <h3>CH1 · MASTER</h3>
        <div class="dc-field"><div class="dc-field-row"><label>Voltage</label><strong>${fmt(state.ch1.voltage,1)} V</strong></div><input id="dcCh1V" type="range" min="0" max="30" step=".1" value="${state.ch1.voltage}"></div>
        <div class="dc-field"><div class="dc-field-row"><label>Current limit</label><strong>${fmt(state.ch1.currentLimit,2)} A</strong></div><input id="dcCh1I" type="range" min=".01" max="3" step=".01" value="${state.ch1.currentLimit}"></div>
        <h3>CH2 · SLAVE</h3>
        <div class="dc-field"><div class="dc-field-row"><label>Voltage</label><strong>${fmt(state.ch2.voltage,1)} V</strong></div><input id="dcCh2V" type="range" min="0" max="30" step=".1" value="${state.ch2.voltage}" ${state.tracking==="parallel"?"disabled":""}></div>
        <div class="dc-field"><div class="dc-field-row"><label>Current limit</label><strong>${fmt(state.ch2.currentLimit,2)} A</strong></div><input id="dcCh2I" type="range" min=".01" max="3" step=".01" value="${state.ch2.currentLimit}" ${state.tracking==="parallel"?"disabled":""}></div>
        <div class="dc-spec-grid">
          <div class="dc-spec"><small>CH1 · نمایش</small><strong>${fmt(s1.voltage)}V / ${fmt(s1.current)}A</strong><small>${s1.cc?"CC":"CV"}</small></div>
          <div class="dc-spec"><small>CH2 · نمایش</small><strong>${fmt(s2.voltage)}V / ${fmt(s2.current)}A</strong><small>${s2.cc?"CC":"CV"}</small></div>
        </div>
        <div class="dc-status">CH1 و CH2 در حالت مستقل شناورند. ترمینال GND سبز مستقل است و به‌صورت پیش‌فرض به هیچ نقطه‌ای متصل نیست. در Series، CH2+ به CH1− متصل می‌شود. در Parallel خروجی‌ها مشترک‌اند.</div>
        <h3>مدیریت قطعه</h3><button class="dc-btn" data-inspector-action="rotate">چرخش ۹۰°</button> <button class="dc-btn dc-danger" data-inspector-action="delete">حذف منبع</button>`;
      $("dcTracking").value=state.tracking;
      $("dcTracking").addEventListener("change",e=>{
        pushHistory(); state.tracking=e.target.value;
        if (state.tracking==="parallel") {
          state.ch2.voltage=state.ch1.voltage;
        }
        solveAndRender();
      });
      $("dcPower").addEventListener("change",e=>{pushHistory();state.power=e.target.checked;solveAndRender();});
      $("dcOutput").addEventListener("change",e=>{pushHistory();state.output=e.target.checked;solveAndRender();});
      [["dcCh1V","ch1","voltage"],["dcCh1I","ch1","currentLimit"],["dcCh2V","ch2","voltage"],["dcCh2I","ch2","currentLimit"]].forEach(([id,ch,key])=>{
        $(id).addEventListener("pointerdown",()=>pushHistory());
        $(id).addEventListener("input",e=>{
          state[ch][key]=Number(e.target.value);
          if (state.tracking==="parallel") {
            state.ch2.voltage=state.ch1.voltage;
            state.ch2.currentLimit=state.ch1.currentLimit;
          }
          buildAndSolve(); render(); renderInspectorLiveLabels();
        });
        $(id).addEventListener("change",()=>solveAndRender());
      });
    } else {
      renderMeterInspector(c,box);
      return;
    }
    box.querySelectorAll("[data-inspector-action]").forEach(button=>button.addEventListener("click",()=>{
      if (button.dataset.inspectorAction==="delete") deleteComponent(c.id);
      if (button.dataset.inspectorAction==="rotate") {pushHistory();c.rotation=((Number(c.rotation)||0)+90)%360;solveAndRender();}
    }));
    window.dispatchEvent(new Event("dc:state-change"));
  }
  function renderInspectorLiveLabels() {
    const rows=[...$("dcInspector").querySelectorAll(".dc-field")].filter(row=>row.querySelector('input[type="range"]'));
    const values=[state.ch1.voltage,state.ch1.currentLimit,state.ch2.voltage,state.ch2.currentLimit];
    rows.forEach((row,i)=>{
      const label=row.querySelector(".dc-field-row strong");
      if(label&&values[i]!==undefined)label.textContent=fmt(values[i],i%2?2:1)+(i%2?" A":" V");
    });
  }

  function selectTerminal(id) {
    if (!wireStart) {
      wireStart=id;
      setToast("ترمینال اول انتخاب شد؛ ترمینال مقصد را انتخاب کنید.");
      render();
      return;
    }
    if (wireStart===id) {
      wireStart=null; render(); setToast("انتخاب سیم لغو شد."); return;
    }
    addWire(wireStart,id);
  }

  function handleSvgClick(event) {
    const meterControl=event.target.closest("[data-meter-control]");
    if(meterControl){
      const group=meterControl.closest("[data-component]");
      const meter=group?componentById(group.dataset.component):null;
      if(meter&&meter.type.startsWith("meter")){
        const action=meterControl.dataset.meterControl;
        pushHistory();
        if(action==="power"){meter.powered=!meter.powered;meter.hold=false;meter.holdSnapshot=null;}
        if(action==="hold"){
          if(!meter.hold){meter.holdSnapshot=clone(meterDisplayData(meter));meter.hold=true;}
          else{meter.hold=false;meter.holdSnapshot=null;}
        }
        if(action==="mode"){
          const modes=["DCV","ACV","DCA","OHM","OFF"];
          meter.mode=modes[(modes.indexOf(meter.mode)+1)%modes.length];
          meter.range=({DCV:"20V",ACV:"200V",DCA:"20mA",OHM:"2kΩ",OFF:meter.range})[meter.mode];
          meter.hold=false;meter.holdSnapshot=null;
        }
        if(action==="range"){
          const ranges=DC_METER_RANGES[meter.mode]||[];
          if(ranges.length){const index=ranges.findIndex(r=>r.value===meter.range);meter.range=ranges[(index+1)%ranges.length].value;}
        }
        solveAndRender();return;
      }
    }
    const control=event.target.closest("[data-control]");
    if (control) {
      const name=control.dataset.control;
      if (name==="output") {pushHistory();state.output=!state.output;solveAndRender();return;}
      if (name==="power") {pushHistory();state.power=!state.power;solveAndRender();return;}
      if (name==="tracking") {
        pushHistory();
        state.tracking=state.tracking==="independent"?"series":state.tracking==="series"?"parallel":"independent";
        if(state.tracking==="parallel"){state.ch2.voltage=state.ch1.voltage;state.ch2.currentLimit=state.ch1.currentLimit;}
        solveAndRender(); return;
      }
      const [channel,kind]=name.split("-");
      pushHistory();
      const step=kind==="voltage"?.5:.05;
      state[channel][kind]=Math.max(0,Math.min(kind==="voltage"?30:3,state[channel][kind]+step));
      if(state.tracking==="parallel"){state.ch2.voltage=state.ch1.voltage;state.ch2.currentLimit=state.ch1.currentLimit;}
      solveAndRender();return;
    }
    const terminal=event.target.closest("[data-terminal]");
    if (terminal) {
      const id=terminal.dataset.terminal;
      const owner=componentById(terminal.dataset.owner);
      const label=owner.type==="resistor"?owner.id+" / "+terminal.dataset.key:owner.id+" / "+terminal.dataset.key.toUpperCase();
      selectTerminal(id);
      return;
    }
    const wire=event.target.closest("[data-wire]");
    if (wire) {
      state.selectedId=null;
      renderInspector();
      return;
    }
    const comp=event.target.closest("[data-component]");
    if (comp) {
      state.selectedId=comp.dataset.component;
      render();renderInspector();
      return;
    }
    if (event.target.dataset.dcBg==="1" || event.target.closest("[data-dc-bg]")) {
      state.selectedId=null;renderInspector();render();
    }
  }

  const svg=$("dcSvg");
  svg.addEventListener("click",handleSvgClick);
  svg.addEventListener("contextmenu",event=>{
    const wire=event.target.closest("[data-wire]");
    if (wire) {event.preventDefault();deleteWire(wire.dataset.wire);}
  });
  svg.addEventListener("pointermove",event=>{
    if(pointers.has(event.pointerId))pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    const p=svgPoint(event);
    pointerWorld=p;
    if (wireStart) render();
    if (activeDrag?.kind==="component") {
      const c=componentById(activeDrag.id);
      if(c){
        const moved=Math.hypot(event.clientX-activeDrag.startClientX,event.clientY-activeDrag.startClientY)>3;
        if(moved&&!activeDrag.historyPushed){pushHistory();activeDrag.historyPushed=true;}
        if(activeDrag.historyPushed){c.x=activeDrag.startX+(p.x-activeDrag.pointerX)/state.zoom;c.y=activeDrag.startY+(p.y-activeDrag.pointerY)/state.zoom;render();}
      }
    } else if (activeDrag?.kind==="pan") {
      state.panX=activeDrag.panX+(p.x-activeDrag.pointerX);
      state.panY=activeDrag.panY+(p.y-activeDrag.pointerY);
      render();
    }
  });
  svg.addEventListener("pointerdown",event=>{
    if(event.button===2){
      const wire=event.target.closest("[data-wire]");
      if(wire){event.preventDefault();event.stopPropagation();deleteWire(wire.dataset.wire);return;}
    }
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(pointers.size===2){
      const pts=[...pointers.values()];
      pinchStart={distance:Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y),zoom:state.zoom};
      activeDrag=null; return;
    }
    if(event.target.closest("[data-terminal]")||event.target.closest("[data-control]")||event.target.closest("[data-meter-control]"))return;
    if(event.target.closest("[data-wire]"))return;
    const component=event.target.closest("[data-component]");
    const p=svgPoint(event);
    if(component){
      const c=componentById(component.dataset.component);
      state.selectedId=c.id;
      renderInspector();
      activeDrag={kind:"component",id:c.id,pointerX:p.x,pointerY:p.y,startX:c.x,startY:c.y,
        startClientX:event.clientX,startClientY:event.clientY,historyPushed:false};
    } else if(event.target.dataset.dcBg==="1"||event.target.closest("[data-dc-bg]")||event.target===svg){
      state.selectedId=null;
      renderInspector();
      activeDrag={kind:"pan",pointerX:p.x,pointerY:p.y,panX:state.panX,panY:state.panY};
    }
    svg.setPointerCapture(event.pointerId);
  });
  svg.addEventListener("pointerup",event=>{
    if(activeDrag?.kind==="palette")return;
    pointers.delete(event.pointerId);
    if(pinchStart && pointers.size<2)pinchStart=null;
    if(activeDrag?.kind==="component"&&Math.hypot(event.clientX-activeDrag.startClientX,event.clientY-activeDrag.startClientY)<4)window.dispatchEvent(new CustomEvent("dc:component-clicked",{detail:{id:activeDrag.id}}));
    if(activeDrag?.kind==="component"&&activeDrag.historyPushed){solveAndRender();}
    activeDrag=null;
  });
  svg.addEventListener("pointercancel",event=>{pointers.delete(event.pointerId);activeDrag=null;pinchStart=null;});
  svg.addEventListener("pointermove",event=>{
    if(pointers.size===2&&pinchStart){
      const pts=[...pointers.values()];
      const distance=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);
      state.zoom=Math.max(.45,Math.min(2.2,pinchStart.zoom*distance/pinchStart.distance));
      render();
    }
  });
  svg.addEventListener("wheel",event=>{
    event.preventDefault();
    const old=state.zoom, factor=event.deltaY<0?1.1:.9;
    const p=svgPoint(event);
    const wx=(p.x-state.panX)/old, wy=(p.y-state.panY)/old;
    state.zoom=Math.max(.45,Math.min(2.2,old*factor));
    state.panX=p.x-wx*state.zoom;state.panY=p.y-wy*state.zoom;
    render();
  },{passive:false});

  // Palette supports pointer drag/drop and tap/click placement.
  root.querySelectorAll("[data-add-component]").forEach(card=>{
    card.addEventListener("pointerdown",event=>{
      event.preventDefault();
      activeDrag={kind:"palette",type:card.dataset.addComponent,startX:event.clientX,startY:event.clientY,moved:false};
      const move=e=>{
        if(!activeDrag||activeDrag.kind!=="palette")return;
        if(Math.hypot(e.clientX-activeDrag.startX,e.clientY-activeDrag.startY)>8)activeDrag.moved=true;
      };
      const up=e=>{
        window.removeEventListener("pointermove",move);
        window.removeEventListener("pointerup",up);
        if(!activeDrag||activeDrag.kind!=="palette")return;
        const drag=activeDrag;activeDrag=null;
        const rect=$("dcStageWrap").getBoundingClientRect();
        if(e.clientX>=rect.left&&e.clientX<=rect.right&&e.clientY>=rect.top&&e.clientY<=rect.bottom){
          const p=dcView?dcView.dropPoint(e.clientX,e.clientY):worldPoint(e);addComponent(drag.type,p.x,p.y);
        } else if(!drag.moved){addComponent(drag.type);}
      };
      window.addEventListener("pointermove",move);
      window.addEventListener("pointerup",up);
    });
  });

  root.querySelectorAll("[data-wire-color]").forEach(button=>{
    button.addEventListener("click",()=>{
      state.wireColor=button.dataset.wireColor;
      root.querySelectorAll("[data-wire-color]").forEach(b=>b.setAttribute("aria-pressed",String(b===button)));
    });
  });
  $("dcUndo").addEventListener("click",undo);
  $("dcRedo").addEventListener("click",redo);
  $("dcClear").addEventListener("click",()=>{
    if(!state.components.length&&!state.wires.length)return;
    pushHistory();state.components=[];state.wires=[];state.selectedId=null;wireStart=null;solveAndRender();dcView?.perspective();
  });
  $("dcRotate").addEventListener("click",()=>{
    const c=componentById(state.selectedId);if(!c)return;
    pushHistory();c.rotation=((Number(c.rotation)||0)+90)%360;solveAndRender();
  });
  $("dcDelete").addEventListener("click",()=>{if(state.selectedId)deleteComponent(state.selectedId);});
  $("dcZoomIn").addEventListener("click",()=>dcView?.zoomBy(1.15));
  $("dcZoomOut").addEventListener("click",()=>dcView?.zoomBy(.87));
  $("dcZoomReset").addEventListener("click",()=>dcView?.perspective());

  $("dcSave").addEventListener("click",()=>{
    localStorage.setItem("logic-lab-dc-v1",JSON.stringify(snapshot()));
    setToast("وضعیت میز در همین مرورگر ذخیره شد.");
  });
  $("dcLoad").addEventListener("click",()=>{
    const raw=localStorage.getItem("logic-lab-dc-v1");
    if(!raw){setToast("ذخیره‌ای پیدا نشد.");return;}
    try{pushHistory();restore(JSON.parse(raw));setToast("وضعیت ذخیره‌شده بارگذاری شد.");}
    catch(e){setToast("فایل ذخیره‌شده معتبر نیست.");}
  });
  $("dcExport").addEventListener("click",()=>{
    const payload={format:"logic-lab-dc",version:1,state:snapshot()};
    const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});
    const url=URL.createObjectURL(blob),a=document.createElement("a");
    a.href=url;a.download="logic-lab-dc-circuit.json";a.click();URL.revokeObjectURL(url);
  });
  $("dcImportButton").addEventListener("click",()=>$("dcImportFile").click());
  $("dcImportFile").addEventListener("change",async event=>{
    const file=event.target.files?.[0];if(!file)return;
    try{
      const payload=JSON.parse(await file.text()),data=payload.state||payload;
      if(!Array.isArray(data.components)||!Array.isArray(data.wires))throw new Error("Invalid format");
      pushHistory();restore(data);setToast("JSON با موفقیت بارگذاری شد.");
    }catch(e){setToast("JSON نامعتبر یا ناسازگار است.");}
    event.target.value="";
  });
  $("dcPlacementResistance").addEventListener("change",()=>{setToast("مقدار برای ماژول مقاومت بعدی انتخاب شد.");});
  $("dcTolerancePlacement").addEventListener("change",event=>{state.toleranceOnPlacement=event.target.checked;setToast("تلورانس برای مقاومت‌های بعدی "+(state.toleranceOnPlacement?"فعال شد.":"غیرفعال شد."));});
  // Experiment menu is handled by dc-education.js
  root.addEventListener("keydown",event=>{
    if(event.key==="Delete"&&!["INPUT","SELECT","TEXTAREA"].includes(document.activeElement.tagName)){if(selectedWireId){deleteWire(selectedWireId);selectedWireId=null;}else if(state.selectedId)deleteComponent(state.selectedId);}
    if(event.key.toLowerCase()==="r"&&state.selectedId){const c=componentById(state.selectedId);if(c){pushHistory();c.rotation=((Number(c.rotation)||0)+90)%360;solveAndRender();}}
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="z"){event.preventDefault();event.shiftKey?redo():undo();}
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="y"){event.preventDefault();redo();}
    if(event.key==="Escape"){wireStart=null;selectedWireId=null;render();}
  });

  function getLiveGuide(){
    const parts=state.components,psu=parts.find(c=>c.type==="psu"),resistor=parts.find(c=>c.type==="resistor"),meters=parts.filter(c=>c.type.startsWith("meter")),selected=componentById(state.selectedId),diagnostics=state.solverResult?.diagnostics;
    if(wireStart)return {title:"انتخاب ترمینال مقصد",message:"ترمینال شروع انتخاب شده است. برای تکمیل اتصال، ترمینال مقصد را روی قطعهٔ دیگر انتخاب کنید.",steps:["قطبیت و نوع ترمینال را بررسی کنید.","از اتصال کوتاه خروجی منبع جلوگیری کنید.","برای لغو اتصال، کلید Escape را بزنید."]};
    if(selectedWireId)return {title:"سیم انتخاب شده",message:"سیم انتخاب شده است؛ می‌توانید رنگ یا مسیر را بررسی کنید یا آن را حذف کنید.",steps:["برای حذف سیم، Delete را بزنید.","برای ساخت اتصال جدید، یک ترمینال را انتخاب کنید."]};
    if(!parts.length)return {title:"شروع آزمایش",message:"میز هنوز خالی است. ابتدا منبع تغذیه و قطعهٔ مورد آزمایش را اضافه کنید.",steps:["تب درج را باز کنید.","منبع تغذیه را اضافه کنید.","مقاومت یا قطعهٔ موردنیاز آزمایش را اضافه کنید."]};
    if(!psu)return {title:"افزودن منبع تغذیه",message:"در مدار منبع تغذیه‌ای وجود ندارد؛ برای راه‌اندازی مدار ابتدا یک منبع اضافه کنید.",steps:["تب درج را باز کنید.","GPS-2303 را روی میز قرار دهید.","ولتاژ و محدودکنندهٔ جریان را پیش از روشن‌کردن بررسی کنید."]};
    if(!resistor)return {title:"افزودن بار مدار",message:"منبع تغذیه اضافه شده، اما هنوز مقاومت یا بار آزمایش وجود ندارد.",steps:["یک مقاومت از تب درج اضافه کنید.","مقدار مقاومت را پیش از درج انتخاب کنید.","دو ترمینال مقاومت را به مدار وصل کنید."]};
    if(!state.wires.length)return {title:"تکمیل سیم‌کشی",message:"قطعات روی میز هستند اما هنوز اتصالی ثبت نشده است.",steps:["ترمینال اول را انتخاب کنید.","ترمینال مقصد را انتخاب کنید.","برای اندازه‌گیری جریان، مولتی‌متر را در مسیر سری قرار دهید."]};
    if(selected?.type==="psu")return {title:"تنظیم منبع تغذیه",message:"منبع تغذیه انتخاب شده است. پیش از فعال‌کردن خروجی، ولتاژ، حالت کانال‌ها و محدودکنندهٔ جریان را بررسی کنید.",steps:["حالت Independent، Series یا Parallel را انتخاب کنید.","ولتاژ و جریان مجاز را تنظیم کنید.","پس از اطمینان از سیم‌کشی، Output را فعال کنید."]};
    if(selected?.type?.startsWith("meter"))return {title:"اندازه‌گیری با مولتی‌متر",message:"مولتی‌متر انتخاب شده است. حالت اندازه‌گیری و سوکت پراب‌ها باید با کمیت موردنظر هماهنگ باشند.",steps:["پراب مشکی را به COM وصل کنید.","برای ولتاژ، پراب قرمز را به VΩ و دستگاه را موازی وصل کنید.","برای جریان، ورودی mA یا 10A را انتخاب و دستگاه را سری قرار دهید.","پس از اندازه‌گیری جریان، پراب قرمز را به VΩ برگردانید."]};
    if(diagnostics?.floatingComponentCount>0)return {title:"بررسی اتصال‌های باز",message:"حل‌کننده هنوز بخشی از مدار را شناور تشخیص می‌دهد. مسیر سیم‌ها و اتصال ترمینال‌ها را بررسی کنید.",steps:["دو سر هر قطعه را بررسی کنید.","اتصال‌های رهاشده یا ترمینال اشتباه را اصلاح کنید.","پس از اصلاح، قرائت مولتی‌متر را دوباره بررسی کنید."]};
    if(!meters.length)return {title:"افزودن ابزار اندازه‌گیری",message:"مدار سیم‌کشی شده است. برای بررسی نتیجه، یک مولتی‌متر اضافه کنید.",steps:["برای ولتاژ، مولتی‌متر را موازی ببندید.","برای جریان، مولتی‌متر را سری قرار دهید.","ورودی و رنج مناسب را انتخاب کنید."]};
    if(!state.power)return {title:"روشن‌کردن منبع تغذیه",message:"مدار و ابزار اندازه‌گیری آماده‌اند، اما دستگاه منبع تغذیه هنوز روشن نشده است.",steps:["کلید Power منبع تغذیه را فعال کنید.","مقدار ولتاژ و محدودکنندهٔ جریان را بررسی کنید.","سپس خروجی Output را فعال کنید."]};
    if(!state.output)return {title:"فعال‌کردن خروجی منبع",message:"مدار و ابزار اندازه‌گیری آماده‌اند، اما خروجی منبع تغذیه خاموش است.",steps:["اتصال‌ها و قطبیت را یک بار بررسی کنید.","دکمه Output منبع تغذیه را فعال کنید.","قرائت مولتی‌متر را با مقدار تئوری مقایسه کنید."]};
    if(state.experiment)return {title:"ادامهٔ آزمایش",message:"آزمایش آماده بارگذاری شده است. مراحل و هدف آزمایش را در پنل تحلیل مرور کنید.",steps:["مراحل آزمایش را از پنل تحلیل دنبال کنید.","قرائت‌ها را در جدول ثبت داده ذخیره کنید.","در صورت نیاز نمودار V-I و محاسبهٔ تئوری را بررسی کنید."]};
    return {title:"مدار آمادهٔ بررسی",message:"اتصال‌ها و ابزار اندازه‌گیری در دسترس‌اند. مقادیر ولتاژ و جریان را با انتظار تئوری مقایسه کنید.",steps:["قرائت مولتی‌مترها را بررسی کنید.","داده‌ها را در جدول ثبت کنید.","برای تحلیل رفتار مقاومت، نمودار V-I را باز کنید."]};
  }
  window.dcLabAPI={
    state,uid,terminalKeys,solveAndRender,pushHistory,setToast,componentById,sourceState,addComponent,getLiveGuide,
    meterDisplay:meterDisplayData,selectTerminal,cancelWire(){wireStart=null;render();},
    selectComponent(id){state.selectedId=id;renderInspector();render();},
    selectWire(id){selectedWireId=id;state.selectedId=null;setToast("سیم انتخاب شد؛ برای حذف Delete را بزنید.");},
    deleteWire,beginDrag(){pushHistory();},finishDrag(){solveAndRender();},
    control(name){
      if(name==="output"){pushHistory();state.output=!state.output;solveAndRender();return;}
      if(name==="power"){pushHistory();state.power=!state.power;solveAndRender();return;}
      if(name==="tracking"){pushHistory();state.tracking=state.tracking==="independent"?"series":state.tracking==="series"?"parallel":"independent";if(state.tracking==="parallel"){state.ch2.voltage=state.ch1.voltage;state.ch2.currentLimit=state.ch1.currentLimit;}solveAndRender();return;}
      const parts=name.split("-"),channel=parts[0],kind=parts[1];pushHistory();const step=kind==="voltage"?.5:.05;state[channel][kind]=Math.max(0,Math.min(kind==="voltage"?30:3,state[channel][kind]+step));if(state.tracking==="parallel"){state.ch2.voltage=state.ch1.voltage;state.ch2.currentLimit=state.ch1.currentLimit;}solveAndRender();
    },
    meterControl(action,id){const meter=componentById(id);if(!meter)return;pushHistory();if(action==="power"){meter.powered=!meter.powered;meter.hold=false;meter.holdSnapshot=null;}if(action==="hold"){if(!meter.hold){meter.holdSnapshot=clone(meterDisplayData(meter));meter.hold=true;}else{meter.hold=false;meter.holdSnapshot=null;}}if(action==="mode"){const modes=["DCV","ACV","DCA","OHM","OFF"];meter.mode=modes[(modes.indexOf(meter.mode)+1)%modes.length];meter.range=({DCV:"20V",ACV:"200V",DCA:"20mA",OHM:"2kΩ",OFF:meter.range})[meter.mode];meter.hold=false;meter.holdSnapshot=null;}if(action==="range"){const ranges=DC_METER_RANGES[meter.mode]||[];if(ranges.length){const index=ranges.findIndex(r=>r.value===meter.range);meter.range=ranges[(index+1)%ranges.length].value;}}solveAndRender();}
    setMeterMode(id,mode){const meter=componentById(id);if(!meter||!["DCV","ACV","OHM","DCA","OFF"].includes(mode)||meter.mode===mode)return;pushHistory();meter.mode=mode;meter.range=({DCV:"20V",ACV:"200V",DCA:"20mA",OHM:"2kΩ",OFF:meter.range})[mode];meter.hold=false;meter.holdSnapshot=null;solveAndRender();}
  };
  try { dcView=createDCView3D($("dcStageWrap"),window.dcLabAPI);$("dcSvg").style.display="none"; }
  catch(error){console.error("DC WebGL unavailable; SVG fallback active.",error);$("dcToast").textContent="WebGL در این مرورگر فعال نیست؛ نمای دوبعدی جایگزین فعال شد.";$("dcToast").classList.add("dc-show");}
  $("dcViewTop").addEventListener("click",()=>dcView?.topView());
  $("dcViewPerspective").addEventListener("click",()=>dcView?.perspective());
  $("dcViewReset").addEventListener("click",()=>dcView?.fitAll());
  $("dcViewFocus").addEventListener("click",()=>dcView?.focus(state.selectedId));
  // A clean initial bench: PSU and resistor are available from the palette, not pre-wired.
  solveAndRender();
})();