#!/usr/bin/env node
import { createRequire } from "node:module";
import { readFile, access } from "node:fs/promises";
import { constants } from "node:fs";
import { resolve, join } from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { detectInstalledAgents } from "./agent-detection.mjs";
import { redactSensitive } from "./reliability.mjs";

export function parseDoctorArgs(args) {
  const options = { project: null, help: false };
  for (let i = 0; i < args.length; i++) {
    const key = args[i];
    if (key === "--help" || key === "-h") { options.help = true; continue; }
    if (key !== "--project") throw new Error("Unknown option: " + key);
    const value = args[++i];
    if (!value || value.startsWith("--")) throw new Error("--project requires a path.");
    options.project = resolve(value);
  }
  return options;
}

async function exists(path) { try { await access(path, constants.F_OK); return true; } catch { return false; } }
function executable(name, args = ["--version"]) {
  const result = spawnSync(name, args, { encoding: "utf8", timeout: 3000, windowsHide: true });
  return result.error ? { status: "NOT_AVAILABLE", reason: result.error.code || "spawn failed" } : result.status === 0 ? { status: "AVAILABLE", version: (result.stdout || result.stderr || "").trim().split(/\r?\n/)[0].slice(0, 160) } : { status: "FAILED", reason: (result.stderr || "command returned a nonzero exit code").trim().slice(0, 160) };
}

export async function runDoctor({ project = null, home = process.env.USERPROFILE || process.env.HOME || process.cwd(), env = process.env } = {}) {
  const major = Number(process.versions.node.split(".")[0]);
  const node = { status: major >= 22 ? "PASS" : "FAILED", version: process.versions.node, required: ">=22" };
  const git = executable("git");
  const agents = detectInstalledAgents({ home, env });
  const targets = {
    codexSkill: resolve(env.CODEX_HOME ? join(env.CODEX_HOME, "skills", "unslop") : join(home, ".agents", "skills", "unslop")),
    antigravitySkill: resolve(join(home, ".gemini", "config", "skills", "unslop")),
    projectSkill: project ? resolve(project, ".agents", "skills", "unslop") : null
  };
  const skills = Object.fromEntries(await Promise.all(Object.entries(targets).filter(([, path]) => path).map(async ([key, path]) => [key, { path, installed: await exists(join(path, "SKILL.md")) }])));
  const require = createRequire(import.meta.url);
  const browserPackages = ["playwright", "playwright-core"].filter((name) => { try { require.resolve(name); return true; } catch { return false; } });
  const ffmpeg = executable(process.platform === "win32" ? "where.exe" : "which", ["ffmpeg"]);
  let projectInfo = null;
  if (project) {
    try {
      const manifest = JSON.parse(await readFile(join(project, "project.json"), "utf8"));
      projectInfo = { status: manifest.schemaVersion === 1 ? "AVAILABLE" : "UNSUPPORTED_SCHEMA", schemaVersion: manifest.schemaVersion, provider: manifest.aiProvider?.provider || "deterministic" };
    } catch (error) { projectInfo = { status: "UNAVAILABLE", reason: redactSensitive(error.code === "ENOENT" ? "project.json not found" : error.message) }; }
  }
  const requiredReady = node.status === "PASS" && git.status === "AVAILABLE";
  return {
    schemaVersion: 1,
    status: requiredReady ? "READY_WITH_OPTIONAL_GAPS" : "BLOCKED",
    checkedAt: new Date().toISOString(),
    runtime: { node, git, platform: process.platform },
    agents: { codexDetected: agents.codex, antigravityDetected: agents.antigravity, runtimeInvocation: "NOT_TESTED" },
    skills,
    optional: { playwrightPackages: browserPackages, browserLaunch: "NOT_TESTED", ffmpeg, deterministicProvider: "AVAILABLE", externalProvider: "NOT_CHECKED", mcp: "NOT_CHECKED" },
    project: projectInfo,
    actions: [
      ...(node.status !== "PASS" ? ["Install Node.js 22 or newer, then rerun doctor."] : []),
      ...(git.status !== "AVAILABLE" ? ["Install Git and confirm it is available on PATH."] : []),
      ...Object.entries(skills).filter(([, value]) => !value.installed).map(([name, value]) => `Install the Unslop skill for ${name} using install.mjs; target: ${value.path}.`),
      ...(browserPackages.length ? [] : ["Browser rendering is optional; install Playwright and its supported browser only if you need visual capture/preview." ]),
      ...(ffmpeg.status === "AVAILABLE" ? [] : ["FFmpeg is optional and needed only for story/video output."])
    ],
    safety: { networkRequests: 0, filesChanged: 0, secretValuesPrinted: false, projectCredentialsIgnored: true }
  };
}

async function main() {
  const options = parseDoctorArgs(process.argv.slice(2));
  if (options.help) { console.log("Usage: node skills/unslop/scripts/doctor.mjs [--project PATH]\nPerforms local read-only capability checks. It does not launch agent apps, browsers or providers."); return; }
  const report = await runDoctor(options);
  console.log(JSON.stringify(report, null, 2));
  if (report.status === "BLOCKED") process.exitCode = 2;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main().catch((error) => {
  console.error(JSON.stringify({ status: "FAILED", code: error.code || "DOCTOR_FAILED", error: redactSensitive(error.message) }));
  process.exitCode = 1;
});
