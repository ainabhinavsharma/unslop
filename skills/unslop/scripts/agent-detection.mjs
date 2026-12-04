import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";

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
