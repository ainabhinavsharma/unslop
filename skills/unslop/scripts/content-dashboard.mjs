#!/usr/bin/env node
import http from "node:http";
import { readFile, writeFile as createFile, mkdir, readdir, stat, rm } from "node:fs/promises";
import { atomicWrite as writeFile, lockWorkspace, routeFile as pageFile, tableCells, freshness } from "./workspace.mjs";
import { resolve, relative, dirname, sep, isAbsolute } from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";
import { validateBusinessResearch, validateAiProviderConfig, generateAiResearchReview } from "./business-intel.mjs";

const META_FILE = "content-dashboard.json";
const MAP_FILE = ".unslop-content-map.json";
const VERSION = 1;

function hash(value) {
  return createHash("sha256").update(value).digest("hex");
}
function slugify(value) {
  return String(value ?? "").toLowerCase().replace(/^https?:\/\/[^/]+/,"")
    .replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,70) || "page";
}
function safePath(root, child) {
  if (!child || isAbsolute(child)) throw new Error("A relative file path is required.");
  const base = resolve(root);
  const target = resolve(base, child);
  if (target !== base && !target.startsWith(base + sep)) throw new Error("The requested path is outside the allowed workspace.");
  return target;
}
async function readJson(path, fallback = null) {
  try { return JSON.parse(await readFile(path, "utf8")); }
  catch (error) { if (error.code === "ENOENT") return fallback; throw new Error("Cannot read " + path + ": " + error.message); }
}
async function readText(path, fallback = "") {
  try { return await readFile(path, "utf8"); }
  catch (error) { if (error.code === "ENOENT") return fallback; throw error; }
}
async function writeJson(path, value) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, JSON.stringify(value, null, 2) + "\n", "utf8");
}
function words(text) {
  return String(text ?? "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[#*_>`|]/g, " ")
    .trim().split(/\s+/).filter(Boolean).length;
}
function sectionId(title, index) {
  return slugify(title).slice(0, 48) + "-" + (index + 1);
}
export function parseSections(markdown) {
  const lines = String(markdown ?? "").replace(/\r\n/g, "\n").split("\n");
  const headings = [];
  let fence = "";
  for (let i = 0; i < lines.length; i++) {
    const marker = /^ {0,3}(`{3,}|~{3,})/.exec(lines[i])?.[1];
    if (marker) {
      if (!fence) fence=marker;
      else if(marker.startsWith(fence)) fence="";
      continue;
    }
    if (fence) continue;
    const match = /^(#{1,6})\s+(.+?)\s*$/.exec(lines[i]);
    if (match) headings.push({ line: i, level: match[1].length, title: match[2] });
  }
  const sections = [];
  if (headings.length && lines.slice(0, headings[0].line).join("\n").trim()) {
    const body = lines.slice(0, headings[0].line).join("\n").trim();
    sections.push({ id: ":intro", title: "Introduction", level: 0, body, hash: hash(body), startLine: 0, endLine: headings[0].line });
  }
  if (!headings.length && String(markdown ?? "").trim()) {
    const body = String(markdown).trim();
    sections.push({ id: ":content", title: "Page copy", level: 0, body, hash: hash(body), startLine: 0, endLine: lines.length });
  }
  headings.forEach((heading, index) => {
    const endLine = headings[index + 1]?.line ?? lines.length;
    const body = lines.slice(heading.line + 1, endLine).join("\n").trim();
    const headingText = heading.title.replace(/\s+#+$/, "").trim();
    sections.push({
      id: sectionId(headingText, index), title: headingText, level: heading.level,
      body, hash: hash(heading.level + ":" + headingText + "\n" + body), startLine: heading.line, endLine
    });
  });
  return sections;
}
function replaceSection(markdown, id, replacement) {
  const lines = String(markdown ?? "").replace(/\r\n/g, "\n").split("\n");
  const current = parseSections(markdown).find(s=>s.id===id);
  if (!current) throw new Error("That section no longer exists. Refresh the draft.");
  const start = current.startLine + Number(current.level>0);
  const end = current.endLine;
  const next = String(replacement ?? "").replace(/\r\n/g, "\n").trim();
  lines.splice(start, end - start, ...(next ? next.split("\n") : []));
  return lines.join("\n");
}
function replaceHeadline(markdown, replacement) {
  const lines = String(markdown ?? "").replace(/\r\n/g, "\n").split("\n");
  const index = parseSections(markdown).find(s=>s.level===1)?.startLine ?? -1;
  if (index < 0) throw new Error("Add a page H1 before promoting a headline variation.");
  lines[index] = "# " + String(replacement ?? "").trim().replace(/^#+\s*/, "");
  return lines.join("\n");
}
function parseTable(line) {
  return tableCells(line);
}
export function parseClaimLedger(markdown, evidence = []) {
  const lines = String(markdown ?? "").split(/\r?\n/);
  const headerIndex = lines.findIndex((line) => /\|\s*Claim\s*\|/i.test(line) && /Status/i.test(line));
  if (headerIndex < 0) return [];
  const headers = parseTable(lines[headerIndex]).map((value) => value.toLowerCase());
  const rows = [];
  for (let i = headerIndex + 2; i < lines.length && lines[i].trim().startsWith("|"); i++) {
    const cells = parseTable(lines[i]);
    const row = Object.fromEntries(headers.map((key, index) => [key, cells[index] ?? ""]));
    const evidenceCell = row["evidence id / source"] ?? "";
    const ids = evidenceCell.split(/[,;\s]+/).filter(token=>/^[\w.-]+$/.test(token));
    const status = row.status ?? "";
    const verifiedStatus = /^(verified|approved|supported|current)$/i.test(status.trim());
    const hasEvidence = ids.length > 0 && ids.every(id => evidence.some(item=>item?.id===id && item.status==="verified"));
    rows.push({
      claim: row.claim ?? "", type: row.type ?? "", evidence: evidenceCell,
      evidenceIds: ids, allowedWording: row["allowed wording"] ?? "",
      caveat: row.caveat ?? "", status, verified: verifiedStatus && hasEvidence,
      issue: !verifiedStatus ? "Claim is not marked verified or approved" : (!ids.length ? "A claim must reference an evidence ID" : (!hasEvidence ? "Evidence ID is missing or not marked verified in business-research.json" : ""))
    });
  }
  return rows;
}
function potentialClaims(markdown, ledger) {
  const patterns = [
    /\b\d+(?:[,.]\d+)?\s?(?:%|x\b|(?:users|customers|hours|days|seconds|minutes|teams|companies)\b)/i,
    /(?:#1\b|[$₹€£]\s*\d|\b(?:number one|leading|first|guarantee[ds]?|certified|SOC\s?2|ISO\s?27001|HIPAA|GDPR compliant|trusted by)\b)/i
  ];
  const rows = [];
  for (const line of String(markdown ?? "").split(/\r?\n/)) {
    const clean = line.replace(/^\s*(?:#{1,6}\s+|[-*+]\s+|\d+\.\s+)/,"").replace(/[*_]/g,"").trim();
    if (!clean || !patterns.some(pattern=>pattern.test(clean))) continue;
    const normalize = s=>s.trim().replace(/\s+/g," ").replace(/[.!?]$/,"").toLowerCase();
    const supported = ledger.some(claim => claim.verified && claim.claim &&
      normalize(clean)===normalize(claim.allowedWording || claim.claim) &&
      (!claim.caveat || /^(none|n\/a|—)$/i.test(claim.caveat)));
    rows.push({ text: clean.slice(0, 240), supported, issue: supported ? "" : "Potential material claim needs a verified evidence-ledger entry" });
  }
  return rows;
}
function makeStarter(page) {
  const title = page.title || "Page title";
  const purpose = page.purpose || "Describe the distinct purpose of this page.";
  return [
    "# " + title, "",
    "<!-- Draft from Unslop page inventory. Replace this starter with complete, evidence-backed copy. -->", "",
    "## Hero", "",
    "[Write a specific headline and supporting proposition for the intended audience.]", "",
    "## " + (page.audience || "Audience and problem"), "",
    "[Explain the visitor's context and the problem this page addresses.]", "",
    "## How it works", "",
    "[Explain the actual product or service mechanism. Do not invent capabilities.]", "",
    "## Evidence and proof", "",
    "[Add only proof that is recorded and approved in the claim ledger.]", "",
    "## Next step", "",
    "[Add a real CTA and its destination.]", "",
    "<!-- Page purpose: " + purpose.replace(/-->/g, "") + " -->", ""
  ].join("\n");
}
function seoChecks(page, draft) {
  const headings = [...String(draft ?? "").matchAll(/^(#{1,6})\s+(.+)$/gm)];
  const h1 = headings.filter((item) => item[1].length === 1);
  const hasMeta = /^\s*(?:\*\*)?meta description(?:\*\*)?\s*:/im.test(draft ?? "") || Boolean(page.crawl?.data?.description);
  const bodyWords = words(draft);
  const internal=href=>{
    try {
      const base = new URL(page.url,"https://unslop.invalid");
      return !href.startsWith("#") && new URL(href,base).origin===base.origin;
    } catch {return false}
  };
  const links=[...String(draft).matchAll(/(?<!!)\]\(([^)\s]+)/g)].map(m=>m[1]);
  const checks = [
    { label: "Descriptive page title", passed: Boolean(h1[0]?.[2]?.trim() || page.crawl?.data?.title), detail: "Use one clear, page-specific title." },
    { label: "Meta description", passed: hasMeta, detail: "Add a factual description of the page, ideally 50–160 characters." },
    { label: "Single H1", passed: h1.length === 1, detail: "Use one top-level heading that reflects this page's purpose." },
    { label: "Section hierarchy", passed: headings.some((item) => item[1].length === 2), detail: "Use descriptive H2 sections to make the page easy to scan." },
    { label: "Useful content depth", passed: bodyWords >= 120, detail: bodyWords + " words in the current draft; check that the page answers its actual visitor intent." },
    { label:"Internal links", passed:[...links,...(page.crawl?.links||[])].some(internal), detail:"Link to a relevant page on this website." },
    { label: "Image alternatives", passed: page.crawl?.data?.imagesMissingAlt == null ? null : page.crawl.data.imagesMissingAlt === 0, detail: page.crawl ? (page.crawl.data?.imagesMissingAlt ?? 0) + " crawled images missing alt text." : "Run a site crawl to inspect image alt text." }
  ];
  return { score: Math.round(checks.filter((item) => item.passed).length / checks.filter(c=>c.passed!==null).length * 100), checks };
}
function pageStatus(page, sections, publication) {
  if (sections.length && sections.every(section=>section.reviewStatus==="approved"))
    return publication && publication.hash===hash(page.draft) && page.destinationCurrent ? "published" : "approved";
  if (sections.some((section) => section.reviewStatus === "rejected")) return "changes requested";
  if (sections.some((section) => section.reviewStatus === "approved")) return "in review";
  return page.hasDraft ? "draft" : "not drafted";
}
async function listOptional(dir) {
  try {return await readdir(dir);}
  catch(error){if(error.code==="ENOENT") return []; throw error;}
}
function conflict(message) { return Object.assign(new Error(message), {status:409}); }
function checkRevision(expected,actual) {
  if(expected!==actual) throw conflict("This version has changed. Refresh and review the current copy.");
}
function markerSpan(original, mapping) {
  const startMark=mapping.startMarker || "<!-- UNSLOP:START " + mapping.slug + " -->";
  const endMark=mapping.endMarker || "<!-- UNSLOP:END " + mapping.slug + " -->";
  const start=original.indexOf(startMark), end=original.indexOf(endMark);
  if(start<0 || end<start+startMark.length || original.lastIndexOf(startMark)!==start || original.lastIndexOf(endMark)!==end)
    throw new Error("The mapped file needs one ordered pair of unique markers.");
  return {start,end,from:start+startMark.length,to:end+endMark.length};
}
function validateSpans(original,mappings) {
  const spans=mappings.map(m=>markerSpan(original,m)).sort((a,b)=>a.start-b.start);
  if(spans.some((span,i)=>i && spans[i-1].to>span.start)) throw new Error("Mapped sections overlap.");
}
async function destinationFor(siteDir,map,slug) {
  if(!siteDir) throw new Error("Start with --site-dir to enable publishing.");
  if(map?.schemaVersion!==1 || !Array.isArray(map.pages)) throw new Error("Provide a valid site content map.");
  const matches=map.pages.filter(m=>m.slug===slug);
  if(matches.length!==1 || !matches[0].file) throw new Error("Map exactly one destination for "+slug+".");
  const mapping=matches[0], destination=safePath(siteDir,mapping.file);
  const mappings=map.pages.filter(m=>m.file && safePath(siteDir,m.file)===destination);
  if(!(await stat(destination).catch(()=>null))?.isFile()) throw new Error("Mapped file is missing.");
  const original=await readFile(destination,"utf8");
  validateSpans(original,mappings);
  return {destination,mappings,original,...markerSpan(original,mapping)};
}
async function buildDashboardState(projectDir, siteDir = null) {
  const root = resolve(projectDir);
  const manifest = await readJson(resolve(root, "project.json"));
  if (!manifest || manifest.schemaVersion !== VERSION) throw new Error("Not a supported Unslop project workspace. Initialize it with website-project.mjs first.");
  const metadata = await readJson(resolve(root, META_FILE), { schemaVersion: 1, reviews: {}, variants: {}, publications: {} });
  const inventory = await readJson(resolve(root, manifest.files?.siteInventory || "site/site-inventory.json"), { pages: [] });
  const managed=Boolean(manifest.files?.positioning || manifest.files?.sitemap || manifest.analysisInputs);
  const fresh=managed ? await freshness(root,manifest) : null;
  const approved=managed ? (fresh.sitemap ? manifest.state.approvals.sitemap.pages : []) :
    await readJson(resolve(root, manifest.files?.approvedSitemap || "strategy/approved-sitemap.json"), []);
  const map=siteDir ? await readJson(resolve(siteDir,MAP_FILE)) : null;
  const strategyRevision=managed ? hash(JSON.stringify(manifest.state?.approvals)) : "";
  const ready=!managed || (fresh.positioning && fresh.sitemap && manifest.state.implementation==="content-system-prepared");
  const pagesBySlug = new Map();
  for (const page of Array.isArray(approved) ? approved : []) {
    pagesBySlug.set(page.slug, { slug: page.slug, title: page.title, purpose: page.purpose, audience: page.audience, source: "approved sitemap", crawl: null });
  }
  for (const crawl of inventory.pages ?? []) {
    let pathname = "/";
    try { pathname = new URL(crawl.finalUrl || crawl.url).pathname || "/"; } catch {}
    if (pathname.length > 1) pathname = pathname.replace(/\/$/, "");
    if(managed && manifest.lastAnalysisAt && !pagesBySlug.has(pathname)) continue;
    const existing = pagesBySlug.get(pathname) ?? { slug: pathname, source: "site inventory" };
    existing.title = existing.title || crawl.data?.h1?.[0] || crawl.data?.title || pathname;
    existing.purpose = existing.purpose || "Existing website page discovered by the site crawler.";
    existing.url = crawl.finalUrl || crawl.url;
    existing.crawl = crawl;
    pagesBySlug.set(pathname, existing);
  }
  const briefsDir = resolve(root, "implementation/page-briefs");
  const draftsDir = resolve(root, "content-production/content-drafts");
  const briefFiles = managed ? [] : await listOptional(briefsDir);
  const draftFiles = await listOptional(draftsDir);
  for (const file of briefFiles.filter((item) => item.endsWith(".md"))) {
    const content = await readText(resolve(briefsDir, file));
    const pathMatch = content.match(/\*\*Path:\*\*\s*(\/[^\s]+)/);
    if (pathMatch) {
      const slug = pathMatch[1];
      const found = pagesBySlug.get(slug) ?? { slug, source: "page brief" };
      found.title = found.title || content.match(/^#\s+(.+?)\s+—\s+content production brief/im)?.[1] || slug;
      found.purpose = found.purpose || content.match(/\*\*Purpose:\*\*\s*(.+)/)?.[1] || "";
      found.audience = found.audience || content.match(/\*\*Audience:\*\*\s*(.+)/)?.[1] || "";
      found.source = "approved page brief";
      pagesBySlug.set(slug, found);
    }
  }
  const pages = [];
  for (const [index, source] of [...pagesBySlug.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    const slug = source.slug;
    const file = pageFile(slug);
    let draft = await readText(safePath(root, "content-production/content-drafts/" + file), "");
    const hasDraft = Boolean(draft.trim());
    const starter = hasDraft ? draft : makeStarter(source);
    const sectionsRaw = parseSections(starter);
    const reviews = metadata.reviews?.[slug] ?? {};
    if(managed) for (const section of sectionsRaw) section.hash=hash(strategyRevision+section.hash);
    const sections = sectionsRaw.map((section) => ({
      ...section,
      reviewStatus: reviews[section.id]?.hash === section.hash ? reviews[section.id].status : "pending",
      reviewUpdatedAt: reviews[section.id]?.updatedAt ?? null,
      reviewNote: reviews[section.id]?.hash===section.hash ? reviews[section.id]?.note ?? "" : ""
    }));
    const publication = metadata.publications?.[slug] ?? null;
    const page = {
      slug, file, title: source.title || slug, purpose: source.purpose || "",
      audience:source.audience || "",url:source.url || (manifest.website ? new URL(slug,manifest.website).href : slug),
      revision:hash(draft),
      source: source.source, crawl: source.crawl, draft, starter, hasDraft,
      sections, variants: metadata.variants?.[slug] ?? [], publication,
      wordCount: words(hasDraft ? draft : ""), status: ""
    };
    try {
      if(!ready) throw new Error("Review the current strategy, approve and prepare before publishing.");
      const dest=await destinationFor(siteDir,map,slug);
      page.destinationRevision=hash(dest.original);
      page.destinationCurrent=publication?.file===relative(siteDir,dest.destination).split(sep).join("/") &&
        hash(dest.original.slice(dest.from,dest.end).trim())===hash(draft.trim());
      validateSpans(dest.original.slice(0,dest.from)+"\n"+draft.trim()+"\n"+dest.original.slice(dest.end),dest.mappings);
    } catch(error) {page.publishIssue=error.message;}
    page.status = pageStatus(page, sections, publication);
    page.seo = seoChecks(page, hasDraft ? draft : "");
    page.potentialClaims = potentialClaims(hasDraft ? draft : "", []);
    pages.push(page);
  }
  const research = await readJson(resolve(root, manifest.files?.research || "business-research.json"), {});
  const researchQuality = validateBusinessResearch(research);
  const evidence = research.evidence ?? [];
  const claimLedger = await readText(resolve(root, "content-production/claim-ledger.md"));
  const claims = parseClaimLedger(claimLedger, evidence);
  for (const page of pages) page.potentialClaims = potentialClaims(page.hasDraft ? page.draft : "", claims);
  const stale=manifest.state?.intelligence==="stale" || (managed && !fresh.valid);
  const intel = stale ? {} : await readJson(resolve(root, manifest.files?.intelligence || "strategy/business-intelligence.json"), {});
  const aiReview = stale ? "" : await readText(resolve(root, "strategy/ai-review.md"), "");
  const competitors = intel.competitors?.length ? intel.competitors : (research.competitors ?? []);
  const assigned=new Set(pages.map(p=>p.file));
  const unassigned=draftFiles.filter(file=>file.endsWith(".md") && !assigned.has(file));
  const evidenceIssues = claims.filter((claim) => !claim.verified);
  const stats = {
    pages: pages.length,
    drafts: pages.filter((page) => page.hasDraft).length,
    approved: pages.filter((page) => page.status === "approved" || page.status === "published").length,
    published: pages.filter((page) => page.status === "published").length,
    needsReview: pages.filter((page) => page.status === "in review" || page.status === "changes requested").length,
    potentialClaims: pages.reduce((total, page) => total + page.potentialClaims.filter((item) => !item.supported).length, 0),
    evidenceIssues: evidenceIssues.length
  };
  return {
    project: { name: manifest.name || root.split(sep).pop(), website: manifest.website || "", root, stage: manifest.state?.implementation || "not prepared", aiProvider: manifest.aiProvider || { provider: "deterministic" } },
    stats, pages, claims, evidence, evidenceIssues, competitors, research, researchQuality, aiReview, unassigned,
    researchRevision:hash(JSON.stringify([research,manifest.aiProvider,intel])),
    siteConfigured:map?.schemaVersion===1,siteMapPath:siteDir?resolve(siteDir,MAP_FILE):null,
    updatedAt: metadata.updatedAt || null
  };
}
async function saveMetadata(root, metadata) {
  metadata.schemaVersion = 1;
  metadata.updatedAt = new Date().toISOString();
  await writeJson(resolve(root, META_FILE), metadata);
}
async function pageFromState(root, siteDir, slug) {
  const state = await buildDashboardState(root, siteDir);
  const page = state.pages.find((item) => item.slug === slug);
  if (!page) throw new Error("Unknown page path. Refresh the dashboard and choose a listed page.");
  return { state, page };
}
async function publishPage(projectDir, siteDir, slug, body) {
  if (!siteDir) throw new Error("Publishing requires --site-dir pointing to the website repository.");
  const { state, page } = await pageFromState(projectDir, siteDir, slug);
  if (!page.hasDraft) throw new Error("Save a page draft before publishing.");
  if (!page.sections.length || page.sections.some((section) => section.reviewStatus !== "approved")) {
    throw new Error("Every current content section must be explicitly approved before publishing.");
  }
  const placeholders = page.draft.split(/\r?\n/).filter((line) => /^\s*\[(?:write|add|explain|describe|insert|confirm|todo)[^\]]*\]|\b(?:TODO|TBD)\b|Draft from Unslop page inventory/i.test(line));
  if (placeholders.length) throw new Error("Publishing is blocked by unfinished starter placeholders. Replace them with complete page copy first.");
  const unsupported = page.potentialClaims.filter((item) => !item.supported);
  if (unsupported.length) throw new Error("Publishing is blocked by " + unsupported.length + " potential unsupported claim(s). Add a verified claim and evidence reference to content-production/claim-ledger.md, or revise the draft.");
  if(page.publishIssue) throw new Error(page.publishIssue);
  checkRevision(body.revision,page.revision);
  const {destination,original,mappings,from,end}=await destinationFor(siteDir,await readJson(resolve(siteDir,MAP_FILE)),slug);
  checkRevision(body.destinationRevision,hash(original));
  const updated=original.slice(0,from)+"\n"+page.draft.trim()+"\n"+original.slice(end);
  validateSpans(updated,mappings);
  const backup=destination+".unslop.bak";
  const metadata=await readJson(resolve(projectDir,META_FILE),{schemaVersion:1,reviews:{},variants:{},publications:{}});
  metadata.publications??={};
  metadata.publications[slug]={file:relative(siteDir,destination).split(sep).join("/"),publishedAt:new Date().toISOString(),hash:page.revision};
  try {await createFile(backup,original,{flag:"wx"});}
  catch(error){if(error.code!=="EEXIST") throw error;}
  checkRevision(hash(original),hash(await readFile(destination,"utf8")));
  await writeFile(destination,updated);
  try {await saveMetadata(projectDir,metadata);}
  catch(error){
    if(await readFile(destination,"utf8")!==updated) throw conflict("Publication interrupted. Destination changed externally. Inspect "+destination);
    try {await writeFile(destination,original);}
    catch {throw new Error("Publication partially completed. Inspect "+destination+" and "+backup);}
    throw new Error("Metadata failed. Restored previous destination. "+error.message);
  }
  return { file: relative(siteDir, destination).split(sep).join("/"), backup: relative(siteDir, backup).split(sep).join("/") };
}
async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 1_000_000) throw new Error("Request body exceeds 1 MB.");
    chunks.push(chunk);
  }
  try { return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(Buffer.concat(chunks)) || "{}"); }
  catch { throw new Error("Request body must be valid UTF-8 JSON."); }
}
function sendJson(res, status, payload) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" });
  res.end(JSON.stringify(payload));
}
function isLoopback(value) {
  const host = String(value ?? "").toLowerCase().replace(/^\[|\]$/g, "").split(":")[0];
  return host === "127.0.0.1" || host === "localhost" || host === "::1";
}
function validateRequestHost(req) {
  const host = (req.headers.host || "").replace(/:\d+$/, "").replace(/^\[|\]$/g, "");
  if (!isLoopback(host)) throw new Error("This dashboard accepts requests from localhost only.");
  const origin = req.headers.origin;
  if (origin) {
    let originHost = "";
    try { originHost = new URL(origin).hostname; } catch {}
    if (!isLoopback(originHost)) throw new Error("Cross-origin requests are not allowed.");
  }
}
export function createDashboardServer({ projectDir, siteDir = null }) {
  const root = resolve(projectDir);
  const targetSite = siteDir ? resolve(siteDir) : null;
  return http.createServer(async (req, res) => {
    let unlock;
    try {
      validateRequestHost(req);
      const pathname = new URL(req.url, "http://127.0.0.1").pathname;
      if (req.method === "GET" && pathname === "/") {
        const html = await readFile(new URL("../dashboard/index.html", import.meta.url));
        res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" });
        res.end(html);
        return;
      }
      if (req.method === "GET" && pathname === "/api/state") {
        sendJson(res, 200, await buildDashboardState(root, targetSite));
        return;
      }
      if (req.method !== "POST") {
        sendJson(res, 404, { error: "Not found." });
        return;
      }
      const body = await readBody(req);
      unlock = await lockWorkspace(root);
      if (["/api/save-ai-provider","/api/save-research"].includes(pathname))
        checkRevision(body.researchRevision,(await buildDashboardState(root,targetSite)).researchRevision);
      if (pathname === "/api/save-ai-provider") {
        const config = validateAiProviderConfig(body.providerConfig);
        const manifest = await readJson(resolve(root, "project.json"));
        const previous = manifest.aiProvider || { provider: "deterministic" };
        if (JSON.stringify(previous) !== JSON.stringify(config)) {
          await rm(resolve(root, "strategy", "ai-review.md"), { force: true });
          manifest.aiReviewGeneratedAt = null;
        }
        manifest.aiProvider = config;
        manifest.updatedAt = new Date().toISOString();
        await writeJson(resolve(root, "project.json"), manifest);
        sendJson(res, 200, { ok: true, state: await buildDashboardState(root, targetSite) });
        return;
      }
      if (pathname === "/api/generate-ai-review") {
        if (body.consent !== true) throw new Error("Confirm that you agree to send the displayed business and competitor research to the selected provider.");
        const snapshot=await buildDashboardState(root,targetSite);
        checkRevision(body.researchRevision,snapshot.researchRevision);
        const manifest=await readJson(resolve(root,"project.json"));
        if(manifest.files?.positioning && !(await freshness(root,manifest)).valid) throw new Error("Run analyze before requesting a review.");
        const research=snapshot.research;
        const intel=await readJson(safePath(root,manifest.files?.intelligence||"strategy/business-intelligence.json"),{});
        await unlock(); unlock=null;
        const review=await generateAiResearchReview({providerConfig:manifest.aiProvider,research,intelligence:intel});
        unlock=await lockWorkspace(root);
        checkRevision(body.researchRevision,(await buildDashboardState(root,targetSite)).researchRevision);
        const latest=await readJson(resolve(root,"project.json"));
        const destination = safePath(root, "strategy/ai-review.md");
        await mkdir(dirname(destination), { recursive: true });
        await writeFile(destination, review, "utf8");
        latest.aiReviewGeneratedAt=new Date().toISOString();
        await writeJson(resolve(root,"project.json"),latest);
        sendJson(res, 200, { ok: true, state: await buildDashboardState(root, targetSite) });
        return;
      }
      if (pathname === "/api/save-research") {
        if (!body.research || typeof body.research !== "object" || Array.isArray(body.research)) throw new Error("Research must be a JSON object.");
        if (Buffer.byteLength(JSON.stringify(body.research)) > 200_000) throw new Error("Research file must be under 200 KB.");
        const report = validateBusinessResearch(body.research);
        if (!report.valid) throw new Error("Research needs correction: " + report.errors.join("; "));
        const manifest = await readJson(resolve(root, "project.json"));
        const researchPath = safePath(root, manifest.files?.research || "business-research.json");
        const existingResearch = await readJson(researchPath, {});
        const changed = JSON.stringify(existingResearch) !== JSON.stringify(body.research);
        if (changed) {
          await rm(resolve(root,"strategy/ai-review.md"),{force:true});
          manifest.aiReviewGeneratedAt=null;
          await writeJson(researchPath, body.research);
          manifest.updatedAt = new Date().toISOString();
          manifest.state ??= {};
          manifest.state.research = body.research.business?.name || body.research.business?.offer ? "provided" : "needs-input";
          manifest.state.intelligence = "stale";
          manifest.state.approvals = { positioning: null, sitemap: null };
          manifest.state.implementation = "not-prepared";
          await writeJson(resolve(root, "project.json"), manifest);
        }
        sendJson(res, 200, { ok: true, state: await buildDashboardState(root, targetSite), validation: report });
        return;
      }
      if (pathname === "/api/assign-draft") {
        const {state,page}=await pageFromState(root,targetSite,body.slug);
        checkRevision(body.revision,page.revision);
        if(!state.unassigned.includes(body.file)) throw conflict("Choose an unassigned file in the current workspace.");
        const drafts=resolve(root,"content-production/content-drafts");
        const source=safePath(drafts,body.file),target=safePath(drafts,page.file);
        const content=await readFile(source,"utf8");
        if(!content.trim() || Buffer.byteLength(content)>200000) throw new Error("Select a non-empty draft up to 200 KB.");
        await createFile(target,content,{flag:"wx"}).catch(error=>{
          if(error.code==="EEXIST") throw conflict("Target already has a file. No changes made.");
          throw error;
        });
        sendJson(res,200,{ok:true});return;
      }
      if (pathname === "/api/save-draft") {
        const { state, page } = await pageFromState(root, targetSite, body.slug);
        checkRevision(body.revision,page.revision);
        if (typeof body.content !== "string" || Buffer.byteLength(body.content) > 200_000) throw new Error("Draft content must be text under 200 KB.");
        const destination = safePath(root, "content-production/content-drafts/" + page.file);
        await mkdir(dirname(destination), { recursive: true });
        await writeFile(destination, body.content, "utf8");
        sendJson(res, 200, { ok: true, state: await buildDashboardState(root, targetSite) });
        return;
      }
      if (pathname === "/api/review") {
        const { page } = await pageFromState(root, targetSite, body.slug);
        if (!page.hasDraft) throw new Error("Save a draft before reviewing its sections.");
        const section = page.sections.find((item) => item.id === body.sectionId);
        if (!section) throw new Error("Section changed. Refresh the dashboard and try again.");
        checkRevision(body.revision,page.revision);
        checkRevision(body.sectionHash,section.hash);
        if (!["approved", "rejected", "pending"].includes(body.status)) throw new Error("Review status must be approved, rejected or pending.");
        const metadata = await readJson(resolve(root, META_FILE), { schemaVersion: 1, reviews: {}, variants: {}, publications: {} });
        metadata.reviews ??= {};
        metadata.reviews[body.slug] ??= {};
        metadata.reviews[body.slug][body.sectionId] = { status: body.status, hash: section.hash, updatedAt: new Date().toISOString(), note: String(body.note ?? "").slice(0, 1000) };
        await saveMetadata(root, metadata);
        sendJson(res, 200, { ok: true, state: await buildDashboardState(root, targetSite) });
        return;
      }
      if (pathname === "/api/variant") {
        const { page } = await pageFromState(root, targetSite, body.slug);
        if (!page.hasDraft) throw new Error("Save a draft before creating variations.");
        if (!["headline", "section"].includes(body.kind)) throw new Error("Variation type must be headline or section.");
        if (typeof body.text !== "string" || !body.text.trim() || Buffer.byteLength(body.text) > 10_000) throw new Error("Variation text is required and must be under 10 KB.");
        if (body.kind === "section" && !page.sections.some((item) => item.id === body.sectionId)) throw new Error("Choose a current section for this variation.");
        if(body.kind==="headline" && !page.sections.some(s=>s.level===1)) throw new Error("Add a page H1 before creating a headline variation.");
        const metadata = await readJson(resolve(root, META_FILE), { schemaVersion: 1, reviews: {}, variants: {}, publications: {} });
        metadata.variants ??= {};
        metadata.variants[body.slug] ??= [];
        metadata.variants[body.slug].push({ id: randomUUID(), revision:page.revision, kind: body.kind, sectionId: body.kind === "section" ? body.sectionId : null, text: body.text.trim(), createdAt: new Date().toISOString() });
        await saveMetadata(root, metadata);
        sendJson(res, 200, { ok: true, state: await buildDashboardState(root, targetSite) });
        return;
      }
      if (pathname === "/api/promote-variant") {
        const { page } = await pageFromState(root, targetSite, body.slug);
        const variant = page.variants.find((item) => item.id === body.id);
        if (!variant) throw new Error("Variation not found.");
        checkRevision(variant.revision,page.revision);
        checkRevision(body.revision,page.revision);
        let draft = page.draft;
        draft = variant.kind === "headline" ? replaceHeadline(draft, variant.text) : replaceSection(draft, variant.sectionId, variant.text);
        const destination = safePath(root, "content-production/content-drafts/" + page.file);
        await writeFile(destination, draft, "utf8");
        sendJson(res, 200, { ok: true, state: await buildDashboardState(root, targetSite) });
        return;
      }
      if (pathname === "/api/publish") {
        const result = await publishPage(root,targetSite,body.slug,body);
        sendJson(res,200,{ok:true,result});
        return;
      }
      sendJson(res, 404, { error: "Not found." });
    } catch (error) {
      sendJson(res,error.status||400,{error:error.message || "Request failed."});
    } finally { if (unlock) await unlock(); }
  });
}
function parseArgs(argv) {
  const values = {};
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i];
    if (!["--project", "--port", "--site-dir"].includes(key)) throw new Error("Unknown option: " + key);
    const value = argv[++i];
    if (!value || value.startsWith("--")) throw new Error(key + " requires a value.");
    values[key.slice(2)] = value;
  }
  return values;
}
function usage() {
  return [
    "Unslop Content Intelligence Dashboard", "",
    "  node <skill folder>/scripts/content-dashboard.mjs --project unslop-project [--port 4173] [--site-dir ../website]",
    "",
    "The dashboard binds to 127.0.0.1 only. It reads the Unslop project workspace and",
    "stores draft edits, section reviews and variations locally. Publishing requires",
    "a marker map in the target website repository; see workflows/content-dashboard.md."
  ].join("\n");
}
async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (!options.project) { console.log(usage()); return; }
  const projectDir = resolve(options.project);
  const port = options.port === undefined ? 4173 : Number(options.port);
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error("--port must be an integer from 0 to 65535.");
  const siteDir = options["site-dir"] ? resolve(options["site-dir"]) : null;
  const server = createDashboardServer({ projectDir, siteDir });
  await new Promise((resolveListen, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolveListen);
  });
  const address = server.address();
  console.log("Unslop Content Intelligence Dashboard: http://127.0.0.1:" + address.port);
  console.log("Project workspace: " + projectDir);
  console.log("Publishing: " + (siteDir ? "enabled for mapped pages in " + siteDir : "not configured (read-only publishing)"));
  console.log("Press Ctrl+C to stop.");
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => { console.error("Content dashboard failed: " + error.message); process.exitCode = 1; });
}
