import http from "node:http";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { readFile, writeFile, mkdir, access, mkdtemp, rename } from "node:fs/promises";
import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import { original, suggested, alternate, renderSite } from "./studio.mjs";
import { createDashboardServer } from "../skills/unslop/scripts/content-dashboard.mjs";
import { atomicWrite } from "../skills/unslop/scripts/workspace.mjs";
const base=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const run=(name,...args)=>promisify(execFile)(process.execPath,[join(base,name),...args],{windowsHide:true,timeout:45000});
const read=p=>readFile(p,"utf8");
async function exists(p){try{await access(p);return true}catch(e){if(e.code==="ENOENT")return false;throw e}}
const listen=async s=>{await new Promise((ok,no)=>s.once('error',no).listen(0,"127.0.0.1",ok));return "http://127.0.0.1:"+s.address().port};
async function setup(root){
 const project=join(root,"project"),site=join(root,"website");
 await mkdir(site);
 await run("install.mjs","--scope","project","--project-dir",site);
 const cli=(action,...args)=>run("skills/unslop/scripts/website-project.mjs",action,action==="init"?"--out":"--project",project,...args);
 await cli("init","--name","Mitti");
 const research=join(project,"business-research.json"),data=JSON.parse(await read(research));
 Object.assign(data.business,{category:"Pottery classes",offer:"A beginner mug workshop in Jaipur on Saturday",audiences:["First-time potters"],problems:["Unclear cost for two people"],outcomes:["make a clay mug by hand"],mechanism:"Shape the mug with a teacher from 10 am to noon. Clay, tools and an apron are included.",conversionGoal:"Compare the total cost for a group and save a visit plan",brandVoice:["Friendly","Specific"]});
 await writeFile(research,JSON.stringify(data,null,2));
 await cli("analyze");
 // Only this fictional exercise comes with a preapproved sample strategy.
 await cli("approve","--positioning","--positioning-choice","Outcome-led","--sitemap");
 await cli("prepare");
 await writeFile(join(project,"content-production/content-drafts/homepage.md"),original+"\n");
 await writeFile(join(site,".unslop-content-map.json"),JSON.stringify({schemaVersion:1,pages:[{slug:"/",file:"home.md"}]}));
 await writeFile(join(site,"home.md"),"<!-- UNSLOP:START / -->\n"+original+"\n<!-- UNSLOP:END / -->");
}

export async function launch(parent=base){
 const dir=join(parent,".unslop-practice"),projectDir=join(dir,"project"),siteDir=join(dir,"website"),dist=join(dir,"publish","index.html");
 const dashboard=createDashboardServer({projectDir,siteDir});
 let host,busy=false,release;
 const installed=()=>exists(join(siteDir,"home.md"));
 async function copy(){const body=await read(join(siteDir,"home.md"));return body.split("<!-- UNSLOP:START / -->")[1].split("<!-- UNSLOP:END / -->")[0].trim()}
 async function startRelease(){
  if(release)return release.url;
  const s=http.createServer(async(req,res)=>{
    if(req.method!=="GET"||!["/","/index.html"].includes(req.url)){res.writeHead(404).end();return}
    try{const html=await read(dist);res.writeHead(200,{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"});res.end(html)}
    catch{res.writeHead(404).end()}
  });
  const url=await listen(s);release={s,url};return url;
 }
 const server=http.createServer(async(req,res)=>{
  function send(data,type="application/json",status=200){
   res.writeHead(status,{"content-type":type+"; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff","content-security-policy":"frame-ancestors 'self'"});
   res.end(typeof data==="string"?data:JSON.stringify(data));
  }
  try{
   if(req.headers.host!==host.slice(7) || (req.method!=="GET"&&req.headers.origin!==host))return send({error:"Open the tutorial from its local address."},"application/json",403);
   const path=new URL(req.url,host).pathname;
   if(path==="/"&&req.method==="GET")return send(await read(join(base,"tutorial","lesson.html")),"text/html");
   if(path==="/lesson"&&req.method==="GET")return send({ready:await installed(),suggested,alternate,local:release?.url});
   if(path==="/install"&&req.method==="POST"){
    if(busy)throw Error("A setup is already running.");
    if(!await installed()){
     if(await exists(dir))throw Error("Practice folder already exists. Extract a fresh copy to avoid overwriting your work.");
     busy=true;
     try{const tmp=await mkdtemp(join(parent,".unslop-practice-"));await setup(tmp);await rename(tmp,dir)}
     finally{busy=false}
    }
    return send({ok:true})
   }
   if(!await installed())throw Error("Start the practice project first.");
   if(path==="/dashboard" || path.startsWith("/api/")){
    if(["/api/save-ai-provider","/api/generate-ai-review","/api/save-research"].includes(path))return send({error:"The practice project keeps the sample business fixed and online providers off. Use a separate project for your own research."},"application/json",400);
    if(path==="/dashboard")req.url="/";
    return dashboard.emit("request",req,res);
   }
   if(req.method==="GET"&&["/original","/copy","/studio"].includes(path)){
    const content=path==="/original"?original:await copy();
    return send(renderSite(content,path==="/studio"),"text/html")
   }
   if(req.method==="POST"&&path==="/deploy"){
    const html=renderSite(await copy(),true);
    await atomicWrite(dist,html);
    return send({url:await startRelease()})
   }
   if(req.method==="GET"&&path==="/download"&&await exists(dist)){
    res.setHeader("content-disposition",'attachment; filename="index.html"');return send(await read(dist),"text/html");
   }
   send({error:"Unknown tutorial action."},"application/json",404)
  }catch(error){send({error:error.message.slice(0,400)},"application/json",400)}
 });
 host=await listen(server);
 return {host,dir,close:async()=>{for(const s of [server,release?.s].filter(Boolean)){s.closeAllConnections();await new Promise(done=>s.close(done))}}}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 if(Number(process.versions.node.split(".")[0])<22)throw Error("Install Node.js 22 or newer from nodejs.org");
 const {host}=await launch();
 console.log("\nOpen "+host+" in Chrome or Edge.\nKeep this window open. Press Ctrl+C here to stop.\n");
 if(process.argv.includes("--open")){
  const [command,...args]=process.platform==="win32"?["explorer.exe",host]:process.platform==="darwin"?["open",host]:["xdg-open",host];
  spawn(command,args,{windowsHide:true,detached:true,stdio:"ignore"}).on("error",()=>console.log("Open the address above manually.")).unref();
 }
}
