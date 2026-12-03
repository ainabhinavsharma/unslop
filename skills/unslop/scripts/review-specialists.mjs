#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { redactSensitive } from "./reliability.mjs";
import { buildSpecialistContext, runSpecialists, writeSpecialistHandoffs } from "./specialists.mjs";

export function parseSpecialistArgs(args) {
  const options = { audit: null, out: null, help: false };
  for (let i = 0; i < args.length; i++) {
    const key = args[i];
    if (key === "--help" || key === "-h") { options.help = true; continue; }
    if (key !== "--audit" && key !== "--out") throw new Error("Unknown option: " + key);
    const value = args[++i];
    if (!value || value.startsWith("--")) throw new Error(key + " requires a path.");
    options[key === "--audit" ? "audit" : "out"] = resolve(value);
  }
  if (!options.help && (!options.audit || !options.out)) throw new Error("--audit FILE and --out DIRECTORY are required.");
  return options;
}

export async function runSpecialistReview({ auditPath, outputDirectory }) {
  const audit = JSON.parse(await readFile(auditPath, "utf8"));
  const context = buildSpecialistContext(audit);
  const orchestration = await runSpecialists(context);
  const artifacts = await writeSpecialistHandoffs(outputDirectory, orchestration);
  return { ...artifacts, contextId: context.contextId, configuredAdapters: 0, deterministicOnly: true };
}

async function main() {
  const options = parseSpecialistArgs(process.argv.slice(2));
  if (options.help) { console.log("Usage: node review-specialists.mjs --audit FILE --out DIRECTORY\nRuns built-in deterministic specialists and records NOT_CONFIGURED states for unavailable agent/provider adapters."); return; }
  const result = await runSpecialistReview({ auditPath: options.audit, outputDirectory: options.out });
  console.log(JSON.stringify(result, null, 2));
  if (result.status === "BLOCKED") process.exitCode = 2;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main().catch((error) => {
  console.error(JSON.stringify({ status: "FAILED", code: error.code || "SPECIALIST_REVIEW_FAILED", error: redactSensitive(error.message) }));
  process.exitCode = 1;
});
