import { mkdtemp, mkdir, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { spawn } from "node:child_process";
import { createDashboardServer } from "../skills/unslop/scripts/content-dashboard.mjs";
import { createRequire } from "node:module";
const {chromium}=createRequire(import.meta.url)("playwright");
const checkOnly=process.argv.includes("--check");

const outputFile = resolve(process.env.DEMO_OUTPUT || "docs/demos/content-dashboard-walkthrough.mp4");
const fixtureRoot = await mkdtemp(resolve(tmpdir(), "unslop-dashboard-video-"));
const videoDir = await mkdtemp(resolve(tmpdir(), "unslop-dashboard-video-frames-"));
const projectDir = resolve(fixtureRoot, "project");
const siteDir = resolve(fixtureRoot, "sample-website");

async function json(path, value) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, JSON.stringify(value, null, 2) + "\n");
}
async function textFile(path, value) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, value, "utf8");
}
function run(command, args) {
  return new Promise((resolveRun, reject) => {
    const child = spawn(command, args, { stdio: "inherit" });
    child.once("error", reject);
    child.once("exit", (code) => code === 0 ? resolveRun() : reject(new Error(command + " exited with code " + code)));
  });
}
async function pause(page, milliseconds = 900) {
  await page.waitForTimeout(checkOnly ? Math.min(milliseconds,100) : milliseconds);
}
let server;
let browser;
let context;
try {
  const homepage = [
    "# Bring every project into focus",
    "",
    "Meta description: A calmer project onboarding workspace that helps teams organise requests, ownership and next steps.",
    "",
    "## A clear start for every team",
    "",
    "Northstar is a project onboarding workspace for teams that need a shared view of requests, owners and next steps. Bring the important details into one place so people can understand what is happening and what needs attention.",
    "",
    "A new request should not disappear into a long message thread. Give each handoff a clear owner, a useful status and enough context for the next person to act with confidence.",
    "",
    "## A practical way to keep work moving",
    "",
    "Capture the request, agree who owns the next step and keep the latest context close to the work. Teams can see what has been agreed without searching through disconnected conversations.",
    "",
    "The workspace is designed around the real sequence of a handoff: understand the request, decide what happens next and keep the people involved up to date.",
    "",
    "## Make the next step clear",
    "",
    "A shared process makes it easier to spot unanswered questions and follow up with the right person. Read more about the [Northstar services](/services) and how the team approaches project onboarding.",
    "",
    "## Start a conversation",
    "",
    "Tell us how your team manages incoming work today. We can help you map the handoffs that need a clearer process.",
    "",
    "[Talk to the team](https://northstar.example/contact)",
    ""
  ].join("\n");
  const services = [
    "# Services for smoother project handoffs",
    "",
    "Meta description: Explore Northstar's project onboarding and workflow design services.",
    "",
    "## Map the current process",
    "",
    "Understand where requests begin, who takes responsibility and what information is needed before work can move forward.",
    "",
    "## Design a useful handoff",
    "",
    "Create a process that makes ownership and next steps understandable to the people doing the work.",
    "",
    "## Keep improving the workflow",
    "",
    "Review the process with the team and refine the parts that create confusion. See the [homepage](/) for the overall Northstar approach.",
    ""
  ].join("\n");

  await Promise.all([
    mkdir(resolve(projectDir, "site"), { recursive: true }),
    mkdir(resolve(projectDir, "strategy"), { recursive: true }),
    mkdir(resolve(projectDir, "content-production", "content-drafts"), { recursive: true }),
    mkdir(resolve(siteDir, "src", "content"), { recursive: true })
  ]);
  await json(resolve(projectDir, "project.json"), {
    schemaVersion: 1,
    name: "Northstar Studio — sample project",
    website: "https://northstar.example",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    state: { siteInventory: "complete", research: "provided", intelligence: "ready-for-review", implementation: "content-system-prepared" },
    files: {
      siteInventory: "site/site-inventory.json",
      approvedSitemap: "strategy/approved-sitemap.json",
      research: "business-research.json",
      intelligence: "strategy/business-intelligence.json"
    }
  });
  await json(resolve(projectDir, "site", "site-inventory.json"), {
    startUrl: "https://northstar.example/",
    warnings: [],
    failures: [],
    pages: [
      {
        url: "https://northstar.example/", finalUrl: "https://northstar.example/", status: 200, depth: 0,
        links: ["https://northstar.example/services"],
        data: {
          title: "Bring every project into focus | Northstar",
          description: "A calmer project onboarding workspace for teams.",
          h1: ["Bring every project into focus"],
          headings: [{ level: 1, text: "Bring every project into focus" }, { level: 2, text: "A clear start for every team" }],
          wordCount: 180, ctas: ["Talk to the team"], imagesMissingAlt: 0, links: []
        }
      },
      {
        url: "https://northstar.example/services", finalUrl: "https://northstar.example/services", status: 200, depth: 1,
        links: ["https://northstar.example/"],
        data: {
          title: "Services | Northstar",
          description: "Project onboarding and workflow design services.",
          h1: ["Services for smoother project handoffs"],
          headings: [{ level: 1, text: "Services for smoother project handoffs" }, { level: 2, text: "Map the current process" }],
          wordCount: 90, ctas: ["Talk to the team"], imagesMissingAlt: 0, links: []
        }
      }
    ]
  });
  await json(resolve(projectDir, "strategy", "approved-sitemap.json"), [
    { slug: "/", title: "Bring every project into focus", purpose: "Explain the Northstar offer and guide visitors to a conversation.", audience: "Operations and project teams" },
    { slug: "/services", title: "Services for smoother project handoffs", purpose: "Explain the onboarding and workflow design service.", audience: "Operations leads" }
  ]);
  await json(resolve(projectDir, "business-research.json"), {
    business: {
      name: "Northstar Studio", website: "https://northstar.example",
      offer: "Project onboarding and workflow design",
      audiences: ["Operations teams", "Project leads"],
      conversionGoal: "Start a conversation",
      evidenceRefs: { offer: ["evidence-001"] }
    },
    evidence: [{
      id: "evidence-001", kind: "first-party", status: "verified",
      claim: "Northstar provides project onboarding and workflow design.",
      sourceTitle: "Approved sample service brief",
      sourceUrl: "https://northstar.example/brief",
      accessedAt: "2026-12-02",
      notes: "Fictional sample evidence used only for this recorded demonstration."
    }, {
      id: "evidence-002", kind: "competitor", status: "user-provided",
      claim: "The visible competitor homepage emphasises shared delivery and project visibility.",
      sourceTitle: "Fictional competitor homepage sample",
      sourceUrl: "https://fieldnote.example/",
      accessedAt: "2026-12-02",
      notes: "Fictional sample observation used only for this recorded demonstration."
    }],
    competitors: [{
      name: "Fieldnote Works", website: "https://fieldnote.example",
      positioning: "A project workspace for shared delivery",
      observations: [{ area: "Homepage message", claim: "Emphasises shared delivery and project visibility.", evidenceIds: ["evidence-002"] }]
    }]
  });
  await json(resolve(projectDir, "strategy", "business-intelligence.json"), {
    competitors: [{
      name: "Fieldnote Works", website: "https://fieldnote.example",
      positioning: "A project workspace for shared delivery",
      crawledPages: 2,
      observations: [{ area: "Homepage message", claim: "Emphasises shared delivery and project visibility.", evidenceIds: ["evidence-002"] }]
    }]
  });
  await textFile(resolve(projectDir, "content-production", "claim-ledger.md"), [
    "# Claim and evidence ledger", "",
    "| Claim | Type | Evidence ID / source | Allowed wording | Caveat | Status |",
    "|---|---|---|---|---|---|",
    "| Northstar provides project onboarding and workflow design | Service description | evidence-001 | Project onboarding and workflow design | Sample-only evidence | Verified |",
    ""
  ].join("\n"));
  await textFile(resolve(projectDir, "content-production", "content-drafts", "homepage.md"), homepage);
  await textFile(resolve(projectDir, "content-production", "content-drafts", "services.md"), services);

  await json(resolve(siteDir, ".unslop-content-map.json"), {
    schemaVersion: 1,
    pages: [
      { slug: "/", file: "src/content/homepage.mdx" },
      { slug: "/services", file: "src/content/services.mdx" }
    ]
  });
  await textFile(resolve(siteDir, "src", "content", "homepage.mdx"), [
    "# Northstar sample website", "",
    "<!-- UNSLOP:START / -->", "Current homepage copy", "<!-- UNSLOP:END / -->", ""
  ].join("\n"));
  await textFile(resolve(siteDir, "src", "content", "services.mdx"), [
    "# Northstar sample services", "",
    "<!-- UNSLOP:START /services -->", "Current services copy", "<!-- UNSLOP:END /services -->", ""
  ].join("\n"));

  server = createDashboardServer({ projectDir, siteDir });
  await new Promise((resolveListen, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolveListen);
  });
  const address = server.address();
  const url = "http://127.0.0.1:" + address.port;

  browser = await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined});
  context = await browser.newContext({
    viewport: { width: 1440, height: 960 },
    recordVideo: checkOnly ? undefined : { dir: videoDir, size: { width: 1440, height: 960 } }
  });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.goto(url, { waitUntil: "networkidle" });
  await page.locator("#project").waitFor({ state: "visible" });
  await pause(page, 1500);

  await page.locator(".side [data-view='pages']").click();
  const firstPageRow = page.locator("#main .table-wrap tbody tr[data-page]").first();
  await firstPageRow.waitFor({ state: "visible" });
  await firstPageRow.click();
  await pause(page, 1200);

  let edited = await page.locator("#editor").inputValue();
  edited = edited.replace(
    "A new request should not disappear into a long message thread.",
    "A new request should not disappear into a long message thread. Keep the handoff visible and give the next person the context they need."
  );
  await page.locator("#editor").fill(edited);
  await page.locator("#save").click();
  await page.getByText("Draft saved. Review the current sections before approval.",{exact:true}).waitFor();
  await pause(page, 1100);

  await page.locator("[data-tab='compare']").click();
  await page.locator("#varianttext").fill("A clearer path from request to finished handoff");
  await page.locator("#addvariant").click();
  await page.locator("[data-promote]").first().waitFor({ state: "visible" });
  await pause(page, 1000);
  page.once("dialog", (dialog) => dialog.accept());
  await page.locator("[data-promote]").first().click();
  await page.getByText("Variation promoted to draft",{exact:true}).waitFor();
  await pause(page, 1100);

  const reviewCount = await page.locator("[data-review='approved']").count();
  for (let index = 0; index < reviewCount; index++) {
    await Promise.all([
      page.waitForResponse(res=>res.url().endsWith("/api/state") && res.ok()),
      page.locator("[data-review='approved']").nth(index).click()
    ]);
    await page.locator(".sectiontop .status.approved").nth(index).waitFor();
    await pause(page, 220);
  }
  await pause(page, 900);

  await page.locator(".side [data-view='claims']").click();
  await pause(page, 1200);
  await page.locator(".side [data-view='competitors']").click();
  await page.locator("[data-research-tab='research']").waitFor({ state: "visible" });
  await pause(page, 1400);
  await page.locator("[data-research-tab='landscape']").click();
  await page.getByRole("heading",{name:"Competitor messaging"}).waitFor();
  await pause(page, 1400);
  await page.locator("[data-research-tab='research']").click();
  await page.locator("#ai-provider").scrollIntoViewIfNeeded();
  await pause(page, 1600);
  await page.locator(".side [data-view='overview']").click();
  await pause(page, 1000);

  await page.locator(".side [data-view='pages']").click();
  await page.locator("[data-page='/']").click();
  await page.locator("#publish").waitFor({ state: "visible" });
  page.once("dialog", (dialog) => dialog.accept());
  await page.locator("#publish").click();
  await page.locator("#toast").filter({hasText:"Published to"}).waitFor();
  const published=await readFile(resolve(siteDir,"src/content/homepage.mdx"),"utf8");
  if(!published.includes("A clearer path from request to finished handoff") || !published.includes("Keep the handoff visible"))
    throw new Error("Published file did not contain both expected edits.");
  if(errors.length) throw new Error(errors.join("\n"));
  await pause(page, 1900);

  await context.close();
  context = null;
  await browser.close();
  browser = null;

  if(checkOnly) console.log("Dashboard journey and published copy verified.");
  else {
  const webmFiles = (await (await import("node:fs/promises")).readdir(videoDir)).filter((name) => name.endsWith(".webm"));
  if (!webmFiles.length) throw new Error("Playwright did not produce a browser recording.");
  await mkdir(dirname(outputFile), { recursive: true });
  await run("ffmpeg", [
    "-y", "-i", resolve(videoDir, webmFiles[0]),
    "-an", "-c:v", "libx264", "-preset", "fast", "-crf", "27",
    "-pix_fmt", "yuv420p", "-movflags", "+faststart", outputFile
  ]);
  console.log("Recorded working Pagegrove Content Intelligence Dashboard demo: " + outputFile);
  }
} finally {
  if (context) await context.close().catch(() => {});
  if (browser) await browser.close().catch(() => {});
  if (server) await new Promise((resolveClose) => server.close(resolveClose));
  await rm(fixtureRoot, { recursive: true, force: true });
  await rm(videoDir, { recursive: true, force: true });
}
