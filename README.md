# Unslop

## Build a website for your business

1. [Download Unslop](https://github.com/ainabhinavsharma/unslop/archive/refs/heads/main.zip), extract the ZIP and double-click **index.html** in Chrome or Edge. Keep the folder together. No installation or account is needed to edit.
2. Select **Create a website** and describe your business. Choose **Improve a website** to reuse text from an existing page, or explore the walking tour example first.
3. Compare the three designs, then click the preview to edit. Try phone view and run **Check site**.
4. **Publish** prepares a standalone website. Upload the exported **index.html** to a static host to make it public. Save a separate editable backup under **Versions**.

[Read the business owner’s guide](studio/README.md) for importing, publishing and updating. The optional **START-HERE.cmd** launcher enables public page import with Node.js 22 or newer. Studio builds one-page informational sites. Existing stores, forms, logins and other application features stay on the original website.

## Developer tools and practice

**Upgrading an existing project?** Read [the reliability fixes and migration guide](docs/RELIABILITY.md) before running analysis or preparing briefs. Back up the workspace, including untracked drafts. Never initialize over an existing project.

## Try Unslop on a practice website

Want to see exactly what changes? Help two friends price a pottery class at the fictional Mitti studio. Try the broken button, publish a new headline through the real dashboard, compare the two layouts and download a short video of your result.

1. [Download the repository ZIP](https://github.com/ainabhinavsharma/unslop/archive/refs/heads/main.zip) and extract it. Install [Node.js 22 or newer](https://nodejs.org/) if needed.
2. On Windows, double-click **PRACTICE.cmd** inside the extracted folder. On macOS or Linux, run `node tutorial/start.mjs --open` from the repository folder.
3. In desktop Chrome or Edge, select **Install & start practice**. The kit installs the skill in a local practice folder. No API key, agent account or global install is needed.
4. Follow the [practice guide](tutorial/README.md). Choose **Compare** to see exactly what publishing changed and **Record** to generate a video from your published copy.

The sample layout and calculator come with the tutorial. For your own one-page site, use Studio above. For a custom application, a coding agent can use the developer tools below. The local practice server never publishes your website online.

## One-click install for Codex and Google Antigravity

Unslop now includes a shared installer for both agents. Install Node.js 22+ and Git, clone this repository, then run a single command:

**Windows (PowerShell):**
```powershell
git clone https://github.com/ainabhinavsharma/unslop.git
cd unslop
.\install.ps1
```

**macOS / Linux:**
```bash
git clone https://github.com/ainabhinavsharma/unslop.git
cd unslop
bash ./install.sh
```

The installer checks the Node.js version, detects available Codex and Antigravity installations, selects their supported skill folders, copies the complete Unslop skill, and backs up an existing Unslop folder before replacing it. If detection is inconclusive, it installs to both standard global locations. It does not install the agent applications or grant credentials/permissions.

- Codex global: `~/.agents/skills/unslop/` (or `$CODEX_HOME/skills/unslop/`)
- Antigravity App / IDE / CLI global: `~/.gemini/config/skills/unslop/`
- Shared project install: `.agents/skills/unslop/` in the website repository (use `node /path/to/unslop/install.mjs --scope project --project-dir .`)

To select an agent explicitly: `node install.mjs --agent codex`, `--agent antigravity` or `--agent both`. Restart/reload the agent after a global install. Antigravity CLI can run `/skills reload`; Antigravity App/IDE discovers the skill on the next turn. Codex may require a new session.

**Use the same workflows in either agent:** ask for a website audit, visual redesign, business/competitor intelligence, one-stop website strategy, content production, dashboard review or final QA. The prompts and exact feature-by-feature examples are in [the Codex + Antigravity quick-start](docs/AGENT-QUICKSTART.md).

**Compatibility status:** installer destinations, copied files and the shared skill payload are automated in CI. The hosted CI runners do not launch proprietary Codex or Antigravity desktop applications, so manual app-level invocation remains a release checklist item—not a claimed automated test. See [the compatibility checklist](docs/AGENT-QUICKSTART.md#feature-and-compatibility-checklist).

---

**An AI-assisted website strategy, content and design toolkit for founders, marketers, interns and developers.**

Unslop helps a team move from an unclear website brief to a researched, planned, written, reviewed and implementation-ready website. It combines an AI coding-agent skill with local Node.js tools and a browser-based Content Intelligence Dashboard.

Use it to:
- Audit an existing website's content, user experience, visual design, SEO basics and conversion journey.
- Understand a business, its audience, offer, positioning and supporting evidence.
- Research competitor messaging and identify opportunities without copying competitors.
- Plan website pages, sitemap, content briefs and a consistent brand voice.
- Draft and review complete page content, compare variations and approve sections.
- Track claims and evidence, check basic content quality and prepare approved copy for a website codebase.
- Improve an interface with a product-specific visual direction instead of generic AI-generated styling.

> **What Unslop is — and is not**
>
> Unslop is a toolkit used inside a coding agent such as Claude Code, OpenAI Codex or Google Antigravity. It is not a hosted website builder, a public SaaS dashboard or an automatic deployment service. Your coding agent works with your website code; Unslop provides the workflow, research files, review controls and local dashboard.

## See Unslop in action

The repository includes real visual reference assets and a browser-recorded walkthrough of the shipped Content Intelligence Dashboard.

| Dashboard visual example | Website hero visual example |
|---|---|
| ![Unslop dashboard visual example](skills/unslop/references/refs/unslop-dashboard-after.webp) | ![Unslop website hero visual example](skills/unslop/references/refs/unslop-hero-after.webp) |

**[Watch the Content Intelligence Dashboard walkthrough (MP4)](docs/demos/content-dashboard-walkthrough.mp4)**

The walkthrough uses a fictional sample project to demonstrate the actual dashboard interface. The two still images above are visual-design reference examples included in the repository; they are not customer case studies. A verified before-and-after pair from a real startup website is not currently included, so this README does not label unrelated images as a before-and-after result.

## Who should use it?

- **Startup founders:** clarify the offer, audience, differentiation and conversion goal before investing in a website redesign or new marketing pages.
- **Startup and growth teams:** create evidence-led landing pages, service pages, product messaging and competitor comparisons.
- **Marketing and content teams:** produce consistent page drafts, review claims and maintain content quality.
- **Designers and developers:** audit and improve existing interfaces while preserving working features and the site's technical conventions.
- **Interns and mentors:** follow a repeatable process, document research, link claims to evidence and submit work that can be reviewed.

## How the complete workflow fits together

1. **Audit** — understand the existing site, its content, structure and user journey.
2. **Research** — record business facts, audiences, customer problems, outcomes, evidence and competitor observations.
3. **Plan** — generate a business brief, positioning options, opportunity map and recommended sitemap.
4. **Approve** — have the business owner or supervisor review the positioning and page plan.
5. **Create** — prepare page briefs and content guidance, then use your coding agent to implement the approved work.
6. **Review** — use the dashboard to edit drafts, compare variations, approve sections and inspect evidence and SEO checks.
7. **Publish safely** — map approved content to existing website files, inspect the Git diff, run the site's tests/build and deploy through the site's normal process.

Human review remains essential. Unslop does not invent proof, decide business strategy on behalf of a founder or silently publish unapproved claims.

## What a startup can get out of it

For startups supported through DBERT startup programmes, Unslop can provide a practical, repeatable website and go-to-market content workflow:

- A clearer articulation of the startup's product, customer, problem and value proposition.
- A documented view of competitor messaging and potential market-positioning gaps.
- A prioritised website structure instead of disconnected pages written without a strategy.
- More consistent landing-page and product content, with claims linked to source material.
- A reviewable handoff between founders, interns, designers and developers.
- A local content workspace that helps a small team manage drafts and approvals without introducing a separate hosted content platform.

These are workflow benefits, not guaranteed business outcomes. Unslop does not promise traffic, search rankings, leads, funding, sales or product-market fit. Those outcomes depend on the startup, its market, execution and measurement.

## Scope and limitations

**Included:** website and content audits; visual-design guidance; business and competitor intelligence; site crawling of permitted public pages; positioning and sitemap planning; content briefs and drafts; evidence and claim review; local dashboard editing and approvals; controlled publishing to explicitly mapped Markdown/MDX content areas.

**Not included:** a hosted CMS; user accounts or team permissions; a replacement for a human researcher, designer or legal reviewer; guaranteed market research accuracy; production AI access without your own approved provider and credentials; automatic deployment, analytics, ranking measurement or conversion tracking.

The dashboard is a local, single-user tool without authentication. Keep it on localhost. Use only websites and information you are authorised to process. Review AI-provider data handling before sending business information to an external endpoint.

## Developed under the DBERT Internship Program

This upgraded and extended Unslop project is developed under the **[DBERT Internship Program](https://dbert.in/)**. It is intended to be useful as both a practical tool and a structured learning project: interns can practise business research, competitor analysis, website strategy, content development, evidence handling, design critique, implementation handoffs and quality assurance using one connected workflow.

DBERT startup-programme teams may use the workflow to help participating startups organise website and marketing work. The startup remains responsible for its business decisions, factual claims, approvals and production deployment.


---

## Start here

This guide is written for interns, marketers, founders and developers who are new to Unslop. You do not need to understand every script before starting. Follow the stages in order.

> **What is Unslop?**
>
> Unslop is not a hosted website builder or a website you sign into. It is a set of instructions and tools that you use with a coding agent (such as Claude Code, Codex or Google Antigravity). The agent works with your website's code. The Unslop scripts create project files, research reports and a local Content Intelligence Dashboard to help people review the work.

### The complete workflow

1. **Install and open Unslop** — put the skill in your coding agent and open the website project you are working on.
2. **Create a website project** — provide the website URL or start with a business name.
3. **Add real business information** — describe the offer, audience, problems, outcomes and supporting evidence.
4. **Research and plan** — crawl the website, compare competitors and create strategy reports.
5. **Approve the plan** — select a positioning direction and approve the sitemap before broad implementation.
6. **Create the website** — let the coding agent use the approved briefs to write content and implement the pages.
7. **Review content in the dashboard** — edit drafts, compare variations, approve sections and inspect evidence and SEO checks.
8. **Publish and test** — write approved copy into mapped content files, inspect the Git diff and run the website's tests/build.

The website owner or designated reviewer should make the business, positioning, sitemap and publishing decisions. Interns can prepare research and drafts, but must not mark an unverified claim as verified just to clear a warning.

## 1. Install the tools

### You need

- **Node.js 22 or newer** for the project and dashboard scripts. The repository's automated tests run on Node 22.
- **Git** to clone this repository and manage website changes.
- A coding agent that can read and edit the website project, for example Claude Code, Codex or Google Antigravity.
- Access to the website's code repository if you intend to implement or publish website changes.

The dashboard server uses Node.js built-in modules. It does not need a database or a separate frontend build step.

Check your versions:

```bash
node --version
git --version
```

### Windows quick start (PowerShell)

After cloning the repository and opening PowerShell in its root folder, run the environment check:

```powershell
.\scripts\windows\Setup-Unslop.ps1
```

The check confirms that Node.js 22 or newer, Git and the required Unslop files are available. It does not install software or change your project.

Once you have created a project using the steps below, start its existing Content Intelligence Dashboard with:

```powershell
.\scripts\windows\Start-Dashboard.ps1 -Project ..\example-project
```

If you have configured the optional, explicitly mapped publishing workflow, include the website repository:

```powershell
.\scripts\windows\Start-Dashboard.ps1 -Project ..\example-project -SiteDir ..\example-website
```

Open the URL printed in the PowerShell window (normally http://127.0.0.1:4173). Keep that window open while using the dashboard; press Ctrl+C to stop it. The original Node commands remain supported on Windows, macOS and Linux.

### Get the Unslop repository

Open a terminal (PowerShell on Windows, Terminal on macOS, or your Linux terminal) and run:

```bash
git clone https://github.com/ainabhinavsharma/unslop.git
cd unslop
```

Keep this folder available. The commands in this guide assume that your terminal is opened at the Unslop repository root.

### Install Unslop in your coding agent

**Codex and Google Antigravity:** use the one-command installer at the top of this README or follow the [agent quick-start](docs/AGENT-QUICKSTART.md). The installer detects supported agent locations and installs the same skill payload. You can also select `--agent codex`, `--agent antigravity` or `--agent both`.

**Claude Code:** install the repository's plugin:

```bash
claude plugin marketplace add ainabhinavsharma/unslop
claude plugin install unslop@unslop-community
```

Start a new Claude Code session or run `/reload-plugins` in an existing session.

**Check that it is available**

Open your website project in the coding agent and ask:

> Use the Unslop skill. Explain which Unslop workflows are available and when you would use them. Do not edit any files yet.

The agent should identify the audit, visual-design, marketing-content, one-stop website and dashboard workflows. If it cannot, check that the skill is installed in the correct folder and restart/reload the agent.

## 2. Create your first website project

Run the commands from the root of the Unslop repository. The generated project folder can live beside this repository; it does not have to be inside it.

### Beginner option: guided project setup

If you are unsure what information to enter, let the CLI ask you step by step:

```bash
node skills/unslop/scripts/website-project.mjs init --interactive --out ../example-project
```

The prompts cover the business name, website, category, offer, audiences, customer problems, outcomes, mechanism, differentiators, conversion goal and brand voice. Press Enter to skip anything you do not know. The wizard pre-fills the canonical `business-research.json`; add source records and evidence links in the dashboard before analysis. This does not replace the guided Business & competitors dashboard or the existing non-interactive CLI.

### Option A — improve an existing website

Replace the example URL and name with the website you are authorised to review:

```bash
node skills/unslop/scripts/website-project.mjs init https://example.com --name "Example Business" --out ../example-project
```

This creates a project folder and crawls a bounded set of public pages on the supplied website. It saves the discovered pages, a site audit, a site map and a content plan.

### Option B — plan a new website

When the business does not have a website yet:

```bash
node skills/unslop/scripts/website-project.mjs init --name "Example Business" --out ../example-project
```

This creates a project folder without running a website crawl.

### What was created?

Open the generated folder (for example, ../example-project). You should see files similar to:

```text
example-project/
  project.json
  README.md
  business-research.json
  site/
    site-inventory.json       # only when an existing URL was supplied
    site-audit.md
    site-map.md
    content-plan.md
```

Do not delete project.json. It is the manifest that connects the workflow stages.

## 3. Add business information and evidence

The easiest way is to use the built-in **Business & competitors** editor in the Content Intelligence Dashboard. From the Unslop repository root, start it after creating your project:

    .\scripts\windows\Start-Dashboard.ps1 -Project ..\example-project

On macOS or Linux, or without the PowerShell launcher:

    node skills/unslop/scripts/content-dashboard.mjs --project ../example-project

Open **Business & competitors** in the dashboard. Fill in the business facts, add source records, link evidence IDs to important facts, and record directly observed competitor messaging. Select **Save business research**. You can still edit business-research.json directly for bulk changes or automation; the dashboard writes to that same file, so there is no second database.

Record the following in plain, specific language:

| Field | What to write |
|---|---|
| Business name and website | The real name and official URL |
| Category | What kind of business/product it is |
| Offer | What the business actually provides |
| Audiences | The people or organisations it serves |
| Problems | The real problems those audiences have |
| Outcomes | What customers are trying to achieve |
| Mechanism | How the product/service works |
| Differentiators | What is genuinely different, with evidence |
| Conversion goal | The desired next step: enquiry, demo, purchase, etc. |
| Brand voice | Existing writing characteristics, if known |
| Proof | Documents, customer-approved stories, data or other evidence |

### Evidence matters

Every important public-facing claim should be traceable to a source. Evidence records in the research file should include an ID, status, claim, source title and source URL or location, and the date it was checked.

Example shape (use your own real information and sources):

```json
{
  "evidence": [
    {
      "id": "evidence-001",
      "kind": "first-party",
      "status": "user-provided",
      "claim": "The business provides project onboarding services.",
      "sourceTitle": "Approved service description",
      "sourceUrl": "https://example.com/services",
      "publishedAt": "",
      "accessedAt": "2026-12-02",
      "notes": "Supplied by the business owner; not independently verified yet."
    }
  ]
}
```

Use user-provided when the owner has supplied the information but it has not been independently checked. Use verified only when the source actually supports the claim. Do not create invented testimonials, customer logos, prices, certifications, statistics or results.

Add competitor websites and observations in the competitors section. Keep each observation connected to evidence IDs. Competitor research is for comparison and learning; do not copy their language or assets.

**Intern tip:** ask the business owner for missing facts. Do not guess just to make the JSON look complete. A small amount of correct research is more useful than a large amount of invented information.

## 4. Generate business and competitor intelligence

After you complete the research file, return to the Unslop repository root and run:

```bash
node skills/unslop/scripts/website-project.mjs validate --project ../example-project
node skills/unslop/scripts/website-project.mjs analyze --project ../example-project
```

For a permitted public competitor-site crawl, use:

```bash
node skills/unslop/scripts/website-project.mjs analyze --project ../example-project --crawl-competitors --max-pages 12 --delay 1200
```

Run validate first. It checks the research structure, source IDs and URLs, and lists business information still missing. Structural errors must be fixed. Warnings are review prompts, not a claim that the research is complete.

### Optional AI review (not required)

New projects use **deterministic analysis only** by default. You can configure an optional reviewer after the business research is ready:

    node skills/unslop/scripts/website-project.mjs configure-ai --project ../example-project

Choose one of these modes:
- **Deterministic only:** no model, no AI service and no external transfer.
- **Ollama:** use a model installed in your local/private Ollama service, for example --ai-provider ollama --ai-model qwen3.
- **OpenAI-compatible API:** use your own endpoint and model, for example --ai-provider openai-compatible --ai-model MODEL --ai-base-url https://api.openai.com/v1.

For API providers, set the environment variable named during setup (default OPENAI_API_KEY) before running the review. In PowerShell, use $env:OPENAI_API_KEY = "your-key"; never paste the key into project.json, source code or a shared research file. Remote endpoints must use HTTPS.

The provider choice is saved in project.json; the secret is not. Analysis stays deterministic unless you explicitly add --ai-enrich:

    node skills/unslop/scripts/website-project.mjs analyze --project ../example-project --ai-enrich

This sends selected business facts and evidence-ID links, evidence source metadata, competitor observations, limited site findings, strategy opportunities and recommended page structure (not private business/evidence notes) to the selected provider for an interpretation. Do not include confidential information unless your organisation has approved the destination. The AI report is marked unverified, cannot alter evidence status and must be checked by a person. Existing deterministic reports remain available if the optional provider is unavailable.

The analysis creates a strategy folder containing reports such as:

- business-brief.md — what the business does, who it serves and what evidence is available.
- competitor-landscape.md — supplied competitor observations and public-page patterns.
- positioning-options.md — possible ways to explain the business.
- opportunity-map.md — content and website opportunities to investigate.
- recommended-sitemap.md — proposed pages and the purpose of each page.
- business-intelligence.json — structured data used by later workflow stages.

Read these reports. Correct inaccurate information and record missing evidence. A competitor crawl is a snapshot of public pages, not proof of market share, customer sentiment or product quality.

For an existing website that has changed, refresh the inventory with:

```bash
node skills/unslop/scripts/website-project.mjs refresh --project ../example-project
```

Refreshing the site marks downstream strategy approvals as stale, so analyse and review the strategy again before continuing.

## 5. Approve the positioning and sitemap

This is the most important human review stage. Do not skip it.

1. Read strategy/business-brief.md.
2. Read strategy/competitor-landscape.md and check the sources and dates.
3. Read strategy/positioning-options.md. Choose the direction that accurately represents the business.
4. Read strategy/recommended-sitemap.md. Retained pages start as `keep`. Use `update` to revise, `retire` to exclude an existing page or `defer` to postpone a suggestion. Every remaining row, including a conditional recommendation, enters the approved scope.
5. Ask the business owner or supervisor to approve the direction and page list.

Then record the decisions. The example below uses Outcome-led; use the exact option name that appears in your positioning report:

```bash
node skills/unslop/scripts/website-project.mjs approve --project ../example-project --positioning --positioning-choice "Outcome-led" --sitemap
```

The approval is attached to the reviewed research and strategy files. If those files change later, the old approval becomes invalid and must be recorded again. This is intentional: the agent should not silently build from a strategy that has changed since it was approved.

### Choose a design direction

Open **Design review** in the dashboard or run the following from the repository root.

```bash
node skills/unslop/scripts/design-review.mjs plan --project ../example-project
```

Read `design/directions.md` in the project. Compare the proposed reading orders, desktop and mobile arrangements and visitor tests using the same facts. Record observations and rejections with reasons. Adapt the strongest option to your project before preparing briefs. Existing saved drafts stay intact.

After implementation, point the reviewer at a running local preview. It records desktop and mobile screenshots, highlights repeated layouts and reports problems such as horizontal overflow and missing link targets. [See setup, examples, privacy and limitations](skills/unslop/workflows/design-review.md).

## 6. Prepare the website implementation

Run:

```bash
node skills/unslop/scripts/website-project.mjs prepare --project ../example-project
```

This generates:

```text
example-project/
  implementation/
    implementation-prompt.md
    page-briefs/
      homepage.md
      about.md
      services.md
  content-production/
    README.md
    production-plan.md
    brand-voice.md
    terminology-glossary.md
    claim-ledger.md
    seo-topic-map.md
    content-review.md
    content-drafts/
```

The page briefs explain the purpose, audience, evidence needed and editorial assignment for each approved page. The content-production folder holds shared rules so that all pages use consistent terminology, voice and claim standards.

### Ask your coding agent to implement the approved work

Open the actual website codebase in your coding agent. Then give it a prompt like this (replace the project path if yours is different):

> Read the Unslop project at ../example-project. Start with implementation/implementation-prompt.md, all files in implementation/page-briefs/, the approved sitemap and the content-production guidance. Inspect this website's existing framework, routes, styles, components and tests. Implement only the approved pages and positioning. Write complete page-specific copy into content-production/content-drafts/ first. Keep factual claims connected to the evidence ledger. Do not invent customer proof, pricing, features or results. Preserve the website's existing working features. Run the available checks and report what passed and what could not be tested.

Review the agent's plan and changes. You are responsible for confirming the result matches the approved scope. Unslop prepares the handoff; the coding agent performs the actual website code implementation.

## 7. Open the Content Intelligence Dashboard

The dashboard is the visual workspace for reviewing content across the whole project. It reads the site inventory, approved sitemap, page briefs, drafts, claim ledger and competitor research.

From the Unslop repository root run:

```bash
node skills/unslop/scripts/content-dashboard.mjs --project ../example-project
```

Open **http://127.0.0.1:4173** in your browser. Keep the terminal window open while using the dashboard. To stop it, return to the terminal and press **Ctrl+C**.

To use a different port:

```bash
node skills/unslop/scripts/content-dashboard.mjs --project ../example-project --port 4174
```

Then open http://127.0.0.1:4174.

### Dashboard guide

**Overview**

See the number of website pages, drafts, approved pages and evidence flags. The inventory is assembled from the approved sitemap, discovered website pages and generated page briefs.

**Content pages**

Select a page to open its Markdown editor. You can write or update the draft, then choose **Save draft**. New pages may start with a suggested outline; that starter is not finished website copy.

**Design review**

Record a source, what you saw and how it affects a direction. Choose, prefer or reject a structure and explain why. The same screen shows repeated passages in saved drafts and the most recent browser findings. Refresh after running the CLI. Run `prepare` again after changing your choice.

**Compare variations**

Open the **Variations** tab. Save alternative headlines or section copy. Compare the current wording with a variation, then select **Use this version** to move it into the draft. The original wording is not silently replaced before you promote a variation.

**Approve sections**

Review each section separately. Choose **Approve** when the section is accurate and ready, or **Request changes** when it needs work. A decision is tied to the exact text reviewed. Editing the text invalidates that section's previous approval, so review it again.

**Claims & evidence**

Review claims recorded in content-production/claim-ledger.md and the linked source records in business-research.json. The dashboard flags some potentially material wording (such as absolute claims and numeric results) for human review. These checks are heuristics: they can miss unsupported statements and can flag harmless wording. A person still needs to check the sources.

**SEO quality**

The page checklist looks at the information available in the project, including page title/H1, meta description, headings, basic content depth, internal links and crawler image-alt findings. It is a content-quality checklist, not an SEO ranking score. It does not measure traffic, Core Web Vitals or search-engine indexing.

**Competitor messaging**

See the competitor information and public-page observations supplied during research. Use this to understand how businesses communicate their offer. Do not copy competitor wording or treat a crawl as proof of market share or product quality.

Dashboard edits and review decisions are saved in content-dashboard.json and content-production/content-drafts/ inside your Unslop project folder.

## 8. Publish approved content into the website

Publishing is optional and is deliberately protected. Without a configured website folder and content map, the dashboard remains a local editing and review workspace.

### Prepare the website repository

Start the dashboard with --site-dir pointing to the local website codebase. For example, if the website folder is beside the Unslop repository:

```bash
node skills/unslop/scripts/content-dashboard.mjs --project ../example-project --site-dir ../example-website
```

Create a file named .unslop-content-map.json in the root of the website repository. It connects an approved page path to an **existing Markdown or MDX content file**:

```json
{
  "schemaVersion": 1,
  "pages": [
    {
      "slug": "/",
      "file": "src/content/homepage.mdx"
    },
    {
      "slug": "/services",
      "file": "src/content/services.mdx"
    }
  ]
}
```

The file names above are examples. Check the actual website's structure and map the correct existing content files. Do not map a route to a JavaScript/TypeScript component file. The mapped file must accept the Markdown/MDX content that the dashboard writes.

### Add the content markers

In each mapped content file, add one unique and ordered marker pair around the area that Unslop is allowed to manage. For the homepage:

```md
<!-- UNSLOP:START / -->
This is the section of content that Unslop may replace.
<!-- UNSLOP:END / -->
```

For the /services page, use:

```md
<!-- UNSLOP:START /services -->
This is the managed services-page content area.
<!-- UNSLOP:END /services -->
```

The dashboard replaces only the content between the markers. It will not guess a file or overwrite the full page.

### Publish checklist

Before publishing, make sure:

- The final draft is saved.
- Every current section has been reviewed and approved.
- Starter placeholders such as [Write a headline] have been replaced with complete copy.
- Potential material-claim warnings have been resolved or supported by a matching claim-ledger record and an evidence item marked `verified` in business-research.json.
- The correct page-to-file mapping and markers are in place.

Select **Publish approved copy** on the page. The first publish creates a .unslop.bak copy beside the target file. Later publishing updates the managed content area; Git history should be used to review and roll back subsequent changes.

**Important:** publishing writes files only. It does not commit Git changes, push a branch, run the target website build, deploy the website or purge a cache. After publishing, inspect git diff, run the website's normal tests/build and ask the website owner to review before deployment.

## 9. Useful commands and troubleshooting

Run these from the Unslop repository root:

| Task | Command |
|---|---|
| Show project status | node skills/unslop/scripts/website-project.mjs status --project ../example-project |
| Re-crawl an existing site | node skills/unslop/scripts/website-project.mjs refresh --project ../example-project |
| Rebuild strategy reports | node skills/unslop/scripts/website-project.mjs analyze --project ../example-project |
| Prepare briefs after valid approval | node skills/unslop/scripts/website-project.mjs prepare --project ../example-project |
| Start the dashboard | node skills/unslop/scripts/content-dashboard.mjs --project ../example-project |

**Common problems**

- **"Cannot read project manifest"** — the --project value must point to the folder created by the init command. Check spelling and relative paths.
- **"Business brief is incomplete"** — fill in the real offer, at least one audience and a customer problem or desired outcome, then run analyze again.
- **"Both positioning and sitemap need explicit approval"** — read the strategy reports and run the approve command before prepare.
- **"Research or intelligence changed after approval"** — rerun analyze, review the updated reports and approve the positioning/sitemap again.
- **No pages in the dashboard** — make sure the project contains project.json and the site inventory, approved sitemap or page briefs generated by Unslop.
- **Publish button is unavailable** — start with --site-dir, add a valid .unslop-content-map.json, save a draft and complete the review/evidence checks.
- **A website page was not crawled** — the crawler is bounded, same-origin and robots-aware. Some sites block automated requests or render important content only with JavaScript. Review crawl warnings; do not bypass site restrictions.

### Safety and privacy

The dashboard is intended for local, single-user use. It has no login or role system and must not be exposed to the public internet or a shared network. Only crawl websites you are authorised to inspect. Do not put passwords, private customer data or API keys in the research file. Keep the website's Git repository as the source of truth.

## 10. Product walkthrough videos

A browser walkthrough is generated from the working dashboard using a fictional sample project. It demonstrates the editor, copy variations, section approvals, claims/evidence, competitor messaging and the controlled publishing flow.

**Video output:** [Content Intelligence Dashboard — MP4](docs/demos/content-dashboard-walkthrough.mp4). The current MP4 was generated from a successful GitHub Actions browser recording and is available at this path. The recording uses the shipped dashboard UI and a temporary sample website.

The video is generated by [the demo recorder](scripts/record-content-dashboard-demo.mjs) and [GitHub Actions workflow](.github/workflows/content-dashboard-demo.yml). The recording uses the shipped dashboard UI and a temporary sample website; it does not show a real customer's data. GitHub Actions uploads a new recording for review when the dashboard or recorder changes. You can [check the recording workflow](https://github.com/ainabhinavsharma/unslop/actions/workflows/content-dashboard-demo.yml) or open the repository's **Actions** tab and run it manually.

The recording workflow requires Playwright/Chromium and ffmpeg. It is separate from normal dashboard use; interns do not need those extra tools to run the dashboard.

## 11. Other ways to use Unslop

Unslop can also be used without the full project lifecycle. Ask your coding agent to choose the narrowest workflow:

```text
/unslop audit this website. Do not change any files.
/unslop improve the homepage hero, but keep the approved copy unchanged.
/unslop write a clear services page from the approved business brief.
/unslop review the whole website for content gaps, confusing navigation and weak conversion paths.
```

### Existing visual-design workflow

The original visual-design approach remains available: audit the interface, choose a product-specific design direction and improve spacing, colour, icons, copy, typography, layout, detail, visuals and motion.

**Marketing website workflow:** use this when creating or substantially improving a marketing website. It connects business understanding, positioning, sitemap planning, complete page content, visual implementation and QA. Read [the marketing website workflow](skills/unslop/workflows/marketing-website.md), [content guidelines](skills/unslop/references/marketing-content.md) and [the original skill guide](skills/unslop/SKILL.md).

## 12. Project structure

```text
unslop/
  .github/workflows/
    node-tests.yml
    content-dashboard-demo.yml
  scripts/
    record-content-dashboard-demo.mjs
  docs/demos/
    content-dashboard-walkthrough.mp4   # generated by the demo workflow
  skills/unslop/
    SKILL.md
    dashboard/
      index.html
    scripts/
      website-project.mjs
      content-dashboard.mjs
      site-crawl.mjs
      business-intel.mjs
    workflows/
      one-stop-website-project.md
      content-production.md
      content-dashboard.md
    references/
      marketing-content.md
      marketing-seo.md
      business-competitor-intelligence.md
  test/
```

## 13. For interns and contributors

A good internship deliverable is not just a working page. It should include the research, decisions and evidence that explain why the page is the right page.

Before handing work to a supervisor, confirm that:

- The business research is complete enough to support the work.
- Competitor observations have sources and access dates.
- Positioning and sitemap approvals are recorded.
- Every approved page has a complete, distinctive draft.
- Material claims are supported or clearly listed as unresolved.
- Section reviews are current and reflect the latest text.
- The website still builds and its existing behaviour works.
- The handoff explains what changed, what was tested and what still needs an owner decision.

Use the existing automated tests when changing Unslop itself:

```bash
node --test test/*.test.mjs
```

Keep workflows focused and composable. Add or update tests when scripts or documentation requirements change. Preserve upstream attribution whenever redistributing this adaptation.

## Attribution and license

This repository adapts [heydamir/unslop](https://github.com/heydamir/unslop). The original license and attribution requirements are retained. Adapted material is distributed under [CC BY 4.0](LICENSE). When sharing this adaptation, retain the upstream credit, link to the original project and indicate that changes were made.

Original creator: **Damir Sokolovsky** — [@heydamir](https://x.com/heydamir) — [original Unslop project](https://github.com/heydamir/unslop).

Adapted and extended version: **Abhinav Sharma** — [GitHub](https://github.com/ainabhinavsharma) — developed under the [DBERT Internship Program](https://dbert.in/).
