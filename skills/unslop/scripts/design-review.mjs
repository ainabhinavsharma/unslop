#!/usr/bin/env node
import { createRequire } from "node:module";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { randomUUID } from "node:crypto";
import { digest, lockWorkspace, atomicWrite } from "./workspace.mjs";
import { designState, changeDesign, share, writePlan } from "./design-memory.mjs";
import { pageTask } from "./design-concepts.mjs";

const hype=/\b(?:unlock (?:your|the)|supercharge|seamless(?:ly)?|revolutioni[sz]e|next[- ]generation|game[- ]chang(?:er|ing)|elevate your|transform your|cutting[- ]edge|endless possibilities|in today's fast-paced)\b/i;
const normalize=s=>s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();

export function copyReview(pages) {
  const seen=new Map(), findings=[];
  for(const page of pages) {
    for(const [i,line] of String(page.draft||"").split(/\r?\n/).entries()){
      const text=line.replace(/^#+\s*/,"").trim();
      if(!text || text.startsWith("<!--")) continue;
      if(hype.test(text)) findings.push({rule:"generic-copy",slug:page.slug,line:i+1,evidence:text.slice(0,160),
        suggestion:"Name the actual user, action and outcome. Keep quoted customer language intact."});
      const key=normalize(text);
      if(key.length<40) continue;
      if(!seen.has(key)) seen.set(key,page.slug);
      if(seen.get(key)!==page.slug) findings.push({rule:"reused-passage",slug:page.slug,line:i+1,evidence:text.slice(0,160),
        suggestion:"Also appears on "+seen.get(key)+". Keep required terms consistent. Give the rest a page-specific job."});
    }
  }
  return findings;
}

// Runs in the rendered page. Collect aggregates and short examples, never form values.
function inspectPage() {
  const all=(selector,scope=document)=>[...scope.querySelectorAll(selector)];
  const visible=e=>e.getClientRects().length && getComputedStyle(e).visibility!=="hidden";
  const main=document.querySelector("main")||document.body;
  const blocks=all(":scope > :is(section,article,div,form,table,header,aside)",main).filter(visible);
  const sections=blocks.length>1?blocks:all("section,article,form,table",main).filter(visible).slice(0,24);
  const describe=element=>{
    const items=[...element.children].filter(visible);
    const styles=getComputedStyle(element);
    const cards=items.filter(e=>e.querySelector("h2,h3,h4") && e.getBoundingClientRect().width<element.clientWidth*.65);
    const grid=cards.length>=3 && /grid|flex/.test(styles.display);
    const role=element.matches("form,table")?element.localName:
      element.querySelector("form,table")?.localName || (grid?"grid":element.querySelector("img,video,canvas,svg")?"media":"text");
    return {role,alignment:styles.textAlign,depth:Math.min(4,Math.ceil(element.getBoundingClientRect().height/innerHeight*2)),
      title:(element.querySelector("h1,h2,h3")?.textContent||"").trim().slice(0,100)};
  };
  const elements=all("*",main).filter(visible).slice(0,1800);
  const gradients=elements.filter(e=>getComputedStyle(e).backgroundImage.includes("gradient(")).length;
  const animated=elements.filter(e=>getComputedStyle(e).animationName!=="none").length;
  const headings=all("h1,h2",main).filter(visible).map(e=>e.innerText.trim().slice(0,150)).slice(0,40);
  const anchors=all("a",main).filter(visible);
  const name=e=>(e.getAttribute("aria-label")||e.innerText||e.title||e.querySelector("img")?.alt||"").trim().slice(0,80);
  const missing=anchors.filter(e=>{
    const href=e.getAttribute("href");
    return href && /^#[\w-]+$/.test(href) && !document.getElementById(href.slice(1)) && !document.getElementsByName(href.slice(1)).length;
  }).map(e=>e.getAttribute("href"));
  const placeholders=anchors.filter(e=>["","#"].includes(e.getAttribute("href"))).map(name);
  const unnamed=all("a[href],button",main).filter(visible).filter(e=>!name(e)&&!e.hasAttribute("aria-labelledby")).length;
  const small=all("button,a[href]",main).filter(visible).filter(e=>{
    const r=e.getBoundingClientRect();
    return r.width<24 || r.height<24;
  }).length;
  const failed=all("img",main).filter(visible).filter(e=>e.complete&&!e.naturalWidth && e.currentSrc);
  const emptyImages=failed.filter(e=>new URL(e.currentSrc).origin===location.origin || /^data:/.test(e.currentSrc)).length;
  const excludedImages=failed.length-emptyImages;
  return {headings,sections:sections.map(describe),gradients,animated,unnamed,small,emptyImages,excludedImages,missing,placeholders,
    overflow:Math.max(0,document.documentElement.scrollWidth-innerWidth),
    hasCommerce:!!main.querySelector('[itemtype*="Product"],[data-product-id]'),
    hasInput:!!main.querySelector('input[type="search"],[role="search"],table'),count:elements.length};
}

// A coarse grayscale fingerprint compares broad visual mass. No screenshot bytes enter shared memory.
async function signature(context,png) {
  const page=await context.newPage();
  try {
    return await page.evaluate(async base64=>{
      const image=new Image();
      image.src="data:image/png;base64,"+base64;
      await image.decode();
      const canvas=document.createElement("canvas");canvas.width=12;canvas.height=12;
      const ctx=canvas.getContext("2d");
      ctx.imageSmoothingQuality="high";
      ctx.drawImage(image,0,0,12,12);
      const data=ctx.getImageData(0,0,12,12).data;
      let result="";
      for(let i=0;i<data.length;i+=4) result+=Math.floor((data[i]*.299+data[i+1]*.587+data[i+2]*.114)/16).toString(16);
      return result;
    },png.toString("base64"));
  } finally {await page.close();}
}

export function evaluateView(view,previous=[]) {
  const {width,slug,metrics:m,pixels}=view;
  const findings=[];
  const add=(rule,evidence,fix,severity="review")=>findings.push({rule,severity,width,evidence,fix});
  const type=pageTask({slug}).type;
  const gridCount=m.sections.filter(s=>s.role==="grid").length;
  if(gridCount>=2 && !m.hasCommerce && !m.hasInput && !["catalogue","tool","pricing"].includes(type))
    add("repeated-grid",gridCount+" grid sections on a "+type+" page","Use one real example or a comparison where it answers a different question. Keep grids for genuinely parallel items.");
  if(m.gradients>=5) add("surface-effects",m.gradients+" rendered gradients","Inspect which effects explain state or brand. Remove competing decoration.");
  if(m.animated>=3) add("reduced-motion",m.animated+" animations with reduced motion enabled","Check essential feedback separately from decorative movement.");
  if(m.overflow>2) add("horizontal-overflow",m.overflow+" px beyond viewport","Locate the overflowing element and test narrow widths again.","block");
  if(m.excludedImages) add("external-image",m.excludedImages+" unavailable remote images","Check these assets in a connected preview. The local inspection excludes external requests.");
  if(m.emptyImages) add("missing-image",m.emptyImages+" failed visible images","Restore the source or replace the broken visual.","block");
  if(m.missing.length) add("missing-target",m.missing.slice(0,6).join(", "),"Check the destination and any client-side routing before release.");
  if(m.placeholders.length) add("empty-link",m.placeholders.length+" placeholder links","Verify each action in a browser. Use buttons for local actions.");
  if(m.unnamed) add("unnamed-control",m.unnamed+" controls without an apparent name","Check the accessibility tree and supply the missing accessible names.");
  if(width===390 && m.small) add("small-control",m.small+" small targets","Check spacing, inline link exceptions and touch access.");
  if(m.firstFocus===false) add("keyboard-entry","No focus after the first Tab","Verify keyboard navigation and focus visibility manually.");
  if(m.errors) add("browser-error",m.errors+" uncaught page errors","Reproduce and resolve browser exceptions.","block");
  if(!m.headings.length) add("orientation","No visible H1 or H2","Confirm how a new visitor learns the purpose of this view.");
  for(const title of m.headings.filter(x=>hype.test(x)).slice(0,4)) add("generic-heading",title,"Rewrite using the specific offer, audience and observable result.");
  const structure=digest(JSON.stringify(m.sections.map(s=>[s.role,s.alignment,s.depth])));
  if(m.sections.length>=3 && pixels) {
    const similar=previous.findLast(p=>p.width===width && p.structure===structure &&
      [...pixels].reduce((sum,v,i)=>sum+Math.abs(parseInt(v,16)-parseInt(p.pixels[i],16)),0)/(15*pixels.length)<0.065);
    if(similar) add("historical-similarity","Matching section sequence and similar tonal distribution to "+(similar.slug||"an imported project"),
      "Compare the two tasks. Preserve intentional shared navigation and product conventions. Reconsider interchangeable content layouts.");
  }
  return {findings,pattern:{width,structure,pixels}};
}

function localUrl(value) {
  const url=new URL(value);
  if(!["http:","https:"].includes(url.protocol) || !["localhost","127.0.0.1","[::1]"].includes(url.hostname) ||
      url.username || url.password || url.search || url.hash) throw new Error("Use a local preview URL without credentials, query or fragment.");
  return url;
}

export async function inspect(root,urls,{ignoreShared=false}={}) {
  const targets=[...new Set(urls)].map(localUrl);
  if(!targets.length || targets.length>10) throw new Error("Select 1–10 local preview URLs with --url.");
  const {plan,memory}=await designState(root);
  const {chromium}=createRequire(resolve(process.cwd(),"package.json"))("playwright");
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined});
  const id=randomUUID(), dir=resolve(root,"design","reviews",id);
  const run={id,date:new Date().toISOString(),direction:plan.selected?.id||null,context:plan.context,
    patterns:[],findings:[],views:[],excludedRequests:0};
  const previous=ignoreShared?[]:memory.shared.flatMap(item=>item.patterns);
  try {
    await mkdir(dir,{recursive:true});
    for(const [i,url] of targets.entries()) for(const width of [1440,390]) {
      const context=await browser.newContext({viewport:{width,height:width===390?844:960},reducedMotion:"reduce",serviceWorkers:"block"});
      try {
        await context.route("**/*",async route=>{
          const req=route.request();
          if(new URL(req.url()).origin===url.origin && ["GET","HEAD"].includes(req.method())) {
            // Inspect the destination before following a redirect.
            try {
              const response=await route.fetch({maxRedirects:0,timeout:15000});
              const location=response.headers().location;
              if(!location || new URL(location,req.url()).origin===url.origin) return route.fulfill({response});
            } catch { return route.abort(); }
          }
          run.excludedRequests++;
          return route.abort();
        });
        if(context.routeWebSocket) await context.routeWebSocket("**/*",socket=>socket.close());
        const page=await context.newPage();
        let errors=0;
        page.on("pageerror",()=>errors++);
        const response=await page.goto(url.href,{waitUntil:"load",timeout:20000});
        if(!response?.ok() || !response.headers()["content-type"]?.includes("text/html"))
          throw new Error("Preview did not return HTML successfully: "+url.pathname+" ("+response?.status()+")");
        await page.evaluate(()=>Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,2000))]));
        const metrics=await page.evaluate(inspectPage);
        const file=i+"-"+width+".png";
        const png=await page.screenshot({path:resolve(dir,file),animations:"disabled",timeout:10000});
        await page.keyboard.press("Tab");
        metrics.firstFocus=await page.evaluate(()=>document.activeElement!==document.body);
        metrics.errors=errors;
        const pixels=await signature(context,png);
        const view={width,slug:url.pathname,file,metrics,pixels};
        const otherRoutes=memory.runs.flatMap(r=>r.patterns).filter(p=>p.slug!==url.pathname);
        const {pattern,findings}=evaluateView(view,[...previous,...otherRoutes,...run.patterns.filter(p=>p.slug!==url.pathname)]);
        run.patterns.push({...pattern,slug:url.pathname});
        run.views.push({width,slug:url.pathname,file,metrics});
        run.findings.push(...findings.map(f=>({...f,slug:url.pathname})));
      } finally {await context.close();}
    }
  } finally {await browser.close();}
  const matches=(a,b)=>a.slug===b.slug && a.width===b.width;
  for(const view of run.views) {
    const prior=memory.runs.findLast(r=>r.views.some(v=>matches(v,view)));
    if(!prior) continue;
    const old=new Set(prior.findings.filter(f=>matches(f,view)).map(f=>f.rule));
    const current=run.findings.filter(f=>matches(f,view));
    for(const finding of current) finding.repeated=old.has(finding.rule);
    view.noLongerDetected=[...old].filter(rule=>!current.some(f=>f.rule===rule));
  }
  const markdown=["# Rendered design review","",run.date,"",
    "Measurements describe local first screens. Review appearance and task completion with a human. No forms were submitted.",
    "Requests excluded by the preview policy · "+run.excludedRequests,"",
    ...run.views.flatMap(v=>["## "+v.slug+" · "+v.width+" px","","![Preview]("+v.file+")","",
      ...(v.noLongerDetected?.length?["No longer detected · "+v.noLongerDetected.join(", "),""]:[]),
      ...run.findings.filter(f=>f.slug===v.slug && f.width===v.width).map(f=>"- **"+(f.repeated?"Repeated / ":"")+f.severity+" / "+f.rule+"** "+f.evidence+". "+f.fix),""]),
    "## Human review","",plan.selected?.question||"Can a visitor complete the main task?",
    "Check mobile errors, keyboard completion, real CTA destinations, truthful claims and whether another brand could reuse this page unchanged."];
  await atomicWrite(resolve(dir,"review.md"),markdown.join("\n")+"\n");
  await atomicWrite(resolve(dir,"review.json"),JSON.stringify(run,null,2)+"\n");
  const unlock=await lockWorkspace(root);
  try {
    const {views,...summary}=run;
    summary.views=views.map(({width,slug,file})=>({width,slug,file}));
    await changeDesign(root,{action:"run",revision:plan.revision,run:summary},{local:true});
  } finally {await unlock();}
  return run;
}

const help="Usage: node design-review.mjs plan|inspect|observe|choose|prefer|reject|reset|clear|export|import --project DIR\n"+
 "inspect --url http://127.0.0.1:3000/ [--url ...]\n"+
 "observe --kind adjacent --source NAME --lesson TEXT --direction index --effect support [--date YYYY-MM-DD]\n"+
 "choose|prefer|reject|reset --direction ID --reason TEXT · clear --reason TEXT\n"+
 "choose also accepts --flow 'Step one|Step two' --desktop TEXT --mobile TEXT --question TEXT\n"+
 "export|import --file PATH · Only design signals are shared.";
async function main() {
  const [action,...args]=process.argv.slice(2);
  if(!action || ["--help","help"].includes(action)){console.log(help);return;}
  const input={action},urls=[];
  for(let i=0;i<args.length;i+=2){
    const flag=args[i],value=args[i+1];
    if(!/^--(project|file|kind|source|lesson|direction|effect|date|reason|url|flow|desktop|mobile|question)$/.test(flag)||!value||value.startsWith("--")) throw new Error("Invalid option or missing value: "+flag);
    if(flag==="--url") urls.push(value); else input[flag.slice(2)]=value;
  }
  if(!input.project) throw new Error("Provide --project DIR.");
  const root=resolve(input.project);
  if(action==="inspect"){
    const run=await inspect(root,urls);
    console.log("Saved design/reviews/"+run.id+"/review.md · "+run.findings.length+" findings");
    if(run.findings.some(f=>f.severity==="block")) process.exitCode=2;
    return;
  }
  if(!["plan","observe","choose","prefer","reject","reset","clear","import","export"].includes(action)) throw new Error(help);
  const unlock=await lockWorkspace(root);
  try{
    const {memory,plan}=await designState(root);
    if(["export","import"].includes(action)&&!input.file) throw new Error("Supply --file PATH.");
    if(action==="export"){
      await writeFile(resolve(input.file),JSON.stringify(share(memory),null,2)+"\n",{flag:"wx"});
      console.log("Exported design preferences and signatures only.");return;
    }
    if(action==="import") input.data=JSON.parse(await readFile(resolve(input.file),"utf8"));
    const result=action==="plan"?plan:await changeDesign(root,{...input,revision:plan.revision},{local:true});
    if(action==="plan") await writePlan(root,plan);
    console.log("Saved design/directions.md · "+result.concepts.map(x=>x.id).join(", "));
    console.log("Current choice: "+(result.selected?.id||"pending"));
    for(const gap of result.gaps) console.log("- "+gap);
  } finally {await unlock();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href) main().catch(error=>{console.error(error.message);process.exitCode=1;});
