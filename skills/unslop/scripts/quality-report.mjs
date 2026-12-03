#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { redactSensitive, writeJsonAtomic } from "./reliability.mjs";
import { buildQualityReport } from "./quality-gate.mjs";

export function parseQualityArgs(args) {
  const options = { audit: null, concepts: null, specialists: null, browser: null, implementation: null, out: null, help: false };
  const map = { "--audit": "audit", "--concepts": "concepts", "--specialists": "specialists", "--browser": "browser", "--implementation": "implementation", "--out": "out" };
  for (let i = 0; i < args.length; i++) {
    const key = args[i];
    if (key === "--help" || key === "-h") { options.help = true; continue; }
    if (!map[key]) throw new Error("Unknown option: " + key);
    const value = args[++i];
    if (!value || value.startsWith("--")) throw new Error(key + " requires a path.");
    options[map[key]] = resolve(value);
  }
  if (!options.help && (!options.audit || !options.out)) throw new Error("--audit FILE and --out FILE are required.");
  return options;
}

async function readOptional(path) { return path ? JSON.parse(await readFile(path, "utf8")) : null; }
export async function runQualityReport(options) {
  const report = buildQualityReport({ audit: JSON.parse(await readFile(options.audit, "utf8")), concepts: await readOptional(options.concepts), specialists: await readOptional(options.specialists), browser: await readOptional(options.browser), implementation: await readOptional(options.implementation), environment: { node: process.version, platform: process.platform } });
  await writeJsonAtomic(options.out, report);
  return { status: report.status, gates: report.gates.map(({ id, status }) => ({ id, status })), nextActions: report.nextActions.length, output: options.out };
}

async function main() {
  const options = parseQualityArgs(process.argv.slice(2));
  if (options.help) { console.log("Usage: node quality-report.mjs --audit FILE --out FILE [--concepts FILE] [--specialists FILE] [--browser FILE] [--implementation FILE]\nMissing evidence stays NOT_RUN; the command never runs the target project's scripts or submits live forms."); return; }
  const result = await runQualityReport(options);
  console.log(JSON.stringify(result, null, 2));
  if (["PARTIAL", "FAILED"].includes(result.status)) process.exitCode = 2;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main().catch((error) => {
  console.error(JSON.stringify({ status: "FAILED", code: error.code || "QUALITY_REPORT_FAILED", error: redactSensitive(error.message) }));
  process.exitCode = 1;
});
