#!/usr/bin/env node
import { cp, mkdir, rename, rm, stat } from "node:fs/promises";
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

async function installTo(source, destination) {
  await mkdir(dirname(destination), { recursive: true });
  const staging = destination + ".installing-" + process.pid;
  const backup = destination + ".backup-" + new Date().toISOString().replace(/[:.]/g, "-");
  await rm(staging, { recursive: true, force: true });
  await cp(source, staging, { recursive: true, force: true });
  let backedUp = false;
  try {
    if (existsSync(destination)) {
      await rename(destination, backup);
      backedUp = true;
    }
    await rename(staging, destination);
  } catch (error) {
    await rm(staging, { recursive: true, force: true });
    if (backedUp && !existsSync(destination)) await rename(backup, destination);
    throw error;
  }
  return backedUp ? backup : null;
}

export async function installTargetsAtomically(source, targets, { install = installTo } = {}) {
  const completed = [];
  try {
    for (const target of targets) {
      const backup = await install(source, target.path);
      completed.push({ ...target, backup });
    }
    return completed;
  } catch (cause) {
    const recoveryErrors = [];
    for (const target of completed.reverse()) {
      try {
        await rm(target.path, { recursive: true, force: true });
        if (target.backup) await rename(target.backup, target.path);
      } catch (error) { recoveryErrors.push({ path: target.path, message: error.message }); }
    }
    if (recoveryErrors.length) {
      const error = new Error("Multi-target installation failed and rollback was incomplete. Completed destinations: " + completed.map((target) => target.path).join(", ") + ". Recovery errors: " + JSON.stringify(recoveryErrors), { cause });
      error.code = "INSTALL_RECOVERY_REQUIRED";
      throw error;
    }
    throw new Error("Multi-target installation failed; all earlier destinations were rolled back: " + cause.message, { cause });
  }
}

export async function runInstaller(options) {
  const major = Number(process.versions.node.split(".")[0]);
  if (major < 22) throw new Error("Node.js 22 or newer is required. Found " + process.version + ".");
  const skillStat = await stat(SKILL_SOURCE).catch(() => null);
  if (!skillStat?.isDirectory()) throw new Error("Could not find skills/unslop. Run this installer from the downloaded Unslop repository.");
  let agents;
  if (options.scope === "project") agents = ["shared"];
  else if (options.agent === "auto") {
    const detected = detectInstalledAgents({ home: options.home, env: process.env });
    agents = [detected.codex && "codex", detected.antigravity && "antigravity"].filter(Boolean);
    if (!agents.length) agents = ["codex", "antigravity"];
    console.log("Detected agents: " + (agents.join(", ") || "none") + (agents.length === 2 && !detected.codex && !detected.antigravity ? " (installing both supported global locations as a safe default)" : ""));
  } else agents = options.agent === "both" ? ["codex", "antigravity"] : [options.agent];

  const targets = options.scope === "project"
    ? getInstallTargets({ agent: "both", scope: "project", home: options.home, projectDir: options.projectDir })
    : agents.flatMap((agent) => getInstallTargets({ agent, scope: "user", home: options.home, env: process.env }));
  const installed = await installTargetsAtomically(SKILL_SOURCE, targets);
  for (const target of installed) {
    const backup = target.backup;
    console.log("Installed Unslop for " + target.agent + ": " + target.path);
    if (backup) console.log("Previous skill folder backed up to: " + backup);
  }
  console.log("\nInstallation complete. Restart or reload your coding agent, then invoke the Unslop skill.");
  return targets;
}

function help() {
  console.log(`Unslop installer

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
    console.error("Unslop installation failed: " + error.message);
    process.exitCode = 1;
  }
}
