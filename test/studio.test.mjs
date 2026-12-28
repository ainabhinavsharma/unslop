import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {launch} from '../studio/start.mjs';
import {portable} from '../studio/portable.mjs';
import '../studio/site.js';

const {generate,render,clean,destination}=globalThis.StudioSite;
test('Studio creates distinct self-contained pages with supplied facts and safe links',()=>{
 const sample=generate({name:'मिट्टी & Co',about:'Pottery classes in Delhi. Make your own cup in a two-hour class.',target:'+91 98765 43210',channel:'whatsapp',sections:[{title:'Classes',body:'Cup | ₹800',kind:'list'}]});
 assert.equal(sample.layout,'directory');assert.equal(sample.title,'Pottery classes in Delhi');
 assert.equal(destination(sample),'https://wa.me/919876543210');
 assert.equal(destination({channel:'phone',target:'+1 (202) 555-0122'}),'tel:+12025550122');
 for(const target of ['javascript:void(0)','https://user@example.org','http://example.org','https:bad'])assert.equal(destination({channel:'link',target}),'');
 for(const [layout,selector] of [['story','lead'],['directory','catalog'],['poster','show']]){
  const page=render({...sample,layout});
  assert.ok(page.includes('class="'+selector+'"'));assert.match(page,/मिट्टी &amp; Co/);assert.match(page,/₹800/);
  assert.doesNotMatch(page,/<script|data-edit|lorem ipsum/i)
 }
 const raw=clean({title:'<img onerror=x>',theme:'constructor',layout:'__proto__',photo:'data:image/svg+xml;base64,AB',sections:[{title:'<script>',body:'OK'}]});
 assert.equal(raw.theme,'forest');assert.equal(raw.photo,'');assert.doesNotMatch(render(raw),/<script|<img onerror/i);
 assert.throws(()=>generate({name:'Empty'}))
});
test('Studio local launcher only serves the app and restricts imports',async t=>{
 const {server,origin}=await launch(0);t.after(()=>server.close());
 const post=(url,body,from=origin)=>fetch(origin+'/api/'+url,{method:'POST',headers:{origin:from,'content-type':'application/json'},body:JSON.stringify(body)});
 assert.match(await (await fetch(origin)).text(),/Pagegrove Studio/);
 assert.equal((await fetch(origin+'/README.md')).status,404);
 assert.equal((await post('import',{url:origin},'https://example.org')).status,403);
 assert.equal((await post('import',{url:origin})).status,400);
 assert.match((await (await post('recommend',{offer:'Photography portfolio',goal:'Browse an exhibit'})).json()).layout,/^(directory|story|poster)$/)
});
test('Studio browser workflow from a brief to an exported site, backup and revision',{skip:!process.env.UNSLOP_BROWSER_TEST,timeout:100000},async t=>{
 const {chromium}=createRequire(import.meta.url)('playwright');
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true});
 const dir=await mkdtemp(join(tmpdir(),'unslop-studio-'));
 t.after(async()=>{await browser.close();await rm(dir,{recursive:true,force:true})});
 const p=await browser.newPage({viewport:{width:1366,height:850}});
 p.setDefaultTimeout(8000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const click=k=>p.locator('[data-do="'+k+'"]:visible').first().click();
 const file=join(dir,'Studio.html');await writeFile(file,await portable());
 await p.goto(pathToFileURL(file).href);
 // A browser's native folder chooser requires a person. Exercise the writer through the same handle interface.
 await p.evaluate(()=>{
  window.showDirectoryPicker=async()=>({
   getDirectoryHandle:async name=>{
    window.savedName=name;
    return {async *keys(){},getFileHandle:async fileName=>({
     createWritable:async()=>({write:async html=>{window.savedFile={fileName,html}},close:async()=>{window.closedStream=true}})
    })}
   }
  })
 });
 await click('new');await p.fill('#name','Mitti Works');await p.fill('#about','Pottery classes for beginners. Make your first clay cup in Delhi.');
 await p.fill('#offers','First class | ₹800');await p.click('#details button.primary');
 assert.equal(await p.locator('.choice').count(),3);
 await click('preview:story');await click('sizeModal');await p.click('dialog [data-do="layout:story"]');
 await p.frameLocator('#live iframe').locator('h1').click();
 assert.equal(await p.evaluate(()=>document.activeElement.id),'title');
 await p.fill('#title','Make your first cup');await click('undo');assert.equal(await p.inputValue('#title'),'Pottery classes for beginners');
 await click('redo');assert.equal(await p.inputValue('#title'),'Make your first cup');
 await click('add');await p.selectOption('#kind1','faq');await p.fill('#heading1','Do I need tools?');await p.fill('#body1','Tools are included.');
 await click('up:1');assert.equal(await p.inputValue('#heading0'),'Do I need tools?');
 await p.click('#panel-appearance summary');await click('theme:clay');
 const png=await p.locator('#siteTitle').screenshot();
 await p.setInputFiles('#photo',{name:'photo.png',mimeType:'image/png',buffer:png});
 await p.fill('#alt','Mitti Works sign');await click('phone');await click('step:4');
 await click('fix:contact');await p.fill('#target','office@example.org');await click('step:3');
 await click('release');assert.equal(await p.isDisabled('[data-do="export"]'),true);
 await p.check('#approve');
 async function download(key){
  const [file]=await Promise.all([p.waitForEvent('download'),click(key)]);
  const path=join(dir,file.suggestedFilename());await file.saveAs(path);return path
 }
 const website=await download('export');const html=await readFile(website,'utf8');
 assert.match(html,/mailto:office@example.org/);assert.match(html,/data:image\/jpeg/);assert.doesNotMatch(html,/data-edit|<script/i);
  await p.check('#approve');await click('folder');
 const folder=await p.evaluate(()=>({name:window.savedName,file:window.savedFile,done:window.closedStream}));
 assert.match(folder.name,/^Website-Mitti-Works-v2-/);assert.equal(folder.file.fileName,'index.html');assert.equal(folder.file.html,html);assert.ok(folder.done);
 const preview=await browser.newPage({viewport:{width:375,height:812}});
 await preview.goto(pathToFileURL(website).href);await preview.click('summary');
 assert.equal(await preview.locator('details p').isVisible(),true);
 assert.equal(await preview.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await preview.close();
 await p.fill('#address','https://example.org');await click('live');
 const backup=await download('backup');
 assert.match(backup,/\.pagegrove\.json$/);
 const contents=JSON.parse(await readFile(backup,'utf8'));
 assert.equal(contents.format,'pagegrove-studio-1');
 const legacy=join(dir,'old.unslop.json');
 await writeFile(legacy,JSON.stringify({...contents,format:'unslop-studio-1'}));
 await click('home');await p.reload();await p.locator('[data-do^="open:"]').first().click();await p.fill('#title','New version');
 await click('manage');await click('compare:0');
 await p.waitForFunction(()=>document.querySelector('#after iframe')?.style.transform);
 assert.ok(await p.evaluate(()=>{
  const popup=document.querySelector('dialog'),right=document.querySelector('#after');
  return popup.scrollWidth<=popup.clientWidth+1&&right.getBoundingClientRect().right<=popup.getBoundingClientRect().right
 }));
 await click('restore:0');
 assert.equal(await p.inputValue('#title'),'Make your first cup');await click('undo');assert.equal(await p.inputValue('#title'),'New version');
 await click('home');await click('import');await p.setInputFiles('#jsonFile',backup);await p.waitForSelector('#title');assert.equal(await p.inputValue('#title'),'Make your first cup');
 await click('home');await p.waitForSelector('.project');assert.equal(await p.locator('.project').count(),2);
 await p.setViewportSize({width:390,height:844});await click('upgrade');
 await p.setInputFiles('#sourceFile',{name:'existing.html',mimeType:'text/html',buffer:Buffer.from('<title>Tea Works</title><h1>Tea</h1><p>Local tea</p><h2>Hours</h2><p>Weekends</p><script>throw Error("loaded")</script>')});
 await p.click('#upgrade button');await p.waitForSelector('#name');assert.equal(await p.inputValue('#name'),'Tea Works');
 await p.click('#details button.primary');await click('layout:poster');
 assert.equal(await p.inputValue('#body0'),'Weekends');
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await click('home');
 await click('import');await p.setInputFiles('#jsonFile',legacy);await p.waitForSelector('#title');
 assert.equal(await p.inputValue('#title'),'Make your first cup');await click('home');
 const {server,origin}=await launch(0);t.after(()=>server.close());await p.goto(origin);await click('new');
 await p.fill('#name','Art');await p.fill('#about','Art gallery in Delhi');await p.click('#details button.primary');
 await p.waitForSelector('.choice');await click('home');await click('upgrade');await p.fill('#sourceURL',origin);await p.click('#upgrade button');
 await p.waitForSelector('#problem:not(:empty)');assert.deepEqual(errors,[])
});
