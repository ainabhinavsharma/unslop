export const QUALITY_REPORT_SCHEMA_VERSION = 1;
const PASS = "PASS", PARTIAL = "PARTIAL", NOT_RUN = "NOT_RUN", FAILED = "FAILED";
const REQUIRED_STATIC_CATEGORIES = ["source-code", "design-system", "content", "markup", "technical", "seo", "accessibility"];

function routeAliases(value) {
  const sourcePath = String(value || "").replace(/\\/g, "/").replace(/^\/+/, "");
  const route = "/" + sourcePath.replace(/\/+$/, "");
  const aliases = new Set([route, route === "/" ? "" : route.slice(1)]);
  if (route === "/") { aliases.add("/index.html"); aliases.add("index.html"); }
  else if (route.endsWith("/index.html")) {
    const directory = route.slice(0, -"index.html".length);
    aliases.add(directory);
    aliases.add(directory.replace(/\/$/, ""));
    aliases.add(directory.slice(1));
  } else if (String(value || "").replace(/\\/g, "/").endsWith("/")) {
    aliases.add(route + "/index.html");
    aliases.add(route.slice(1) + "/index.html");
  }
  return aliases;
}

export function buildQualityReport({ audit, concepts = null, specialists = null, browser = null, implementation = null, environment = {} }) {
  if (!audit || !audit.project || !audit.coverage || !Array.isArray(audit.pageIntelligence?.pages)) throw new TypeError("A source audit with page intelligence is required.");
  const pages = audit.pageIntelligence.pages;
  const routes = new Set(audit.project.routeInventory || []);
  const classifiedPaths = new Set(pages.flatMap((page) => [...routeAliases(page.route)]));
  const routeGaps = [...routes].filter((route) => ![...routeAliases(route)].some((alias) => classifiedPaths.has(alias)));
  const ctas = pages.flatMap((page) => page.ctas || []);
  const ctaStatuses = Object.fromEntries(["internal-route-found", "internal-route-unknown", "internal-not-resolved", "external-not-checked", "action-scheme", "form-action-not-run", "unsafe-action", "unknown", "same-page-anchor"].map((status) => [status, ctas.filter((cta) => cta.destinationStatus === status).length]));
  const categories = Object.values(audit.coverage.categories || {});
  const missingStaticCategories = REQUIRED_STATIC_CATEGORIES.filter((name) => audit.coverage.categories?.[name]?.status !== PASS);
  const sourceStatus = categories.some((category) => category.status === FAILED) ? FAILED : audit.coverage.status === PASS && routeGaps.length === 0 && missingStaticCategories.length === 0 ? PASS : PARTIAL;
  const conceptPages = Array.isArray(concepts?.pages) ? concepts.pages : [];
  const eligibleRoutes = pages.filter((page) => page.type !== "unknown").map((page) => page.route);
  const conceptRoutes = conceptPages.map((page) => page.route);
  const missingConceptRoutes = eligibleRoutes.filter((route) => !conceptRoutes.includes(route));
  const unexpectedConceptRoutes = conceptRoutes.filter((route) => !eligibleRoutes.includes(route));
  const duplicateConceptRoutes = conceptRoutes.filter((route, index) => conceptRoutes.indexOf(route) !== index);
  const invalidConceptPages = conceptPages.filter((page) => page.status === FAILED || !Array.isArray(page.concepts) || page.concepts.length !== 3 || !Array.isArray(page.validation) || page.validation.length !== 3 || page.validation.some((item) => item?.valid !== true));
  const conceptStatus = !concepts ? NOT_RUN
    : !Array.isArray(concepts.pages) ? FAILED
      : concepts.run?.status === FAILED || unexpectedConceptRoutes.length || duplicateConceptRoutes.length || invalidConceptPages.length ? FAILED
        : !eligibleRoutes.length || missingConceptRoutes.length ? PARTIAL
          : concepts.run?.status === PASS && conceptPages.every((page) => page.status === PASS && page.concepts.every((concept) => concept.preview?.status === PASS)) ? PASS : PARTIAL;
  const specialistResults = Array.isArray(specialists?.results) ? specialists.results : [];
  const specialistStatus = !specialists ? NOT_RUN : specialists.status === FAILED || specialistResults.some((item) => item.status === FAILED || item.status === "TIMED_OUT") ? FAILED : specialists.status === PASS && specialistResults.length > 0 && specialistResults.every((item) => item.status === PASS) ? PASS : PARTIAL;
  const browserStatus = !browser ? NOT_RUN : browser.status === FAILED ? FAILED : browser.status === PASS && browser.verified === true && browser.viewportRuns?.length >= 6 && browser.routeCoverage?.status === PASS && browser.ctaCoverage?.status === PASS && browser.visualReview?.status === PASS ? PASS : browser.status === NOT_RUN ? NOT_RUN : PARTIAL;
  const implementationStatus = !implementation ? NOT_RUN : [FAILED, "RECOVERY_REQUIRED"].includes(implementation.status) ? FAILED : implementation.status === "APPLIED_VERIFIED" && implementation.tests === PASS && implementation.browserQA === PASS ? PASS : PARTIAL;
  const accessibility = browser?.accessibility || { automated: NOT_RUN, manual: NOT_RUN, certification: "NOT_CLAIMED" };
  const unknownPages = pages.filter((page) => page.type === "unknown").map((page) => page.route);
  const failedCtas = ctas.filter((cta) => cta.functionalCheck?.status === FAILED).map((cta) => cta.id);
  const pageCoverageStatus = failedCtas.length ? FAILED : !pages.length || routeGaps.length || unknownPages.length ? PARTIAL : ctas.some((cta) => cta.functionalCheck?.status !== PASS) ? PARTIAL : PASS;
  const accessibilityStatus = [accessibility.automated, accessibility.manual].includes(FAILED) ? FAILED : accessibility.automated === PASS && accessibility.manual === PASS ? PASS : [NOT_RUN, "BLOCKED", "SKIPPED", "PARTIAL"].includes(accessibility.automated) || [NOT_RUN, "BLOCKED", "SKIPPED", "PARTIAL"].includes(accessibility.manual) ? (accessibility.automated === NOT_RUN || accessibility.manual === NOT_RUN ? NOT_RUN : PARTIAL) : NOT_RUN;
  const gates = [
    { id: "source-audit", status: sourceStatus, evidence: { inspectedFiles: audit.project.filesInspected, discoveredFiles: audit.project.filesDiscovered, routeGaps, missingStaticCategories, categoryStatuses: audit.coverage.categories } },
    { id: "page-and-cta-coverage", status: pageCoverageStatus, evidence: { discoveredRoutes: [...routes], classifiedPages: pages.length, unknownPages, routeGaps, ctas: ctas.length, failedCtas, ctaStatuses, graph: audit.pageIntelligence.journey } },
    { id: "design-concepts", status: conceptStatus, evidence: { conceptPages: conceptPages.length, eligiblePages: eligibleRoutes.length, expectedPerEligiblePage: 3, missingRoutes: missingConceptRoutes, unexpectedRoutes: unexpectedConceptRoutes, duplicateRoutes: duplicateConceptRoutes, invalidPages: invalidConceptPages.map((page) => page.route), previews: conceptPages.flatMap((page) => (Array.isArray(page.concepts) ? page.concepts : []).map((concept) => ({ id: concept.id, status: concept.preview?.status || NOT_RUN }))) } },
    { id: "specialists", status: specialistStatus, evidence: specialistResults.map((item) => ({ specialist: item.specialist, status: item.status, evidenceRefs: item.evidenceRefs || [] })) },
    { id: "implementation", status: implementationStatus, evidence: implementation ? { status: implementation.status, tests: implementation.tests, browserQA: implementation.browserQA, files: implementation.verifiedFiles || [] } : { reason: "No implementation result was supplied." } },
    { id: "browser-visual-functional", status: browserStatus, evidence: browser || { reason: "No browser result was supplied." } },
    { id: "accessibility", status: accessibilityStatus, evidence: accessibility }
  ];
  const status = gates.some((gate) => gate.status === FAILED) ? FAILED : gates.every((gate) => gate.status === PASS) ? PASS : PARTIAL;
  const nextActions = gates.filter((gate) => gate.status !== PASS).map((gate) => ({ gate: gate.id, action: gate.status === NOT_RUN ? "Run this gate in a supported environment and attach its evidence." : "Close the listed coverage gaps or record an explicit user-approved exception." }));
  return { schemaVersion: QUALITY_REPORT_SCHEMA_VERSION, status, createdAt: new Date().toISOString(), environment, coverage: { routes: { discovered: routes.size, classified: pages.length - pages.filter((page) => page.type === "unknown").length, unknown: pages.filter((page) => page.type === "unknown").length, unmatched: routeGaps }, ctas: { total: ctas.length, byDestinationStatus: ctaStatuses, functionalVerified: ctas.filter((cta) => cta.functionalCheck?.status === PASS).length } }, gates, knownLimitations: ["Static route and link evidence does not establish a complete user journey.", "External URLs, forms and button handlers are not declared functional without safe browser verification.", "Automated accessibility scans do not certify WCAG conformance."], nextActions, releaseRecommendation: status === PASS ? "Eligible for human release review; owner review and merge approval are still required." : "Do not describe this run as release-ready; resolve non-pass gates or disclose approved exceptions." };
}
