#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { redactSensitive, resolvePathWithinRoot, writeJsonAtomic } from "./reliability.mjs";
import { applyImplementationPlan, createImplementationPlan } from "./implementation-planner.mjs";

export function parseImplementationPlanArgs(args) {
  const options = { project: null, sourceRevision: null, approval: null, changes: null, plan: null, approveHash: null, help: false };
  for (let i = 0; i < args.length; i++) {
    const key = args[i];
    if (key === "--help" || key === "-h") { options.help = true; continue; }
    if (!["--project", "--source-revision", "--approval", "--changes", "--plan", "--approve-hash"].includes(key)) throw new Error("Unknown option: " + key);
    const value = args[++i];
    if (!value || value.startsWith("--")) throw new Error(key + " requires a value.");
    options[{ "--project": "project", "--source-revision": "sourceRevision", "--approval": "approval", "--changes": "changes", "--plan": "plan", "--approve-hash": "approveHash" }[key]] = value;
  }
  if (!options.help && (!options.project || !options.sourceRevision || !options.changes || !options.plan)) throw new Error("--project PATH, --source-revision SHA, --changes FILE, and --plan FILE are required.");
  return options;
}

export async function runImplementationPlanCommand(options) {
  const root = resolve(options.project);
  const changesPath = await resolvePathWithinRoot(root, options.changes);
  const planPath = await resolvePathWithinRoot(root, options.plan);
  const changes = JSON.parse(await readFile(changesPath, "utf8"));
  if (!Array.isArray(changes)) throw new TypeError("Changes file must contain a JSON array.");
  let plan;
  if (options.approveHash) {
    plan = JSON.parse(await readFile(planPath, "utf8"));
    if (plan.sourceRevision !== options.sourceRevision) throw new Error("The supplied source revision does not match the reviewed plan.");
  }
  else {
    const approval = options.approval ? JSON.parse(await readFile(await resolvePathWithinRoot(root, options.approval), "utf8")) : null;
    plan = await createImplementationPlan({ projectRoot: root, sourceRevision: options.sourceRevision, approvedDesign: approval, changes });
    await writeJsonAtomic(planPath, plan);
  }
  if (!options.approveHash) return { status: plan.status, planId: plan.planId, planHash: plan.planHash, approvalState: plan.approvalState, blockers: plan.blockers, planFile: planPath, applyCommand: plan.status === "READY_FOR_REVIEW" ? `node skills/unslop/scripts/implementation-plan.mjs --project <project> --source-revision ${plan.sourceRevision} --changes <changes.json> --plan ${options.plan} --approve-hash ${plan.planHash}` : null };
  return await applyImplementationPlan(plan, { projectRoot: root, approvalHash: options.approveHash });
}

async function main() {
  const options = parseImplementationPlanArgs(process.argv.slice(2));
  if (options.help) { console.log("Usage: node implementation-plan.mjs --project PATH --changes FILE --plan FILE [--source-revision SHA --approval FILE]\nReview the printed planHash. Applying requires a separate invocation with --approve-hash matching that exact plan."); return; }
  const result = await runImplementationPlanCommand(options);
  console.log(JSON.stringify(result, null, 2));
  if (result.status === "BLOCKED") process.exitCode = 2;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main().catch((error) => {
  console.error(JSON.stringify({ status: "FAILED", code: error.code || "IMPLEMENTATION_PLAN_FAILED", error: redactSensitive(error.message) }));
  process.exitCode = 1;
});
