import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const installer = join(root, "install.mjs");

test("installer copies the complete skill to both agent global locations", async () => {
  const home = await mkdtemp(join(tmpdir(), "unslop-installer-"));
  try {
    const result = spawnSync(process.execPath, [installer, "--agent", "both", "--scope", "user", "--home", home], { encoding: "utf8", env:{...process.env,CODEX_HOME:""} });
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
    const result = spawnSync(process.execPath, [installer, "--agent", "auto", "--scope", "project", "--project-dir", project, "--home", home], { encoding: "utf8", env:{...process.env,CODEX_HOME:""} });
    assert.equal(result.status, 0, result.stderr || result.stdout);
    await readFile(join(project, ".agents", "skills", "unslop", "SKILL.md"), "utf8");
  } finally { await rm(home, { recursive: true, force: true }); }
});

test("installer rejects unsupported agent names", () => {
  const result = spawnSync(process.execPath, [installer, "--agent", "unknown"], { encoding: "utf8", env:{...process.env,CODEX_HOME:""} });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /--agent must be/);
});

test("explicit home wins and a blocked second target preserves the first", async t=>{
  const home=await mkdtemp(join(tmpdir(),"unslop-isolated-"));
  t.after(()=>rm(home,{recursive:true,force:true}));
  const target=join(home,".agents","skills","unslop"), other=join(home,"alternate");
  const install=agent=>spawnSync(process.execPath,[installer,"--agent",agent,"--home",home],
    {encoding:"utf8",env:{...process.env,CODEX_HOME:other}});
  assert.equal(install("codex").status,0);
  assert.ok((await readFile(join(target,"SKILL.md"),"utf8")).includes("unslop"));
  await assert.rejects(readdir(other),{code:"ENOENT"});
  await writeFile(join(target,"owner.txt"),"saved");
  await writeFile(join(home,".gemini"),"occupied");
  assert.equal(install("both").status,1);
  assert.equal(await readFile(join(target,"owner.txt"),"utf8"),"saved");
  assert.deepEqual(await readdir(dirname(target)),["unslop"]);
});
