import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Script } from "node:vm";
import { createDashboardServer, parseSections, parseClaimLedger } from "../skills/unslop/scripts/content-dashboard.mjs";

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

test("dashboard demo recorder script passes Node syntax checking", () => {
  const recorder = fileURLToPath(new URL("../scripts/record-content-dashboard-demo.mjs", import.meta.url));
  const result = spawnSync(process.execPath, ["--check", recorder], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr || result.stdout);
});
