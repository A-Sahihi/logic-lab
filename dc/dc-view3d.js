import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

export function createDCView3D(stage, api) {
  const canvas=document.createElement("canvas");
  canvas.id="dcCanvas3d";canvas.className="dc-canvas3d";canvas.tabIndex=0;canvas.setAttribute("aria-label","میز سه‌بعدی آزمایشگاه DC");
  stage.prepend(canvas);
  const scene=new THREE.Scene();scene.background=new THREE.Color("#151a20");
  const camera=new THREE.PerspectiveCamera(50,1,.1,100);camera.position.set(0,12,16);
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:"high-performance"});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  const controls=new OrbitControls(camera,canvas);controls.enableDamping=true;controls.dampingFactor=.09;controls.maxPolarAngle=Math.PI/2-.04;controls.minDistance=5;controls.maxDistance=28;controls.target.set(0,.2,0);controls.screenSpacePanning=true;controls.touches.ONE=THREE.TOUCH.ROTATE;controls.touches.TWO=THREE.TOUCH.DOLLY_PAN;
  scene.add(new THREE.HemisphereLight(0xdbeafe,0x35271d,1.15));
  const key=new THREE.DirectionalLight(0xfff1d6,2.1);key.position.set(5,12,7);key.castShadow=true;key.shadow.mapSize.set(1024,1024);scene.add(key);
  const fill=new THREE.DirectionalLight(0x9dbde0,.65);fill.position.set(-8,6,-5);scene.add(fill);
  const desk=new THREE.Mesh(new THREE.BoxGeometry(20,.5,14),new THREE.MeshStandardMaterial({color:0x211a16,roughness:.42,metalness:.08}));desk.position.y=-.3;desk.receiveShadow=true;scene.add(desk);
  const grid=new THREE.GridHelper(18,36,0x5a4637,0x342a23);grid.position.y=-.04;scene.add(grid);
  const objectGroup=new THREE.Group(),wireGroup=new THREE.Group();scene.add(wireGroup,objectGroup);
  const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2(),plane=new THREE.Plane(new THREE.Vector3(0,1,0),-.03);
  const terminalMap=new Map(),componentMap=new Map(),wireMap=new Map();let currentState=null,selectedWire=null,wireStart=null,drag=null,hovered=null,raf=0,active=false,disposed=false,frameCount=0;
  const mat=(color,roughness=.55,metalness=.08,extra={})=>new THREE.MeshStandardMaterial({color,roughness,metalness,...extra});
  function disposeTree(root){root.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>{if(m.map)m.map.dispose();m.dispose();});}});}
  function clear(group){while(group.children.length){const o=group.children.pop();disposeTree(o);}}
  function draw(){if(!disposed&&active&&renderer&&stage.clientWidth>0){renderer.render(scene,camera);frameCount++;}}
  function animateDamping(){if(raf||!active)return;let n=24;const tick=()=>{if(!active){raf=0;return;}const changed=controls.update();draw();n--;if(changed&&n>0)raf=requestAnimationFrame(tick);else raf=0;};raf=requestAnimationFrame(tick);}
  controls.addEventListener("change",draw);controls.addEventListener("start",animateDamping);
  controls.mouseButtons.RIGHT=-1;controls.mouseButtons.MIDDLE=THREE.MOUSE.PAN;
  let shiftPan=null,wirePreviewStart=null,wirePreview=null;
  const previewMat=new THREE.LineBasicMaterial({color:0xf0c84b,transparent:true,opacity:.9});
  function clearWirePreview(){if(wirePreview){scene.remove(wirePreview);wirePreview.geometry.dispose();wirePreview=null;}wirePreviewStart=null;}
  function updateWirePreview(e){if(!wirePreviewStart)return;const p=ground(e);if(!p)return;if(!wirePreview){wirePreview=new THREE.Line(new THREE.BufferGeometry(),previewMat);scene.add(wirePreview);}wirePreview.geometry.dispose();wirePreview.geometry=new THREE.BufferGeometry().setFromPoints([wirePreviewStart,p]);draw();}
  canvas.addEventListener("pointerdown",e=>{if(e.button===0&&e.shiftKey){e.preventDefault();e.stopImmediatePropagation();shiftPan={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);controls.enabled=false;}},true);
  canvas.addEventListener("pointermove",e=>{if(!shiftPan)return;const dx=e.clientX-shiftPan.x,dy=e.clientY-shiftPan.y;shiftPan={x:e.clientX,y:e.clientY};camera.updateMatrixWorld();const el=camera.matrixWorld.elements,scale=camera.position.distanceTo(controls.target)*.0018;const move=new THREE.Vector3(-el[0]*dx+el[4]*dy,-el[1]*dx+el[5]*dy,-el[2]*dx+el[6]*dy).multiplyScalar(scale);camera.position.add(move);controls.target.add(move);draw();},true);
  canvas.addEventListener("pointerup",()=>{if(shiftPan){shiftPan=null;controls.enabled=true;}},true);
  stage.closest("#dcLab")?.addEventListener("keydown",e=>{if(e.key==="Escape")clearWirePreview();});
  const resize=new ResizeObserver(()=>{if(!stage.clientWidth||!stage.clientHeight)return;camera.aspect=stage.clientWidth/stage.clientHeight;camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));renderer.setSize(stage.clientWidth,stage.clientHeight,false);draw();});
  resize.observe(stage);
  function textTexture(lines,w=512,h=180,bg="#101820",fg="#b8f4cb"){const c=document.createElement("canvas");c.width=w;c.height=h;const x=c.getContext("2d");x.fillStyle=bg;x.fillRect(0,0,w,h);x.fillStyle=fg;x.font="bold 38px monospace";x.textAlign="center";lines.forEach((s,i)=>x.fillText(String(s),w/2,58+i*48));const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;}
  function sevenSegmentTexture(value){const c=document.createElement("canvas");c.width=320;c.height=112;const x=c.getContext("2d");x.fillStyle="#07120d";x.fillRect(0,0,c.width,c.height);const text=String(value);const digits={0:"ab cdef".replace(/ /g,""),1:"bc",2:"abged",3:"abgcd",4:"fgbc",5:"afgcd",6:"afgecd",7:"abc",8:"abcdefg",9:"abfgcd"};let cx=10;for(const ch of text){if(/[0-9]/.test(ch)){const seg=digits[ch],w=25,h=8;const shapes={a:[cx+5,8,18,h],g:[cx+5,48,18,h],d:[cx+5,88,18,h],f:[cx,14,h,31],b:[cx+23,14,h,31],e:[cx,54,h,31],c:[cx+23,54,h,31]};for(const k of seg){const s=shapes[k];x.fillStyle="#b9f4c6";x.fillRect(...s);}cx+=38;}else if(ch==="."){x.fillStyle="#b9f4c6";x.fillRect(cx,90,7,7);cx+=14;}else{x.fillStyle="#b9f4c6";x.font="bold 16px monospace";x.fillText(ch,cx,62);cx+=20;}}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;}
  function box(parent,name,size,pos,material,userData={}){const o=new THREE.Mesh(new THREE.BoxGeometry(...size),material);o.position.set(...pos);o.castShadow=true;o.receiveShadow=true;o.userData={...userData,kind:userData.kind||"component",id:userData.id||parent.userData?.id};parent.add(o);return o;}
  function cyl(parent,r,h,pos,color,userData={},rot=[Math.PI/2,0,0]){const o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,24),mat(color,.3,.72));o.position.set(...pos);o.rotation.set(...rot);o.castShadow=true;o.userData=userData;parent.add(o);return o;}
  function addTerminal(parent,id,owner,key,pos,color){const g=new THREE.Group();g.position.set(...pos);g.userData={kind:"terminal",terminal:id,owner,key};parent.add(g);const stem=new THREE.Mesh(new THREE.CylinderGeometry(.105,.12,.25,20),mat(color,.25,.7));stem.position.y=.12;stem.castShadow=true;g.add(stem);const rim=new THREE.Mesh(new THREE.TorusGeometry(.12,.025,8,20),mat(0xdbe4eb,.2,.8));rim.rotation.x=Math.PI/2;rim.position.y=.23;g.add(rim);const hit=new THREE.Mesh(new THREE.SphereGeometry(.24,12,10),new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));hit.position.y=.15;hit.userData={kind:"terminal",terminal:id,owner,key};g.add(hit);parent.updateWorldMatrix(true,false);const world=new THREE.Vector3(...pos);parent.localToWorld(world);terminalMap.set(id,world.add(new THREE.Vector3(0,.2,0)));return g;}
  function resistorBands(value){const palette=["#171717","#8b4513","#c0392b","#e67e22","#f1c40f","#2e9b57","#3478c8","#8e44ad","#7f8c8d","#f5f5f5"];const d=String(Math.max(1,Math.round(value)));const exp=Math.max(0,Math.min(9,d.length-2));return [palette[Number(d[0])],palette[Number(d[1])],palette[exp],"#d6b65e"];}
  function makeResistor(c){const g=new THREE.Group();g.position.set((c.x-600)/75,0,(c.y-380)/75);g.rotation.y=(c.rotation||0)*Math.PI/180;g.userData={kind:"component",id:c.id};componentMap.set(c.id,g);
    box(g,"case",[3.2,.48,1.25],[0,.48,0],mat(0xb8d7d5,.12,.12,{transparent:true,opacity:.25,depthWrite:false}));
    box(g,"resistor",[1.35,.28,.34],[0,.58,0],mat(0xe1c9a1,.42,.05));
    const bands=resistorBands(c.nominal);
    bands.forEach((col,i)=>box(g,"band",[.07,.29,.36],[-.43+i*.27,.59,0],mat(col,.5)));
    box(g,"leadL",[.62,.07,.07],[-.98,.4,0],mat(0xcbd5e1,.22,.8));box(g,"leadR",[.62,.07,.07],[.98,.4,0],mat(0xcbd5e1,.22,.8));
    addTerminal(g,c.terminals.a,c.id,"a",[-1.95,.2,0],0xdc343c);addTerminal(g,c.terminals.b,c.id,"b",[1.95,.2,0],0x2563eb);
    const label=new THREE.Mesh(new THREE.PlaneGeometry(1.5,.28),new THREE.MeshBasicMaterial({map:textTexture([c.nominal+" Ω"],256,64,"#18212a","#fff0cf"),transparent:true}));label.position.set(0,.75,.64);g.add(label);objectGroup.add(g);return g;}
  function makePSU(c){const g=new THREE.Group();g.position.set((c.x-600)/75,0,(c.y-380)/75);g.rotation.y=(c.rotation||0)*Math.PI/180;g.userData={kind:"component",id:c.id};componentMap.set(c.id,g);
    box(g,"body",[5.4,.9,2.8],[0,.52,0],mat(0x9da7ae,.48,.24));
    const vals=[api.sourceState("ch2").current.toFixed(2)+" A",api.sourceState("ch2").voltage.toFixed(2)+" V",api.sourceState("ch1").current.toFixed(2)+" A",api.sourceState("ch1").voltage.toFixed(2)+" V"];
    vals.forEach((v,i)=>{const x=-1.85+i*1.23;box(g,"display",[.92,.05,.42],[x,1.0,1.46],mat(0x101820,.25));const t=new THREE.Mesh(new THREE.PlaneGeometry(.84,.34),new THREE.MeshBasicMaterial({map:sevenSegmentTexture(v),toneMapped:false}));t.position.set(x,1.04,1.49);g.add(t);});
    [[-1.95,"#69747d","ch2-current"],[-.65,"#69747d","ch2-voltage"],[.65,"#69747d","ch1-current"],[1.95,"#69747d","ch1-voltage"]].forEach(([x,col,control])=>{const k=cyl(g,.34,.2,[x,.88,1.48],0x59636b,{kind:"control",control,owner:c.id},[Math.PI/2,0,0]);k.userData={kind:"control",control,owner:c.id};});
    [["output",-2.25],["power",0],["tracking",2.25]].forEach(([control,x])=>{const o=box(g,control,[.75,.16,.28],[x,.22,2.1],mat(control==="output"&&api.state.output?0x22c55e:0x3e4a54),{kind:"control",control,owner:c.id});o.userData={kind:"control",control,owner:c.id};});
    [["CV",-1.0,api.sourceState("ch1").cc?0x27312b:0x29c66d],["CC",-.35,api.sourceState("ch1").cc?0xf59e0b:0x26312d]].forEach(([label,x,color])=>{const led=new THREE.Mesh(new THREE.SphereGeometry(.095,16,12),new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.35}));led.position.set(x,.9,1.48);g.add(led);const tag=new THREE.Mesh(new THREE.PlaneGeometry(.32,.14),new THREE.MeshBasicMaterial({map:textTexture([label],128,48,"#27313a","#e7edf2")}));tag.position.set(x,.91,1.5);g.add(tag);});
    const specs=[["ch2n",-2.25,0x24272b],["ch2p",-1.12,0xdc343c],["gnd",0,0x32935a],["ch1n",1.12,0x3478c8],["ch1p",2.25,0xe5c83e]];
    specs.forEach(([key,x,col])=>addTerminal(g,c.terminals[key],c.id,key,[x,.25,1.72],col));objectGroup.add(g);return g;}
  function makeMeter(c){const g=new THREE.Group();g.position.set((c.x-600)/75,0,(c.y-380)/75);g.rotation.y=(c.rotation||0)*Math.PI/180;g.userData={kind:"component",id:c.id};componentMap.set(c.id,g);const yellow=c.type==="meterY",outer=yellow?0xe4c52d:(c.type==="meterC"?0x3c718d:0xc94b3d);
    box(g,"rubber",[2.65,.48,3.25],[0,.48,0],mat(outer,.7));box(g,"face",[2.35,.1,2.95],[0,.76,0],mat(yellow?0x1b3043:0xe6e9e5,.5));
    const lcd=api.meterDisplay(c);const tex=textTexture([lcd.display+" "+(lcd.unit||""),c.model],512,150,"#9eaf9d","#15231d");const screen=new THREE.Mesh(new THREE.PlaneGeometry(1.8,.52),new THREE.MeshBasicMaterial({map:tex}));screen.position.set(0,.84,1.58);g.add(screen);
    const dial=cyl(g,.58,.2,[0,.9,1.75],0x4a555d,{kind:"meter-control",control:"mode",owner:c.id},[Math.PI/2,0,0]);dial.userData={kind:"meter-control",control:"mode",owner:c.id};
    const pointer=box(g,"dial-pointer",[.08,.09,.58],[0,1.02,1.82],mat(0xf4f5f6));pointer.rotation.y=({DCV:-.7,ACV:-.1,DCA:2.3,OHM:1.4,OFF:Math.PI})[c.mode]||0;
    [["com",-1.0,0x20242a],["v",-.34,0xdc343c],["ma",.34,0xdc343c],["a10",1.0,0xdc343c]].forEach(([key,x,col])=>addTerminal(g,c.terminals[key],c.id,key,[x,.2,1.9],col));
    [["COM",-1.0],["VΩ",-.34],["mA",.34],["10A",1.0]].forEach(([label,x])=>{const tag=new THREE.Mesh(new THREE.PlaneGeometry(.42,.16),new THREE.MeshBasicMaterial({map:textTexture([label],128,48,"#1b2731","#f3f5f6")}));tag.position.set(x,.58,1.86);g.add(tag);});
    ["power","hold","range"].forEach((control,i)=>{const o=cyl(g,.12,.12,[-.72+i*.72,.9,1.8],0x7b8790,{kind:"meter-control",control,owner:c.id},[Math.PI/2,0,0]);o.userData={kind:"meter-control",control,owner:c.id};});
    objectGroup.add(g);return g;}
  function render(state){currentState=state;terminalMap.clear();componentMap.clear();wireMap.clear();clear(objectGroup);clear(wireGroup);
    state.components.forEach(c=>{if(c.type==="resistor")makeResistor(c);else if(c.type==="psu")makePSU(c);else makeMeter(c);});
    const stackMap=new Map();const plugPoint=(id,p)=>{const n=stackMap.get(id)||0;stackMap.set(id,n+1);return p.clone().add(new THREE.Vector3(0,.045*n,0));};
    state.wires.forEach(w=>{const a=terminalMap.get(w.from),b=terminalMap.get(w.to);if(!a||!b)return;const p1=a.clone(),p2=b.clone(),mid=p1.clone().add(p2).multiplyScalar(.5);mid.y-=.14;const curve=new THREE.CatmullRomCurve3([p1,p1.clone().add(new THREE.Vector3(0,.18,0)),mid,p2.clone().add(new THREE.Vector3(0,.18,0)),p2]);const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,32,.055,8,false),mat(({red:0xe33b42,black:0x20242a,blue:0x3478c8,yellow:0xedc83d,teal:0x20a7a1,brown:0xa66a42})[w.color]||0xe33b42,.3));mesh.userData={kind:"wire",id:w.id};mesh.castShadow=true;wireGroup.add(mesh);wireMap.set(w.id,mesh);[[p1,w.from],[p2,w.to]].forEach(([p,terminal])=>{const plug=new THREE.Mesh(new THREE.CylinderGeometry(.095,.095,.16,16),mat(({red:0xe33b42,black:0x20242a,blue:0x3478c8,yellow:0xedc83d,teal:0x20a7a1,brown:0xa66a42})[w.color]||0xe33b42,.3));plug.position.copy(plugPoint(terminal,p));plug.userData={kind:"plug",wire:w.id};wireGroup.add(plug);});});
    draw();}
  function ray(e){const r=canvas.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height)*2+1);raycaster.setFromCamera(pointer,camera);return raycaster.intersectObjects([...objectGroup.children,...wireGroup.children],true);}
  function tagged(obj){while(obj&&obj!==scene){if(obj.userData?.kind)return obj;obj=obj.parent;}return null;}
  function pick(e){const hits=ray(e).map(h=>tagged(h.object)).filter(Boolean);return hits.find(h=>["control","meter-control","terminal","wire","plug"].includes(h.userData.kind))||hits[0]||null;}
  function ground(e){const r=canvas.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height)*2+1);raycaster.setFromCamera(pointer,camera);const v=new THREE.Vector3();return raycaster.ray.intersectPlane(plane,v)?v:null;}
  function toModel(v){return {x:600+v.x*75,y:380+v.z*75};}
  canvas.addEventListener("pointermove",e=>{
    if(drag?.kind==="part"){if(!drag.moved&&Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<4)return;if(!drag.moved){api.beginDrag();drag.moved=true;}const p=ground(e);if(p){const q=toModel(p);const c=api.componentById(drag.id);if(c){c.x=q.x;c.y=q.y;render(currentState);}}return;}
    if(drag?.kind==="knob"||drag?.kind==="dial"){const delta=drag.lastY-e.clientY;if(Math.abs(delta)>=12){if(drag.kind==="knob")api.control(drag.control,drag.owner);else api.meterControl("mode",drag.owner);drag.lastY=e.clientY;drag.moved=true;}return;}
    if(wirePreviewStart)updateWirePreview(e);
    const hit=pick(e),visual=hit?.userData.kind==="terminal"?(hit.userData.terminal?hit.parent:hit):hit;
    if(hovered&&hovered!==visual)hovered.scale.setScalar(1);
    if(visual?.userData.kind==="terminal"&&hovered!==visual){visual.scale.setScalar(1.16);hovered=visual;}else if(!visual||visual.userData.kind!=="terminal")hovered=null;
    canvas.style.cursor=hit?.userData.kind==="terminal"?"crosshair":hit?"pointer":"grab";
  });
  canvas.addEventListener("pointerdown",e=>{
    if(e.button===2){e.preventDefault();e.stopImmediatePropagation();return;}if(e.button!==0)return;
    const hit=pick(e);if(!hit){drag={kind:"orbit"};return;}const d=hit.userData;
    if(d.kind==="terminal"){if(wirePreviewStart)clearWirePreview();else wirePreviewStart=terminalMap.get(d.terminal)?.clone()||null;api.selectTerminal(d.terminal);return;}
    if(d.kind==="wire"||d.kind==="plug"){selectedWire=d.id||d.wire;api.selectWire(selectedWire);return;}
    if(d.kind==="control"){if(d.control==="output"||d.control==="power"||d.control==="tracking"){api.control(d.control);return;}drag={kind:"knob",control:d.control,owner:d.owner,lastY:e.clientY,moved:false};canvas.setPointerCapture(e.pointerId);controls.enabled=false;return;}
    if(d.kind==="meter-control"){if(d.control!=="mode"){api.meterControl(d.control,d.owner);return;}drag={kind:"dial",owner:d.owner,lastY:e.clientY,moved:false};canvas.setPointerCapture(e.pointerId);controls.enabled=false;return;}
    if(d.kind==="component"){api.selectComponent(d.id);drag={kind:"part",id:d.id,startX:e.clientX,startY:e.clientY,moved:false};canvas.setPointerCapture(e.pointerId);controls.enabled=false;}
  });
  canvas.addEventListener("pointerup",()=>{if(drag?.kind==="part"&&drag.moved)api.finishDrag();if(drag?.kind==="knob"&&!drag.moved)api.control(drag.control,drag.owner);if(drag?.kind==="dial"&&!drag.moved)api.meterControl("mode",drag.owner);drag=null;controls.enabled=true;});
  canvas.addEventListener("contextmenu",e=>{const hit=pick(e);if(hit?.userData.kind==="wire"||hit?.userData.kind==="plug"){e.preventDefault();api.deleteWire(hit.userData.id||hit.userData.wire);}});
  canvas.addEventListener("wheel",e=>{const hit=pick(e);if(hit?.userData.kind==="control")api.control(hit.userData.control,hit.userData.owner);else if(hit?.userData.kind==="meter-control")api.meterControl(hit.userData.control,hit.userData.owner);},{passive:true});
  document.addEventListener("dc:activate",()=>{active=true;resize.disconnect();resize.observe(stage);draw();});
  document.addEventListener("dc:deactivate",()=>{active=false;if(raf)cancelAnimationFrame(raf);raf=0;clearWirePreview();api.cancelWire();});
  function dropPoint(clientX,clientY){const p=ground({clientX,clientY});return p?toModel(p):{x:600,y:380};}
  function topView(){camera.position.set(0,17,.01);controls.target.set(0,0,0);controls.update();draw();}
  function perspective(){camera.position.set(0,12,16);controls.target.set(0,0,0);controls.update();draw();}
  function focus(id){const g=componentMap.get(id);if(!g)return;const p=new THREE.Vector3();g.getWorldPosition(p);controls.target.copy(p);camera.position.copy(p.clone().add(new THREE.Vector3(0,5,7)));controls.update();draw();}
  function rotateView(){camera.position.applyAxisAngle(new THREE.Vector3(0,1,0),.16);controls.update();draw();}
  function zoomBy(factor){const offset=camera.position.clone().sub(controls.target).multiplyScalar(1/factor);camera.position.copy(controls.target.clone().add(offset));controls.update();draw();}
  function projectTerminal(id){const p=terminalMap.get(id);if(!p)return null;const v=p.clone().project(camera),r=canvas.getBoundingClientRect();return {x:r.left+(v.x+1)*r.width/2,y:r.top+(1-v.y)*r.height/2};}
  window.dc3dTestAPI={projectTerminal,hitAt(x,y){const r=canvas.getBoundingClientRect();pointer.set((x-r.left)/r.width*2-1,-((y-r.top)/r.height)*2+1);raycaster.setFromCamera(pointer,camera);return raycaster.intersectObjects([...objectGroup.children,...wireGroup.children],true).map(h=>tagged(h.object)?.userData).filter(Boolean).slice(0,5);},projectComponent(id){const g=componentMap.get(id);if(!g)return null;const p=new THREE.Vector3();g.getWorldPosition(p);p.y+=.5;p.project(camera);const r=canvas.getBoundingClientRect();return {x:r.left+(p.x+1)*r.width/2,y:r.top+(1-p.y)*r.height/2};},projectModel(x,y){const p=new THREE.Vector3((x-600)/75,.03,(y-380)/75).project(camera),r=canvas.getBoundingClientRect();return {x:r.left+(p.x+1)*r.width/2,y:r.top+(1-p.y)*r.height/2};},projectWire(id){const o=wireMap.get(id);if(!o)return null;const attr=o.geometry.attributes.position,r=canvas.getBoundingClientRect(),step=Math.max(1,Math.floor(attr.count/90));for(let i=0;i<attr.count;i+=step){const p=new THREE.Vector3().fromBufferAttribute(attr,i);o.localToWorld(p);const v=p.clone().project(camera);if(v.z< -1||v.z>1)continue;const x=r.left+(v.x+1)*r.width/2,y=r.top+(1-v.y)*r.height/2;pointer.set((x-r.left)/r.width*2-1,-((y-r.top)/r.height)*2+1);raycaster.setFromCamera(pointer,camera);const hit=raycaster.intersectObjects([...objectGroup.children,...wireGroup.children],true).map(h=>tagged(h.object)).find(Boolean);if(hit?.userData.kind==="wire"&&hit.userData.id===id)return {x,y};}o.geometry.computeBoundingSphere();const p=o.geometry.boundingSphere.center.clone();o.localToWorld(p);p.project(camera);return {x:r.left+(p.x+1)*r.width/2,y:r.top+(1-p.y)*r.height/2};},projectControl(owner,control){let found=null;objectGroup.traverse(o=>{if(!found&&o.userData?.owner===owner&&o.userData?.control===control)found=o;});if(!found)return null;const p=new THREE.Vector3();found.getWorldPosition(p);p.project(camera);const r=canvas.getBoundingClientRect();return {x:r.left+(p.x+1)*r.width/2,y:r.top+(1-p.y)*r.height/2};},rotateCamera:rotateView,cameraPose:()=>camera.position.toArray(),wirePreviewActive:()=>!!wirePreviewStart,samplePixels(){renderer.render(scene,camera);const gl=renderer.getContext(),w=renderer.domElement.width,h=renderer.domElement.height;const a=new Uint8Array(16*4);gl.readPixels(Math.max(0,Math.floor(w/2)-2),Math.max(0,Math.floor(h/2)-2),4,4,gl.RGBA,gl.UNSIGNED_BYTE,a);return {width:w,height:h,nonzero:[...a].filter(v=>v>10).length};},getFrameCount:()=>frameCount,dropPoint};
  canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();canvas.style.display="none";const fallback=stage.querySelector("#dcSvg");if(fallback)fallback.style.display="block";api.setToast("ارتباط WebGL قطع شد؛ نمای دوبعدی جایگزین فعال شد.");});
  canvas.addEventListener("webglcontextrestored",()=>{canvas.style.display="block";const fallback=stage.querySelector("#dcSvg");if(fallback)fallback.style.display="none";render(currentState);api.setToast("صحنه سه‌بعدی بازیابی شد.");});
  resize.observe(stage);active=!document.getElementById("tab-dc")?.hidden;
  return {render,dropPoint,topView,perspective,focus,rotateView,zoomBy,getFrameCount:()=>frameCount,dispose(){disposed=true;resize.disconnect();controls.dispose();clearWirePreview();previewMat.dispose();clear(objectGroup);clear(wireGroup);renderer.dispose();}};
}