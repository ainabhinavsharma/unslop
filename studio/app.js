(function(){
'use strict';
const {clean,generate,render,destination,esc,palettes,channels,labels,layouts}=StudioSite;
const $=s=>document.querySelector(s), main=$('#main'), modal=$('#modal');
const hosted=location.protocol==='http:'&&location.hostname==='127.0.0.1';
const sample={name:'Pine & Pass',title:'Walk the quieter trails of Kumaon.',about:'Small-group hikes from Binsar, led by local guides. Tell us how far you’d like to walk and we’ll help you pick a route.',where:'Uttarakhand, India',art:'ridge',channel:'email',cta:'Plan a walk',sections:[{kind:'list',title:'Choose your route',body:'Forest loop | Half day\nVillage trail | Full day\nRidge walk | Two days'},{kind:'faq',title:'What should I bring?',body:'Bring walking shoes, water and a light rain jacket.'}]};
const languages={en:'English',hi:'हिन्दी',mr:'मराठी',gu:'ગુજરાતી',pa:'ਪੰਜਾਬੀ',bn:'বাংলা',ta:'தமிழ்',te:'తెలుగు',kn:'ಕನ್ನಡ',ml:'മലയാളം',ur:'اردو'};
const descriptions={story:'Pair your main message with a photo or illustration. A good start for a personal service.',directory:'Show the first section beside your offer. Useful when people compare services or prices.',poster:'Lead with a big headline and a wide image. Give a place, product or project room to stand out.'};
const $id=id=>document.getElementById(id);
let project,screen,phone=false,historyStack=[],redoStack=[],timer,saveTimer,dirty=false,checking=0,unavailable=false;
const clones=x=>structuredClone(x);
const button=(action,label,cls='',extra='')=>'<button type="button" data-do="'+action+'" class="'+cls+'" '+extra+'>'+esc(label)+'</button>';
const options=(o,v)=>Object.entries(o).map(([k,t])=>'<option value="'+k+'" '+(v===k?'selected':'')+'>'+esc(t)+'</option>').join('');
const field=(key,label,value='',extra='',area=0)=>'<label>'+label+(area?'<textarea id="'+key+'" rows="'+area+'" '+extra+'>'+esc(value)+'</textarea>':'<input id="'+key+'" value="'+esc(value)+'" '+extra+'>')+'</label>';
function say(text){$('#message').textContent=text;clearTimeout(timer);timer=setTimeout(()=>$('#message').textContent='',4900)}
function dialog(title,body,wide=false){
 modal.className=wide?'wide':'';
 modal.innerHTML='<div class="bar"><h2 id="modalTitle">'+esc(title)+'</h2>'+button('close','Close','small')+'</div>'+body;
 if(!modal.open)modal.showModal()
}
function download(name,content,type){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function slug(){return project.data.name.replace(/[^\p{L}\p{N}]+/gu,'-').slice(0,50)||'website'}
function stamp(t){return new Date(t).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})}
function saveLabel(s,error=false){const el=$('#saveState');if(el){el.textContent=s;el.className=error?'error':''}}
// One record per business. Compare revisions in a single transaction to avoid losing another tab's work.
const db=new Promise((ok,no)=>{
 // Keep the original storage key so projects survive the name change.
 const req=indexedDB.open('unslop-studio-1',1);
 req.onupgradeneeded=()=>req.result.createObjectStore('projects',{keyPath:'id'});
 req.onsuccess=()=>ok(req.result);req.onerror=()=>no(req.error)
}).catch(()=>{unavailable=true;return null});
async function records(){
 const local=await db;if(!local)return [];
 return new Promise((ok,no)=>{const req=local.transaction('projects').objectStore('projects').getAll();req.onsuccess=()=>ok(req.result.sort((a,b)=>b.updated-a.updated));req.onerror=()=>no(req.error)})
}
let queue=Promise.resolve(),generation=0;
function save(){
 clearTimeout(saveTimer);
 const saveOf=project,number=generation;
 if(!dirty||!saveOf)return queue;
 queue=queue.then(async()=>{
  if(!dirty||saveOf!==project)return true;
  const local=await db;if(!local)throw Error('Browser storage is unavailable.');
  const saved={...clones(saveOf),updated:Date.now(),rev:saveOf.rev+1};
  await new Promise((ok,no)=>{
   const tx=local.transaction('projects','readwrite'),store=tx.objectStore('projects'),check=store.get(saved.id);
   check.onsuccess=()=>{if((check.result?.rev||0)!==saveOf.rev){no(Error('This project changed in another tab.'));tx.abort()}else store.put(saved)};
   tx.oncomplete=ok;tx.onabort=()=>no(Error('Could not save in this browser.'))
  });
  saveOf.rev=saved.rev;saveOf.updated=saved.updated;
  if(number===generation){dirty=false;saveLabel('Saved on this device')}
  return true
 }).catch(error=>{say(error.message+' Download a backup before closing.');saveLabel('Save failed',true);return false});
 return queue
}
function change(){
 dirty=true;generation++;clearTimeout(saveTimer);saveLabel('Saving…');saveTimer=setTimeout(save,400);
 if($('#undo'))$('#undo').disabled=!historyStack.length;
 if($('#redo'))$('#redo').disabled=!redoStack.length
}
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&dirty)save()});
function checkpoint(){
 historyStack.push(clones(project.data));if(historyStack.length>35)historyStack.shift();redoStack=[]
}
const stageNames=['Details','Designs','Edit','Check','Publish'];
function top(){
 $('#top').innerHTML='<button type="button" class="brand" data-do="home" aria-label="Pagegrove Studio home"><svg viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="11" fill="#115743"/><path d="M10 31V9h12a8 8 0 0 1 0 16h-7v6z" fill="#fff"/><path fill="#115743" d="M15 20v-6h7a3 3 0 0 1 0 6z"/><path fill="#c0ec87" d="M20 31c0-5 5-8 12-8-1 6-5 9-12 8Z"/></svg>Pagegrove <span>Studio</span></button>'+
 (project?'<nav class="steps">'+stageNames.map((label,i)=>'<button class="step '+(screen===i?'active':'')+'" data-do="step:'+i+'" '+(screen===i?'aria-current="step"':'')+'><i>'+(i+1)+'</i>'+label+'</button>').join('')+'</nav>':'')+
 '<div class="row">'+(project?'<span id="saveState">'+(dirty?'Saving…':'Saved on this device')+'</span>'+button('manage','Versions','small'):button('import','Open backup','small'))+button('help','Help','small flat')+'</div>';
 if(project)$('#top .active')?.scrollIntoView({block:'nearest',inline:'nearest'})
}
function frame(id,label){return '<div class="screen" id="'+id+'"><iframe sandbox="allow-same-origin" title="'+esc(label)+'"></iframe></div>'}
const observer=new ResizeObserver(items=>{
 for(const {target,contentRect} of items){
  const f=target.firstElementChild;if(!f||!contentRect.width)continue;
  const w=Number(target.dataset.scale),ratio=contentRect.width/w;
  f.style.cssText='width:'+w+'px;height:'+Math.ceil(contentRect.height/ratio)+'px;transform:scale('+ratio+')'
 }
});
function paint(id,d,scale=0){
 const el=$id(id);if(!el)return;
 const f=el.querySelector('iframe');
 if(scale){el.dataset.scale=scale;observer.observe(el);f.tabIndex=-1}
 f.onload=()=>bindAnchors(f);
 f.srcdoc=render(d)
}
function bindAnchors(f){
 const doc=f.contentDocument;
 doc?.addEventListener('click',e=>{
  const a=e.target.closest('a');
  if(!a)return;
  const href=a.getAttribute('href');
  if(href.startsWith('#')){
   e.preventDefault();doc.getElementById(href.slice(1))?.scrollIntoView()
  }else if(f.closest('#detailView')){
   e.preventDefault();if(confirm('Open '+href+'?'))window.open(href,'_blank','noopener')
  }else if(!f.closest('#try'))e.preventDefault()
 })
}
function switchView(i){
 checking++;screen=i;observer.disconnect();top();main.innerHTML='';window.scrollTo(0,0)
}
async function home(){
 if(dirty&&!await save()&&!confirm('This draft could not be saved. Download a backup from Versions before leaving. Leave without saving?'))return;
 dirty=false;
 project=null;switchView(-1);
 const list=await records().catch(()=>{unavailable=true;return []});
 if(project||screen!==-1)return;
 main.innerHTML='<div class="wrap"><div class="welcome"><div><div class="eyebrow">Your website workspace</div><h1>What do you want to <em>build?</em></h1><p>Describe your business, compare three designs and make the page your own. Start with a few sentences or bring an existing page.</p><div class="row">'+button('new','Create a website →','primary')+button('upgrade','Improve a website')+'</div></div><div class="sample">'+frame('example','Example walking tour website')+'<div class="row split"><b>Try a sample business</b>'+button('sample','Explore this example →','small flat')+'</div></div></div>'+
 '<section class="shelf"><div class="bar"><h2>Your websites</h2>'+button('import','Restore a project','flat small')+'</div>'+
 (unavailable?'<p class="notice warning">Storage is off. Allow site data to save projects here.</p>':'')+
 (list.length?list.map(item=>'<div class="bar project"><div><h3>'+esc(item.data.name||'Untitled website')+'</h3><p class="note">'+(item.releases.length?'Exported version '+item.releases[0].number+' · ':'Draft · ')+stamp(item.updated)+'</p></div><div class="row">'+button('versions:'+item.id,'Versions','small')+button('open:'+item.id,'Continue →','primary')+'</div></div>').join(''):'<p class="gap">Saved projects will appear here. Your work stays in this browser on this device.</p>')+'</section></div>';
 paint('example',sample,1110)
}
function newProject(d,step=1){
 project={id:crypto.randomUUID(),data:clean(d),releases:[],rev:0,live:''};
 historyStack=[];redoStack=[];phone=false;change();navigate(step)
}
function details(raw={},existing=false){
 switchView(0);
 const d=clean(raw);
 main.innerHTML='<div class="brief"><div class="eyebrow">'+(existing?'Business details':'Create a website')+'</div><h1>Tell us about your business.</h1><p>Write the way you’d explain it to a customer. Visitors will see these words, so use only details you want to share.</p>'+
 '<form class="stack" id="details">'+field('name','Business name',d.name,'required maxlength="90" placeholder="e.g. Pine & Pass"')+
 field('about','What do you offer, and who is it for?',d.about,'required maxlength="1800" placeholder="We lead small-group walks in Kumaon. Choose a forest trail or plan a private hike with a local guide."',4)+
 field('where','Location or service area (optional)',d.where,'maxlength="140" placeholder="e.g. Binsar, Uttarakhand"')+
 (!existing&&!d.sections.length?field('offers','Services or prices (optional)<small>One per line. Separate a price or detail with |</small>','','placeholder="Forest walk | ₹900 per guest&#10;Private hike | Ask for dates" maxlength="3200"',3):'')+
 '<div class="pair"><label>How should visitors contact you?<select id="channel">'+options(channels,d.channel)+'</select></label>'+field('target','Public contact or link',d.target,'maxlength="1024"')+'</div><p class="note" id="contactHint"></p>'+
 '<div class="bar">'+button(existing?'cancel':'home','Cancel','flat')+'<button class="primary">'+(existing?'Update details':'Generate my website →')+'</button></div></form></div>';
 hints();
 $('#details').onsubmit=async e=>{
  e.preventDefault();
  for(const key of ['name','about','where','target','channel'])d[key]=$id(key).value.trim();
  if(!d.name||!d.about)return say('Add your name and description.');
  if(d.target&&!destination(d))return say('Check your contact details. '+$('#contactHint').textContent);
  if($('#offers')?.value.trim())d.sections.push({kind:'list',title:'Services',body:$('#offers').value.trim()});
  if(existing){checkpoint();if(d.title===raw.name)d.title=d.name;if(d.cta===labels[raw.channel])d.cta=labels[d.channel];project.data=clean(d);change();navigate(Number(e.submitter?.dataset.next||1))}
  else {
   const data=generate(d);
   if(hosted&&!data.sections.length){
    const form=e.target;form.querySelector('button.primary').disabled=true;
    try{
     const {layout}=await localRequest('recommend',{offer:data.title+' '+data.about,goal:data.cta});
     if(Object.hasOwn(layouts,layout))data.layout=layout
    }catch{ /* The offline default works when the launcher has been closed. */ }
    if(!form.isConnected)return
   }
   newProject(data)
  }
 }
}
function hints(){
 const update=()=>{const s={email:'Enter a business email, such as hello@yourdomain.com.',phone:'Use a phone number with country code, such as +91 98765 43210.',whatsapp:'Include the country code. We’ll create the WhatsApp link.',link:'Paste the full address starting with https://.'}[$('#channel').value];$('#contactHint').textContent=s+' You can finish this before publishing.'};
 $('#channel').addEventListener('change',update);update()
}
function designs(){
 switchView(1);const d=project.data;
 const first=d.layout;
 const variants=[first,...Object.keys(layouts).filter(k=>k!==first)];
 main.innerHTML='<div class="wrap"><div class="eyebrow">'+esc(d.name)+'</div><h1>Choose a starting point.</h1><p>Same details, three ways to present them. Open each preview to see the whole page. You can change your mind later.</p><div class="options">'+variants.map((k,i)=>
 '<section class="choice '+(!i?'recommended':'')+'">'+frame('option'+i,layouts[k])+'<div class="info"><div class="bar"><h2>'+layouts[k]+'</h2>'+(!i?'<span class="chip">Current</span>':'')+'</div><p>'+descriptions[k]+'</p><div class="row split">'+button('preview:'+k,'Preview','flat')+button('layout:'+k,'Use design →','primary')+'</div></div></section>').join('')+'</div><div class="row">'+button('step:0','← Change details','flat')+button('step:2','Edit current design →')+'</div></div>';
 variants.forEach((k,i)=>paint('option'+i,{...d,layout:k},1120))
}
function openDesign(k){
 dialog(layouts[k],frame('detailView','Full design preview')+'<div class="bar">'+button('sizeModal','Phone view')+button('layout:'+k,'Use design →','primary')+'</div>',true);
 paint('detailView',{...project.data,layout:k})
}
function accordion(id,title,html,current){
 return '<details id="panel-'+id+'" '+(id===current?'open':'')+'><summary>'+esc(title)+'</summary><div class="stack">'+html+'</div></details>'
}
function editPanel(current){
 const d=project.data;
 $('#panel').innerHTML='<h2>Make it yours</h2><p class="note gap">Select text or an image in the preview to edit it here.</p><div class="gap"></div>'+
 accordion('main','Headline & introduction',field('name','Business name',d.name,'maxlength="90"')+field('title','Headline',d.title,'maxlength="200"',3)+field('about','Introduction',d.about,'maxlength="1800"',4)+field('where','Location',d.where,'maxlength="140"')+'<label>Page language<select id="language">'+options(languages,d.language)+'</select><small>Sets the language for screen readers. Write your copy in this language.</small></label>',current)+
 accordion('contact','Contact button','<label>Action<select id="channel">'+options(channels,d.channel)+'</select></label>'+field('cta','Button text',d.cta,'maxlength="65"')+field('target','Public contact or link',d.target,'maxlength="1024"')+'<p class="note" id="contactHint"></p>',current)+
 accordion('appearance','Photo, colours & type','<label>Upload your own photo<input type="file" id="photo" accept="image/png,image/jpeg,image/webp"></label>'+
 (d.photo?field('alt','Describe the photo',d.alt,'maxlength="180"')+button('removePhoto','Remove photo','small'):'<label>Illustration<select id="art">'+options({print:'Graphic print',ridge:'Mountain walk',none:'No illustration'},d.art)+'</select></label>')+
 '<div class="row">'+Object.keys(palettes).map(k=>button('theme:'+k,'','swatch '+(d.theme===k?'active':''),'aria-label="'+k+' palette" title="'+k+'" style="background:'+palettes[k][2]+'"')).join('')+'</div><label>Heading style<select id="font">'+options({serif:'Classic',sans:'Modern'},d.font)+'</select></label>'+button('step:1','Change layout','small'),current)+
 d.sections.map((s,i)=>accordion('section'+i,esc(s.title)||'Untitled section',
 '<label>Show as<select id="kind'+i+'">'+options({text:'Paragraph',list:'List with prices or details',faq:'Question and answer'},s.kind)+'</select></label>'+
 field('heading'+i,'Section title',s.title,'maxlength="130"')+field('body'+i,'Text'+(s.kind==='list'?'<small>One per line, with optional | price</small>':''),s.body,'maxlength="3200"',5)+
 '<div class="row">'+button('up:'+i,'↑ Up','small',i?'':'disabled')+button('down:'+i,'↓ Down','small',i===d.sections.length-1?'disabled':'')+button('remove:'+i,'Remove','flat small danger')+'</div>',current)).join('')+
 (d.sections.length<16?'<div class="section stack"><button data-do="add" class="small">+ Add a section</button></div>':'');
 hints();
 $('#panel').querySelectorAll('input,select,textarea').forEach(input=>{
  if(input.id==='photo'){input.onchange=()=>photo(input.files[0]);return}
  let first=true;
  input.onblur=()=>{first=true};
  input.oninput=()=>{
   if(first||input.tagName==='SELECT'){checkpoint();first=false}
   const key=input.id,m=key.match(/^(kind|heading|body)(\d+)$/);
   if(m){
    const s=d.sections[Number(m[2])];s[m[1]==='heading'?'title':m[1]]=input.value;
    if(m[1]==='heading')input.closest('details').querySelector('summary').textContent=input.value||'Untitled section';
    if(m[1]==='kind')editPanel('section'+m[2])
   }else{
    if(key==='channel'){d.cta=labels[input.value];$('#cta').value=d.cta;d.target='';$('#target').value=''}
    d[key]=input.value
   }
   change();drawEditor()
  }
 })
}
async function photo(file){
 if(!file)return;
 const current=project;
 try{
  if(!['image/jpeg','image/webp','image/png'].includes(file.type)||file.size>12000000)throw Error();
  const bitmap=await createImageBitmap(file),c=document.createElement('canvas'),ratio=Math.min(1,1500/Math.max(bitmap.width,bitmap.height));
  c.width=Math.max(1,Math.round(bitmap.width*ratio));c.height=Math.max(1,Math.round(bitmap.height*ratio));
  const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(bitmap,0,0,c.width,c.height);bitmap.close();
  if(current!==project||screen!==2)return;
  const result=c.toDataURL('image/jpeg',.82);
  if(result.length>=1800000)throw Error();
  checkpoint();project.data.photo=result;project.data.alt='';change();editPanel('appearance');drawEditor();$('#alt').focus()
 }catch{say('Choose a smaller JPG, PNG or WebP image under 12 MB.')}
}
function focusField(id){
 if(!id)return;
 const group=/^section/.test(id)||['contact','appearance'].includes(id)?id:'main';
 const el=$id('panel-'+group);if(!el)return;
 el.open=true;const focus=$id(id==='main'?'name':id==='contact'?'target':id==='appearance'?'alt':id)||el.querySelector('textarea,input,select');
 focus?.focus({preventScroll:true});focus?.scrollIntoView({block:'center',behavior:'instant'})
}
function drawEditor(){
 const frameEl=$('#live iframe'),old=frameEl.contentWindow?.scrollY||0;
 frameEl.onload=()=>{
  const doc=frameEl.contentDocument;
   bindAnchors(frameEl);
  frameEl.contentWindow.scrollTo(0,old);
  doc.addEventListener('click',e=>{
   const field=e.target.closest('[data-edit]');if(field){e.preventDefault();focusField(field.dataset.edit)}
  })
 };
 frameEl.srcdoc=render(project.data,true);
 $('#siteTitle').textContent=project.data.name;
 $('#undo').disabled=!historyStack.length;$('#redo').disabled=!redoStack.length
}
function editor(focus){
 switchView(2);
 main.innerHTML='<div class="bar tools"><div class="row"><h3 id="siteTitle"></h3>'+button('undo','Undo','small flat','id="undo"')+button('redo','Redo','small flat','id="redo"')+'</div><div class="row">'+button('phone',phone?'Desktop':'Phone','small','id="phone"')+button('testView','Preview','small')+button('step:3','Check site →','primary')+'</div></div><div class="workspace"><aside class="panel" id="panel"></aside><div id="canvas" class="canvas '+(phone?'phone':'')+'">'+frame('live','Select content to edit')+'</div></div>';
 editPanel('main');drawEditor();if(focus)focusField(focus)
}
function sectionAction(op,i){
 const list=project.data.sections;
 if(op==='remove'&&!confirm('Remove this section? You can use Undo to restore it.'))return;
 checkpoint();
 if(op==='remove')list.splice(i,1);
 else if(op==='add'){i=list.length;list.push({title:'',body:'',kind:'text'})}
 else{const [s]=list.splice(i,1);i+=op==='up'?-1:1;list.splice(i,0,s)}
 change();editPanel('section'+i);drawEditor();if(op!=='remove')focusField('section'+i)
}
function testView(){
 dialog('Try your website','<p>The contact button opens your chosen app or link. No message is sent automatically.</p>'+frame('try','Interactive preview')+button('sizeModal','Phone view'),true);
 const f=$('#try iframe');f.onload=()=>{bindAnchors(f);f.contentDocument.addEventListener('click',e=>{
  const a=e.target.closest('a');if(!a||a.getAttribute('href').startsWith('#'))return;
  e.preventDefault();if(confirm('Open '+a.getAttribute('href')+'?'))window.open(a.getAttribute('href'),'_blank','noopener')
 })};f.srcdoc=render(project.data)
}
function checkContent(d){
 const notes=[],add=(name,pass,detail,fix,warning=false)=>notes.push({name,pass,detail,fix,warning});
 const badSection=d.sections.findIndex(s=>!s.title||!s.body);
 add('Business details',Boolean(d.name&&d.title&&d.about),'Complete the business name, headline and introduction.','main');
 add('Sections',badSection<0,'Fill in or remove empty sections.','section'+badSection);
 add('Contact button',Boolean(d.cta&&destination(d)),'Add a working contact and clear button label.','contact');
 add('Image description',!d.photo||!!d.alt,'Describe your photo for people who use a screen reader.','appearance');
 const lines=[d.title,d.about,...d.sections.flatMap(s=>[s.title,s.body])];
 const risky=lines.find(s=>/\b(?:supercharge|game.changing|unlock your|guaranteed|revolutionary|seamless|lorem ipsum|todo|tbd)\b/i.test(s));
 if(risky)add('Review the wording',false,'Check the claim or replace generic wording in “'+risky.slice(0,100)+'”.','title',true);
 if(d.title===d.name)add('Consider a specific headline',false,'Tell visitors what you offer in the headline.','title',true);
 if(new Set(lines.map(x=>x.toLowerCase())).size!==lines.length)add('Repeated wording',false,'Check whether each section adds new information.','main',true);
 return notes
}
async function checkRender(d,width,holder){
 const f=document.createElement('iframe');f.setAttribute('sandbox','allow-same-origin');f.style.width=width+'px';f.style.height=(width<700?844:920)+'px';
 const ready=new Promise((ok,no)=>{let t=setTimeout(()=>no(Error('Preview timed out.')),6500);f.onload=()=>{clearTimeout(t);ok()}});
 f.srcdoc=render(d);holder.append(f);await ready;
 const doc=f.contentDocument;
 const links=Array.from(doc.links),cta=doc.querySelector('.go');
 let answer=true;for(const el of doc.querySelectorAll('details')){const toggle=el.querySelector('summary');toggle.click();answer=answer&&el.open}
 const result={fits:doc.documentElement.scrollWidth<=width+1,images:[...doc.images].every(im=>im.complete&&im.naturalWidth>0),
 nav:links.every(a=>!a.hash||!a.getAttribute('href').startsWith('#')||doc.getElementById(a.hash.slice(1)))&&answer&&doc.querySelectorAll('h1').length===1,
 action:!!destination(d)&&cta.getAttribute('href')===destination(d)&&cta.getBoundingClientRect().height>=42&&cta.tabIndex>=0};
 f.remove();return result
}
function siteSummary(d){
 return '<div class="sticky">'+frame('summary','Current website')+'<div class="bar gap">'+button('testView','Try the page ↗')+button('step:2','Edit website','flat')+'</div></div>'
}
async function checks(publish=false){
 switchView(3);const run=checking,d=clean(project.data),rows=checkContent(d);
 main.innerHTML='<div class="wrap twocol"><div><div class="eyebrow">Before publishing</div><h1>Check your website.</h1><p id="report" role="status">Testing the page at phone and desktop widths…</p><div id="results"></div><div id="trial"></div></div>'+siteSummary(d)+'</div>';
 paint('summary',d,1050);
 try{
  const [small,large]=await Promise.all([390,1440].map(w=>checkRender(d,w,$('#trial'))));
  if(run!==checking)return;
  for(const [label,r] of [['Phone · 390 px',small],['Desktop · 1,440 px',large]]){
   rows.push({name:label,pass:r.fits&&r.images,detail:'Check for a broken image or text that runs off screen.',fix:'appearance'})
  }
  rows.push({name:'Navigation and expandable answers',pass:small.nav&&large.nav,detail:'Check the section titles and page structure.',fix:'main'});
  if(destination(d))rows.push({name:'Contact link on both screens',pass:small.action&&large.action,detail:'Check the action and tap target.',fix:'contact'})
 }catch{if(run!==checking)return;rows.push({name:'Browser test',pass:false,detail:'Could not finish testing. Reopen Studio in Chrome or Edge.',fix:'main'})}
 $('#trial').remove();
 const blocked=rows.filter(x=>!x.pass&&!x.warning);
 $('#report').textContent=blocked.length?'Fix '+blocked.length+(blocked.length===1?' item':' items')+' before exporting.':'Automatic checks complete. Try the contact button yourself.';
 $('#results').innerHTML=rows.map(x=>'<div class="check '+(!x.pass?'fail':'')+'"><i>'+(x.pass?'✓':x.warning?'?':'!')+'</i><div><b>'+x.name+'</b>'+(!x.pass?'<p>'+esc(x.detail)+'</p>':'')+'</div>'+(!x.pass?button('fix:'+x.fix,x.warning?'Review':'Fix','flat small'):'')+'</div>').join('')+
 '<p class="note gap">The checks cover this page. They cannot confirm delivery, bookings or an external service. Verify your facts, contact details and image rights.</p><div class="row gap">'+(blocked.length?button('step:3','Run again'):button('release','Continue to publish →','primary'))+'</div>';
 if(publish&&!blocked.length)release()
}

function external(url,label){
 return '<a class="button" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+' ↗</a>'
}
function release(){
 switchView(4);
 const d=project.data,folders=typeof window.showDirectoryPicker==='function';
 main.innerHTML='<div class="wrap twocol"><div><div class="eyebrow">Publish & update</div><h1>Put your website online.</h1>'+
 '<div class="stack"><h2>1. Save your website</h2><label class="option"><input type="checkbox" id="approve"> I checked the text, image rights and contact button.</label>'+
 '<div class="row">'+(folders?button('folder','Save website folder','primary','disabled'):'')+button('export','Download index.html',folders?'flat':'primary','disabled')+'</div>'+ 
 '<p id="exportNote" class="notice">Your draft stays private. '+(folders?'Choose where to create a new folder containing only your website. ':'')+'Each export creates a version you can restore later.</p>'+button('backup','Save editable backup','flat small')+
 '<h2>2. Upload to your host</h2><p>New website? Open Netlify Drop, sign in if asked and drag the folder containing only <b>index.html</b> onto the page. Your host will give you a public link. Review any plan or billing options there.</p>'+
 '<div class="row">'+external('https://app.netlify.com/drop','Open Netlify Drop')+external('https://app.netlify.com/apps','Update an existing site')+'</div>'+
 '<p class="note">Updating? Open your existing site at your host and upload the replacement there to keep the same address. Keep a copy of your last working site. Never upload the backup or Studio itself.</p>'+
 '<h2>3. Keep your address here</h2><p>Open the public link on your phone and try contacting your business. Then save the address to reopen it later.</p>'+
 field('address','Your published website',project.live,'placeholder="https://…" maxlength="1024"')+
 '<div class="row">'+button('live','Save address')+'<span id="visit">'+(project.live?external(project.live,'Visit website'):'')+'</span>'+button('home','My websites','flat')+'</div></div></div>'+siteSummary(d)+'</div>';
 paint('summary',d,1050);
 $('#approve').onchange=e=>toggleExport(!e.target.checked)
}
function toggleExport(disabled){
 for(const b of main.querySelectorAll('[data-do="export"],[data-do="folder"]'))b.disabled=disabled
}
async function saveFolder(data,number){
 const root=await window.showDirectoryPicker({mode:'readwrite'});
 const name='Website-'+slug()+'-v'+number+'-'+crypto.randomUUID().slice(0,6);
 const folder=await root.getDirectoryHandle(name,{create:true});
 for await(const entry of folder.keys())throw Error('Choose a new folder.');
 const file=await folder.getFileHandle('index.html',{create:true});
 const stream=await file.createWritable();
 await stream.write(render(data));await stream.close();
 return name
}
async function exportPage(useFolder){
 const approve=$('#approve');if(!approve?.checked||approve.disabled)return;
 const data=clean(project.data),number=(project.releases[0]?.number||0)+1;
 let note='Find index.html in Downloads and put it in an empty folder. If your browser added a number, rename the file to index.html.';
 approve.disabled=true;toggleExport(true);
 try{
  if(useFolder){
   const name=await saveFolder(data,number);
   note='Upload the new folder named '+name+'.';
  }else download('index.html',render(data),'text/html;charset=utf-8')
 }catch(error){
  if(approve.isConnected){
   if(error.name!=='AbortError')$('#exportNote').textContent='Could not save the folder. Choose Download index.html and place it in an empty folder instead.';
   toggleExport(false)
  }
  return
 }finally{approve.disabled=false}
 if(!approve.isConnected)return;
 project.releases.unshift({data,number,date:Date.now()});
 project.releases.length=Math.min(project.releases.length,10);change();save();
 $('#exportNote').textContent='Version '+number+' prepared. '+note+' Continue to step 2.';
 $('#approve').checked=false;$('[data-do="export"]').disabled=true
}
function backup(){
 const {data,releases,live}=project;
 download(slug()+'.pagegrove.json',JSON.stringify({format:'pagegrove-studio-1',data:clean(data),releases,live}),'application/json');
 if(modal.open)modal.close();
 say('Keep this backup private. Use Open backup to edit it on another device.')
}
function manage(){
 dialog('Versions & backups','<p>Keep an editable copy on your computer. The last 10 exports are kept in this browser. Restoring changes your draft only. Use Undo to reverse it.</p>'+
 '<div class="row">'+button('backup','Download editable backup','primary')+(project.live?external(project.live,'Visit website'):'')+'</div>'+
 (project.releases.length?project.releases.map((r,i)=>'<div class="bar project"><div><b>Version '+r.number+'</b><p class="note">'+stamp(r.date)+'</p></div><div class="row">'+button('compare:'+i,'Compare','small')+button('restore:'+i,'Restore','small')+button('copy:'+i,'Get HTML','small flat')+'</div></div>').join(''):'<p>Your first version will appear here when you download the website.</p>'))
}
function restoreBackup(){
 dialog('Open an editable backup','<p>Select your .pagegrove.json file or an older Studio backup to create a separate copy. Existing projects will stay as they are.</p><label>Project file<input type="file" accept=".json" id="jsonFile"></label><p id="problem" role="alert"></p>');
 $('#jsonFile').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  try{
   if(file.size>26000000)throw Error();
   const raw=JSON.parse(await file.text());
   if(!['pagegrove-studio-1','unslop-studio-1'].includes(raw.format)||!raw.data||!Array.isArray(raw.releases))throw Error();
   const releases=raw.releases.slice(0,10).map(r=>{
    if(!Number.isSafeInteger(r.number)||r.number<1||!Number.isFinite(new Date(r.date).getTime()))throw Error();
    return {data:clean(r.data),date:new Date(r.date).getTime(),number:r.number}
   });
   if(!modal.open||!e.target.isConnected)return;
   const live=destination({channel:'link',target:typeof raw.live==='string'?raw.live:''});
   const data=clean(raw.data);
   modal.close();newProject(data,2);project.releases=releases;project.live=live;change();say('Backup opened as a new project.')
  }catch{if($('#problem'))$('#problem').textContent='Choose a valid Pagegrove Studio backup under 26 MB.'}
 }
}
// Only extract plain text. Pasted documents and their resources never enter the live page.
function extract(raw){
 if(!/<[a-z][^>]*>/i.test(raw)){
  const lines=raw.trim().split(/\r?\n/);
  return clean({name:lines.length>1?lines.shift():'',about:lines.join('\n')})
 }
 const template=document.createElement('template');template.innerHTML=raw;
 const doc=template.content;
 doc.querySelectorAll('script,style,iframe,object,noscript,svg,template,nav,[hidden]').forEach(el=>el.remove());
 const read=el=>el?.textContent.replace(/\s+/g,' ').trim()||'';
 const name=read(doc.querySelector('header a,header b'))||read(doc.querySelector('title'))||read(doc.querySelector('h1'));
 const title=read(doc.querySelector('h1'));
 const about=doc.querySelector('meta[name="description"]')?.content||read(doc.querySelector('main p,article p'))||read(doc.querySelector('p'));
 const sections=[];
 for(const h of doc.querySelectorAll('h2,details summary')){
  const items=[];let el=h.nextElementSibling;
  while(el&&!/^H[12]$/.test(el.tagName)){
   if(el.matches('p,div,ul,ol,dl'))items.push(read(el));el=el.nextElementSibling
  }
  if(read(h)&&items.length)sections.push({title:read(h),body:items.join('\n'),kind:h.matches('summary')?'faq':'text'})
 }
 const href=doc.querySelector('a[href^="mailto:" i],a[href^="tel:" i]')?.getAttribute('href')||'';
 return clean({name,title,about,sections,channel:/^tel:/i.test(href)?'phone':'email',target:href.split(':')[1]?.split('?')[0]})
}
async function localRequest(path,body){
 const response=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(25000)});
 if(!response.ok)throw Error();return response.json()
}
function upgrade(){
 dialog('Improve an existing website','<p>Start a separate draft from a page you own. We’ll pick out text for review. Design, photos, forms, shopping and other interactive features stay on your original site.</p>'+
 '<form class="stack" id="upgrade">'+(hosted?field('sourceURL','Public page address','','type="url" placeholder="https://…"'):'<p class="notice">For a web address, use the local launcher with Node.js 22. You can also copy the text directly below.</p>')+
 '<label>Choose a saved page<input type="file" id="sourceFile" accept=".html,.htm,.txt"></label>'+field('paste','Or paste text or HTML','','placeholder="Business name on the first line, description below"',4)+
 '<span id="problem" role="alert"></span><button class="primary">Review the details →</button></form>');
 $('#upgrade').onsubmit=async e=>{
  e.preventDefault();
  const form=e.target,file=$('#sourceFile').files[0],url=$('#sourceURL')?.value.trim(),paste=$('#paste').value.trim();
  const submit=form.querySelector('button');$('#problem').textContent='';
  if([file,url,paste].filter(Boolean).length!==1){$('#problem').textContent='Choose one source for your page.';return}
  submit.disabled=true;submit.textContent='Reading your page…';
  try{
   if(file?.size>5000000||paste.length>5000000)throw Error();
   const d=url?clean(await localRequest('import',{url})):extract(file?await file.text():paste);
   if(!form.isConnected||!modal.open)return;
   if(!d.name&&!d.about&&!d.title)throw Error();
   modal.close();details(d);say('Check the extracted details. Review the headline and sections in Edit.')
  }catch{
   if(form.isConnected){$('#problem').textContent='Unable to read this page. Try pasting the text or choosing a file under 5 MB.';submit.disabled=false;submit.textContent='Review the details →'}
  }
 }
}

function navigate(step){
 if(step===0)details(project.data,true);
 else if(step===1)designs();
 else if(step===2)editor();
 else checks(step===4)
}
function compare(i){
 const r=project.releases[i];
 dialog('Compare with version '+r.number,'<div class="compare"><div><b>Earlier export</b>'+frame('before','Earlier export')+'</div><div><b>Current draft</b>'+frame('after','Current draft')+'</div></div><div class="row">'+button('manage','← Versions')+button('restore:'+i,'Restore earlier version')+'</div>',true);
 paint('before',r.data,1080);paint('after',project.data,1080)
}
function help(){
 dialog('Using Studio','<p><b>Start with your business.</b> Give your name, who you help and what you offer. The builder arranges your words into three one-page designs. It does not invent testimonials, photos or prices.</p>'+
 '<p><b>Try the sample.</b> Choose a design and click the headline, picture or contact button in Edit. Try Phone, Undo and Preview. Return to Designs at any time.</p>'+
 '<p><b>Check before sharing.</b> Use a real public contact. Try a message or booking yourself. Download index.html and upload it to your host. Publishing is a separate step.</p>'+
 '<p><b>Come back later.</b> Open Studio the same way in the same browser to find your projects. Keep an editable backup from Versions in case you move your files or clear browser data.</p>'+
 '<p>Using the full repository? PRACTICE.cmd runs the separate guided practice lesson on Windows with Node.js 22 or newer.</p>')
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-do]');if(!b||b.disabled)return;
 const [action,key]=b.dataset.do.split(':'),i=Number(key);
 try{
  switch(action){
   case 'close':modal.close();break;
   case 'home':await home();break;
   case 'help':help();break;
   case 'new':details();break;
   case 'upgrade':upgrade();break;
   case 'sample':newProject(generate(sample));break;
   case 'import':restoreBackup();break;
   case 'versions':case 'open':{
    const run=checking,found=(await records()).find(item=>item.id===key);
    if(run!==checking)return;
    if(!found)return say('This project is no longer available. Open your backup.');
    project=found;phone=false;historyStack=[];redoStack=[];editor();
    if(action==='versions')manage();break
   }
   case 'step':
    if(screen===0){
     if(i===0)return;
     const submit=$('#details button.primary');submit.dataset.next=key;$('#details').requestSubmit(submit);delete submit.dataset.next
    }else navigate(i);
    break;
   case 'cancel':editor();break;
   case 'preview':openDesign(key);break;
   case 'sizeModal':{
    const narrow=$('#modal .screen').classList.toggle('narrow');
    b.textContent=narrow?'Desktop view':'Phone view';break
   }
   case 'layout':
    modal.close();if(project.data.layout!==key){checkpoint();project.data.layout=key;change()}editor();break;
   case 'phone':phone=!phone;$('#canvas').classList.toggle('phone',phone);b.textContent=phone?'Desktop':'Phone';break;
   case 'testView':testView();break;
   case 'undo':case 'redo':{
    const [from,to]=action==='undo'?[historyStack,redoStack]:[redoStack,historyStack];
    if(!from.length)return;to.push(project.data);project.data=from.pop();change();editor();break
   }
   case 'up':case 'down':case 'remove':case 'add':sectionAction(action,i);break;
   case 'theme':case 'removePhoto':
    checkpoint();
    if(action==='theme')project.data.theme=key;
    else{project.data.photo='';project.data.alt=''}
    change();editPanel('appearance');drawEditor();break;
   case 'fix':editor(key);break;
   case 'release':release();break;
   case 'folder':case 'export':await exportPage(action==='folder');break;
   case 'backup':backup();break;
   case 'manage':manage();break;
   case 'compare':compare(i);break;
   case 'copy':download('index.html',render(project.releases[i].data),'text/html;charset=utf-8');break;
   case 'restore':
    checkpoint();project.data=clones(project.releases[i].data);change();modal.close();editor();say('Earlier version restored to draft. Your public site is unchanged.');break;
   case 'live':{
    const target=$('#address').value.trim(),url=destination({channel:'link',target});
    if(target&&!url)return say('Enter the full website address beginning with https://.');
    project.live=url;change();$('#visit').innerHTML=url?external(url,'Visit website'):'';
    if(await save())say(url?'Website address saved.':'Address removed.');break
   }
  }
 }catch{say('Could not complete this step. Save an editable backup from Versions and try again.')}
});
home();
})();
