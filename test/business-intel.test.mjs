import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildBusinessIntelligence,
  renderBusinessBrief,
  renderCompetitorLandscape,
  renderPositioning,
  renderOpportunityMap,
  renderRecommendedSitemap,
  renderResearchTemplate,
  validateBusinessResearch,
  validateAiProviderConfig,
  generateAiResearchReview
} from "../skills/unslop/scripts/business-intel.mjs";

const siteInventory = {
  startUrl: "https://relaydesk.example",
  warnings: [],
  failures: [],
  analysis: {
    findings: [
      { severity: "medium", type: "duplicate-title", url: "https://relaydesk.example/pricing", message: "Two pages share a title.", evidence: "RelayDesk" }
    ]
  },
  pages: [
    {
      url: "https://relaydesk.example/",
      finalUrl: "https://relaydesk.example/",
      status: 200,
      depth: 0,
      links: ["https://relaydesk.example/pricing"],
      data: {
        title: "RelayDesk | Work requests",
        description: "Track incoming work requests.",
        h1: ["Keep incoming work visible"],
        headings: [{ level: 1, text: "Keep incoming work visible" }, { level: 2, text: "Assign clear ownership" }],
        wordCount: 220, ctas: ["Request a demo"], links: [], imagesMissingAlt: 0
      }
    }
  ]
};
const research = {
  business: {
    name: "RelayDesk",
    website: "https://relaydesk.example",
    category: "Work request tracking",
    offer: "A shared queue for work requests",
    audiences: ["Operations leads at service businesses"],
    problems: ["Requests arrive across disconnected channels"],
    outcomes: ["Clearer ownership of incoming work"],
    mechanism: "Capture requests, assign an owner and track status",
    differentiators: ["A workflow designed around request ownership"],
    conversionGoal: "Request a demo",
    markets: ["English-speaking markets"],
    brandVoice: ["Direct", "Calm", "Practical"],
    proofAvailable: [],
    pricingModel: "",
    notes: "Fictional test fixture."
  },
  evidence: [
    {
      id: "evidence-001", kind: "first-party", status: "user-provided",
      claim: "Product provides a shared request queue.",
      sourceTitle: "Product brief", sourceUrl: "https://relaydesk.example/product",
      publishedAt: "", accessedAt: "2026-12-01", notes: ""
    },
    {
      id: "evidence-002", kind: "competitor-observation", status: "verified",
      claim: "Competitor homepage presents project intake as its main message.",
      sourceTitle: "Competitor homepage", sourceUrl: "https://queueboard.example/",
      publishedAt: "", accessedAt: "2026-12-01", notes: "Visible homepage wording."
    }
  ],
  competitors: [
    {
      name: "QueueBoard",
      website: "https://queueboard.example",
      positioning: "A project intake workspace",
      audiences: ["Operations teams"],
      offers: ["Request intake"],
      evidenceIds: ["evidence-002"],
      observations: [
        { area: "Homepage message", claim: "Presents project intake as its primary value proposition.", evidenceIds: ["evidence-002"] }
      ]
    }
  ]
};

test("generates a sourced business brief and keeps supplied facts distinguishable", () => {
  const intel = buildBusinessIntelligence({ siteInventory, research });
  assert.equal(intel.business.name, "RelayDesk");
  assert.equal(intel.factLedger.find((row) => row.value === "A shared queue for work requests").status, "user-provided");
  assert.equal(intel.evidence[0].sourceUrl, "https://relaydesk.example/product");
  assert.match(renderBusinessBrief(intel), /Evidence ledger/);
  assert.match(renderBusinessBrief(intel), /user-provided/);
});

test("generates positioning hypotheses only when minimum business inputs exist", () => {
  const intel = buildBusinessIntelligence({ siteInventory, research });
  assert.equal(intel.positioning.status, "draft-hypotheses");
  assert.ok(intel.positioning.options.some((item) => item.angle === "Outcome-led"));
  assert.match(renderPositioning(intel), /Draft hypotheses for validation/);
  const empty = buildBusinessIntelligence({ siteInventory, research: { business: {}, competitors: [], evidence: [] } });
  assert.equal(empty.positioning.status, "insufficient-business-context");
  assert.equal(empty.positioning.options.length, 0);
  assert.match(renderPositioning(empty), /not enough business context/i);
});

test("competitor observations retain their evidence references and current caveats", () => {
  const intel = buildBusinessIntelligence({ siteInventory, research });
  assert.equal(intel.competitors.length, 1);
  assert.equal(intel.competitors[0].observations[0].evidenceIds[0], "evidence-002");
  assert.equal(intel.competitors[0].observations[0].evidenceStatus[0], "verified");
  assert.match(renderCompetitorLandscape(intel), /not product quality, market share or customer sentiment/);
  assert.match(renderCompetitorLandscape(intel), /evidence-002/);
});

test("maps supplied competitor crawls by origin and summarizes observed site structure", () => {
  const competitorInventory = {
    startUrl: "https://queueboard.example/",
    warnings: [],
    pages: [{
      url: "https://queueboard.example/",
      status: 200,
      data: {
        title: "QueueBoard project intake",
        h1: ["Bring project requests together"],
        headings: [{ level: 1, text: "Bring project requests together" }, { level: 2, text: "Route every request" }],
        ctas: ["Book a demo"], wordCount: 210
      }
    }]
  };
  const intel = buildBusinessIntelligence({ siteInventory, research, competitorInventories: [competitorInventory] });
  assert.equal(intel.competitors[0].crawledPages, 1);
  assert.ok(intel.competitors[0].pageTypes.includes("homepage"));
  assert.match(intel.competitors[0].visibleThemes.map((item) => item.term).join(" "), /project/);
});

test("flags missing competitor evidence references instead of silently accepting them", () => {
  const input = structuredClone(research);
  input.competitors[0].observations[0].evidenceIds = ["missing-source"];
  const intel = buildBusinessIntelligence({ siteInventory, research: input });
  assert.deepEqual(intel.invalidEvidenceReferences, ["MISSING:missing-source"]);
});

test("recommends a sitemap while marking evidence-dependent pages conditional", () => {
  const intel = buildBusinessIntelligence({ siteInventory, research });
  const paths = intel.recommendedSitemap.map((page) => page.slug);
  assert.ok(paths.includes("/pricing"));
  assert.ok(paths.includes("/about"));
  assert.ok(paths.includes("/contact"));
  assert.equal(intel.recommendedSitemap.find((page) => page.slug === "/pricing").condition, "conditional");
  assert.match(renderRecommendedSitemap(intel), /future architecture/);
});

test("opportunity map includes site issues and clearly labels competitor gaps as hypotheses", () => {
  const intel = buildBusinessIntelligence({ siteInventory, research });
  assert.ok(intel.opportunities.some((item) => item.area === "On-site quality"));
  assert.ok(intel.opportunities.some((item) => item.area === "Information architecture"));
  assert.match(renderOpportunityMap(intel), /not proof of demand/);
});

test("research template contains distinct business, evidence and competitor sections", () => {
  const template = renderResearchTemplate();
  assert.ok(template.business);
  assert.ok(template.evidence.length > 0);
  assert.ok(template.competitors.length > 0);
  assert.equal(template.evidence[0].status, "user-provided");
});

test("CLI creates a template and writes the complete intelligence package", () => {
  const dir = mkdtempSync(join(tmpdir(), "unslop-business-intel-"));
  const script = join(dirname(fileURLToPath(import.meta.url)), "..", "skills", "unslop", "scripts", "business-intel.mjs");
  try {
    const templatePath = join(dir, "research-template.json");
    const templateRun = spawnSync(process.execPath, [script, "--template", templatePath], { encoding: "utf8", timeout: 10000 });
    assert.equal(templateRun.status, 0, templateRun.stderr);
    assert.ok(JSON.parse(readFileSync(templatePath, "utf8")).business);

    const sitePath = join(dir, "site.json");
    const researchPath = join(dir, "research.json");
    const outputPath = join(dir, "output");
    writeFileSync(sitePath, JSON.stringify(siteInventory));
    writeFileSync(researchPath, JSON.stringify(research));
    const run = spawnSync(process.execPath, [
      script, "--site", sitePath, "--research", researchPath, "--out", outputPath
    ], { encoding: "utf8", timeout: 10000 });
    assert.equal(run.status, 0, run.stderr);
    const expected = [
      "business-intelligence.json", "business-brief.md", "competitor-landscape.md",
      "positioning-options.md", "opportunity-map.md", "recommended-sitemap.md"
    ];
    for (const file of expected) assert.ok(readFileSync(join(outputPath, file), "utf8").length > 0, file + " should be created");
    const output = JSON.parse(readFileSync(join(outputPath, "business-intelligence.json"), "utf8"));
    assert.equal(output.business.name, "RelayDesk");
    assert.equal(output.competitors.length, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});


test("research validator checks source IDs, URLs and schema while allowing incomplete drafts", () => {
  const incomplete = validateBusinessResearch({ business: {}, evidence: [], competitors: [] });
  assert.equal(incomplete.valid, true);
  assert.ok(incomplete.missingInputs.includes("Business name"));
  assert.ok(incomplete.warnings.some((item) => /No source records/.test(item)));

  const invalid = structuredClone(research);
  invalid.business.audiences = "Operations teams";
  invalid.evidence[0].status = "invented-status";
  invalid.competitors[0].website = "javascript:alert(1)";
  invalid.competitors[0].observations = "not-an-array";
  const report = validateBusinessResearch(invalid);
  assert.equal(report.valid, false);
  assert.ok(report.errors.some((item) => /business.audiences/.test(item)));
  assert.ok(report.errors.some((item) => /unsupported status/.test(item)));
  assert.ok(report.errors.some((item) => /http or https/.test(item)));
  assert.ok(report.errors.some((item) => /observations must be an array/.test(item)));
});

test("business facts retain linked evidence provenance in intelligence and reports", () => {
  const input = structuredClone(research);
  input.business.evidenceRefs = { offer: ["evidence-001"] };
  const intel = buildBusinessIntelligence({ siteInventory, research: input });
  const offer = intel.factLedger.find((item) => item.label === "Offer");
  assert.equal(offer.status, "user-provided");
  assert.deepEqual(offer.evidence, ["evidence-001"]);
  assert.match(renderBusinessBrief(intel), /Business fact provenance/);
  assert.match(renderBusinessBrief(intel), /evidence-001/);

  input.evidence[0].status = "verified";
  const verified = buildBusinessIntelligence({ siteInventory, research: input });
  assert.equal(verified.factLedger.find((item) => item.label === "Offer").status, "verified");
});

test("missing business evidence references are surfaced as invalid references", () => {
  const input = structuredClone(research);
  input.business.evidenceRefs = { offer: ["missing-evidence"] };
  const intel = buildBusinessIntelligence({ siteInventory, research: input });
  assert.ok(intel.invalidEvidenceReferences.includes("MISSING:missing-evidence"));
  assert.ok(intel.researchQuality.warnings.some((item) => /missing evidence ID/.test(item)));
});


test("AI provider settings default to deterministic and validate secure endpoint configuration", () => {
  assert.deepEqual(validateAiProviderConfig({}), { provider: "deterministic" });
  assert.deepEqual(validateAiProviderConfig({ provider: "ollama", model: "qwen3" }), {
    provider: "ollama", baseUrl: "http://127.0.0.1:11434", model: "qwen3"
  });
  assert.throws(() => validateAiProviderConfig({
    provider: "openai-compatible", baseUrl: "http://api.example.com/v1", model: "example", apiKeyEnv: "API_KEY"
  }), /Use HTTPS for remote AI providers/);
  assert.throws(() => validateAiProviderConfig({
    provider: "openai-compatible", baseUrl: "https://api.example.com/v1", model: "example", apiKeyEnv: "bad-name"
  }), /environment-variable name/);
});

test("Ollama review sends a bounded evidence-aware payload and marks output as unverified", async () => {
  let requestUrl = "";
  let requestOptions;
  const review = await generateAiResearchReview({
    providerConfig: { provider: "ollama", model: "qwen3" },
    research: {
      business: { name: "Example", offer: "A supported service", notes: "DO NOT SEND THIS INTERNAL NOTE", evidenceRefs: { offer: ["source-001"] } },
      evidence: [{ id: "source-001", status: "user-provided", claim: "Owner supplied", notes: "Internal note excluded" }],
      competitors: [{ name: "Alternative", website: "https://alternative.example", observations: [{ area: "Homepage", claim: "Visible public statement", evidenceIds: ["source-001"] }] }]
    },
    intelligence: { site: { pagesCrawled: 2, findings: [] }, opportunities: [] },
    fetchImpl: async (url, options) => {
      requestUrl = url;
      requestOptions = options;
      return { ok: true, json: async () => ({ message: { content: "## Evidence gaps\nCheck the source before using this claim." } }) };
    }
  });
  assert.equal(requestUrl, "http://127.0.0.1:11434/api/chat");
  const sent = JSON.parse(requestOptions.body);
  assert.equal(sent.stream, false);
  assert.equal(requestOptions.redirect, "error");
  assert.doesNotMatch(sent.messages[1].content, /DO NOT SEND THIS INTERNAL NOTE|Internal note excluded/);
  assert.match(sent.messages[1].content, /"evidenceRefs":\{"offer":\["source-001"\]\}/);
  assert.match(review, /AI-generated interpretation/);
  assert.match(review, /## Evidence gaps/);
});

test("OpenAI-compatible review reads the secret from the environment, not provider settings", async () => {
  let requestUrl = "";
  let requestOptions;
  const review = await generateAiResearchReview({
    providerConfig: {
      provider: "openai-compatible", baseUrl: "https://api.example.test/v1",
      model: "review-model", apiKeyEnv: "UNSLOP_TEST_TOKEN"
    },
    research: { business: { name: "Example" }, evidence: [], competitors: [] },
    intelligence: {},
    env: { UNSLOP_TEST_TOKEN: "not-for-project-files" },
    fetchImpl: async (url, options) => {
      requestUrl = url;
      requestOptions = options;
      return { ok: true, json: async () => ({ choices: [{ message: { content: "Review complete." } }] }) };
    }
  });
  assert.equal(requestUrl, "https://api.example.test/v1/chat/completions");
  assert.equal(requestOptions.headers.authorization, "Bearer not-for-project-files");
  assert.match(review, /review-model/);
  assert.deepEqual(validateAiProviderConfig({
    provider: "openai-compatible", baseUrl: "https://api.example.test/v1", model: "review-model", apiKeyEnv: "UNSLOP_TEST_TOKEN", apiKey: "never-store"
  }), {
    provider: "openai-compatible", baseUrl: "https://api.example.test/v1", model: "review-model", apiKeyEnv: "UNSLOP_TEST_TOKEN"
  });
});

test("deterministic mode never calls an AI service", async () => {
  let called = false;
  await assert.rejects(generateAiResearchReview({
    providerConfig: { provider: "deterministic" }, research: {}, intelligence: {},
    fetchImpl: async () => { called = true; }
  }), /AI review is disabled/);
  assert.equal(called, false);
});


test("OpenAI-compatible review refuses missing environment credentials without making a request", async () => {
  let called = false;
  await assert.rejects(generateAiResearchReview({
    providerConfig: { provider: "openai-compatible", model: "model", apiKeyEnv: "MISSING_UNSLOP_KEY" },
    research: {}, intelligence: {}, env: {},
    fetchImpl: async () => { called = true; }
  }), /environment variable is not set/);
  assert.equal(called, false);
});

test("AI review rejects oversized research before making a request", async () => {
  let called = false;
  await assert.rejects(generateAiResearchReview({
    providerConfig: { provider: "ollama", model: "qwen3" },
    research: { business: { offer: "x".repeat(101_000) }, evidence: [], competitors: [] },
    intelligence: {},
    fetchImpl: async () => { called = true; }
  }), /maximum 100 KB/);
  assert.equal(called, false);
});

test("business analysis rejects invalid fields, keeps existing routes and separates same-host competitors",()=>{
  assert.throws(()=>buildBusinessIntelligence({research:{business:{},evidence:[{id:"a",kind:42}]}}),/kind must be text/);
  const pages=["/","/services","/pricing","/customer-story","/resources","/contact","/about"].map(path=>({url:"https://pricing.example"+path,data:{title:"Example"}}));
  const competitors=["a","b"].map(name=>({name,website:"https://example.org/"+name,observations:[{area:"Site",claim:"Text",evidenceIds:["alpha","missing"]}]}));
  const evidence=[{id:"alpha",status:"verified",claim:"Text",sourceTitle:"Source"}];
  const intel=buildBusinessIntelligence({siteInventory:{pages},research:{business:{},competitors,evidence},
    competitorInventories:competitors.map(c=>({startUrl:c.website,pages:[{url:c.website,data:{title:c.name}}]}))});
  assert.deepEqual(intel.competitors.map(c=>c.pages[0].title),["a","b"]);
  assert.deepEqual(intel.competitors[0].observations[0].evidenceStatus,["verified","missing"]);
  assert.equal(intel.recommendedSitemap.filter(p=>p.condition==="keep").length,7);
  assert.ok(intel.site.pageTypes.includes("case-study"));
  assert.ok(intel.site.pageTypes.includes("product-or-service"));
});

test("partial AI results cannot be treated as final",async()=>{
  const providerConfig={provider:"ollama",model:"mock"};
  for(const reply of [{done:false,message:{content:"partial"}},{done_reason:"length",message:{content:"partial"}}])
    await assert.rejects(generateAiResearchReview({providerConfig,fetchImpl:async()=>Response.json(reply)}),/incomplete/);
  await assert.rejects(generateAiResearchReview({providerConfig,fetchImpl:async()=>Response.json({message:{content:"अ".repeat(18000)}})}),/50 KB/);
});
