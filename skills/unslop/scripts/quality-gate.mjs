export const QUALITY_REPORT_SCHEMA_VERSION = 1;
const PASS = "PASS", PARTIAL = "PARTIAL", NOT_RUN = "NOT_RUN", FAILED = "FAILED";
const REQUIRED_STATIC_CATEGORIES = ["source-code", "design-system", "content", "markup", "technical", "seo", "accessibility"];

export function buildQualityReport({ audit, concepts = null, specialists = null, browser = null, implementation = null, environment = {} }) {
  if (!audit || !audit.project || !audit.coverage || !Array.isArray(audit.pageIntelligence?.pages)) throw new TypeError("A source audit with page intelligence is required.");
  const pages = audit.pageIntelligence.pages;
  const routes = new Set(audit.project.routeInventory || []);
  const classifiedPaths = new Set(pages.map((page) => page.route));
  const routeGaps = [...routes].filter((route) => !classifiedPaths.has(route));
  const ctas = pages.flatMap((page) => page.ctas || []);
  const ctaStatuses = Object.fromEntries(["internal-route-found", "internal-route-unknown", "internal-not-resolved", "external-not-checked", "action-scheme", "form-action-not-run", "unsafe-action", "unknown", "same-page-anchor"].map((status) => [status, ctas.filter((cta) => cta.destinationStatus === status).length]));
  const categories = Object.values(audit.coverage.categories || {});
  const missingStaticCategories = REQUIRED_STATIC_CATEGORIES.filter((name) => audit.coverage.categories?.[name]?.status !== PASS);
  const sourceStatus = categories.some((category) => category.status === FAILED) ? FAILED : audit.coverage.status === PASS && routeGaps.length === 0 && missingStaticCategories.length === 0 ? PASS : PARTIAL;
  const conceptPages = concepts?.pages || [];
  const conceptStatus = !concepts ? NOT_RUN : conceptPages.every((page) => page.concepts?.length === 3 && page.validation?.every((item) => item.valid)) ? (conceptPages.every((page) => page.concepts.every((concept) => concept.preview?.status === PASS)) ? PASS : PARTIAL) : FAILED;
  const specialistResults = specialists?.results || [];
  const specialistStatus = !specialists ? NOT_RUN : specialists.status === PASS && specialistResults.every((item) => item.status === PASS) ? PASS : specialistResults.some((item) => item.status === FAILED || item.status === "TIMED_OUT") ? PARTIAL : PARTIAL;
  const browserStatus = !browser ? NOT_RUN : browser.status === FAILED ? FAILED : browser.status === PASS && browser.verified === true && browser.viewportRuns?.length >= 6 && browser.routeCoverage?.status === PASS && browser.ctaCoverage?.status === PASS && browser.visualReview?.status === PASS ? PASS : browser.status === NOT_RUN ? NOT_RUN : PARTIAL;
  const implementationStatus = !implementation ? NOT_RUN : implementation.status === "APPLIED_VERIFIED" && implementation.tests === PASS && implementation.browserQA === PASS ? PASS : PARTIAL;
  const accessibility = browser?.accessibility || { automated: NOT_RUN, manual: NOT_RUN, certification: "NOT_CLAIMED" };
  const gates = [
    { id: "source-audit", status: sourceStatus, evidence: { inspectedFiles: audit.project.filesInspected, discoveredFiles: audit.project.filesDiscovered, routeGaps, missingStaticCategories, categoryStatuses: audit.coverage.categories } },
    { id: "page-and-cta-coverage", status: routeGaps.length || ctas.some((cta) => cta.functionalCheck?.status !== PASS) ? PARTIAL : PASS, evidence: { discoveredRoutes: [...routes], classifiedPages: pages.length, routeGaps, ctas: ctas.length, ctaStatuses, graph: audit.pageIntelligence.journey } },
    { id: "design-concepts", status: conceptStatus, evidence: { conceptPages: conceptPages.length, expectedPerEligiblePage: 3, previews: conceptPages.flatMap((page) => page.concepts || []).map((concept) => ({ id: concept.id, status: concept.preview?.status || NOT_RUN })) } },
    { id: "specialists", status: specialistStatus, evidence: specialistResults.map((item) => ({ specialist: item.specialist, status: item.status, evidenceRefs: item.evidenceRefs || [] })) },
    { id: "implementation", status: implementationStatus, evidence: implementation ? { status: implementation.status, tests: implementation.tests, browserQA: implementation.browserQA, files: implementation.verifiedFiles || [] } : { reason: "No implementation result was supplied." } },
    { id: "browser-visual-functional", status: browserStatus, evidence: browser || { reason: "No browser result was supplied." } },
    { id: "accessibility", status: accessibility.automated === PASS && accessibility.manual === PASS ? PASS : NOT_RUN, evidence: accessibility }
  ];
  const status = gates.some((gate) => gate.status === FAILED) ? FAILED : gates.every((gate) => gate.status === PASS) ? PASS : PARTIAL;
  const nextActions = gates.filter((gate) => gate.status !== PASS).map((gate) => ({ gate: gate.id, action: gate.status === NOT_RUN ? "Run this gate in a supported environment and attach its evidence." : "Close the listed coverage gaps or record an explicit user-approved exception." }));
  return { schemaVersion: QUALITY_REPORT_SCHEMA_VERSION, status, createdAt: new Date().toISOString(), environment, coverage: { routes: { discovered: routes.size, classified: pages.length - pages.filter((page) => page.type === "unknown").length, unknown: pages.filter((page) => page.type === "unknown").length, unmatched: routeGaps }, ctas: { total: ctas.length, byDestinationStatus: ctaStatuses, functionalVerified: ctas.filter((cta) => cta.functionalCheck?.status === PASS).length } }, gates, knownLimitations: ["Static route and link evidence does not establish a complete user journey.", "External URLs, forms and button handlers are not declared functional without safe browser verification.", "Automated accessibility scans do not certify WCAG conformance."], nextActions, releaseRecommendation: status === PASS ? "Eligible for human release review; owner review and merge approval are still required." : "Do not describe this run as release-ready; resolve non-pass gates or disclose approved exceptions." };
}
