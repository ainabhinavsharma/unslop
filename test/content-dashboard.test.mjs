import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Script } from "node:vm";
import { listRuns, sha256 } from "../skills/unslop/scripts/reliability.mjs";
import { createDashboardServer, parseSections, parseClaimLedger } from "../skills/unslop/scripts/content-dashboard.mjs";
import { generateDesignConcepts } from "../skills/unslop/scripts/design-concepts.mjs";

const sampleDraft = [
  "# Example homepage",
  "",
  "## Hero",
  "",
  "Make incoming work easier to understand.",
  "",
  "## How it works",
  "",
  "Capture requests, assign an owner and track progress."
].join("\n");

async function fixture() {
  const root = await mkdtemp(join(tmpdir(), "unslop-dashboard-"));
  const site = join(root, "website");
  const project = join(root, "project");
  await Promise.all([
    mkdir(join(project, "site"), { recursive: true }),
    mkdir(join(project, "strategy"), { recursive: true }),
    mkdir(join(project, "content-production", "content-drafts"), { recursive: true }),
    mkdir(site, { recursive: true })
  ]);
  await writeFile(join(project, "project.json"), JSON.stringify({
    schemaVersion: 1, name: "Example", website: "https://example.test",
    state: { implementation: "content-system-prepared" },
    files: {
      siteInventory: "site/site-inventory.json",
      approvedSitemap: "strategy/approved-sitemap.json",
      research: "business-research.json",
      intelligence: "strategy/business-intelligence.json"
    }
  }));
  await writeFile(join(project, "site", "site-inventory.json"), JSON.stringify({
    pages: [{
      url: "https://example.test/", finalUrl: "https://example.test/", links: [],
      data: { title: "Example", description: "Example site", h1: ["Example"], imagesMissingAlt: 0 }
    }]
  }));
  await writeFile(join(project, "strategy", "approved-sitemap.json"), JSON.stringify([
    { slug: "/", title: "Example homepage", purpose: "Explain the offer", audience: "Operations teams" }
  ]));
  await writeFile(join(project, "business-research.json"), JSON.stringify({ evidence: [], competitors: [] }));
  await writeFile(join(project, "strategy", "business-intelligence.json"), JSON.stringify({ competitors: [] }));
  await writeFile(join(project, "content-production", "content-drafts", "homepage.md"), sampleDraft);
  const original = '<main>\n<!-- UNSLOP:START / -->\nExisting content\n<!-- UNSLOP:END / -->\n</main>\n';
  await writeFile(join(site, "index.html"), original);
  await writeFile(join(site, ".unslop-content-map.json"), JSON.stringify({
    schemaVersion: 1, pages: [{ slug: "/", file: "index.html" }]
  }));
  const server = createDashboardServer({ projectDir: project, siteDir: site });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  const base = "http://127.0.0.1:" + address.port;
  return {
    root, project, site, server, base, original,
    cleanup: async () => {
      await new Promise((resolve) => server.close(resolve));
      await rm(root, { recursive: true, force: true });
    }
  };
}
async function post(base, path, body) {
  const response = await fetch(base + path, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body)
  });
  return { response, data: await response.json() };
}

test("section parsing gives deterministic identities and text hashes", () => {
  const first = parseSections(sampleDraft);
  const second = parseSections(sampleDraft);
  assert.equal(first.length, 3);
  assert.deepEqual(first.map((section) => section.id), second.map((section) => section.id));
  assert.equal(first[1].title, "Hero");
  assert.notEqual(first[1].hash, first[2].hash);
});

test("claim verification requires a verified evidence record and an explicit evidence ID", () => {
  const ledger = [
    "# Claim ledger", "",
    "| Claim | Type | Evidence ID / source | Allowed wording | Caveat | Status |",
    "|---|---|---|---|---|---|",
    "| Product provides request routing | Capability | evidence-01 | Routes requests | None | Verified |",
    "| Product is the leading platform | Superlative |  | Avoid | None | Verified |",
    "| Users save time | Outcome | evidence-02 | [Approved wording] | Unmeasured | Verified |"
  ].join("\n");
  const evidence = [
    { id: "evidence-01", status: "verified" },
    { id: "evidence-02", status: "user-provided" }
  ];
  const rows = parseClaimLedger(ledger, evidence);
  assert.equal(rows[0].verified, true);
  assert.equal(rows[1].verified, false);
  assert.match(rows[1].issue, /evidence ID/);
  assert.equal(rows[2].verified, false);
  assert.match(rows[2].issue, /not marked verified/);
});

test("dashboard saves drafts, invalidates stale reviews and publishes only fully approved copy", async () => {
  const f = await fixture();
  try {
    const initialResponse = await fetch(f.base + "/api/state");
    assert.equal(initialResponse.status, 200);
    const initial = await initialResponse.json();
    assert.equal(initial.stats.pages, 1);
    assert.equal(initial.pages[0].hasDraft, true);
    assert.equal(initial.siteConfigured, true);
    const runs = await listRuns(f.project);
    assert.equal(runs[0].scope.path, "/api/state");
    assert.equal(runs[0].status, "PASS");

    const sections = initial.pages[0].sections;
    let result = await post(f.base, "/api/review", {
      slug: "/", sectionId: sections[1].id, status: "approved"
    });
    assert.equal(result.response.status, 200);

    const edited = sampleDraft.replace("Make incoming work easier to understand.", "Bring requests into one clear workspace.");
    result = await post(f.base, "/api/save-draft", { slug: "/", content: edited });
    assert.equal(result.response.status, 200);
    const afterEdit = await (await fetch(f.base + "/api/state")).json();
    assert.equal(afterEdit.pages[0].sections[1].reviewStatus, "pending");

    result = await post(f.base, "/api/publish", { slug: "/" });
    assert.equal(result.response.status, 400);
    assert.match(result.data.error, /every current content section/i);

    for (const section of afterEdit.pages[0].sections) {
      result = await post(f.base, "/api/review", {
        slug: "/", sectionId: section.id, status: "approved"
      });
      assert.equal(result.response.status, 200);
    }
    result = await post(f.base, "/api/publish", { slug: "/" });
    assert.equal(result.response.status, 200, result.data.error);
    assert.equal(result.data.result.file, "index.html");
    assert.equal(result.data.result.backup, "index.html.unslop.bak");
    const published = await readFile(join(f.site, "index.html"), "utf8");
    const backup = await readFile(join(f.site, "index.html.unslop.bak"), "utf8");
    assert.ok(published.includes("Bring requests into one clear workspace."));
    assert.equal(backup, f.original);
    const finalState = await (await fetch(f.base + "/api/state")).json();
    assert.equal(finalState.pages[0].status, "published");
  } finally {
    await f.cleanup();
  }
});

test("dashboard surfaces and can recover an interrupted transaction", async () => {
  const f = await fixture();
  try {
    const directory = join(f.project, ".unslop", "journals");
    await mkdir(directory, { recursive: true });
    await writeFile(join(f.project, "interrupted.txt"), "partial result");
    await writeFile(join(directory, "interrupted-test.json"), JSON.stringify({
      schemaVersion: 1, transactionId: "interrupted-test", status: "recovery_required",
      entries: [{ root: "project", path: "interrupted.txt", originalSha256: null, resultSha256: sha256("partial result"), backupPath: ".unslop/backups/interrupted-test/0.bak", state: "applied" }]
    }));
    const state = await (await fetch(f.base + "/api/state")).json();
    assert.equal(state.recovery.status, "BLOCKED");
    assert.equal(state.recovery.incompleteTransactions[0].transactionId, "interrupted-test");
    const result = await post(f.base, "/api/recover-transaction", { transactionId: "interrupted-test" });
    assert.equal(result.response.status, 200, result.data.error);
    assert.equal(result.data.result.status, "rolled_back");
    assert.equal(result.data.state.recovery.status, "PASS");
    await assert.rejects(readFile(join(f.project, "interrupted.txt")), { code: "ENOENT" });
  } finally { await f.cleanup(); }
});

test("publishing rejects unfinished starter placeholders even after section review", async () => {
  const f = await fixture();
  try {
    const placeholderDraft = "# Example homepage\n\n## Hero\n\n[Write a specific headline.]\n";
    const saved = await post(f.base, "/api/save-draft", { slug: "/", content: placeholderDraft });
    assert.equal(saved.response.status, 200);
    const current = await (await fetch(f.base + "/api/state")).json();
    for (const section of current.pages[0].sections) {
      const reviewed = await post(f.base, "/api/review", {
        slug: "/", sectionId: section.id, status: "approved"
      });
      assert.equal(reviewed.response.status, 200);
    }
    const published = await post(f.base, "/api/publish", { slug: "/" });
    assert.equal(published.response.status, 400);
    assert.match(published.data.error, /unfinished starter placeholders/);
    assert.equal(await readFile(join(f.site, "index.html"), "utf8"), f.original);
  } finally {
    await f.cleanup();
  }
});

test("dashboard browser script is syntactically valid JavaScript", async () => {
  const html = await readFile(new URL("../skills/unslop/dashboard/index.html", import.meta.url), "utf8");
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length, 1, "dashboard should contain one inline application script");
  assert.doesNotThrow(() => new Script(scripts[0][1], { filename: "dashboard/index.html" }));
  const many = String.fromCharCode(36, 36);
  for (const selector of ["[data-view]", "[data-go]", "[data-page]", "[data-review]", "[data-tab]", "[data-promote]"]) {
    assert.ok(scripts[0][1].includes(many + '("' + selector + '").forEach'), "multi-element selector must use $ for " + selector);
  }
});

import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

test("dashboard CLI documents itself for both --help and no-argument invocation", () => {
  const dashboard = fileURLToPath(new URL("../skills/unslop/scripts/content-dashboard.mjs", import.meta.url));
  for (const args of [[], ["--help"], ["-h"]]) {
    const result = spawnSync(process.execPath, [dashboard, ...args], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Unslop Content Intelligence Dashboard/);
    assert.match(result.stdout, /--project unslop-project/);
  }
});

test("dashboard demo recorder script passes Node syntax checking", () => {
  const recorder = fileURLToPath(new URL("../scripts/record-content-dashboard-demo.mjs", import.meta.url));
  const result = spawnSync(process.execPath, ["--check", recorder], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr || result.stdout);
});


test("dashboard saves guided research, returns validation and invalidates prior approvals", async () => {
  const f = await fixture();
  try {
    const manifestPath = join(f.project, "project.json");
    const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
    manifest.state.approvals = {
      positioning: { approvedAt: "2026-01-01T00:00:00.000Z" },
      sitemap: { approvedAt: "2026-01-01T00:00:00.000Z" }
    };
    manifest.state.intelligence = "ready-for-review";
    manifest.state.implementation = "content-system-prepared";
    await writeFile(manifestPath, JSON.stringify(manifest));

    const research = {
      business: {
        name: "Example Services",
        website: "https://example.test",
        offer: "A supported service for operations teams",
        audiences: ["Operations managers"],
        problems: ["Requests are difficult to track"],
        evidenceRefs: { offer: ["source-001"] }
      },
      evidence: [{
        id: "source-001", kind: "first-party", status: "user-provided",
        claim: "The service supports request tracking",
        sourceTitle: "Approved service overview",
        sourceUrl: "https://example.test/services",
        accessedAt: "2026-12-02"
      }],
      competitors: []
    };
    const saved = await post(f.base, "/api/save-research", { research });
    assert.equal(saved.response.status, 200, saved.data.error);
    assert.equal(saved.data.state.research.business.offer, research.business.offer);
    assert.equal(saved.data.state.researchQuality.valid, true);
    assert.equal(saved.data.state.researchQuality.counts.businessEvidenceLinks, 1);

    const updated = JSON.parse(await readFile(manifestPath, "utf8"));
    assert.equal(updated.state.intelligence, "stale");
    assert.equal(updated.state.implementation, "not-prepared");
    assert.equal(updated.state.approvals.positioning, null);
    assert.equal(updated.state.approvals.sitemap, null);
    assert.deepEqual(JSON.parse(await readFile(join(f.project, "business-research.json"), "utf8")), research);

    const invalid = structuredClone(research);
    invalid.business.audiences = "not-an-array";
    const rejected = await post(f.base, "/api/save-research", { research: invalid });
    assert.equal(rejected.response.status, 400);
    assert.match(rejected.data.error, /business\.audiences/);
    assert.deepEqual(JSON.parse(await readFile(join(f.project, "business-research.json"), "utf8")), research);
  } finally {
    await f.cleanup();
  }
});


test("dashboard provider settings default to deterministic and never persist credentials", async () => {
  const f = await fixture();
  try {
    const initial = await (await fetch(f.base + "/api/state")).json();
    assert.equal(initial.project.aiProvider.provider, "deterministic");

    const saved = await post(f.base, "/api/save-ai-provider", {
      providerConfig: {
        provider: "openai-compatible",
        baseUrl: "https://api.example.test/v1",
        model: "mock-model",
        apiKeyEnv: "UNSLOP_TEST_KEY",
        apiKey: "DO-NOT-STORE"
      }
    });
    assert.equal(saved.response.status, 200, saved.data.error);
    assert.equal(saved.data.state.project.aiProvider.provider, "openai-compatible");
    const manifest = JSON.parse(await readFile(join(f.project, "project.json"), "utf8"));
    assert.deepEqual(manifest.aiProvider, {
      provider: "openai-compatible",
      baseUrl: "https://api.example.test/v1",
      model: "mock-model",
      apiKeyEnv: "UNSLOP_TEST_KEY"
    });
    assert.doesNotMatch(JSON.stringify(manifest), /DO-NOT-STORE/);

    const missingConsent = await post(f.base, "/api/generate-ai-review", { consent: false });
    assert.equal(missingConsent.response.status, 400);
    assert.match(missingConsent.data.error, /Confirm that you agree/);
    assert.equal(await readFile(join(f.project, "strategy", "ai-review.md"), "utf8").catch(() => ""), "");
  } finally {
    await f.cleanup();
  }
});


test("dashboard keeps the original competitor messaging view alongside the guided research editor", async () => {
  const html = await readFile(new URL("../skills/unslop/dashboard/index.html", import.meta.url), "utf8");
  assert.match(html, /data-research-tab="research">Business research editor/);
  assert.match(html, /data-research-tab="landscape">Competitor messaging/);
  assert.match(html, /Compare visible positioning without copying competitor language/);
  assert.match(html, /S\.researchTab==="landscape"/);
});

test("design studio API persists idempotent review-only selections and detects stale inputs", async () => {
  const f = await fixture();
  try {
    await (await fetch(f.base + "/api/state")).json();
    const pageIntelligence = { pages: [{ route: "/", type: "landing", confidence: 0.9, evidence: [], sections: [{ id: "hero", role: "hero-intro", element: "section" }, { id: "proof", role: "social-proof", element: "section" }], ctas: [] }] };
    const report = generateDesignConcepts(pageIntelligence, { auditRunId: "audit-1", sourceRevision: "source-1" });
    await mkdir(join(f.project, ".unslop"), { recursive: true });
    const conceptsPath = join(f.project, ".unslop", "design-concepts.json");
    await writeFile(conceptsPath, JSON.stringify(report));
    const initial = await (await fetch(f.base + "/api/design-studio")).json();
    assert.equal(initial.status, "AVAILABLE", JSON.stringify(initial));
    const concept = initial.routes[0].concepts[0];
    const selections = Object.fromEntries(concept.sections.map(section => [section.id, concept.id]));
    const missingKey = await post(f.base, "/api/design-selection", { route: "/", selections });
    assert.equal(missingKey.response.status, 409);
    const saved = await post(f.base, "/api/design-selection", { route: "/", selections, idempotencyKey: "selection-save-001" });
    assert.equal(saved.response.status, 200, saved.data.error);
    assert.equal(saved.data.result.approval, "NOT_APPROVED");
    assert.equal(saved.data.result.stale, false);
    const replay = await post(f.base, "/api/design-selection", { route: "/", selections, idempotencyKey: "selection-save-001" });
    assert.equal(replay.data.result.replayed, true);
    const invalid = await post(f.base, "/api/design-selection", { route: "/", selections: { hero: "missing-concept" }, idempotencyKey: "selection-save-002" });
    assert.equal(invalid.response.status, 409);
    report.pages[0].concepts[0].manifestHash = "changed-input";
    await writeFile(conceptsPath, JSON.stringify(report));
    const stale = await (await fetch(f.base + "/api/design-studio")).json();
    assert.equal(stale.routes[0].stale, true);
  } finally { await f.cleanup(); }
});
