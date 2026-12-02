import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, appendFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const script=join(dirname(fileURLToPath(import.meta.url)),"..","skills","unslop","scripts","website-project.mjs");
const run=(args)=>spawnSync(process.execPath,[script,...args],{encoding:"utf8",timeout:15000});

test("one-stop workflow initializes, analyzes, requires approval and prepares page briefs",()=>{
  const root=mkdtempSync(join(tmpdir(),"unslop-project-"));
  try {
    const init=run(["init","--name","Example SaaS","--out",root]);
    assert.equal(init.status,0,init.stderr);
    const manifestPath=join(root,"project.json");
    const manifest=JSON.parse(readFileSync(manifestPath,"utf8"));
    assert.equal(manifest.name,"Example SaaS");
    assert.equal(manifest.state.research,"needs-input");
    const researchPath=join(root,"business-research.json");
    const research=JSON.parse(readFileSync(researchPath,"utf8"));
    research.business.category="Project management software";
    research.business.offer="A shared project planning workspace";
    research.business.audiences=["Operations managers"];
    research.business.problems=["Work is scattered across separate tools"];
    research.business.outcomes=["A shared view of project status"];
    research.business.mechanism="Organize tasks, owners and project status";
    research.business.conversionGoal="Request a demo";
    writeFileSync(researchPath,JSON.stringify(research,null,2));
    const analyze=run(["analyze","--project",root]);
    assert.equal(analyze.status,0,analyze.stderr);
    assert.ok(readFileSync(join(root,"strategy","business-brief.md"),"utf8").includes("Example SaaS"));
    const sitemapPath=join(root,"strategy","recommended-sitemap.md");
    let sitemap=readFileSync(sitemapPath,"utf8");
    sitemap=sitemap.replace("|---|---|---|---|","|---|---|---|---|\n| /features | Features | Explain verified product capabilities. | approved |");
    writeFileSync(sitemapPath,sitemap);
    assert.ok(readFileSync(sitemapPath,"utf8").includes("/features"));
    const earlyPrepare=run(["prepare","--project",root]);
    assert.equal(earlyPrepare.status,1);
    assert.match(earlyPrepare.stderr,/Both positioning and sitemap/);
    const missingChoice=run(["approve","--project",root,"--positioning","--sitemap"]);
    assert.equal(missingChoice.status,1);
    assert.match(missingChoice.stderr,/Choose one positioning direction/);
    const approve=run(["approve","--project",root,"--positioning","--positioning-choice","Outcome-led","--sitemap"]);
    assert.equal(approve.status,0,approve.stderr);
    const prepare=run(["prepare","--project",root]);
    assert.equal(prepare.status,0,prepare.stderr);
    assert.ok(readFileSync(join(root,"implementation","implementation-prompt.md"),"utf8").includes("Evidence safeguards"));
    assert.ok(readFileSync(join(root,"implementation","page-briefs","homepage.md"),"utf8").includes("content production brief"));
    assert.ok(existsSync(join(root,"implementation","page-briefs","features.md")),"user-added sitemap page should become a page brief");
    assert.ok(JSON.parse(readFileSync(join(root,"strategy","approved-sitemap.json"),"utf8")).some((page)=>page.slug==="/features"));
    assert.ok(readFileSync(join(root,"implementation","implementation-prompt.md"),"utf8").includes("Outcome-led"));
    assert.ok(existsSync(join(root,"content-production","production-plan.md")));
    assert.ok(existsSync(join(root,"content-production","brand-voice.md")));
    assert.ok(existsSync(join(root,"content-production","terminology-glossary.md")));
    assert.ok(existsSync(join(root,"content-production","claim-ledger.md")));
    assert.ok(existsSync(join(root,"content-production","seo-topic-map.md")));
    assert.ok(existsSync(join(root,"content-production","content-review.md")));
    assert.match(readFileSync(join(root,"implementation","page-briefs","homepage.md"),"utf8"),/publication-ready page copy/);
    assert.match(run(["status","--project",root]).stdout,/Implementation: content-system-prepared/);
    assert.match(run(["status","--project",root]).stdout,/AI assistance: Deterministic only/);
  } finally { rmSync(root,{recursive:true,force:true}); }
});

test("strategy approvals become invalid when business research changes",()=>{
  const root=mkdtempSync(join(tmpdir(),"unslop-project-approval-"));
  try {
    assert.equal(run(["init","--name","Example","--out",root]).status,0);
    const researchPath=join(root,"business-research.json");
    const research=JSON.parse(readFileSync(researchPath,"utf8"));
    Object.assign(research.business,{
      offer:"A documented workflow product",
      audiences:["Operations leads"],
      problems:["Unclear work ownership"],
      outcomes:["Clear ownership"]
    });
    writeFileSync(researchPath,JSON.stringify(research,null,2));
    assert.equal(run(["analyze","--project",root]).status,0);
    assert.equal(run(["approve","--project",root,"--positioning","--positioning-choice","Outcome-led","--sitemap"]).status,0);
    appendFileSync(researchPath,"\n");
    const prepare=run(["prepare","--project",root]);
    assert.equal(prepare.status,1);
    assert.match(prepare.stderr,/research or intelligence changed after approval/);
  } finally { rmSync(root,{recursive:true,force:true}); }
});

test("positioning cannot be approved without minimum business context",()=>{
  const root=mkdtempSync(join(tmpdir(),"unslop-project-empty-"));
  try {
    assert.equal(run(["init","--name","Unknown business","--out",root]).status,0);
    assert.equal(run(["analyze","--project",root]).status,0);
    const approve=run(["approve","--project",root,"--positioning"]);
    assert.equal(approve.status,1);
    assert.match(approve.stderr,/business brief is incomplete/);
  } finally { rmSync(root,{recursive:true,force:true}); }
});


test("validate command reports missing inputs and rejects malformed research",()=>{
  const root=mkdtempSync(join(tmpdir(),"unslop-project-validate-"));
  try{
    assert.equal(run(["init","--name","Intern Project","--out",root]).status,0);
    const valid=run(["validate","--project",root]);
    assert.equal(valid.status,0,valid.stderr);
    assert.match(valid.stdout,/Minimum business information still needed/);
    const researchPath=join(root,"business-research.json");
    const research=JSON.parse(readFileSync(researchPath,"utf8"));
    research.business.audiences="not-an-array";
    writeFileSync(researchPath,JSON.stringify(research,null,2));
    const invalid=run(["validate","--project",root]);
    assert.equal(invalid.status,1);
    assert.match(invalid.stderr,/Fix the research errors/);
    assert.match(invalid.stdout,/business\.audiences must be an array/);
    const analyze=run(["analyze","--project",root]);
    assert.equal(analyze.status,1);
    assert.match(analyze.stderr,/Business research needs correction/);
  }finally{rmSync(root,{recursive:true,force:true})}
});


test("AI provider setup is optional, configurable and keeps deterministic analysis available",()=>{
  const root=mkdtempSync(join(tmpdir(),"unslop-ai-provider-"));
  try{
    assert.equal(run(["init","--name","Provider Example","--out",root]).status,0);
    let manifest=JSON.parse(readFileSync(join(root,"project.json"),"utf8"));
    assert.deepEqual(manifest.aiProvider,{provider:"deterministic"});

    const configured=run(["configure-ai","--project",root,"--ai-provider","ollama","--ai-model","qwen3"]);
    assert.equal(configured.status,0,configured.stderr);
    manifest=JSON.parse(readFileSync(join(root,"project.json"),"utf8"));
    assert.deepEqual(manifest.aiProvider,{provider:"ollama",baseUrl:"http://127.0.0.1:11434",model:"qwen3"});

    const bad=run(["configure-ai","--project",root,"--ai-provider","openai-compatible","--ai-model","test","--ai-base-url","http://remote.example/v1"]);
    assert.equal(bad.status,1);
    assert.match(bad.stderr,/Use HTTPS for remote AI providers/);

    const configuredDeterministic=run(["configure-ai","--project",root,"--ai-provider","deterministic"]);
    assert.equal(configuredDeterministic.status,0,configuredDeterministic.stderr);
    const researchPath=join(root,"business-research.json");
    const research=JSON.parse(readFileSync(researchPath,"utf8"));
    Object.assign(research.business,{offer:"A service",audiences:["Operations teams"],problems:["Unclear ownership"]});
    writeFileSync(researchPath,JSON.stringify(research,null,2));
    const analysis=run(["analyze","--project",root,"--ai-enrich"]);
    assert.equal(analysis.status,0,analysis.stderr);
    assert.match(analysis.stderr,/AI review was not generated/);
    assert.ok(existsSync(join(root,"strategy","business-intelligence.json")));
    assert.equal(existsSync(join(root,"strategy","ai-review.md")),false);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("interactive setup pre-fills the canonical research file and accepts skipped answers",()=>{
  const root=mkdtempSync(join(tmpdir(),"unslop-project-guided-"));
  try {
    const input=[
      "Guided Example",
      "",
      "Professional services",
      "Fractional finance support",
      "Startup founders;Small businesses",
      "Unclear cash flow;Manual reporting",
      "Better financial visibility",
      "Monthly forecasting and reporting",
      "Founder-led expertise",
      "Book a consultation",
      "Clear;Practical"
    ].join("\n")+"\n";
    const result=spawnSync(process.execPath,[script,"init","--interactive","--out",root],{encoding:"utf8",input,timeout:15000});
    assert.equal(result.status,0,result.stderr+"\n"+result.stdout);
    const manifest=JSON.parse(readFileSync(join(root,"project.json"),"utf8"));
    assert.equal(manifest.name,"Guided Example");
    assert.deepEqual(manifest.aiProvider,{provider:"deterministic"});
    const research=JSON.parse(readFileSync(join(root,"business-research.json"),"utf8"));
    assert.equal(research.business.category,"Professional services");
    assert.equal(research.business.offer,"Fractional finance support");
    assert.deepEqual(research.business.audiences,["Startup founders","Small businesses"]);
    assert.deepEqual(research.business.problems,["Unclear cash flow","Manual reporting"]);
    assert.deepEqual(research.business.outcomes,["Better financial visibility"]);
    assert.equal(research.business.mechanism,"Monthly forecasting and reporting");
    assert.deepEqual(research.business.differentiators,["Founder-led expertise"]);
    assert.equal(research.business.conversionGoal,"Book a consultation");
    assert.deepEqual(research.business.brandVoice,["Clear","Practical"]);
  } finally { rmSync(root,{recursive:true,force:true}); }
});

test("interactive setup rejects an invalid website URL before creating project files",()=>{
  const root=mkdtempSync(join(tmpdir(),"unslop-project-guided-invalid-"));
  try {
    const input=["Invalid Example","javascript:alert(1)","","","","","","","","",""].join("\n")+"\n";
    const result=spawnSync(process.execPath,[script,"init","--interactive","--out",root],{encoding:"utf8",input,timeout:15000});
    assert.equal(result.status,1);
    assert.match(result.stderr,/Website URL must (be|start)/);
    assert.equal(existsSync(join(root,"project.json")),false);
  } finally { rmSync(root,{recursive:true,force:true}); }
});
