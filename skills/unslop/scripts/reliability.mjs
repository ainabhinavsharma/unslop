import { mkdir, open, readFile, readdir, realpath, rename, rm, stat } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import { hostname } from "node:os";
import { basename, dirname, isAbsolute, relative, resolve, sep } from "node:path";

export const RUN_STATUSES = Object.freeze([
  "PASS", "WARNING", "PARTIAL", "FAILED", "BLOCKED", "SKIPPED", "NOT_RUN", "CANCELLED"
]);

export class UnslopError extends Error {
  constructor(code, message, { status = "FAILED", details = null, cause } = {}) {
    super(message, cause ? { cause } : undefined);
    this.name = "UnslopError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export function startRun(operation, { runId = randomUUID(), scope = {}, now = new Date() } = {}) {
  if (typeof operation !== "string" || !operation.trim()) throw new UnslopError("INVALID_OPERATION", "A run operation name is required.", { status: "BLOCKED" });
  const startedAt = new Date(now).toISOString();
  return {
    schemaVersion: 1,
    runId,
    operation,
    status: "NOT_RUN",
    startedAt,
    finishedAt: null,
    durationMs: null,
    scope,
    coverage: { expected: 0, inspected: 0, failed: 0, notInspected: 0 },
    summary: "Operation has not completed.",
    warnings: [],
    errors: [],
    artifacts: [],
    nextActions: []
  };
}

export function finishRun(run, {
  status,
  summary,
  coverage = run.coverage,
  warnings = run.warnings,
  errors = run.errors,
  artifacts = run.artifacts,
  nextActions = run.nextActions,
  now = new Date()
} = {}) {
  if (!RUN_STATUSES.includes(status)) throw new UnslopError("INVALID_RUN_STATUS", "Unsupported run status: " + status, { status: "BLOCKED" });
  if (status === "PASS" && (errors.length || coverage.failed || coverage.notInspected)) {
    throw new UnslopError("FALSE_PASS", "A run with errors or uninspected required coverage cannot be marked PASS.", { status: "BLOCKED" });
  }
  if (status === "PASS" && warnings.length) status = "WARNING";
  const finishedAt = new Date(now).toISOString();
  const durationMs = Math.max(0, Date.parse(finishedAt) - Date.parse(run.startedAt));
  return {
    ...run,
    status,
    finishedAt,
    durationMs,
    coverage: { ...run.coverage, ...coverage },
    summary: String(summary ?? "").trim() || "Operation finished with status " + status + ".",
    warnings: [...warnings],
    errors: [...errors],
    artifacts: [...artifacts],
    nextActions: [...nextActions]
  };
}

export function errorRecord(error, { code = "OPERATION_FAILED", target = null, evidence = null, remediation = null } = {}) {
  return {
    code: error?.code || code,
    message: String(error?.message || error || "Unknown failure."),
    severity: "error",
    target,
    evidence,
    remediation,
    blocking: true
  };
}

export async function persistRun(root, run) {
  if (!run?.runId || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(run.runId) || run.runId.includes("..")) throw new UnslopError("INVALID_RUN_ID", "Run ID is not safe for use as a registry filename.", { status: "BLOCKED" });
  const projectRoot = await realpath(root);
  const file = resolve(projectRoot, ".unslop", "runs", run.runId + ".json");
  await withProjectLock(projectRoot, () => writeJsonAtomic(file, run));
  return file;
}

export async function listRuns(root, { limit = 100 } = {}) {
  const directory = resolve(root, ".unslop", "runs");
  const entries = await readdir(directory, { withFileTypes: true }).catch((error) => error.code === "ENOENT" ? [] : Promise.reject(error));
  const files = entries.filter((entry) => entry.isFile() && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}\.json$/.test(entry.name)).sort((a, b) => b.name.localeCompare(a.name)).slice(0, Math.max(1, Math.min(500, limit)));
  const runs = [];
  for (const entry of files) runs.push(JSON.parse(await readFile(resolve(directory, entry.name), "utf8")));
  return runs;
}

export function redactSensitive(value) {
  if (Array.isArray(value)) return value.map(redactSensitive);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [
      key,
      /^(authorization|cookie|set-cookie|password|passwd|secret|token|api[-_]?key|access[-_]?key)$/i.test(key)
        ? "[REDACTED]"
        : redactSensitive(item)
    ]));
  }
  if (typeof value !== "string") return value;
  return value
    .replace(/\b(authorization|cookie|set-cookie|password|passwd|secret|token|api[-_]?key|access[-_]?key)(\s*[:=]\s*)(?:Bearer\s+)?([^\s,;]+)/gi, "$1$2[REDACTED]")
    .replace(/([?&](?:token|key|password|secret|code|email)=)[^&#\s]*/gi, "$1[REDACTED]");
}

export function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function isWithin(base, candidate) {
  const rel = relative(base, candidate);
  return rel === "" || (rel !== ".." && !rel.startsWith(".." + sep) && !isAbsolute(rel));
}

async function resolveThroughExistingAncestor(candidate) {
  let cursor = resolve(candidate);
  const missing = [];
  while (true) {
    try {
      const actual = await realpath(cursor);
      return resolve(actual, ...missing.reverse());
    } catch (error) {
      if (error.code !== "ENOENT" && error.code !== "ENOTDIR") throw error;
      const parent = dirname(cursor);
      if (parent === cursor) throw error;
      missing.push(basename(cursor));
      cursor = parent;
    }
  }
}

export async function resolvePathWithinRoot(root, child, { allowMissing = true } = {}) {
  if (typeof child !== "string" || !child.trim() || isAbsolute(child)) {
    throw new UnslopError("INVALID_RELATIVE_PATH", "A non-empty relative path is required.", { status: "BLOCKED" });
  }
  const base = await realpath(root);
  const lexical = resolve(base, child);
  if (!isWithin(base, lexical)) throw new UnslopError("PATH_OUTSIDE_ROOT", "The requested path is outside the allowed workspace.", { status: "BLOCKED", details: { child } });
  const actual = await resolveThroughExistingAncestor(lexical);
  if (!isWithin(base, actual)) throw new UnslopError("SYMLINK_ESCAPE", "The requested path resolves outside the allowed workspace through a symbolic link.", { status: "BLOCKED", details: { child } });
  try {
    await stat(lexical);
  } catch (error) {
    if (error.code === "ENOENT" && allowMissing) return actual;
    if (error.code === "ENOENT") throw new UnslopError("PATH_NOT_FOUND", "The requested file does not exist.", { status: "BLOCKED", details: { child } });
    throw error;
  }
  return actual;
}

export async function writeFileAtomic(file, data, { encoding = "utf8", mode } = {}) {
  const target = resolve(file);
  const dir = dirname(target);
  await mkdir(dir, { recursive: true });
  const temp = target + "." + process.pid + "." + randomUUID() + ".tmp";
  let handle;
  try {
    handle = await open(temp, "wx", mode);
    await handle.writeFile(data, encoding);
    await handle.sync();
    await handle.close();
    handle = null;
    await rename(temp, target);
  } catch (error) {
    await handle?.close().catch(() => {});
    await rm(temp, { force: true }).catch(() => {});
    throw new UnslopError("ATOMIC_WRITE_FAILED", "Could not safely replace " + target + ": " + error.message, { details: { file: target }, cause: error });
  }
  return { path: target, sha256: sha256(data) };
}

export async function writeJsonAtomic(file, value) {
  return writeFileAtomic(file, JSON.stringify(value, null, 2) + "\n");
}

function pidIsRunning(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try { process.kill(pid, 0); return true; }
  catch (error) { return error.code === "EPERM"; }
}

async function recoverDeadLock(lockPath, staleAfterMs) {
  let raw;
  let owner;
  try {
    raw = await readFile(lockPath, "utf8");
    owner = JSON.parse(raw);
  } catch { return false; }
  const age = Date.now() - Date.parse(owner.createdAt || "");
  if (!Number.isFinite(age) || age <= staleAfterMs || owner.host !== hostname() || pidIsRunning(owner.pid)) return false;
  const guardPath = lockPath + ".recovering";
  let guard;
  try { guard = await open(guardPath, "wx"); }
  catch { return false; }
  try {
    const latest = await readFile(lockPath, "utf8").catch(() => "");
    if (latest !== raw) return false;
    await rm(lockPath, { force: true });
    return true;
  } finally {
    await guard.close().catch(() => {});
    await rm(guardPath, { force: true }).catch(() => {});
  }
}

const delay = (ms, signal) => new Promise((resolveDelay, reject) => {
  if (signal?.aborted) return reject(new UnslopError("CANCELLED", "Operation was cancelled while waiting for a file lock.", { status: "CANCELLED" }));
  const onAbort = () => {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
    reject(new UnslopError("CANCELLED", "Operation was cancelled while waiting for a file lock.", { status: "CANCELLED" }));
  };
  const timer = setTimeout(() => {
    signal?.removeEventListener("abort", onAbort);
    resolveDelay();
  }, ms);
  signal?.addEventListener("abort", onAbort, { once: true });
});

export async function withFileLock(lockPath, action, { timeoutMs = 10_000, staleAfterMs = 60_000, signal, retryMs = 50 } = {}) {
  const path = resolve(lockPath);
  await mkdir(dirname(path), { recursive: true });
  const token = randomUUID();
  const started = Date.now();
  while (true) {
    if (signal?.aborted) throw new UnslopError("CANCELLED", "Operation was cancelled before acquiring a file lock.", { status: "CANCELLED" });
    try {
      const handle = await open(path, "wx", 0o600);
      try {
        await handle.writeFile(JSON.stringify({ token, pid: process.pid, host: hostname(), createdAt: new Date().toISOString() }));
        await handle.sync();
      } catch (error) {
        await handle.close().catch(() => {});
        await rm(path, { force: true }).catch(() => {});
        throw error;
      }
      await handle.close();
      break;
    } catch (error) {
      if (error.code !== "EEXIST") throw new UnslopError("LOCK_CREATE_FAILED", "Could not create operation lock: " + error.message, { details: { lockPath: path }, cause: error });
      if (await recoverDeadLock(path, staleAfterMs)) continue;
      if (Date.now() - started >= timeoutMs) throw new UnslopError("LOCK_BUSY", "Another operation is using this project. Wait for it to finish or inspect the lock file before recovering.", { status: "BLOCKED", details: { lockPath: path } });
      await delay(Math.min(retryMs, Math.max(1, timeoutMs - (Date.now() - started))), signal);
    }
  }
  try {
    return await action({ token, lockPath: path });
  } finally {
    try {
      const current = JSON.parse(await readFile(path, "utf8"));
      if (current.token === token) await rm(path, { force: true });
    } catch (error) {
      if (error.code !== "ENOENT") throw new UnslopError("LOCK_RELEASE_FAILED", "Operation finished, but its lock could not be verified and released: " + error.message, { details: { lockPath: path }, cause: error });
    }
  }
}

export async function withProjectLock(root, action, options) {
  const projectRoot = await realpath(root);
  return withFileLock(resolve(projectRoot, ".unslop", "locks", "apply.lock"), action, options);
}

async function writeJournal(root, id, journal) {
  const dir = resolve(root, ".unslop", "journals");
  await mkdir(dir, { recursive: true });
  await writeJsonAtomic(resolve(dir, id + ".json"), journal);
}

async function readJournal(root, id) {
  const file = resolve(root, ".unslop", "journals", id + ".json");
  try { return JSON.parse(await readFile(file, "utf8")); }
  catch (error) { throw new UnslopError("JOURNAL_READ_FAILED", "Could not read transaction journal: " + error.message, { details: { file }, cause: error }); }
}

async function restoreJournalEntry(root, entry, roots = { project: root }) {
  const targetRoot = await realpath(roots[entry.root] || entry.rootPath || root);
  const target = await resolvePathWithinRoot(targetRoot, entry.path);
  const current = await readFile(target).catch((error) => error.code === "ENOENT" ? null : Promise.reject(error));
  const currentHash = current === null ? null : sha256(current);
  if (currentHash === entry.originalSha256) return;
  if (currentHash !== entry.resultSha256) throw new UnslopError("RECOVERY_CONFLICT", "A transaction target changed after the interrupted operation; it was left untouched.", { status: "BLOCKED", details: { path: entry.path, expected: entry.resultSha256, actual: currentHash } });
  if (entry.originalSha256 === null) {
    await rm(target, { force: true });
    const remaining = await readFile(target).catch((error) => error.code === "ENOENT" ? null : Promise.reject(error));
    if (remaining !== null) throw new UnslopError("ROLLBACK_VERIFY_FAILED", "A transaction-created file remains after rollback.", { details: { path: entry.path } });
    return;
  }
  const backup = resolve(root, entry.backupPath);
  const bytes = await readFile(backup);
  if (sha256(bytes) !== entry.originalSha256) throw new UnslopError("BACKUP_CORRUPT", "The versioned transaction backup failed its integrity check.", { status: "BLOCKED", details: { backup: entry.backupPath } });
  await writeFileAtomic(target, bytes);
  if (sha256(await readFile(target)) !== entry.originalSha256) throw new UnslopError("ROLLBACK_VERIFY_FAILED", "A restored file failed its integrity check.", { details: { path: entry.path } });
}

export async function applyFileTransaction({ root, roots = { project: root }, changes, guards = [], transactionId = randomUUID(), signal, hooks = {}, lockHeld = false }) {
  if (!Array.isArray(changes) || !changes.length) throw new UnslopError("EMPTY_TRANSACTION", "A transaction must include at least one file change.", { status: "BLOCKED" });
  if (typeof transactionId !== "string" || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(transactionId) || transactionId.includes("..")) throw new UnslopError("INVALID_TRANSACTION_ID", "Transaction ID must use letters, numbers, dots, dashes or underscores and cannot contain '..'.", { status: "BLOCKED" });
  const projectRoot = await realpath(root);
  const execute = async () => {
    const backupRoot = resolve(projectRoot, ".unslop", "backups", transactionId);
    const journalFile = resolve(projectRoot, ".unslop", "journals", transactionId + ".json");
    if (await stat(backupRoot).catch((error) => error.code === "ENOENT" ? null : Promise.reject(error)) ||
        await stat(journalFile).catch((error) => error.code === "ENOENT" ? null : Promise.reject(error))) {
      throw new UnslopError("TRANSACTION_EXISTS", "This transaction ID has already been used. Generate a new transaction ID.", { status: "BLOCKED", details: { transactionId } });
    }
    const prepared = [];
    const seen = new Set();
    for (const [index, change] of changes.entries()) {
      if (signal?.aborted) throw new UnslopError("CANCELLED", "File transaction was cancelled before staging.", { status: "CANCELLED" });
      const rootName = change.root || "project";
      const targetRoot = await realpath(roots[rootName] || "");
      const target = await resolvePathWithinRoot(targetRoot, change.path);
      const relativePath = relative(targetRoot, target);
      const uniquePath = rootName + ":" + relativePath.toLowerCase();
      if (seen.has(uniquePath)) throw new UnslopError("DUPLICATE_TARGET", "A transaction cannot change the same file twice.", { status: "BLOCKED", details: { path: change.path } });
      seen.add(uniquePath);
      if (change.delete !== true && typeof change.content !== "string" && !Buffer.isBuffer(change.content)) throw new UnslopError("INVALID_CHANGE_CONTENT", "Transaction file content must be text or a Buffer.", { status: "BLOCKED", details: { path: change.path } });
      const original = await readFile(target).catch((error) => error.code === "ENOENT" ? null : Promise.reject(error));
      if (change.expectedSha256 !== undefined) {
        const actualSha256 = original === null ? null : sha256(original);
        if (actualSha256 !== change.expectedSha256) throw new UnslopError("BASE_CHANGED", "A file changed after preview; refresh the operation and review it again.", { status: "BLOCKED", details: { root: rootName, path: change.path, expected: change.expectedSha256, actual: actualSha256 } });
      }
      const backupPath = original === null ? null : relative(projectRoot, resolve(backupRoot, String(index) + ".bak"));
      if (original !== null) await writeFileAtomic(resolve(projectRoot, backupPath), original);
      prepared.push({
        rootName,
        root: targetRoot,
        path: relativePath.split(sep).join("/"),
        target,
        content: change.content,
        originalSha256: original === null ? null : sha256(original),
        resultSha256: change.delete === true ? null : sha256(change.content),
        delete: change.delete === true,
        backupPath
      });
    }
    for (const guard of guards) {
      const rootName = guard.root || "project";
      const targetRoot = await realpath(roots[rootName] || "");
      const target = await resolvePathWithinRoot(targetRoot, guard.path);
      const current = await readFile(target).catch((error) => error.code === "ENOENT" ? null : Promise.reject(error));
      const actualSha256 = current === null ? null : sha256(current);
      if (actualSha256 !== guard.sha256) throw new UnslopError("BASE_CHANGED", "An approved source changed before the operation could be applied; refresh and review it again.", { status: "BLOCKED", details: { root: rootName, path: guard.path, expected: guard.sha256, actual: actualSha256 } });
    }
    const journal = {
      schemaVersion: 1,
      transactionId,
      status: "planned",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      entries: prepared.map(({ rootName, root: targetRoot, path, originalSha256, resultSha256, backupPath }) => ({ root: rootName, rootPath: targetRoot, path, originalSha256, resultSha256, backupPath, state: "planned" }))
    };
    await writeJournal(projectRoot, transactionId, journal);
    try {
      journal.status = "staged";
      for (let index = 0; index < prepared.length; index++) {
        if (signal?.aborted) throw new UnslopError("CANCELLED", "File transaction was cancelled after staging.", { status: "CANCELLED" });
        const item = prepared[index];
        await hooks.beforeApplyEntry?.(item, index);
        if (item.delete) await rm(item.target, { force: true });
        else await writeFileAtomic(item.target, item.content);
        journal.entries[index].state = "applied";
        journal.updatedAt = new Date().toISOString();
        await writeJournal(projectRoot, transactionId, journal);
        await hooks.afterApplyEntry?.(item, index);
        const written = await readFile(item.target).catch((error) => error.code === "ENOENT" ? null : Promise.reject(error));
        const writtenSha256 = written === null ? null : sha256(written);
        if (writtenSha256 !== item.resultSha256) throw new UnslopError("VERIFY_FAILED", "A written file did not match the transaction's expected content.", { details: { path: item.path } });
        journal.entries[index].state = "verified";
        await writeJournal(projectRoot, transactionId, journal);
      }
      journal.status = "verified";
      journal.updatedAt = new Date().toISOString();
      await writeJournal(projectRoot, transactionId, journal);
      return { schemaVersion: 1, transactionId, status: "PASS", entries: journal.entries, journalPath: relative(projectRoot, resolve(projectRoot, ".unslop", "journals", transactionId + ".json")).split(sep).join("/") };
    } catch (cause) {
      journal.status = "recovery_required";
      journal.updatedAt = new Date().toISOString();
      await writeJournal(projectRoot, transactionId, journal);
      try {
        for (const entry of [...journal.entries].reverse()) await restoreJournalEntry(projectRoot, entry, roots);
        journal.status = "rolled_back";
        journal.updatedAt = new Date().toISOString();
        await writeJournal(projectRoot, transactionId, journal);
      } catch (recoveryError) {
        await writeJournal(projectRoot, transactionId, journal);
        throw new UnslopError("RECOVERY_REQUIRED", "The file operation failed and automatic rollback could not be verified. See transaction " + transactionId + ": " + recoveryError.message, { status: "FAILED", details: { transactionId, cause: cause.message, recovery: recoveryError.message }, cause: recoveryError });
      }
      const status = cause.status === "CANCELLED" ? "CANCELLED" : "FAILED";
      throw new UnslopError(cause.code || "TRANSACTION_FAILED", "The file operation failed and its changes were rolled back. Transaction " + transactionId + ": " + cause.message, { status, details: { transactionId, rolledBack: true }, cause });
    }
  };
  return lockHeld ? execute() : withProjectLock(projectRoot, execute, { signal });
}

export async function recoverFileTransaction({ root, transactionId, roots = { project: root } }) {
  if (typeof transactionId !== "string" || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(transactionId) || transactionId.includes("..")) throw new UnslopError("INVALID_TRANSACTION_ID", "Invalid transaction ID.", { status: "BLOCKED" });
  const projectRoot = await realpath(root);
  return withFileLock(resolve(projectRoot, ".unslop", "locks", "apply.lock"), async () => {
    const journal = await readJournal(projectRoot, transactionId);
    if (["verified", "rolled_back"].includes(journal.status)) return { transactionId, status: journal.status, recovered: false };
    journal.status = "recovery_required";
    await writeJournal(projectRoot, transactionId, journal);
    for (const entry of [...journal.entries].reverse()) {
      const targetRoot = await realpath(roots[entry.root] || entry.rootPath || root);
      const originalPath = entry.path;
      const target = await resolvePathWithinRoot(targetRoot, originalPath);
      const current = await readFile(target).catch((error) => error.code === "ENOENT" ? null : Promise.reject(error));
      const currentHash = current === null ? null : sha256(current);
      if (currentHash === entry.originalSha256) continue;
      if (currentHash !== entry.resultSha256) throw new UnslopError("RECOVERY_CONFLICT", "A transaction target changed after the interrupted operation; it was left untouched.", { status: "BLOCKED", details: { path: originalPath } });
      if (entry.originalSha256 === null) await rm(target, { force: true });
      else {
        const backup = resolve(projectRoot, entry.backupPath);
        const bytes = await readFile(backup);
        if (sha256(bytes) !== entry.originalSha256) throw new UnslopError("BACKUP_CORRUPT", "The versioned transaction backup failed its integrity check.", { status: "BLOCKED", details: { backup: entry.backupPath } });
        await writeFileAtomic(target, bytes);
      }
      entry.state = "rolled_back";
      journal.updatedAt = new Date().toISOString();
      await writeJournal(projectRoot, transactionId, journal);
    }
    journal.status = "rolled_back";
    journal.updatedAt = new Date().toISOString();
    await writeJournal(projectRoot, transactionId, journal);
    return { transactionId, status: "rolled_back", recovered: true };
  });
}

export async function listIncompleteTransactions(root) {
  const directory = resolve(root, ".unslop", "journals");
  const files = await readdir(directory).catch((error) => error.code === "ENOENT" ? [] : Promise.reject(error));
  const result = [];
  for (const file of files.filter((name) => name.endsWith(".json"))) {
    const journal = JSON.parse(await readFile(resolve(directory, file), "utf8"));
    if (!["verified", "rolled_back"].includes(journal.status)) result.push({ transactionId: journal.transactionId, status: journal.status, journalPath: resolve(directory, file) });
  }
  return result;
}
