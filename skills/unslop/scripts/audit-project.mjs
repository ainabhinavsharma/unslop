#!/usr/bin/env node
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { auditProject, renderAuditMarkdown } from "./audit-engine.mjs";
import { redactSensitive, writeFileAtomic, writeJsonAtomic } from "./reliability.mjs";

export function parseAuditArgs(args) {
  const options = { root: null, out: null, maxFiles: 10_000, help: false };
  for (let index = 0; index < args.length; index++) {
    const key = args[index];
    if (key === "--help" || key === "-h") { options.help = true; continue; }
    if (!["--root", "--out", "--max-files"].includes(key)) throw new Error("Unknown option: " + key);
    const value = args[++index];
    if (!value || value.startsWith("--")) throw new Error(key + " requires a value.");
    if (key === "--root") options.root = resolve(value);
    if (key === "--out") options.out = resolve(value);
    if (key === "--max-files") {
      options.maxFiles = Number(value);
      if (!Number.isInteger(options.maxFiles) || options.maxFiles < 1 || options.maxFiles > 10_000) throw new Error("--max-files must be a whole number from 1 to 10000.");
    }
  }
  if (!options.help && !options.root) throw new Error("--root PATH is required.");
  return options;
}

async function main() {
  const options = parseAuditArgs(process.argv.slice(2));
  if (options.help) {
    console.log("Usage: node audit-project.mjs --root PATH [--out DIRECTORY] [--max-files 1..10000]\nScans source files only; it does not execute project scripts, install dependencies or make network requests.");
    return;
  }
  const report = await auditProject(options.root, { maxFiles: options.maxFiles });
  const output = options.out || resolve(options.root, ".unslop", "audits", report.run.runId);
  await writeJsonAtomic(resolve(output, "audit.json"), report);
  await writeFileAtomic(resolve(output, "audit.md"), renderAuditMarkdown(report));
  console.log(JSON.stringify({ runId: report.run.runId, status: report.run.status, findings: report.summary.findings, json: resolve(output, "audit.json"), markdown: resolve(output, "audit.md") }, null, 2));
  if (report.coverage.status === "FAILED") process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(JSON.stringify({ status: "FAILED", code: error.code || "AUDIT_FAILED", runId: randomUUID(), error: redactSensitive(error.message) }));
    process.exitCode = 1;
  });
}
