#!/usr/bin/env node
import { cp, mkdir, mkdtemp, rename, rm, stat } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));
const SKILL_SOURCE = join(ROOT, "skills", "unslop");

function parseArgs(argv) {
  const options = { agent: "auto", scope: "user", projectDir: process.cwd(), home: process.env.HOME || process.env.USERPROFILE || "" };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") options.help = true;
    else if (["--agent", "--scope", "--project-dir", "--home"].includes(arg)) {
      const value = argv[++i];
      if (!value || value.startsWith("--")) throw new Error("Missing value for " + arg);
      if (arg === "--home") options.explicitHome = true;
      options[{ "--agent": "agent", "--scope": "scope", "--project-dir": "projectDir", "--home": "home" }[arg]] = value;
    } else throw new Error("Unknown option: " + arg);
  }
  if (!["auto", "codex", "antigravity", "both"].includes(options.agent)) throw new Error("--agent must be auto, codex, antigravity or both.");
  if (!["user", "project"].includes(options.scope)) throw new Error("--scope must be user or project.");
  if (!options.home) throw new Error("Could not determine the home directory.");
  return options;
}

function commandExists(command, platform = process.platform) {
  const result = spawnSync(platform === "win32" ? "where.exe" : "which", [command], { stdio: "ignore", windowsHide: true });
  return result.status === 0;
}

export function detectInstalledAgents({ home, env = process.env, platform = process.platform, hasCommand = commandExists, hasPath = existsSync } = {}) {
  const codexHome = env.CODEX_HOME || join(home, ".codex");
  const antigravityPaths = [
    join(home, ".gemini", "config"),
    join(home, ".gemini", "antigravity"),
    join(home, ".gemini", "antigravity-cli"),
    ...(platform === "darwin" ? ["/Applications/Antigravity.app"] : []),
    ...(platform === "win32" ? [join(env.LOCALAPPDATA || "", "Programs", "Antigravity")] : [])
  ];
  const codex = Boolean(env.CODEX_HOME || hasCommand("codex", platform) || hasPath(codexHome));
  const antigravity = hasCommand("agy", platform) || hasCommand("antigravity", platform) || antigravityPaths.some((path) => path && hasPath(path));
  return { codex, antigravity };
}

export function getInstallTargets({ agent, scope, home, projectDir = process.cwd(), env = process.env }) {
  if (scope === "project") return [{ agent: "shared (Codex + Antigravity)", path: join(resolve(projectDir), ".agents", "skills", "unslop") }];
  const targets = [];
  if (agent === "codex" || agent === "both") targets.push({ agent: "Codex", path: join(env.CODEX_HOME || home, ...(env.CODEX_HOME ? ["skills", "unslop"] : [".agents", "skills", "unslop"])) });
  if (agent === "antigravity" || agent === "both") targets.push({ agent: "Antigravity", path: join(home, ".gemini", "config", "skills", "unslop") });
  return targets;
}

async function installAll(targets) {
  const plans = [];
  try {
    for (const {path} of targets) {
      await mkdir(dirname(path), {recursive:true});
      if (existsSync(path) && !(await stat(path)).isDirectory()) throw new Error("Expected a skill directory at " + path);
    }
    for (const target of targets) {
      const stage = await mkdtemp(target.path + ".installing-");
      plans.push({target, stage});
      await cp(SKILL_SOURCE, stage, {recursive:true});
    }
    for (const plan of plans) {
      const dest = plan.target.path;
      if (existsSync(dest)) {
        const backup = dest + ".backup-" + randomUUID();
        await rename(dest, backup);
        plan.backup = backup;
      }
      await rename(plan.stage, dest);
      plan.installed = true;
    }
  } catch (error) {
    const failures = [];
    for (const plan of [...plans].reverse()) {
      try {
        if (plan.installed) await rename(plan.target.path, plan.stage);
        if (plan.backup) await rename(plan.backup, plan.target.path);
      } catch (rollback) { failures.push(rollback.message); }
    }
    if (failures.length) throw new Error(error.message + ". Check backup directories: " + failures.join(", "));
    throw error;
  } finally {
    for (const {stage} of plans) await rm(stage, {recursive:true, force:true});
  }
  for (const {target,backup} of plans) {
    console.log("Installed Pagegrove for " + target.agent + ": " + target.path);
    if (backup) console.log("Previous skill folder backed up to: " + backup);
  }
}

export async function runInstaller(options) {
  const major = Number(process.versions.node.split(".")[0]);
  if (major < 22) throw new Error("Node.js 22 or newer is required. Found " + process.version + ".");
  const skillStat = await stat(SKILL_SOURCE).catch(() => null);
  if (!skillStat?.isDirectory()) throw new Error("Could not find skills/unslop. Run this installer from the downloaded Pagegrove repository.");
  const env = options.explicitHome ? {...process.env, CODEX_HOME:""} : process.env;
  let agents;
  if (options.scope === "project") agents = ["shared"];
  else if (options.agent === "auto") {
    const detected = detectInstalledAgents({home:options.home,env});
    agents = [detected.codex && "codex", detected.antigravity && "antigravity"].filter(Boolean);
    if (!agents.length) agents = ["codex", "antigravity"];
    console.log("Detected agents: " + (agents.join(", ") || "none") + (agents.length === 2 && !detected.codex && !detected.antigravity ? " (installing both supported global locations as a safe default)" : ""));
  } else agents = options.agent === "both" ? ["codex", "antigravity"] : [options.agent];

  const targets = options.scope === "project"
    ? getInstallTargets({ agent: "both", scope: "project", home: options.home, projectDir: options.projectDir })
    : agents.flatMap(agent => getInstallTargets({agent,scope:"user",home:options.home,env}));
  await installAll(targets);
  console.log("\nInstallation complete. Restart or reload your coding agent, then invoke the Pagegrove skill.");
  return targets;
}

function help() {
  console.log(`Pagegrove installer

Usage:
  node install.mjs [--agent auto|codex|antigravity|both] [--scope user|project]
                   [--project-dir PATH] [--home PATH]

Defaults: --agent auto --scope user
  auto detects installed agents; if neither is detectable, installs both global copies.
  project installs once to .agents/skills/unslop, shared by Codex and Antigravity.
  Existing skill folders are backed up before replacement.
`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const options = parseArgs(process.argv.slice(2));
    if (options.help) help();
    else await runInstaller(options);
  } catch (error) {
    console.error("Pagegrove installation failed: " + error.message);
    process.exitCode = 1;
  }
}
