import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const usage = "usage: node snapshot.mjs <url or local file> <out.html> [pass label] [--dark | --light] [--width 1440] [--height 810]";
const args = process.argv.slice(2);
const positionals = [];
let width = 1440;
let height = 810;
const size = (name, value) => {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) {
    console.error(`--${name} must be a whole number above 0, got "${value}"`);
    process.exit(1);
  }
  return n;
};
for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  const match = /^--(width|height)(?:=(.*))?$/.exec(arg);
  if (match) {
    const value = match[2] ?? args[++i];
    if (value === undefined || value.startsWith("--")) {
      console.error(`--${match[1]} needs a value, like --${match[1]} 1440`);
      process.exit(1);
    }
    if (match[1] === "width") width = size("width", value);
    else height = size("height", value);
  } else if (!arg.startsWith("--")) {
    positionals.push(arg);
  }
}
const [url, out, label] = positionals;
const scheme = args.includes("--dark") ? "dark" : args.includes("--light") ? "light" : "no-preference";
if (!url || !out) {
  console.error(usage);
  process.exit(1);
}
// A path on disk is a page too: a bare file path is not a URL, and
// Playwright rejects it with a protocol error, so turn it into one.
const target = statSync(url, { throwIfNoEntry: false })?.isFile() ? pathToFileURL(resolve(url)).href : url;

async function browserKit() {
  for (const name of ["playwright", "playwright-core"]) {
    try {
      return await import(name);
    } catch {}
    try {
      return createRequire(join(process.cwd(), "package.json"))(name);
    } catch {}
  }
  throw new Error("Playwright is not installed. In your project, run `npm install -D playwright` followed by `npx playwright install chromium`.");
}

const chrome = [process.env.CHROME_PATH, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"].find((path) => path && existsSync(path));
const runId = randomUUID();
const startedAt = new Date().toISOString();
let browser = null;
let capture = { assets: [] };
const pageErrors = [];
const failedRequests = [];
try {
  const { chromium } = await browserKit();
  browser = await chromium.launch(chrome ? { executablePath: chrome } : {});
  const page = await browser.newPage({ viewport: { width: Number(width), height: Number(height) }, colorScheme: scheme });
  page.on("pageerror", (error) => pageErrors.push(String(error?.message || error)));
  page.on("requestfailed", (request) => failedRequests.push({ url: redactUrl(request.url()), reason: request.failure()?.errorText || "request failed" }));
  await page.goto(target, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(600);
  await page.evaluate(async () => {
    const pause = (ms) => new Promise((done) => setTimeout(done, ms));
    const root = document.scrollingElement || document.documentElement;
    let last = root.scrollHeight;
    for (let step = 0; step < 30 && root.scrollTop < 20_000; step++) {
      window.scrollBy(0, window.innerHeight);
      await pause(150);
      const grown = root.scrollHeight;
      if (grown <= last && root.scrollTop + window.innerHeight >= grown) break;
      last = grown;
    }
    window.scrollTo(0, 0);
    const loaded = (image) =>
      new Promise((done) => {
        image.addEventListener("load", done, { once: true });
        image.addEventListener("error", done, { once: true });
      });
    const pending = [...document.images].filter((image) => !image.complete);
    await Promise.race([Promise.all(pending.map(loaded)), pause(5000)]);
  });
  capture = await page.evaluate(async ([label, scheme]) => {
    const LIMIT = 3_000_000;
    const assets = [];
    const absolute = (value, base = location.href) => {
      try {
        return new URL(value, base).href;
      } catch {
        return value;
      }
    };
    const inlined = new Map();
    const inline = async (href) => {
      if (!href || href.startsWith("data:")) return href;
      if (!inlined.has(href)) {
        inlined.set(
          href,
          fetch(href)
            .then((response) => {
              if (!response.ok) { assets.push({ url: href, status: "FAILED", reason: `HTTP ${response.status}` }); return null; }
              return response.blob();
            })
            .then((blob) =>
              blob && blob.size < LIMIT
                ? new Promise((done) => {
                    const reader = new FileReader();
                    reader.onload = () => done(reader.result);
                    reader.readAsDataURL(blob);
                  })
                : (blob && assets.push({ url: href, status: "SKIPPED", reason: "Asset exceeds 3 MB inline limit" }), href),
            )
            .catch((error) => { assets.push({ url: href, status: "FAILED", reason: String(error.message || error) }); return href; }),
        );
      }
      return inlined.get(href);
    };
    const urls = async (css, base) => {
      const found = [...css.matchAll(/url\((['"]?)(?!data:)([^)'"]+)\1\)/g)];
      let result = css;
      for (const [whole, , value] of found) {
        if (/^(#|%23)/.test(value.trim())) continue;
        const data = await inline(absolute(value.trim(), base));
        result = result.split(whole).join(`url("${data}")`);
      }
      return result;
    };

    const css = [];
    for (const sheet of document.styleSheets) {
      const owner = sheet.ownerNode;
      let text = "";
      let base = location.href;
      if (sheet.href) {
        base = sheet.href;
        text = await fetch(sheet.href).then((response) => {
          if (!response.ok) { assets.push({ url: sheet.href, status: "FAILED", reason: `Stylesheet HTTP ${response.status}` }); return ""; }
          return response.text();
        }).catch((error) => { assets.push({ url: sheet.href, status: "FAILED", reason: String(error.message || error) }); return ""; });
      } else if (owner && owner.textContent.trim()) {
        text = owner.textContent;
      }
      if (!text) {
        try {
          text = [...sheet.cssRules].map((rule) => rule.cssText).join("\n");
        } catch (error) { assets.push({ url: sheet.href || "inline stylesheet", status: "WARNING", reason: String(error.message || error) }); }
      }
      const media = sheet.media && sheet.media.mediaText;
      css.push(media && media !== "all" ? `@media ${media} {\n${text}\n}` : text);
      css[css.length - 1] = await urls(css[css.length - 1], base);
    }

    const copy = document.documentElement.cloneNode(true);
    // Freeze the browser's selected image before removing responsive markup.
    const images = document.querySelectorAll("img");
    copy.querySelectorAll("img").forEach((node, index) => {
      const selected = images[index].currentSrc;
      if (selected) node.setAttribute("src", selected);
    });
    copy.querySelectorAll("script, noscript, link[rel='stylesheet'], link[rel='preload'], link[rel='modulepreload'], style").forEach((node) => node.remove());
    copy.querySelectorAll("[srcset]").forEach((node) => node.removeAttribute("srcset"));
    copy.querySelectorAll("source").forEach((node) => node.remove());
    copy.querySelectorAll("[loading]").forEach((node) => node.removeAttribute("loading"));
    for (const node of copy.querySelectorAll("img[src], video[poster], image")) {
      const attr = node.tagName === "VIDEO" ? "poster" : node.tagName.toLowerCase() === "image" ? "href" : "src";
      const value = node.getAttribute(attr);
      if (value) node.setAttribute(attr, await inline(absolute(value)));
    }
    copy.querySelectorAll("a[href]").forEach((node) => node.setAttribute("href", absolute(node.getAttribute("href"))));
    for (const node of copy.querySelectorAll("[style*='url(']")) {
      node.setAttribute("style", await urls(node.getAttribute("style"), location.href));
    }
    const style = document.createElement("style");
    let text = css.join("\n");
    if (scheme === "dark" || scheme === "light") {
      const other = scheme === "dark" ? "light" : "dark";
      text = text
        .replace(new RegExp(`prefers-color-scheme\\s*:\\s*${scheme}`, "g"), "min-width: 0px")
        .replace(new RegExp(`prefers-color-scheme\\s*:\\s*${other}`, "g"), "max-width: 0px");
      const meta = document.createElement("meta");
      meta.name = "color-scheme";
      meta.content = scheme;
      copy.querySelector("head").prepend(meta);
    }
    style.textContent = text;
    copy.querySelector("head").appendChild(style);
    if (label) {
      const meta = document.createElement("meta");
      meta.name = "unslop-pass";
      meta.content = label;
      copy.querySelector("head").prepend(meta);
    }
    return { html: "<!doctype html>\n" + copy.outerHTML, assets };
  }, [label ?? "", scheme]);
  mkdirSync(dirname(resolve(out)), { recursive: true });
  writeFileSync(resolve(out), capture.html);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: resolve(out).replace(/\.html?$/, "") + ".live.png" });
  const failures = [...capture.assets.filter((asset) => asset.status === "FAILED"), ...failedRequests, ...pageErrors.map((message) => ({ status: "WARNING", reason: message }))];
  const manifest = {
    schemaVersion: 1,
    runId, startedAt, finishedAt: new Date().toISOString(),
    status: failures.length ? "PARTIAL" : capture.assets.some((asset) => asset.status === "SKIPPED") ? "WARNING" : "PASS",
    target: redactUrl(target), viewport: { width, height }, colorScheme: scheme,
    readiness: "networkidle + document.fonts.ready + bounded lazy-load wait",
    html: resolve(out), screenshot: resolve(out).replace(/\.html?$/, "") + ".live.png",
    assets: capture.assets.map((asset) => ({ ...asset, url: redactUrl(asset.url) })),
    failedRequests: failedRequests.map((request) => ({ ...request, url: redactUrl(request.url) })), pageErrors
  };
  writeFileSync(resolve(out).replace(/\.html?$/, "") + ".capture.json", JSON.stringify(manifest, null, 2) + "\n");
  console.log(`${manifest.status}: saved ${resolve(out)}${label ? ` as ${label}` : ""}; manifest ${resolve(out).replace(/\.html?$/, "") + ".capture.json"}`);
  if (manifest.status === "PARTIAL") process.exitCode = 2;
} catch (error) {
  const manifest = {
    schemaVersion: 1, runId, startedAt, finishedAt: new Date().toISOString(),
    status: existsSync(resolve(out)) ? "PARTIAL" : "FAILED",
    target: redactUrl(target), viewport: { width, height }, colorScheme: scheme,
    assets: capture.assets.map((asset) => ({ ...asset, url: redactUrl(asset.url) })),
    failedRequests: failedRequests.map((request) => ({ ...request, url: redactUrl(request.url) })),
    pageErrors,
    errors: [{ code: "SNAPSHOT_CAPTURE_FAILED", message: redactUrl(error.message || String(error)) }],
    nextAction: /playwright/i.test(error.message) ? "Install Playwright and Chromium in the project, then rerun the snapshot command." : "Inspect the error and target access, then rerun the snapshot command."
  };
  mkdirSync(dirname(resolve(out)), { recursive: true });
  writeFileSync(resolve(out).replace(/\.html?$/, "") + ".capture.json", JSON.stringify(manifest, null, 2) + "\n");
  console.error(manifest.status + " [" + manifest.errors[0].code + "] runId=" + runId + ": " + manifest.errors[0].message);
  process.exitCode = 1;
} finally {
  await browser?.close();
}

function redactUrl(value) {
  try {
    const url = new URL(value);
    for (const key of [...url.searchParams.keys()]) if (/token|key|password|secret|code|email|auth/i.test(key)) url.searchParams.set(key, "[REDACTED]");
    return url.href;
  } catch { return String(value).replace(/(token|key|password|secret|code|email)=([^&#\s]*)/gi, "$1=[REDACTED]"); }
}
