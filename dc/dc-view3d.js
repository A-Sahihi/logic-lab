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
  const terminalMap=new Map(),terminalDirectionMap=new Map(),componentMap=new Map(),wireMap=new Map();let currentState=null,selectedWire=null,selectedComponentId=null,selectionOutline=null,wireStart=null,drag=null,hovered=null,raf=0,dragRenderRaf=0,active=false,disposed=false,frameCount=0,quality="auto",labelsVisible=true,hasAutoFramed=false;
  const pbrMaterials=createPBRMaterialFactories();
  const mat=pbrMaterials.standard;
  const physical=pbrMaterials.physical;
  function rounded(parent,name,size,pos,material,radius=.35,userData={}){const o=new THREE.Mesh(new RoundedBoxGeometry(size[0],size[1],size[2],5,radius),material);o.name=name;o.position.set(...pos);o.castShadow=true;o.receiveShadow=true;o.userData={...userData,kind:userData.kind||"component",id:userData.id||parent.userData?.id};parent.add(o);return o;}
  function lineTube(parent,points,radius,material){const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,28,radius,8,false),material);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;}
  function faceLabel(parent,text,pos,size=[2,.55],bg="#1d2b35",fg="#edf5f8"){const mesh=new THREE.Mesh(new THREE.PlaneGeometry(size[0],size[1]),new THREE.MeshBasicMaterial({map:textTexture([text],512,128,bg,fg),transparent:true,toneMapped:false}));mesh.position.set(...pos);mesh.userData.kind="label";parent.add(mesh);return mesh;}
  function screw(parent,pos){const base=new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,.18,24),mat(0x9ba5ab,.28,.82));base.position.set(...pos);base.castShadow=true;parent.add(base);const slot=new THREE.Mesh(new THREE.BoxGeometry(.34,.035,.06),mat(0x26313a,.35,.7));slot.position.set(pos[0],pos[1]+.105,pos[2]);parent.add(slot);}
  function foot(parent,pos){const f=new THREE.Mesh(new THREE.CylinderGeometry(.55,.62,.48,24),mat(0x171b20,.86,.02));f.position.set(...pos);f.castShadow=true;parent.add(f);}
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
  function updateWirePreview(e){if(!wirePreviewStart)return;const p=ground(e);if(!p)return;const mid=wirePreviewStart.clone().add(p).multiplyScalar(.5);mid.y-=1.2;const curve=new THREE.CatmullRomCurve3([wirePreviewStart,wirePreviewStart.clone().add(new THREE.Vector3(0,2,0)),mid.clone().add(new THREE.Vector3(0,1,0)),p.clone().add(new THREE.Vector3(0,2,0)),p]);if(!wirePreview){wirePreview=new THREE.Mesh(new THREE.TubeGeometry(curve,24,.27,8,false),previewMat);scene.add(wirePreview);}else{wirePreview.geometry.dispose();wirePreview.geometry=new THREE.TubeGeometry(curve,24,.27,8,false);}draw();}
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
  function addTerminal(parent,id,owner,key,pos,color,orientation="front"){const g=new THREE.Group();g.position.set(...pos);g.userData={kind:"terminal",terminal:id,owner,key};parent.add(g);const front=orientation==="front";const axis=front?new THREE.Vector3(0,0,1):new THREE.Vector3(0,1,0);const stem=new THREE.Mesh(new THREE.CylinderGeometry(.48,.54,.72,32),mat(color,.3,.52));stem.rotation.x=front?Math.PI/2:0;stem.position.copy(axis.clone().multiplyScalar(.3));stem.castShadow=true;g.add(stem);const ring=new THREE.Mesh(new THREE.TorusGeometry(.49,.085,12,32),mat(0xd8e0e4,.2,.9));if(front)ring.position.z=.68;else{ring.position.y=.68;ring.rotation.x=Math.PI/2;}g.add(ring);const hole=new THREE.Mesh(new THREE.CylinderGeometry(.22,.22,.08,24),mat(0x11171d,.3,.25));hole.rotation.x=front?Math.PI/2:0;if(front)hole.position.z=.71;else hole.position.y=.71;g.add(hole);const hit=new THREE.Mesh(new THREE.SphereGeometry(.7,14,12),new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));hit.position.copy(axis.clone().multiplyScalar(.35));hit.userData={kind:"terminal",terminal:id,owner,key};g.add(hit);parent.updateWorldMatrix(true,false);const world=new THREE.Vector3(...pos);parent.localToWorld(world);const worldAxis=axis.clone().transformDirection(parent.matrixWorld);terminalMap.set(id,world.clone().add(worldAxis.clone().multiplyScalar(.68)));terminalDirectionMap.set(id,worldAxis);return g;}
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
      const b=new THREE.Mesh(new THREE.CylinderGeometry(.3,.3,.9,32),spacer);b.position.set(x,1.66,z);b.castShadow=true;g.add(b);
      const washer=new THREE.Mesh(new THREE.TorusGeometry(.38,.07,10,32),mat(0xc3d0d1,.22,.78));washer.position.set(x,2.22,z);g.add(washer);
      screw(g,[x,2.76,z]);foot(g,[x,.12,z]);
    });
    const ceramic=Number(c.powerRating||0)>2,bodyRadius=ceramic?.72:.54,bodyLength=ceramic?4.7:4.05;
    const bodyMat=ceramic?pbrMaterials.ceramic(0xf0eee4,{roughness:.38,metalness:.015,clearcoat:.42,clearcoatRoughness:.22}):pbrMaterials.polymer(0xe7d4b3,{roughness:.38,metalness:.035,clearcoat:.42,clearcoatRoughness:.22});
    const body=new THREE.Mesh(new THREE.CylinderGeometry(bodyRadius,bodyRadius,bodyLength,48,1,false),bodyMat);
    body.rotation.z=Math.PI/2;body.position.set(0,1.72,0);body.castShadow=true;body.receiveShadow=true;g.add(body);
    for(const side of [-1,1]){
      const cap=new THREE.Mesh(new THREE.CylinderGeometry(bodyRadius*.92,bodyRadius*.92,.24,40),physical(0xb7bfc2,.25,.62));
      cap.rotation.z=Math.PI/2;cap.position.set(side*(bodyLength/2-.05),1.72,0);g.add(cap);
      const shoulder=new THREE.Mesh(new THREE.TorusGeometry(bodyRadius*.9,.055,10,40),mat(0x9ea7aa,.22,.76));
      shoulder.rotation.y=Math.PI/2;shoulder.position.set(side*(bodyLength/2-.17),1.72,0);g.add(shoulder);
    }
    resistorBands(c.nominal).forEach((col,i)=>{
      const x=-1.42+i*.92;
      const band=new THREE.Mesh(new THREE.CylinderGeometry(bodyRadius*1.012,bodyRadius*1.012,.19,40),pbrMaterials.polymer(col,{roughness:.42,metalness:.02,clearcoat:.25}));
      band.rotation.z=Math.PI/2;band.position.set(x,1.72,0);g.add(band);
    });
    const leadMat=mat(0xb8c2c7,.2,.9);
    lineTube(g,[[-bodyLength/2,1.72,0],[-2.85,1.72,.02],[-3.5,1.82,.12],[-4.12,2.0,.16]],.075,leadMat);
    lineTube(g,[[bodyLength/2,1.72,0],[2.85,1.72,.02],[3.5,1.82,.12],[4.12,2.0,.16]],.075,leadMat);
    // Insulated terminal blocks with knurled binding nuts.
    for(const [key,x] of [["a",-4.2],["b",4.2]]){
      const block=rounded(g,"terminal-block",[1.1,.72,1.05],[x,1.5,0],mat(0x39454d,.42,.34),.18);
      const post=new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,.42,32),physical(0xb4c0c5,.22,.86));post.position.set(x,2.12,0);g.add(post);
      const nut=new THREE.Mesh(new THREE.TorusGeometry(.31,.075,10,32),mat(0xe0c17a,.24,.82));nut.position.set(x,2.36,0);g.add(nut);
      addTerminal(g,c.terminals[key],c.id,key,[x,2.4,0],0xc58a34,"top");
    }
    const label=new THREE.Mesh(new THREE.PlaneGeometry(2.7,.82),new THREE.MeshBasicMaterial({map:textTexture([c.nominal+" Ω"],512,160,"#fffdf4","#164f87"),transparent:true,toneMapped:false}));
    label.rotation.x=-Math.PI/2;label.position.set(0,2.73,1.55);label.userData.kind="label";g.add(label);
    const etched=new THREE.Mesh(new THREE.PlaneGeometry(2.5,.34),new THREE.MeshBasicMaterial({map:textTexture(["LAB RESISTOR"],512,96,"#d7e9e6","#58716d"),transparent:true,toneMapped:false}));
    etched.rotation.x=-Math.PI/2;etched.position.set(0,2.73,-1.7);etched.userData.kind="label";g.add(etched);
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
    const vals=[states[0].current.toFixed(2),states[1].voltage.toFixed(2),states[2].current.toFixed(2),states[3].voltage.toFixed(2)];
    const units=["A","V","A","V"],labels=["CH2","CH2","CH1","CH1"],xs=[-9.9,-3.35,3.35,9.9];
    // Four recessed, glass-covered LED displays with independent bezels.
    vals.forEach((v,i)=>{
      const x=xs[i];
      rounded(g,"display-recess",[5.95,4.15,.28],[x,13.0,15.37],mat(0x20282e,.28,.42),.24);
      rounded(g,"display-glass",[5.48,3.55,.12],[x,13.0,15.57],physical(0x0b1217,.12,.12,{clearcoat:1,clearcoatRoughness:.06}),.14);
      const t=new THREE.Mesh(new THREE.PlaneGeometry(5.02,3.05),new THREE.MeshBasicMaterial({map:sevenSegmentTexture(v,"#080d12",i%2===0?"#ff637b":"#78e4d2"),toneMapped:false}));
      t.position.set(x,13.0,15.66);t.userData.kind="label";g.add(t);
      faceLabel(g,labels[i]+"  "+units[i],[x,15.12,15.61],[2.7,.38],"#34414b","#e5edf2");
      for(const dx of [-2.65,2.65]){const led=new THREE.Mesh(new THREE.SphereGeometry(.075,12,8),physical(0x5a9f83,.2,.1,{emissive:0x2c8d66,emissiveIntensity:.35}));led.position.set(x+dx,14.55,15.65);g.add(led);}
    });
    faceLabel(g,"DC POWER SUPPLY",[0,10.65,15.48],[4.8,.56],"#34414b","#f0f4f6");
    faceLabel(g,"DUAL OUTPUT / CC / CV",[0,10.0,15.48],[7.2,.42],"#34414b","#b9cbd5");
    const knobXs=[-9.2,-3.1,3.1,9.2],controlsList=["ch2-current","ch2-voltage","ch1-current","ch1-voltage"];
    knobXs.forEach((x,i)=>{
      const control=controlsList[i],angle=[-.5,.2,-.35,.55][i];
      const recess=new THREE.Mesh(new THREE.TorusGeometry(1.42,.18,16,48),mat(0x202a32,.48,.52));recess.position.set(x,7.55,15.48);g.add(recess);
      const base=cyl(g,1.23,.56,[x,7.55,15.66],0x77838b,{kind:"detail",owner:c.id});
      const ring=new THREE.Mesh(new THREE.TorusGeometry(1.2,.11,12,48),mat(0xc0c8cc,.28,.72));ring.position.set(x,7.55,15.98);g.add(ring);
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
      const well=new THREE.Mesh(new THREE.TorusGeometry(.64,.12,12,36),mat(0xc2cbd0,.3,.75));well.position.set(x,1.6,15.5);g.add(well);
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
    const lcd=api.meterDisplay(c),connected=api.state.wires.some(w=>Object.values(c.terminals).includes(w.from)||Object.values(c.terminals).includes(w.to));
    const tex=sevenSegmentTexture(connected?lcd.display:"0.00",yellow?"#a9bba8":"#aebcae",yellow?"#17271e":"#18271e");
    const screen=new THREE.Mesh(new THREE.PlaneGeometry(width-2.75,2.82),new THREE.MeshBasicMaterial({map:tex,toneMapped:false}));
    screen.position.set(0,height*.765,depth/2+.72);screen.userData.kind="label";g.add(screen);
    faceLabel(g,model,[0,height*.91,depth/2+.55],[5.6,.42],yellow?"#1a3044":compact?"#1b3044":"#dce2df",yellow?"#f1f4f7":compact?"#e6edf3":"#3e5056");
    faceLabel(g,"DIGITAL MULTIMETER",[0,height*.64,depth/2+.56],[5.6,.34],yellow?"#1a3044":compact?"#1b3044":"#dce2df",yellow?"#dce8ef":compact?"#cbd8e2":"#53636a");
    faceLabel(g,lcd.unit||"V",[width*.31,height*.765-.88,depth/2+.75],[.72,.34],"#a6b7a6","#17231b");
    if(yellow)faceLabel(g,"600V CAT II",[0,height*.57,depth/2+.56],[3.3,.3],"#1b3044","#e4e9ed");
    if(compact)faceLabel(g,"AUTO POWER OFF",[0,height*.57,depth/2+.56],[3.7,.3],"#1b3044","#b9cbd8");
    // Selector well, metallic index ring, tactile grip and a clear pointer.
    const dialY=height*.475,dialZ=depth/2+.76,dialR=compact?1.72:1.92;
    const well=new THREE.Mesh(new THREE.TorusGeometry(dialR+.23,.19,16,64),mat(0x87939a,.3,.72));well.position.set(0,dialY,dialZ);g.add(well);
    const inset=new THREE.Mesh(new THREE.CircleGeometry(dialR+.08,64),mat(yellow?0x25384a:compact?0x101c28:0xc5ccca,.48,.16));inset.position.set(0,dialY,dialZ-.02);g.add(inset);
    const dialRing=new THREE.Mesh(new THREE.TorusGeometry(dialR,.13,14,64),mat(0xd0d7d9,.22,.88));dialRing.position.set(0,dialY,dialZ+.08);g.add(dialRing);
    for(let i=0;i<36;i++){
      const a=i*Math.PI*2/36;
      const tooth=rounded(g,"dial-knurl",[.2,.34,.22],[Math.cos(a)*(dialR-.03),dialY+Math.sin(a)*(dialR-.03),dialZ+.16],mat(0x3c4851,.42,.46),.055);
      tooth.rotation.z=a;tooth.userData.kind="detail";
    }
    const modes=["V⎓","V~","Ω","A⎓","A~","mA","hFE","Diode","CAP","OFF"];
    modes.forEach((label,i)=>{
      const a=-Math.PI/2+i*(Math.PI*2/modes.length),x=Math.cos(a)*(dialR+.68),y=dialY+Math.sin(a)*(dialR+.68);
      faceLabel(g,label,[x,y,dialZ-.02],[1.05,.38],yellow?"#172b40":compact?"#1c2c3c":"#e7e9e5",i%3===0?"#d7a54a":yellow?"#e2eaf0":"#53646a");
    });
    const dial=cyl(g,dialR*.72,.78,[0,dialY,dialZ+.28],yellow?0x354656:compact?0x3b4c59:0x7c878b,{kind:"meter-control",control:"mode",owner:c.id});
    dial.userData={kind:"meter-control",control:"mode",owner:c.id};
    cyl(g,dialR*.39,.18,[0,dialY,dialZ+.72],yellow?0x64727b:0x9ba5a8,{},[Math.PI/2,0,0]);
    const modeAngles={DCV:-.85,ACV:-.35,OHM:.25,DCA:.9,OFF:Math.PI,ACA:1.35};
    const pointer=rounded(g,"dial-pointer",[.13,dialR*1.05,.14],[0,dialY+dialR*.45,dialZ+.84],mat(0xf5f7f7,.22,.42),.05);
    pointer.rotation.z=modeAngles[c.mode]??-.85;pointer.userData.kind="detail";
    // Dedicated tactile controls and recessed input sockets.
    const buttonY=height*.255,buttonXs=[-2.45,0,2.45];
    [["power",0x64717a],["hold",0xe6c33c],["range",0xe6c33c]].forEach(([control,color],i)=>{
      const x=buttonXs[i],button=cyl(g,.54,.34,[x,buttonY,dialZ],color,{kind:"meter-control",control,owner:c.id});
      button.userData={kind:"meter-control",control,owner:c.id};
      const ring=new THREE.Mesh(new THREE.TorusGeometry(.55,.07,10,32),mat(0x9ba5a8,.3,.62));ring.position.set(x,buttonY,dialZ+.18);g.add(ring);
      faceLabel(g,control.toUpperCase(),[x,buttonY-.83,dialZ-.02],[1.5,.3],yellow?"#172b40":compact?"#1c2c3c":"#e7e9e5",yellow?"#e9eff2":compact?"#dce5eb":"#53636a");
    });
    const jackY=.92,jackZ=depth/2+.42;
    const jacks=[["com",-3.35,0x22272c,"COM"],["v",-1.12,0xdc343c,"VΩ"],["ma",1.12,0xdc343c,"mA"],["a10",3.35,0xdc343c,"10A"]];
    jacks.forEach(([key,x,col,label])=>{
      const bezel=new THREE.Mesh(new THREE.TorusGeometry(.58,.13,12,36),mat(0xc2cbd0,.26,.84));bezel.position.set(x,jackY,jackZ);g.add(bezel);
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
  function renderWires(state){clear(wireGroup);wireMap.clear();
    const stackMap=new Map(),colors={red:0xe33b42,black:0x20242a,blue:0x3478c8,yellow:0xedc83d,teal:0x20a7a1,brown:0xa66a42};
    state.wires.forEach(w=>{
      const a=terminalMap.get(w.from),b=terminalMap.get(w.to);if(!a||!b)return;
      const d1=terminalDirectionMap.get(w.from)||new THREE.Vector3(0,1,0),d2=terminalDirectionMap.get(w.to)||new THREE.Vector3(0,1,0);
      const p1=a.clone(),p2=b.clone(),start=p1.clone().add(d1.clone().multiplyScalar(1.05)),end=p2.clone().add(d2.clone().multiplyScalar(1.05));
      const owner=id=>currentState.components.find(c=>Object.values(c.terminals).includes(id));
      const bounds=c=>c?.type==="psu"?[14,15]:c?.type==="resistor"?[5.4,3.4]:c?.type==="meterC"?[4.5,2.5]:[4.8,2.7];
      const ca=owner(w.from),cb=owner(w.to),ba=bounds(ca),bb=bounds(cb);
      const centerA=new THREE.Vector3((ca.x-600)/25,0,(ca.y-380)/25),centerB=new THREE.Vector3((cb.x-600)/25,0,(cb.y-380)/25);
      const dx=centerB.x-centerA.x,sign=Math.abs(dx)>.15?Math.sign(dx):(p2.x>=p1.x?1:-1);
      const sideA=new THREE.Vector3(centerA.x+sign*(ba[0]+1.35),start.y,start.z),backA=new THREE.Vector3(sideA.x,start.y,centerA.z-ba[1]-1.45);
      const sideB=new THREE.Vector3(centerB.x-sign*(bb[0]+1.35),end.y,end.z),backB=new THREE.Vector3(sideB.x,end.y,centerB.z-bb[1]-1.45);
      const mid=backA.clone().add(backB).multiplyScalar(.5);mid.y=Math.max(.65,Math.min(backA.y,backB.y)-.65);
      const curve=new THREE.CatmullRomCurve3([p1,start,sideA,backA,mid,backB,sideB,end,p2],false,"centripetal");
      const wireMat=physical(colors[w.color]||colors.red,.38,.02,{clearcoat:.3,clearcoatRoughness:.28});
      const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,56,.155,12,false),wireMat);mesh.userData={kind:"wire",id:w.id};mesh.castShadow=false;mesh.receiveShadow=false;wireGroup.add(mesh);wireMap.set(w.id,mesh);
      [[p1,w.from,d1],[p2,w.to,d2]].forEach(([point,terminal,direction])=>{const n=stackMap.get(terminal)||0;stackMap.set(terminal,n+1);makePlug(point,direction,colors[w.color]||colors.red,w.id,n);});
    });
  }
  function render(state){
    currentState=state;clearSelectionOutline();terminalMap.clear();terminalDirectionMap.clear();componentMap.clear();wireMap.clear();clear(objectGroup);clear(wireGroup);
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
  function pick(e){const hits=ray(e).map(h=>tagged(h.object)).filter(Boolean),order=e.button===2?["wire","plug","terminal","control","meter-control","resize-handle","component"]:["resize-handle","terminal","control","meter-control","component","wire","plug"];for(const kind of order){const hit=hits.find(h=>h.userData.kind===kind);if(hit)return hit;}return hits[0]||null;}
  function ground(e){const r=canvas.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height)*2+1);raycaster.setFromCamera(pointer,camera);const v=new THREE.Vector3();return raycaster.ray.intersectPlane(plane,v)?v:null;}
  function toModel(v){return {x:600+v.x*25,y:380+v.z*25};}
  canvas.addEventListener("pointermove",e=>{
    if(drag?.kind==="resize"){const delta=drag.startY-e.clientY;if(Math.abs(delta)<2&&!drag.moved)return;const c=api.componentById(drag.id);if(c){if(!drag.moved){api.beginDrag();drag.moved=true;}c.visualScale=THREE.MathUtils.clamp(drag.startScale+delta*.008,.72,1.55);const movingId=drag.id;if(!dragRenderRaf)dragRenderRaf=requestAnimationFrame(()=>{dragRenderRaf=0;updateComponentPose(movingId);if(performance.now()-lastDragWireUpdate>=45){lastDragWireUpdate=performance.now();renderWires(currentState);}selectionOutline?.update();draw();});}return;}if(drag?.kind==="part"){if(!drag.moved&&Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<4)return;if(!drag.moved){api.beginDrag();drag.moved=true;}const p=ground(e);if(p){const q=toModel(p);const c=api.componentById(drag.id);if(c){c.x=q.x;c.y=q.y;if(!dragRenderRaf)dragRenderRaf=requestAnimationFrame(()=>{dragRenderRaf=0;updateComponentPose(drag.id);if(performance.now()-lastDragWireUpdate>=45){lastDragWireUpdate=performance.now();renderWires(currentState);}selectionOutline?.update();draw();});}}return;}
    if(drag?.kind==="knob"||drag?.kind==="dial"){const delta=drag.lastY-e.clientY;if(Math.abs(delta)>=12){if(drag.kind==="knob")api.control(drag.control,drag.owner);else api.meterControl("mode",drag.owner);drag.lastY=e.clientY;drag.moved=true;}return;}
    if(wirePreviewStart)updateWirePreview(e);
    const hit=pick(e),visual=hit?.userData.kind==="terminal"?(hit.userData.terminal?hit.parent:hit):hit;
    if(hovered&&hovered!==visual)hovered.scale.setScalar(1);
    if(visual?.userData.kind==="terminal"&&hovered!==visual){visual.scale.setScalar(1.16);hovered=visual;}else if(!visual||visual.userData.kind!=="terminal")hovered=null;
    canvas.style.cursor=hit?.userData.kind==="terminal"?"crosshair":hit?.userData.kind==="resize-handle"?"nwse-resize":hit?"pointer":"grab";
  });
  canvas.addEventListener("pointerdown",e=>{
    if(e.button===2){e.preventDefault();e.stopImmediatePropagation();return;}if(e.button!==0)return;
    const hit=pick(e);if(!hit){selectedComponentId=null;updateSelectionOutline();api.selectComponent(null);drag={kind:"orbit"};return;}const d=hit.userData;
    if(d.kind==="resize-handle"){const c=api.componentById(d.id);if(!c)return;drag={kind:"resize",id:d.id,startY:e.clientY,startScale:Number(c.visualScale)||1,moved:false};canvas.setPointerCapture(e.pointerId);controls.enabled=false;return;}if(d.kind==="terminal"){if(wirePreviewStart)clearWirePreview();else wirePreviewStart=terminalMap.get(d.terminal)?.clone()||null;api.selectTerminal(d.terminal);return;}
    if(d.kind==="wire"||d.kind==="plug"){selectedComponentId=null;updateSelectionOutline();api.selectComponent(null);selectedWire=d.id||d.wire;api.selectWire(selectedWire);return;}
    if(d.kind==="control"){if(d.control==="output"||d.control==="power"||d.control==="tracking"){api.control(d.control);return;}drag={kind:"knob",control:d.control,owner:d.owner,lastY:e.clientY,moved:false};canvas.setPointerCapture(e.pointerId);controls.enabled=false;return;}
    if(d.kind==="meter-control"){if(d.control!=="mode"){api.meterControl(d.control,d.owner);return;}drag={kind:"dial",owner:d.owner,lastY:e.clientY,moved:false};canvas.setPointerCapture(e.pointerId);controls.enabled=false;return;}
    if(d.kind==="component"){selectedComponentId=d.id;updateSelectionOutline();api.selectComponent(d.id);drag={kind:"part",id:d.id,startX:e.clientX,startY:e.clientY,moved:false};canvas.setPointerCapture(e.pointerId);controls.enabled=false;}
  });
  canvas.addEventListener("pointerup",()=>{if(drag?.kind==="part"&&!drag.moved)window.dispatchEvent(new CustomEvent("dc:component-clicked",{detail:{id:drag.id}}));if((drag?.kind==="part"||drag?.kind==="resize")&&drag.moved)api.finishDrag();if(drag?.kind==="knob"&&!drag.moved)api.control(drag.control,drag.owner);if(drag?.kind==="dial"&&!drag.moved)api.meterControl("mode",drag.owner);drag=null;controls.enabled=true;});
  canvas.addEventListener("contextmenu",e=>{e.preventDefault();if(suppressContextMenu){suppressContextMenu=false;return;}const hit=pick(e);if(hit?.userData.kind==="wire"||hit?.userData.kind==="plug")api.deleteWire(hit.userData.id||hit.userData.wire);});
  canvas.addEventListener("wheel",e=>{const hit=pick(e);if(hit?.userData.kind==="control")api.control(hit.userData.control,hit.userData.owner);else if(hit?.userData.kind==="meter-control")api.meterControl(hit.userData.control,hit.userData.owner);},{passive:true});
  document.addEventListener("dc:activate",()=>{active=true;resize.disconnect();resize.observe(stage);draw();});
  document.addEventListener("dc:deactivate",()=>{active=false;if(raf)cancelAnimationFrame(raf);raf=0;clearWirePreview();api.cancelWire();});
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
  window.dc3dViewAPI={setGridVisible,setLabelsVisible,setQuality,setZoom,getZoom,panBy,zoomBy,rotateView,topView,perspective,fitAll,focus,getGridVisible:()=>grid.visible,getLabelsVisible:()=>labelsVisible,getQuality:()=>quality,getPixelRatio:()=>renderer.getPixelRatio()};window.dispatchEvent(new Event("dc:view-ready"));
  controls.addEventListener("change",()=>window.dispatchEvent(new CustomEvent("dc:camera-change",{detail:{zoom:getZoom()}})));
  return {render,dropPoint,topView,perspective,fitAll,focus,rotateView,zoomBy,setZoom,setGridVisible,setLabelsVisible,setQuality,getZoom,getFrameCount:()=>frameCount,dispose(){disposed=true;resize.disconnect();controls.dispose();clearWirePreview();clearSelectionOutline();previewMat.dispose();clear(objectGroup);clear(wireGroup);scene.remove(workbenchGroup);disposeTree(workbenchGroup);contactShadowTexture.dispose();disposePBRTexture(scene.environment);renderer.dispose();}};
}