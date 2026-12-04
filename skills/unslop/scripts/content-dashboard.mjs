#!/usr/bin/env node
import http from "node:http";
import { readFile, mkdir, readdir, stat, rm, realpath } from "node:fs/promises";
import { resolve, relative, dirname, sep, isAbsolute } from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";
import { validateBusinessResearch, validateAiProviderConfig, generateAiResearchReview } from "./business-intel.mjs";
import { checkConceptCombination } from "./design-concepts.mjs";
import { applyFileTransaction, errorRecord, finishRun, listIncompleteTransactions, persistRun, recoverFileTransaction, redactSensitive, resolvePathWithinRoot, RUN_STATUSES, startRun, UnslopError, withProjectLock, writeFileAtomic, writeJsonAtomic } from "./reliability.mjs";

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
function pageFile(slug) {
  return (slug === "/" ? "homepage" : slugify(slug)) + ".md";
}
function safePath(root, child) {
  return resolvePathWithinRoot(root, child);
}
async function readJson(path, fallback = null) {
  try { return JSON.parse(await readFile(path, "utf8")); }
  catch (error) { if (error.code === "ENOENT") return fallback; throw new UnslopError("READ_FAILED", "Cannot read " + path + ": " + error.message, { cause: error }); }
}
async function readText(path, fallback = "") {
  try { return await readFile(path, "utf8"); }
  catch (error) { if (error.code === "ENOENT") return fallback; throw new UnslopError("READ_FAILED", "Cannot read " + path + ": " + error.message, { cause: error }); }
}
async function writeJson(path, value) {
  await writeJsonAtomic(path, value);
}
function words(text) {
  return String(text ?? "").replace(/\[[^\]]*\]\([^)]*\)/g, "$1").replace(/[#*_>`|]/g, " ")
    .trim().split(/\s+/).filter(Boolean).length;
}
function sectionId(title, index) {
  return slugify(title).slice(0, 48) + "-" + (index + 1);
}
export function parseSections(markdown) {
  const lines = String(markdown ?? "").replace(/\r\n/g, "\n").split("\n");
  const headings = [];
  for (let i = 0; i < lines.length; i++) {
    const match = /^(#{1,6})\s+(.+?)\s*$/.exec(lines[i]);
    if (match) headings.push({ line: i, level: match[1].length, title: match[2] });
  }
  const sections = [];
  if (headings.length && lines.slice(0, headings[0].line).join("\n").trim()) {
    const body = lines.slice(0, headings[0].line).join("\n").trim();
    sections.push({ id: "intro-1", title: "Introduction", level: 0, body, hash: hash(body), startLine: 0, endLine: headings[0].line });
  }
  if (!headings.length && String(markdown ?? "").trim()) {
    const body = String(markdown).trim();
    sections.push({ id: "content-1", title: "Page copy", level: 0, body, hash: hash(body), startLine: 0, endLine: lines.length });
  }
  headings.forEach((heading, index) => {
    const endLine = headings[index + 1]?.line ?? lines.length;
    const body = lines.slice(heading.line + 1, endLine).join("\n").trim();
    const headingText = heading.title.replace(/\s+#+$/, "").trim();
    sections.push({
      id: sectionId(headingText, index), title: headingText, level: heading.level,
      body, hash: hash(headingText + "\n" + body), startLine: heading.line, endLine
    });
  });
  return sections;
}
function replaceSection(markdown, id, replacement) {
  const lines = String(markdown ?? "").replace(/\r\n/g, "\n").split("\n");
  const headings = [];
  for (let i = 0; i < lines.length; i++) {
    const match = /^(#{1,6})\s+(.+?)\s*$/.exec(lines[i]);
    if (match) headings.push({ line: i, title: match[2] });
  }
  const index = headings.findIndex((item, i) => sectionId(item.title.replace(/\s+#+$/, "").trim(), i) === id);
  if (index < 0) throw new Error("That section no longer exists. Save or refresh the draft and try again.");
  const start = headings[index].line + 1;
  const end = headings[index + 1]?.line ?? lines.length;
  const next = String(replacement ?? "").replace(/\r\n/g, "\n").trim();
  lines.splice(start, end - start, ...(next ? next.split("\n") : []));
  return lines.join("\n");
}
function replaceHeadline(markdown, replacement) {
  const lines = String(markdown ?? "").replace(/\r\n/g, "\n").split("\n");
  const index = lines.findIndex((line) => /^#\s+/.test(line));
  if (index < 0) throw new Error("Add a page H1 before promoting a headline variation.");
  lines[index] = "# " + String(replacement ?? "").trim().replace(/^#+\s*/, "");
  return lines.join("\n");
}
function parseTable(line) {
  return line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.trim().replace(/\\\|/g, "|"));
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
    const ids = evidenceCell.match(/[a-z][a-z0-9_-]*\d[a-z0-9_-]*/gi) ?? [];
    const status = row.status ?? "";
    const verifiedStatus = /^(verified|approved|supported|current)$/i.test(status.trim());
    const hasEvidence = ids.length > 0 && ids.some((id) => evidence.some((item) => item.id?.toLowerCase() === id.toLowerCase() && /^(verified|approved|current)$/i.test(String(item.status ?? "").trim())));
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
    /\b\d+(?:[,.]\d+)?\s?(?:%|x|users|customers|hours|days|seconds|minutes|teams|companies)\b/i,
    /\b(?:#1|number one|leading|first|guarantee[ds]?|certified|SOC\s?2|ISO\s?27001|HIPAA|GDPR compliant|trusted by)\b/i
  ];
  const rows = [];
  for (const line of String(markdown ?? "").split(/\r?\n/)) {
    const clean = line.replace(/^\s*(?:[-*+]\s+|\d+\.\s+)/, "").trim();
    if (!clean || clean.startsWith("#") || clean.startsWith("<!--") || !patterns.some((pattern) => pattern.test(clean))) continue;
    const supported = ledger.some((claim) => claim.verified && claim.claim && (
      clean.toLowerCase().includes(claim.claim.toLowerCase()) || claim.claim.toLowerCase().includes(clean.toLowerCase())
    ));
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
  const checks = [
    { label: "Descriptive page title", passed: Boolean(h1[0]?.[2]?.trim() || page.crawl?.data?.title), detail: "Use one clear, page-specific title." },
    { label: "Meta description", passed: hasMeta, detail: "Add a factual description of the page, ideally 50–160 characters." },
    { label: "Single H1", passed: h1.length === 1, detail: "Use one top-level heading that reflects this page's purpose." },
    { label: "Section hierarchy", passed: headings.some((item) => item[1].length === 2), detail: "Use descriptive H2 sections to make the page easy to scan." },
    { label: "Useful content depth", passed: bodyWords >= 120, detail: bodyWords + " words in the current draft; check that the page answers its actual visitor intent." },
    { label: "Internal links", passed: /\]\((?:\/|https?:)/i.test(draft ?? "") || Boolean(page.crawl?.links?.length), detail: "Link to relevant pages using descriptive anchor text." },
    { label: "Image alternatives", passed: (page.crawl?.data?.imagesMissingAlt ?? 0) === 0, detail: page.crawl ? (page.crawl.data?.imagesMissingAlt ?? 0) + " crawled images missing alt text." : "Run a site crawl to inspect image alt text." }
  ];
  return { score: Math.round(checks.filter((item) => item.passed).length / checks.length * 100), checks };
}
function pageStatus(page, sections, publication) {
  if (publication && publication.hash === hash(page.draft)) return "published";
  if (sections.length && sections.every((section) => section.reviewStatus === "approved")) return "approved";
  if (sections.some((section) => section.reviewStatus === "rejected")) return "changes requested";
  if (sections.some((section) => section.reviewStatus === "approved")) return "in review";
  return page.hasDraft ? "draft" : "not drafted";
}
async function buildDashboardState(projectDir, siteDir = null) {
  const root = resolve(projectDir);
  const manifest = await readJson(resolve(root, "project.json"));
  if (!manifest || manifest.schemaVersion !== VERSION) throw new Error("Not a supported Unslop project workspace. Initialize it with website-project.mjs first.");
  const metadata = await readJson(resolve(root, META_FILE), { schemaVersion: 1, reviews: {}, variants: {}, publications: {} });
  const inventory = await readJson(resolve(root, manifest.files?.siteInventory || "site/site-inventory.json"), { pages: [] });
  const approved = await readJson(resolve(root, manifest.files?.approvedSitemap || "strategy/approved-sitemap.json"), []);
  const pagesBySlug = new Map();
  for (const page of Array.isArray(approved) ? approved : []) {
    pagesBySlug.set(page.slug, { slug: page.slug, title: page.title, purpose: page.purpose, audience: page.audience, source: "approved sitemap", crawl: null });
  }
  for (const crawl of inventory.pages ?? []) {
    let pathname = "/";
    try { pathname = new URL(crawl.finalUrl || crawl.url).pathname || "/"; } catch {}
    if (pathname.length > 1) pathname = pathname.replace(/\/$/, "");
    const existing = pagesBySlug.get(pathname) ?? { slug: pathname, source: "site inventory" };
    existing.title = existing.title || crawl.data?.h1?.[0] || crawl.data?.title || pathname;
    existing.purpose = existing.purpose || "Existing website page discovered by the site crawler.";
    existing.url = crawl.finalUrl || crawl.url;
    existing.crawl = crawl;
    pagesBySlug.set(pathname, existing);
  }
  const briefsDir = resolve(root, "implementation/page-briefs");
  const draftsDir = resolve(root, "content-production/content-drafts");
  const optionalDirectory = async (path) => readdir(path).catch((error) => {
    if (error.code === "ENOENT") return [];
    throw new UnslopError("DIRECTORY_READ_FAILED", "Cannot inspect " + path + ": " + error.message, { cause: error });
  });
  const briefFiles = await optionalDirectory(briefsDir);
  const draftFiles = await optionalDirectory(draftsDir);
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
    let draft = await readText(await safePath(root, "content-production/content-drafts/" + file), "");
    const hasDraft = Boolean(draft.trim());
    const starter = hasDraft ? draft : makeStarter(source);
    const sectionsRaw = parseSections(starter);
    const reviews = metadata.reviews?.[slug] ?? {};
    const sections = sectionsRaw.map((section) => ({
      ...section,
      reviewStatus: reviews[section.id]?.hash === section.hash ? reviews[section.id].status : "pending",
      reviewUpdatedAt: reviews[section.id]?.updatedAt ?? null,
      reviewNote: reviews[section.id]?.note ?? ""
    }));
    const publication = metadata.publications?.[slug] ?? null;
    const page = {
      slug, file, title: source.title || slug, purpose: source.purpose || "",
      audience: source.audience || "", url: source.url || (manifest.website ? new URL(slug.replace(/^\//, ""), manifest.website.endsWith("/") ? manifest.website : manifest.website + "/").toString() : slug),
      source: source.source, crawl: source.crawl, draft, starter, hasDraft,
      sections, variants: metadata.variants?.[slug] ?? [], publication,
      wordCount: words(hasDraft ? draft : ""), status: ""
    };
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
  const intel = await readJson(resolve(root, manifest.files?.intelligence || "strategy/business-intelligence.json"), {});
  const aiReview = await readText(resolve(root, "strategy/ai-review.md"), "");
  const competitors = intel.competitors?.length ? intel.competitors : (research.competitors ?? []);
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
  const incompleteTransactions = await listIncompleteTransactions(root);
  return {
    project: { name: manifest.name || root.split(sep).pop(), website: manifest.website || "", root, stage: manifest.state?.implementation || "not prepared", aiProvider: manifest.aiProvider || { provider: "deterministic" } },
    stats, pages, claims, evidence, evidenceIssues, competitors, research, researchQuality, aiReview,
    siteConfigured: Boolean(siteDir && (await readJson(resolve(siteDir, MAP_FILE), null))?.schemaVersion === 1), siteMapPath: siteDir ? resolve(siteDir, MAP_FILE) : null,
    updatedAt: metadata.updatedAt || null,
    recovery: { status: incompleteTransactions.length ? "BLOCKED" : "PASS", incompleteTransactions, nextAction: incompleteTransactions.length ? "Review each transaction journal, then call /api/recover-transaction with its transactionId to verify and roll back interrupted changes." : null }
  };
}
async function readDesignWorkspace(root) {
  const conceptsPath = await safePath(root, ".unslop/design-concepts.json");
  const selectionPath = await safePath(root, ".unslop/design-selections.json");
  const concepts = await readJson(conceptsPath, null);
  const selections = await readJson(selectionPath, { schemaVersion: 1, routes: {}, idempotency: {} });
  const routes = (concepts?.pages || []).map((page) => {
    const currentHash = hash(JSON.stringify(page.concepts.map((concept) => concept.manifestHash)));
    const stored = selections.routes?.[page.route] || null;
    return { ...page, savedSelection: stored, stale: Boolean(stored && stored.inputHash !== currentHash), inputHash: currentHash };
  });
  return { status: concepts ? "AVAILABLE" : "NOT_RUN", reportPath: concepts ? conceptsPath : null, routes, skippedPages: concepts?.skippedPages || [], nextAction: concepts ? null : "Run generate-design-concepts.mjs from an audit report and save its output as .unslop/design-concepts.json." };
}
async function saveMetadata(root, metadata) {
  metadata.schemaVersion = 1;
  metadata.updatedAt = new Date().toISOString();
  await withProjectLock(root, () => writeJson(resolve(root, META_FILE), metadata));
}
async function pageFromState(root, siteDir, slug) {
  const state = await buildDashboardState(root, siteDir);
  const page = state.pages.find((item) => item.slug === slug);
  if (!page) throw new Error("Unknown page path. Refresh the dashboard and choose a listed page.");
  return { state, page };
}
async function publishPage(projectDir, siteDir, slug) {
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
  const mapPath = await safePath(siteDir, MAP_FILE);
  const map = await readJson(mapPath);
  if (!map || map.schemaVersion !== 1 || !Array.isArray(map.pages)) throw new Error("Create " + MAP_FILE + " in the website repo. See the Content Intelligence Dashboard workflow for the safe marker mapping format.");
  const mapping = map.pages.find((item) => item.slug === slug);
  if (!mapping?.file) throw new Error("No publishing destination is mapped for " + slug + " in " + MAP_FILE + ".");
  const destination = await safePath(siteDir, mapping.file);
  // Resolve both sides of relative() through the filesystem. On Windows, a
  // canonical real path can differ from the caller's spelling/casing and
  // produce an invalid cross-root relative path when mixed with a raw path.
  const canonicalSiteDir = await realpath(siteDir);
  const destinationRelative = relative(canonicalSiteDir, destination);
  if (!destinationRelative || destinationRelative === ".." || destinationRelative.startsWith(".." + sep) || isAbsolute(destinationRelative)) {
    throw new Error("The mapped destination could not be safely represented relative to the website repository.");
  }
  const info = await stat(destination).catch((error) => error.code === "ENOENT" ? null : Promise.reject(error));
  if (!info?.isFile()) throw new Error("The mapped destination must be an existing file in the website repository.");
  const original = await readFile(destination, "utf8");
  const startMarker = mapping.startMarker || "<!-- UNSLOP:START " + slug + " -->";
  const endMarker = mapping.endMarker || "<!-- UNSLOP:END " + slug + " -->";
  const start = original.indexOf(startMarker);
  const end = original.indexOf(endMarker);
  if (start < 0 || end < 0 || end <= start || original.indexOf(startMarker, start + startMarker.length) >= 0 || original.indexOf(endMarker, end + endMarker.length) >= 0) {
    throw new Error("The mapped file must contain one ordered pair of unique Unslop content markers. No website file was changed.");
  }
  const contentStart = start + startMarker.length;
  const updated = original.slice(0, contentStart) + "\n" + page.draft.trim() + "\n" + original.slice(end);
  const backupRelative = destinationRelative + ".unslop.bak";
  const backup = await safePath(siteDir, backupRelative);
  const backupInfo = await stat(backup).catch((error) => error.code === "ENOENT" ? null : Promise.reject(error));
  const metadataPath = resolve(projectDir, META_FILE);
  const metadataBytes = await readFile(metadataPath).catch((error) => error.code === "ENOENT" ? null : Promise.reject(error));
  const metadata = metadataBytes === null ? { schemaVersion: 1, reviews: {}, variants: {}, publications: {} } : JSON.parse(metadataBytes.toString("utf8"));
  metadata.publications ??= {};
  metadata.publications[slug] = { file: relative(siteDir, destination).split(sep).join("/"), publishedAt: new Date().toISOString(), hash: hash(page.draft) };
  metadata.schemaVersion = 1;
  metadata.updatedAt = new Date().toISOString();
  const transactionId = randomUUID();
  const changes = [{ root: "site", path: destinationRelative, content: updated, expectedSha256: hash(original) }];
  if (!backupInfo) changes.push({ root: "site", path: backupRelative, content: original, expectedSha256: null });
  changes.push({ root: "project", path: META_FILE, content: JSON.stringify(metadata, null, 2) + "\n", expectedSha256: metadataBytes === null ? null : hash(metadataBytes) });
  const transaction = await applyFileTransaction({
    root: projectDir,
    roots: { project: projectDir, site: siteDir },
    changes,
    guards: [{ root: "project", path: "content-production/content-drafts/" + page.file, sha256: hash(page.draft) }],
    transactionId
  });
  return {
    file: destinationRelative.split(sep).join("/"),
    backup: backupRelative.split(sep).join("/"),
    transactionId,
    transactionBackup: transaction.entries[0].backupPath
  };
}
function readBody(req) {
  return new Promise((resolveBody, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) {
        reject(new Error("Request body exceeds 1 MB."));
        req.destroy();
      }
    });
    req.on("end", () => {
      try { resolveBody(JSON.parse(body || "{}")); }
      catch { reject(new Error("Request body must be valid JSON.")); }
    });
    req.on("error", reject);
  });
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
    const runId = randomUUID();
    let pathname = "unknown";
    const run = startRun("dashboard.request", { runId, scope: { method: req.method, path: pathname } });
    const respond = async (status, payload) => {
      const operationStatus = status >= 500 ? "FAILED" : status >= 400 ? "BLOCKED" : "PASS";
      const coverage = { expected: 1, inspected: operationStatus === "PASS" ? 1 : 0, failed: operationStatus === "FAILED" ? 1 : 0, notInspected: operationStatus === "BLOCKED" ? 1 : 0 };
      const completed = finishRun(run, { status: operationStatus, summary: payload.error || pathname + " completed.", coverage, errors: payload.error ? [errorRecord({ code: payload.code, message: payload.error })] : [] });
      await persistRun(root, completed);
      sendJson(res, status, payload);
    };
    try {
      pathname = new URL(req.url, "http://127.0.0.1").pathname;
      run.scope.path = pathname;
      validateRequestHost(req);
      if (req.method === "GET" && pathname === "/") {
        const html = await readFile(new URL("../dashboard/index.html", import.meta.url));
        res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" });
        res.end(html);
        return;
      }
      if (req.method === "GET" && pathname === "/api/state") {
        const state = await buildDashboardState(root, targetSite);
        state.designStudio = await readDesignWorkspace(root);
        await respond(200, state);
        return;
      }
      if (req.method === "GET" && pathname === "/api/design-studio") {
        await respond(200, await readDesignWorkspace(root));
        return;
      }
      if (req.method !== "POST") {
        await respond(404, { error: "Not found.", code: "NOT_FOUND" });
        return;
      }
      const body = await readBody(req);
      if (pathname === "/api/design-selection") {
        if (typeof body.idempotencyKey !== "string" || body.idempotencyKey.length < 8 || body.idempotencyKey.length > 128) throw new UnslopError("IDEMPOTENCY_KEY_REQUIRED", "A unique idempotencyKey between 8 and 128 characters is required.", { status: "BLOCKED" });
        if (typeof body.route !== "string" || body.route.length > 2048 || !body.selections || typeof body.selections !== "object" || Array.isArray(body.selections) || Object.keys(body.selections).length > 100) throw new UnslopError("INVALID_SELECTION", "A route and a section-to-concept selection map of at most 100 entries are required.", { status: "BLOCKED" });
        const outcome = await withProjectLock(root, async () => {
          const workspace = await readDesignWorkspace(root);
          const prior = workspace.routes.find((page) => page.route === body.route);
          if (!prior) throw new UnslopError("UNKNOWN_DESIGN_ROUTE", "No concept report is available for that route.", { status: "BLOCKED" });
          const selectionPath = await safePath(root, ".unslop/design-selections.json");
          const saved = await readJson(selectionPath, { schemaVersion: 1, routes: {}, idempotency: {} });
          if (saved.idempotency?.[body.idempotencyKey]) return { ...saved.idempotency[body.idempotencyKey], replayed: true };
          const concepts = prior.concepts;
          const coherence = checkConceptCombination(concepts, body.selections);
          if (coherence.status === "INVALID") throw new UnslopError("INVALID_SELECTION", "One or more section selections do not belong to this route's concept set.", { status: "BLOCKED", details: coherence.errors });
          const record = { route: body.route, selections: body.selections, coherence, inputHash: prior.inputHash, stale: false, state: coherence.status, approval: "NOT_APPROVED", savedAt: new Date().toISOString(), idempotencyKey: body.idempotencyKey };
          saved.routes ??= {}; saved.idempotency ??= {};
          saved.routes[body.route] = record;
          saved.idempotency[body.idempotencyKey] = record;
          const keys = Object.keys(saved.idempotency);
          for (const key of keys.slice(0, Math.max(0, keys.length - 100))) delete saved.idempotency[key];
          await writeJsonAtomic(selectionPath, saved);
          return record;
        });
        await respond(200, { ok: true, result: outcome, workspace: await readDesignWorkspace(root) });
        return;
      }
      if (pathname === "/api/recover-transaction") {
        if (typeof body.transactionId !== "string") throw new Error("A transaction ID is required.");
        const result = await recoverFileTransaction({ root, transactionId: body.transactionId });
        await respond(200, { ok: true, result, state: await buildDashboardState(root, targetSite) });
        return;
      }
      if (pathname === "/api/save-ai-provider") {
        const config = validateAiProviderConfig(body.providerConfig);
        const manifestPath = await safePath(root, "project.json");
        const manifestBytes = await readFile(manifestPath);
        const manifest = JSON.parse(manifestBytes.toString("utf8"));
        const previous = manifest.aiProvider || { provider: "deterministic" };
        const changes = [];
        if (JSON.stringify(previous) !== JSON.stringify(config)) {
          changes.push({ path: "strategy/ai-review.md", delete: true });
          manifest.aiReviewGeneratedAt = null;
        }
        manifest.aiProvider = config;
        manifest.updatedAt = new Date().toISOString();
        changes.push({ path: "project.json", content: JSON.stringify(manifest, null, 2) + "\n", expectedSha256: hash(manifestBytes) });
        await applyFileTransaction({ root, transactionId: randomUUID(), changes });
        await respond(200, { ok: true, state: await buildDashboardState(root, targetSite) });
        return;
      }
      if (pathname === "/api/generate-ai-review") {
        if (body.consent !== true) throw new Error("Confirm that you agree to send the displayed business and competitor research to the selected provider.");
        const manifest = await readJson(resolve(root, "project.json"));
        const researchPath = await safePath(root, manifest.files?.research || "business-research.json");
        const intelligencePath = await safePath(root, manifest.files?.intelligence || "strategy/business-intelligence.json");
        const researchBytes = await readFile(researchPath);
        const intelligenceBytes = await readFile(intelligencePath);
        const research = JSON.parse(researchBytes.toString("utf8"));
        const intel = JSON.parse(intelligenceBytes.toString("utf8"));
        let review;
        try { review = await generateAiResearchReview({ providerConfig: manifest.aiProvider || { provider: "deterministic" }, research, intelligence: intel }); }
        catch (error) { throw new UnslopError("PROVIDER_FAILED", "The optional AI review failed; deterministic reports remain available: " + error.message, { status: "FAILED", cause: error }); }
        const destination = await safePath(root, "strategy/ai-review.md");
        await mkdir(dirname(destination), { recursive: true });
        manifest.aiReviewGeneratedAt = new Date().toISOString();
        const manifestPath = resolve(root, "project.json");
        const manifestBytes = await readFile(manifestPath);
        await applyFileTransaction({
          root,
          transactionId: randomUUID(),
          changes: [
            { path: "strategy/ai-review.md", content: review },
            { path: "project.json", content: JSON.stringify(manifest, null, 2) + "\n", expectedSha256: hash(manifestBytes) }
          ],
          guards: [
            { path: manifest.files?.research || "business-research.json", sha256: hash(researchBytes) },
            { path: manifest.files?.intelligence || "strategy/business-intelligence.json", sha256: hash(intelligenceBytes) }
          ]
        });
        await respond(200, { ok: true, state: await buildDashboardState(root, targetSite) });
        return;
      }
      if (pathname === "/api/save-research") {
        if (!body.research || typeof body.research !== "object" || Array.isArray(body.research)) throw new Error("Research must be a JSON object.");
        if (JSON.stringify(body.research).length > 200_000) throw new Error("Research file must be under 200 KB.");
        const report = validateBusinessResearch(body.research);
        if (!report.valid) throw new Error("Research needs correction: " + report.errors.join("; "));
        const manifest = await readJson(resolve(root, "project.json"));
        const researchPath = await safePath(root, manifest.files?.research || "business-research.json");
        const existingResearch = await readJson(researchPath, {});
        const changed = JSON.stringify(existingResearch) !== JSON.stringify(body.research);
        if (changed) {
          const researchBytes = await readFile(researchPath).catch((error) => error.code === "ENOENT" ? null : Promise.reject(error));
          manifest.updatedAt = new Date().toISOString();
          manifest.state ??= {};
          manifest.state.research = body.research.business?.name || body.research.business?.offer ? "provided" : "needs-input";
          manifest.state.intelligence = "stale";
          manifest.state.approvals = { positioning: null, sitemap: null };
          manifest.state.implementation = "not-prepared";
          const manifestPath = resolve(root, "project.json");
          const manifestBytes = await readFile(manifestPath);
          await applyFileTransaction({
            root,
            transactionId: randomUUID(),
            changes: [
              { path: manifest.files?.research || "business-research.json", content: JSON.stringify(body.research, null, 2) + "\n", expectedSha256: researchBytes === null ? null : hash(researchBytes) },
              { path: "project.json", content: JSON.stringify(manifest, null, 2) + "\n", expectedSha256: hash(manifestBytes) }
            ]
          });
        }
        await respond(200, { ok: true, state: await buildDashboardState(root, targetSite), validation: report });
        return;
      }
      if (pathname === "/api/save-draft") {
        const { state, page } = await pageFromState(root, targetSite, body.slug);
        if (typeof body.content !== "string" || body.content.length > 200_000) throw new Error("Draft content must be text under 200 KB.");
        const destination = await safePath(root, "content-production/content-drafts/" + page.file);
        await mkdir(dirname(destination), { recursive: true });
        await withProjectLock(root, () => writeFileAtomic(destination, body.content));
        await respond(200, { ok: true, state: await buildDashboardState(root, targetSite) });
        return;
      }
      if (pathname === "/api/review") {
        const { page } = await pageFromState(root, targetSite, body.slug);
        if (!page.hasDraft) throw new Error("Save a draft before reviewing its sections.");
        const section = page.sections.find((item) => item.id === body.sectionId);
        if (!section) throw new Error("Section changed. Refresh the dashboard and try again.");
        if (!["approved", "rejected", "pending"].includes(body.status)) throw new Error("Review status must be approved, rejected or pending.");
        const metadata = await readJson(resolve(root, META_FILE), { schemaVersion: 1, reviews: {}, variants: {}, publications: {} });
        metadata.reviews ??= {};
        metadata.reviews[body.slug] ??= {};
        metadata.reviews[body.slug][body.sectionId] = { status: body.status, hash: section.hash, updatedAt: new Date().toISOString(), note: String(body.note ?? "").slice(0, 1000) };
        await saveMetadata(root, metadata);
        await respond(200, { ok: true, state: await buildDashboardState(root, targetSite) });
        return;
      }
      if (pathname === "/api/variant") {
        const { page } = await pageFromState(root, targetSite, body.slug);
        if (!page.hasDraft) throw new Error("Save a draft before creating variations.");
        if (!["headline", "section"].includes(body.kind)) throw new Error("Variation type must be headline or section.");
        if (typeof body.text !== "string" || !body.text.trim() || body.text.length > 10_000) throw new Error("Variation text is required and must be under 10 KB.");
        if (body.kind === "section" && !page.sections.some((item) => item.id === body.sectionId)) throw new Error("Choose a current section for this variation.");
        const metadata = await readJson(resolve(root, META_FILE), { schemaVersion: 1, reviews: {}, variants: {}, publications: {} });
        metadata.variants ??= {};
        metadata.variants[body.slug] ??= [];
        metadata.variants[body.slug].push({ id: randomUUID(), kind: body.kind, sectionId: body.kind === "section" ? body.sectionId : null, text: body.text.trim(), createdAt: new Date().toISOString() });
        await saveMetadata(root, metadata);
        await respond(200, { ok: true, state: await buildDashboardState(root, targetSite) });
        return;
      }
      if (pathname === "/api/promote-variant") {
        const { page } = await pageFromState(root, targetSite, body.slug);
        const variant = page.variants.find((item) => item.id === body.id);
        if (!variant) throw new Error("Variation not found.");
        let draft = page.draft;
        draft = variant.kind === "headline" ? replaceHeadline(draft, variant.text) : replaceSection(draft, variant.sectionId, variant.text);
        const destination = await safePath(root, "content-production/content-drafts/" + page.file);
        await withProjectLock(root, () => writeFileAtomic(destination, draft));
        await respond(200, { ok: true, state: await buildDashboardState(root, targetSite) });
        return;
      }
      if (pathname === "/api/publish") {
        const result = await publishPage(root, targetSite, body.slug);
        await respond(200, { ok: true, result, state: await buildDashboardState(root, targetSite) });
        return;
      }
      await respond(404, { error: "Not found.", code: "NOT_FOUND" });
    } catch (error) {
      const status = RUN_STATUSES.includes(error.status) ? error.status : error.code ? "FAILED" : "BLOCKED";
      const httpStatus = status === "FAILED" ? 500 : status === "BLOCKED" && error.code ? 409 : 400;
      await respond(httpStatus, {
        error: redactSensitive(error.message || "Request failed."),
        code: error.code || (status === "FAILED" ? "OPERATION_FAILED" : "INVALID_REQUEST"),
        status,
        runId,
        details: redactSensitive(error.details || null)
      });
    }
  });
}
function parseArgs(argv) {
  const values = {};
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i];
    if (key === "--help" || key === "-h") { values.help = true; continue; }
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
  if (options.help) { console.log(usage()); return; }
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
  main().catch((error) => { console.error("Content dashboard failed [" + (error.code || "OPERATION_FAILED") + "] runId=" + randomUUID() + ": " + redactSensitive(error.message)); process.exitCode = 1; });
}
