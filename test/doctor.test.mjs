import test from "node:test";
import assert from "node:assert/strict";
import { cp, mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseDoctorArgs, runDoctor } from "../skills/unslop/scripts/doctor.mjs";

test("doctor argument validation and help are local and read-only", () => {
  assert.throws(() => parseDoctorArgs(["--unknown"]), /Unknown option/);
  assert.throws(() => parseDoctorArgs(["--project"]), /requires a path/);
  assert.equal(parseDoctorArgs(["--help"]).help, true);
});

test("doctor reports runtime, optional gaps and v1 project without reading credential values", async () => {
  const root = await mkdtemp(join(tmpdir(), "unslop-doctor-"));
  const project = join(root, "project");
  try {
    await mkdir(project);
    await writeFile(join(project, "project.json"), JSON.stringify({ schemaVersion: 1, aiProvider: { provider: "deterministic", apiKey: "never-store-this" } }));
    const report = await runDoctor({ project, home: root, env: { PATH: process.env.PATH, OPENAI_API_KEY: "never-print-this" } });
    assert.ok(["READY_WITH_OPTIONAL_GAPS", "BLOCKED"].includes(report.status));
    assert.equal(report.runtime.node.required, ">=22");
    assert.equal(report.project.schemaVersion, 1);
    assert.equal(report.project.provider, "deterministic");
    assert.equal(report.safety.networkRequests, 0);
    assert.equal(report.safety.filesChanged, 0);
    assert.doesNotMatch(JSON.stringify(report), /never-store-this|never-print-this/);
    assert.equal(await readFile(join(project, "project.json"), "utf8").then(text=>text.includes("never-store-this")), true);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("doctor runs from a global skill copy without the source repository", async () => {
  const root = await mkdtemp(join(tmpdir(), "unslop-global-doctor-"));
  const install = join(root, ".gemini", "config", "skills", "unslop");
  const project = join(root, "project");
  try {
    await mkdir(project);
    await cp(new URL("../skills/unslop", import.meta.url), install, { recursive: true });
    await writeFile(join(project, "project.json"), JSON.stringify({ schemaVersion: 1 }));
    const result = spawnSync(process.execPath, [join(install, "scripts", "doctor.mjs"), "--project", project], { cwd: project, encoding: "utf8", timeout: 10000, windowsHide: true });
    assert.equal(result.status, 0, result.stderr || result.stdout);
    const report = JSON.parse(result.stdout);
    assert.ok(["READY_WITH_OPTIONAL_GAPS", "BLOCKED"].includes(report.status));
    assert.equal(report.project.status, "AVAILABLE");
    assert.equal(report.safety.networkRequests, 0);
    assert.equal(report.safety.filesChanged, 0);
  } finally { await rm(root, { recursive: true, force: true }); }
});
