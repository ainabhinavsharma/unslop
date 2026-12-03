import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkConceptCombination, generateDesignConcepts, validateConcept } from "../skills/unslop/scripts/design-concepts.mjs";
import { parseConceptArgs, writeConceptReport } from "../skills/unslop/scripts/generate-design-concepts.mjs";

const pageIntelligence = { pages: [
  { route: "/", type: "landing", confidence: 0.9, evidence: [{ source: "route", value: "/" }], sections: [{ id: "s-hero", role: "hero-intro", element: "section" }, { id: "s-demo", role: "product-demo", element: "section" }, { id: "s-proof", role: "social-proof", element: "section" }, { id: "s-form", role: "form-contact", element: "form" }], ctas: [{ id: "cta-1", section: "s-form" }] },
  { route: "/admin", type: "dashboard", confidence: 0.85, evidence: [], sections: [{ id: "s-table", role: "data-module", element: "main" }], ctas: [] },
  { route: "/mystery", type: "unknown", confidence: 0, evidence: [], sections: [], ctas: [] }
] };

test("generates three validated, structurally different complete manifests with preview NOT_RUN", () => {
  const result = generateDesignConcepts(pageIntelligence, { auditRunId: "audit-1", sourceRevision: "abc123", tokens: { color: "brand-blue" } });
  assert.equal(result.pages.length, 2);
  assert.equal(result.pages[0].concepts.length, 3);
  assert.ok(result.pages.every((page) => page.concepts.every((concept) => validateConcept(concept).valid)));
  assert.equal(new Set(result.pages[0].concepts.map((concept) => concept.sections.map((section) => section.role).join(","))).size, 3);
  assert.ok(result.pages[0].concepts.every((concept) => concept.tokens.color === "brand-blue"));
  assert.ok(result.pages[0].concepts.every((concept) => concept.preview.status === "NOT_RUN"));
  assert.equal(result.pages[0].concepts[0].sections.find((section) => section.id === "s-form").contentPolicy.includes("approved"), true);
  assert.ok(result.skippedPages.some((page) => page.route === "/mystery"));
  assert.equal(result.pages[1].concepts[0].chrome.dashboard, "persistent-workspace-navigation-and-controls");
  assert.equal(result.run.status, "PARTIAL");
});

test("same palette does not collapse layout differences and section combinations require coherence review", () => {
  const concepts = generateDesignConcepts(pageIntelligence).pages[0].concepts;
  assert.notDeepEqual(concepts[0].sections.map((section) => section.role), concepts[1].sections.map((section) => section.role));
  const choices = { "s-hero": concepts[0].id, "s-demo": concepts[1].id };
  const result = checkConceptCombination(concepts, choices);
  assert.equal(result.status, "REVIEW_REQUIRED");
  assert.equal(result.approvalAllowed, false);
  assert.ok(result.warnings.some((warning) => /token/.test(warning)));
  assert.equal(checkConceptCombination(concepts, { missing: concepts[0].id }).status, "INVALID");
});

test("concept CLI validates arguments and writes auditable output", async () => {
  assert.throws(() => parseConceptArgs([]), /--audit FILE/);
  assert.throws(() => parseConceptArgs(["--audit", "x", "--out", "y", "--x"]), /Unknown option/);
  const dir = await mkdtemp(join(tmpdir(), "unslop-concepts-"));
  try {
    const auditPath = join(dir, "audit.json"), outputPath = join(dir, "concepts.json");
    await writeFile(auditPath, JSON.stringify({ run: { runId: "fixture" }, pageIntelligence, designTokens: {} }));
    const summary = await writeConceptReport({ auditPath, outputPath, sourceRevision: "revision" });
    assert.equal(summary.generatedPages, 2);
    assert.equal(JSON.parse(await readFile(outputPath, "utf8")).pages[0].concepts.length, 3);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
