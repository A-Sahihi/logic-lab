const {spawn,spawnSync}=require("child_process");
const path=require("path");
const base=process.env.BASE_URL||"http://127.0.0.1:3456";
let server=null;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function reachable(){try{return (await fetch(base)).ok;}catch{return false;}}
(async()=>{
 let ready=await reachable();
 if(!ready){
  server=spawn(process.execPath,["server.js"],{stdio:"inherit",cwd:path.resolve(__dirname,".."),env:{...process.env,PORT:String(new URL(base).port||3456)}});
  server.on("error",e=>console.error("server process error:",e.message));
  for(let i=0;i<60;i++){if(await reachable()){ready=true;break;}await sleep(100);}
 }
 if(!ready)throw new Error("local test server did not start");
 let code=0;
 for(const file of ["dc-browser-tests.cjs","stage5-browser-tests.cjs","tab-isolation-3d.cjs","dc-workbench-ui-tests.cjs","dc-drag-performance-smoke.cjs","toolbar-rail-smoke.cjs"]){
  const r=spawnSync(process.execPath,[path.join(__dirname,file)],{stdio:"inherit",cwd:path.resolve(__dirname,"..")});
  if(r.status!==0)code=r.status||1;
 }
 if(server){server.kill();await new Promise(resolve=>server.once("exit",resolve));}
 process.exitCode=code;
})().catch(e=>{console.error(e);if(server)server.kill();process.exit(1);});