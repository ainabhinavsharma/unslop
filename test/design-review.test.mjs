import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { mkdtemp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { propose, pageTask, starter } from "../skills/unslop/scripts/design-concepts.mjs";
import { changeDesign, designState, share, validateShare, observation } from "../skills/unslop/scripts/design-memory.mjs";
import { copyReview, evaluateView, inspect } from "../skills/unslop/scripts/design-review.mjs";
import { createDashboardServer } from "../skills/unslop/scripts/content-dashboard.mjs";

const business={offer:"Course catalogue",audiences:["Students"],conversionGoal:"Compare course fees"};
const note={kind:"behavior",source:"Private group",lesson:"Students looked for weekly costs first.",direction:"compare",effect:"support"};
const browserTest={skip:!process.env.UNSLOP_BROWSER_TEST};
async function fixture(t){
  const root=await mkdtemp(join(tmpdir(),"unslop-direction-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  await writeFile(join(root,"project.json"),JSON.stringify({schemaVersion:1,name:"Example"}));
  await writeFile(join(root,"business-research.json"),JSON.stringify({business}));
  await mkdir(join(root,"strategy"));
  await writeFile(join(root,"strategy","approved-sitemap.json"),JSON.stringify([{slug:"/",title:"Home"}]));
  return root;
}
async function serve(t,server){
  await new Promise((ok,fail)=>server.once("error",fail).listen(0,"127.0.0.1",ok));
  t.after(()=>new Promise(done=>{server.close(done);server.closeAllConnections()}));
  return "http://127.0.0.1:"+server.address().port;
}

test("visitor task affects the shortlist, level and route briefs",()=>{
  const plan=propose(business);
  assert.equal(plan.concepts.length,4);
  assert.equal(plan.concepts[0].id,"compare");
  assert.equal(new Set(plan.concepts.map(c=>c.family)).size,4);
  assert.equal(propose({category:"Health clinic"}).concepts.length,3);
  assert.equal(propose({category:"Creative studio"}).concepts.length,5);
  assert.equal(propose({conversionGoal:"Search inventory"}).concepts[0].id,"index");
  assert.equal(pageTask({slug:"/courses/english/apply"}).type,"application");
  assert.match(starter({slug:"/pricing"}),/renewal/);
  assert.match(starter({slug:"/"},plan.concepts[0]),/Side-by-side terms/);
  assert.doesNotMatch(starter({slug:"/contact"},plan.concepts[0]),/Side-by-side terms/);
  assert.deepEqual(propose(business),plan);
});

test("conflicting references, old evidence and repeated previews change advice",()=>{
  const sources=[observation(note),observation({...note,source:"B",effect:"avoid"})];
  assert.ok(propose(business,{sources}).gaps.some(x=>x.includes("disagree")));
  const old=observation({...note,date:"2001-01-01"});
  assert.equal(propose(business,{sources:[old]}).concepts[0].signals.length,0);
  assert.throws(()=>observation({...note,date:"2021-02-29"}));
  assert.throws(()=>observation({...note,direction:"unknown"}));
  const runs=[{direction:"compare",findings:[{rule:"historical-similarity",repeated:true}]}];
  const penalised=propose(business,{runs});
  const compared=[...penalised.concepts,...penalised.alternatives].find(c=>c.id==="compare");
  assert.equal(compared.score,propose(business).concepts[0].score-2);
});

test("choice freshness, review history, export boundaries and explicit import",async t=>{
  const root=await fixture(t);
  let {plan}=await designState(root);
  const stale=plan.revision;
  const update=async(input,local=false)=>plan=await changeDesign(root,{...input,revision:plan.revision},{local});
  await update({action:"observe",...note});
  await assert.rejects(changeDesign(root,{revision:stale,action:"remove",id:plan.sources[0].id}),{status:409});
  await assert.rejects(update({action:"choose",direction:"compare",reason:"Bad steps",flow:"Price|Price"}),/distinct/);
  await update({action:"choose",direction:"compare",reason:"Unpublished detail",flow:"Private class | Weekly fees",mobile:"Keep prices in view."});
  assert.deepEqual(plan.selected.flow,["Private class","Weekly fees"]);
  assert.equal(plan.selected.mobile,"Keep prices in view.");
  assert.equal(plan.selected.id,"compare");
  const data=share((await designState(root)).memory);
  assert.doesNotMatch(JSON.stringify(data),/Private|Students|Unpublished|catalogue/);
  assert.throws(()=>validateShare({...data,patterns:[{width:390,pixels:"abc"}]}));
  await assert.rejects(update({action:"import",data}));
  await update({action:"import",data},true);
  await update({action:"import",data},true);
  assert.equal(plan.sharedCount,1);
  assert.ok(plan.stale);
  await update({action:"reject",direction:"compare",reason:"Not enough options"});
  assert.ok(!plan.concepts.some(c=>c.id==="compare"));
  await update({action:"reset",direction:"compare",reason:"New offer"});
  await update({action:"choose",direction:"compare",reason:"Now two options"});
  await writeFile(join(root,"business-research.json"),JSON.stringify({business:{...business,offer:"Lessons"}}));
  const changed=await designState(root);
  assert.equal(changed.plan.selected,null);
  assert.ok(changed.plan.stale);
});

test("repeated text and layout checks distinguish meaningful catalogue grids",()=>{
  const draft="Unlock your potential with a revolutionary new workspace";
  const copy=copyReview([{slug:"/",draft},{slug:"/new",draft:draft+"!"}]);
  assert.deepEqual(copy.map(f=>f.rule),["generic-copy","generic-copy","reused-passage"]);
  const metrics={sections:["grid","grid","text"].map(role=>({role})),missing:[],placeholders:[],headings:["Offer"]};
  const view={metrics,width:390,slug:"/",pixels:"a".repeat(144)};
  const first=evaluateView(view);
  assert.deepEqual(first.findings.map(x=>x.rule),["repeated-grid"]);
  assert.equal(evaluateView({...view,slug:"/shop"}).findings.length,0);
  assert.ok(evaluateView(view,[first.pattern]).findings.some(f=>f.rule==="historical-similarity"));
  assert.ok(!evaluateView({...view,pixels:"0".repeat(144)},[first.pattern]).findings.some(f=>f.rule==="historical-similarity"));
});

test("inspection refuses remote or parameterised previews before starting a browser",async()=>{
  for(const url of ["https://example.org/","http://localhost/?private=1","file:///a.html"])
    await assert.rejects(inspect(".",[url]),/local preview/);
});

test("rendered inspection records both widths, compares routes and tracks repairs",browserTest,async t=>{
  let broken=true;
  const root=await fixture(t);
  let outsideHits=0;
  const outside=await serve(t,createServer((req,res)=>{outsideHits++;res.end()}));
  const base=await serve(t,createServer((req,res)=>{
    if(req.url==="/out"){res.writeHead(302,{location:outside});res.end();return;}
    res.writeHead(200,{"content-type":"text/html"});
    res.end('<script src="/out"></script><main><section><h1>Supercharge your team</h1></section><section><a href="#lost">Read</a></section>'+
      '<section style="width:'+(broken?"2000px":"100%")+'">Details</section></main>');
  }));
  const run=await inspect(root,[base,base+"/second"]);
  assert.equal(outsideHits,0);
  assert.ok(run.excludedRequests>=4);
  assert.deepEqual(run.views.map(v=>v.width),[1440,390,1440,390]);
  assert.ok(run.findings.some(f=>f.rule==="horizontal-overflow"&&f.severity==="block"));
  assert.equal(run.findings.filter(f=>f.rule==="historical-similarity").length,2);
  assert.match(run.findings.find(f=>f.rule==="historical-similarity").evidence,/to \/$/);
  const dir=join(root,"design","reviews",run.id);
  assert.ok((await readFile(join(dir,run.views[0].file))).length>500);
  assert.match(await readFile(join(dir,"review.md"),"utf8"),/missing-target/);
  broken=false;
  const fixed=await inspect(root,[base]);
  assert.ok(fixed.views.every(v=>v.noLongerDetected.includes("horizontal-overflow")));
  assert.ok(fixed.findings.some(f=>f.rule==="generic-heading"&&f.repeated));
  const data=share((await designState(root)).memory);
  assert.equal(data.patterns.length,6);
  assert.doesNotMatch(JSON.stringify(data),/second|Supercharge|lost/);
});

test("desktop and mobile dashboard support evidence, choice, rejection and stale edit checks",browserTest,async t=>{
  const root=await fixture(t);
  const base=await serve(t,createDashboardServer({projectDir:root}));
  const {chromium}=createRequire(import.meta.url)("playwright");
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined});
  t.after(()=>browser.close());
  const page=await browser.newPage(),errors=[];
  page.setDefaultTimeout(6500);
  page.on("pageerror",e=>errors.push(e.message));
  await page.goto(base);
  await page.locator(".heading").first().waitFor();
  await page.locator('.side [data-view="design"]').click();
  const {plan}=await designState(root);
  await page.locator("#observation [name=source]").fill("<b>Visitor</b>");
  await page.locator("#observation [name=lesson]").fill(note.lesson);
  await page.locator("#observation button").click();
  await page.getByText("<b>Visitor</b>",{exact:true}).waitFor();
  const stale=await fetch(base+"/api/design",{method:"POST",headers:{"content-type":"application/json"},
    body:JSON.stringify({action:"observe",...note,revision:plan.revision})});
  assert.equal(stale.status,409);
  await page.locator("#custom-structure summary").click();
  await page.locator("#decision [name=flow]").fill("Term dates | Side-by-side terms");
  await page.locator("#decision [name=reason]").fill("Terms first");
  await page.locator("#decision [value=choose]").click();
  await page.getByText(/Chosen · Decision table/).waitFor();
  const state=await (await fetch(base+"/api/state")).json();
  assert.match(state.pages[0].starter,/Term dates/);
  await page.setViewportSize({width:390,height:844});
  await page.locator('.mobile [data-view="design"]').click();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.locator("#decision [name=reason]").fill("No second option");
  await page.locator("#decision [value=reject]").click();
  await page.locator("#decision input[value=compare]").waitFor({state:"detached"});
  assert.equal((await designState(root)).plan.selected,null);
  assert.deepEqual(errors,[]);
});
