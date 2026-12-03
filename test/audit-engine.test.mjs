import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { auditProject, renderAuditMarkdown } from "../skills/unslop/scripts/audit-engine.mjs";
import { parseAuditArgs } from "../skills/unslop/scripts/audit-project.mjs";

async function fixture() {
  const root = await mkdtemp(join(tmpdir(), "unslop-audit-"));
  await mkdir(join(root, "src", "app", "pricing"), { recursive: true });
  return root;
}

test("clean static HTML has no markup or SEO defects and brand gradients are not treated as findings", async () => {
  const root = await fixture();
  try {
    await writeFile(join(root, "index.html"), '<!doctype html><html lang="en"><head><title>Product overview</title><meta name="description" content="A specific product overview"><style>:root{--brand:linear-gradient(90deg,#fdc1a0,#805add)}</style></head><body><main><h1>Track approved work</h1><img src="diagram.svg" alt="Work approval flow"><button aria-label="Open menu"></button></main></body></html>');
    const report = await auditProject(root);
    assert.equal(report.run.status, "PARTIAL", "browser-only categories remain explicit non-pass coverage");
    assert.equal(report.findings.some((item) => item.ruleId.startsWith("markup.") || item.ruleId.startsWith("seo.")), false);
    assert.equal(report.coverage.categories["rendered-visual"].status, "NOT_RUN");
    assert.ok(report.designTokens.colors["#fdc1a0"]);
    assert.ok(renderAuditMarkdown(report).includes("Rendered visual"));
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("static findings include stable IDs, source locations, calibrated evidence and review guidance", async () => {
  const root = await fixture();
  try {
    const source = '<html><body><h1>Supercharge your workflow with seamless AI</h1><h3>Coming soon</h3><img src="hero.png"><button><svg></svg></button><p>Trusted by 25,000 teams</p><p>TODO write your headline</p></body></html>';
    await writeFile(join(root, "index.html"), source);
    const first = await auditProject(root);
    const second = await auditProject(root);
    const rules = new Set(first.findings.map((item) => item.ruleId));
    for (const rule of ["seo.missing-title", "seo.missing-description", "markup.heading-skip", "markup.image-alt-missing", "markup.button-name-missing", "content.generic-buzzword", "content.numeric-claim-review", "content.placeholder"]) assert.ok(rules.has(rule), rule);
    assert.deepEqual(first.findings.map((item) => item.id), second.findings.map((item) => item.id));
    for (const finding of first.findings) {
      assert.ok(finding.evidence.path);
      assert.ok(finding.evidence.lineStart >= 1);
      assert.ok(finding.confidence > 0 && finding.confidence <= 1);
      assert.equal(finding.autoRemediationSafe, false);
      assert.ok(finding.correction);
      assert.ok(finding.alternative);
    }
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("project discovery reports frameworks, build scripts and dynamic route templates without executing them", async () => {
  const root = await fixture();
  try {
    await writeFile(join(root, "package.json"), JSON.stringify({ dependencies: { next: "15.x", react: "19.x" }, scripts: { build: "next build", test: "echo do not run" } }));
    await writeFile(join(root, "src", "app", "pricing", "page.tsx"), "export default function Page(){ return <h1>Pricing</h1> }");
    await mkdir(join(root, "src", "app", "[product]"), { recursive: true });
    await writeFile(join(root, "src", "app", "[product]", "page.tsx"), "export default function Page(){ return <h1>Item</h1> }");
    const report = await auditProject(root);
    assert.ok(report.project.frameworks.some((item) => item.name === "Next.js"));
    assert.ok(report.project.routeInventory.includes("/pricing"));
    assert.ok(report.project.routeInventory.includes("/:param"));
    assert.equal(report.project.buildScripts.test, "echo do not run");
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("file based SvelteKit and Nuxt route templates include roots, groups, indexes and parameters", async () => {
  const root = await fixture();
  try {
    await mkdir(join(root, "src", "routes", "(marketing)", "products", "[id]"), { recursive: true });
    await writeFile(join(root, "src", "routes", "+page.svelte"), "<h1>Home</h1>");
    await writeFile(join(root, "src", "routes", "(marketing)", "products", "[id]", "+page.svelte"), "<h1>Product</h1>");
    await mkdir(join(root, "pages", "catalog"), { recursive: true });
    await writeFile(join(root, "pages", "index.vue"), "<template><h1>Home</h1></template>");
    await writeFile(join(root, "pages", "catalog", "[...slug].vue"), "<template><h1>Catalog</h1></template>");
    const report = await auditProject(root);
    for (const route of ["/", "/products/:id", "/catalog/:slug*"]) assert.ok(report.project.routeInventory.includes(route), route);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("static HTML routes and links are inventoried relative to their source pages", async () => {
  const root = await fixture();
  try {
    await mkdir(join(root, "docs"), { recursive: true });
    await writeFile(join(root, "index.html"), '<html><body><a href="product.html">Product</a><a href="docs/index.html">Help</a></body></html>');
    await writeFile(join(root, "product.html"), "<html><body><h1>Product</h1></body></html>");
    await writeFile(join(root, "docs", "index.html"), '<html><body><a href="../product.html">Product guide</a></body></html>');
    const report = await auditProject(root);
    assert.ok(report.project.routeInventory.includes("/index.html"));
    assert.ok(report.project.routeInventory.includes("/"));
    assert.ok(report.project.routeInventory.includes("/docs/index.html"));
    const ctas = report.pageIntelligence.pages.flatMap((page) => page.ctas);
    assert.ok(ctas.filter((cta) => ["Product", "Help", "Product guide"].includes(cta.label)).every((cta) => cta.destinationStatus === "internal-route-found"));
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("source and design signals identify repeated class patterns and off-scale spacing without auto-fixing them", async () => {
  const root = await fixture();
  try {
    await writeFile(join(root, "one.html"), '<div class="flex items-center rounded-lg border bg-white px-6 py-4 shadow-sm"></div>\n<div class="flex items-center rounded-lg border bg-white px-6 py-4 shadow-sm"></div>');
    await writeFile(join(root, "two.html"), '<div class="flex items-center rounded-lg border bg-white px-6 py-4 shadow-sm"></div>\n<div class="flex items-center rounded-lg border bg-white px-6 py-4 shadow-sm"></div>\n.card{padding:13px}');
    const report = await auditProject(root);
    assert.ok(report.findings.some((item) => item.ruleId === "source.repeated-class-combination"));
    assert.ok(report.findings.some((item) => item.ruleId === "design.one-off-spacing-signal"));
    assert.ok(report.findings.every((item) => item.autoRemediationSafe === false));
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("file limits and unsupported route/visual checks remain visible as partial or not run", async () => {
  const root = await fixture();
  try {
    await writeFile(join(root, "a.html"), "<html></html>");
    await writeFile(join(root, "b.html"), "<html></html>");
    await writeFile(join(root, "brand.png"), "synthetic image");
    const report = await auditProject(root, { maxFiles: 1 });
    assert.equal(report.coverage.categories.interaction.status, "NOT_RUN");
    assert.equal(report.coverage.categories["rendered-visual"].status, "NOT_RUN");
    assert.equal(report.project.filesInspected, 1);
    assert.ok(report.project.excludedFiles.some((item) => item.path === "brand.png"));
    assert.equal(report.coverage.status, "PARTIAL");
    const bytesLimited = await auditProject(root, { maxBytes: 1 });
    assert.equal(bytesLimited.project.filesInspected, 0);
    assert.ok(bytesLimited.coverage.files.skipped.some((item) => /byte budget/.test(item.reason)));
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("audit command options reject missing roots, invalid limits and unknown flags", () => {
  assert.throws(() => parseAuditArgs([]), /--root PATH is required/);
  assert.throws(() => parseAuditArgs(["--root", ".", "--max-files", "0"]), /whole number/);
  assert.throws(() => parseAuditArgs(["--root", ".", "--surprise"]), /Unknown option/);
  assert.equal(parseAuditArgs(["--help"]).help, true);
});

test("audit command records machine and human reports for an explicit output folder", async () => {
  const root = await fixture();
  try {
    await writeFile(join(root, "index.html"), "<html><title>Fixture</title></html>");
    const output = join(root, "reports");
    const script = fileURLToPath(new URL("../skills/unslop/scripts/audit-project.mjs", import.meta.url));
    const result = spawnSync(process.execPath, [script, "--root", root, "--out", output], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(await readFile(join(output, "audit.json"), "utf8"));
    const markdown = await readFile(join(output, "audit.md"), "utf8");
    assert.equal(report.schemaVersion, 1);
    assert.match(markdown, /# Unslop project audit/);
    assert.match(markdown, /not inspected by this deterministic command/);
  } finally { await rm(root, { recursive: true, force: true }); }
});
