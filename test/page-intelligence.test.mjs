import test from "node:test";
import assert from "node:assert/strict";
import { analyzePages } from "../skills/unslop/scripts/page-intelligence.mjs";

test("page classification uses route, heading and JSON-LD signals and leaves ambiguous pages unknown", () => {
  const report = analyzePages([
    { path: "/plans.html", html: '<html><head><title>Plans</title></head><body><main><h1>Plans for teams</h1></main></body></html>' },
    { path: "/article.html", html: '<html><head><script type="application/ld+json">{"@type":"Article"}</script></head><body><h1>Studio journal</h1></body></html>' },
    { path: "/mystery.html", html: '<html><body><h1>Northstar</h1></body></html>' }
  ]);
  assert.equal(report.pages[0].type, "pricing");
  assert.equal(report.pages[1].type, "article");
  assert.equal(report.pages[2].type, "unknown");
  assert.equal(analyzePages([{ path: "index.html", html: "<main><h1>Make your work easier</h1></main>" }]).pages[0].type, "landing");
  assert.ok(report.pages[0].confidence > 0.5);
  assert.ok(report.pages[2].unknowns.length);
});

test("relative CTA destinations resolve from each static page path", () => {
  const report = analyzePages([
    { path: "index.html", html: '<a href="product.html">Product</a><a href="docs/index.html">Help</a>' },
    { path: "docs/index.html", html: '<a href="../product.html">Product guide</a>' },
    { path: "product.html", html: "<h1>Product</h1>" },
    { path: "docs/other.html", html: "<h1>Reference</h1>" }
  ], { routes: ["/", "/index.html", "/product.html", "/docs/", "/docs/index.html", "/docs/other.html"] });
  assert.equal(report.pages[0].ctas.find((cta) => cta.label === "Product").destinationStatus, "internal-route-found");
  assert.equal(report.pages[0].ctas.find((cta) => cta.label === "Help").destinationStatus, "internal-route-found");
  assert.equal(report.pages[1].ctas.find((cta) => cta.label === "Product guide").destinationStatus, "internal-route-found");
  assert.equal(report.journey.edges.length, 3);
});

test("section classification uses whole pricing terms instead of matching planner substrings", () => {
  const report = analyzePages([
    { path: "docs/index.html", html: "<main><section><h2>Steps</h2><p>Open the planner.</p></section></main>" },
    { path: "product.html", html: "<main><section><h2>Shift planner</h2><p>See assignments in a shared calendar.</p></section></main>" },
    { path: "pricing.html", html: "<main><section><h2>Pricing plans</h2><p>Compare costs.</p></section></main>" }
  ]);
  const roles = Object.fromEntries(report.pages.map((page) => [page.route, page.sections.find((section) => section.element === "section")?.role]));
  assert.equal(roles["docs/index.html"], "unknown");
  assert.equal(roles["product.html"], "unknown");
  assert.equal(roles["pricing.html"], "pricing-comparison");
});

test("section and CTA inventory records nested structure and never infers functionality from a label", () => {
  const report = analyzePages([{ path: "/", html: '<header><nav><a href="/plans">Plans</a></nav></header><main><section><h1>Welcome</h1><button>Get started</button><a href="mailto:team@example.test">Contact</a><a href="javascript:doThing()">Open</a></section></main><footer>Legal</footer>' }], { routes: ["/plans"] });
  const page = report.pages[0];
  assert.ok(page.sections.some((section) => section.role === "site-header"));
  assert.ok(page.sections.some((section) => section.role === "hero-intro"));
  assert.ok(page.sections.some((section) => section.parent));
  assert.equal(page.ctas.find((cta) => cta.label === "Plans").destinationStatus, "internal-route-found");
  assert.equal(page.ctas.find((cta) => cta.label === "Contact").destinationStatus, "action-scheme");
  assert.equal(page.ctas.find((cta) => cta.label === "Open").destinationStatus, "unsafe-action");
  assert.equal(page.ctas.find((cta) => cta.label === "Get started").functionalCheck.status, "NOT_RUN");
  assert.equal(report.journey.edges.length, 1);
  assert.equal(report.status, "PARTIAL");
});

test("static anchors report missing routes without pretending route discovery is complete", () => {
  const report = analyzePages([{ path: "/index.html", html: '<a href="/private">Private area</a><button aria-label="Menu"></button>' }], { routes: [] });
  assert.equal(report.pages[0].ctas[0].destinationStatus, "internal-route-unknown");
  assert.match(report.journey.note, /No CTA is declared functional/);
});

test("internal CTA resolution matches dynamic, optional and catch-all route templates conservatively", () => {
  const report = analyzePages([{ path: "/", html: '<a href="/products/42">Product</a><a href="/docs/guides/setup">Guide</a><a href="/optional">Optional</a><a href="/products/42/reviews">Too deep</a>' }], {
    routes: ["/products/:id", "/docs/:slug*", "/optional/:id?"]
  });
  const byLabel = Object.fromEntries(report.pages[0].ctas.map((cta) => [cta.label, cta.destinationStatus]));
  assert.equal(byLabel.Product, "internal-route-found");
  assert.equal(byLabel.Guide, "internal-route-found");
  assert.equal(byLabel.Optional, "internal-route-found");
  assert.equal(byLabel["Too deep"], "internal-route-unknown");
});
