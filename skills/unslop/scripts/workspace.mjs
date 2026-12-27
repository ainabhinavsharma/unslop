import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

export const digest = value => createHash("sha256").update(value).digest("hex");
export async function fingerprint(file) {
  try { return digest(await readFile(file)); }
  catch (error) { if (error.code === "ENOENT") return null; throw error; }
}

export async function atomicWrite(file, data) {
  const temp = file + ".tmp-" + randomUUID();
  await mkdir(dirname(file), {recursive:true});
  const info = await stat(file).catch(error => {
    if (error.code !== "ENOENT") throw error;
  });
  try {
    await writeFile(temp, data, {flag:"wx", mode:info?.mode});
    await rename(temp, file);
  } finally { await rm(temp, {force:true}); }
}

// The lock is shared across CLI and dashboard processes. Never steal a slow writer's lock.
export async function lockWorkspace(root) {
  const lock = resolve(root, ".unslop-write.lock");
  const deadline = Date.now() + 15000;
  for (;;) {
    try { await mkdir(lock); break; }
    catch (error) {
      if (error.code !== "EEXIST") throw error;
      if (Date.now() > deadline) throw new Error("Workspace busy. Retry after the writer finishes. After a crash, confirm all writers are stopped before removing " + lock);
      await delay(20 + Math.floor(Math.random()*40));
    }
  }
  return () => rm(lock, {recursive:true, force:true});
}

export function routeFile(slug) {
  if (slug === "/") return "homepage.md";
  const name = slug.slice(1);
  if (/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name) && name.length <= 70 &&
      !/^(homepage|page|con|prn|aux|nul|com\d|lpt\d)$/.test(name)) return name + ".md";
  const prefix = name.toLowerCase().replace(/[^a-z0-9]+/g,"-").slice(0,40) || "page";
  return prefix + "--" + digest(slug).slice(0,24) + ".md";
}

export function tableCells(line) {
  return line.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map(cell => cell.trim().replace(/\\\|/g, "|"));
}

export async function inputs(root, manifest) {
  const identify = field => manifest.files[field] ? fingerprint(resolve(root,manifest.files[field])) : null;
  return { research:await identify("research"), inventory:await identify("siteInventory"),
    intelligence:await identify("intelligence"), positioning:await identify("positioning") };
}
export async function freshness(root, manifest) {
  const current = await inputs(root, manifest);
  const approved = manifest.state?.approvals ?? {};
  const valid = Boolean(current.research && current.intelligence && current.positioning &&
    manifest.state?.intelligence === "ready-for-review" &&
    Object.entries(current).every(([key,value]) => manifest.analysisInputs?.[key] === value));
  const check = async key => Boolean(valid && approved[key]?.sha256 &&
    approved[key].sha256 === await fingerprint(resolve(root,manifest.files[key])) &&
    approved[key].researchSha256 === current.research && approved[key].intelligenceSha256 === current.intelligence);
  return {valid, positioning:await check("positioning"), sitemap:await check("sitemap")};
}
