import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { mkdir, writeFile } from "node:fs/promises";
import { installTargetsAtomically } from "../install.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const installer = join(root, "install.mjs");

test("installer copies the complete skill to both agent global locations", async () => {
  const home = await mkdtemp(join(tmpdir(), "unslop-installer-"));
  try {
    const result = spawnSync(process.execPath, [installer, "--agent", "both", "--scope", "user", "--home", home], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr || result.stdout);
    const codexSkill = join(home, ".agents", "skills", "unslop");
    const antigravitySkill = join(home, ".gemini", "config", "skills", "unslop");
    for (const path of [codexSkill, antigravitySkill]) {
      assert.match(await readFile(join(path, "SKILL.md"), "utf8"), /^---\r?\nname: unslop/m);
      await readFile(join(path, "scripts", "website-project.mjs"), "utf8");
      await readFile(join(path, "workflows", "one-stop-website-project.md"), "utf8");
      await readFile(join(path, "references", "business-competitor-intelligence.md"), "utf8");
    }
  } finally { await rm(home, { recursive: true, force: true }); }
});

test("project install uses the shared .agents/skills location", async () => {
  const home = await mkdtemp(join(tmpdir(), "unslop-project-installer-"));
  const project = join(home, "website");
  try {
    const result = spawnSync(process.execPath, [installer, "--agent", "auto", "--scope", "project", "--project-dir", project, "--home", home], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr || result.stdout);
    await readFile(join(project, ".agents", "skills", "unslop", "SKILL.md"), "utf8");
  } finally { await rm(home, { recursive: true, force: true }); }
});

test("installer rejects unsupported agent names", () => {
  const result = spawnSync(process.execPath, [installer, "--agent", "unknown"], { encoding: "utf8" });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /--agent must be/);
});

test("multi-target installer restores prior destinations after a later target fails", async () => {
  const root = await mkdtemp(join(tmpdir(), "unslop-installer-rollback-"));
  const source = join(root, "source");
  const first = join(root, "first", "skill");
  const blockedParent = join(root, "not-a-directory");
  try {
    await mkdir(source);
    await writeFile(join(source, "new.txt"), "new skill");
    await mkdir(first, { recursive: true });
    await writeFile(join(first, "old.txt"), "existing skill");
    await writeFile(blockedParent, "file blocks second destination");
    await assert.rejects(() => installTargetsAtomically(source, [
      { agent: "first", path: first },
      { agent: "second", path: join(blockedParent, "skill") }
    ]), /all earlier destinations were rolled back/);
    assert.equal(await readFile(join(first, "old.txt"), "utf8"), "existing skill");
    await assert.rejects(() => readFile(join(first, "new.txt")));
  } finally { await rm(root, { recursive: true, force: true }); }
});
