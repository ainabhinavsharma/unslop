#!/usr/bin/env node
import { designState, writePlan } from "./design-memory.mjs";
import { outlineFor } from "./design-concepts.mjs";
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, rm, copyFile } from "node:fs/promises";
import { atomicWrite as writeFile, digest, fingerprint, freshness, inputs, lockWorkspace, routeFile, tableCells } from "./workspace.mjs";
import { dirname, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { createInterface } from "node:readline/promises";
import { crawlSite, renderReport, renderSiteMap, renderContentPlan } from "./site-crawl.mjs";
import {
  buildBusinessIntelligence, renderBlankResearchTemplate, renderBusinessBrief, validateBusinessResearch,
  generateAiResearchReview, validateAiProviderConfig,
  renderCompetitorLandscape, renderPositioning, renderOpportunityMap, renderRecommendedSitemap
} from "./business-intel.mjs";

const VERSION = 1;
const PROJECT_FILE = "project.json";
const VALUE_FLAGS = new Set(["--url","--name","--out","--project","--max-pages","--delay","--timeout","--positioning-choice","--ai-provider","--ai-base-url","--ai-model","--ai-key-env"]);

function parseOptions(argv) {
  const result = { positional: [], flags: new Set(), values: {} };
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (VALUE_FLAGS.has(token)) {
      const value = argv[++i];
      if (!value || value.startsWith("--")) throw new Error(token + " requires a value.");
      const key = token.slice(2).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
      result.values[key] = ["maxPages","delay","timeout"].includes(key) ? Number(value) : value;
    } else if (token.startsWith("--")) {
      if (!["--crawl-competitors","--allow-private","--positioning","--sitemap","--ai-enrich","--interactive"].includes(token)) throw new Error("Unknown option: " + token);
      result.flags.add(token);
    } else result.positional.push(token);
  }
  return result;
}
function projectPath(options) {
  return resolve(options.values.project ?? options.values.out ?? "unslop-project");
}
async function writeJson(file, value) {
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(value, null, 2) + "\n");
}
async function writeText(file, value) {
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, value);
}
async function readJson(file, label) {
  try { return JSON.parse(await readFile(file, "utf8")); }
  catch (error) { throw new Error("Cannot read " + label + " at " + file + ": " + error.message); }
}
async function readManifest(root) {
  const manifest = await readJson(resolve(root, PROJECT_FILE), "project manifest");
  if (manifest.schemaVersion !== VERSION) throw new Error("Unsupported project manifest version: " + manifest.schemaVersion);
  return manifest;
}
async function saveManifest(root, manifest) {
  manifest.updatedAt = new Date().toISOString();
  await writeJson(resolve(root, PROJECT_FILE), manifest);
}
async function digestFile(file) {
  return createHash("sha256").update(await readFile(file)).digest("hex");
}
// Only regenerate a file when its last generated version is still intact.
async function generate(root, manifest, file, text) {
  const key = file.slice(root.length + 1).split(sep).join("/");
  const current = await fingerprint(file);
  manifest.generated ??= {};
  if (current && current !== manifest.generated[key] && current !== digest(text)) {
    const proposal = resolve(root, ".unslop-suggestions", digest(text).slice(0,16), key);
    await writeText(proposal, text);
    console.warn("Kept owner edits in " + key + ". Review new suggestion: " + proposal);
    return;
  }
  await writeText(file,text);
  manifest.generated[key] = digest(text);
}

async function runCrawl(url, root, options) {
  const inventory = await crawlSite(url, {
    maxPages: options.values.maxPages ?? 30,
    delay: options.values.delay ?? 1000,
    timeout: options.values.timeout ?? 15000,
    allowPrivate: options.flags.has("--allow-private")
  });
  await writeJson(resolve(root,"site/site-inventory.json"),inventory);
  await writeText(resolve(root,"site/site-audit.md"),renderReport(inventory));
  await writeText(resolve(root,"site/site-map.md"),renderSiteMap(inventory.siteMap));
  await writeText(resolve(root,"site/content-plan.md"),renderContentPlan(inventory.contentPlan));
  return inventory;
}

function splitPromptList(value) {
  return String(value ?? "").split(";").map((item) => item.trim()).filter(Boolean);
}

function validateWebsiteUrl(value) {
  if (!value) return "";
  let parsed;
  try { parsed = new URL(value); }
  catch { throw new Error("Website URL must be a complete address, for example https://example.com."); }
  if (!["http:", "https:"].includes(parsed.protocol) || !parsed.hostname) {
    throw new Error("Website URL must start with http:// or https://.");
  }
  return parsed.toString().replace(/\/$/, "");
}

async function collectProjectDetails(options) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const buffered = [];
  const waiting = [];
  let closed = false;
  rl.on("line", (line) => {
    const next = waiting.shift();
    if (next) next(line);
    else buffered.push(line);
  });
  rl.on("close", () => {
    closed = true;
    while (waiting.length) waiting.shift()("");
  });
  const ask = async (label, fallback = "") => {
    const suffix = fallback ? " [" + fallback + "]" : "";
    process.stdout.write(label + suffix + ": ");
    const raw = buffered.length ? buffered.shift() : closed ? "" : await new Promise((resolveAnswer) => waiting.push(resolveAnswer));
    const answer = String(raw ?? "").trim();
    return answer || fallback;
  };
  try {
    console.log("\nGuided Pagegrove setup — answer what you know; press Enter to skip unknown details.");
    console.log("For list questions, separate multiple answers with semicolons. You can add sources and evidence in the dashboard later.\n");
    const name = await ask("Business or project name", options.values.name ?? "");
    const website = await ask("Website URL (optional)", options.values.url ?? options.positional[0] ?? "");
    const category = await ask("Business category (optional)");
    const offer = await ask("What does the business offer? (optional)");
    const audiences = await ask("Who does it serve? (separate audiences with ;)");
    const problems = await ask("What problems does it solve? (separate with ;)");
    const outcomes = await ask("What outcomes do customers want? (separate with ;)");
    const mechanism = await ask("How does the product or service work? (optional)");
    const differentiators = await ask("What makes it different? (separate with ;)");
    const conversionGoal = await ask("What should a visitor do next? (optional)");
    const brandVoice = await ask("How should the brand sound? (separate with ;)");
    return { name, website: validateWebsiteUrl(website), category, offer, audiences: splitPromptList(audiences), problems: splitPromptList(problems), outcomes: splitPromptList(outcomes), mechanism, differentiators: splitPromptList(differentiators), conversionGoal, brandVoice: splitPromptList(brandVoice) };
  } finally { rl.close(); }
}

async function initProject(options) {
  const root = projectPath(options);
  const occupied = (await readdir(root)).filter(name => name !== ".unslop-write.lock");
  if (occupied.length) throw new Error("Choose an empty directory. To resume an existing project, run status --project " + JSON.stringify(root));
  const guided = options.flags.has("--interactive") ? await collectProjectDetails(options) : null;
  const url = guided?.website ?? validateWebsiteUrl(options.values.url ?? options.positional[0] ?? "");
  const name = guided?.name ?? options.values.name ?? "";
  if (!url && !name) throw new Error("Provide a website URL or a project name.");
  const inventory = url ? await runCrawl(url,root,options) : null;
  const quotedRoot = "'" + root.replaceAll("'", "''") + "'";
  const manifest = {
    schemaVersion: VERSION, name: name || url, website: url,
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    aiProvider: { provider: "deterministic" },
    state: { siteInventory: "not-started", research: "needs-input", intelligence: "not-started", approvals: { positioning: null, sitemap: null }, implementation: "not-prepared" },
    files: { research: "business-research.json", siteInventory: url ? "site/site-inventory.json" : null,
      intelligence: "strategy/business-intelligence.json", positioning: "strategy/positioning-options.md",
      sitemap: "strategy/recommended-sitemap.md", implementationPrompt: "implementation/implementation-prompt.md" }
  };
  await mkdir(root,{recursive:true});
  await writeJson(resolve(root,PROJECT_FILE),manifest);
  const research = renderBlankResearchTemplate({name,website:url});
  if (guided) Object.assign(research.business, { category: guided.category, offer: guided.offer, audiences: guided.audiences, problems: guided.problems, outcomes: guided.outcomes, mechanism: guided.mechanism, differentiators: guided.differentiators, conversionGoal: guided.conversionGoal, brandVoice: guided.brandVoice });
  await writeJson(resolve(root,"business-research.json"),research);
  await writeText(resolve(root,"README.md"),[
    "# " + manifest.name + " — Pagegrove website project","",
    "This folder contains the working files for one website project. Keep project.json; it connects all workflow stages.","",
    "## Step 1 — Add business information and sources","",
    "The easiest way is to use the Business & competitors editor in the Content Intelligence Dashboard. From the Pagegrove repository root, run:",
    "",
    "  node skills/unslop/scripts/content-dashboard.mjs --project " + quotedRoot,
    "",
    "On Windows, run:",
    "",
    "  .\\scripts\\windows\\Start-Dashboard.ps1 -Project " + quotedRoot,
    "",
    "Fill in the business facts, add evidence sources, link evidence IDs to important facts and record competitor observations. Save your research. Leave unknown facts blank; do not invent figures, testimonials or product capabilities.","",
    "You can also edit business-research.json directly for bulk changes or automation. The dashboard saves to this same file; there is no second data store.","",
    "## Step 2 — Validate the research","",
    "  node skills/unslop/scripts/website-project.mjs validate --project " + quotedRoot,
    "",
    "Fix structural errors. Warnings and missing information are review prompts; minimum business context is required before positioning can be approved.","",
    "## Step 3 — Optional AI review","",
    "Deterministic analysis is the default. To configure an optional reviewer, run:",
    "",
    "  node skills/unslop/scripts/website-project.mjs configure-ai --project " + quotedRoot,
    "",
    "Choose deterministic-only, local Ollama or an OpenAI-compatible endpoint. The API key is read from an environment variable and never stored in this project. No research is sent to a provider until an explicit AI review is requested. Remote endpoints must use HTTPS.","",
    "To generate the optional review after choosing a provider, add --ai-enrich to the analysis command. The AI report is not verified evidence and must be checked by a person.","",
    "## Step 4 — Generate strategy reports","",
    "  node skills/unslop/scripts/website-project.mjs analyze --project " + quotedRoot + " --crawl-competitors",
    "",
    "Read the business brief, competitor landscape, positioning options, opportunity map and recommended sitemap. Check source dates and caveats.","",
    "## Step 5 — Approve the strategy","",
    "After the business owner or designated reviewer confirms the content, record the approval:",
    "",
    "  node skills/unslop/scripts/website-project.mjs approve --project " + quotedRoot + " --positioning --positioning-choice \"Outcome-led\" --sitemap",
    "",
    "Change Outcome-led to the option that was actually selected. Edit the recommended sitemap before approving it if necessary.","",
    "Compare different reading orders in the dashboard under Design review, or refresh the written plan with","",
    "  node skills/unslop/scripts/design-review.mjs plan --project " + quotedRoot,"",
    "Read design/directions.md and record your preferred direction and reason before preparing briefs.","",
    "## Step 6 — Prepare implementation briefs","",
    "  node skills/unslop/scripts/website-project.mjs prepare --project " + quotedRoot,
    "",
    "The command creates page briefs and a content-production workspace. It does not implement or publish website changes by itself.","",
    "## Keep the research reliable","",
    "Use real sources, record the date checked and keep every important claim traceable. Replace all sample/example material before publishing. Strategy approvals become stale when the underlying research changes."
  ].join("\n")+"\n");
  if (url) {
    manifest.state.siteInventory = inventory.warnings.length || inventory.failures.length ? "complete-with-warnings" : "complete";
    await saveManifest(root,manifest);
    console.log("Site inventory saved to " + resolve(root,"site"));
  }
  console.log("Initialized Pagegrove project at " + root);
  console.log("Fill in " + resolve(root,"business-research.json") + " before analysis.");
}

async function analyzeProject(options) {
  const root=projectPath(options);
  const manifest=await readManifest(root);
  const research=await readJson(resolve(root,manifest.files.research),"business research");
  const sourceRevision=await inputs(root,manifest);
  const partial=[];
  const validation=validateBusinessResearch(research);
  if(!validation.valid) throw new Error("Business research needs correction before analysis:\\n- "+validation.errors.join("\\n- "));
  for(const warning of validation.warnings) console.warn("Research note: "+warning);
  let siteInventory={startUrl:manifest.website,pages:[],failures:[],warnings:[],analysis:{findings:[]}};
  if(manifest.files.siteInventory) siteInventory=await readJson(resolve(root,manifest.files.siteInventory),"site inventory");
  const competitorInventories=[];
  if(options.flags.has("--crawl-competitors")) {
    for(const competitor of research.competitors ?? []) {
      if(!competitor.website) continue;
      console.log("Crawling public competitor site: "+(competitor.name||competitor.website));
      try {
        competitorInventories.push(await crawlSite(competitor.website,{
          maxPages:options.values.maxPages??12,delay:options.values.delay??1200,timeout:options.values.timeout??15000
        }));
        if (!competitorInventories.at(-1).analysis.pagesCrawled) partial.push("No HTML for " + competitor.website);
      } catch(error) { partial.push(competitor.website + ": " + error.message); console.error("Competitor crawl skipped: "+error.message); }
    }
  }
  const intel=buildBusinessIntelligence({siteInventory,research,competitorInventories});
  const strategy=resolve(root,"strategy");
  await mkdir(strategy,{recursive:true});
  const latest=await inputs(root,manifest);
  if (sourceRevision.research!==latest.research || sourceRevision.inventory!==latest.inventory)
    throw new Error("Inputs changed during analysis. Retry with the current research.");
  await writeJson(resolve(strategy,"business-intelligence.json"),intel);
  for (const [file,render] of Object.entries({"business-brief.md":renderBusinessBrief,
      "competitor-landscape.md":renderCompetitorLandscape, "opportunity-map.md":renderOpportunityMap,
      "recommended-sitemap.md":renderRecommendedSitemap})) {
    await generate(root,manifest,resolve(strategy,file),render(intel));
  }
  const positioning=resolve(strategy,"positioning-options.md");
  const prior=await fingerprint(positioning);
  if (prior && prior!==manifest.analysisInputs?.positioning) {
    const backup=positioning+"."+prior.slice(0,16)+".bak";
    await copyFile(positioning,backup);
    console.warn("Archived edited positioning at "+backup+". Change research to revise the generated options.");
  }
  await writeText(positioning,renderPositioning(intel));
  manifest.analysisInputs=await inputs(root,manifest);
  await rm(resolve(strategy,"ai-review.md"),{force:true});
  manifest.aiReviewGeneratedAt=null;
  if(options.flags.has("--ai-enrich")) {
    try {
      const review=await generateAiResearchReview({providerConfig:manifest.aiProvider||{provider:"deterministic"},research,intelligence:intel});
      await writeText(resolve(strategy,"ai-review.md"),review);
      console.log("Optional AI review saved to "+resolve(strategy,"ai-review.md"));
    } catch(error) {
      partial.push("AI: "+error.message);
      console.error("Optional AI review was not generated. Deterministic strategy reports are still available: "+error.message);
    }
  }
  if(competitorInventories.length) await writeJson(resolve(strategy,"competitor-crawls.json"),competitorInventories);
  else await rm(resolve(strategy,"competitor-crawls.json"),{force:true});
  manifest.analysisResult={status:partial.length?"partial":"success",issues:partial};
  if(partial.length) process.exitCode=2;
  manifest.state.research=research.business?.name||research.business?.offer?"provided":"needs-input";
  manifest.state.intelligence="ready-for-review";
  manifest.state.approvals={positioning:null,sitemap:null};
  manifest.state.implementation="not-prepared";
  manifest.lastAnalysisAt=new Date().toISOString();
  await saveManifest(root,manifest);
  await writePlan(root,(await designState(root)).plan);
  console.log("Strategy reports are ready in "+strategy);
  console.log("Review the reports, then approve positioning and sitemap before preparing implementation.");
}

async function approveProject(options) {
  const root=projectPath(options);
  const manifest=await readManifest(root);
  const positioning=options.flags.has("--positioning");
  const sitemap=options.flags.has("--sitemap");
  if(!positioning&&!sitemap) throw new Error("Choose --positioning and/or --sitemap.");
  if(manifest.state.intelligence!=="ready-for-review") throw new Error("Run analyze and review the strategy before approving.");
  if (!(await freshness(root,manifest)).valid) throw new Error("Analysis inputs or positioning changed. Re-run analyze and review the current reports.");
  const intel=await readJson(resolve(root,manifest.files.intelligence),"business intelligence");
  if(positioning && intel.positioning.status==="insufficient-business-context") throw new Error("The business brief is incomplete. Add the offer, primary audience and a customer problem or desired outcome before approving positioning.");
  let selectedPositioning=null;
  if(positioning) {
    const positionOptions=intel.positioning.options??[];
    const requested=options.values.positioningChoice;
    if(requested) selectedPositioning=positionOptions.find((item)=>item.angle.toLowerCase()===requested.toLowerCase())??null;
    else if(positionOptions.length===1) selectedPositioning=positionOptions[0];
    else throw new Error("Choose one positioning direction with --positioning-choice. Available options: "+positionOptions.map((item)=>item.angle).join(", "));
    if(!selectedPositioning) throw new Error("Unknown positioning choice. Available options: "+positionOptions.map((item)=>item.angle).join(", "));
  }
  if(options.values.positioningChoice && !positioning) throw new Error("--positioning-choice requires --positioning.");
  const researchSha256=await digestFile(resolve(root,manifest.files.research));
  const intelligenceSha256=await digestFile(resolve(root,manifest.files.intelligence));
  if(positioning) manifest.state.approvals.positioning={approvedAt:new Date().toISOString(),sha256:await digestFile(resolve(root,manifest.files.positioning)),researchSha256,intelligenceSha256,selected:{angle:selectedPositioning.angle,hypothesis:selectedPositioning.hypothesis}};
  if(sitemap) {
    const sitemapPath=resolve(root,manifest.files.sitemap);
    const markdown=await readFile(sitemapPath,"utf8");
    const approvedPages=parseApprovedSitemap(markdown,intel.recommendedSitemap??[]);
    manifest.state.approvals.sitemap={approvedAt:new Date().toISOString(),sha256:await digestFile(sitemapPath),researchSha256,intelligenceSha256,pages:approvedPages};
    manifest.files.approvedSitemap="strategy/approved-sitemap.json";
    await writeJson(resolve(root,manifest.files.approvedSitemap),approvedPages);
  }
  manifest.state.implementation="not-prepared";
  await saveManifest(root,manifest);
  console.log("Approval recorded. If an approved strategy file changes, its approval becomes invalid.");
}

function parseApprovedSitemap(markdown, suggestedPages) {
  const lines=markdown.split(/\r?\n/);
  const headerIndex=lines.findIndex((line)=>line.trim().toLowerCase().startsWith("| proposed path"));
  if(headerIndex<0) throw new Error("Could not find the sitemap table. Keep the 'Proposed path' table in recommended-sitemap.md.");
  const pages=[];
  for(let index=headerIndex+2;index<lines.length;index++) {
    const line=lines[index].trim();
    if (!line || line.startsWith("## ")) break;
    const cells=tableCells(line);
    if(!line.startsWith("|") || cells.length!==4 || !/^\/(?!\/)[^?#\\\s|]*$/.test(cells[0]) || !cells[1] || !cells[2])
      throw new Error("Invalid sitemap row at line "+(index+1)+". Use a root-relative path and four columns.");
    if (/^(retire|defer|exclude)$/i.test(cells[3])) continue;
    const slug=cells[0].replace(/\/+$/,"")||"/";
    const original=suggestedPages.find((page)=>page.slug===slug);
    pages.push({
      slug,
      title:cells[1]||original?.title||slug,
      purpose:cells[2]||original?.purpose||"Confirm this page's purpose with the business owner.",
      condition:cells[3]||"approved",
      audience:original?.audience||"Confirm the intended visitor before writing.",
      evidenceNeeded:original?.evidenceNeeded||["Confirm page-specific facts, proof and approved claims before publication."]
    });
  }
  if(!pages.length) throw new Error("The approved sitemap contains no page rows. Add at least one page to the table.");
  const duplicates=new Set();
  for(const page of pages) {
    if(duplicates.has(page.slug)) throw new Error("Duplicate sitemap path: "+page.slug);
    duplicates.add(page.slug);
  }
  return pages;
}

function implementationPrompt(manifest,intel,plan) {
  const b=intel.business;
  const approvedPositioning=manifest.state.approvals.positioning.selected;
  return [
    "# Pagegrove implementation brief","",
    "> Use only after reviewing the approved positioning and sitemap. If a choice among positioning options remains, ask the user to select one.","",
    "## Project","",
    "- **Business:** "+b.name,
    "- **Website:** "+(b.website||"New website"),
    "- **Category:** "+(b.category||"Not confirmed"),
    "- **Offer:** "+(b.offer||"Needs confirmation"),
    "- **Primary conversion:** "+(b.conversionGoal||"Needs confirmation"),
    "",
    "## Approved positioning","",
    "- **Direction:** "+approvedPositioning.angle,
    "- **Approved hypothesis:** "+approvedPositioning.hypothesis,
    "",
    "## Design direction","",
    "Refresh design/directions.md and compare its current choice to this brief. If the decision has changed, run prepare again before implementation.",
    plan.selected ? "Chosen approach · "+plan.selected.title+" — "+plan.selected.flow.join(" → ") :
      "Compare the shortlisted structures using identical approved facts before choosing an approach.",
    ...(plan.selected ? [plan.selected.desktop,"Mobile · "+plan.selected.mobile,"Task test · "+plan.selected.question] : []),
    "Keep only sections that resolve a real visitor question. Check all reference observations against project evidence.",
    "Run design-review.mjs inspect against local routes at both widths and review the screenshots with the visitor task in mind.","",
    "## Read before editing","",
    "- ../design/directions.md",
    "- ../strategy/business-brief.md",
    "- ../strategy/competitor-landscape.md",
    "- ../strategy/opportunity-map.md",
    "- ../strategy/positioning-options.md",
    "- ../strategy/recommended-sitemap.md",
    "- ../business-research.json",
    "- ../strategy/business-intelligence.json",
    "",
    "## Required workflow","",
    "1. Inspect the existing project, framework, routes, styles, tokens, assets, component library and scripts. Reuse the current stack.",
    "2. Select only the positioning direction explicitly approved by the user.",
    "3. Treat the recommended sitemap as the approved page scope. Do not add or remove pages without approval.",
    "4. Create one shared content model, brand-voice guide and terminology glossary for all pages.",
    "5. Write page-specific copy from each page brief. Tie material claims to the evidence ledger. Flag missing evidence instead of inventing it.",
    "6. Design pages with the existing Pagegrove visual workflow. Make the visual identity specific to the product and preserve approved brand decisions.",
    "7. Build shared navigation, footer, CTAs and reusable components consistently.",
    "8. Ensure links, forms, menus and interactive examples work. Do not ship fake forms or fictional product UI as real functionality.",
    "9. Add appropriate metadata, headings, internal links, alt text and structured data where justified.",
    "10. Test responsive layouts, keyboard navigation, contrast, forms, links, build and automated tests. Report checks not run.",
    "",
    "## Evidence safeguards","",
    "- Separate verified facts, user-provided statements, hypotheses and unknowns.",
    "- Do not invent testimonials, customer logos, reviews, statistics, certifications, integrations, prices, guarantees or performance claims.",
    "- Competitor research is for understanding alternatives, not copying copy, design or assets.",
    "- Ask for review when a missing fact changes a core promise, pricing, compliance/security claim or CTA.",
    "",
    "## Deliverables","",
    "- All approved sitemap pages implemented.",
    "- Shared navigation and reusable sections.",
    "- Page copy, metadata and internal links.",
    "- Content/fact review of claims requiring approval.",
    "- QA report with tested viewports and checks.",
    "- Summary of changes and remaining work."
  ].join("\n")+"\n";
}


function contentProductionPlan(manifest,intel,pages) {
 const selected=manifest.state.approvals.positioning.selected;
 return ["# Content production plan","",
 "- Business: "+(intel.business.name||manifest.name),
 "- Approved positioning: "+selected.angle,
 "- Positioning hypothesis: "+selected.hypothesis,
 "- Primary conversion: "+(intel.business.conversionGoal||"Confirm"),
 "- Pages in approved scope: "+pages.length,"",
 "## Approved page inventory","",
 ...pages.map(p=>"- "+p.slug+" — "+p.title+" — "+p.purpose),"",
 "## Production rules","",
 "- One shared brand voice, glossary and claim ledger govern every page.",
 "- Give each page a distinct visitor intent, purpose and CTA.",
 "- Separate verified facts, user-provided statements, hypotheses and unknowns.",
 "- Never invent proof, pricing, capabilities, customer results or guarantees.",
 "- Complete page drafts and review gates before implementation.","",
 "## Production sequence","",
 "1. Complete brand voice, glossary and claim ledger.",
 "2. Draft every approved page using its page brief.",
 "3. Complete SEO topic map and internal-link plan.",
 "4. Run factual, editorial, conversion and accessibility review.",
 "5. Obtain user content approval, then implement approved copy."
 ].join("\n")+"\n";
}
function brandVoiceTemplate(intel) {
 return ["# Brand voice guide","",
 "- Business: "+(intel.business.name||"Confirm"),
 "- Audience: "+((intel.business.audiences||[]).join("; ")||"Confirm"),
 "- Existing voice evidence: "+(intel.business.brandVoice||"Not supplied"),"",
 "Define 3–5 distinct traits. For each, describe observable sentence structure, vocabulary, formality, preferred language and language to avoid.","",
 "| Trait | Writing behaviour | Prefer | Avoid |","|---|---|---|---|",
 "| [Trait 1] | [Rule] | [Example] | [Counterexample] |",
 "| [Trait 2] | [Rule] | [Example] | [Counterexample] |",
 "| [Trait 3] | [Rule] | [Example] | [Counterexample] |","",
 "Do not invent a voice from the company name alone. Confirm or propose for approval."
 ].join("\n")+"\n";
}
function glossaryTemplate(intel) {
 return ["# Terminology glossary","",
 "Record canonical spelling, capitalization, definition and approved variants for every brand, product, feature, role and technical term.","",
 "| Term | Approved form | Definition | Avoid / alternate forms | Source / approval |","|---|---|---|---|---|",
 "| "+(intel.business.name||"Business name")+" | "+(intel.business.name||"Confirm")+" | Brand name | [Variants] | [Source] |","",
 "Do not create product or feature names that are not approved."
 ].join("\n")+"\n";
}
function claimLedgerTemplate(intel) {
 return ["# Claim and evidence ledger","",
 "Every material public claim must map to an evidence ID and source URL/location.","",
 "| Claim | Type | Evidence ID / source | Allowed wording | Caveat | Status |","|---|---|---|---|---|---|",
 "| "+(intel.business.offer||"Offer description")+" | Product description | [Evidence ID] | [Supported wording] | [Limitations] | Needs verification |","",
 "## Prohibited without evidence","",
 "- Customer logos, testimonials, reviews and case-study results.",
 "- Metrics, rankings, superlatives and performance promises.",
 "- Prices, discounts, guarantees and scarcity claims.",
 "- Security, privacy, compliance and certification claims.",
 "- Product features, integrations or compatibility not documented."
 ].join("\n")+"\n";
}
function seoTopicMapTemplate(pages) {
 return ["# SEO topic and internal-link map","",
 "Research search demand only with a suitable source. Never invent volume, difficulty or rankings.","",
 "| Page | Primary intent | Primary topic | Supporting questions | Links to |","|---|---|---|---|---|",
 ...pages.map(page=>"| "+page.slug+" | [Research intent] | [Topic] | [Questions] | "+(pages.filter(p=>p.slug!==page.slug).map(p=>p.slug).join(", ")||"None")+" |"),"",
 "Avoid duplicate pages targeting near-identical intent. Use descriptive anchor text."
 ].join("\n")+"\n";
}
function contentReviewTemplate(pages) {
 return ["# Content quality review","",
 "## Cross-page checks","",
 "- [ ] Every page reflects approved positioning and audience.",
 "- [ ] Voice and terminology are consistent.",
 "- [ ] No generic repeated hero or duplicate sections.",
 "- [ ] Material claims are sourced, approved or explicitly flagged.",
 "- [ ] No fabricated proof, capabilities, pricing, metrics or guarantees.",
 "- [ ] Each page has distinct purpose, search intent and next action.",
 "- [ ] Internal links point to approved destinations.",
 "- [ ] Metadata and heading hierarchy are unique and accurate.",
 "- [ ] CTA destinations and forms are real.",
 "- [ ] Copy is clear, inclusive, accessible and readable on mobile.","",
 "## Page-by-page review","",
 ...pages.map(page=>"### "+page.title+" ("+page.slug+")\n- [ ] Truth/evidence\n- [ ] Editorial/voice\n- [ ] SEO/internal links\n- [ ] Conversion/accessibility\n- [ ] Owner approval"),"",
 "## Open evidence and owner decisions",
 "- [ ] Record unresolved claims, missing information and final approver."
 ].join("\n")+"\n";
}
function contentProductionReadme() {
 return ["# Content production workspace","",
 "- production-plan.md: approved page inventory and production sequence.",
 "- brand-voice.md: shared writing rules.",
 "- terminology-glossary.md: canonical product and brand language.",
 "- claim-ledger.md: source-backed public claims.",
 "- seo-topic-map.md: intent, topic and internal-link planning.",
 "- content-drafts/: complete page copy, one Markdown file per approved page.",
 "- content-review.md: factual, editorial, SEO, conversion and accessibility gates.","",
 "The generator creates the content system and page assignments. The coding agent writes actual copy from approved research and evidence."
 ].join("\n")+"\n";
}

function pageBrief(page,plan) {
  const {outline,question}=outlineFor(page,plan.selected);
  return [
    "# "+page.title+" — content production brief","",
    "- **Path:** "+page.slug,
    "- **Purpose:** "+page.purpose,
    "- **Audience:** "+page.audience,
    "- **Recommendation:** "+page.condition,
    "",
    "## Evidence required","",
    ...page.evidenceNeeded.map((item)=>"- [ ] "+item),
    "",
    "## Reading order to test","",
    outline.join(" → "),"",question,"",
    "Adapt this sequence to the available facts. Omit unsupported sections and avoid repeating the homepage across routes.","",
    "## Editorial assignment","",
    "- Write complete, publication-ready page copy, not just a wireframe or section labels.",
    "- Follow the approved positioning, shared brand voice, glossary and claim ledger.",
    "- Give this page a distinct message; do not repeat the homepage hero.",
    "- Include a clear H1, supporting copy, complete section headings and body copy.",
    "- Link to the real next step and write accurate metadata. Include FAQs only for recurring questions.",
    "- Use evidence-backed proof only; list missing evidence instead of inventing it.",
    "- Produce the full draft in content-production/content-drafts/"+routeFile(page.slug)+".",
    "",
    "## Status","",
    "Not written. This file is a page brief, not publishable website copy."
  ].join("\n")+"\n";
}

async function prepareProject(options) {
  const root=projectPath(options);
  const manifest=await readManifest(root);
  const approvals=manifest.state.approvals??{};
  if(!approvals.positioning||!approvals.sitemap) throw new Error("Both positioning and sitemap need explicit approval. Review the strategy files, then run approve --positioning --sitemap.");
  const positioningPath=resolve(root,manifest.files.positioning);
  const sitemapPath=resolve(root,manifest.files.sitemap);
  if(await digestFile(positioningPath)!==approvals.positioning.sha256) throw new Error("Positioning changed after approval. Review and approve it again.");
  if(await digestFile(sitemapPath)!==approvals.sitemap.sha256) throw new Error("Sitemap changed after approval. Review and approve it again.");
  const currentResearch=await digestFile(resolve(root,manifest.files.research));
  const currentIntel=await digestFile(resolve(root,manifest.files.intelligence));
  for(const stage of ["positioning","sitemap"]) {
    if(approvals[stage].researchSha256!==currentResearch || approvals[stage].intelligenceSha256!==currentIntel) {
      throw new Error("Business research or intelligence changed after approval. Re-run analyze, review the reports and approve again.");
    }
  }
  const fresh=await freshness(root,manifest);
  if(!fresh.valid || !fresh.sitemap || !fresh.positioning) throw new Error("Strategy has changed. Analyze and approve again.");
  const intel=await readJson(resolve(root,manifest.files.intelligence),"business intelligence");
  const approvedPages=approvals.sitemap.pages;
  if(!Array.isArray(approvedPages)||!approvedPages.length) throw new Error("Approved sitemap pages are missing. Re-approve the sitemap.");
  const implementation=resolve(root,"implementation");
  const briefs=resolve(implementation,"page-briefs");
  const files=approvedPages.map(page=>routeFile(page.slug));
  if(new Set(files).size!==files.length) throw new Error("Conflicting page filenames. No briefs were written.");
  if (!manifest.routeFiles && manifest.preparedAt) {
    // Legacy installs flattened multiple paths into a single writable draft.
    const oldNames=approvedPages.map(page=>page.slug==="/"?"homepage.md":
      (page.slug.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,70)||"page")+".md");
    const existing=await readdir(resolve(root,"content-production/content-drafts")).catch(e=>{
      if(e.code==="ENOENT") return []; throw e;
    });
    const ambiguous=existing.filter(name=>oldNames.filter(x=>x===name).length>1);
    if(ambiguous.length) throw new Error("Move ambiguous legacy drafts to unique backup names, then prepare again and assign reviewed copies. Conflicts: "+ambiguous.join(", "));
  }
  manifest.routeFiles=Object.fromEntries(approvedPages.map((page,i)=>[page.slug,files[i]]));
  const {plan}=await designState(root);
  await writePlan(root,plan);
  const output=(file,text)=>generate(root,manifest,file,text);
  await mkdir(briefs,{recursive:true});
  await output(resolve(implementation,"implementation-prompt.md"),implementationPrompt(manifest,intel,plan));
  for(let i=0;i<approvedPages.length;i++) {
    const page=approvedPages[i];
    await output(resolve(briefs,files[i]),pageBrief(page,plan));
  }
  const contentRoot=resolve(root,"content-production");
  await mkdir(resolve(contentRoot,"content-drafts"),{recursive:true});
  await output(resolve(contentRoot,"production-plan.md"),contentProductionPlan(manifest,intel,approvedPages));
  await output(resolve(contentRoot,"brand-voice.md"),brandVoiceTemplate(intel));
  await output(resolve(contentRoot,"terminology-glossary.md"),glossaryTemplate(intel));
  await output(resolve(contentRoot,"claim-ledger.md"),claimLedgerTemplate(intel));
  await output(resolve(contentRoot,"seo-topic-map.md"),seoTopicMapTemplate(approvedPages));
  await output(resolve(contentRoot,"content-review.md"),contentReviewTemplate(approvedPages));
  await output(resolve(contentRoot,"README.md"),contentProductionReadme());
  manifest.state.implementation="content-system-prepared";
  manifest.files.contentProduction="content-production";
  manifest.preparedAt=new Date().toISOString();
  await saveManifest(root,manifest);
  console.log("Prepared implementation prompt and "+approvedPages.length+" approved page brief(s) in "+implementation);
}

async function refreshProject(options) {
  const root=projectPath(options);
  const manifest=await readManifest(root);
  const url=validateWebsiteUrl(options.values.url??manifest.website);
  if(!url) throw new Error("No website URL. Provide refresh --url https://example.com.");
  const researchFile=resolve(root,manifest.files.research);
  const research=await readJson(researchFile,"business research");
  const inventory=await runCrawl(url,root,options);
  if (options.values.url) {
    research.business.website=url;
    await writeJson(researchFile,research);
  }
  manifest.website=url;
  manifest.files.siteInventory="site/site-inventory.json";
  manifest.state.siteInventory=inventory.warnings.length||inventory.failures.length?"complete-with-warnings":"complete";
  manifest.state.intelligence="stale";
  manifest.state.approvals={positioning:null,sitemap:null};
  manifest.state.implementation="not-prepared";
  await saveManifest(root,manifest);
  console.log("Site refreshed. Existing strategy and approvals are now stale.");
}

async function configureAiProvider(options) {
  const root=projectPath(options);
  const manifest=await readManifest(root);
  let provider=options.values.aiProvider;
  let rl=null;
  if(!provider && process.stdin.isTTY) {
    rl=createInterface({input:process.stdin,output:process.stdout});
    console.log("Choose how Pagegrove may assist with the optional AI review:");
    console.log("  1. deterministic — no AI service, no external data transfer (recommended default)");
    console.log("  2. ollama — a model running on your own machine or private server");
    console.log("  3. openai-compatible — OpenAI API or a compatible endpoint you configure");
    const choice=(await rl.question("Select 1, 2 or 3 [1]: ")).trim()||"1";
    provider=({1:"deterministic",2:"ollama",3:"openai-compatible"})[choice]||choice;
  }
  if(!provider) throw new Error("Choose --ai-provider deterministic|ollama|openai-compatible. Run this command without --ai-provider in an interactive terminal to use the setup prompt.");
  let model=options.values.aiModel||"";
  let baseUrl=options.values.aiBaseUrl||"";
  const apiKeyEnv=options.values.aiKeyEnv||"OPENAI_API_KEY";
  try {
    if(!["deterministic","ollama","openai-compatible"].includes(provider)) throw new Error("Choose deterministic, ollama or openai-compatible.");
    if(provider!=="deterministic" && !model && rl) model=(await rl.question("Enter the model name (for example, a model already installed in Ollama): ")).trim();
    if(provider==="ollama" && !baseUrl) baseUrl="http://127.0.0.1:11434";
    if(provider==="openai-compatible" && !baseUrl) baseUrl="https://api.openai.com/v1";
    const config=validateAiProviderConfig({provider,baseUrl,model,apiKeyEnv});
    if(JSON.stringify(manifest.aiProvider)!==JSON.stringify(config)) {
      await rm(resolve(root,"strategy/ai-review.md"),{force:true});
      manifest.aiReviewGeneratedAt=null;
    }
    manifest.aiProvider=config;
    manifest.updatedAt=new Date().toISOString();
    await saveManifest(root,manifest);
    console.log("AI provider saved: "+config.provider+(config.model?" · "+config.model:""));
    if(config.provider==="openai-compatible") console.log("Credentials are not stored in project.json. Set the "+apiKeyEnv+" environment variable before starting Pagegrove.");
    console.log("No business data is sent to the provider unless you explicitly request an AI review.");
  } finally {
    if(rl) rl.close();
  }
}

async function validateProject(options) {
  const root=projectPath(options);
  const manifest=await readManifest(root);
  const research=await readJson(resolve(root,manifest.files.research),"business research");
  const report=validateBusinessResearch(research);
  console.log("Business research validation: "+(report.valid?"structure valid":"needs correction"));
  console.log("Evidence records: "+report.counts.evidence+" · Competitors: "+report.counts.competitors+" · Field-level source links: "+report.counts.businessEvidenceLinks);
  if(report.missingInputs.length) {
    console.log("\\nMinimum business information still needed:");
    for(const item of report.missingInputs) console.log("  - "+item);
  }
  if(report.errors.length) {
    console.log("\\nErrors:");
    for(const item of report.errors) console.log("  - "+item);
  }
  if(report.warnings.length) {
    console.log("\\nReview notes:");
    for(const item of report.warnings) console.log("  - "+item);
  }
  if(!report.valid) throw new Error("Fix the research errors above, then run validate again.");
  console.log("\\nYou can run analyze when the supplied information has been checked.");
}
async function statusProject(options) {
  const root=projectPath(options);
  const manifest=await readManifest(root);
  console.log("Project: "+manifest.name);
  console.log("Website: "+(manifest.website||"Not supplied"));
  console.log("Workspace: "+root);
  console.log("Site inventory: "+manifest.state.siteInventory);
  console.log("Research: "+manifest.state.research);
  const fresh=await freshness(root,manifest);
  console.log("Intelligence: "+(fresh.valid?manifest.state.intelligence:manifest.lastAnalysisAt?"stale":manifest.state.intelligence));
  console.log("Positioning: "+(fresh.positioning?"approved":"pending"));
  console.log("Sitemap: "+(fresh.sitemap?"approved":"pending"));
  console.log("Implementation: "+(fresh.positioning&&fresh.sitemap?manifest.state.implementation:"not-prepared"));
  const ai=manifest.aiProvider??{provider:"deterministic"};
  console.log("AI assistance: "+(ai.provider==="deterministic"?"Deterministic only":ai.provider+(ai.model?" · "+ai.model:"")));
}

function usage() {
  return [
    "Pagegrove one-stop website workflow","",
    "  init [url] --name Business --out unslop-project [--interactive]",
    "      Add --interactive for a beginner-friendly guided business setup; skip unknown answers with Enter.",
    "      Create a project workspace; crawl the first-party site when a URL is supplied.",
    "  configure-ai --project unslop-project [--ai-provider deterministic|ollama|openai-compatible] [--ai-model MODEL] [--ai-base-url URL] [--ai-key-env ENV_NAME]",
    "      Choose an optional AI provider. Credentials are read from the environment and never saved.",
    "  validate --project unslop-project",
    "      Check research structure, evidence links and missing business information.",
    "  analyze --project unslop-project [--crawl-competitors] [--ai-enrich]",
    "      --ai-enrich explicitly sends the business research subset to your configured provider.",
    "      Compile site inventory and sourced business research into strategy reports.",
    "  approve --project unslop-project --positioning --positioning-choice \"Outcome-led\" --sitemap",
    "      Record explicit approval of the reviewed strategy files.",
    "  prepare --project unslop-project",
    "      Generate page briefs and the implementation prompt after approval.",
    "  refresh --project unslop-project [--url https://example.com]",
    "      Re-crawl the site and invalidate downstream approvals.",
    "  status --project unslop-project",
    "      Show project stage and approval state.","",
    "Example:",
    "  node website-project.mjs init https://example.com --name Example",
    "  node website-project.mjs init --interactive --out unslop-project",
    "  # Fill business-research.json with sourced business and competitor facts",
    "  node website-project.mjs analyze --project unslop-project --crawl-competitors",
    "  # Review strategy reports, then approve",
    "  node website-project.mjs approve --project unslop-project --positioning --positioning-choice \"Outcome-led\" --sitemap",
    "  node website-project.mjs prepare --project unslop-project"
  ].join("\n");
}

async function main() {
  const [command,...argv]=process.argv.slice(2);
  if(!command||command==="help"||command==="--help") { console.log(usage()); return; }
  const options=parseOptions(argv);
  if(options.positional.length>(command==="init" && !options.values.url ? 1 : 0)) throw new Error("Unexpected positional argument. Quote project paths containing spaces.");
  const handlers={init:initProject,"configure-ai":configureAiProvider,validate:validateProject,analyze:analyzeProject,approve:approveProject,prepare:prepareProject,refresh:refreshProject,status:statusProject};
  if(!Object.hasOwn(handlers,command)) throw new Error("Unknown command: "+command+"\n\n"+usage());
  if(["status","validate"].includes(command)) return handlers[command](options);
  const root=projectPath(options);
  if(command==="init") await mkdir(root,{recursive:true});
  const unlock=await lockWorkspace(root);
  try { await handlers[command](options); } finally { await unlock(); }
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error)=>{ console.error("Pagegrove project workflow failed: "+error.message); process.exitCode=1; });
}
