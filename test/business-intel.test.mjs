import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildBusinessIntelligence,
  renderBusinessBrief,
  renderCompetitorLandscape,
  renderPositioning,
  renderOpportunityMap,
  renderRecommendedSitemap,
  renderResearchTemplate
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
  assert.match(intel.competitors[0].visibleThemes.map((item) => item.term).join(" "), /request/);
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
