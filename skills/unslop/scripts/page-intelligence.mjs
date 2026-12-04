import { createHash } from "node:crypto";

const id = (value) => "I-" + createHash("sha256").update(value).digest("hex").slice(0, 12);
const clean = (value = "") => value.replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();
const attr = (attrs, name) => new RegExp("\\b" + name + "\\s*=\\s*([\"'])(.*?)\\1", "i").exec(attrs)?.[2] || "";

const pageSignals = [
  ["pricing", /\b(pricing|plans?|subscriptions?)\b/i], ["dashboard", /\b(dashboard|admin|workspace|analytics|settings)\b/i],
  ["contact", /\b(contact|book|booking|demo|schedule|request a demo)\b/i], ["about", /\b(about|company|team|careers|our story)\b/i],
  ["docs", /\b(documentation|docs|help center|knowledge base|tutorial)\b/i], ["article", /\b(blog|article|news|guide|journal)\b/i],
  ["case-study", /\b(case study|customer story|testimonial)\b/i], ["commerce", /\b(cart|checkout|shop|product category)\b/i],
  ["auth", /\b(sign in|log in|login|account|onboarding)\b/i], ["portfolio", /\b(portfolio|gallery|work samples)\b/i],
  ["product", /\b(product|feature|solution|service)\b/i], ["search", /\b(search results|search)\b/i]
];

function classifyPage(path, html) {
  const title = clean(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i.exec(html)?.[1]);
  const h1 = clean(/<h1\b[^>]*>([\s\S]*?)<\/h1\s*>/i.exec(html)?.[1]);
  const heading = title + " " + h1;
  const bodyText = clean(html.slice(0, 20000));
  const scores = new Map();
  const evidence = [];
  const add = (type, weight, source, value) => {
    scores.set(type, (scores.get(type) || 0) + weight);
    evidence.push({ type, source, value: String(value).slice(0, 160), weight });
  };
  const route = path.toLowerCase().replace(/\\/g, "/");
  const isRootIndex = route === "/" || route === "index.html" || route === "/index.html";
  for (const [type, pattern] of pageSignals) {
    if (pattern.test(route)) add(type, 0.65, "route", path);
    if (pattern.test(heading)) add(type, 0.45, "title-or-h1", heading);
    if (pattern.test(bodyText.slice(0, 3500))) add(type, 0.2, "visible-source-text", bodyText.slice(0, 3500).match(pattern)?.[0] || "");
  }
  if (/\b(application\/ld\+json)\b/i.test(html)) {
    const jsonld = [...html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
    for (const match of jsonld) {
      try {
        const data = JSON.parse(match[1]);
        const types = (Array.isArray(data) ? data : [data]).map((item) => item["@type"]).flat().join(" ");
        if (/Article|NewsArticle|BlogPosting/i.test(types)) add("article", 0.7, "json-ld", types);
        if (/Product/i.test(types)) add("product", 0.7, "json-ld", types);
        if (/Organization/i.test(types) && !scores.size) add("about", 0.25, "json-ld", types);
      } catch { evidence.push({ source: "json-ld", status: "unparseable" }); }
    }
  }
  if (isRootIndex) add("landing", 0.45, "root-route", path);
  const ranked = [...scores].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const best = ranked[0];
  const confidence = isRootIndex ? 0.78 : best ? Math.min(0.97, 0.35 + best[1] * 0.42) : 0;
  const type = isRootIndex ? "landing" : best && confidence >= 0.52 ? best[0] : "unknown";
  const sections = [];
  const seen = new Set();
  const rawSections = [];
  const stack = [];
  const tagPattern = /<\/?(header|nav|main|footer|section|article|aside|form)\b([^>]*)>/gi;
  for (const tag of html.matchAll(tagPattern)) {
    const closing = /^<\//.test(tag[0]);
    const element = tag[1].toLowerCase();
    if (!closing) stack.push({ element, attrs: tag[2], index: tag.index, contentStart: tag.index + tag[0].length });
    else {
      const index = stack.map((item) => item.element).lastIndexOf(element);
      if (index < 0) continue;
      const [opening] = stack.splice(index, 1);
      rawSections.push({ ...opening, contentEnd: tag.index, end: tag.index + tag[0].length });
    }
  }
  rawSections.sort((a, b) => a.index - b.index);
  for (const match of rawSections) {
    const element = match.element;
    const sectionHtml = html.slice(match.contentStart, match.contentEnd);
    const label = clean(/<h[1-6]\b[^>]*>([\s\S]*?)<\/h[1-6]\s*>/i.exec(sectionHtml)?.[1]) || clean(attr(match.attrs, "aria-label")) || "";
    const key = `${match.index}:${element}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const sectionText = (label + " " + clean(sectionHtml).slice(0, 1000)).toLowerCase();
    let role = element === "header" ? "site-header" : element === "nav" ? "navigation" : element === "footer" ? "site-footer" : "unknown";
    if (!["header", "nav", "footer"].includes(element)) {
      if (element === "main" || element === "article") role = "page-content";
      else if (element === "form") role = "form-contact";
      else if (element === "section" && /<h1\b/i.test(sectionHtml)) role = "hero-intro";
      else if (/hero|welcome|intro|headline/.test(sectionText)) role = "hero-intro";
      else if (/testimonial|trusted by|customer story|case study/.test(sectionText)) role = "social-proof";
      else if (/\b(price|pricing|plan|plans|compare|comparison|subscription|cost)\b/.test(sectionText)) role = "pricing-comparison";
      else if (/faq|frequently asked|question/.test(sectionText)) role = "faq-objections";
      else if (/feature|capabilit|benefit/.test(sectionText)) role = "feature-capability";
      else if (/how it works|process|step [0-9]/.test(sectionText)) role = "process";
      else if (/chart|metric|dashboard|table|analytics/.test(sectionText)) role = "data-module";
      else if (/article|documentation|guide|reference/.test(sectionText)) role = "article-documentation";
    }
    sections.push({ id: id(`${path}:${key}`), role, element, label: label || null, parent: null, _start: match.index, _end: match.end, evidence: { source: "static-html", tag: element, heading: label || null }, confidence: label ? 0.78 : 0.58 });
  }
  const sectionRanges = sections.map((section) => ({ id: section.id, start: section._start, end: section._end }));
  for (let i = 0; i < sections.length; i++) {
    const parent = sections.filter((item, j) => j !== i && item._start < sections[i]._start && item._end > sections[i]._end).sort((a, b) => (a._end - a._start) - (b._end - b._start))[0];
    if (parent) sections[i].parent = parent.id;
  }
  for (const section of sections) { delete section._start; delete section._end; }
  const ctas = [];
  const controlPattern = /<(a|button|input|select|textarea)\b([^>]*)>([\s\S]*?)<\/\1\s*>|<(input|button)\b([^>]*)\/?\s*>/gi;
  for (const match of html.matchAll(controlPattern)) {
    const element = (match[1] || match[4]).toLowerCase();
    const attrs = match[2] || match[5] || "";
    const inner = match[3] || "";
    const href = attr(attrs, "href");
    const label = clean(inner) || attr(attrs, "aria-label") || attr(attrs, "title") || attr(attrs, "value");
    if (element === "a" && !href || element !== "a" && !/button|submit/i.test(attr(attrs, "type") || (element === "button" ? "button" : ""))) continue;
    const form = /<form\b([^>]*)>/i.exec(html.slice(0, match.index))?.[1] || "";
    let destinationStatus = "unknown";
    let destinationEvidence = "Static source cannot verify runtime behavior.";
    if (element === "a" && href) {
      if (/^javascript:/i.test(href)) { destinationStatus = "unsafe-action"; destinationEvidence = "JavaScript URL is not executed."; }
      else if (/^(mailto:|tel:)/i.test(href)) { destinationStatus = "action-scheme"; destinationEvidence = href.split(":")[0] + " destination identified; delivery was not tested."; }
      else if (/^https?:\/\//i.test(href)) { destinationStatus = "external-not-checked"; destinationEvidence = "External destination is recorded but no network request was made."; }
      else if (href.startsWith("#")) { destinationStatus = "same-page-anchor"; destinationEvidence = `Target ${href} ${new RegExp(`\\bid\\s*=\\s*["']${href.slice(1).replace(/[.*+?^${}()|[\\]\\]/g, "\\$&")}["']`, "i").test(html) ? "exists statically" : "was not found statically"}.`; }
      else destinationStatus = "internal-not-resolved";
    } else if (element === "button" || /submit/i.test(attr(attrs, "type"))) {
      destinationStatus = "form-action-not-run";
      destinationEvidence = form ? `Form action ${attr(form, "action") || "(default/current page)"} found; submission NOT_RUN.` : "No enclosing form found statically; handler behavior NOT_RUN.";
    }
    const intent = /buy|purchase|checkout|order/i.test(label) ? "buy" : /book|schedule/i.test(label) ? "book" : /demo/i.test(label) ? "demo" : /sign ?up|start free/i.test(label) ? "sign-up" : /download/i.test(label) ? "download" : /contact|email/i.test(label) ? "contact" : /submit|send/i.test(label) ? "submit" : href ? "navigate" : "other";
    const containingSection = sectionRanges.filter((section) => section.start < match.index && section.end > match.index).sort((a, b) => (a.end - a.start) - (b.end - b.start))[0];
    const visibility = /\bhidden\b|display\s*:\s*none/i.test(attrs) ? "hidden" : /\bdisabled\b/i.test(attrs) ? "disabled" : "unknown";
    ctas.push({ id: id(`${path}:${match.index}:${label}:${href}`), page: path, section: containingSection?.id || null, label: label || null, elementType: element, href: href || null, action: element === "button" ? "event-handler-unknown" : null, role: "unknown", intent, destinationStatus, destinationEvidence, visibility, keyboardAccessible: "unknown", accessibleName: label ? "present-statically" : "missing-statically", targetBehavior: attr(attrs, "target") || "same-context-or-runtime-unknown", focusResult: "NOT_RUN", functionalCheck: { status: "NOT_RUN", outcome: "No browser interaction was performed." }, confidence: label ? 0.72 : 0.4, manualOverride: null });
  }
  const alternatives = ranked.filter(([candidate]) => candidate !== type).slice(0, 3).map(([candidate, score]) => ({ type: candidate, confidence: Math.min(0.95, 0.35 + score * 0.42), evidence: evidence.filter((item) => item.type === candidate) }));
  return { route: path, type, confidence, evidence: evidence.filter((item) => !item.type || item.type === type), alternatives, unknowns: type === "unknown" ? ["Static route and content signals did not support a confident page type."] : ["Rendered layout, runtime state, authentication and behavior were not inspected."], manualOverride: null, sections, ctas };
}

export function analyzePages(pages, { routes = [] } = {}) {
  const routeSet = new Set(routes.map((route) => route.replace(/\/$/, "") || "/"));
  const routeTemplateMatches = (route, pathname) => {
    if (routeSet.has(pathname)) return true;
    const segments = route.split("/").filter(Boolean);
    let pattern = "^";
    for (const segment of segments) {
      if (/^:[^/]+\?$/.test(segment)) pattern += "(?:/[^/]+)?";
      else if (/^:[^/]+\*$/.test(segment)) pattern += "/.+";
      else if (/^:[^/]+$/.test(segment)) pattern += "/[^/]+";
      else pattern += "/" + segment.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    }
    return new RegExp(pattern + "/?$").test(pathname);
  };
  const results = pages.map(({ path, html }) => classifyPage(path, html));
  for (const page of results) for (const cta of page.ctas) {
    if (cta.destinationStatus === "internal-not-resolved" && cta.href && !cta.href.startsWith("//")) {
      const sourcePath = page.route.replace(/\\/g, "/");
      const basePath = sourcePath.startsWith("/") ? sourcePath : "/" + sourcePath;
      const target = new URL(cta.href, "https://unslop.invalid" + (basePath.endsWith("/") ? basePath : basePath || "/"));
      const normalized = target.pathname.replace(/\/$/, "") || "/";
      const found = [...routeSet].some((route) => routeTemplateMatches(route, normalized));
      cta.destinationStatus = found ? "internal-route-found" : "internal-route-unknown";
      cta.destinationEvidence = found ? `Route ${normalized} matches a static route inventory entry; interaction NOT_RUN.` : `Route ${normalized} was not in the discovered inventory; route coverage may be incomplete.`;
    }
  }
  const nodes = results.map((page) => ({ route: page.route, type: page.type, confidence: page.confidence }));
  const edges = results.flatMap((page) => page.ctas.filter((cta) => cta.destinationStatus === "internal-route-found").map((cta) => ({ from: page.route, to: new URL(cta.href, "https://unslop.invalid").pathname, ctaId: cta.id, label: cta.label, verification: "destination-known-functionality-NOT_RUN" })));
  const outgoing = new Set(edges.map((edge) => edge.from));
  const terminals = nodes.filter((node) => !outgoing.has(node.route)).map((node) => ({ route: node.route, status: "unknown-terminal", reason: "Static links do not establish whether this is an intentional terminal page." }));
  return { status: "PARTIAL", pages: results, journey: { nodes, edges, terminals, deadEnds: [], note: "Static graph only. No CTA is declared functional and no non-destructive browser flow was run." } };
}
