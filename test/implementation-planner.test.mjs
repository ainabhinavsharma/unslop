import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { applyImplementationPlan, createImplementationPlan } from "../skills/unslop/scripts/implementation-planner.mjs";
import { parseImplementationPlanArgs, runImplementationPlanCommand } from "../skills/unslop/scripts/implementation-plan.mjs";

async function gitFixture() {
  const root = await mkdtemp(join(tmpdir(), "unslop-apply-plan-"));
  await mkdir(join(root, "src"), { recursive: true });
  await writeFile(join(root, "src", "page.html"), "<main>Original</main>\n");
  for (const args of [["init"], ["config", "user.name", "Test User"], ["config", "user.email", "test@example.test"], ["add", "src/page.html"], ["commit", "-m", "baseline"]]) execFileSync("git", args, { cwd: root, stdio: "ignore" });
  return { root, revision: execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim(), cleanup: () => rm(root, { recursive: true, force: true }) };
}

function approved(revision) { return { status: "APPROVED", conceptIds: ["concept-reviewed"], sourceRevision: revision, inputHash: "approval-input-hash" }; }

test("plan binds source revision, approved concept and exact file hashes before requiring exact plan approval", async () => {
  const f = await gitFixture();
  try {
    const plan = await createImplementationPlan({ projectRoot: f.root, sourceRevision: f.revision, approvedDesign: approved(f.revision), changes: [{ path: "src/page.html", content: "<main>Reviewed</main>\n", reason: "Apply the approved section composition." }] });
    assert.equal(plan.status, "READY_FOR_REVIEW");
    assert.equal(plan.approvalState, "PENDING_EXACT_PLAN_APPROVAL");
    assert.equal(plan.files[0].originalSha256.length, 64);
    assert.match(plan.planHash, /^[a-f0-9]{64}$/);
    await assert.rejects(applyImplementationPlan(plan, { projectRoot: f.root, approvalHash: "wrong" }), /exact planHash/);
    const result = await applyImplementationPlan(plan, { projectRoot: f.root, approvalHash: plan.planHash, transactionId: "apply-success-1" });
    assert.equal(result.status, "APPLIED_VERIFIED");
    assert.equal(result.tests, "NOT_RUN");
    assert.equal(await readFile(join(f.root, "src/page.html"), "utf8"), "<main>Reviewed</main>\n");
  } finally { await f.cleanup(); }
});

test("missing or stale design approval and dirty target files block implementation planning", async () => {
  const f = await gitFixture();
  try {
    const missing = await createImplementationPlan({ projectRoot: f.root, sourceRevision: f.revision, approvedDesign: null, changes: [{ path: "src/page.html", content: "new" }] });
    assert.equal(missing.status, "BLOCKED");
    assert.ok(missing.blockers.some(item => item.code === "DESIGN_APPROVAL_MISSING_OR_STALE"));
    const stale = await createImplementationPlan({ projectRoot: f.root, sourceRevision: "old-revision", approvedDesign: approved(f.revision), changes: [{ path: "src/page.html", content: "new" }] });
    assert.equal(stale.status, "BLOCKED");
    assert.ok(stale.blockers.some(item => item.code === "STALE_SOURCE_REVISION"));
    await writeFile(join(f.root, "src/page.html"), "User edits this\n");
    const dirty = await createImplementationPlan({ projectRoot: f.root, sourceRevision: f.revision, approvedDesign: approved(f.revision), changes: [{ path: "src/page.html", content: "new" }] });
    assert.ok(dirty.blockers.some(item => item.code === "DIRTY_TARGET"));
  } finally { await f.cleanup(); }
});

test("path traversal, duplicate targets, changed preview inputs and cross-root apply are rejected", async () => {
  const f = await gitFixture();
  try {
    await assert.rejects(createImplementationPlan({ projectRoot: f.root, sourceRevision: f.revision, approvedDesign: approved(f.revision), changes: [{ path: "../escape", content: "x" }] }), /normalized relative paths/);
    await assert.rejects(createImplementationPlan({ projectRoot: f.root, sourceRevision: f.revision, approvedDesign: approved(f.revision), changes: [{ path: "src/page.html", content: "a" }, { path: "src/page.html", content: "b" }] }), /Duplicate target/);
    const plan = await createImplementationPlan({ projectRoot: f.root, sourceRevision: f.revision, approvedDesign: approved(f.revision), changes: [{ path: "src/page.html", content: "planned" }] });
    await writeFile(join(f.root, "src/page.html"), "changed after preview\n");
    await assert.rejects(applyImplementationPlan(plan, { projectRoot: f.root, approvalHash: plan.planHash }), /Target changed/);
    await assert.rejects(applyImplementationPlan(plan, { projectRoot: join(f.root, "elsewhere"), approvalHash: plan.planHash }), /different project root/);
  } finally { await f.cleanup(); }
});

test("tampered plan content fails integrity verification and CLI requires a second exact-hash invocation", async () => {
  const f = await gitFixture();
  try {
    assert.throws(() => parseImplementationPlanArgs(["--project", f.root, "--changes", "changes.json", "--plan", ".unslop/plan.json"]), /--source-revision SHA/);
    await mkdir(join(f.root, ".unslop"), { recursive: true });
    await writeFile(join(f.root, ".unslop", "changes.json"), JSON.stringify([{ path: "src/page.html", content: "<main>CLI approved</main>\n" }]));
    await writeFile(join(f.root, ".unslop", "approval.json"), JSON.stringify(approved(f.revision)));
    const options = { project: f.root, sourceRevision: f.revision, approval: ".unslop/approval.json", changes: ".unslop/changes.json", plan: ".unslop/plan.json", approveHash: null };
    const preview = await runImplementationPlanCommand(options);
    assert.equal(preview.status, "READY_FOR_REVIEW");
    const saved = JSON.parse(await readFile(join(f.root, ".unslop/plan.json"), "utf8"));
    saved.files[0].content = "<main>Tampered</main>\n";
    await assert.rejects(applyImplementationPlan(saved, { projectRoot: f.root, approvalHash: preview.planHash }), /integrity check/);
    const second = await runImplementationPlanCommand({ ...options, approveHash: preview.planHash });
    assert.equal(second.status, "APPLIED_VERIFIED");
  } finally { await f.cleanup(); }
});
