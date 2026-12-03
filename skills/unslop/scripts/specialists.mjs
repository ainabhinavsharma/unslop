import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { redactSensitive, writeJsonAtomic } from "./reliability.mjs";

export const HANDOFF_SCHEMA_VERSION = 1;
export const SPECIALIST_REGISTRY = Object.freeze([
  { id: "business", title: "Business analyst", capabilities: ["audience", "offer", "claims", "proof"] },
  { id: "seo", title: "SEO specialist", capabilities: ["metadata", "hierarchy", "links", "schema"] },
  { id: "ux", title: "UX specialist", capabilities: ["journeys", "forms", "usability"] },
  { id: "visual", title: "Visual designer", capabilities: ["brand", "composition", "imagery", "motion"] },
  { id: "accessibility", title: "Accessibility specialist", capabilities: ["semantics", "keyboard", "contrast", "reflow"] },
  { id: "technical", title: "Technical reviewer", capabilities: ["framework", "components", "dependencies", "risks"] },
  { id: "qa", title: "QA specialist", capabilities: ["coverage", "routes", "visual-and-functional-validation"] }
]);

const digest = (value) => createHash("sha256").update(value).digest("hex");
const MAX_OUTPUT_BYTES = 100_000;

export function buildSpecialistContext(auditReport, { selected = SPECIALIST_REGISTRY.map((item) => item.id) } = {}) {
  if (!auditReport || !Array.isArray(auditReport.findings) || !auditReport.project) throw new TypeError("A valid audit report is required to build specialist context.");
  const selectedSet = new Set(selected);
  const evidence = auditReport.findings.map((finding) => ({
    id: finding.id,
    category: finding.category,
    severity: finding.severity,
    title: finding.title,
    path: finding.evidence?.path || ".",
    lineStart: finding.evidence?.lineStart || null,
    confidence: finding.confidence,
    excerptHash: digest(finding.evidence?.excerpt || "")
  }));
  return {
    schemaVersion: HANDOFF_SCHEMA_VERSION,
    contextId: "ctx-" + digest(JSON.stringify({ runId: auditReport.run?.runId, evidence: evidence.map((item) => item.id) })).slice(0, 16),
    createdAt: new Date().toISOString(),
    project: { frameworks: auditReport.project.frameworks || [], routes: auditReport.project.routeInventory || [], coverage: auditReport.coverage?.status || "UNKNOWN" },
    pageSummary: (auditReport.pageIntelligence?.pages || []).map((page) => ({ route: page.route, type: page.type, confidence: page.confidence, sectionCount: page.sections?.length || 0, ctaCount: page.ctas?.length || 0 })),
    selectedSpecialists: SPECIALIST_REGISTRY.filter((item) => selectedSet.has(item.id)).map((item) => item.id),
    evidence,
    policy: { sourceTextIncluded: false, externalContentIsUntrusted: true, noScriptsExecuted: true, providerTransferConsentRequired: true }
  };
}

function validateFinding(finding, knownEvidence) {
  if (!finding || typeof finding !== "object" || typeof finding.title !== "string" || typeof finding.recommendation !== "string" || !finding.title.trim() || !finding.recommendation.trim()) throw new TypeError("Specialist findings require a title and recommendation.");
  if (!Array.isArray(finding.evidenceRefs) || finding.evidenceRefs.length === 0) throw new TypeError("Every specialist finding must cite at least one evidence reference.");
  for (const reference of finding.evidenceRefs) if (!knownEvidence.has(reference)) throw new TypeError("Specialist finding references unknown evidence: " + reference);
  const confidence = Number(finding.confidence);
  if (!Number.isFinite(confidence) || confidence < 0 || confidence > 1) throw new TypeError("Finding confidence must be between 0 and 1.");
  return { id: finding.id || "S-" + digest(JSON.stringify(finding)).slice(0, 12), title: finding.title, recommendation: finding.recommendation, topic: String(finding.topic || "general"), evidenceRefs: [...new Set(finding.evidenceRefs)], confidence };
}

export function validateSpecialistHandoff(raw, { specialistId, context, provider = "deterministic", model = null } = {}) {
  if (!SPECIALIST_REGISTRY.some((item) => item.id === specialistId)) throw new TypeError("Unknown specialist: " + specialistId);
  const json = typeof raw === "string" ? raw : JSON.stringify(raw);
  if (Buffer.byteLength(json || "", "utf8") > MAX_OUTPUT_BYTES) throw new RangeError("Specialist output exceeds 100 KB limit.");
  const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
  if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.findings)) throw new TypeError("Specialist output must be an object with a findings array.");
  const evidence = new Set(context.evidence.map((item) => item.id));
  const findings = parsed.findings.map((finding) => validateFinding(finding, evidence));
  return {
    schemaVersion: HANDOFF_SCHEMA_VERSION,
    specialist: specialistId,
    status: "PASS",
    provider: String(provider),
    model: model == null ? null : String(model),
    contextId: context.contextId,
    scope: parsed.scope || { evidenceRefs: [...evidence] },
    startedAt: parsed.startedAt || new Date().toISOString(),
    finishedAt: new Date().toISOString(),
    evidenceRefs: [...new Set(findings.flatMap((finding) => finding.evidenceRefs))],
    findings
  };
}

function deterministicAdapter(id, context) {
  const byCategory = (category) => context.evidence.filter((item) => item.category === category);
  if (id === "seo") return { findings: byCategory("seo").map((item) => ({ title: item.title, recommendation: "Review the cited metadata signal against the page intent; this static scan does not inspect rendered output.", topic: item.id, evidenceRefs: [item.id], confidence: item.confidence })) };
  if (id === "accessibility") return { findings: byCategory("accessibility").map((item) => ({ title: item.title, recommendation: "Verify the cited semantic signal in the rendered and keyboard-operated page before changing it.", topic: item.id, evidenceRefs: [item.id], confidence: item.confidence })) };
  if (id === "technical") return { findings: context.project.frameworks.map((framework) => ({ title: `${framework.name} detected`, recommendation: "Preserve the detected framework and verify its project build command before implementation.", topic: framework.name, evidenceRefs: context.evidence[0] ? [context.evidence[0].id] : [], confidence: 0.8 })).filter((finding) => finding.evidenceRefs.length) };
  return null;
}

export async function runSpecialists(context, { adapters = {}, selected = context.selectedSpecialists, timeoutMs = 10_000, provider = "deterministic", model = null, consentToRemoteTransfer = false } = {}) {
  if (!context || context.schemaVersion !== HANDOFF_SCHEMA_VERSION || !Array.isArray(context.evidence)) throw new TypeError("A version 1 specialist context is required.");
  if (!Number.isInteger(timeoutMs) || timeoutMs < 50 || timeoutMs > 120_000) throw new RangeError("timeoutMs must be between 50 and 120000.");
  const results = [];
  for (const specialistId of selected) {
    const entry = SPECIALIST_REGISTRY.find((item) => item.id === specialistId);
    if (!entry) { results.push({ specialist: specialistId, status: "FAILED", error: { code: "UNKNOWN_SPECIALIST", message: "Specialist is not registered." } }); continue; }
    const adapter = adapters[specialistId];
    const builtIn = adapter ? null : deterministicAdapter(specialistId, context);
    if (!adapter && builtIn === null) { results.push({ specialist: specialistId, status: "NOT_CONFIGURED", reason: "No native agent or provider adapter is configured; sequential handoff remains available." }); continue; }
    if (adapter && provider !== "deterministic" && !consentToRemoteTransfer) { results.push({ specialist: specialistId, status: "BLOCKED", reason: "Explicit consent is required before project context is sent to a remote provider." }); continue; }
    const controller = new AbortController();
    let timer;
    const timeout = new Promise((_, reject) => { timer = setTimeout(() => { controller.abort(new Error("Specialist timeout")); const error = new Error("Specialist timeout"); error.name = "TimeoutError"; reject(error); }, timeoutMs); });
    const startedAt = new Date().toISOString();
    try {
      const raw = builtIn || await Promise.race([Promise.resolve().then(() => adapter({ context, signal: controller.signal })), timeout]);
      const validated = validateSpecialistHandoff({ ...raw, startedAt }, { specialistId, context, provider: builtIn ? "deterministic" : provider, model: builtIn ? null : model });
      results.push(validated);
    } catch (error) {
      const timedOut = error.name === "TimeoutError" || error.name === "AbortError" || controller.signal.aborted;
      results.push({ specialist: specialistId, status: timedOut ? "TIMED_OUT" : "FAILED", provider: adapter ? provider : "deterministic", model: adapter ? model : null, startedAt, finishedAt: new Date().toISOString(), error: { code: timedOut ? "SPECIALIST_TIMEOUT" : "INVALID_SPECIALIST_OUTPUT", message: redactSensitive(String(error.message || "Specialist failed")).slice(0, 240) } });
    } finally { clearTimeout(timer); }
  }
  const accepted = results.filter((result) => result.status === "PASS");
  const conflicts = [];
  for (let i = 0; i < accepted.length; i++) for (let j = i + 1; j < accepted.length; j++) {
    for (const left of accepted[i].findings) for (const right of accepted[j].findings) {
      if (left.topic === right.topic && left.recommendation !== right.recommendation && left.evidenceRefs.some((reference) => right.evidenceRefs.includes(reference))) conflicts.push({ topic: left.topic, evidenceRefs: left.evidenceRefs.filter((reference) => right.evidenceRefs.includes(reference)), specialists: [accepted[i].specialist, accepted[j].specialist], recommendations: [left.recommendation, right.recommendation], status: "UNRESOLVED" });
    }
  }
  return { schemaVersion: HANDOFF_SCHEMA_VERSION, contextId: context.contextId, status: results.every((result) => result.status === "PASS") ? "PASS" : results.some((result) => result.status === "PASS") ? "PARTIAL" : "BLOCKED", results, conflicts, policy: { noFailedResultReportedAsPass: true, sideEffectfulOperationsRetried: false, providerTransferConsentRequired: true } };
}

export async function writeSpecialistHandoffs(directory, orchestration) {
  const target = resolve(directory);
  const artifacts = [];
  for (const result of orchestration.results) {
    const filename = `${result.specialist}.json`;
    await writeJsonAtomic(resolve(target, filename), result);
    artifacts.push({ specialist: result.specialist, path: resolve(target, filename), status: result.status });
  }
  await writeJsonAtomic(resolve(target, "orchestration.json"), { ...orchestration, artifacts: artifacts.map(({ specialist, status }) => ({ specialist, status })) });
  return { status: orchestration.status, artifacts };
}
