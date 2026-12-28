import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {crawlSite} from '../skills/unslop/scripts/site-crawl.mjs';
import {propose} from '../skills/unslop/scripts/design-concepts.mjs';

const routes=new Map([['/','../index.html'],['/index.html','../index.html'],['/studio/site.js','site.js'],['/studio/studio.css','studio.css'],['/studio/app.js','app.js']]);
export async function launch(port=4173){
 const host='127.0.0.1';
 let origin;
 const server=createServer(async(req,res)=>{
  const send=(status,value,mime='application/json')=>{
   res.writeHead(status,{'content-type':mime+'; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','x-frame-options':'SAMEORIGIN','referrer-policy':'no-referrer'});
   res.end(mime==='application/json'?JSON.stringify(value):value)
  };
  try{
   if(req.headers.host!==origin.slice(7))return send(403,{});
   if(req.method==='GET'){
    if(req.url==='/favicon.ico')return send(204,{});
    const file=routes.get(req.url);
    if(!file)return send(404,{});
    return send(200,await readFile(new URL(file,import.meta.url)),file.endsWith('js')?'text/javascript':file.endsWith('css')?'text/css':'text/html')
   }
   if(req.method!=='POST'||req.headers.origin!==origin||req.headers['content-type']!=='application/json')return send(403,{});
   const chunks=[];let size=0;
   for await(const part of req){size+=part.length;if(size>16000)return send(413,{});chunks.push(part)}
   const input=JSON.parse(Buffer.concat(chunks).toString());
   if(req.url==='/api/recommend'){
    const best=propose({offer:String(input.offer),conversionGoal:String(input.goal)}).concepts[0];
    const layout=best.score>0&&['compare','index','reference'].includes(best.id)?'directory':best.score>0&&['exhibit','field'].includes(best.id)?'poster':'story';
    return send(200,{layout})
   }
   if(req.url==='/api/import'){
    const {pages}=await crawlSite(input.url,{maxPages:1,timeout:7000,maxBytes:2000000});
    const data=pages[0]?.data;
    if(!data)throw Error();
    return send(200,{name:data.title||data.h1[0],title:data.h1[0],about:data.description||data.textExcerpt})
   }
   send(404,{})
  }catch{send(400,{error:'Check your source or paste the text instead.'})}
 });
 await new Promise((ok,no)=>{server.once('error',no);server.listen(port,host,ok)});
 origin='http://'+host+':'+server.address().port;
 return {server,origin}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const {origin}=await launch().catch(error=>{
  if(error.code!=='EADDRINUSE')throw error;
  console.log('Port 4173 is in use. Projects in this temporary session use a separate browser address. Save an editable backup.');
  return launch(0)
 });
 console.log('Open '+origin+' in your browser. Keep this window open. Press Ctrl+C to stop.');
 if(process.argv.includes('--open')){
  const [cmd,...args]=process.platform==='win32'?['explorer.exe',origin]:process.platform==='darwin'?['open',origin]:['xdg-open',origin];
  spawn(cmd,args,{windowsHide:true,detached:true,stdio:'ignore'}).on('error',()=>console.log('Open the address above manually.')).unref()
 }
}
