import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
export async function portable(){
 const file=path=>readFile(new URL(path,import.meta.url),'utf8');
 let html=await file('../index.html');
 for(const name of ['studio.css','site.js','app.js']){
  const css=name.endsWith('css'),tag=css?'style':'script',source=await file(name);
  const match=css?'<link rel="stylesheet" href="studio/studio.css">':'<script src="studio/'+name+'"></script>';
  if(source.toLowerCase().includes('</'+tag)||!html.includes(match))throw Error('Check embedding of '+name);
  html=html.replace(match,()=>'<'+tag+'>'+source+'</'+tag+'>')
 }
 return html
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 await writeFile(process.argv[2]||'Pagegrove_Studio.html',await portable())
}
