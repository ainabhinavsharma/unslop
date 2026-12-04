import { createHash, randomUUID } from "node:crypto";
import { readdir, readFile, stat } from "node:fs/promises";
import { extname, relative, resolve, sep } from "node:path";
import { analyzePages } from "./page-intelligence.mjs";

export const AUDIT_SCHEMA_VERSION = 1;
const MAX_FILES = 10_000;
const MAX_FILE_BYTES = 2_000_000;
const DEFAULT_TOTAL_BYTES = 50_000_000;
const DEFAULT_DURATION_MS = 30_000;
const SKIP_DIRS = new Set([".git", "node_modules", ".next", ".nuxt", ".svelte-kit", "dist", "build", "coverage", ".unslop"]);
const SOURCE_EXTENSIONS = new Set([".js", ".jsx", ".mjs", ".cjs", ".ts", ".tsx", ".vue", ".svelte", ".html", ".css", ".scss", ".md", ".mdx", ".json"]);
const BUZZWORDS = ["seamless", "revolutionize", "revolutionary", "supercharge", "unlock", "game-changing", "cutting-edge", "next-generation"];

const sha = (value) => createHash("sha256").update(value).digest("hex");
const lineAt = (text, index) => text.slice(0, index).split(/\r?\n/).length;

async function walk(root) {
  const files = [];
  const skipped = [];
  const excludedDirectories = [];
  const visit = async (directory) => {
    if (files.length >= MAX_FILES) { skipped.push({ path: relative(root, directory), reason: "file budget reached" }); return; }
    let entries;
    try { entries = await readdir(directory, { withFileTypes: true }); }
    catch (error) { skipped.push({ path: relative(root, directory), reason: "directory read failed: " + error.code }); return; }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const absolute = resolve(directory, entry.name);
      const rel = relative(root, absolute).split(sep).join("/");
      if (entry.isSymbolicLink()) { skipped.push({ path: rel, reason: "symbolic link not followed" }); continue; }
      if (entry.isDirectory()) {
        if (SKIP_DIRS.has(entry.name)) excludedDirectories.push({ path: rel, reason: "dependency, generated or local runtime directory excluded by policy" });
        else await visit(absolute);
      } else if (entry.isFile()) files.push({ absolute, path: rel, extension: extname(entry.name).toLowerCase() });
      if (files.length >= MAX_FILES) break;
    }
  };
  await visit(root);
  return { files, skipped, excludedDirectories };
}

function detectFramework(files, contentByPath) {
  const packageJson = contentByPath.get("package.json");
  const dependencies = {};
  try {
    const parsed = JSON.parse(packageJson || "{}");
    Object.assign(dependencies, parsed.dependencies, parsed.devDependencies);
  } catch {}
  const frameworks = [];
  for (const [name, framework] of [["next", "Next.js"], ["react", "React"], ["vue", "Vue"], ["svelte", "Svelte"], ["@angular/core", "Angular"], ["vite", "Vite"]]) {
    if (dependencies[name]) frameworks.push({ name: framework, version: dependencies[name], evidence: "package.json" });
  }
  if (files.some((file) => /(^|\/)next\.config\./.test(file.path)) && !frameworks.some((item) => item.name === "Next.js")) frameworks.push({ name: "Next.js", version: null, evidence: "next.config file" });
  if (!frameworks.length && files.some((file) => file.extension === ".html")) frameworks.push({ name: "Static HTML", version: null, evidence: "HTML files discovered" });
  return frameworks;
}

function createFinding({ ruleId, category, severity = "low", confidence = 0.65, title, explanation, whyItMatters, path, line = 1, evidence, correction, alternative, risk, detectedBy }) {
  const stable = [ruleId, path || "project", line, evidence || title].join("\n");
  return {
    id: "F-" + sha(stable).slice(0, 12),
    ruleId,
    ruleVersion: 1,
    category,
    subcategory: ruleId.split(".")[1] || "general",
    severity,
    confidence,
    title,
    explanation,
    whyItMatters,
    evidence: { kind: "source", path: path || ".", lineStart: line, lineEnd: line, excerpt: String(evidence || "").slice(0, 280) },
    detection: { method: "deterministic static scan", reproducible: true, ruleId, version: 1, detectedBy },
    correction,
    alternative,
    risk,
    autoRemediationSafe: false,
    correction: correction || "Review this signal in its source context before deciding whether to change it.",
    alternative: alternative || "Keep the current implementation when it is intentional and fits the product context.",
    risk: risk || "Changing this without product and regression context may remove an intentional decision.",
    priority: { severityWeight: { critical: 5, high: 4, medium: 3, low: 2, info: 1 }[severity] || 1, confidence, affectedFiles: 1, reachability: "static source; rendered reachability not tested", estimatedEffort: "human review required" },
    status: "OBSERVED",
    artifact: null
  };
}

function staticHtmlChecks(file, text, findings) {
  const html = file.path.endsWith(".html") || /<html\b/i.test(text);
  if (!html) return;
  const title = /<title\b[^>]*>([\s\S]*?)<\/title\s*>/i.exec(text);
  if (!title || !title[1].trim()) findings.push(createFinding({
    ruleId: "seo.missing-title", category: "seo", severity: "medium", confidence: 0.99,
    title: "Static HTML has no document title", explanation: "No non-empty <title> was found in this source file.",
    whyItMatters: "Search previews, browser tabs and assistive technology context depend on a meaningful page title.",
    path: file.path, line: 1, evidence: "<title> not found", detectedBy: "html-title"
  }));
  if (!/<meta\b(?=[^>]*\bname\s*=\s*["']description["'])[^>]*\bcontent\s*=\s*["'][^"']+/i.test(text)) findings.push(createFinding({
    ruleId: "seo.missing-description", category: "seo", severity: "low", confidence: 0.85,
    title: "Static HTML has no description metadata", explanation: "No non-empty meta description was found.",
    whyItMatters: "A concise description can help people understand the page from search previews.",
    path: file.path, line: 1, evidence: "meta[name=description] not found", detectedBy: "html-description"
  }));
  const headingMatches = [...text.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1\s*>/gi)];
  const headingLevels = headingMatches.map((match) => Number(match[1]));
  if (headingLevels.filter((level) => level === 1).length > 1) findings.push(createFinding({
    ruleId: "markup.multiple-h1", category: "markup", severity: "low", confidence: 0.88,
    title: "Static page has multiple level-one headings", explanation: "More than one <h1> appears in this HTML source.",
    whyItMatters: "A clear main heading helps establish page structure for readers and assistive technology.",
    path: file.path, line: lineAt(text, headingMatches[1].index), evidence: headingMatches.slice(0, 2).map((item) => item[0]).join(" | "), detectedBy: "html-heading-scan"
  }));
  for (let index = 1; index < headingLevels.length; index++) {
    if (headingLevels[index] > headingLevels[index - 1] + 1) findings.push(createFinding({
      ruleId: "markup.heading-skip", category: "accessibility", severity: "low", confidence: 0.75,
      title: "Heading hierarchy skips a level", explanation: "A heading level jumps from h" + headingLevels[index - 1] + " to h" + headingLevels[index] + ".",
      whyItMatters: "A predictable heading outline supports navigation and comprehension.",
      path: file.path, line: lineAt(text, headingMatches[index].index), evidence: headingMatches[index][0], detectedBy: "html-heading-scan"
    }));
  }
  for (const match of text.matchAll(/<img\b([^>]*)>/gi)) {
    if (!/\balt\s*=/.test(match[1])) findings.push(createFinding({
      ruleId: "markup.image-alt-missing", category: "accessibility", severity: "medium", confidence: 0.99,
      title: "Image has no alt attribute", explanation: "The image element has no alt attribute; decorative images should use alt=\"\".",
      whyItMatters: "Without an alt attribute, screen readers may announce an unhelpful filename or URL.",
      path: file.path, line: lineAt(text, match.index), evidence: match[0], detectedBy: "html-image-scan"
    }));
  }
  for (const match of text.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button\s*>/gi)) {
    const attrs = match[1];
    const content = match[2].replace(/<[^>]+>/g, " ").trim();
    if (!content && !/\baria-label\s*=\s*["'][^"']+/i.test(attrs) && !/\btitle\s*=\s*["'][^"']+/i.test(attrs)) findings.push(createFinding({
      ruleId: "markup.button-name-missing", category: "accessibility", severity: "medium", confidence: 0.93,
      title: "Button has no detectable accessible name", explanation: "This static button has no text, aria-label or title in its source.",
      whyItMatters: "A control without a name is difficult or impossible to operate with assistive technology.",
      path: file.path, line: lineAt(text, match.index), evidence: match[0], detectedBy: "html-control-scan"
    }));
  }
  for (const match of text.matchAll(/<(?:input|select|textarea)\b([^>]*)>/gi)) {
    const attrs = match[1];
    if (/\btype\s*=\s*["']hidden["']/i.test(attrs)) continue;
    if (!/\baria-label\s*=|\btitle\s*=/.test(attrs)) {
      const id = /\bid\s*=\s*["']([^"']+)/i.exec(attrs)?.[1];
      const matchingLabel = id && new RegExp("<label\\b[^>]*\\bfor\\s*=\\s*([\"'])" + id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\1", "i").test(text);
      if (!matchingLabel) findings.push(createFinding({
        ruleId: "markup.form-control-label", category: "accessibility", severity: "medium", confidence: 0.8,
        title: "Form control has no statically associated label", explanation: "No aria-label, title or matching label-for attribute was found in this file.",
        whyItMatters: "People need a programmatic name to understand what a field collects.",
        path: file.path, line: lineAt(text, match.index), evidence: match[0], correction: "Add a visible label associated with the control, or a concise accessible name where a visible label is not appropriate.",
        alternative: "A wrapping <label> or framework-provided association may be valid and needs DOM verification.", risk: "A static scan can miss labels generated or associated by runtime code.", detectedBy: "html-form-control-scan"
      }));
    }
  }
}

export async function auditProject(rootPath, { maxFiles = MAX_FILES, maxBytes = DEFAULT_TOTAL_BYTES, maxDurationMs = DEFAULT_DURATION_MS } = {}) {
  const root = resolve(rootPath);
  const startedAt = new Date().toISOString();
  const discovery = await walk(root);
  const supportedFiles = discovery.files.filter((file) => SOURCE_EXTENSIONS.has(file.extension));
  const candidates = supportedFiles.slice(0, maxFiles);
  const budgetSkipped = supportedFiles.slice(candidates.length).map((file) => ({ path: file.path, reason: "max-files budget reached" }));
  const excludedFiles = discovery.files.filter((file) => !SOURCE_EXTENSIONS.has(file.extension)).map((file) => ({ path: file.path, reason: "file type is outside deterministic source scan scope" }));
  const skippedTargets = [...discovery.skipped, ...budgetSkipped];
  const contentByPath = new Map();
  const scanErrors = [];
  let scannedBytes = 0;
  for (const file of candidates) {
    try {
      if (Date.now() - Date.parse(startedAt) > maxDurationMs) { scanErrors.push({ path: file.path, status: "SKIPPED", reason: "audit time budget reached" }); continue; }
      const info = await stat(file.absolute);
      if (info.size > MAX_FILE_BYTES) { scanErrors.push({ path: file.path, status: "SKIPPED", reason: "file exceeds 2 MB scan limit" }); continue; }
      if (scannedBytes + info.size > maxBytes) { scanErrors.push({ path: file.path, status: "SKIPPED", reason: "audit byte budget reached" }); continue; }
      const bytes = await readFile(file.absolute);
      scannedBytes += bytes.byteLength;
      contentByPath.set(file.path, bytes.toString("utf8"));
    } catch (error) { scanErrors.push({ path: file.path, status: "FAILED", reason: error.code || "read error" }); }
  }
  const findings = [];
  const tokenInventory = { colors: {}, fontFamilies: {}, fontSizes: {}, spacing: {}, radii: {}, shadows: {}, motion: {} };
  const titleOccurrences = new Map();
  const h1Occurrences = new Map();
  const routeInventory = new Set();
  const buildScripts = {};
  for (const file of candidates) {
    const text = contentByPath.get(file.path);
    if (text === undefined) continue;
    const lines = text.split(/\r?\n/);
    lines.forEach((line, index) => {
      if (/\b(TODO|FIXME|lorem ipsum|write (?:your|a) (?:headline|copy)|coming soon|placeholder text)\b/i.test(line)) findings.push(createFinding({
        ruleId: "content.placeholder", category: "content", severity: "medium", confidence: 0.82,
        title: "Placeholder or unfinished text is present", explanation: "This line contains wording commonly used as a temporary placeholder.",
        whyItMatters: "Unfinished content can mislead visitors or make a page appear incomplete.",
        path: file.path, line: index + 1, evidence: line.trim(), correction: "Replace it with verified product-specific content or remove the unfinished section.",
        alternative: "If the text is an intentional example, label the example clearly.", risk: "Changing copy may alter meaning; review with the content owner.", detectedBy: "placeholder-patterns"
      }));
      for (const word of BUZZWORDS) {
        const match = new RegExp("\\b" + word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b", "i").exec(line);
        if (match) findings.push(createFinding({
          ruleId: "content.generic-buzzword", category: "content", severity: "low", confidence: 0.58,
          title: "Generic marketing language may need specificity", explanation: "The copy uses the phrase “" + match[0] + "”, which can be vague without a concrete explanation.",
          whyItMatters: "Specific language helps people understand the actual product or outcome.",
          path: file.path, line: index + 1, evidence: line.trim(), correction: "Describe the verified capability, audience or outcome in concrete terms.",
          alternative: "Keep the phrase when it is an intentional brand expression and supported by nearby detail.", risk: "Removing a phrase may change brand voice.", detectedBy: "copy-phrase-catalog"
        }));
      }
      if (/\b(?:\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?\s*%?)\s*(?:customers|users|teams|faster|growth|revenue|uptime|savings|hours?)\b/i.test(line)) findings.push(createFinding({
        ruleId: "content.numeric-claim-review", category: "content", severity: "medium", confidence: 0.67,
        title: "Numeric outcome or scale claim needs evidence review", explanation: "A numeric customer, performance or outcome statement was found; this scan cannot verify its source.",
        whyItMatters: "Unsupported metrics can create trust and compliance risks.",
        path: file.path, line: index + 1, evidence: line.trim(), correction: "Link the claim to approved evidence or qualify/remove it.",
        alternative: "If already verified in an evidence ledger, add a visible reference.", risk: "Removing a supported claim can weaken useful proof.", detectedBy: "numeric-claim-pattern"
      }));
      const colorRegex = /(?:#[0-9a-f]{3,8}\b|\b(?:rgb|hsl)a?\([^)]*\))/gi;
      for (const value of line.match(colorRegex) || []) tokenInventory.colors[value.toLowerCase()] = (tokenInventory.colors[value.toLowerCase()] || 0) + 1;
      const spacingRegex = /(?:^|[:\s])(-?\d+(?:\.\d+)?(?:px|rem|em|vh|vw))\b/gi;
      for (const value of line.matchAll(spacingRegex)) tokenInventory.spacing[value[1].toLowerCase()] = (tokenInventory.spacing[value[1].toLowerCase()] || 0) + 1;
      const tokenMatchers = [
        ["fontFamilies", /font-family\s*:\s*([^;}{]+)/gi],
        ["fontSizes", /font-size\s*:\s*([^;}{]+)/gi],
        ["radii", /border-radius\s*:\s*([^;}{]+)/gi],
        ["shadows", /box-shadow\s*:\s*([^;}{]+)/gi],
        ["motion", /(?:transition|animation(?:-duration|-timing-function)?)\s*:\s*([^;}{]+)/gi]
      ];
      for (const [bucket, matcher] of tokenMatchers) for (const match of line.matchAll(matcher)) {
        const value = match[1].trim().replace(/\s+/g, " ").slice(0, 100);
        tokenInventory[bucket][value] = (tokenInventory[bucket][value] || 0) + 1;
      }
      for (const match of line.matchAll(/@media\s*\((?:min|max)-width\s*:\s*([^)]+)\)/gi)) tokenInventory.spacing["breakpoint:" + match[1].trim()] = (tokenInventory.spacing["breakpoint:" + match[1].trim()] || 0) + 1;
      if (/\bborder-radius\s*:\s*9999px\b/i.test(line)) findings.push(createFinding({
        ruleId: "design.extreme-pill-radius", category: "design-system", severity: "info", confidence: 0.45,
        title: "An extreme pill radius is used", explanation: "A 9999px radius was found; it may be intentional, but the scan cannot determine whether the component should be pill-shaped.",
        whyItMatters: "Using one radius for every control and surface can make hierarchy feel repetitive.",
        path: file.path, line: index + 1, evidence: line.trim(), correction: "Compare the radius with the component's size and the project's radius scale.",
        alternative: "Keep the value for a deliberately pill-shaped badge or control.", risk: "Reducing it may conflict with established brand treatment.", detectedBy: "radius-token-signal"
      }));
      for (const match of line.matchAll(/(?:margin|padding|gap|width|height)\s*:\s*(-?\d+(?:\.\d+)?px)/gi)) {
        const value = Number.parseFloat(match[1]);
        if (value % 4 !== 0 && value !== 0) findings.push(createFinding({
          ruleId: "design.one-off-spacing-signal", category: "design-system", severity: "info", confidence: 0.42,
          title: "Spacing value falls outside a 4 px rhythm", explanation: "A non-multiple spacing value was found; it may be intentional and is not automatically considered a defect.",
          whyItMatters: "A consistent scale can make repeated layouts feel more coherent.",
          path: file.path, line: index + 1, evidence: match[0].trim(), correction: "Compare this value with the project's established spacing tokens before changing it.",
          alternative: "Retain it when it is required for optical alignment or a documented design token.", risk: "Forcing a scale can harm alignment or responsive behavior.", detectedBy: "spacing-token-signal"
        }));
      }
      const classMatch = /\bclass(?:Name)?\s*=\s*["']([^"']+)["']/.exec(line);
      if (classMatch) {
        const key = classMatch[1].trim().split(/\s+/).sort().join(" ");
        if (key.length > 20) {
          const rows = titleOccurrences.get(key) || [];
          rows.push({ file, line: index + 1, text: classMatch[1] });
          titleOccurrences.set(key, rows);
        }
      }
    });
    staticHtmlChecks(file, text, findings);
    if (file.extension === ".html" || /<html\b/i.test(text)) for (const match of text.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1\s*>/gi)) {
      const title = match[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
      if (!title) continue;
      const records = h1Occurrences.get(title) || [];
      records.push({ file, line: lineAt(text, match.index), source: match[0] });
      h1Occurrences.set(title, records);
    }
  }
  for (const [title, rows] of h1Occurrences) if (rows.length > 1 && new Set(rows.map((row) => row.file.path)).size > 1) findings.push(createFinding({
    ruleId: "content.duplicate-page-heading", category: "content", severity: "info", confidence: 0.52,
    title: "The same main heading appears on multiple static pages", explanation: "Identical h1 text appears in " + rows.length + " source locations; shared branding or a repeated template may explain it.",
    whyItMatters: "Distinct pages usually benefit from headings that make their purpose clear.",
    path: rows[0].file.path, line: rows[0].line, evidence: rows.map((row) => row.file.path + ": " + row.source).join(" | ").slice(0, 280),
    correction: "Check whether each page has a distinct purpose and use a page-specific heading where appropriate.",
    alternative: "Keep repeated text if it is a shared view, language variant or intentionally identical page title.", risk: "Changing headings can weaken a required campaign or brand phrase.", detectedBy: "duplicate-static-h1"
  }));
  for (const [key, rows] of titleOccurrences) {
    if (rows.length < 4 || new Set(rows.map((row) => row.file.path)).size < 2) continue;
    findings.push(createFinding({
      ruleId: "source.repeated-class-combination", category: "source-code", severity: "info", confidence: 0.5,
      title: "The same long class combination is repeated across files", explanation: "A class list appears at least four times across multiple files; this may be a shared pattern or duplicated implementation.",
      whyItMatters: "Repeated patterns may benefit from a shared component, but repetition can also be intentional.",
      path: rows[0].file.path, line: rows[0].line, evidence: key.slice(0, 250), correction: "Review whether the repeated structure should be a shared component or tokenized pattern.",
      alternative: "Keep repeated markup when abstraction would make the code harder to understand.", risk: "Refactoring can change behavior; do not consolidate without tests.", detectedBy: "repeated-class-frequency"
    }));
  }
  const packageText = contentByPath.get("package.json");
  if (packageText) {
    try { Object.assign(buildScripts, JSON.parse(packageText).scripts || {}); }
    catch { scanErrors.push({ path: "package.json", status: "FAILED", reason: "invalid JSON" }); }
  }
  const frameworks = detectFramework(candidates, contentByPath);
  for (const file of candidates) {
    const text = contentByPath.get(file.path) || "";
    const svelteRoute = /^(?:src\/)?routes(?:\/(.*))?\/\+page\.(?:svelte|js|ts)$/.exec(file.path);
    if (svelteRoute) {
      const route = (svelteRoute[1] || "").split("/").filter((segment) => segment && !/^\(.*\)$/.test(segment)).map((segment) => segment.replace(/^\[\.\.\.([^\]]+)\]$/, ":$1*").replace(/^\[\[([^\]]+)\]\]$/, ":$1?").replace(/^\[([^\]]+)\]$/, ":$1"));
      routeInventory.add("/" + route.join("/"));
    }
    const nuxtRoute = /^(?:src\/)?pages\/(.+)\.vue$/.exec(file.path);
    if (nuxtRoute) {
      const route = nuxtRoute[1].split("/").filter((segment) => segment && segment !== "index").map((segment) => segment.replace(/^\[\.\.\.([^\]]+)\]$/, ":$1*").replace(/^\[\[([^\]]+)\]\]$/, ":$1?").replace(/^\[([^\]]+)\]$/, ":$1"));
      routeInventory.add("/" + route.join("/"));
    }
    if (/(?:src\/app|app)\/.*\/page\.(?:js|jsx|ts|tsx)$/.test(file.path)) routeInventory.add("/" + file.path.replace(/^(?:src\/)?app\//, "").replace(/\/page\.[^.]+$/, "").replace(/\[[^/]+\]/g, ":param"));
    if (/(?:src\/pages|pages)\/.+\.(?:js|jsx|ts|tsx)$/.test(file.path) && !/\/_(?:app|document)\./.test(file.path)) routeInventory.add("/" + file.path.replace(/^(?:src\/)?pages\//, "").replace(/\.(?:js|jsx|ts|tsx)$/, "").replace(/index$/, "").replace(/\[\.\.\.([^\]]+)\]/g, ":$1*").replace(/\[([^\]]+)\]/g, ":$1"));
    if (file.extension === ".html") {
      const staticRoute = "/" + file.path.replace(/^\/+/, "");
      routeInventory.add(staticRoute);
      if (/^index\.html$/i.test(file.path)) routeInventory.add("/");
      else if (/\/index\.html$/i.test(file.path)) routeInventory.add(staticRoute.slice(0, -"index.html".length));
      for (const match of text.matchAll(/<a\b[^>]*\bhref\s*=\s*["']([^"'#]+)["']/gi)) {
        const href = match[1];
        if (href.startsWith("/") && !href.startsWith("//")) routeInventory.add(href);
      }
    }
  }
  const categories = ["source-code", "design-system", "content", "markup", "rendered-visual", "interaction", "technical", "seo", "accessibility"];
  const pageInputs = candidates.filter((file) => file.extension === ".html" && contentByPath.has(file.path)).map((file) => ({ path: file.path, html: contentByPath.get(file.path) }));
  const pageIntelligence = analyzePages(pageInputs, { routes: [...routeInventory] });
  const categoryStatus = Object.fromEntries(categories.map((category) => [category, {
    status: ["rendered-visual", "interaction"].includes(category) || candidates.length === 0 ? "NOT_RUN" : scanErrors.length || skippedTargets.length ? "PARTIAL" : "PASS",
    inspectedFiles: candidates.length,
    failedFiles: scanErrors.filter((item) => item.status === "FAILED").length,
    skippedTargets: [...skippedTargets, ...scanErrors.filter((item) => item.status === "SKIPPED")]
  }]));
  const now = new Date().toISOString();
  const orderedFindings = findings.sort((a, b) => a.category.localeCompare(b.category) || a.evidence.path.localeCompare(b.evidence.path) || a.evidence.lineStart - b.evidence.lineStart || a.ruleId.localeCompare(b.ruleId));
  const report = {
    schemaVersion: AUDIT_SCHEMA_VERSION,
    run: { runId: "audit-" + randomUUID(), status: "PARTIAL", startedAt, finishedAt: now, durationMs: Math.max(0, Date.parse(now) - Date.parse(startedAt)) },
    project: { root, frameworks, buildScripts, filesDiscovered: discovery.files.length, filesInspected: contentByPath.size, excludedFiles, excludedDirectories: discovery.excludedDirectories, routeInventory: [...routeInventory].sort() },
    pageIntelligence,
    coverage: { status: "PARTIAL", categories: categoryStatus, files: { expected: supportedFiles.length, inspected: contentByPath.size, failed: scanErrors.filter((item) => item.status === "FAILED").length, skipped: [...skippedTargets, ...scanErrors.filter((item) => item.status === "SKIPPED")] } },
    designTokens: tokenInventory,
    findings: orderedFindings,
    summary: { findings: orderedFindings.length, bySeverity: Object.fromEntries(["critical", "high", "medium", "low", "info"].map((severity) => [severity, orderedFindings.filter((finding) => finding.severity === severity).length])), byCategory: Object.fromEntries(categories.map((category) => [category, orderedFindings.filter((finding) => finding.category === category).length])) },
    limitations: ["Static patterns are review signals and do not establish AI authorship or design quality.", "Rendered visuals, interaction flows, computed styles, browser console and responsive behavior were not inspected by this deterministic command.", "Dynamic/authenticated routes and runtime-only content may be missing; route inventory is incomplete.", "This command discovers but does not execute project build or test scripts."],
    nextActions: ["Review findings and dismiss false positives with a documented reason.", "Use the configured browser workflow to inspect routes, visuals and interactions.", "Add route parameters and protected pages only when authorized."],
    errors: scanErrors
  };
  return report;
}

export function renderAuditMarkdown(report) {
  const rows = report.findings.map((finding) => `| ${finding.severity} | ${finding.category} | ${finding.title.replace(/\|/g, "\\|")} | \`${finding.evidence.path}:${finding.evidence.lineStart}\` | ${Math.round(finding.confidence * 100)}% |`).join("\n");
  return [
    "# Unslop project audit",
    "",
    `- **Status:** ${report.run.status}`,
    `- **Run ID:** ${report.run.runId}`,
    `- **Files:** ${report.project.filesInspected}/${report.project.filesDiscovered} inspected`,
    `- **Routes discovered:** ${report.project.routeInventory.length}`,
    `- **Static pages classified:** ${report.pageIntelligence.pages.length}`,
    `- **Pages unknown:** ${report.pageIntelligence.pages.filter((page) => page.type === "unknown").length}`,
    `- **CTAs found:** ${report.pageIntelligence.pages.reduce((count, page) => count + page.ctas.length, 0)} (functionality is not inferred from source alone)`,
    `- **Findings:** ${report.summary.findings}`,
    "",
    "## Category coverage",
    "",
    "| Category | Status | Files inspected |",
    "|---|---:|---:|",
    ...Object.entries(report.coverage.categories).map(([name, value]) => `| ${name} | ${value.status} | ${value.inspectedFiles} |`),
    "",
    "## Findings",
    "",
    "| Severity | Category | Finding | Evidence | Confidence |",
    "|---|---|---|---|---:|",
    rows || "| — | — | No static findings | — | — |",
    "",
    "## Limits and next steps",
    "",
    ...report.limitations.map((item) => `- ${item}`),
    ...report.nextActions.map((item) => `- ${item}`),
    ""
  ].join("\n");
}
