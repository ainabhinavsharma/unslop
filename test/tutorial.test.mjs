import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtemp, readFile, rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {launch} from "../tutorial/start.mjs";
import {suggested, renderSite} from "../tutorial/studio.mjs";

test("practice site displays pasted markup as text",()=>{
  for(const modern of [false,true]){
    const html=renderSite("# <b>Title</b>\n\nAn introduction\n\n## Details\n\n<script>example()</script>",modern);
    assert.match(html,/&lt;b&gt;Title/);
    assert.doesNotMatch(html,/<script>example/);
  }
});

test("practice installation, approval, isolated deployment and reopening",async t=>{
  const base=await mkdtemp(join(tmpdir(),"unslop tutorial "));
  let app=await launch(base);
  t.after(async()=>{await app.close();await rm(base,{recursive:true,force:true})});
  const post=(path,body={})=>fetch(app.host+path,{method:"POST",headers:{"content-type":"application/json",origin:app.host},body:JSON.stringify(body)});
  const home=async()=> (await (await fetch(app.host+"/api/state")).json()).pages.find(p=>p.slug==="/");
  assert.equal((await fetch(app.host+"/install",{method:"POST"})).status,403);
  assert.ok((await post("/install")).ok);
  assert.match(await readFile(join(app.dir,"website/.agents/skills/unslop/SKILL.md"),"utf8"),/Pagegrove/);
  assert.equal((await post("/api/save-research")).status,400);
  const original=await (await fetch(app.host+"/original")).text();
  assert.equal((await post("/api/generate-ai-review")).status,400);
  const first=await home();
  assert.ok((await post("/api/save-draft",{slug:"/",content:suggested,revision:first.revision})).ok);
  const draft=await home();
  const publish=()=>post("/api/publish",{slug:"/",revision:draft.revision,destinationRevision:draft.destinationRevision});
  assert.equal((await publish()).ok,false);
  assert.equal(await (await fetch(app.host+"/copy")).text(),original);
  for(const section of draft.sections){
    assert.ok((await post("/api/review",{slug:"/",status:"approved",sectionId:section.id,sectionHash:section.hash,revision:draft.revision})).ok);
  }
  assert.ok((await publish()).ok);
  assert.equal((await home()).status,"published");
  assert.equal(await (await fetch(app.host+"/original")).text(),original);
  assert.match(await (await fetch(app.host+"/copy")).text(),/A pottery class for beginners/);
  const {url}=await (await post("/deploy")).json();
  const doc=await (await fetch(url)).text();
  assert.match(doc,/A pottery class for beginners/);
  assert.match(doc,/Save my visit plan/);
  assert.equal((await fetch(url+"/api/state")).status,404);
  assert.equal(await (await fetch(app.host+"/download")).text(),doc);
  await app.close();app=await launch(base);
  assert.ok((await post("/install")).ok);
  assert.equal((await home()).draft.trim(),suggested);
});
