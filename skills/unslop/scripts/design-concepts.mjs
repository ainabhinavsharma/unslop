// Structure follows the visitor's task. A colour or type change is never a new concept.
import { digest } from "./workspace.mjs";

export const sourceKinds = {
  gallery:"Curated design", competitor:"Industry or competitor", adjacent:"Other industry",
  supplied:"Supplied site or screenshot", project:"Past project", feedback:"Reviewer feedback",
  behavior:"Observed behaviour or analytics"
};

const routes = [
  ["pricing", /(?:^|\/)(?:prices?|pricing|plans?|fees?|packages?|compare)(?:\/|$)/,
    ["What the visitor pays","What each choice includes","Limits, renewal and cancellation"]],
  ["contact", /(?:^|\/)(?:contact|support|help|book|request|enquire|demo)(?:\/|$)/,
    ["Where to send the request","Information needed","What happens after submission"]],
  ["application", /(?:^|\/)(?:apply|register|admission|signup|enrol(?:l)?)(?:\/|$)/,
    ["Who can apply","Requirements and costs","Application steps","How to check progress"]],
  ["policy", /(?:^|\/)(?:policy|privacy|terms|refunds?|legal)(?:\/|$)/,
    ["Scope and effective date","Rights and responsibilities","How to raise a concern"]],
  ["story", /(?:^|\/)(?:projects?|portfolio|work|case-stud(?:y|ies)|customers?|customer-stories)(?:\/|$)/,
    ["The original constraint","What changed","Observed result and limitations"]],
  ["catalogue", /(?:^|\/)(?:catalog(?:ue)?|products?|store|shop|courses?|inventory|search)(?:\/|$)/,
    ["How to narrow the choices","Differences that matter","Availability and next action"]],
  ["about", /(?:^|\/)(?:about|team|company)(?:\/|$)/,
    ["People responsible","How decisions are made","Where to verify the work"]],
  ["guide", /(?:^|\/)(?:docs|learn|blog|resources|guides?|articles?)(?:\/|$)/,
    ["Question to resolve","Worked example","Sources and limitations"]],
  ["tool", /(?:^|\/)(?:app|dashboard|inbox|workspace|portal|settings)(?:\/|$)/,
    ["Current task","Available actions","Empty, error and recovery states"]]
];

export function pageTask(page) {
  const path=(page.slug||"/").split(/[?#]/)[0].toLowerCase();
  const match=routes.find(([,pattern])=>pattern.test(path));
  if(match) return {type:match[0],outline:match[2]};
  return path==="/" ? {type:"home",outline:["What visitors came to do","A verifiable example","Where to continue"]} :
    {type:"detail",outline:[page.title || path,"What the visitor needs to decide","Evidence or example"]};
}

// Each family has a different entry point, reading order and interaction model.
// Recipes are reasoning prompts. They never add a feature or a claim to the product.
const strategies = [
  ["compare","Decision table","Consumer guides","choice",
    /pric|compar|plan|loan|insur|lending|finance|cost|fee|rates?|eligib|choose|enrol/,
    ["Decision criteria","Side-by-side terms","Exceptions","Select an option"],
    "Align equivalent terms in columns. Put exclusions beside the price or promise.",
    "Stack comparable rows by criterion. Keep units and exclusions visible.",
    "Can the visitor explain the total cost and one limitation without opening another page?"],
  ["index","Searchable index","Library catalogues","browse",
    /search|product|shop|marketplace|catalog|store|browse|discover|courses|inventory|medicine|herbs/,
    ["Search or browse","Filters and results","Item record","Return to results"],
    "Use a compact index with persistent query state. Show only attributes people use to choose.",
    "Keep result count and active filters in reach. Preserve the last item on return.",
    "Can a visitor find an item and return without losing the query?"],
  ["sample","Worked example","Teaching studios","demonstration",
    /teach|education|learn|mentor|school|tutor|course|demo|software|automation|develop|build|trial/,
    ["Real input","Annotated transformation","Output","Try a related task"],
    "Put one verifiable example in the first screen. Pair each step with its result.",
    "Interleave the explanation with each step. Provide a readable static version.",
    "Can the visitor explain what changes between the input and the output?"],
  ["desk","Task desk","Dispatch operations","action",
    /support|dashboard|workflow|portal|request|book|contact|service|operator|account|manage|apply/,
    ["Current state","Available actions","Required input","Confirmation and recovery"],
    "Lead with the next real task. Keep history and help within reach without obstructing it.",
    "Give the active task a single pane. Return focus and preserve entered values after errors.",
    "Can a keyboard user complete the action and recover from invalid input?"],
  ["field","Field report","Documentary editing","narrative",
    /portfolio|work|studio|consult|agency|founder|venture|case|research|evidence|incubat|intern/,
    ["Specific problem","Artifact","Decisions","Outcome and limits","Related work"],
    "Start from a dated artifact and one decision. Pair the evidence with short marginal notes.",
    "Keep each caption adjacent to its evidence. Use inline disclosures for extra context.",
    "Can the visitor tell who did the work and what evidence supports the outcome?"],
  ["path","Guided route","Transit wayfinding","sequence",
    /admission|eligib|apply|application|program|training|enrol|career|candidat|fellow|intern|onboard|process/,
    ["Starting conditions","Stages","Decision points","Next action"],
    "Map entry conditions and consequences along a route. Show irreversible steps before commitment.",
    "Use an ordered list with meaningful landmarks and visible back links.",
    "Can someone identify the next step, prerequisites and stopping points?"],
  ["reference","Reference manual","Technical publishing","reference",
    /policy|documentation|guide|health|legal|help|faq|terms|knowledge|reference|framework/,
    ["Question index","Direct answer","Supporting detail","Related decision"],
    "Organise sections by real questions. Keep a compact contents list beside the answers.",
    "Place the contents above the text with anchor links and a return to the index.",
    "Can the visitor locate one answer and verify its source?"],
  ["exhibit","Annotated exhibit","Museum interpretation","visual",
    /design|art\b|architecture|craft|beauty|fashion|brand|place|culture|creative|gallery|photo|visual/,
    ["Original object","Details in context","How it was made","Explore the collection"],
    "Use a real object or project image with purposefully placed annotations and a text equivalent.",
    "Replace overlays with a numbered caption list. Make zoom independent of hover.",
    "Do the details still make sense without animation or a pointer?"],
  ["branches","Choose a starting point","Service directories","choice",
    /audience|founder|learner|parent|team|buyer|seller|client|partner|roles|business/,
    ["Visitor need","Route-specific example","Conditions","Direct destination"],
    "Lead with distinct visitor goals linked to the correct route. Keep shared information together.",
    "Use short descriptive links and keep the route switcher accessible.",
    "Can each audience find its own destination without reading the others?"],
  ["editorial","Editorial argument","Investigative reporting","narrative",
    /about|mission|company|story|news|publication|people|journal|impact/,
    ["Specific statement","Source or example","Counterpoint","Decision"],
    "Build a readable column around one evidenced statement. Interrupt it only for useful material.",
    "Preserve the argument and source order with short paragraphs and optional footnotes.",
    "Can the visitor separate an observation from a promise?"]
].map(([id,title,influence,family,match,flow,desktop,mobile,question])=>
  ({id,title,influence,family,match,flow,desktop,mobile,question}));

export const directions=strategies.map(({id,title})=>({id,title}));
export const known=id=>directions.some(item=>item.id===id);

export function researchGaps(business,sources,competitors,now=Date.now()) {
  const gaps=[];
  const active=sources.filter(s=>now-Date.parse(s.date)<=180*86400000);
  const has=(...kinds)=>active.some(s=>kinds.includes(s.kind));
  if(!business.offer) gaps.push("Establish the actual offer and what the product cannot do.");
  if(!business.audiences?.length) gaps.push("Identify the visitor who must make the first decision.");
  if(!business.conversionGoal) gaps.push("Identify the primary task and verify its destination.");
  if(!has("supplied","feedback","behavior")) gaps.push("Inspect an owner reference, reviewer observation or aggregated visitor behaviour.");
  if(!competitors.length && !has("competitor")) gaps.push("Study a relevant alternative and record one convention worth keeping or questioning.");
  if(!has("adjacent","gallery")) gaps.push("Find an unrelated field solving a similar decision. Record the principle and a reason it might fail here.");
  if(!has("behavior")) gaps.push("Validate the proposed interaction with a task observation before claiming it performs better.");
  if(sources.length>active.length) gaps.push("Recheck older references. Items older than 180 days are excluded from ranking.");
  return gaps;
}

export function propose(business={},memory={},competitors=[],now=Date.now()) {
  const {sources=[],decisions=[],shared=[]}=memory;
  const text=[business.category,business.offer,business.conversionGoal,...(business.audiences||[]),...(business.problems||[])].join(" ").toLowerCase();
  const sensitive=/medical|health|clinic|financ|lending|loan|legal|government|bank|patient|insurance|payments?/.test(text);
  const exploratory=/portfolio|art gallery|creative|campaign|exhibition|festival|studio|fashion/.test(text);
  const level=sensitive?"restrained":exploratory?"exploratory":"balanced";
  const entry=business.conversionGoal || business.problems?.[0] || "Confirm the main task";
  const subject=business.offer || business.name || "the product";
  const audience=business.audiences?.[0] || "the intended visitor";
  const active=sources.filter(s=>now-Date.parse(s.date)<=180*86400000);
  const repeats=new Set((memory.runs||[]).slice(-3).filter(run=>
    run.findings.some(f=>f.rule==="historical-similarity" && f.repeated)).map(run=>run.direction));
  const candidates=strategies.map(({match,...s})=>{
    const signals=active.filter(x=>x.direction===s.id);
    const last=decisions.findLast(x=>x.direction===s.id);
    const history=shared.flatMap(x=>x.preferences||[]).filter(x=>x.direction===s.id);
    const words=new RegExp("\\b(?:"+match.source+")","g");
    const hits=new Set(String(business.conversionGoal||"").toLowerCase().match(words)||[]);
    const goal=hits.size>0;
    const domain=words.test(text);
    const score=(repeats.has(s.id)?-2:0)+(goal?5:0)+(hits.size>1?2:0)+(domain?4:0)+(s.id==="branches" && business.audiences?.length>1?5:0)
      +(s.id==="exhibit"?(sensitive?-8:exploratory?3:-2):0)+(sensitive && ["reference","compare"].includes(s.id)?2:0)
      +Math.max(-4,Math.min(4,signals.reduce((sum,x)=>sum+(x.effect==="avoid"?-2:2),0)))
      +(last?.action==="prefer"?3:last?.action==="reject"?-12:0)
      +Math.max(-2,Math.min(2,history.reduce((sum,h)=>sum+(h.action==="reject"?-1:1),0)));
    const rationale=[];
    if(goal) rationale.push("Matches the stated visitor action");
    else if(domain) rationale.push("Fits the business context");
    if(sensitive) rationale.push("Prioritise terms, accessibility and reversible decisions");
    if(signals.length) rationale.push("Uses "+signals.length+" current observation(s)");
    if(repeats.has(s.id)) rationale.push("Recent previews repeatedly matched other layouts. Check for deliberate reuse");
    if(history.length) rationale.push("Informed by shared feedback");
    if(last?.reason) rationale.push("Prior review — "+last.reason);
    return {...s,score,last:last?.action,signals,
      task:audience+" · "+subject+" · "+entry,
      rationale:rationale.join(". ") || "Alternative for comparison. Verify that its opening task belongs here."};
  }).sort((a,b)=>b.score-a.score || digest(text+a.id).localeCompare(digest(text+b.id)));
  const pool=candidates.filter(c=>c.last!=="reject");
  const selected=[];
  const limit=level==="exploratory"?5:level==="restrained"?3:4;
  for(const c of pool) if(!selected.some(x=>x.family===c.family) && selected.length<limit) selected.push(c);
  for(const c of pool) if(selected.length<limit && !selected.includes(c)) selected.push(c);
  const gaps=researchGaps(business,sources,competitors,now);
  if(selected.length) {
    const leader=selected[0], runner=selected[1];
    if(!leader.signals.length) gaps.push("Test the opening “"+leader.flow[0]+"” with "+audience+" using "+subject+". What evidence justifies it?");
    if(new Set(leader.signals.map(x=>x.effect)).size>1)
      gaps.push("The observations disagree on "+leader.title+". Compare first-task completion with the same facts on both devices.");
    if(runner && leader.score-runner.score<=2)
      gaps.push("Compare “"+leader.flow[0]+"” with “"+runner.flow[0]+"”. Which lets "+audience+" reach the goal “"+entry+"” with fewer wrong turns?");
  }
  if(selected.length<3) gaps.push("Review prior rejections before requesting more design alternatives.");
  return {level,subject,audience,entry,concepts:selected,gaps,alternatives:candidates.filter(c=>!selected.includes(c))};
}

export function outlineFor(page,concept) {
  const base=pageTask(page);
  const outline=base.type==="home" && concept ? concept.flow : base.outline;
  return {type:base.type,outline,question:base.type==="home" && concept ? concept.question :
    "Can the visitor resolve "+(page.purpose||page.title||page.slug)+" without a generic sales detour?"};
}

export function starter(page,concept) {
  const {outline}=outlineFor(page,concept);
  const title=page.title||page.slug;
  return ["# "+title,"","<!-- Draft from Unslop page inventory. Replace prompts with confirmed copy and remove this comment. -->","",
    ...outline.flatMap(label=>["## "+label,"","[Write "+label.toLowerCase()+" for "+title+" using confirmed details.]",""])].join("\n");
}
