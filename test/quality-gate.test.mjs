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

test("a provider's PASS label alone cannot satisfy browser or release gates", () => {
  const report = buildQualityReport({ audit: sourceAudit(), browser: { status: "PASS" } });
  assert.equal(report.gates.find(gate => gate.id === "browser-visual-functional").status, "PARTIAL");
  assert.equal(report.status, "PARTIAL");
  const verified = buildQualityReport({ audit: { ...sourceAudit(), project: { routeInventory: [], filesInspected: 1, filesDiscovered: 1 }, coverage: { status: "PASS", categories: Object.fromEntries(["source-code", "design-system", "content", "markup", "technical", "seo", "accessibility"].map(key => [key, { status: "PASS" }])) }, pageIntelligence: { pages: [], journey: { edges: [], terminals: [] } } }, concepts: { pages: [] }, specialists: { status: "PASS", results: [] }, browser: { status: "PASS", verified: true, viewportRuns: Array(6).fill({ status: "PASS" }), routeCoverage: { status: "PASS" }, ctaCoverage: { status: "PASS" }, visualReview: { status: "PASS" }, accessibility: { automated: "PASS", manual: "PASS", certification: "NOT_CLAIMED" } }, implementation: { status: "APPLIED_VERIFIED", tests: "PASS", browserQA: "PASS" } });
  assert.equal(verified.status, "PASS");
  assert.equal(verified.releaseRecommendation.includes("human release review"), true);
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
