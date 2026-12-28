// Shared by the offline studio, the local launcher and the test suite.
(function (global) {
"use strict";
const palettes={
  forest:['#f6f6ec','#122f2a','#155545','#dce9ce','#efc76a'],
  clay:['#fff9ef','#322421','#963b21','#f1d9ba','#ee9665'],
  ink:['#f5f6ff','#161f45','#283eaa','#dde5fb','#ffad83'],
  plum:['#fff6f9','#392037','#792556','#f4dce9','#ffad73'],
  stone:['#fbfaf6','#262827','#2c3536','#e3e3d8','#e7c8a3']
};
const layouts={story:'Story',directory:'Service guide',poster:'Showcase'};
const channels={email:'Email',phone:'Phone call',whatsapp:'WhatsApp',link:'Booking or website link'};
const labels={email:'Send an enquiry',phone:'Call us',whatsapp:'Message us',link:'Book now'};
const esc=x=>String(x??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const tidy=(s,n=150)=>typeof s==='string'?s.trim().slice(0,n):'';
function clean(raw={}){
  if(!raw || typeof raw!=='object')throw Error('Choose a website project saved by Pagegrove.');
  const d={};
  for(const [key,max] of Object.entries({name:90,about:1800,title:200,where:140,target:1024,cta:65,alt:180,language:8}))d[key]=tidy(raw[key],max);
  d.language=['hi','en','bn','ta','te','mr','gu','pa','kn','ml','ur'].includes(d.language)?d.language:'en';
  d.channel=typeof raw.channel==="string"&&Object.hasOwn(channels,raw.channel)?raw.channel:'email';
  d.layout=typeof raw.layout==="string"&&Object.hasOwn(layouts,raw.layout)?raw.layout:'story';
  d.theme=typeof raw.theme==="string"&&Object.hasOwn(palettes,raw.theme)?raw.theme:'forest';
  d.font=raw.font==='sans'?'sans':'serif';
  d.photo=typeof raw.photo==='string'&&raw.photo.length<1800000&&/^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/]+=*$/.test(raw.photo)?raw.photo:'';
  d.art=['ridge','print','none'].includes(raw.art)?raw.art:'print';
  d.sections=(Array.isArray(raw.sections)?raw.sections:[]).slice(0,16).map(s=>({
    title:tidy(s?.title,130),body:tidy(s?.body,3200),kind:['text','list','faq'].includes(s?.kind)?s.kind:'text'
  }));
  return d;
}
function generate(raw){
  const d=clean(raw);
  if(!d.name||!d.about)throw Error('Add the business name and a short description.');
  d.cta=d.cta||labels[d.channel];
  const sentence=d.about.match(/^(.{12,90}?)[.!?।](?:\s+|$)/u);
  if(!d.title&&sentence&&d.about.slice(sentence[0].length).trim().length>12){
    d.title=sentence[1];d.about=d.about.slice(sentence[0].length).trim();
  }
  d.title=d.title||d.name;
  if(d.sections.some(s=>s.kind==='list'))d.layout='directory';
  return d;
}
function destination(d){
  const t=d.target.trim();
  if(!t||/[\r\n]/.test(t))return '';
  if(d.channel==='email')return /^[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}$/.test(t)?'mailto:'+t:'';
  if(['whatsapp','phone'].includes(d.channel)){
    const phone=t.replace(/[\s().-]/g,'');
    if(!/^\+?[1-9]\d{6,14}$/.test(phone))return '';
    return d.channel==='phone'?'tel:'+phone:'https://wa.me/'+phone.replace(/^\+/,'');
  }
  try{const url=new URL(t);if(/^https:\/\//i.test(t)&&url.protocol==='https:'&&!url.password&&!url.username)return url.href}catch{}
  return '';
}
function illustration(d){
  if(d.photo)return '<img src="'+d.photo+'" alt="'+esc(d.alt)+'">';
  if(d.art==='none')return '';
  const ridge='<circle cx="390" cy="160" r="89" fill="var(--gold)"/><path fill="#a7bfa3" d="M0 241L79 193 100 201 180 127 215 145 253 113 380 240 495 145 600 213V600H0Z"/><path fill="#fcf9ea" d="M144 160L180 127 215 145 253 113 320 182 261 153 249 170 205 158 205 176 174 152Z"/><path fill="#648f7a" d="M0 172Q120 244 164 287L258 246 342 286 455 196 600 258V600H0Z"/><path fill="var(--accent)" d="M0 235Q158 310 237 389Q405 264 600 248V600H0Z"/><path fill="var(--fg)" d="M0 456Q146 429 300 384L600 301V600H0Z"/><path fill="var(--gold)" d="M485 313Q270 392 387 410Q502 464 174 600H50Q463 458 349 419Q237 393 485 313"/>'+Array.from({length:45},(_,i)=>'<path fill="var(--fg)" transform="translate('+(i*17%600)+' '+(444-(i*17%600)*.22+Math.cos(i)*13)+') scale('+(1+(i%5)*.36)+')" d="M0 14V-48L-11 -17H-6L-14 -4H-6L-17 9H0H17L6 -4H14L6 -17H11L0 -48"/>').join('');
  const print='<circle cx="430" cy="153" r="121" fill="var(--gold)"/>'+Array.from({length:8},(_,i)=>'<path d="M'+(i*47-181)+' 600v-164a280 280 0 0 1 560 0v164" stroke="var(--accent)" stroke-width="22" fill="none"/>').join('')+'<path d="M0 600V333Q220 333 292 600" fill="var(--fg)"/>';
  return '<svg aria-hidden="true" viewBox="0 0 600 600" preserveAspectRatio="xMidYMid slice"><rect width="600" height="600" fill="var(--soft)"/>'+(d.art==='ridge'?ridge:print)+'</svg>';
}
function render(raw,editable=false){
  const d=clean(raw),[bg,fg,accent,soft,gold]=palettes[d.theme];
  const edit=id=>editable?' data-edit="'+id+'"':'';
  const url=destination(d);
  const action='<a class="go" href="'+esc(url||'#contact')+'"'+edit('contact')+'>'+esc(d.cta)+' <span aria-hidden="true">↗</span></a>';
  const art=illustration(d);
  const picture=art?'<figure'+edit('appearance')+'>'+art+'</figure>':'';
  const title='<h1'+edit('title')+'>'+esc(d.title)+'</h1>';
  const intro='<p class="intro"'+edit('about')+'>'+esc(d.about)+'</p>';
  const place=d.where?'<div class="place"'+edit('where')+'>'+esc(d.where)+'</div>':'';
  const parts=d.sections.map((s,i)=>{
    const head='<h2>'+esc(s.title)+'</h2>';
    const text='<p>'+esc(s.body)+'</p>';
    const list='<ul>'+s.body.split(/\n/).filter(Boolean).map(line=>{
      const [name,...more]=line.split('|');return '<li><span>'+esc(name.trim())+'</span><strong>'+esc(more.join('|').trim())+'</strong></li>'
    }).join('')+'</ul>';
    return '<section id="part'+i+'"'+edit('section'+i)+'>'+(s.kind==='faq'?'<details><summary>'+esc(s.title)+'</summary>'+text+'</details>':head+(s.kind==='list'?list:text))+'</section>'
  });
  const hero=d.layout==='directory'?
    '<div class="catalog"><div class="index">'+place+title+(parts.length||picture?intro+action:'')+'</div><div class="items">'+(parts.shift()||(!picture?intro+action:''))+picture+'</div></div>':
    d.layout==='poster'?'<div class="show">'+place+title+picture+'<div class="row">'+intro+action+'</div></div>':
    '<div class="lead"><div>'+place+title+intro+action+'</div>'+picture+'</div>';
  const nav=d.sections.slice(0,3).map((s,i)=>'<a href="#part'+i+'">'+esc(s.title.slice(0,36))+'</a>').join('');
  const css=`
  :root{--bg:${bg};--fg:${fg};--accent:${accent};--soft:${soft};--gold:${gold};--display:${d.font==='sans'?'600 1em/1.04 Arial,sans-serif':'400 1em/1.04 Georgia,serif'}}
  *{box-sizing:border-box}body{margin:0 auto;background:var(--bg);color:var(--fg);font:18px/1.55 Arial,sans-serif;overflow-wrap:anywhere;max-width:1690px;padding:0 6vw}
  a{color:inherit;text-underline-offset:.26em}a:focus-visible,summary:focus-visible{outline:3px solid var(--accent);outline-offset:4px}
  header,nav,.row,footer,li{display:flex;align-items:center;justify-content:space-between;gap:24px}
  header{padding:25px 0;border-bottom:1px solid color-mix(in srgb,var(--fg) 20%,transparent)}.brand{font-size:clamp(21px,2.1vw,32px);font-weight:700;letter-spacing:-.04em;line-height:1.12}
  nav{font-size:15px;flex-wrap:wrap}nav a{text-decoration:none}nav a:hover{text-decoration:underline}
  h1,h2,summary{font:var(--display);letter-spacing:-.048em;margin:0;text-wrap:balance}
  h1{font-size:clamp(50px,6.1vw,109px)}h2,summary{font-size:clamp(31px,3.4vw,55px)}.place{font-weight:600;color:var(--accent);margin:0 0 24px;letter-spacing:.02em}
  p{white-space:pre-line;margin:0;max-width:58ch}p.intro{margin:24px 0 31px;font-size:clamp(18px,1.59vw,26px);line-height:1.5}
  .go{background:var(--accent);color:white;display:inline-flex;align-items:center;justify-content:space-between;gap:22px;font-weight:600;text-decoration:none;padding:16px 22px;border-radius:6px;font-size:17px;max-width:100%}.go:hover{filter:brightness(.86)}
  figure{margin:0;overflow:hidden}img,svg{width:100%;display:block;height:100%;object-fit:cover}
  .lead,.catalog{display:grid;align-items:center;gap:6%;grid-template-columns:1.03fr 1fr;padding:5.5vw 0}
  .lead:has(>div:only-child){grid-template-columns:1fr;max-width:1050px}.lead figure{aspect-ratio:1/1.04;border-radius:48% 48% 6px 6px}
  .show{padding:4vw 0}.show h1{font-size:clamp(52px,7vw,124px);max-width:19ch}.show figure{height:clamp(250px,36vw,560px);margin-top:3vw}.show .go{flex-shrink:0;max-width:45%}
  .catalog{grid-template-columns:.82fr 1.18fr;align-items:start}.catalog h1{font-size:clamp(45px,5.1vw,82px)}.catalog figure{aspect-ratio:1.9}.items section{display:block;border:0;padding:0 0 32px}.items h2{font-size:32px;margin-bottom:20px}
  section,footer{border-top:1px solid color-mix(in srgb,var(--fg) 30%,transparent);padding:4vw 0}
  section{display:grid;grid-template-columns:1fr 1.3fr;gap:6%}section:has(details){display:block}summary{cursor:pointer;font-size:clamp(24px,2.5vw,38px)}details p{margin-top:20px}
  ul{padding:0;margin:0}li{border-bottom:1px solid color-mix(in srgb,var(--fg) 20%,transparent);padding:17px 0;align-items:baseline}li strong{color:var(--accent);text-align:end}
  footer{align-items:start}footer a{color:var(--accent);font-weight:bold}footer div{max-width:68%}
  @media(max-width:780px){nav{display:none}header{padding:20px 0}.catalog,.lead,section{display:flex;flex-direction:column;align-items:stretch;gap:28px;padding:36px 0}.show{padding:32px 0}.show figure{margin-top:25px}.row,footer{display:block}.show .go,footer div{max-width:100%}.place{font-size:15px;margin-bottom:16px}footer{padding:24px 0}footer div{margin-bottom:12px}h1,.show h1,.catalog h1{font-size:clamp(40px,10vw,64px)}.lead figure{aspect-ratio:1.14}li{gap:15px}.go{min-height:50px}section{gap:18px}.items section{padding-top:5px}}
  ${editable?'[data-edit]{cursor:pointer}[data-edit]:hover,[data-edit]:focus-visible{outline:3px dashed var(--accent);outline-offset:5px}':''}`;
  return '<!doctype html><html dir="auto" lang="'+d.language+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(d.title===d.name?d.name:d.title+' | '+d.name)+'</title><meta name="description" content="'+esc(d.about.slice(0,160))+'"><style>'+css+'</style></head><body><header><div class="brand"'+edit('name')+'>'+esc(d.name)+'</div><nav>'+nav+'</nav></header><main>'+hero+parts.join('')+'</main><footer id="contact"'+edit('contact')+'><div><b>'+esc(d.name)+'</b><br>'+esc(d.where)+'</div><a href="'+esc(url||'#contact')+'">'+esc(d.target||d.cta)+'</a></footer></body></html>'
}
global.StudioSite={clean,generate,render,destination,esc,palettes,channels,labels,layouts};
})(globalThis);
