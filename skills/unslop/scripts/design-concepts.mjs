import { createHash } from "node:crypto";

export const DESIGN_CONCEPT_SCHEMA_VERSION = 1;
const hash = (value) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const DIRECTIONS = [
  { id: "editorial", archetype: "Editorial narrative", product: "Put the page goal into a clear story", character: "Measured and distinctive", world: "Use approved brand assets and existing evidence", moments: "One lead visual and one proof moment", signature: "Strong typographic pacing", layout: ["hero-intro", "benefits-context", "product-demo", "social-proof", "feature-capability", "faq-objections", "form-contact"] },
  { id: "workbench", archetype: "Product workbench", product: "Show how the product supports the task", character: "Precise and instrumented", world: "Use real interface captures when available", moments: "Product demonstration leads the hierarchy", signature: "Information-rich split composition", layout: ["product-demo", "hero-intro", "feature-capability", "process", "data-module", "social-proof", "form-contact"] },
  { id: "conversion", archetype: "Conversion sequence", product: "Make the next useful action easy to understand", character: "Direct and reassuring", world: "Keep trust evidence close to decisions", moments: "A focused proof sequence and clear action", signature: "Progressive disclosure with calm chrome", layout: ["social-proof", "hero-intro", "benefits-context", "feature-capability", "pricing-comparison", "faq-objections", "form-contact"] }
];

const roleFor = (section) => section.role || "unknown-custom";
const contains = (page, role) => page.sections.some((section) => roleFor(section) === role);

function orderedSections(page, direction) {
  const sections = page.sections.filter((section) => !["site-header", "navigation", "site-footer"].includes(roleFor(section)));
  if (!sections.length) return [{ id: `inherited-${page.route}`, role: "unknown-custom", layout: "preserve-existing-order", component: "ExistingPageSection", contentPolicy: "Preserve approved source content; do not synthesize facts.", ctaIds: [] }];
  const byRole = new Map(sections.map((section) => [roleFor(section), section]));
  const ordered = direction.layout.map((role) => byRole.get(role)).filter(Boolean);
  const used = new Set(ordered.map((section) => section.id));
  for (const section of sections) if (!used.has(section.id)) ordered.push(section);
  return ordered.map((section, index) => ({
    id: section.id,
    role: roleFor(section),
    order: index + 1,
    layout: page.type === "dashboard" ? `workspace-${direction.id}-information-priority` : direction.id === "editorial" ? "narrative-flow" : direction.id === "workbench" ? "product-demonstration-led" : "decision-sequence",
    component: section.element === "form" ? "ExistingForm" : page.type === "dashboard" ? "ExistingWorkspaceModule" : "ExistingSection",
    contentPolicy: "Keep approved source copy and evidence; no content shortening or new factual claims.",
    sourceSectionId: section.id,
    ctaIds: page.ctas.filter((cta) => cta.section === section.id).map((cta) => cta.id)
  }));
}

function makeConcept(page, index, { auditRunId = null, sourceRevision = null, tokens = {} } = {}) {
  const direction = DIRECTIONS[index];
  const dashboard = page.type === "dashboard";
  const sections = orderedSections(page, direction);
  const concept = {
    schemaVersion: DESIGN_CONCEPT_SCHEMA_VERSION,
    id: `C-${hash([page.route, direction.id, auditRunId]).slice(0, 12)}`,
    parentAuditRun: auditRunId,
    sourceRevision,
    page: { route: page.route, template: page.type, classificationConfidence: page.confidence, pageEvidence: page.evidence },
    direction: { archetype: dashboard ? `Workspace: ${direction.archetype}` : direction.archetype, rationale: direction.product, fiveLines: { product: direction.product, character: direction.character, world: direction.world, moments: direction.moments, signature: direction.signature } },
    tokens: { color: tokens.color || "inherit-existing-brand-tokens", typography: tokens.typography || direction.id + "-hierarchy", spacing: direction.id + "-scale", radii: "inherit-existing-brand-tokens", borders: "role-based", shadows: "use-only-where-depth-is-needed", motion: "purposeful-and-reduced-motion-aware", breakpoints: { mobile: "<= 767px", tablet: "768-1023px", desktop: ">= 1024px" } },
    chrome: { header: "retain-shared-site-chrome", footer: "retain-shared-site-chrome", dashboard: dashboard ? "persistent-workspace-navigation-and-controls" : null },
    sections,
    sectionAlternatives: sections.filter((section) => ["hero-intro", "product-demo", "feature-capability", "social-proof", "pricing-comparison", "faq-objections", "form-contact", "data-module"].includes(section.role)).map((section) => ({ sectionId: section.id, alternative: direction.id + "-alternative", preservesRole: section.role, contentPolicy: section.contentPolicy })),
    responsive: { desktop: "Use the declared section composition.", tablet: "Reflow multi-column groups and keep action order unchanged.", mobile: "Use a single readable flow; retain all sections and reachable controls." },
    constraints: { unsupportedClaimsAllowed: false, fabricatedProofAllowed: false, generatedAssetsAuthorized: false, imageSources: [], performance: "avoid loading unapproved heavy assets", accessibility: "Preserve semantic controls; keyboard, contrast, reflow and reduced-motion verification NOT_RUN." },
    preview: { entryPoint: null, status: "NOT_RUN", reason: "No isolated browser prototype or screenshot was generated." },
    limitations: ["This is a structured design direction manifest, not a rendered or interactive preview.", "No image generation or remote provider was used.", "Runtime accessibility, responsive rendering and interaction behavior were not tested."],
    generation: { provider: "deterministic", model: null, cost: null },
    approval: { state: "NOT_APPROVED", inputHash: hash({ page, direction, tokens }) }
  };
  concept.manifestHash = hash(concept);
  return concept;
}

export function validateConcept(concept) {
  const errors = [];
  if (concept?.schemaVersion !== DESIGN_CONCEPT_SCHEMA_VERSION) errors.push("Unsupported concept schema.");
  if (!concept?.id || !concept.page?.route || !concept.direction?.fiveLines) errors.push("Concept identity, route and direction are required.");
  if (!Array.isArray(concept.sections) || concept.sections.length === 0) errors.push("A concept must compose at least one page section.");
  if (!concept?.approval?.inputHash || concept.approval.state === "APPROVED") errors.push("Generated concepts must bind to inputs and remain unapproved.");
  if (concept?.constraints?.unsupportedClaimsAllowed !== false || concept?.constraints?.fabricatedProofAllowed !== false) errors.push("Concepts must prohibit unsupported claims and fabricated proof.");
  const ids = new Set();
  for (const section of concept?.sections || []) {
    if (!section.id || !section.role) errors.push("Every composed section needs an id and role.");
    if (ids.has(section.id)) errors.push("Section IDs must be unique.");
    ids.add(section.id);
  }
  return { valid: errors.length === 0, errors };
}

export function generateDesignConcepts(pageIntelligence, { auditRunId = null, sourceRevision = null, tokens = {} } = {}) {
  const pages = (pageIntelligence?.pages || []).filter((page) => page.type !== "unknown");
  const results = pages.map((page) => {
    const concepts = DIRECTIONS.map((_, index) => makeConcept(page, index, { auditRunId, sourceRevision, tokens }));
    const validation = concepts.map(validateConcept);
    const distinctAxes = ["section composition", "hierarchy", "demonstration placement", "content grouping", "conversion sequence"];
    const differenceReport = { status: "STRUCTURALLY_DISTINCT", comparisonAxes: distinctAxes.map((axis) => ({ axis, concepts: Object.fromEntries(concepts.map((concept) => [concept.id, concept.direction.archetype])) })), rationale: "The manifests vary section ordering, component treatment and page narrative; preview evidence is still NOT_RUN." };
    return { route: page.route, status: concepts.length === 3 && validation.every((item) => item.valid) ? "PARTIAL" : "FAILED", concepts, validation, differenceReport, reason: "Exactly three deterministic manifests were generated; all previews remain NOT_RUN pending isolated browser prototypes." };
  });
  return { schemaVersion: DESIGN_CONCEPT_SCHEMA_VERSION, run: { status: results.length && results.every((result) => result.concepts.length === 3 && result.validation.every((item) => item.valid)) ? "PARTIAL" : "PARTIAL", provider: "deterministic", createdAt: new Date().toISOString() }, pages: results, skippedPages: (pageIntelligence?.pages || []).filter((page) => page.type === "unknown").map((page) => ({ route: page.route, status: "NOT_ELIGIBLE", reason: "Page type is unknown; concepts must not silently assume a generic page template." })) };
}

export function checkConceptCombination(concepts, sectionSelections) {
  const byId = new Map(concepts.map((concept) => [concept.id, concept]));
  const selected = [];
  const errors = [];
  for (const [sectionId, conceptId] of Object.entries(sectionSelections || {})) {
    const concept = byId.get(conceptId);
    const section = concept?.sections.find((item) => item.id === sectionId);
    if (!section) errors.push({ sectionId, conceptId, reason: "Section or concept is unavailable." });
    else selected.push({ sectionId, conceptId, role: section.role, tokenSet: concept.tokens });
  }
  const mixedTokenSets = new Set(selected.map((item) => JSON.stringify(item.tokenSet))).size > 1;
  return { status: errors.length ? "INVALID" : mixedTokenSets ? "REVIEW_REQUIRED" : "COHERENCE_REVIEW_REQUIRED", selections: selected, errors, warnings: mixedTokenSets ? ["Selected concepts use different page-wide token sets; reconcile global tokens before approval."] : ["Section composition needs human review for hierarchy, shared chrome and responsive continuity."], approvalAllowed: false };
}
