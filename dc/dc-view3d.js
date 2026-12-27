import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { configurePBRRenderer, createPBRStudioEnvironment, createBrushedTitaniumTexture, createBrushedTitaniumMaterial, createPBRMaterialFactories, createPBRStudioLighting, configureTexture, getPBRPixelRatio, getPBRShadowMapSize, disposePBRTexture } from "../three-pbr.js";

export function createDCView3D(stage, api) {
  const canvas=document.createElement("canvas");
  canvas.id="dcCanvas3d";canvas.className="dc-canvas3d";canvas.tabIndex=0;canvas.setAttribute("aria-label","میز سه‌بعدی آزمایشگاه DC");
  stage.prepend(canvas);
  const scene=new THREE.Scene();scene.background=new THREE.Color("#252c33");
  const camera=new THREE.PerspectiveCamera(48,1,.1,1000000);camera.position.set(0,34,44);
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:"high-performance",logarithmicDepthBuffer:true});
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
  const studioEnvironment=createPBRStudioEnvironment(renderer);scene.environment=studioEnvironment.texture;
  const controls=new OrbitControls(camera,canvas);controls.enableDamping=false;controls.dampingFactor=.09;controls.maxPolarAngle=Math.PI/2-.035;controls.minDistance=.5;controls.maxDistance=Infinity;controls.target.set(0,0,0);controls.screenSpacePanning=true;controls.touches.ONE=THREE.TOUCH.ROTATE;controls.touches.TWO=THREE.TOUCH.DOLLY_PAN;
  scene.add(new THREE.HemisphereLight(0xf4f8ff,0x78818a,1.25));
  const key=new THREE.DirectionalLight(0xfff3df,2.35);key.position.set(18,34,22);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-45;key.shadow.camera.right=45;key.shadow.camera.top=45;key.shadow.camera.bottom=-45;key.shadow.bias=-.00012;key.shadow.normalBias=.04;scene.add(key);
  const fill=new THREE.DirectionalLight(0xd1e6fa,.72);fill.position.set(-28,20,-24);scene.add(fill);
  const titanium=createBrushedTitaniumTexture(renderer,{repeatX:8,repeatY:5});
  const deskMat=createBrushedTitaniumMaterial(titanium,{color:0xd9e0e5,roughness:.3,metalness:.86,bumpScale:.007,envMapIntensity:1.28,clearcoat:.28,clearcoatRoughness:.22});
  const benchChassisMat=new THREE.MeshPhysicalMaterial({color:0x252d34,metalness:.74,roughness:.34,clearcoat:.34,clearcoatRoughness:.22});
  const benchTrimMat=new THREE.MeshPhysicalMaterial({color:0x9aa5ae,metalness:.92,roughness:.24,clearcoat:.48,clearcoatRoughness:.18});
  const benchAccentMat=new THREE.MeshStandardMaterial({color:0x65727c,metalness:.82,roughness:.3});
  const workbenchGroup=new THREE.Group();
  const deskBase=new THREE.Mesh(new RoundedBoxGeometry(144,.72,96,8,.28),benchChassisMat);
  deskBase.position.set(0,-1.98,0);deskBase.castShadow=false;deskBase.receiveShadow=false;
  const desk=new THREE.Mesh(new RoundedBoxGeometry(142,.18,94,8,.07),deskMat);
  desk.position.set(0,-1.53,0);desk.castShadow=false;desk.receiveShadow=false;
  workbenchGroup.add(deskBase,desk);
  const addBenchRail=(size,position,material=benchTrimMat)=>{const bevel=Math.min(.055,Math.min(...size)*.42);const rail=new THREE.Mesh(new RoundedBoxGeometry(size[0],size[1],size[2],4,bevel),material);rail.position.set(...position);rail.castShadow=false;rail.receiveShadow=false;workbenchGroup.add(rail);};
  addBenchRail([138,.065,.14],[0,-1.43,-46.65]);
  addBenchRail([138,.065,.14],[0,-1.43,46.65]);
  addBenchRail([.14,.065,90],[-70.65,-1.43,0]);
  addBenchRail([.14,.065,90],[70.65,-1.43,0]);
  addBenchRail([130,.025,.045],[0,-1.415,-45.8],benchAccentMat);
  addBenchRail([130,.025,.045],[0,-1.415,45.8],benchAccentMat);
  for(const x of [-68.5,68.5])for(const z of [-44.5,44.5]){
    const fastener=new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,.105,28),benchTrimMat);
    fastener.position.set(x,-1.385,z);
    const slot=new THREE.Mesh(new THREE.BoxGeometry(.34,.018,.055),benchAccentMat);
    slot.position.set(x,-1.326,z);
    workbenchGroup.add(fastener,slot);
  }
  scene.add(workbenchGroup);
  const grid=new THREE.GridHelper(84,84,0x74604f,0x59483d);grid.position.y=.012;grid.visible=false;scene.add(grid);
  function shadowTexture(){const c=document.createElement("canvas");c.width=c.height=128;const x=c.getContext("2d"),g=x.createRadialGradient(64,64,8,64,64,62);g.addColorStop(0,"rgba(0,0,0,.46)");g.addColorStop(.55,"rgba(0,0,0,.2)");g.addColorStop(1,"rgba(0,0,0,0)");x.fillStyle=g;x.fillRect(0,0,128,128);return new THREE.CanvasTexture(c);}
  const contactShadowTexture=shadowTexture();
  const objectGroup=new THREE.Group(),wireGroup=new THREE.Group();scene.add(wireGroup,objectGroup);
  const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2(),plane=new THREE.Plane(new THREE.Vector3(0,1,0),-.03);
  const terminalMap=new Map(),terminalDirectionMap=new Map(),terminalHitMap=new Map(),componentMap=new Map(),wireMap=new Map();let currentState=null,selectedWire=null,selectedComponentId=null,selectionOutline=null,wireStart=null,drag=null,hovered=null,raf=0,dragRenderRaf=0,active=false,disposed=false,frameCount=0,quality="auto",labelsVisible=true,hasAutoFramed=false,hoverTip=null,hoverTimer=0,hoverTarget=null,hoverX=0,hoverY=0;
  const pbrMaterials=createPBRMaterialFactories();
  const mat=pbrMaterials.standard;
  const physical=pbrMaterials.physical;
  function rounded(parent,name,size,pos,material,radius=.35,userData={}){const o=new THREE.Mesh(new RoundedBoxGeometry(size[0],size[1],size[2],5,radius),material);o.name=name;o.position.set(...pos);o.castShadow=true;o.receiveShadow=true;o.userData={...userData,kind:userData.kind||"component",id:userData.id||parent.userData?.id};parent.add(o);return o;}
  function lineTube(parent,points,radius,material){const mesh=new THREE.Mesh(straightWireGeometry(points.map(p=>new THREE.Vector3(...p)),radius),material);mesh.name="resistor-lead";mesh.userData={kind:"detail"};mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;}
  function faceLabel(parent,text,pos,size=[2,.55],bg="#1d2b35",fg="#edf5f8"){const mesh=new THREE.Mesh(new THREE.PlaneGeometry(size[0],size[1]),new THREE.MeshBasicMaterial({map:textTexture([text],512,128,bg,fg),transparent:true,toneMapped:false}));mesh.name=String(text);mesh.position.set(...pos);mesh.userData.kind="label";parent.add(mesh);return mesh;}
  function screw(parent,pos){const base=new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,.18,24),mat(0x9ba5ab,.28,.82));base.name="screw-head";base.userData={kind:"detail"};base.position.set(...pos);base.castShadow=true;parent.add(base);const slot=new THREE.Mesh(new THREE.BoxGeometry(.34,.035,.06),mat(0x26313a,.35,.7));slot.name="screw-slot";slot.userData={kind:"detail"};slot.position.set(pos[0],pos[1]+.105,pos[2]);parent.add(slot);}
  function foot(parent,pos){const f=new THREE.Mesh(new THREE.CylinderGeometry(.55,.62,.48,24),mat(0x171b20,.86,.02));f.name="rubber-foot";f.userData={kind:"detail"};f.position.set(...pos);f.castShadow=true;parent.add(f);}
  function addContactShadow(parent,width,depth){const material=new THREE.MeshBasicMaterial({map:contactShadowTexture,transparent:true,opacity:.46,depthWrite:false,toneMapped:false});material.userData.sharedTexture=true;const m=new THREE.Mesh(new THREE.PlaneGeometry(width,depth),material);m.rotation.x=-Math.PI/2;m.position.y=.018;m.renderOrder=1;m.userData={kind:"contact-shadow"};parent.add(m);}
  function disposeTree(root){root.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>{if(m.map&&!m.userData?.sharedTexture)m.map.dispose();m.dispose();});}});}
  function clear(group){while(group.children.length){const o=group.children.pop();disposeTree(o);}}
  function clearSelectionOutline(){if(selectionOutline){scene.remove(selectionOutline);selectionOutline.geometry.dispose();selectionOutline.material.dispose();selectionOutline=null;}}
  function updateSelectionOutline(){clearSelectionOutline();componentMap.forEach(g=>{const h=g.getObjectByName("dc-resize-handle");if(h){g.remove(h);disposeTree(h);}});const target=componentMap.get(selectedComponentId);if(target){const bounds=new THREE.Box3().setFromObject(target),point=bounds.max.clone().add(new THREE.Vector3(1.2,1.2,1.2));target.worldToLocal(point);const handle=new THREE.Mesh(new THREE.SphereGeometry(.72,20,16),new THREE.MeshStandardMaterial({color:0x35b9e8,emissive:0x07516d,emissiveIntensity:.65,roughness:.28,metalness:.18}));handle.name="dc-resize-handle";handle.position.copy(point);handle.userData={kind:"resize-handle",id:selectedComponentId};const hitArea=new THREE.Mesh(new THREE.SphereGeometry(3.2,14,12),new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,color:0x35b9e8}));hitArea.name="dc-resize-hit-area";hitArea.userData={kind:"resize-handle",id:selectedComponentId};handle.add(hitArea);target.add(handle);selectionOutline=new THREE.BoxHelper(target,0x72d9f2);selectionOutline.material.transparent=true;selectionOutline.material.opacity=.62;selectionOutline.material.depthTest=true;scene.add(selectionOutline);}}
  function draw(){if(!disposed&&active&&renderer&&stage.clientWidth>0){renderer.render(scene,camera);frameCount++;}}
  function animateDamping(){if(raf||!active)return;let n=24;const tick=()=>{if(!active){raf=0;return;}const changed=controls.update();draw();n--;if(changed&&n>0)raf=requestAnimationFrame(tick);else raf=0;};raf=requestAnimationFrame(tick);}
  let restoreRatio=null;controls.addEventListener("change",()=>{renderer.shadowMap.autoUpdate=false;draw();renderer.shadowMap.autoUpdate=true;});controls.addEventListener("start",()=>{if(restoreRatio===null){restoreRatio=renderer.getPixelRatio();renderer.setPixelRatio(1);}animateDamping();});controls.addEventListener("end",()=>{if(restoreRatio!==null){renderer.setPixelRatio(restoreRatio);restoreRatio=null;draw();}});
  controls.mouseButtons.RIGHT=THREE.MOUSE.PAN;controls.mouseButtons.MIDDLE=THREE.MOUSE.PAN;renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));renderer.setSize(stage.clientWidth,stage.clientHeight,false);
  let shiftPan=null,rightPan=null,wirePreviewStart=null,wirePreview=null,suppressContextMenu=false,lastDragWireUpdate=0;
  const panFromPointer=(e,gesture)=>{const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;gesture.x=e.clientX;gesture.y=e.clientY;gesture.moved=gesture.moved||Math.abs(dx)+Math.abs(dy)>1;if(gesture===rightPan&&gesture.moved)suppressContextMenu=true;camera.updateMatrixWorld();const el=camera.matrixWorld.elements,scale=camera.position.distanceTo(controls.target)*.0018;const move=new THREE.Vector3(-el[0]*dx+el[4]*dy,-el[1]*dx+el[5]*dy,-el[2]*dx+el[6]*dy).multiplyScalar(scale);camera.position.add(move);controls.target.add(move);draw();};
  const previewMat=new THREE.MeshBasicMaterial({color:0xf0c84b,transparent:true,opacity:.9});
  function clearWirePreview(){if(wirePreview){scene.remove(wirePreview);wirePreview.geometry.dispose();wirePreview=null;}wirePreviewStart=null;}
  function updateWirePreview(e){if(!wirePreviewStart)return;const p=ground(e);if(!p)return;const geometry=straightWireGeometry([wirePreviewStart,p],.27);if(!wirePreview){wirePreview=new THREE.Mesh(geometry,previewMat);scene.add(wirePreview);}else{wirePreview.geometry.dispose();wirePreview.geometry=geometry;}draw();}
  canvas.addEventListener("pointerdown",e=>{if(e.button===2){e.preventDefault();e.stopImmediatePropagation();rightPan={x:e.clientX,y:e.clientY,moved:false};canvas.setPointerCapture(e.pointerId);controls.enabled=false;return;}if(e.button===0&&e.shiftKey){e.preventDefault();e.stopImmediatePropagation();shiftPan={x:e.clientX,y:e.clientY,moved:false};canvas.setPointerCapture(e.pointerId);controls.enabled=false;}},true);
  canvas.addEventListener("pointermove",e=>{if(rightPan){panFromPointer(e,rightPan);return;}if(shiftPan)panFromPointer(e,shiftPan);},true);
  const finishPan=()=>{if(rightPan||shiftPan){rightPan=null;shiftPan=null;controls.enabled=true;controls.update();draw();}};canvas.addEventListener("pointerup",finishPan,true);canvas.addEventListener("pointercancel",finishPan,true);canvas.addEventListener("lostpointercapture",finishPan,true);
  stage.closest("#dcLab")?.addEventListener("keydown",e=>{if(e.key==="Escape")clearWirePreview();});
  const resize=new ResizeObserver(()=>{if(!stage.clientWidth||!stage.clientHeight)return;camera.aspect=stage.clientWidth/stage.clientHeight;camera.updateProjectionMatrix();renderer.setPixelRatio(quality==="low"?1:Math.min(devicePixelRatio||1,2));renderer.setSize(stage.clientWidth,stage.clientHeight,false);draw();});
  resize.observe(stage);
  function textTexture(lines,w=512,h=180,bg="#101820",fg="#b8f4cb"){const c=document.createElement("canvas");c.width=w;c.height=h;const x=c.getContext("2d");x.fillStyle=bg;x.fillRect(0,0,w,h);const maxChars=Math.max(1,...lines.map(s=>String(s).length)),fontSize=Math.min(h*.68,w/(maxChars*.62));x.fillStyle=fg;x.font="700 "+fontSize+"px Arial,sans-serif";x.textAlign="center";x.textBaseline="middle";lines.forEach((s,i)=>x.fillText(String(s),w/2,h*(i+1)/(lines.length+1)));const t=new THREE.CanvasTexture(c);return configureTexture(t,renderer,{anisotropy:8});}
  function sevenSegmentTexture(value,bg="#080e12",fg="#ff647e"){const c=document.createElement("canvas");c.width=640;c.height=192;const x=c.getContext("2d");x.fillStyle=bg;x.fillRect(0,0,c.width,c.height);x.shadowColor=fg;x.shadowBlur=12;const text=String(value).padStart(4," ");const digits={0:"abcdef",1:"bc",2:"abged",3:"abgcd",4:"fgbc",5:"afgcd",6:"afgecd",7:"abc",8:"abcdefg",9:"abfgcd",O:"abcdef",L:"def",E:"afged",R:"ge",H:"fgebc",A:"abcefg",C:"afed",U:"bcdef",F:"afge"};let cx=(c.width-text.length*112)/2;for(const raw of text){const ch=raw.toUpperCase();if(digits[ch]){const h=16,shapes={a:[cx+12,12,70,h],g:[cx+12,88,70,h],d:[cx+12,164,70,h],f:[cx,24,h,58],b:[cx+82,24,h,58],e:[cx,100,h,58],c:[cx+82,100,h,58]};for(const k of digits[ch]){const s=shapes[k];x.fillStyle=fg;x.fillRect(...s);}cx+=112;}else if(ch==="."){x.fillStyle=fg;x.fillRect(cx,164,14,14);cx+=32;}else if(ch==="-"){x.fillStyle=fg;x.fillRect(cx+12,88,70,16);cx+=112;}else if(ch===" "){cx+=42;}else{cx+=28;}}x.shadowBlur=0;const t=new THREE.CanvasTexture(c);return configureTexture(t,renderer,{anisotropy:8});}
  function box(parent,name,size,pos,material,userData={}){const o=new THREE.Mesh(new THREE.BoxGeometry(...size),material);o.position.set(...pos);o.castShadow=true;o.receiveShadow=true;o.userData={...userData,kind:userData.kind||"component",id:userData.id||parent.userData?.id};parent.add(o);return o;}
  function cyl(parent,r,h,pos,color,userData={},rot=[Math.PI/2,0,0]){const o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,24),mat(color,.3,.72));o.position.set(...pos);o.rotation.set(...rot);o.castShadow=true;o.userData=userData;parent.add(o);return o;}
  function addTerminal(parent,id,owner,key,pos,color,orientation="front"){const g=new THREE.Group();g.position.set(...pos);g.userData={kind:"terminal",terminal:id,owner,key};parent.add(g);const front=orientation==="front";const axis=front?new THREE.Vector3(0,0,1):new THREE.Vector3(0,1,0);const stem=new THREE.Mesh(new THREE.CylinderGeometry(.48,.54,.72,32),mat(color,.3,.52));stem.rotation.x=front?Math.PI/2:0;stem.position.copy(axis.clone().multiplyScalar(.3));stem.castShadow=true;g.add(stem);const ring=new THREE.Mesh(new THREE.TorusGeometry(.49,.085,12,32),mat(0xd8e0e4,.2,.9));if(front)ring.position.z=.68;else{ring.position.y=.68;ring.rotation.x=Math.PI/2;}g.add(ring);const hole=new THREE.Mesh(new THREE.CylinderGeometry(.22,.22,.08,24),mat(0x11171d,.3,.25));hole.rotation.x=front?Math.PI/2:0;if(front)hole.position.z=.71;else hole.position.y=.71;g.add(hole);const hit=new THREE.Mesh(new THREE.SphereGeometry(.7,14,12),new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));hit.position.copy(axis.clone().multiplyScalar(.35));hit.userData={kind:"terminal",terminal:id,owner,key};g.add(hit);terminalHitMap.set(id,hit);parent.updateWorldMatrix(true,false);const world=new THREE.Vector3(...pos);parent.localToWorld(world);const worldAxis=axis.clone().transformDirection(parent.matrixWorld);terminalMap.set(id,world.clone().add(worldAxis.clone().multiplyScalar(.68)));terminalDirectionMap.set(id,worldAxis);return g;}
  function resistorBands(value){const palette=["#171717","#8b4513","#c0392b","#e67e22","#f1c40f","#2e9b57","#3478c8","#8e44ad","#7f8c8d","#f5f5f5"];const d=String(Math.max(1,Math.round(value)));const exp=Math.max(0,Math.min(9,d.length-2));return [palette[Number(d[0])],palette[Number(d[1])],palette[exp],"#d6b65e"];}
  function makeResistor(c){
    const g=new THREE.Group();g.scale.setScalar(THREE.MathUtils.clamp(Number(c.visualScale)||1,.72,1.55));
    g.position.set((c.x-600)/25,0,(c.y-380)/25);g.rotation.y=(c.rotation||0)*Math.PI/180;
    g.userData={kind:"component",id:c.id};componentMap.set(c.id,g);
    const acrylic=physical(0xc9e8e6,.1,.035,{transparent:true,opacity:.34,depthWrite:false,clearcoat:1,clearcoatRoughness:.08});
    rounded(g,"acrylic-base",[10.8,.48,6.8],[0,.78,0],acrylic,.28);
    rounded(g,"acrylic-top",[10.8,.32,6.8],[0,2.55,0],acrylic,.22);
    const edgeMat=mat(0xdaf8f3,.18,.42,{transparent:true,opacity:.7});
    for(const y of [.55,2.72]){
      const edge=new THREE.LineSegments(new THREE.EdgesGeometry(new RoundedBoxGeometry(10.8,.42,6.8,5,.22)),new THREE.LineBasicMaterial({color:0xc9f3ee,transparent:true,opacity:.68}));
      edge.position.y=y;g.add(edge);
    }
    const spacer=mat(0x9fb8b5,.24,.48);
    [[-4.5,-2.55],[4.5,-2.55],[-4.5,2.55],[4.5,2.55]].forEach(([x,z])=>{
      const b=new THREE.Mesh(new THREE.CylinderGeometry(.3,.3,.9,32),spacer);b.name="resistor-spacer";b.userData={kind:"detail"};b.position.set(x,1.66,z);b.castShadow=true;g.add(b);
      const washer=new THREE.Mesh(new THREE.TorusGeometry(.38,.07,10,32),mat(0xc3d0d1,.22,.78));washer.name="mounting-washer";washer.userData={kind:"detail"};washer.position.set(x,2.22,z);g.add(washer);
      screw(g,[x,2.76,z]);foot(g,[x,.12,z]);
    });
    const ceramic=Number(c.powerRating||0)>2,bodyRadius=ceramic?.72:.54,bodyLength=ceramic?4.7:4.05;
    const bodyMat=ceramic?pbrMaterials.ceramic(0xf0eee4,{roughness:.38,metalness:.015,clearcoat:.42,clearcoatRoughness:.22}):pbrMaterials.polymer(0xe7d4b3,{roughness:.38,metalness:.035,clearcoat:.42,clearcoatRoughness:.22});
    const body=new THREE.Mesh(new THREE.CylinderGeometry(bodyRadius,bodyRadius,bodyLength,48,1,false),bodyMat);body.name="resistor-body";body.userData={kind:"detail"};
    body.rotation.z=Math.PI/2;body.position.set(0,1.72,0);body.castShadow=true;body.receiveShadow=true;g.add(body);
    for(const side of [-1,1]){
      const cap=new THREE.Mesh(new THREE.CylinderGeometry(bodyRadius*.92,bodyRadius*.92,.24,40),physical(0xb7bfc2,.25,.62));cap.name="resistor-end-cap";cap.userData={kind:"detail"};
      cap.rotation.z=Math.PI/2;cap.position.set(side*(bodyLength/2-.05),1.72,0);g.add(cap);
      const shoulder=new THREE.Mesh(new THREE.TorusGeometry(bodyRadius*.9,.055,10,40),mat(0x9ea7aa,.22,.76));shoulder.name="resistor-end-ring";shoulder.userData={kind:"detail"};
      shoulder.rotation.y=Math.PI/2;shoulder.position.set(side*(bodyLength/2-.17),1.72,0);g.add(shoulder);
    }
    resistorBands(c.nominal).forEach((col,i)=>{
      const x=-1.42+i*.92;
      const band=new THREE.Mesh(new THREE.CylinderGeometry(bodyRadius*1.012,bodyRadius*1.012,.19,40),pbrMaterials.polymer(col,{roughness:.42,metalness:.02,clearcoat:.25}));band.name="resistor-color-band";band.userData={kind:"detail"};
      band.rotation.z=Math.PI/2;band.position.set(x,1.72,0);g.add(band);
    });
    const leadMat=mat(0xb8c2c7,.2,.9);
    lineTube(g,[[-bodyLength/2,1.72,0],[-2.85,1.72,.02],[-3.5,1.82,.12],[-4.12,2.0,.16]],.075,leadMat);
    lineTube(g,[[bodyLength/2,1.72,0],[2.85,1.72,.02],[3.5,1.82,.12],[4.12,2.0,.16]],.075,leadMat);
    // Insulated terminal blocks with knurled binding nuts.
    for(const [key,x] of [["a",-4.2],["b",4.2]]){
      const block=rounded(g,"terminal-block",[1.1,.72,1.05],[x,1.5,0],mat(0x39454d,.42,.34),.18);
      const post=new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,.42,32),physical(0xb4c0c5,.22,.86));post.name="binding-post";post.userData={kind:"detail"};post.position.set(x,2.12,0);g.add(post);
      const nut=new THREE.Mesh(new THREE.TorusGeometry(.31,.075,10,32),mat(0xe0c17a,.24,.82));nut.name="binding-nut";nut.userData={kind:"detail"};nut.position.set(x,2.36,0);g.add(nut);
      addTerminal(g,c.terminals[key],c.id,key,[x,2.4,0],0xc58a34,"top");
    }
    const label=new THREE.Mesh(new THREE.PlaneGeometry(2.7,.82),new THREE.MeshBasicMaterial({map:textTexture([c.nominal+" Ω"],512,160,"#fffdf4","#164f87"),transparent:true,toneMapped:false}));
    label.name="مقدار مقاومت";label.rotation.x=-Math.PI/2;label.position.set(0,2.73,1.55);label.userData.kind="label";g.add(label);
    const etched=new THREE.Mesh(new THREE.PlaneGeometry(2.5,.34),new THREE.MeshBasicMaterial({map:textTexture(["LAB RESISTOR"],512,96,"#d7e9e6","#58716d"),transparent:true,toneMapped:false}));
    etched.name="اطلاعات مقاومت";etched.rotation.x=-Math.PI/2;etched.position.set(0,2.73,-1.7);etched.userData.kind="label";g.add(etched);
    addContactShadow(g,13,9);objectGroup.add(g);return g;
  }
  function makePSU(c){
    const g=new THREE.Group();g.scale.setScalar(THREE.MathUtils.clamp(Number(c.visualScale)||1,.72,1.55));
    g.position.set((c.x-600)/25,0,(c.y-380)/25);
    g.rotation.y=(c.rotation||0)*Math.PI/180;
    g.userData={kind:"component",id:c.id};componentMap.set(c.id,g);
    const shell=physical(0x8d969d,.48,.28,{clearcoat:.28,clearcoatRoughness:.32});
    const dark=mat(0x303a43,.48,.28),panel=mat(0x46525c,.42,.32),rubber=mat(0x20262b,.86,.02);
    rounded(g,"lower-chassis",[28.8,15.4,29.8],[0,8.05,-.15],shell,1.15);
    rounded(g,"front-bezel",[28.1,14.6,.82],[0,8.1,14.72],mat(0x343e47,.36,.38),.85);
    rounded(g,"front-face",[27.2,13.8,.22],[0,8.1,15.19],panel,.72);
    rounded(g,"upper-lip",[27.8,.42,.8],[0,15.55,14.45],mat(0xaeb8be,.34,.48),.18);
    rounded(g,"lower-lip",[27.8,.38,.8],[0,.62,14.45],mat(0x737e86,.48,.34),.16);
    // Ventilation louvers on the top and both side cheeks.
    for(let row=0;row<3;row++)for(let col=0;col<9;col++){
      const vent=rounded(g,"top-vent",[1.75,.08,.28],[-8+col*2,row*.01+15.83,-8+row*1.1],rubber,.12);vent.userData.kind="detail";
    }
    for(const side of [-1,1])for(let i=0;i<7;i++){
      const vent=rounded(g,"side-vent",[.12,.22,1.35],[side*14.43,10.2,-8+i*2.2],dark,.06);vent.userData.kind="detail";
    }
    [[-11,-12],[-11,12],[11,-12],[11,12]].forEach(([x,z])=>{foot(g,[x,.22,z]);const pad=new THREE.Mesh(new THREE.CylinderGeometry(.72,.72,.12,32),rubber);pad.position.set(x,.08,z);g.add(pad);});
    const states=[api.sourceState("ch2"),api.sourceState("ch2"),api.sourceState("ch1"),api.sourceState("ch1")];
    const currentDigits=value=>value===0?"0.000":Math.abs(value)<1?value.toFixed(3):value.toFixed(2);
    const vals=[currentDigits(states[0].current),(api.state.output?states[1].voltage:api.state.power?api.state.ch2.voltage:0).toFixed(2),currentDigits(states[2].current),(api.state.output?states[3].voltage:api.state.power?api.state.ch1.voltage:0).toFixed(2)];
    const units=["A","V","A","V"],labels=["CH2","CH2","CH1","CH1"],xs=[-9.9,-3.35,3.35,9.9];
    // Four recessed, glass-covered LED displays with independent bezels.
    vals.forEach((v,i)=>{
      const x=xs[i];
      rounded(g,"display-recess",[5.95,4.15,.28],[x,13.0,15.37],mat(0x20282e,.28,.42),.24);
      rounded(g,"display-glass",[5.48,3.55,.12],[x,13.0,15.57],physical(0x0b1217,.12,.12,{clearcoat:1,clearcoatRoughness:.06}),.14);
      const t=new THREE.Mesh(new THREE.PlaneGeometry(5.02,3.05),new THREE.MeshBasicMaterial({map:sevenSegmentTexture(v,"#080d12",i%2===0?"#ff637b":"#78e4d2"),toneMapped:false}));
      t.name="نمایش مقدار "+labels[i]+" "+units[i];t.position.set(x,13.0,15.66);t.userData.kind="label";g.add(t);
      faceLabel(g,labels[i]+"  "+units[i],[x,15.12,15.61],[2.7,.38],"#34414b","#e5edf2");
      for(const dx of [-2.65,2.65]){const led=new THREE.Mesh(new THREE.SphereGeometry(.075,12,8),physical(0x5a9f83,.2,.1,{emissive:0x2c8d66,emissiveIntensity:.35}));led.position.set(x+dx,14.55,15.65);g.add(led);}
    });
    faceLabel(g,"DC POWER SUPPLY",[0,10.65,15.48],[4.8,.56],"#34414b","#f0f4f6");
    faceLabel(g,"DUAL OUTPUT / CC / CV",[0,10.0,15.48],[7.2,.42],"#34414b","#b9cbd5");
    const knobXs=[-9.2,-3.1,3.1,9.2],controlsList=["ch2-current","ch2-voltage","ch1-current","ch1-voltage"],knobValues=[api.state.ch2.currentLimit,api.state.ch2.voltage,api.state.ch1.currentLimit,api.state.ch1.voltage],knobMax=[3,30,3,30];
    knobXs.forEach((x,i)=>{
      const control=controlsList[i],angle=-Math.PI*.75+(THREE.MathUtils.clamp(Number(knobValues[i])||0,0,knobMax[i])/knobMax[i])*Math.PI*1.5;
      const recess=new THREE.Mesh(new THREE.TorusGeometry(1.42,.18,16,48),mat(0x202a32,.48,.52));recess.name="control-recess";recess.userData={kind:"control",control,owner:c.id};recess.position.set(x,7.55,15.48);g.add(recess);
      const base=cyl(g,1.23,.56,[x,7.55,15.66],0x77838b,{kind:"control",control,owner:c.id});base.name="control-knob";
      const ring=new THREE.Mesh(new THREE.TorusGeometry(1.2,.11,12,48),mat(0xc0c8cc,.28,.72));ring.name="control-ring";ring.userData={kind:"control",control,owner:c.id};ring.position.set(x,7.55,15.98);g.add(ring);
      const knob=cyl(g,.98,.82,[x,7.55,16.03],0x4c5963,{kind:"control",control,owner:c.id});
      knob.userData={kind:"control",control,owner:c.id};
      for(let tooth=0;tooth<28;tooth++){
        const a=tooth*Math.PI*2/28;
        const grip=rounded(g,"knob-knurl",[.17,.22,.22],[x+Math.cos(a)*.99,7.55+Math.sin(a)*.99,16.08],mat(0x303a42,.44,.46),.05);
        grip.userData.kind="detail";
      }
      const marker=rounded(g,"knob-index",[.11,.14,.34],[x+Math.sin(angle)*.53,7.55+Math.cos(angle)*.53,16.48],mat(0xf6f7f7,.25,.38),.04);marker.userData.kind="detail";
      faceLabel(g,i%2===0?"CURRENT":"VOLTAGE",[x,5.75,15.46],[2.9,.38],"#34414b","#e0e8ed");
      faceLabel(g,i<2?"CH2":"CH1",[x,5.25,15.46],[1.2,.3],"#34414b","#9fb5c2");
    });
    [["power",-10.2,0x414a52],["output",0,api.state.output?0x28a86a:0x3b4a53],["tracking",10.2,0x414a52]].forEach(([control,x,color])=>{
      const b=cyl(g,.68,.38,[x,3.65,15.72],color,{kind:"control",control,owner:c.id});
      b.userData={kind:"control",control,owner:c.id};
      const ledColor=control==="output"&&api.state.output?0x39ed8a:control==="power"&&api.state.power?0x47d18a:0x48535a;
      const led=new THREE.Mesh(new THREE.SphereGeometry(.2,20,14),physical(ledColor,.2,.1,{emissive:ledColor,emissiveIntensity:.8}));
      led.position.set(x+1.05,3.75,15.68);g.add(led);
      faceLabel(g,control==="power"?"POWER":control==="output"?"OUTPUT":"TRACKING",[x,2.55,15.48],[3.6,.36],"#34414b","#d9e4e9");
    });
    [["CV",-7.5,api.sourceState("ch1").cc?0x26352d:0x32d77c],["CC",-5.2,api.sourceState("ch1").cc?0xf04e55:0x26352d],["CV",5.2,api.sourceState("ch2").cc?0x26352d:0x32d77c],["CC",7.5,api.sourceState("ch2").cc?0xf04e55:0x26352d]].forEach(([label,x,color])=>{
      const led=new THREE.Mesh(new THREE.SphereGeometry(.17,18,12),physical(color,.2,.1,{emissive:color,emissiveIntensity:.65}));led.position.set(x,9.0,15.62);g.add(led);
      faceLabel(g,label,[x,8.45,15.48],[1.1,.3],"#34414b","#e3ebef");
    });
    // Insulated, recessed banana binding posts retain the original terminal IDs.
    const specs=[["ch2n",-11,0x24272b],["ch2p",-5.5,0xdc343c],["gnd",0,0x32935a],["ch1n",5.5,0x24272b],["ch1p",11,0xdc343c]];
    specs.forEach(([key,x,col])=>{
      const well=new THREE.Mesh(new THREE.TorusGeometry(.64,.12,12,36),mat(0xc2cbd0,.3,.75));well.name="banana-port-rim";well.userData={kind:"terminal",terminal:c.terminals[key],owner:c.id,key};well.position.set(x,1.6,15.5);g.add(well);
      addTerminal(g,c.terminals[key],c.id,key,[x,1.6,15.48],col,"front");
      faceLabel(g,key.endsWith("n")?"−":key.endsWith("p")?"+":"GND",[x,.58,15.48],[1.2,.34],"#34414b","#e7edf1");
    });
    [[-13,14],[-13,-14],[13,14],[13,-14]].forEach(([x,z])=>screw(g,[x,15.35,z]));
    addContactShadow(g,34,36);objectGroup.add(g);return g;
  }
  function makeMeter(c){
    const g=new THREE.Group();g.scale.setScalar(THREE.MathUtils.clamp(Number(c.visualScale)||1,.72,1.55));
    g.position.set((c.x-600)/25,0,(c.y-380)/25);
    const flat=c.lay==="flat";g.rotation.order=flat?"YXZ":"XYZ";g.rotation.y=(c.rotation||0)*Math.PI/180;g.rotation.x=flat?-Math.PI/2:-.10;g.position.y=flat?(c.type==="meterC"?1.95:c.type==="meterY"?2.35:2.25):0;
    g.userData={kind:"component",id:c.id};componentMap.set(c.id,g);
    const yellow=c.type==="meterY",compact=c.type==="meterC",model=c.model||"MS8200G";
    const width=compact?8.5:yellow?9.8:9.5,height=compact?17.6:yellow?19.6:19,depth=compact?3.9:yellow?4.7:4.5;
    const shellColor=yellow?0xe6c62d:compact?0x263b50:0xb94b3e;
    const faceColor=yellow?0x172b40:compact?0x1c2c3c:0xe7e9e5;
    const ink=yellow||compact?0xe7edf2:0x35444b;
    const rubber=physical(shellColor,.72,.015,{clearcoat:.12,clearcoatRoughness:.55});
    const caseMat=physical(faceColor,.42,.12,{clearcoat:.32,clearcoatRoughness:.25});
    // Sculpted elastomer jacket, rigid inner shell and inset front fascia.
    rounded(g,"rubber-sleeve",[width,height,depth],[0,height/2,0],rubber,1.15);
    rounded(g,"upper-shoulder",[width-.35,2.1,depth+.18],[0,height-1.0,.05],rubber,.72);
    rounded(g,"lower-bumper",[width-.25,2.0,depth+.18],[0,1.0,.04],rubber,.7);
    rounded(g,"inner-case",[width-.85,height-1.05,.68],[0,height/2,depth/2-.05],caseMat,.68);
    rounded(g,"front-fascia",[width-1.1,height-1.35,.16],[0,height/2,depth/2+.34],mat(faceColor,.5,.12),.55);
    // Raised LCD frame with a recessed dark glass window and legends.
    rounded(g,"lcd-surround",[width-1.9,3.95,.28],[0,height*.765,depth/2+.48],mat(yellow?0x101f30:0x34414b,.38,.32),.3);
    rounded(g,"lcd-bezel",[width-2.25,3.52,.13],[0,height*.765,depth/2+.64],mat(yellow?0x293c4d:0x59656b,.24,.38),.2);
    const lcd=api.meterDisplay(c);
    const tex=sevenSegmentTexture(lcd.display,yellow?"#a9bba8":"#aebcae",yellow?"#17271e":"#18271e");
    const screen=new THREE.Mesh(new THREE.PlaneGeometry(width-2.75,2.82),new THREE.MeshBasicMaterial({map:tex,toneMapped:false}));
    screen.name="نمایشگر دیجیتال";screen.position.set(0,height*.765,depth/2+.72);screen.userData.kind="label";g.add(screen);
    faceLabel(g,model,[0,height*.91,depth/2+.55],[5.6,.42],yellow?"#1a3044":compact?"#1b3044":"#dce2df",yellow?"#f1f4f7":compact?"#e6edf3":"#3e5056");
    faceLabel(g,"DIGITAL MULTIMETER",[0,height*.64,depth/2+.56],[5.6,.34],yellow?"#1a3044":compact?"#1b3044":"#dce2df",yellow?"#dce8ef":compact?"#cbd8e2":"#53636a");
    faceLabel(g,lcd.unit||"V",[width*.31,height*.765-.88,depth/2+.75],[.72,.34],"#a6b7a6","#17231b");
    if(yellow)faceLabel(g,"600V CAT II",[0,height*.57,depth/2+.56],[3.3,.3],"#1b3044","#e4e9ed");
    if(compact)faceLabel(g,"AUTO POWER OFF",[0,height*.57,depth/2+.56],[3.7,.3],"#1b3044","#b9cbd8");
    // Selector well, metallic index ring, tactile grip and a clear pointer.
    const dialY=height*.475,dialZ=depth/2+.76,dialR=compact?1.72:1.92;
    const well=new THREE.Mesh(new THREE.TorusGeometry(dialR+.23,.19,16,64),mat(0x87939a,.3,.72));well.name="selector-well";well.userData={kind:"meter-control",control:"mode",owner:c.id};well.position.set(0,dialY,dialZ);g.add(well);
    const inset=new THREE.Mesh(new THREE.CircleGeometry(dialR+.08,64),mat(yellow?0x25384a:compact?0x101c28:0xc5ccca,.48,.16));inset.name="selector-face";inset.userData={kind:"meter-control",control:"mode",owner:c.id};inset.position.set(0,dialY,dialZ-.02);g.add(inset);
    const dialRing=new THREE.Mesh(new THREE.TorusGeometry(dialR,.13,14,64),mat(0xd0d7d9,.22,.88));dialRing.name="selector-ring";dialRing.userData={kind:"meter-control",control:"mode",owner:c.id};dialRing.position.set(0,dialY,dialZ+.08);g.add(dialRing);
    for(let i=0;i<36;i++){
      const a=i*Math.PI*2/36;
      const tooth=rounded(g,"dial-knurl",[.2,.34,.22],[Math.cos(a)*(dialR-.03),dialY+Math.sin(a)*(dialR-.03),dialZ+.16],mat(0x3c4851,.42,.46),.055);
      tooth.rotation.z=a;tooth.userData.kind="detail";
    }
    const selectorLabels=[{label:"OFF",x:0,y:dialY+dialR+.72},{label:"DCV",x:dialR+.72,y:dialY+.48},{label:"ACV",x:dialR*.66,y:dialY-dialR*.78},{label:"Ω",x:-dialR*.66,y:dialY-dialR*.78},{label:"DCA",x:-dialR-.72,y:dialY+.48}];
    selectorLabels.forEach((item,i)=>faceLabel(g,item.label,[item.x,item.y,dialZ-.02],[1.42,.5],yellow?"#172b40":compact?"#1c2c3c":"#e7e9e5",i===0?"#e0b65e":yellow?"#e2eaf0":"#53646a"));
    const dial=cyl(g,dialR*.72,.78,[0,dialY,dialZ+.28],yellow?0x354656:compact?0x3b4c59:0x7c878b,{kind:"meter-control",control:"mode",owner:c.id});
    dial.userData={kind:"meter-control",control:"mode",owner:c.id};
    const dialCap=cyl(g,dialR*.39,.18,[0,dialY,dialZ+.72],yellow?0x64727b:0x9ba5a8,{kind:"meter-control",control:"mode",owner:c.id},[Math.PI/2,0,0]);dialCap.name="selector-cap";
    const modeAngles={OFF:0,DCV:Math.PI/4,ACV:3*Math.PI/4,OHM:-3*Math.PI/4,DCA:-Math.PI/4};
    const angle=modeAngles[c.mode]??0;
    const pointer=rounded(g,"dial-pointer",[.16,dialR*.95,.15],[Math.sin(angle)*dialR*.43,dialY+Math.cos(angle)*dialR*.43,dialZ+.84],mat(0xf5f7f7,.22,.42),.05);
    pointer.rotation.z=angle;pointer.userData.kind="detail";
    // Dedicated tactile controls and recessed input sockets.
    const buttonY=height*.255,buttonXs=[-2.45,0,2.45];
    [["power",0x64717a],["hold",0xe6c33c],["range",0xe6c33c]].forEach(([control,color],i)=>{
      const x=buttonXs[i],button=cyl(g,.54,.34,[x,buttonY,dialZ],color,{kind:"meter-control",control,owner:c.id});
      button.userData={kind:"meter-control",control,owner:c.id};
      const ring=new THREE.Mesh(new THREE.TorusGeometry(.55,.07,10,32),mat(0x9ba5a8,.3,.62));ring.name="button-ring";ring.userData={kind:"meter-control",control,owner:c.id};ring.position.set(x,buttonY,dialZ+.18);g.add(ring);
      faceLabel(g,control.toUpperCase(),[x,buttonY-.83,dialZ-.02],[1.5,.3],yellow?"#172b40":compact?"#1c2c3c":"#e7e9e5",yellow?"#e9eff2":compact?"#dce5eb":"#53636a");
    });
    const jackY=.92,jackZ=depth/2+.42;
    const jacks=[["com",-3.35,0x22272c,"COM"],["v",-1.12,0xdc343c,"VΩ"],["ma",1.12,0xdc343c,"mA"],["a10",3.35,0xdc343c,"10A"]];
    jacks.forEach(([key,x,col,label])=>{
      const bezel=new THREE.Mesh(new THREE.TorusGeometry(.58,.13,12,36),mat(0xc2cbd0,.26,.84));bezel.name="meter-jack-rim";bezel.userData={kind:"terminal",terminal:c.terminals[key],owner:c.id,key};bezel.position.set(x,jackY,jackZ);g.add(bezel);
      addTerminal(g,c.terminals[key],c.id,key,[x,jackY,jackZ],col,"front");
      faceLabel(g,label,[x,.28,jackZ-.05],[1.22,.34],yellow?"#172b40":compact?"#1c2c3c":"#e7e9e5",yellow?"#eef2f4":compact?"#dce5eb":"#45575d");
    });
    // Grip ribs, corner fasteners and fold-out rear stand.
    for(const side of [-1,1])for(let i=0;i<5;i++){
      const rib=rounded(g,"side-grip",[.16,1.25,.42],[side*(width/2-.3),height*.52-2.5+i*1.15,depth/2+.1],mat(yellow?0xc3a91f:compact?0x192b3b:0x963c33,.82,.02),.12);rib.userData.kind="detail";
    }
    [[-width/2+.8,height-.8],[width/2-.8,height-.8],[-width/2+.8,.8],[width/2-.8,.8]].forEach(([x,y])=>screw(g,[x,y,depth/2+.12]));
    rounded(g,"tilt-stand",[width*.72,.72,2.1],[0,.48,-depth/2-.7],mat(0x252d33,.82,.03),.22);
    addContactShadow(g,width+2,depth+4);objectGroup.add(g);return g;
  }
  function makePlug(position,direction,color,wireId,stack=0){
    const g=new THREE.Group();
    g.position.copy(position.clone().add(direction.clone().multiplyScalar(stack*.18)));
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),direction);
    g.userData={kind:"plug",wire:wireId};
    const sleeve=physical(color,.32,.08,{clearcoat:.62,clearcoatRoughness:.18});
    const metal=physical(0xcbd3d7,.18,.92,{clearcoat:1,clearcoatRoughness:.08});
    const dark=mat(0x1d252b,.84,.025);
    // Exposed banana pin, machined collar and insulated safety shroud.
    const pin=new THREE.Mesh(new THREE.CylinderGeometry(.14,.17,.92,24),metal);pin.position.y=-.2;pin.castShadow=true;g.add(pin);
    const tip=new THREE.Mesh(new THREE.SphereGeometry(.145,16,12),metal);tip.position.y=-.66;g.add(tip);
    const pinGroove=new THREE.Mesh(new THREE.TorusGeometry(.16,.035,8,24),mat(0x87949a,.2,.9));pinGroove.rotation.x=Math.PI/2;pinGroove.position.y=-.38;g.add(pinGroove);
    const collar=new THREE.Mesh(new THREE.CylinderGeometry(.42,.42,.24,32),metal);collar.position.y=.34;collar.castShadow=true;g.add(collar);
    const collarLip=new THREE.Mesh(new THREE.TorusGeometry(.4,.055,10,32),mat(0xe6ecee,.18,.92));collarLip.rotation.x=Math.PI/2;collarLip.position.y=.48;g.add(collarLip);
    const grip=new THREE.Mesh(new THREE.CylinderGeometry(.38,.45,.78,32),sleeve);grip.position.y=.82;grip.castShadow=true;g.add(grip);
    for(let i=0;i<5;i++){
      const rib=new THREE.Mesh(new THREE.TorusGeometry(.405-i*.012,.052,10,32),sleeve);rib.rotation.x=Math.PI/2;rib.position.y=.53+i*.14;g.add(rib);
    }
    const shoulder=new THREE.Mesh(new THREE.CylinderGeometry(.34,.42,.34,28),dark);shoulder.position.y=1.38;g.add(shoulder);
    const strain=new THREE.Mesh(new THREE.CylinderGeometry(.22,.34,.92,24),dark);strain.position.y=1.92;g.add(strain);
    for(let i=0;i<4;i++){
      const ring=new THREE.Mesh(new THREE.TorusGeometry(.245-i*.025,.035,8,24),dark);ring.rotation.x=Math.PI/2;ring.position.y=1.58+i*.19;g.add(ring);
    }
    const cableStub=new THREE.Mesh(new THREE.CylinderGeometry(.19,.24,.36,20),sleeve);cableStub.position.y=2.55;g.add(cableStub);
    wireGroup.add(g);return g;
  }
  function componentFootprint(c){
    const scale=THREE.MathUtils.clamp(Number(c.visualScale)||1,.72,1.55);
    let hx=5.4,hz=3.4;
    if(c.type==="psu"){hx=14.4;hz=14.9;}
    else if(c.type==="resistor"){hx=5.4;hz=3.4;}
    else if(String(c.type||"").startsWith("meter")){
      const compact=c.type==="meterC",yellow=c.type==="meterY";
      const width=compact?8.5:yellow?9.8:9.5,height=compact?17.6:yellow?19.6:19,depth=compact?3.9:yellow?4.7:4.5;
      hx=width/2+.5;hz=c.lay==="flat"?height/2+.7:depth/2+.7;
    }
    hx*=scale;hz*=scale;
    const angle=(Number(c.rotation)||0)*Math.PI/180,cos=Math.abs(Math.cos(angle)),sin=Math.abs(Math.sin(angle));
    const rx=cos*hx+sin*hz+1.15,rz=sin*hx+cos*hz+1.15;
    const x=(c.x-600)/25,z=(c.y-380)/25;
    return {minX:x-rx,maxX:x+rx,minZ:z-rz,maxZ:z+rz};
  }
  function insideFootprint(x,z,rects){return rects.some(r=>x>=r.minX&&x<=r.maxX&&z>=r.minZ&&z<=r.maxZ);}
  function mergeWireParts(parts){
    const positions=[],normals=[],uvs=[],indices=[];let offset=0;
    for(const geometry of parts){
      const p=geometry.getAttribute("position"),n=geometry.getAttribute("normal"),uv=geometry.getAttribute("uv");
      for(let i=0;i<p.count;i++)positions.push(p.getX(i),p.getY(i),p.getZ(i));
      if(n)for(let i=0;i<n.count;i++)normals.push(n.getX(i),n.getY(i),n.getZ(i));
      if(uv)for(let i=0;i<uv.count;i++)uvs.push(uv.getX(i),uv.getY(i));
      if(geometry.index){for(const i of geometry.index.array)indices.push(i+offset);}
      else{for(let i=0;i<p.count;i++)indices.push(i+offset);}
      offset+=p.count;geometry.dispose();
    }
    const merged=new THREE.BufferGeometry();
    merged.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
    if(normals.length)merged.setAttribute("normal",new THREE.Float32BufferAttribute(normals,3));
    if(uvs.length)merged.setAttribute("uv",new THREE.Float32BufferAttribute(uvs,2));
    merged.setIndex(indices);merged.computeBoundingSphere();return merged;
  }
  function straightWireGeometry(points,radius){
    const parts=[],up=new THREE.Vector3(0,1,0);
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],delta=b.clone().sub(a),length=delta.length();
      if(length<.001)continue;
      const geometry=new THREE.CylinderGeometry(radius,radius,length,12,1,false);
      geometry.applyMatrix4(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(.5),new THREE.Quaternion().setFromUnitVectors(up,delta.normalize()),new THREE.Vector3(1,1,1)));
      parts.push(geometry);
    }
    for(let i=1;i<points.length-1;i++){const joint=new THREE.SphereGeometry(radius,12,8);joint.translate(points[i].x,points[i].y,points[i].z);parts.push(joint);}
    if(!parts.length)return new THREE.BufferGeometry();
    return mergeWireParts(parts);
  }
  function routeOnTable(startPoint,endPoint,rects,reserved){
    const step=1.15,limit=Math.max(85,Math.ceil(Math.max(Math.abs(startPoint.x),Math.abs(startPoint.z),Math.abs(endPoint.x),Math.abs(endPoint.z))+28));
    const min=-Math.ceil(limit/step),max=Math.ceil(limit/step),blocked=(x,z)=>insideFootprint(x*step,z*step,rects);
    const nearestOpen=(x,z)=>{
      if(!blocked(x,z))return {x,z};
      for(let r=1;r<=16;r++){
        const candidates=[];
        for(let dx=-r;dx<=r;dx++){const dz=r-Math.abs(dx);candidates.push({x:x+dx,z:z+dz},{x:x+dx,z:z-dz});}
        for(const q of candidates)if(q.x>=min&&q.x<=max&&q.z>=min&&q.z<=max&&!blocked(q.x,q.z))return q;
      }
      return {x,z};
    };
    const start=nearestOpen(Math.round(startPoint.x/step),Math.round(startPoint.z/step));
    const goal=nearestOpen(Math.round(endPoint.x/step),Math.round(endPoint.z/step));
    const keyOf=(x,z,d)=>x+","+z+","+d,parse=k=>k.split(",").map(Number),heap=[];
    const push=node=>{let i=heap.length;heap.push(node);while(i>0){const parent=(i-1)>>1;if(heap[parent].f<=node.f)break;heap[i]=heap[parent];i=parent;}heap[i]=node;};
    const pop=()=>{const first=heap[0],last=heap.pop();if(heap.length){let i=0;while(true){let child=i*2+1;if(child>=heap.length)break;if(child+1<heap.length&&heap[child+1].f<heap[child].f)child++;if(heap[child].f>=last.f)break;heap[i]=heap[child];i=child;}heap[i]=last;}return first;};
    const startKey=keyOf(start.x,start.z,-1),gScore=new Map([[startKey,0]]),came=new Map(),closed=new Set();
    push({key:startKey,x:start.x,z:start.z,d:-1,g:0,f:(Math.abs(goal.x-start.x)+Math.abs(goal.z-start.z))*step});
    let found=null,iterations=0;const dirs=[[1,0],[-1,0],[0,1],[0,-1]];
    while(heap.length&&iterations++<65000){
      const current=pop();if(closed.has(current.key))continue;closed.add(current.key);
      if(current.x===goal.x&&current.z===goal.z){found=current.key;break;}
      for(let d=0;d<4;d++){
        const x=current.x+dirs[d][0],z=current.z+dirs[d][1];if(x<min||x>max||z<min||z>max||blocked(x,z))continue;
        const key=keyOf(x,z,d),turn=current.d!==-1&&current.d!==d?1.8:0,traffic=reserved?.has(x+","+z)&&!(x===goal.x&&z===goal.z)?2.4:0;
        const nextG=current.g+step+turn+traffic;if(nextG>=(gScore.get(key)??Infinity))continue;
        gScore.set(key,nextG);came.set(key,current.key);
        const h=(Math.abs(goal.x-x)+Math.abs(goal.z-z))*step;push({key,x,z,d,g:nextG,f:nextG+h});
      }
    }
    let cells=[];
    if(found){for(let key=found;key;key=came.get(key)){const [x,z]=parse(key);cells.push(new THREE.Vector3(x*step,.45,z*step));}cells.reverse();}
    else{const sx=start.x*step,sz=start.z*step,ex=goal.x*step,ez=goal.z*step;cells=[new THREE.Vector3(sx,.45,sz),new THREE.Vector3(ex,.45,sz),new THREE.Vector3(ex,.45,ez)];}
    if(reserved)for(const p of cells)reserved.add(Math.round(p.x/step)+","+Math.round(p.z/step));
    const first=cells[0],points=[startPoint.clone()];
    if(Math.abs(points.at(-1).x-first.x)>.01)points.push(new THREE.Vector3(first.x,.45,points.at(-1).z));
    if(Math.abs(points.at(-1).z-first.z)>.01)points.push(new THREE.Vector3(first.x,.45,first.z));
    for(let i=1;i<cells.length;i++)points.push(cells[i]);
    if(Math.abs(points.at(-1).x-endPoint.x)>.01)points.push(new THREE.Vector3(endPoint.x,.45,points.at(-1).z));
    if(Math.abs(points.at(-1).z-endPoint.z)>.01)points.push(endPoint.clone());else points.push(endPoint.clone());
    const clean=[];
    for(const point of points){
      if(clean.length&&clean[clean.length-1].distanceToSquared(point)<1e-6)continue;
      while(clean.length>=2){const a=clean[clean.length-2],b=clean[clean.length-1],v1=b.clone().sub(a),v2=point.clone().sub(b);if(v1.lengthSq()&&v2.lengthSq()&&v1.clone().normalize().cross(v2.clone().normalize()).lengthSq()<1e-8&&v1.dot(v2)>0)clean.pop();else break;}
      clean.push(point);
    }
    return clean;
  }
  function endpointRoute(terminalId,rects){
    const point=terminalMap.get(terminalId)?.clone();if(!point)return null;
    const c=currentState?.components.find(item=>Object.values(item.terminals||{}).includes(terminalId));
    const key=c?Object.keys(c.terminals).find(k=>c.terminals[k]===terminalId):null;
    const direction=(terminalDirectionMap.get(terminalId)||new THREE.Vector3(0,1,0)).clone().normalize();
    const points=[point],floorY=.45;let outward=direction.clone(),clear=point.clone();
    if(c?.type==="resistor"){
      const g=componentMap.get(c.id),scale=THREE.MathUtils.clamp(Number(c.visualScale)||1,.72,1.55);
      const top=point.clone();top.y=Math.max(point.y+1.15,(g?.position.y||0)+4.05*scale);points.push(top);
      outward=new THREE.Vector3(key==="a"?-1:1,0,0);if(g){g.updateWorldMatrix(true,false);outward.transformDirection(g.matrixWorld);}
      clear=top.clone().add(outward.clone().multiplyScalar(3.2*scale));
    }else if(String(c?.type||"").startsWith("meter")&&c.lay==="flat"){
      const centerX=(c.x-600)/25,centerZ=(c.y-380)/25,r=rects.find(box=>centerX>=box.minX&&centerX<=box.maxX&&centerZ>=box.minZ&&centerZ<=box.maxZ);
      const dx=(r?r.maxX-centerX:6.2)-Math.abs(point.x-centerX),dz=(r?r.maxZ-centerZ:11)-Math.abs(point.z-centerZ);
      outward=dx<=dz?new THREE.Vector3(point.x>=centerX?1:-1,0,0):new THREE.Vector3(0,0,point.z>=centerZ?1:-1);
      const up=point.clone().add(direction.clone().multiplyScalar(1.7));points.push(up);clear=up.clone().add(outward.clone().multiplyScalar(Math.max(1.8,Math.min(dx,dz)+.5)));
    }else{
      points.push(point.clone().add(direction.clone().multiplyScalar(1.05)));
      clear=point.clone().add(direction.clone().multiplyScalar(c?.type==="psu"?2.9:2.2));
    }
    const horizontal=outward.clone();horizontal.y=0;if(horizontal.lengthSq()<.001)horizontal.set(0,0,1);horizontal.normalize();
    let tries=0;while(insideFootprint(clear.x,clear.z,rects)&&tries++<36)clear.add(horizontal.clone().multiplyScalar(1.15));
    if(points.at(-1).distanceToSquared(clear)>.0001)points.push(clear.clone());
    const floor=clear.clone();floor.y=floorY;points.push(floor);return {points,floor,outward:horizontal};
  }
  function renderWires(state){clear(wireGroup);wireMap.clear();
    const colors={red:0xe33b42,black:0x20242a,blue:0x3478c8,yellow:0xedc83d,teal:0x20a7a1,brown:0xa66a42};
    const rects=state.components.map(componentFootprint),reserved=new Set(),terminalStacks=new Map();
    state.wires.forEach(w=>{
      const a=terminalMap.get(w.from),b=terminalMap.get(w.to);if(!a||!b)return;
      const d1=terminalDirectionMap.get(w.from)||new THREE.Vector3(0,1,0),d2=terminalDirectionMap.get(w.to)||new THREE.Vector3(0,1,0);
      const routeA=endpointRoute(w.from,rects),routeB=endpointRoute(w.to,rects);if(!routeA||!routeB)return;
      const floorRoute=routeOnTable(routeA.floor,routeB.floor,rects,reserved);
      const points=[...routeA.points,...floorRoute.slice(1,-1),...routeB.points.slice().reverse()];
      const wireMat=physical(colors[w.color]||colors.red,.38,.02,{clearcoat:.3,clearcoatRoughness:.28});
      const mesh=new THREE.Mesh(straightWireGeometry(points,.155),wireMat);mesh.userData={kind:"wire",id:w.id};mesh.castShadow=false;mesh.receiveShadow=false;wireGroup.add(mesh);wireMap.set(w.id,mesh);
      [[a,w.from,d1],[b,w.to,d2]].forEach(([point,terminal,direction])=>{const stack=terminalStacks.get(terminal)||0;terminalStacks.set(terminal,stack+1);makePlug(point,direction,colors[w.color]||colors.red,w.id,stack);});
    });
  }
  function render(state){
    currentState=state;clearSelectionOutline();terminalMap.clear();terminalDirectionMap.clear();terminalHitMap.clear();componentMap.clear();wireMap.clear();clear(objectGroup);clear(wireGroup);
    state.components.forEach(c=>{if(c.type==="resistor")makeResistor(c);else if(c.type==="psu")makePSU(c);else makeMeter(c);});
    objectGroup.traverse(o=>{if(!o.isMesh)return;const kind=o.userData?.kind;if(["detail","label","meter-control","contact-shadow","resize-handle"].includes(kind)||o.parent?.userData?.kind==="terminal"){o.castShadow=false;o.receiveShadow=false;}});
    renderWires(state);
    objectGroup.traverse(o=>{if(o.userData?.kind==="label")o.visible=labelsVisible;});
    if(!componentMap.has(selectedComponentId))selectedComponentId=null;updateSelectionOutline();if(!hasAutoFramed&&state.components.length){hasAutoFramed=true;fitAll();}draw();
  }
  function updateComponentPose(id){
    const c=currentState?.components.find(item=>item.id===id),g=componentMap.get(id);if(!c||!g)return;
    const scale=THREE.MathUtils.clamp(Number(c.visualScale)||1,.72,1.55);g.position.set((c.x-600)/25,0,(c.y-380)/25);g.scale.setScalar(scale);g.updateWorldMatrix(true,true);
    Object.values(c.terminals||{}).forEach(terminalId=>{let terminal=null;g.traverse(o=>{if(!terminal&&o.isGroup&&o.userData?.kind==="terminal"&&o.userData.terminal===terminalId)terminal=o;});if(!terminal)return;const point=new THREE.Vector3();terminal.getWorldPosition(point);const direction=terminalDirectionMap.get(terminalId)||new THREE.Vector3(0,1,0);terminalMap.set(terminalId,point.add(direction.clone().multiplyScalar(.68*scale)));});
  }
  function ray(e){const r=canvas.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height)*2+1);raycaster.setFromCamera(pointer,camera);return raycaster.intersectObjects([...objectGroup.children,...wireGroup.children],true);}
  function tagged(obj){while(obj&&obj!==scene){if(obj.userData?.kind)return obj;obj=obj.parent;}return null;}
  function componentForHit(hit){let node=hit;while(node&&node!==scene){if(node.userData?.kind==="component"&&node.userData.id)return node;node=node.parent;}return null;}
  function componentLabel(c){if(!c)return "قطعه";if(c.type==="psu")return "منبع تغذیه DC";if(c.type==="resistor")return "مقاومت "+(c.nominal||"")+" Ω";return "مولتی‌متر "+(c.model||"");}
  function terminalLabel(owner,key){
    if(owner?.type==="psu")return ({ch2n:"پورت CH2− · منفی کانال ۲",ch2p:"پورت CH2+ · مثبت کانال ۲",gnd:"پورت GND · زمین",ch1n:"پورت CH1− · منفی کانال ۱",ch1p:"پورت CH1+ · مثبت کانال ۱"})[key]||"پورت "+key;
    if(String(owner?.type||"").startsWith("meter"))return ({com:"ورودی COM · مشترک",v:"ورودی VΩ · ولتاژ و مقاومت",ma:"ورودی mA · میلی‌آمپر",a10:"ورودی 10A · جریان بالا"})[key]||"ورودی "+key;
    return "ترمینال "+String(key||"")+" مقاومت";
  }
  function terminalDescription(id){const c=currentState?.components.find(item=>Object.values(item.terminals||{}).includes(id));const key=c?Object.keys(c.terminals).find(k=>c.terminals[k]===id):"";return terminalLabel(c,key);}
  function translateLabel(text){
    const raw=String(text||"").trim(),key=raw.toUpperCase();
    const words={"DC POWER SUPPLY":"منبع تغذیه DC","DUAL OUTPUT / CC / CV":"خروجی دوگانه · CC / CV","CURRENT":"تنظیم جریان","VOLTAGE":"تنظیم ولتاژ","CH1":"کانال ۱ · CH1","CH2":"کانال ۲ · CH2","POWER":"روشن / خاموش","OUTPUT":"خروجی","TRACKING":"ردیابی کانال‌ها","CV":"ولتاژ ثابت · CV","CC":"جریان ثابت · CC","DIGITAL MULTIMETER":"مولتی‌متر دیجیتال","V⎓":"ولتاژ DC","V~":"ولتاژ AC","Ω":"مقاومت","A⎓":"جریان DC","A~":"جریان AC","MA":"میلی‌آمپر · mA","HFE":"بهره ترانزیستور · hFE","DIODE":"تست دیود","CAP":"ظرفیت خازنی","OFF":"خاموش","COM":"ورودی مشترک · COM","VΩ":"ورودی ولتاژ / مقاومت · VΩ","10A":"ورودی جریان · 10A"};
    return words[key]||raw;
  }
  function detailLabel(name,c){
    const key=String(name||"").toLowerCase();
    const names={"acrylic-base":"پایهٔ شفاف","acrylic-top":"روکش شفاف","terminal-block":"محفظهٔ ترمینال","lower-chassis":"بدنهٔ منبع تغذیه","front-bezel":"قاب جلویی","front-face":"پنل جلویی","upper-lip":"لبهٔ بالایی","lower-lip":"لبهٔ پایینی","top-vent":"شیار تهویهٔ بالا","side-vent":"شیار تهویهٔ کناری","display-recess":"فرورفتگی نمایشگر","display-glass":"شیشهٔ نمایشگر","knob-knurl":"شیارهای دستگیره","knob-index":"نشانگر دستگیره","rubber-sleeve":"روکش لاستیکی","upper-shoulder":"قسمت بالایی بدنه","lower-bumper":"ضربه‌گیر پایینی","inner-case":"قاب داخلی","front-fascia":"پنل جلویی","lcd-surround":"قاب نمایشگر","lcd-bezel":"حاشیهٔ نمایشگر","dial-knurl":"شیارهای کلید انتخاب حالت","side-grip":"گریپ کناری","tilt-stand":"پایهٔ نگهدارنده","resistor-body":"بدنهٔ مقاومت","resistor-end-cap":"درپوش انتهایی مقاومت","resistor-end-ring":"حلقهٔ انتهایی مقاومت","resistor-color-band":"حلقهٔ رنگی مقدار مقاومت","resistor-lead":"سیم رابط داخلی مقاومت","resistor-spacer":"پایهٔ نگهدارندهٔ مقاومت","mounting-washer":"واشر پایه","binding-post":"پایهٔ اتصال","binding-nut":"مهرهٔ اتصال","screw-head":"سر پیچ","screw-slot":"شیار پیچ","rubber-foot":"پایهٔ لاستیکی","banana-port-rim":"حاشیهٔ پورت خروجی","control-recess":"حاشیهٔ دستگیرهٔ تنظیم","control-knob":"دستگیرهٔ تنظیم","control-ring":"حلقهٔ دستگیره","selector-well":"حاشیهٔ کلید انتخاب","selector-face":"صفحهٔ کلید انتخاب","selector-ring":"حلقهٔ کلید انتخاب","selector-cap":"مرکز کلید انتخاب","button-ring":"حلقهٔ دکمه","meter-jack-rim":"حاشیهٔ ورودی مولتی‌متر","terminal":"ترمینال","detail":"جزئیات قطعه"};
    return names[key]||((key&&key!=="component")?"بخش "+String(name).replaceAll("-"," "):componentLabel(c));
  }
  function describeHit(hit){
    const d=hit?.userData||{},component=componentForHit(hit),c=component?api.componentById(component.userData.id):d.owner?api.componentById(d.owner):d.id?api.componentById(d.id):null,base=componentLabel(c);
    if(d.kind==="terminal")return base+" · "+terminalLabel(c,d.key);
    if(d.kind==="control"){const names={"ch2-current":"تنظیم جریان کانال ۲","ch2-voltage":"تنظیم ولتاژ کانال ۲","ch1-current":"تنظیم جریان کانال ۱","ch1-voltage":"تنظیم ولتاژ کانال ۱",power:"کلید روشن / خاموش",output:"کلید خروجی",tracking:"کلید ردیابی کانال‌ها"};return base+" · "+(names[d.control]||"کنترل "+d.control);}
    if(d.kind==="meter-control"){const names={power:"کلید روشن / خاموش",hold:"کلید نگه‌داشتن مقدار · HOLD",range:"کلید بازهٔ اندازه‌گیری",mode:"کلید انتخاب حالت اندازه‌گیری"};return base+" · "+(names[d.control]||"کنترل "+d.control);}
    if(d.kind==="wire"||d.kind==="plug"){const w=currentState?.wires.find(item=>item.id===(d.id||d.wire));const colors={red:"قرمز",black:"مشکی",blue:"آبی",yellow:"زرد",teal:"فیروزه‌ای",brown:"قهوه‌ای"};return "سیم "+(colors[w?.color]||"")+" · "+(w?terminalDescription(w.from)+" تا "+terminalDescription(w.to):"سیم اتصال");}
    if(d.kind==="label")return base+" · "+translateLabel(hit.name);
    if(d.kind==="detail")return base+" · "+detailLabel(hit.name,c);
    if(d.kind==="component"&&hit.name)return base+" · "+detailLabel(hit.name,c);
    return base;
  }
  function ensureHoverTip(){
    if(hoverTip?.isConnected)return;
    hoverTip=document.createElement("div");hoverTip.setAttribute("role","tooltip");hoverTip.setAttribute("aria-hidden","true");
    Object.assign(hoverTip.style,{position:"fixed",display:"none",zIndex:"2147483647",maxWidth:"min(320px,75vw)",padding:"7px 11px",border:"1px solid rgba(208,224,235,.42)",borderRadius:"7px",background:"rgba(13,22,30,.97)",color:"#f5f8fa",boxShadow:"0 5px 18px rgba(0,0,0,.4)",font:"600 13px/1.55 Arial,sans-serif",textAlign:"right",direction:"rtl",whiteSpace:"normal",pointerEvents:"none"});
    document.body.appendChild(hoverTip);
  }
  function placeHoverTip(x,y){if(!hoverTip)return;const left=Math.min(x+15,window.innerWidth-hoverTip.offsetWidth-8),top=Math.min(y+17,window.innerHeight-hoverTip.offsetHeight-8);hoverTip.style.left=Math.max(8,left)+"px";hoverTip.style.top=Math.max(8,top)+"px";}
  function hideHoverTip(){if(hoverTimer){clearTimeout(hoverTimer);hoverTimer=0;}hoverTarget=null;if(hoverTip){hoverTip.style.display="none";hoverTip.setAttribute("aria-hidden","true");}}
  function updateHoverTip(e,hit){
    hoverX=e.clientX;hoverY=e.clientY;const text=hit?describeHit(hit):"",target=hit?.uuid||"";
    if(!text||!target||drag){hideHoverTip();return;}ensureHoverTip();
    if(target!==hoverTarget){
      if(hoverTimer)clearTimeout(hoverTimer);hoverTarget=target;hoverTip.style.display="none";hoverTip.setAttribute("aria-hidden","true");
      hoverTimer=setTimeout(()=>{hoverTimer=0;if(hoverTarget!==target||drag||!hoverTip)return;hoverTip.textContent=text;hoverTip.style.display="block";hoverTip.setAttribute("aria-hidden","false");placeHoverTip(hoverX,hoverY);},380);
    }else if(hoverTip.style.display!=="none")placeHoverTip(hoverX,hoverY);
  }
  function nearestTerminal(e){
    const rect=canvas.getBoundingClientRect();let best=20*20,nearest=null;
    for(const [id,world] of terminalMap){
      const p=world.clone().project(camera);if(p.z< -1||p.z>1)continue;
      const x=rect.left+(p.x+1)*rect.width/2,y=rect.top+(1-p.y)*rect.height/2,dx=e.clientX-x,dy=e.clientY-y,distance=dx*dx+dy*dy;
      if(distance<=best){const hit=terminalHitMap.get(id);if(hit){best=distance;nearest=hit;}}
    }
    return nearest;
  }
  function selectorScreenCenter(owner){
    const group=componentMap.get(owner),face=group?.getObjectByName("selector-face");
    if(!group||!face)return null;
    group.updateWorldMatrix(true,true);
    const point=face.getWorldPosition(new THREE.Vector3()).project(camera),rect=canvas.getBoundingClientRect();
    return {x:rect.left+(point.x+1)*rect.width/2,y:rect.top+(1-point.y)*rect.height/2};
  }
  function modeForDialPointer(owner,e){
    const center=selectorScreenCenter(owner);if(!center)return null;
    const angle=Math.atan2(e.clientY-center.y,e.clientX-center.x);
    const positions=[["OFF",-Math.PI/2],["DCV",-Math.PI/4],["ACV",Math.PI/4],["OHM",3*Math.PI/4],["DCA",-3*Math.PI/4]];
    let best=positions[0],distance=Infinity;
    for(const item of positions){let delta=Math.abs(angle-item[1]);delta=Math.min(delta,Math.PI*2-delta);if(delta<distance){distance=delta;best=item;}}
    return best[0];
  }
  function pick(e){
    const hits=ray(e).map(h=>tagged(h.object)).filter(Boolean);
    const priority=e.button===2?["wire","plug","resize-handle","terminal","control","meter-control"]:["resize-handle","terminal","control","meter-control"];
    for(const kind of priority){const hit=hits.find(h=>h.userData.kind===kind);if(hit)return hit;}
    const near=nearestTerminal(e);if(near)return near;
    const secondary=e.button===2?["label","detail","component"]:["label","detail","wire","plug","component"];
    for(const kind of secondary){const hit=hits.find(h=>h.userData.kind===kind);if(hit)return hit;}
    return hits[0]||null;
  }
  function ground(e){const r=canvas.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height)*2+1);raycaster.setFromCamera(pointer,camera);const v=new THREE.Vector3();return raycaster.ray.intersectPlane(plane,v)?v:null;}
  function toModel(v){return {x:600+v.x*25,y:380+v.z*25};}
  canvas.addEventListener("pointermove",e=>{
    if(drag?.kind==="resize"){const delta=drag.startY-e.clientY;if(Math.abs(delta)<2&&!drag.moved)return;const c=api.componentById(drag.id);if(c){if(!drag.moved){api.beginDrag();drag.moved=true;}c.visualScale=THREE.MathUtils.clamp(drag.startScale+delta*.008,.72,1.55);const movingId=drag.id;if(!dragRenderRaf)dragRenderRaf=requestAnimationFrame(()=>{dragRenderRaf=0;updateComponentPose(movingId);if(performance.now()-lastDragWireUpdate>=45){lastDragWireUpdate=performance.now();renderWires(currentState);}selectionOutline?.update();draw();});}return;}if(drag?.kind==="part"){if(!drag.moved&&Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<4)return;if(!drag.moved){api.beginDrag();drag.moved=true;}const p=ground(e);if(p){const q=toModel(p);const c=api.componentById(drag.id);if(c){c.x=q.x;c.y=q.y;if(!dragRenderRaf)dragRenderRaf=requestAnimationFrame(()=>{dragRenderRaf=0;updateComponentPose(drag.id);if(performance.now()-lastDragWireUpdate>=45){lastDragWireUpdate=performance.now();renderWires(currentState);}selectionOutline?.update();draw();});}}return;}
    if(drag?.kind==="knob"){const delta=drag.lastY-e.clientY;if(Math.abs(delta)>=12){api.control(drag.control,drag.owner);drag.lastY=e.clientY;drag.moved=true;}return;}
    if(drag?.kind==="dial"){const mode=modeForDialPointer(drag.owner,e);if(mode){const meter=api.componentById(drag.owner);if(meter&&meter.mode!==mode){api.setMeterMode(drag.owner,mode);drag.moved=true;}}return;}
    if(wirePreviewStart)updateWirePreview(e);
    const hit=pick(e),visual=hit?.userData.kind==="terminal"?(hit.userData.terminal?hit.parent:hit):hit;
    if(hovered&&hovered!==visual)hovered.scale.setScalar(1);
    if(visual?.userData.kind==="terminal"&&hovered!==visual){visual.scale.setScalar(1.16);hovered=visual;}else if(!visual||visual.userData.kind!=="terminal")hovered=null;
    updateHoverTip(e,hit);
    canvas.style.cursor=hit?.userData.kind==="terminal"?"crosshair":hit?.userData.kind==="resize-handle"?"nwse-resize":hit?"pointer":"grab";
  });
  canvas.addEventListener("pointerleave",()=>hideHoverTip());
  canvas.addEventListener("pointerdown",e=>{
    hideHoverTip();
    if(e.button===2){e.preventDefault();e.stopImmediatePropagation();return;}if(e.button!==0)return;
    const hit=pick(e);if(!hit){selectedComponentId=null;updateSelectionOutline();api.selectComponent(null);drag={kind:"orbit"};return;}const d=hit.userData;
    if(d.kind==="resize-handle"){const c=api.componentById(d.id);if(!c)return;drag={kind:"resize",id:d.id,startY:e.clientY,startScale:Number(c.visualScale)||1,moved:false};canvas.setPointerCapture(e.pointerId);controls.enabled=false;return;}if(d.kind==="terminal"){if(wirePreviewStart)clearWirePreview();else wirePreviewStart=terminalMap.get(d.terminal)?.clone()||null;api.selectTerminal(d.terminal);return;}
    if(d.kind==="wire"||d.kind==="plug"){selectedComponentId=null;updateSelectionOutline();api.selectComponent(null);selectedWire=d.id||d.wire;api.selectWire(selectedWire);return;}
    if(d.kind==="control"){if(d.control==="output"||d.control==="power"||d.control==="tracking"){api.control(d.control);return;}drag={kind:"knob",control:d.control,owner:d.owner,lastY:e.clientY,moved:false};canvas.setPointerCapture(e.pointerId);controls.enabled=false;return;}
    if(d.kind==="meter-control"){if(d.control!=="mode"){api.meterControl(d.control,d.owner);return;}drag={kind:"dial",owner:d.owner,lastY:e.clientY,moved:false};canvas.setPointerCapture(e.pointerId);controls.enabled=false;return;}
    if(d.kind==="component"||d.kind==="detail"||d.kind==="label"){const target=componentForHit(hit);if(!target)return;const id=target.userData.id;selectedComponentId=id;updateSelectionOutline();api.selectComponent(id);drag={kind:"part",id,startX:e.clientX,startY:e.clientY,moved:false};canvas.setPointerCapture(e.pointerId);controls.enabled=false;}
  });
  canvas.addEventListener("pointerup",()=>{if(drag?.kind==="part"&&!drag.moved)window.dispatchEvent(new CustomEvent("dc:component-clicked",{detail:{id:drag.id}}));if((drag?.kind==="part"||drag?.kind==="resize")&&drag.moved)api.finishDrag();if(drag?.kind==="knob"&&!drag.moved)api.control(drag.control,drag.owner);if(drag?.kind==="dial"&&!drag.moved)api.meterControl("mode",drag.owner);drag=null;controls.enabled=true;});
  canvas.addEventListener("contextmenu",e=>{e.preventDefault();if(suppressContextMenu){suppressContextMenu=false;return;}const hit=pick(e);if(hit?.userData.kind==="wire"||hit?.userData.kind==="plug")api.deleteWire(hit.userData.id||hit.userData.wire);});
  canvas.addEventListener("wheel",e=>{const hit=pick(e);if(hit?.userData.kind==="control")api.control(hit.userData.control,hit.userData.owner);else if(hit?.userData.kind==="meter-control")api.meterControl(hit.userData.control,hit.userData.owner);},{passive:true});
  document.addEventListener("dc:activate",()=>{active=true;resize.disconnect();resize.observe(stage);draw();});
  document.addEventListener("dc:deactivate",()=>{active=false;if(raf)cancelAnimationFrame(raf);raf=0;clearWirePreview();hideHoverTip();api.cancelWire();});
  function dropPoint(clientX,clientY){const p=ground({clientX,clientY});return p?toModel(p):{x:600,y:380};}
  function topView(){
    const bounds=new THREE.Box3().setFromObject(objectGroup);bounds.expandByObject(desk);const center=bounds.getCenter(new THREE.Vector3());
    const sphere=objectGroup.children.length?bounds.getBoundingSphere(new THREE.Sphere()):new THREE.Sphere(center,18);
    const radius=Math.max(8,sphere.radius),fov=THREE.MathUtils.degToRad(camera.fov),aspect=Math.max(.5,camera.aspect);
    const distance=THREE.MathUtils.clamp(Math.max(radius/Math.sin(fov/2),radius/Math.sin(Math.atan(Math.tan(fov/2)*aspect)))*1.12,18,160);
    camera.up.set(0,0,-1);controls.target.copy(center);camera.position.set(center.x,center.y+distance,center.z+.001);controls.update();draw();
  }
  function perspective(){if(objectGroup.children.length){fitAll();return;}camera.up.set(0,1,0);camera.position.set(0,65,85);controls.target.set(0,0,0);controls.minDistance=.5;controls.maxDistance=Infinity;controls.update();draw();}
  function fitAll(){
    if(!objectGroup.children.length){perspective();return;}
    const bounds=new THREE.Box3().setFromObject(objectGroup);bounds.expandByObject(desk);const center=bounds.getCenter(new THREE.Vector3()),sphere=bounds.getBoundingSphere(new THREE.Sphere());camera.up.set(0,1,0);
    const radius=Math.max(8,sphere.radius),fov=THREE.MathUtils.degToRad(camera.fov),aspect=Math.max(.5,camera.aspect);
    const vertical=radius/Math.sin(fov/2),horizontal=radius/Math.sin(Math.atan(Math.tan(fov/2)*aspect));
    const distance=THREE.MathUtils.clamp(Math.max(vertical,horizontal)*1.12,18,160);
    const direction=new THREE.Vector3(.48,.62,.78).normalize();
    controls.target.copy(center);camera.position.copy(center.clone().add(direction.multiplyScalar(distance)));
    controls.minDistance=.5;controls.maxDistance=Infinity;
    controls.update();draw();
  }
  function focus(id){const g=componentMap.get(id);if(!g)return;const p=new THREE.Vector3();g.getWorldPosition(p);const type=currentState?.components.find(c=>c.id===id)?.type;p.y+=type?.startsWith("meter")?9:type==="psu"?8:1.5;controls.target.copy(p);const offset=type==="psu"?new THREE.Vector3(0,30,48):type==="resistor"?new THREE.Vector3(0,8,12):new THREE.Vector3(0,15,20);camera.position.copy(p.clone().add(offset));controls.update();draw();}
  function rotateView(){camera.position.applyAxisAngle(new THREE.Vector3(0,1,0),.16);controls.update();draw();}
  function zoomBy(factor){const offset=camera.position.clone().sub(controls.target).multiplyScalar(1/factor);camera.position.copy(controls.target.clone().add(offset));controls.update();draw();}
  function setZoom(value){const distance=Math.max(.5,55.6*100/Number(value||100)),offset=camera.position.clone().sub(controls.target).normalize().multiplyScalar(distance);camera.position.copy(controls.target.clone().add(offset));controls.update();draw();}
  function getZoom(){return 55.6*100/Math.max(.001,camera.position.distanceTo(controls.target));}
   function panBy(horizontal,vertical){const distance=camera.position.distanceTo(controls.target),forward=new THREE.Vector3();camera.getWorldDirection(forward);const right=new THREE.Vector3().crossVectors(forward,new THREE.Vector3(0,1,0)).normalize();if(right.lengthSq()<.001)right.set(1,0,0);const screenUp=new THREE.Vector3().crossVectors(new THREE.Vector3(0,1,0),right).normalize();const movement=right.multiplyScalar(horizontal*distance*.09).add(screenUp.multiplyScalar(vertical*distance*.09));camera.position.add(movement);controls.target.add(movement);controls.update();draw();}
  function setGridVisible(value){grid.visible=!!value;draw();}
  function setLabelsVisible(value){labelsVisible=!!value;objectGroup.traverse(o=>{if(o.userData?.kind==="label")o.visible=labelsVisible;});draw();}
  function setQuality(value){quality=value||"auto";const ratio=quality==="low"?1:Math.min(devicePixelRatio||1,2);renderer.setPixelRatio(ratio);key.shadow.mapSize.set(quality==="low"?512:quality==="high"?1536:768,quality==="low"?512:quality==="high"?1536:768);key.shadow.needsUpdate=true;renderer.setSize(stage.clientWidth,stage.clientHeight,false);draw();}
  function projectTerminal(id){const p=terminalMap.get(id);if(!p)return null;const v=p.clone().project(camera),r=canvas.getBoundingClientRect();return {x:r.left+(v.x+1)*r.width/2,y:r.top+(1-v.y)*r.height/2};}
  window.dc3dTestAPI={projectResizeHandle(id){const g=componentMap.get(id),o=g?.getObjectByName("dc-resize-handle");if(!o)return null;const p=new THREE.Vector3();o.getWorldPosition(p);p.project(camera);const r=canvas.getBoundingClientRect();return {x:r.left+(p.x+1)*r.width/2,y:r.top+(1-p.y)*r.height/2};},projectTerminal,hitAt(x,y){const r=canvas.getBoundingClientRect();pointer.set((x-r.left)/r.width*2-1,-((y-r.top)/r.height)*2+1);raycaster.setFromCamera(pointer,camera);return raycaster.intersectObjects([...objectGroup.children,...wireGroup.children],true).map(h=>tagged(h.object)?.userData).filter(Boolean).slice(0,5);},projectComponent(id){const g=componentMap.get(id);if(!g)return null;const p=new THREE.Vector3();g.getWorldPosition(p);const type=currentState?.components.find(c=>c.id===id)?.type;p.y+=type?.startsWith("meter")?9:type==="psu"?8:1.5;p.project(camera);const r=canvas.getBoundingClientRect();return {x:r.left+(p.x+1)*r.width/2,y:r.top+(1-p.y)*r.height/2};},projectModel(x,y){const p=new THREE.Vector3((x-600)/25,.03,(y-380)/25).project(camera),r=canvas.getBoundingClientRect();return {x:r.left+(p.x+1)*r.width/2,y:r.top+(1-p.y)*r.height/2};},projectWire(id){const o=wireMap.get(id);if(!o)return null;const attr=o.geometry.attributes.position,r=canvas.getBoundingClientRect(),step=Math.max(1,Math.floor(attr.count/90));for(let i=0;i<attr.count;i+=step){const p=new THREE.Vector3().fromBufferAttribute(attr,i);o.localToWorld(p);const v=p.clone().project(camera);if(v.z< -1||v.z>1)continue;const x=r.left+(v.x+1)*r.width/2,y=r.top+(1-v.y)*r.height/2;pointer.set((x-r.left)/r.width*2-1,-((y-r.top)/r.height)*2+1);raycaster.setFromCamera(pointer,camera);const hit=raycaster.intersectObjects([...objectGroup.children,...wireGroup.children],true).map(h=>tagged(h.object)).find(Boolean);if(hit?.userData.kind==="wire"&&hit.userData.id===id)return {x,y};}o.geometry.computeBoundingSphere();const p=o.geometry.boundingSphere.center.clone();o.localToWorld(p);p.project(camera);return {x:r.left+(p.x+1)*r.width/2,y:r.top+(1-p.y)*r.height/2};},projectControl(owner,control){let found=null;objectGroup.traverse(o=>{if(!found&&o.userData?.owner===owner&&o.userData?.control===control)found=o;});if(!found)return null;const p=new THREE.Vector3();found.getWorldPosition(p);p.project(camera);const r=canvas.getBoundingClientRect();return {x:r.left+(p.x+1)*r.width/2,y:r.top+(1-p.y)*r.height/2};},rotateCamera:rotateView,cameraPose:()=>camera.position.toArray(),wirePreviewActive:()=>!!wirePreviewStart,samplePixels(){renderer.render(scene,camera);const gl=renderer.getContext(),w=renderer.domElement.width,h=renderer.domElement.height;const a=new Uint8Array(16*4);gl.readPixels(Math.max(0,Math.floor(w/2)-2),Math.max(0,Math.floor(h/2)-2),4,4,gl.RGBA,gl.UNSIGNED_BYTE,a);return {width:w,height:h,nonzero:[...a].filter(v=>v>10).length};},getRenderStats:()=>({drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,isWebGL2:renderer.capabilities.isWebGL2,maxTextureSize:renderer.capabilities.maxTextureSize}),getMaterialProfile:()=>({deskMetalness:deskMat.metalness,deskRoughness:deskMat.roughness,deskBumpScale:deskMat.bumpScale,environment:!!scene.environment,environmentIntensity:scene.environmentIntensity,shadowMapType:renderer.shadowMap.type,shadowMapEnabled:renderer.shadowMap.enabled}),getFrameCount:()=>frameCount,getGridVisible:()=>grid.visible,getLabelsVisible:()=>labelsVisible,getQuality:()=>quality,getPixelRatio:()=>renderer.getPixelRatio(),dropPoint};
  canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();canvas.style.display="none";const fallback=stage.querySelector("#dcSvg");if(fallback)fallback.style.display="block";api.setToast("ارتباط WebGL قطع شد؛ نمای دوبعدی جایگزین فعال شد.");});
  canvas.addEventListener("webglcontextrestored",()=>{canvas.style.display="block";const fallback=stage.querySelector("#dcSvg");if(fallback)fallback.style.display="none";render(currentState);api.setToast("صحنه سه‌بعدی بازیابی شد.");});
  resize.observe(stage);active=!document.getElementById("tab-dc")?.hidden;
  // The DC tab is initially hidden. Keep the renderer in sync with the actual tab
  // visibility instead of relying on a custom event that the tab switcher does not emit.
  const dcPanel=document.getElementById("tab-dc");
  const syncDCVisibility=()=>{const visible=!!dcPanel&&!dcPanel.hidden&&dcPanel.classList.contains("active");if(visible===active)return;active=visible;if(visible){resize.disconnect();resize.observe(stage);draw();}else{if(raf)cancelAnimationFrame(raf);raf=0;clearWirePreview();hideHoverTip();}};
  const visibilityObserver=new MutationObserver(syncDCVisibility);
  if(dcPanel)visibilityObserver.observe(dcPanel,{attributes:true,attributeFilter:["class","hidden"]});
  syncDCVisibility();
  window.dc3dViewAPI={setGridVisible,setLabelsVisible,setQuality,setZoom,getZoom,panBy,zoomBy,rotateView,topView,perspective,fitAll,focus,getGridVisible:()=>grid.visible,getLabelsVisible:()=>labelsVisible,getQuality:()=>quality,getPixelRatio:()=>renderer.getPixelRatio()};window.dispatchEvent(new Event("dc:view-ready"));
  controls.addEventListener("change",()=>window.dispatchEvent(new CustomEvent("dc:camera-change",{detail:{zoom:getZoom()}})));
  return {render,dropPoint,topView,perspective,fitAll,focus,rotateView,zoomBy,setZoom,setGridVisible,setLabelsVisible,setQuality,getZoom,getFrameCount:()=>frameCount,dispose(){disposed=true;resize.disconnect();visibilityObserver.disconnect();controls.dispose();clearWirePreview();hideHoverTip();hoverTip?.remove();hoverTip=null;clearSelectionOutline();previewMat.dispose();clear(objectGroup);clear(wireGroup);scene.remove(workbenchGroup);disposeTree(workbenchGroup);contactShadowTexture.dispose();disposePBRTexture(scene.environment);renderer.dispose();}};
}