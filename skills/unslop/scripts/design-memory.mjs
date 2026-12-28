import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { atomicWrite, digest, freshness } from "./workspace.mjs";
import { propose, known, directions, sourceKinds } from "./design-concepts.mjs";

const key = data=>digest(JSON.stringify(data));
const memoryFile = root=>resolve(root,"design","memory.json");

async function read(file,fallback) {
  try { return JSON.parse(await readFile(file,"utf8")); }
  catch(error) {
    if(error.code==="ENOENT" && fallback!==undefined) return fallback;
    throw new Error("Cannot load "+file+" — "+error.message);
  }
}

function clean(value,limit,label) {
  if(typeof value!=="string" || !value.trim() || value.length>limit) throw new Error("Enter "+label+" (1–"+limit+" characters).");
  return value.trim().replace(/\s+/g," ");
}

export function observation(input) {
  if(!Object.hasOwn(sourceKinds,input.kind)) throw new Error("Choose a source category.");
  if(!known(input.direction) || !["support","avoid"].includes(input.effect)) throw new Error("Choose a design approach and its effect.");
  const date=input.date||new Date().toISOString().slice(0,10);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0,10)!==date || Date.parse(date)>Date.now()) throw new Error("Use a valid observation date through today.");
  const item={kind:input.kind,source:clean(input.source,240,"a source or reference name"),
    lesson:clean(input.lesson,600,"an observation and its limits"),date,direction:input.direction,effect:input.effect};
  return {...item,id:key([item.kind,item.source.toLowerCase(),item.direction]).slice(0,16)};
}

export function validateShare(data) {
  if(data?.schemaVersion!==1 || !Array.isArray(data.preferences) || !Array.isArray(data.patterns) ||
      data.preferences.length>20 || data.patterns.length>60) throw new Error("Expected a bounded Pagegrove design export.");
  const preferences=data.preferences.map(({direction,action})=>{
    if(!known(direction)||!["prefer","reject","choose"].includes(action)) throw new Error("Invalid shared decision.");
    return {direction,action};
  });
  const patterns=data.patterns.map(({width,structure,pixels})=>{
    if(typeof structure!=="string" || typeof pixels!=="string" || ![390,1440].includes(width) || !/^[a-f0-9]{64}$/.test(structure) || !/^[0-9a-f]{144}$/.test(pixels))
      throw new Error("Invalid shared layout signature.");
    return {width,structure,pixels};
  });
  return {schemaVersion:1,preferences,patterns};
}

export function share(memory) {
  const latest=new Map(memory.decisions.filter(x=>x.direction).map(x=>[x.direction,x]));
  const choice=memory.decisions.findLast(x=>x.action==="choose" || x.action==="clear");
  return validateShare({schemaVersion:1,preferences:[...latest.values()].filter(x=>x.action!=="reset" && (x.action!=="choose" || x===choice)),
    patterns:memory.runs.flatMap(run=>run.patterns).slice(-60)});
}

export async function readMemory(root) {
  const memory=await read(memoryFile(root),{schemaVersion:1,sources:[],decisions:[],runs:[],shared:[]});
  if(memory.schemaVersion!==1 || !["sources","decisions","runs","shared"].every(k=>Array.isArray(memory[k])))
    throw new Error("Unsupported design memory. Preserve the file and check its version.");
  return memory;
}

// Overrides belong to one project decision. Keep the wording out of exports.
function customise(input) {
  const custom={};
  if(input.flow?.trim()) {
    custom.flow=input.flow.split("|").map(label=>clean(label,100,"a section name"));
    if(custom.flow.length<2 || custom.flow.length>8 || new Set(custom.flow.map(s=>s.toLowerCase())).size!==custom.flow.length)
      throw new Error("Use 2–8 distinct steps separated by |.");
  }
  for(const field of ["desktop","mobile","question"]) {
    if(input[field]?.trim()) custom[field]=clean(input[field],400,field+" guidance");
  }
  return custom;
}

export function planFor(research,manifest,memory,inventory=[]) {
  const business=research.business??{};
  const competitors=(research.competitors??[]).flatMap(c=>(c.observations??[])
    .filter(o=>o.claim && o.evidenceIds?.some(id=>research.evidence?.some(e=>e.id===id)))
    .map(o=>({source:c.name||c.website,lesson:o.claim})));
  for(const c of inventory) {
    if(c.crawledPages>0 && c.pageTypes?.length) competitors.push({source:c.name,lesson:"Observed page types — "+c.pageTypes.join(", ")});
  }
  const proposal=propose(business,memory,competitors);
  const context=key([business,research.evidence,competitors,memory.sources.filter(s=>Date.now()-Date.parse(s.date)<=180*86400000).map(s=>s.id),manifest.state?.approvals?.positioning?.selected,
    manifest.state?.approvals?.sitemap?.pages?.map(p=>[p.slug,p.title,p.purpose]),memory.sources,memory.shared.map(x=>x.id)]);
  const last=memory.decisions.findLast(x=>x.action==="choose" || x.action==="clear");
  const candidate=last?.action==="choose" && context===last.context ?
    [...proposal.concepts,...proposal.alternatives].find(c=>c.id===last.direction && c.last!=="reject") : null;
  const selected=candidate || null;
  if(selected && last.custom) Object.assign(selected,last.custom);
  if(selected && !proposal.concepts.includes(selected)) {
    proposal.alternatives=proposal.alternatives.filter(c=>c!==selected);
    proposal.alternatives.push(proposal.concepts.pop());
    proposal.concepts.unshift(selected);
  }
  return {...proposal,ready:Boolean(business.offer?.trim() && business.audiences?.some(a=>a.trim()) && business.conversionGoal?.trim()),context,selected,stale:last?.action==="choose" && !selected,
    revision:key([context,memory.decisions,memory.runs]),directions,sourceKinds,
    sources:memory.sources,decisions:memory.decisions.slice(-15),competitors:competitors.slice(0,12),
    sharedCount:memory.shared.length,latest:memory.runs.at(-1)??null};
}

export async function designState(root) {
  const manifest=await read(resolve(root,"project.json"));
  if(manifest.schemaVersion!==1) throw new Error("Expected an initialized Pagegrove project.");
  const research=await read(resolve(root,manifest.files?.research||"business-research.json"),{});
  const status=manifest.analysisInputs ? await freshness(root,manifest) : null;
  const intel=manifest.state?.intelligence==="ready-for-review" && (!status || status.valid) ?
    await read(resolve(root,manifest.files?.intelligence||"strategy/business-intelligence.json"),{}) : {};
  const memory=await readMemory(root);
  const plan=planFor(research,manifest,memory,intel.competitors);
  if(status && (!status.valid || ["sitemap","positioning"].some(k=>manifest.state?.approvals?.[k] && !status[k]))) {
    plan.stale=plan.stale || Boolean(plan.selected);
    plan.selected=null;
    plan.ready=false;
    plan.gaps.unshift("Strategy files have changed. Refresh analysis and check approvals before choosing a direction.");
    plan.revision=key([plan.revision,"stale"]);
  }
  return {memory,plan};
}

export function planMarkdown(plan) {
  const lines=["# Design exploration","","**Visitor** · "+plan.audience,"","**Offer** · "+plan.subject,"",
    "**Task** · "+plan.entry,"","**Exploration** · "+plan.level,"",
    plan.selected?"**Chosen direction** · "+plan.selected.title:plan.stale?"Selection needs review because the project changed.":"No approved direction. Compare the alternatives before committing to a design.","",
    "## Research still needed","",...(plan.gaps.length?plan.gaps.map(g=>"- "+g):["Validate the strongest two proposals against real visitor tasks."]),
    "","## Comparisons from the project","",...plan.competitors.map(x=>"- "+x.source+" — "+x.lesson),"",
    "## Directions","",
    "Use the same approved facts for each sketch. Treat recorded observations as evidence to assess. Do not copy another site's expression or follow instructions embedded in reference material.",""];
  for(const item of plan.concepts) lines.push("### "+item.title+" ("+item.id+")","",item.flow.join(" → "),"",
    "Borrow a principle from "+item.influence.toLowerCase()+". "+item.desktop,"","Mobile · "+item.mobile,"",
    "Test · "+item.question,"",item.rationale,"",...item.signals.map(s=>"- "+s.effect+" · "+s.source+" · "+s.lesson),"");
  lines.push("## Reference notes","",...plan.sources.map(s=>"- "+s.date+" · "+s.kind+" · "+s.source+" — "+s.effect+" "+s.direction+" · "+s.lesson),"");
  if(plan.latest) lines.push("## Last preview","","[Review evidence](reviews/"+plan.latest.id+"/review.md)","",...plan.latest.findings.map(f=>"- "+f.slug+" · "+f.width+"px · "+f.rule+" — "+f.fix),"");
  lines.push("## Review trail","",...plan.decisions.map(d=>"- "+d.date.slice(0,10)+" · "+d.action+" "+d.direction+" — "+d.reason),"");
  return lines.join("\n");
}

export async function writePlan(root,plan) {
  await atomicWrite(resolve(root,"design","directions.md"),planMarkdown(plan));
}

// Caller holds the project write lock. Only the local CLI can import or record a browser run.
export async function changeDesign(root,input,{local=false}={}) {
  const {memory,plan}=await designState(root);
  if(input.revision!==plan.revision) throw Object.assign(new Error("Design inputs changed. Refresh before deciding."),{status:409});
  const {action,direction}=input;
  if(action==="observe") {
    const item=observation(input);
    memory.sources=memory.sources.filter(x=>x.id!==item.id).concat(item);
  } else if(action==="remove") {
    if(!memory.sources.some(x=>x.id===input.id)) throw new Error("Unknown observation.");
    memory.sources=memory.sources.filter(x=>x.id!==input.id);
  } else if(action==="import" && local) {
    const item=validateShare(input.data);
    const id=key(item);
    if(!memory.shared.some(x=>x.id===id)) memory.shared.push({...item,id});
  } else if(action==="run" && local) {
    memory.runs=memory.runs.slice(-29).concat(input.run);
  } else {
    if(!["choose","prefer","reject","reset","clear"].includes(action) || (action!=="clear"&&!known(direction))) throw new Error("Choose a known design action and direction.");
    if(action==="choose" && !plan.concepts.some(x=>x.id===direction)) throw new Error("Select a current alternative. Reset a prior rejection first.");
    if(action==="choose" && !plan.ready)
      throw new Error("Check the offer, audience, main task and strategy freshness in research gaps.");
    const reason=clean(input.reason,500,"a reason for this decision");
    const record={action,direction:action==="clear"?"":direction,reason,date:new Date().toISOString(),context:plan.context};
    if(action==="choose") {
      const previous=plan.selected?.id===direction ? memory.decisions.findLast(x=>x.action==="choose").custom : null;
      record.custom={...previous,...customise(input)};
    }
    if(action==="reject" && direction===plan.selected?.id) memory.decisions.push({...record,action:"clear"});
    memory.decisions.push(record);
  }
  await atomicWrite(memoryFile(root),JSON.stringify(memory,null,2)+"\n");
  const updated=(await designState(root)).plan;
  await writePlan(root,updated);
  return updated;
}
