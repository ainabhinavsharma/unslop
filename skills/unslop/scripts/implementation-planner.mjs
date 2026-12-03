import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { applyFileTransaction, resolvePathWithinRoot, sha256 } from "./reliability.mjs";

const hashObject = (value) => sha256(Buffer.from(JSON.stringify(value)));

function git(root, args) {
  try { return execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim(); }
  catch (error) { throw new Error("Implementation planning requires a readable Git worktree: " + (error.stderr?.toString().trim() || error.message)); }
}

export async function createImplementationPlan({ projectRoot, sourceRevision, approvedDesign, changes }) {
  const root = resolve(projectRoot);
  if (!Array.isArray(changes) || changes.length === 0 || changes.length > 200) throw new TypeError("Provide between 1 and 200 proposed file changes.");
  const currentRevision = git(root, ["rev-parse", "HEAD"]);
  const paths = new Set();
  const prepared = [];
  const blockers = [];
  if (sourceRevision !== currentRevision) blockers.push({ code: "STALE_SOURCE_REVISION", expected: sourceRevision || null, actual: currentRevision });
  const conceptIds = [...new Set((approvedDesign?.conceptIds || []).filter((id) => typeof id === "string"))].sort();
  if (approvedDesign?.status !== "APPROVED" || !conceptIds.length || approvedDesign.sourceRevision !== currentRevision) blockers.push({ code: "DESIGN_APPROVAL_MISSING_OR_STALE", message: "A human-approved concept selection bound to the current source revision is required." });
  for (const item of changes) {
    if (!item || typeof item.path !== "string" || (!item.delete && typeof item.content !== "string")) throw new TypeError("Each change requires a relative path and text content (or explicit delete=true).");
    if (item.path.includes("\\") || item.path.startsWith("/") || item.path.split("/").some((part) => !part || part === "." || part === "..")) throw new TypeError("Target paths must be normalized relative paths inside the project.");
    const normalized = item.path;
    if (paths.has(normalized.toLowerCase())) throw new TypeError("Duplicate target path: " + normalized);
    paths.add(normalized.toLowerCase());
    const target = await resolvePathWithinRoot(root, normalized);
    const actual = await readFile(target).catch((error) => error.code === "ENOENT" ? null : Promise.reject(error));
    const currentHash = actual === null ? null : sha256(actual);
    const status = git(root, ["status", "--porcelain", "--", normalized]);
    if (status) blockers.push({ code: "DIRTY_TARGET", path: normalized, message: "The target has uncommitted user changes; include/review them before proposing this file." });
    prepared.push({ path: normalized, originalSha256: currentHash, resultSha256: item.delete ? null : sha256(Buffer.from(item.content)), delete: item.delete === true, content: item.content, ownerFeature: item.ownerFeature || null, reason: String(item.reason || "No rationale supplied.").slice(0, 500), risk: item.risk || "Review this change against the existing behavior before applying." });
  }
  const approvalBinding = approvedDesign?.inputHash || null;
  const plan = {
    schemaVersion: 1,
    planId: "plan-" + randomUUID(),
    createdAt: new Date().toISOString(),
    sourceRevision: currentRevision,
    approvedConceptIds: conceptIds,
    designApprovalHash: approvalBinding,
    status: blockers.length ? "BLOCKED" : "READY_FOR_REVIEW",
    approvalState: "PENDING_EXACT_PLAN_APPROVAL",
    projectRoot: root,
    files: prepared,
    expectedTests: [],
    expectedScreenshots: [],
    rollbackMethod: "Versioned transaction backups plus hash-checked recovery; only files recorded in this plan are eligible.",
    blockers
  };
  plan.planHash = hashObject({ ...plan, planHash: undefined });
  return plan;
}

export async function applyImplementationPlan(plan, { projectRoot, approvalHash, transactionId = "apply-" + randomUUID() } = {}) {
  if (!plan || plan.schemaVersion !== 1 || !Array.isArray(plan.files)) throw new TypeError("A version 1 implementation plan is required.");
  if (!plan.planHash || plan.planHash !== hashObject({ ...plan, planHash: undefined })) throw new Error("Implementation plan integrity check failed; regenerate and review the plan.");
  const root = resolve(projectRoot);
  if (resolve(plan.projectRoot) !== root) throw new Error("Plan belongs to a different project root.");
  if (plan.status !== "READY_FOR_REVIEW" || plan.blockers?.length) throw new Error("A blocked implementation plan cannot be applied.");
  if (typeof approvalHash !== "string" || approvalHash !== plan.planHash) throw new Error("Apply requires the exact planHash approved by the user.");
  const currentRevision = git(root, ["rev-parse", "HEAD"]);
  if (currentRevision !== plan.sourceRevision) throw new Error("Source revision changed after the implementation plan was prepared.");
  const changes = [];
  for (const file of plan.files) {
    const status = git(root, ["status", "--porcelain", "--", file.path]);
    if (status) throw new Error("Target changed or became dirty after preview: " + file.path);
    const target = await resolvePathWithinRoot(root, file.path);
    const bytes = await readFile(target).catch((error) => error.code === "ENOENT" ? null : Promise.reject(error));
    const actualHash = bytes === null ? null : sha256(bytes);
    if (actualHash !== file.originalSha256) throw new Error("Target file hash changed after preview: " + file.path);
    changes.push({ path: file.path, content: file.content, delete: file.delete, expectedSha256: file.originalSha256 });
  }
  const transaction = await applyFileTransaction({ root, changes, transactionId });
  const verifiedFiles = [];
  for (const file of plan.files) {
    const target = await resolvePathWithinRoot(root, file.path);
    const bytes = await readFile(target).catch((error) => error.code === "ENOENT" ? null : Promise.reject(error));
    const actual = bytes === null ? null : sha256(bytes);
    if (actual !== file.resultSha256) throw new Error("Post-apply hash verification failed for " + file.path);
    verifiedFiles.push({ path: file.path, sha256: actual });
  }
  return { status: "APPLIED_VERIFIED", transactionId: transaction.transactionId, planHash: plan.planHash, verifiedFiles, tests: "NOT_RUN", browserQA: "NOT_RUN", rollbackAvailable: true };
}
