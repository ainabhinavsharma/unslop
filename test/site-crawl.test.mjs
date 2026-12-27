import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import {
  normalizeUrl, isPublicIpAddress, extractPageData, parseRobots,
  analyzePages, buildSiteMap, buildContentPlan, renderSiteMap,
  renderContentPlan, crawlSite
} from "../skills/unslop/scripts/site-crawl.mjs";

test("normalizes safe web URLs and rejects non-web or credential URLs", () => {
  assert.equal(normalizeUrl("../pricing#plans", "https://example.com/products/").href, "https://example.com/pricing");
  assert.equal(normalizeUrl("javascript:alert(1)", "https://example.com"), null);
  assert.equal(normalizeUrl("https://user:pass@example.com"), null);
});

test("blocks private and reserved address ranges", () => {
  for (const address of ["127.0.0.1", "10.0.0.1", "172.16.0.1", "192.168.1.1", "169.254.1.1", "::1", "fc00::1", "fe80::1"]) {
    assert.equal(isPublicIpAddress(address), false, address);
  }
  assert.equal(isPublicIpAddress("8.8.8.8"), true);
  assert.equal(isPublicIpAddress("2606:4700:4700::1111"), true);
});

test("extracts page metadata, headings, internal links, CTAs, images and schema types", () => {
  const html = `<!doctype html><html><head><title>Product</title>
    <meta name="description" content="A product description">
    <link rel="canonical" href="https://example.com/product">
    <script type="application/ld+json">{"@type":"SoftwareApplication"}</script></head>
    <body><nav>Navigation excluded</nav><main><h1>Manage work requests</h1>
    <h2>How it works</h2><p>Useful detail for customers.</p>
    <a href="/pricing">View pricing</a><button>Request a demo</button>
    <img src="/hero.webp"><img src="/team.webp" alt="Team working"></main></body></html>`;
  const data = extractPageData(html, "https://example.com/product");
  assert.equal(data.title, "Product");
  assert.equal(data.description, "A product description");
  assert.equal(data.h1[0], "Manage work requests");
  assert.equal(data.imagesMissingAlt, 1);
  assert.ok(data.ctas.some((cta) => /pricing/i.test(cta)));
  assert.ok(data.ctas.some((cta) => /demo/i.test(cta)));
  assert.deepEqual(data.jsonLdTypes, ["SoftwareApplication"]);
  assert.equal(data.links[0].url, "https://example.com/pricing");
});

test("robots rules honor the longest matching path and allow on ties", () => {
  const robots = parseRobots("User-agent: *\nDisallow: /private\nAllow: /private/public\nSitemap: https://example.com/sitemap.xml");
  assert.equal(robots.allowed("/"), true);
  assert.equal(robots.allowed("/private/data"), false);
  assert.equal(robots.allowed("/private/public/page"), true);
  assert.deepEqual(robots.sitemaps, ["https://example.com/sitemap.xml"]);
});

test("analysis detects duplicate titles, missing metadata and broken internal links", () => {
  const page = (url, title, links = []) => ({
    url, finalUrl: url, status: 200, links,
    data: { title, description: "", h1: [], wordCount: 10, imagesMissingAlt: 1, ctas: [], canonical: "", links: [] }
  });
  const pages = [
    page("https://example.com/", "Same title", ["https://example.com/missing"]),
    { url: "https://example.com/missing", status: 404, finalUrl: "https://example.com/missing" },
    page("https://example.com/about", "Same title")
  ];
  const findings = analyzePages(pages).findings;
  assert.ok(findings.some((item) => item.type === "duplicate-title"));
  assert.ok(findings.some((item) => item.type === "missing-description"));
  assert.ok(findings.some((item) => item.type === "broken-internal-links"));
});

test("sitemap and content plan expose page inventory and useful review prompts", () => {
  const pages = [{
    url: "https://example.com/pricing", finalUrl: "https://example.com/pricing", status: 200, depth: 1,
    links: ["https://example.com/"],
    data: { title: "Pricing", h1: ["Plans"], headings: [{ level: 1, text: "Plans" }], wordCount: 80, ctas: [], links: [] }
  }];
  const map = buildSiteMap(pages);
  const plan = buildContentPlan(pages);
  assert.equal(map.pageCount, 1);
  assert.equal(map.sections[0].path, "/pricing");
  assert.equal(plan[0].pageType, "pricing");
  assert.ok(plan[0].suggestedReviewPrompts.some((item) => /meta description/i.test(item)));
  assert.match(renderSiteMap(map), /Existing website structure/);
  assert.match(renderContentPlan(plan), /Page-by-page content review plan/);
});

test("crawler stays on one host, respects a hard page limit and produces analysis", async (t) => {
  const requests = [];
  const server = createServer((request, response) => {
    requests.push(request.url);
    if (request.url === "/robots.txt") {
      response.writeHead(200, { "content-type": "text/plain" });
      response.end("User-agent: *\nAllow: /\n");
      return;
    }
    if (request.url === "/sitemap.xml") {
      response.writeHead(404);
      response.end();
      return;
    }
    if (request.url === "/") {
      response.writeHead(200, { "content-type": "text/html" });
      response.end(`<html><head><title>Home</title><meta name="description" content="Home page"></head>
        <body><main><h1>Work request tracking</h1><p>${"Useful product copy ".repeat(12)}</p>
        <a href="/pricing">View pricing</a><a href="https://outside.example/page">Outside</a></main></body></html>`);
      return;
    }
    if (request.url === "/pricing") {
      response.writeHead(404, { "content-type": "text/html" });
      response.end("<html><body>Not found</body></html>");
      return;
    }
    response.writeHead(404);
    response.end();
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  t.after(() => new Promise((done) => server.close(done)));
  const address = server.address();
  const result = await crawlSite(`http://127.0.0.1:${address.port}/`, { allowPrivate: true, maxPages: 2, delay: 0, timeout: 5000 });
  assert.equal(result.analysis.pagesCrawled, 1);
  assert.ok(result.pages.some((page) => page.status === 404));
  assert.ok(result.analysis.findings.some((item) => item.type === "broken-internal-links"));
  assert.ok(!requests.some((path) => path.includes("outside.example")));
  assert.equal(result.contentPlan.length, 1);
});

test("crawler rejects local targets unless explicitly authorized", async () => {
  await assert.rejects(() => crawlSite("http://localhost/"), /Local and private hosts are blocked/);
});

test("crawler refuses a start path disallowed by robots.txt", async (t) => {
  const server = createServer((request, response) => {
    if (request.url === "/robots.txt") {
      response.writeHead(200, { "content-type": "text/plain" });
      response.end("User-agent: *\nDisallow: /private\n");
      return;
    }
    response.writeHead(200, { "content-type": "text/html" });
    response.end("<main><h1>Private</h1></main>");
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  t.after(() => new Promise((done) => server.close(done)));
  const address = server.address();
  await assert.rejects(
    () => crawlSite(`http://127.0.0.1:${address.port}/private`, { allowPrivate: true, delay: 0 }),
    /disallowed by robots.txt/
  );
});

test("robots exact matches, sitemap scope, ordered headings and navigation",()=>{
  const robots=parseRobots("Sitemap: https://example.org/a.xml\nUser-agent: *\nDisallow: /archive$");
  assert.equal(robots.allowed("/archive"),false);
  assert.equal(robots.allowed("/archive/text"),true);
  assert.deepEqual(robots.sitemaps,["https://example.org/a.xml"]);
  const url="https://example.org/";
  const data=extractPageData('<nav><a href="/a">Go</a></nav><main><h1>Hello</h1><h3>Three</h3>&#1114112;<a href="https://other.example">Away</a></main>',url);
  assert.match(data.textExcerpt,/�/);
  const record={url,status:200,data,links:data.links.map(l=>l.url)};
  assert.ok(analyzePages([record]).findings.some(f=>f.type==="heading-gap"));
  assert.deepEqual(buildSiteMap([record]).unvisitedInternalLinks,["https://example.org/a"]);
});

test("request policy covers redirect hops, caps, 404s, indexes and aliases",async t=>{
  const visits=[];
  const server=createServer((req,res)=>{
    const p=req.url;visits.push(p);
    const html=s=>{res.writeHead(200,{"content-type":"text/html"});res.end(s)};
    if(p==="/robots.txt")return res.end("User-agent: *\nDisallow: /retired");
    if(p==="/sitemap.xml")return res.end("<sitemapindex><loc>/child.xml</loc></sitemapindex>");
    if(p==="/child.xml")return res.end("<urlset><loc>/article</loc></urlset>");
    if(p==="/old" || p==="/alias"){res.writeHead(302,{location:p==="/old"?"/retired":"/article"});return res.end();}
    if(p==="/missing"){res.writeHead(404);return res.end();}
    if(p==="/")return html('<nav><a href="/alias">One</a><a href="/article">Two</a></nav><main>Content</main>');
    return html("<h1>Article</h1>");
  });
  await new Promise(done=>server.listen(0,"127.0.0.1",done));
  t.after(()=>new Promise(done=>server.close(done)));
  const run=(path,maxPages=1)=>crawlSite("http://127.0.0.1:"+server.address().port+path,{allowPrivate:true,delay:0,maxPages});
  await assert.rejects(run("/?page=1"),/without query/);
  assert.match((await run("/old")).failures[0].error,/robots/);
  assert.ok(!visits.includes("/retired"));
  assert.ok((await run("/")).warnings.some(w=>/limit/.test(w)));
  const failed=await run("/missing");
  assert.equal(failed.failures[0].status,404);
  assert.ok(failed.warnings.some(w=>/incomplete/.test(w)));
  assert.equal((await run("/seed",3)).analysis.pagesCrawled,2);
  assert.ok(visits.includes("/child.xml"));
  const aliases=await run("/",4);
  assert.equal(aliases.analysis.pagesCrawled,2);
  assert.ok(Object.keys(aliases.aliases).some(k=>k.endsWith("/alias")));
  assert.equal(aliases.siteMap.orphanPages.length,0);
});
