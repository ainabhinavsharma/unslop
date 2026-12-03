import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildQualityReport } from "../skills/unslop/scripts/quality-gate.mjs";
import { parseQualityArgs, runQualityReport } from "../skills/unslop/scripts/quality-report.mjs";

const sourceAudit = () => ({
  project: { routeInventory: ["/", "/private"], filesInspected: 2, filesDiscovered: 2 },
  coverage: { status: "PARTIAL", categories: { source: { status: "PASS" }, visual: { status: "NOT_RUN" }, interaction: { status: "NOT_RUN" } } },
  pageIntelligence: { pages: [
    { route: "/", type: "landing", ctas: [{ id: "cta", destinationStatus: "internal-route-unknown", functionalCheck: { status: "NOT_RUN" } }] },
    { route: "/mystery.html", type: "unknown", ctas: [] }
  ], journey: { status: "PARTIAL", terminals: [{ route: "/", status: "unknown-terminal" }] } }
});

test("quality report exposes route, CTA, concept, browser and accessibility gaps without greenwashing", () => {
  const report = buildQualityReport({ audit: sourceAudit() });
  assert.equal(report.status, "PARTIAL");
  assert.equal(report.coverage.routes.unmatched.length, 1);
  assert.equal(report.coverage.ctas.functionalVerified, 0);
  assert.ok(report.gates.some(gate => gate.id === "browser-visual-functional" && gate.status === "NOT_RUN"));
  assert.ok(report.gates.some(gate => gate.id === "accessibility" && gate.status === "NOT_RUN"));
  assert.match(report.releaseRecommendation, /Do not describe/);
  assert.ok(report.nextActions.length >= 5);
});

test("quality report reconciles static URL routes with source-relative and index-file page identities", () => {
  const audit = {
    ...sourceAudit(),
    project: { routeInventory: ["/", "/index.html", "/about.html", "/docs/", "/docs/index.html", "/private"], filesInspected: 3, filesDiscovered: 3 },
    pageIntelligence: { pages: [{ route: "index.html", type: "landing", ctas: [] }, { route: "about.html", type: "about", ctas: [] }, { route: "docs/index.html", type: "docs", ctas: [] }], journey: { edges: [], terminals: [] } }
  };
  const report = buildQualityReport({ audit });
  const routeGate = report.gates.find((gate) => gate.id === "page-and-cta-coverage");
  assert.deepEqual(routeGate.evidence.routeGaps, ["/private"]);
  assert.deepEqual(report.coverage.routes.unmatched, ["/private"]);
});

test("a provider's PASS label alone cannot satisfy browser or release gates", () => {
  const report = buildQualityReport({ audit: sourceAudit(), browser: { status: "PASS" } });
  assert.equal(report.gates.find(gate => gate.id === "browser-visual-functional").status, "PARTIAL");
  assert.equal(report.status, "PARTIAL");
  const verifiedAudit = {
    project: { routeInventory: ["/"], filesInspected: 1, filesDiscovered: 1 },
    coverage: { status: "PASS", categories: Object.fromEntries(["source-code", "design-system", "content", "markup", "technical", "seo", "accessibility"].map(key => [key, { status: "PASS" }])) },
    pageIntelligence: { pages: [{ route: "/", type: "landing", ctas: [] }], journey: { edges: [], terminals: [] } }
  };
  const verifiedConcepts = { run: { status: "PASS" }, pages: [{ route: "/", status: "PASS", concepts: [1, 2, 3].map(id => ({ id, preview: { status: "PASS" } })), validation: [1, 2, 3].map(() => ({ valid: true })) }] };
  const verified = buildQualityReport({ audit: verifiedAudit, concepts: verifiedConcepts, specialists: { status: "PASS", results: [{ specialist: "seo", status: "PASS" }] }, browser: { status: "PASS", verified: true, viewportRuns: Array(6).fill({ status: "PASS" }), routeCoverage: { status: "PASS" }, ctaCoverage: { status: "PASS" }, visualReview: { status: "PASS" }, accessibility: { automated: "PASS", manual: "PASS", certification: "NOT_CLAIMED" } }, implementation: { status: "APPLIED_VERIFIED", tests: "PASS", browserQA: "PASS" } });
  assert.equal(verified.status, "PASS");
  assert.equal(verified.releaseRecommendation.includes("human release review"), true);
});

test("empty or incomplete evidence cannot pass page, concept, or specialist gates", () => {
  const emptyAudit = {
    project: { routeInventory: [], filesInspected: 1, filesDiscovered: 1 },
    coverage: { status: "PASS", categories: Object.fromEntries(["source-code", "design-system", "content", "markup", "technical", "seo", "accessibility"].map(key => [key, { status: "PASS" }])) },
    pageIntelligence: { pages: [], journey: { edges: [], terminals: [] } }
  };
  const empty = buildQualityReport({ audit: emptyAudit, concepts: { pages: [] }, specialists: { status: "PASS", results: [] } });
  assert.equal(empty.status, "PARTIAL");
  assert.equal(empty.gates.find(gate => gate.id === "page-and-cta-coverage").status, "PARTIAL");
  assert.equal(empty.gates.find(gate => gate.id === "design-concepts").status, "PARTIAL");
  assert.equal(empty.gates.find(gate => gate.id === "specialists").status, "PARTIAL");

  const incomplete = buildQualityReport({ audit: { ...sourceAudit(), project: { routeInventory: ["/"], filesInspected: 1, filesDiscovered: 1 }, pageIntelligence: { pages: [{ route: "/", type: "landing", ctas: [] }], journey: { edges: [], terminals: [] } } }, concepts: { pages: [] } });
  assert.equal(incomplete.gates.find(gate => gate.id === "design-concepts").status, "PARTIAL");
  assert.deepEqual(incomplete.gates.find(gate => gate.id === "design-concepts").evidence.missingRoutes, ["/"]);

  const withPreviewsButPartialRun = buildQualityReport({ audit: { ...emptyAudit, project: { routeInventory: ["/"], filesInspected: 1, filesDiscovered: 1 }, pageIntelligence: { pages: [{ route: "/", type: "landing", ctas: [] }], journey: { edges: [], terminals: [] } } }, concepts: { run: { status: "PARTIAL" }, pages: [{ route: "/", status: "PARTIAL", concepts: [1, 2, 3].map(id => ({ id, preview: { status: "PASS" } })), validation: [1, 2, 3].map(() => ({ valid: true })) }] } });
  assert.equal(withPreviewsButPartialRun.gates.find(gate => gate.id === "design-concepts").status, "PARTIAL");
});

test("failed CTA, implementation, or accessibility evidence produces a failed gate", () => {
  const audit = { ...sourceAudit(), project: { routeInventory: ["/"], filesInspected: 1, filesDiscovered: 1 }, pageIntelligence: { pages: [{ route: "/", type: "landing", ctas: [{ id: "cta", destinationStatus: "internal-route-found", functionalCheck: { status: "FAILED" } }] }], journey: { edges: [], terminals: [] } } };
  const report = buildQualityReport({ audit, implementation: { status: "FAILED" }, browser: { status: "PASS", verified: true, viewportRuns: Array(6).fill({ status: "PASS" }), routeCoverage: { status: "PASS" }, ctaCoverage: { status: "PASS" }, visualReview: { status: "PASS" }, accessibility: { automated: "FAILED", manual: "PASS" } } });
  assert.equal(report.gates.find(gate => gate.id === "page-and-cta-coverage").status, "FAILED");
  assert.equal(report.gates.find(gate => gate.id === "implementation").status, "FAILED");
  assert.equal(report.gates.find(gate => gate.id === "accessibility").status, "FAILED");
  assert.equal(report.status, "FAILED");
});

test("quality CLI validates inputs and writes a durable report", async () => {
  assert.throws(() => parseQualityArgs([]), /--audit FILE/);
  assert.throws(() => parseQualityArgs(["--audit", "a", "--out", "b", "--bad"]), /Unknown option/);
  const dir = await mkdtemp(join(tmpdir(), "unslop-quality-"));
  try {
    const audit = join(dir, "audit.json"), out = join(dir, "qa.json");
    await writeFile(audit, JSON.stringify(sourceAudit()));
    const result = await runQualityReport({ audit, out });
    assert.equal(result.status, "PARTIAL");
    assert.equal(JSON.parse(await readFile(out, "utf8")).status, "PARTIAL");
  } finally { await rm(dir, { recursive: true, force: true }); }
});
