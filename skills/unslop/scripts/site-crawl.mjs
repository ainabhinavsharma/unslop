#!/usr/bin/env node
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { isIP } from "node:net";
import { lookup } from "node:dns/promises";

const USER_AGENT = "UnslopWebsiteIntelligence/1.0";
const DEFAULTS = { maxPages: 30, delay: 1000, timeout: 15000, maxBytes: 2_000_000, maxRedirects: 5 };

export function normalizeUrl(value, base) {
  let url;
  try { url = new URL(value, base); } catch { return null; }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (url.username || url.password) return null;
  url.hash = "";
  url.hostname = url.hostname.toLowerCase();
  if (url.pathname !== "/") url.pathname = url.pathname.replace(/\/{2,}/g, "/");
  return url;
}

function ipv4Number(address) {
  return address.split(".").reduce((value, part) => ((value << 8) | Number(part)) >>> 0, 0);
}

export function isPublicIpAddress(address) {
  const version = isIP(address);
  if (version === 4) {
    const n = ipv4Number(address);
    const first = n >>> 24;
    const second = (n >>> 16) & 255;
    const third = (n >>> 8) & 255;
    if (first === 0 || first === 10 || first === 127 || first >= 224) return false;
    if (first === 100 && second >= 64 && second <= 127) return false;
    if (first === 169 && second === 254) return false;
    if (first === 172 && second >= 16 && second <= 31) return false;
    if (first === 192 && (second === 0 || second === 168)) return false;
    if (first === 198 && (second === 18 || second === 19 || (second === 51 && third === 100))) return false;
    if (first === 203 && second === 0 && third === 113) return false;
    return first !== 255;
  }
  if (version === 6) {
    const ip = address.toLowerCase().split("%")[0];
    if (ip === "::" || ip === "::1") return false;
    if (/^(fc|fd|fe[89ab]|ff)/.test(ip) || ip.startsWith("2001:db8:")) return false;
    if (ip.startsWith("::ffff:")) {
      const mapped = ip.slice(7);
      if (isIP(mapped) === 4) return isPublicIpAddress(mapped);
    }
    return true;
  }
  return false;
}

async function assertPublicHost(url, allowPrivate) {
  if (allowPrivate) return;
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) {
    throw new Error("Local and private hosts are blocked by default. Use --allow-private only for a site you own or are authorized to inspect.");
  }
  if (isIP(host)) {
    if (!isPublicIpAddress(host)) throw new Error("Private or reserved IP addresses are blocked: " + host);
    return;
  }
  const records = await lookup(host, { all: true, verbatim: true });
  if (!records.length || records.some((record) => !isPublicIpAddress(record.address))) {
    throw new Error("The host resolves to a private, reserved or non-public address: " + host);
  }
}

function entity(code) {
  return code>0 && code<=0x10ffff && !(code>=0xd800 && code<=0xdfff) ? String.fromCodePoint(code) : "\ufffd";
}
function decodeEntities(value) {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, n) => entity(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => entity(parseInt(n, 16)));
}

function attr(attrs, name) {
  const escaped = name.replace(/[.*+?^{}()|[\]\\$]/g, "\\$&");
  const match = new RegExp("(?:^|\\s)" + escaped + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))", "i").exec(attrs);
  return match ? decodeEntities(match[1] ?? match[2] ?? match[3] ?? "") : null;
}

function textContent(html) {
  return decodeEntities(html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|svg|template|iframe|nav|footer|header)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " "))
    .trim();
}

export function extractPageData(html, pageUrl) {
  const titleMatch = /<title\b[^>]*>([\s\S]*?)<\/title\s*>/i.exec(html);
  const metas = [...html.matchAll(/<meta\b([^>]*)>/gi)].map((match) => ({
    name: attr(match[1], "name"), content: attr(match[1], "content")
  }));
  const description = metas.find((meta) => meta.name?.toLowerCase() === "description")?.content ?? "";
  const canonicalTag = [...html.matchAll(/<link\b([^>]*)>/gi)].map((match) => match[1])
    .find((attrs) => (attr(attrs, "rel") ?? "").toLowerCase().split(/\s+/).includes("canonical"));
  const canonical = canonicalTag ? attr(canonicalTag, "href") : null;
  const mainMatch = /<(main|article)\b[^>]*>([\s\S]*?)<\/\1\s*>/i.exec(html);
  const contentHtml = mainMatch ? mainMatch[2] : (/<body\b[^>]*>([\s\S]*?)<\/body\s*>/i.exec(html)?.[1] ?? html);
  const content = textContent(contentHtml);
  const headings = [];
  for(const match of contentHtml.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1\s*>/gi)){
    const text=textContent(match[2]);
    if(text) headings.push({level:Number(match[1]),text});
  }
  const links = [];
  const navigable=html.replace(/<!--[\s\S]*?-->|<(script|style|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi," ");
  for (const match of navigable.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi)) {
    const href = attr(match[1], "href");
    if (!href) continue;
    const url = normalizeUrl(href, pageUrl);
    if (url) links.push({ url: url.href, text: textContent(match[2]).slice(0, 180) });
  }
  const images = [];
  for (const match of contentHtml.matchAll(/<img\b([^>]*)>/gi)) {
    const alt = attr(match[1], "alt");
    images.push({ src: attr(match[1], "src") ?? "", alt, hasAlt: alt !== null });
  }
  const jsonLdTypes = [];
  for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
    if ((attr(match[1], "type") ?? "").toLowerCase() !== "application/ld+json") continue;
    try {
      const data = JSON.parse(match[2]);
      const addType = (item) => {
        if (!item || typeof item !== "object") return;
        const types = item["@type"];
        for (const value of Array.isArray(types) ? types : types ? [types] : []) if (typeof value === "string") jsonLdTypes.push(value);
        if (Array.isArray(item["@graph"])) item["@graph"].forEach(addType);
      };
      (Array.isArray(data) ? data : [data]).forEach(addType);
    } catch {}
  }
  const ctas = [];
  const ctaPattern = /\b(demo|trial|contact|book|buy|start|sign up|talk to|request|subscribe|get started|pricing)\b/i;
  for (const match of contentHtml.matchAll(/<(a|button)\b([^>]*)>([\s\S]*?)<\/\1\s*>/gi)) {
    const label = textContent(match[3]);
    if (label && ctaPattern.test(label)) ctas.push(label.slice(0, 120));
  }
  const wordCount = content ? content.split(/\s+/).filter(Boolean).length : 0;
  return {
    title: titleMatch ? textContent(titleMatch[1]) : "",
    description,
    canonical: canonical ? normalizeUrl(canonical, pageUrl)?.href ?? canonical : "",
    h1: headings.filter((item) => item.level === 1).map((item) => item.text),
    headings,
    wordCount,
    links,
    images,
    imagesMissingAlt: images.filter((image) => !image.hasAlt).length,
    ctas: [...new Set(ctas)],
    jsonLdTypes: [...new Set(jsonLdTypes)],
    textExcerpt: content.slice(0, 1200)
  };
}

export function parseRobots(text, userAgent = "UnslopWebsiteIntelligence") {
  const groups = [], declarations=new Set();
  let group = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    if (!line) continue;
    const index = line.indexOf(":");
    if (index < 0) continue;
    const key = line.slice(0, index).trim().toLowerCase();
    const value = line.slice(index + 1).trim();
    if(key==="sitemap" && value){ declarations.add(value); continue; }
    if (key === "user-agent") {
      if (!group || group.hasRules) {
        group = { agents: [], rules: [], delay: null, hasRules: false, sitemaps: [] };
        groups.push(group);
      }
      group.agents.push(value.toLowerCase());
    } else if (group) {
      if (key === "allow" || key === "disallow") {
        group.rules.push({ type: key, path: value });
        group.hasRules = true;
      } else if (key === "crawl-delay" && Number.isFinite(Number(value))) {
        group.delay = Number(value) * 1000;
        group.hasRules = true;
      }
    }
  }
  const token = userAgent.toLowerCase();
  const matching = groups.filter((item) => item.agents.some((agent) => agent !== "*" && token.includes(agent)));
  const selected = matching.length ? matching : groups.filter((item) => item.agents.includes("*"));
  const rules = selected.flatMap((item) => item.rules).filter((rule) => rule.path);
  const delay = selected.reduce((max, item) => Math.max(max, item.delay ?? 0), 0);
  const sitemaps=[...declarations];
  return {
    delay, sitemaps,
    allowed(pathname) {
      let winner = null;
      for (const rule of rules) {
        const escaped = rule.path.replace(/\$/,"").replace(/[.+?^{}()|[\]\\$]/g, "\\$&").replace(/\*/g, ".*");
        const pattern = "^" + escaped + (rule.path.endsWith("$") ? "$" : "");
        if (!new RegExp(pattern).test(pathname)) continue;
        if (!winner || rule.path.length > winner.path.length || (rule.path.length === winner.path.length && rule.type === "allow")) winner = rule;
      }
      return !winner || winner.type === "allow";
    }
  };
}

function sameSite(url, origin) { return url.origin === origin; }

function likelyHtmlUrl(url) {
  if (url.search) return false;
  return !/\.(?:pdf|png|jpe?g|gif|webp|svg|ico|css|js|mjs|map|woff2?|ttf|otf|eot|zip|gz|mp4|webm|mp3|xml|json|txt|csv|docx?|xlsx?|pptx?)(?:$)/i.test(url.pathname);
}

async function fetchBounded(value, options = {}) {
  let url = value instanceof URL ? new URL(value.href) : new URL(value);
  for (let hop = 0; hop <= (options.maxRedirects ?? DEFAULTS.maxRedirects); hop++) {
    await assertPublicHost(url, options.allowPrivate ?? false);
    await options.beforeRequest?.(url);
    const response = await fetch(url, {
      redirect: "manual",
      headers: { "user-agent": USER_AGENT, accept: "text/html,application/xhtml+xml,text/plain,application/xml;q=0.9,*/*;q=0.1" },
      signal: AbortSignal.timeout(options.timeout ?? DEFAULTS.timeout)
    });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location");
      if (!location) return { response, url };
      const next = normalizeUrl(location, url.href);
      if (!next) throw new Error("Redirect to a non-HTTP URL was blocked.");
      if (options.sameOrigin && next.origin !== options.sameOrigin) throw new Error("Cross-origin redirect was blocked: " + next.href);
      url = next;
      continue;
    }
    const length = Number(response.headers.get("content-length") ?? 0);
    if (length > (options.maxBytes ?? DEFAULTS.maxBytes)) throw new Error("Response exceeds the configured byte limit.");
    const reader = response.body?.getReader();
    let total = 0;
    const chunks = [];
    if (reader) {
      while (true) {
        const item = await reader.read();
        if (item.done) break;
        total += item.value.byteLength;
        if (total > (options.maxBytes ?? DEFAULTS.maxBytes)) {
          await reader.cancel();
          throw new Error("Response exceeds the configured byte limit.");
        }
        chunks.push(item.value);
      }
    }
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    return { response, url, body: new TextDecoder().decode(bytes) };
  }
  throw new Error("Too many redirects.");
}

async function fetchRobots(start, options) {
  const url = new URL("/robots.txt", start.origin);
  try {
    const result = await fetchBounded(url, { ...options, maxBytes: 256_000, maxRedirects: 2, sameOrigin: start.origin });
    if (result.response.status >= 500 || result.response.status === 429) {
      return { parser: parseRobots("User-agent: *\nDisallow: /"), warning: "robots.txt returned " + result.response.status + "; crawl paused for safety." };
    }
    if (result.response.status >= 400) return { parser: parseRobots("User-agent: *\nAllow: /"), warning: "robots.txt returned " + result.response.status + "; treated as unavailable." };
    return { parser: parseRobots(result.body ?? "") };
  } catch (error) {
    return { parser: parseRobots("User-agent: *\nDisallow: /"), warning: "Could not safely read robots.txt; crawl paused: " + error.message };
  }
}

async function sitemapEntries(url,options,origin) {
  const result=await fetchBounded(url,{...options,maxBytes:1_000_000,maxRedirects:2,sameOrigin:origin});
  if(!result.response.ok) throw new Error("HTTP "+result.response.status);
  const xml=result.body??"";
  const index=/<sitemapindex\b/i.test(xml);
  if(!index && !/<urlset\b/i.test(xml)) throw new Error("Unrecognized sitemap format");
  const entries=[];
  for(const match of xml.matchAll(/<loc\b[^>]*>([\s\S]*?)<\/loc>/gi)){
    const target=normalizeUrl(decodeEntities(match[1].trim()),result.url.href);
    if(target && sameSite(target,origin) && (index || likelyHtmlUrl(target))) entries.push(target);
  }
  return {index,entries};
}

export async function crawlSite(startValue, config = {}) {
  const options = {
    maxPages: config.maxPages ?? DEFAULTS.maxPages,
    delay: config.delay ?? DEFAULTS.delay,
    timeout: config.timeout ?? DEFAULTS.timeout,
    maxBytes: config.maxBytes ?? DEFAULTS.maxBytes,
    allowPrivate: config.allowPrivate ?? false
  };
  const start = normalizeUrl(startValue);
  if (!start) throw new Error("Provide a valid http:// or https:// URL without embedded credentials.");
  if (!Number.isInteger(options.maxPages) || options.maxPages < 1 || options.maxPages > 200) throw new Error("--max-pages must be an integer from 1 to 200.");
  if (!Number.isInteger(options.delay) || options.delay < 0 || options.delay > 300000) throw new Error("--delay must be an integer from 0 to 300000 milliseconds.");
  if (!Number.isInteger(options.timeout) || options.timeout < 1000 || options.timeout > 120000) throw new Error("--timeout must be from 1000 to 120000 milliseconds.");
  if(!likelyHtmlUrl(start)) throw new Error("Choose an HTML start URL without query parameters.");
  await assertPublicHost(start, options.allowPrivate);
  const robots = await fetchRobots(start, options);
  const warnings = [];
  if (robots.warning) warnings.push(robots.warning);
  if (!robots.parser.allowed(start.pathname)) throw new Error("The start URL is disallowed by robots.txt: " + start.pathname);
  const origin = start.origin;
  const queue=[], queued=new Set(), pages=[], failures=[], aliases=new Map(), finished=new Set();
  const skipped=new Set();
  const enqueue=(value,depth)=>{
    const url=normalizeUrl(value,start.href);
    if(!url || !sameSite(url,origin) || !likelyHtmlUrl(url) || queued.has(url.href) || finished.has(url.href) || !robots.parser.allowed(url.pathname)) return;
    if(queued.size>=options.maxPages){skipped.add(url.href);return;}
    queued.add(url.href);
    queue.push({url,depth});
  };
  let lastRequest=Date.now(),requests=0;
  const maxRequests=options.maxPages*2+10;
  const beforeRequest=async url=>{
    if(!robots.parser.allowed(url.pathname)) throw new Error("Disallowed by robots.txt: "+url.pathname);
    if(++requests>maxRequests) throw new Error("Request budget exceeded");
    const wait=Math.max(options.delay,robots.parser.delay)-(Date.now()-lastRequest);
    if(wait>0) await new Promise(done=>setTimeout(done,wait));
    lastRequest=Date.now();
  };
  const scheduled={...options,beforeRequest,sameOrigin:origin};
  enqueue(start.href,0);
  const declared=robots.parser.sitemaps;
  const maps=(declared.length?declared:["/sitemap.xml"]).map(value=>({url:normalizeUrl(value,origin),depth:0}));
  const seenMaps=new Set();
  while(queue.length || (maps.length && queued.size<options.maxPages)){
    if(requests>=maxRequests){warnings.push("Request budget reached.");break;}
    if(!queue.length){
      if(seenMaps.size>=8){warnings.push("Sitemap limit reached (8 files).");break;}
      const {url,depth}=maps.shift();
      if(!url || !sameSite(url,origin) || seenMaps.has(url.href)) continue;
      seenMaps.add(url.href);
      try{
        const {index,entries}=await sitemapEntries(url,scheduled,origin);
        if(index){
          if(depth>=2){warnings.push("Sitemap depth limit reached.");continue;}
          for(const child of entries.slice(0,8)) maps.push({url:child,depth:depth+1});
          if(entries.length>8) warnings.push("Sitemap index truncated to 8 children.");
        } else for(const child of entries) enqueue(child.href,0);
      }catch(error){
        if(declared.length || error.message!=="HTTP 404") warnings.push("Sitemap "+url.href+": "+error.message);
      }
      continue;
    }
    const item=queue.shift();
    if(finished.has(item.url.href)) continue;
    try {
      const result=await fetchBounded(item.url,scheduled);
      const canonical=result.url.href;
      if(item.url.href!==canonical) aliases.set(item.url.href,canonical);
      if(finished.has(canonical)) continue;
      const contentType=result.response.headers.get("content-type")??"";
      const record={url:canonical,requestedUrl:item.url.href,finalUrl:canonical,status:result.response.status,contentType,depth:item.depth};
      if(result.response.ok && /text\/html|application\/xhtml\+xml/i.test(contentType)){
        record.data=extractPageData(result.body??"",canonical);
        record.links=record.data.links.map(link=>link.url).filter(value=>new URL(value).origin===origin);
        for(const link of record.links) enqueue(link,item.depth+1);
      } else if(!result.response.ok){
        record.note="HTTP response was not successful.";
        failures.push({url:canonical,status:record.status,error:"HTTP "+record.status});
      } else {
        record.note="Skipped non-HTML response.";
        warnings.push(record.note+" "+canonical);
      }
      finished.add(canonical);
      pages.push(record);
    }catch(error){failures.push({url:item.url.href,error:error.message});}
  }
  for(const page of pages){
    if(page.links) page.links=[...new Set(page.links.map(url=>aliases.get(url)||url))];
  }
  if(skipped.size) warnings.push("Page limit reached. "+skipped.size+" additional discovered URLs were not queued.");
  if(maps.length && queued.size>=options.maxPages && declared.length) warnings.push("Page limit reached before all sitemaps could be inspected.");
  if(!pages.some(page=>page.data)) warnings.push("No usable HTML pages inspected. This audit is incomplete.");
  if (failures.length) warnings.push(failures.length + " URL(s) could not be fetched; see failures in the JSON inventory.");
  return {
    generatedAt: new Date().toISOString(), startUrl: start.href, origin,
    limits: options, robots: { delayMs: robots.parser.delay, sitemapCount: robots.parser.sitemaps.length },
    aliases:Object.fromEntries(aliases), requestsAfterRobots:requests, skippedAtLimit:skipped.size,
    pages, failures, warnings, analysis: analyzePages(pages),
    siteMap: buildSiteMap(pages),
    contentPlan: buildContentPlan(pages)
  };
}

export function analyzePages(pages) {
  const findings = [];
  const htmlPages = pages.filter((page) => page.data && page.status >= 200 && page.status < 400);
  const add = (severity, type, page, message, evidence = "") => findings.push({ severity, type, url: page?.url ?? "", message, evidence });
  for (const page of htmlPages) {
    const data = page.data;
    if (!data.title) add("high", "missing-title", page, "Page has no document title.");
    if (!data.description) add("medium", "missing-description", page, "Page has no meta description.");
    if (data.h1.length === 0) add("medium", "missing-h1", page, "Page has no H1 heading.");
    if (data.h1.length > 1) add("low", "multiple-h1", page, "Page has multiple H1 headings.", data.h1.join(" | "));
    let previous=0;
    for(const heading of data.headings??[]) {
      if(heading.level>previous+1) add("medium","heading-gap",page,"Skipped heading level before H"+heading.level+".",heading.text);
      previous=heading.level;
    }
    if (data.wordCount < 100) add("low", "thin-content", page, "Extracted main content is very short; review whether the page answers its visitor's questions.", data.wordCount + " words extracted");
    if (data.imagesMissingAlt > 0) add("medium", "missing-image-alt", page, data.imagesMissingAlt + " image(s) have no alt attribute.");
    if (!data.ctas.length) add("low", "no-obvious-cta", page, "No obvious text-based CTA was detected; inspect manually because this heuristic can miss context-specific actions.");
    if (!data.canonical) add("low", "missing-canonical", page, "No canonical link was found; confirm whether one is needed for this page.");
  }
  for (const key of ["title", "description"]) {
    const map = new Map();
    for (const page of htmlPages) {
      const value = page.data[key]?.trim().toLowerCase();
      if (value) map.set(value, [...(map.get(value) ?? []), page]);
    }
    for (const [value, group] of map) {
      if (group.length > 1) for (const page of group) add("medium", "duplicate-" + key, page, "This " + key + " is shared by " + group.length + " pages.", value);
    }
  }
  const failed = new Set(pages.filter((page) => page.status >= 400).map((page) => page.url));
  for (const page of htmlPages) {
    const broken = (page.links ?? []).filter((url) => failed.has(url));
    if (broken.length) add("high", "broken-internal-links", page, broken.length + " link(s) point to pages that returned an HTTP error.", broken.slice(0, 5).join("\n"));
  }
  const rank = { high: 0, medium: 1, low: 2 };
  findings.sort((a, b) => rank[a.severity] - rank[b.severity] || a.url.localeCompare(b.url));
  return { pagesCrawled: htmlPages.length, findings };
}


export function buildSiteMap(pages) {
  const internal=page=>(page.links??[]).filter(link=>{
    try{return new URL(link,page.url).origin===new URL(page.url).origin;}catch{return false;}
  });
  const records = pages.filter((page) => page.data).map((page) => ({
    url: page.url,
    path: new URL(page.url).pathname,
    depth: page.depth ?? 0,
    title: page.data.title,
    h1: page.data.h1,
    status: page.status,
    inboundLinks: pages.filter((candidate) => (candidate.links ?? []).includes(page.url)).map((candidate) => candidate.url),
    outgoingLinks: internal(page).length
  }));
  const byUrl = new Map(records.map((record) => [record.url, record]));
  const sections = new Map();
  for (const record of records) {
    const segments = record.path.split("/").filter(Boolean);
    const section = segments.length ? "/" + segments[0] : "/";
    if (!sections.has(section)) sections.set(section, []);
    sections.get(section).push(record);
  }
  return {
    pageCount: records.length,
    sections: [...sections.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([path, items]) => ({
      path,
      pages: items.sort((a, b) => a.path.localeCompare(b.path))
    })),
    pages: records,
    orphanPages: records.filter((record) => record.path !== "/" && record.inboundLinks.length === 0).map((record) => record.url),
    unvisitedInternalLinks: [...new Set(pages.flatMap(internal))].filter((url) => !byUrl.has(url))
  };
}

function inferredPageType(pathname, title, headings) {
  const value = (pathname + " " + title + " " + headings.join(" ")).toLowerCase();
  if (pathname === "/") return "homepage";
  if (/pricing|plans|packages/.test(value)) return "pricing";
  if (/about|team|company|story/.test(value)) return "about";
  if (/contact|book|demo|request/.test(value)) return "contact-or-conversion";
  if (/case-study|case_study|customer-story|customers/.test(value)) return "case-study-or-customer";
  if (/integration|connectors/.test(value)) return "integrations";
  if (/blog|article|insight|resource|guide/.test(value)) return "content-or-resource";
  if (/product|platform|feature|solution|service/.test(value)) return "product-or-service";
  return "unclassified";
}

export function buildContentPlan(pages) {
  return pages.filter((page) => page.data).map((page) => {
    const data = page.data;
    const pageType = inferredPageType(new URL(page.url).pathname, data.title, data.headings.map((item) => item.text));
    const prompts = [];
    if (!data.title) prompts.push("Confirm page purpose and write a unique, descriptive title.");
    if (!data.description) prompts.push("Write a concise meta description that accurately reflects this page.");
    if (!data.h1.length) prompts.push("Identify the page's main promise and add a clear primary heading.");
    if (!data.ctas.length) prompts.push("Review the intended visitor action; add a CTA only if it serves the page goal.");
    if (data.wordCount < 100) prompts.push("Review whether the page answers the visitor's key questions; short content may be appropriate for utility pages.");
    if (data.imagesMissingAlt) prompts.push("Review image purpose and add meaningful alt text to informative images; keep decorative images empty.");
    if (pageType === "unclassified") prompts.push("Confirm the page's audience, purpose, search intent and place in the site architecture.");
    return {
      url: page.url,
      pageType,
      currentTitle: data.title,
      currentH1: data.h1,
      wordCount: data.wordCount,
      currentCtas: data.ctas,
      suggestedReviewPrompts: prompts
    };
  });
}

export function renderSiteMap(siteMap) {
  const lines = ["# Existing website structure", "", "This is a URL/path inventory inferred from the bounded crawl, not a verified navigation diagram.", ""];
  for (const section of siteMap.sections) {
    lines.push("## " + section.path, "");
    for (const page of section.pages) {
      lines.push("- [" + (page.title || page.h1[0] || page.path) + "](" + page.url + ") — HTTP " + page.status + "; " + page.outgoingLinks + " outgoing internal links; " + page.inboundLinks.length + " discovered inbound links");
    }
    lines.push("");
  }
  if (siteMap.orphanPages.length) {
    lines.push("## Possible orphan pages", "", ...siteMap.orphanPages.map((url) => "- " + url), "");
  }
  if (siteMap.unvisitedInternalLinks.length) {
    lines.push("## Discovered links not crawled", "", ...siteMap.unvisitedInternalLinks.map((url) => "- " + url), "");
  }
  return lines.join("\n") + "\n";
}

export function renderContentPlan(plan) {
  const lines = ["# Page-by-page content review plan", "", "This is a rule-based first-pass inventory. It does not infer customer research, keyword demand, factual proof or conversion performance.", ""];
  for (const page of plan) {
    lines.push("## " + (page.currentTitle || page.currentH1[0] || page.url), "", "- **URL:** " + page.url, "- **Heuristic page type:** " + page.pageType, "- **Extracted words:** " + page.wordCount, "- **Current H1:** " + (page.currentH1.join(" / ") || "Not detected"), "- **Detected CTAs:** " + (page.currentCtas.join(" / ") || "None detected"), "");
    if (page.suggestedReviewPrompts.length) lines.push("**Review prompts**", "", ...page.suggestedReviewPrompts.map((prompt) => "- " + prompt), "");
    else lines.push("No basic metadata/content-structure prompts detected. Human review is still required.", "");
  }
  return lines.join("\n") + "\n";
}

export function renderReport(result) {
  const lines = [
    "# Pagegrove website intelligence report", "",
    "- **Start URL:** " + result.startUrl,
    "- **Generated:** " + result.generatedAt,
    "- **HTML pages inspected:** " + result.analysis.pagesCrawled,
    "- **HTTP/fetch failures:** " + result.failures.length,
    "- **Findings:** " + result.analysis.findings.length,
    "", "## Crawl notes", ""
  ];
  if (result.warnings.length) result.warnings.forEach((warning) => lines.push("- " + warning));
  else lines.push("- No crawl warnings.");
  lines.push("", "## Page inventory", "", "| URL | Status | Title | Words | H1 | Links |", "|---|---:|---|---:|---:|---:|");
  for (const page of result.pages) {
    const data = page.data ?? {};
    const cells = [page.url, String(page.status), (data.title ?? page.note ?? "").replace(/\|/g, "\\|"), String(data.wordCount ?? 0), String(data.h1?.length ?? 0), String(data.links?.length ?? 0)];
    lines.push("| " + cells.join(" | ") + " |");
  }
  lines.push("", "## Findings", "");
  if (!result.analysis.findings.length) lines.push("No automated findings. This is not a guarantee that the site is complete or error-free; review the content and visitor journeys manually.");
  for (const finding of result.analysis.findings) {
    lines.push("### [" + finding.severity.toUpperCase() + "] " + finding.type);
    if (finding.url) lines.push("- **Page:** " + finding.url);
    lines.push("- " + finding.message);
    if (finding.evidence) lines.push("- **Evidence:** " + finding.evidence);
    lines.push("");
  }
  lines.push("## Review limits", "", "This report is a bounded crawl and heuristic inventory, not a full browser-rendered audit, keyword research report, accessibility certification, legal review or conversion measurement. JavaScript-rendered content may be missing. Review crawl scope, robots rules and page failures before drawing conclusions.");
  return lines.join("\n") + "\n";
}

function parseArgs(argv) {
  const args = { positional: [], maxPages: DEFAULTS.maxPages, delay: DEFAULTS.delay, timeout: DEFAULTS.timeout, out: "unslop-site-audit", allowPrivate: false };
  for (let index = 0; index < argv.length; index++) {
    const item = argv[index];
    if (item === "--allow-private") args.allowPrivate = true;
    else if (["--max-pages", "--delay", "--timeout", "--out"].includes(item)) {
      const value = argv[++index];
      if (!value || value.startsWith("--")) throw new Error(item + " requires a value.");
      if (item === "--out") args.out = value;
      else args[item.slice(2).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())] = Number(value);
    } else if (item.startsWith("--")) throw new Error("Unknown option: " + item);
    else args.positional.push(item);
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const url = args.positional[0];
  if (!url) {
    console.error("Usage: node site-crawl.mjs <https://example.com> [--out unslop-site-audit] [--max-pages 30] [--delay 1000] [--timeout 15000] [--allow-private]");
    process.exitCode = 1;
    return;
  }
  const result = await crawlSite(url, args);
  const directory = resolve(args.out);
  await mkdir(directory, { recursive: true });
  await writeFile(resolve(directory, "site-inventory.json"), JSON.stringify(result, null, 2) + "\n");
  await writeFile(resolve(directory, "site-audit.md"), renderReport(result));
  await writeFile(resolve(directory, "site-map.md"), renderSiteMap(result.siteMap));
  await writeFile(resolve(directory, "content-plan.md"), renderContentPlan(result.contentPlan));
  console.log("Crawled " + result.analysis.pagesCrawled + " HTML page(s).");
  if (!result.analysis.pagesCrawled || result.failures.length) process.exitCode=2;
  console.log("Wrote " + resolve(directory, "site-inventory.json"));
  console.log("Wrote " + resolve(directory, "site-audit.md"));
  console.log("Wrote " + resolve(directory, "site-map.md"));
  console.log("Wrote " + resolve(directory, "content-plan.md"));
  console.log(result.analysis.findings.length + " finding(s); " + result.warnings.length + " warning(s).");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error("Website crawl failed: " + error.message);
    process.exitCode = 1;
  });
}
