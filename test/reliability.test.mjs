import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, stat, symlink, writeFile } from "node:fs/promises";
import { hostname, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  UnslopError,
  applyFileTransaction,
  finishRun,
  listRuns,
  listIncompleteTransactions,
  persistRun,
  redactSensitive,
  resolvePathWithinRoot,
  recoverFileTransaction,
  sha256,
  startRun,
  withFileLock,
  writeFileAtomic,
  writeJsonAtomic
} from "../skills/unslop/scripts/reliability.mjs";

async function tempDirectory(prefix) {
  return mkdtemp(join(tmpdir(), prefix));
}

test("run results have stable status, timing and coverage; a false pass is rejected", () => {
  const run = startRun("audit", { runId: "run-test-1", now: "2026-12-03T00:00:00Z" });
  const result = finishRun(run, { status: "PASS", summary: "Inventory complete", coverage: { expected: 2, inspected: 2, failed: 0, notInspected: 0 }, now: "2026-12-03T00:00:01Z" });
  assert.equal(result.status, "PASS");
  assert.equal(result.durationMs, 1000);
  assert.equal(result.coverage.inspected, 2);
  assert.throws(() => finishRun(run, { status: "PASS", coverage: { expected: 2, inspected: 1, failed: 0, notInspected: 1 } }), { code: "FALSE_PASS" });
});

test("completed runs are durably registered and can be listed", async () => {
  const root = await tempDirectory("unslop-runs-");
  try {
    const run = finishRun(startRun("audit", { runId: "run-registered" }), { status: "WARNING", summary: "One optional check was skipped", warnings: ["browser unavailable"] });
    await persistRun(root, run);
    assert.equal((await listRuns(root))[0].runId, "run-registered");
    await assert.rejects(persistRun(root, { ...run, runId: "../escape" }), { code: "INVALID_RUN_ID" });
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("sensitive fields and URL query values are redacted recursively", () => {
  const value = redactSensitive({ token: "secret-value", message: "Authorization: Bearer abc123 https://x.test/?email=person%40example.com&ok=yes" });
  assert.equal(value.token, "[REDACTED]");
  assert.match(value.message, /Authorization: \[REDACTED\]/i);
  assert.match(value.message, /email=\[REDACTED\]/i);
  assert.match(value.message, /ok=yes/);
});

test("atomic write replaces a file and leaves the prior target intact when replacement fails", async () => {
  const root = await tempDirectory("unslop-atomic-");
  try {
    const target = join(root, "record.json");
    await writeFile(target, "old");
    await writeFileAtomic(target, "new");
    assert.equal(await readFile(target, "utf8"), "new");
    const directory = join(root, "directory-target");
    await mkdir(directory);
    await assert.rejects(writeFileAtomic(directory, "cannot replace directory"), { code: "ATOMIC_WRITE_FAILED" });
    assert.equal((await stat(directory)).isDirectory(), true);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("path resolver rejects lexical traversal and symlink escapes", async (t) => {
  const parent = await tempDirectory("unslop-path-");
  const root = join(parent, "root");
  const outside = join(parent, "outside.txt");
  await mkdir(root);
  await writeFile(outside, "outside");
  try {
    await assert.rejects(resolvePathWithinRoot(root, "../outside.txt"), { code: "PATH_OUTSIDE_ROOT" });
    try { await symlink(outside, join(root, "link.txt"), "file"); }
    catch (error) {
      if (["EPERM", "EACCES", "ENOTSUP"].includes(error.code)) return t.skip("This environment does not permit symbolic-link fixtures.");
      throw error;
    }
    await assert.rejects(resolvePathWithinRoot(root, "link.txt"), { code: "SYMLINK_ESCAPE" });
  } finally { await rm(parent, { recursive: true, force: true }); }
});

test("file locks serialize concurrent operations and release after failure", async () => {
  const root = await tempDirectory("unslop-lock-");
  const lock = resolve(root, ".unslop", "locks", "work.lock");
  let active = 0;
  let maxActive = 0;
  const work = () => withFileLock(lock, async () => {
    active++;
    maxActive = Math.max(maxActive, active);
    await new Promise((done) => setTimeout(done, 40));
    active--;
  }, { timeoutMs: 2000, retryMs: 5 });
  try {
    await Promise.all([work(), work()]);
    assert.equal(maxActive, 1);
    await assert.rejects(withFileLock(lock, async () => { throw new Error("injected"); }), /injected/);
    await withFileLock(lock, async () => "lock released");
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("a stale same-host lock with a dead process is recovered safely", async () => {
  const root = await tempDirectory("unslop-stale-lock-");
  const lock = resolve(root, ".unslop", "locks", "work.lock");
  try {
    await mkdir(resolve(root, ".unslop", "locks"), { recursive: true });
    await writeFile(lock, JSON.stringify({ token: "stale", pid: 2147483647, host: hostname(), createdAt: "2000-01-01T00:00:00.000Z" }));
    assert.equal(await withFileLock(lock, async () => "recovered", { timeoutMs: 100, staleAfterMs: 0 }), "recovered");
    await assert.rejects(readFile(lock), { code: "ENOENT" });
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("transaction writes versioned backups and a durable verified journal", async () => {
  const root = await tempDirectory("unslop-transaction-");
  try {
    await writeFile(join(root, "existing.md"), "before");
    const result = await applyFileTransaction({
      root,
      transactionId: "transaction-success",
      changes: [
        { path: "existing.md", content: "after" },
        { path: "new.md", content: "created" }
      ]
    });
    assert.equal(result.status, "PASS");
    assert.equal(await readFile(join(root, "existing.md"), "utf8"), "after");
    assert.equal(await readFile(join(root, "new.md"), "utf8"), "created");
    assert.equal((await listIncompleteTransactions(root)).length, 0);
    assert.equal(await readFile(join(root, ".unslop", "backups", "transaction-success", "0.bak"), "utf8"), "before");
    const journal = JSON.parse(await readFile(join(root, ".unslop", "journals", "transaction-success.json"), "utf8"));
    assert.equal(journal.status, "verified");
    assert.ok(journal.entries.every((entry) => entry.state === "verified"));
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("failed transaction restores prior bytes and records rollback", async () => {
  const root = await tempDirectory("unslop-rollback-");
  try {
    await writeFile(join(root, "first.txt"), "first-before");
    await writeFile(join(root, "second.txt"), "second-before");
    await assert.rejects(applyFileTransaction({
      root,
      transactionId: "transaction-rollback",
      changes: [
        { path: "first.txt", content: "first-after" },
        { path: "second.txt", content: "second-after" }
      ],
      hooks: { beforeApplyEntry: (_item, index) => { if (index === 1) throw new Error("injected write failure"); } }
    }), (error) => error instanceof UnslopError && error.status === "FAILED" && error.details.rolledBack === true);
    assert.equal(await readFile(join(root, "first.txt"), "utf8"), "first-before");
    assert.equal(await readFile(join(root, "second.txt"), "utf8"), "second-before");
    const journal = JSON.parse(await readFile(join(root, ".unslop", "journals", "transaction-rollback.json"), "utf8"));
    assert.equal(journal.status, "rolled_back");
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("transaction IDs cannot escape journal and backup directories", async () => {
  const root = await tempDirectory("unslop-invalid-transaction-");
  try {
    await assert.rejects(applyFileTransaction({ root, transactionId: "../outside", changes: [{ path: "file.txt", content: "x" }] }), { code: "INVALID_TRANSACTION_ID" });
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("interrupted transaction journals recover applied entries and leave conflicts untouched", async () => {
  const root = await tempDirectory("unslop-crash-recovery-");
  try {
    await mkdir(join(root, ".unslop", "journals"), { recursive: true });
    await mkdir(join(root, ".unslop", "backups", "interrupted-run"), { recursive: true });
    await writeFile(join(root, "changed.txt"), "after");
    await writeFile(join(root, "conflict.txt"), "edited by user after interruption");
    await writeFile(join(root, ".unslop", "backups", "interrupted-run", "0.bak"), "before");
    const journal = {
      schemaVersion: 1, transactionId: "interrupted-run", status: "recovery_required",
      entries: [
        { root: "project", path: "conflict.txt", originalSha256: sha256("original"), resultSha256: sha256("transaction result"), backupPath: ".unslop/backups/interrupted-run/1.bak", state: "applied" },
        { root: "project", path: "changed.txt", originalSha256: sha256("before"), resultSha256: sha256("after"), backupPath: ".unslop/backups/interrupted-run/0.bak", state: "applied" }
      ]
    };
    await writeJsonAtomic(join(root, ".unslop", "journals", "interrupted-run.json"), journal);
    await assert.rejects(recoverFileTransaction({ root, transactionId: "interrupted-run" }), { code: "RECOVERY_CONFLICT" });
    assert.equal(await readFile(join(root, "changed.txt"), "utf8"), "before");
    assert.equal(await readFile(join(root, "conflict.txt"), "utf8"), "edited by user after interruption");
    const saved = JSON.parse(await readFile(join(root, ".unslop", "journals", "interrupted-run.json"), "utf8"));
    assert.equal(saved.status, "recovery_required");
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("schema-v1 project fixture remains readable and writable without dropping existing fields", async () => {
  const fixturePath = fileURLToPath(new URL("../docs/implementation/fixtures/project-v1.json", import.meta.url));
  const project = JSON.parse(await readFile(fixturePath, "utf8"));
  assert.equal(project.schemaVersion, 1);
  const root = await tempDirectory("unslop-v1-");
  try {
    const output = join(root, "project.json");
    await writeJsonAtomic(output, { ...project, updatedAt: "2026-12-03T00:00:00.000Z" });
    const reread = JSON.parse(await readFile(output, "utf8"));
    assert.equal(reread.schemaVersion, 1);
    assert.deepEqual(reread.files, project.files);
    assert.deepEqual(reread.state, project.state);
  } finally { await rm(root, { recursive: true, force: true }); }
});
