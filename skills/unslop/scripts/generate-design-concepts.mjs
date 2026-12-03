#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { redactSensitive, writeJsonAtomic } from "./reliability.mjs";
import { generateDesignConcepts } from "./design-concepts.mjs";

export function parseConceptArgs(args) {
  const options = { audit: null, out: null, help: false };
  for (let i = 0; i < args.length; i++) {
    const key = args[i];
    if (key === "--help" || key === "-h") { options.help = true; continue; }
    if (key !== "--audit" && key !== "--out") throw new Error("Unknown option: " + key);
    const value = args[++i];
    if (!value || value.startsWith("--")) throw new Error(key + " requires a path.");
    options[key === "--audit" ? "audit" : "out"] = resolve(value);
  }
  if (!options.help && (!options.audit || !options.out)) throw new Error("--audit FILE and --out FILE are required.");
  return options;
}

export async function writeConceptReport({ auditPath, outputPath, sourceRevision = null }) {
  const audit = JSON.parse(await readFile(auditPath, "utf8"));
  const result = generateDesignConcepts(audit.pageIntelligence, { auditRunId: audit.run?.runId || null, sourceRevision, tokens: audit.designTokens || {} });
  await writeJsonAtomic(outputPath, result);
  return { status: result.run.status, generatedPages: result.pages.length, skippedPages: result.skippedPages.length, output: resolve(outputPath) };
}

async function main() {
  const options = parseConceptArgs(process.argv.slice(2));
  if (options.help) { console.log("Usage: node generate-design-concepts.mjs --audit FILE --out FILE\nCreates three deterministic design manifests per classified static page. Browser previews are NOT_RUN."); return; }
  console.log(JSON.stringify(await writeConceptReport({ auditPath: options.audit, outputPath: options.out }), null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main().catch((error) => {
  console.error(JSON.stringify({ status: "FAILED", code: error.code || "CONCEPT_GENERATION_FAILED", error: redactSensitive(error.message) }));
  process.exitCode = 1;
});
