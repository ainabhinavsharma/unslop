import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const skill = resolve(root, "skills", "unslop");

test("shared skill entry remains below Antigravity's documented preload byte limit", () => {
  const entry = resolve(skill, "SKILL.md");
  assert.ok(statSync(entry).size <= 24_000, "SKILL.md must stay within 24,000 total bytes so its body cannot be truncated");
});

test("shared skill entry and modular UI reference have no broken local Markdown links", () => {
  for (const file of [resolve(skill, "SKILL.md"), resolve(skill, "references", "ui-redesign-workflow.md")]) {
    const content = readFileSync(file, "utf8");
    for (const [, href] of content.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)) {
      if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith("#")) continue;
      const target = href.split("#", 1)[0];
      if (!target) continue;
      assert.ok(existsSync(resolve(dirname(file), target)), `${file} links to missing file ${href}`);
    }
  }
});
