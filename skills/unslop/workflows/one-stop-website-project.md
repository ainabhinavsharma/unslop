# Workflow: one-stop website project

Use this workflow as the default entry point when a user wants to create or substantially improve a marketing website. It connects the crawler, business/competitor intelligence, content strategy, sitemap approval, page briefs, design implementation and QA. A small UI-only task should still use the focused UI workflow.

## The project lifecycle

The orchestrator is `scripts/website-project.mjs`. It creates a durable workspace so site inventory, research, decisions, approvals and implementation briefs stay together.

### Stage 1 — Initialize and inspect

For an existing site:

```bash
node <skill folder>/scripts/website-project.mjs init https://example.com --name "Example" --out unslop-project
```

For a new business without a website:

```bash
node <skill folder>/scripts/website-project.mjs init --name "Example" --out unslop-project
```

For an existing site, initialization runs the bounded first-party crawl and writes the site inventory, audit, discovered URL map and page-content prompts into `site/`. For a new website it initializes the workspace without a crawl.

Inspect the generated inventory and crawl warnings. It is a source snapshot, not a browser-complete audit and not the future sitemap.

### Stage 2 — Complete the business research file

The recommended route is the existing Content Intelligence Dashboard. Start it from the Pagegrove repository root:

```powershell
.\scripts\windows\Start-Dashboard.ps1 -Project ..\unslop-project
```

Or run the existing Node entry point on any platform:

```bash
node skills/unslop/scripts/content-dashboard.mjs --project ../unslop-project
```

Open **Business & competitors**. Record the real offer, audience, problem, outcome, mechanism, differentiators, conversion goal, market, voice and proof. Add source records with unique IDs, titles/URLs and access dates, then link important business facts to the IDs that support them. Add competitors and directly observed public-page messaging. Select **Save business research**.

The dashboard edits the existing `business-research.json`; it does not create a separate database. Direct JSON editing remains supported for bulk changes and automation. Older research files without `business.evidenceRefs` remain valid.

Research standards and field definitions are in [business and competitor intelligence](../references/business-competitor-intelligence.md). Never leave fictional example claims in a real project. Do not invent facts to make the brief look complete.

### Stage 3 — Validate and compile business and competitor intelligence

First check the research structure, evidence references and missing inputs:

```bash
node <skill folder>/scripts/website-project.mjs validate --project unslop-project
```

Fix structural errors before analysis. Warnings identify missing evidence or context that a human should review; they are not a substitute for checking the sources.

Then compile the intelligence:

```bash
node <skill folder>/scripts/website-project.mjs analyze --project unslop-project
```

Optionally crawl the public competitor pages listed in the research file:

```bash
node <skill folder>/scripts/website-project.mjs analyze --project unslop-project --crawl-competitors --max-pages 12 --delay 1200
```

### Optional AI review

Deterministic analysis is the default. To configure a reviewer, run:

    node <skill folder>/scripts/website-project.mjs configure-ai --project unslop-project

Choose deterministic-only, Ollama or an OpenAI-compatible API. For a model-backed provider, configure the model name; remote endpoints must use HTTPS. API credentials are read from an environment variable (default OPENAI_API_KEY) and never saved to the project manifest.

Only use an AI review when the business owner has approved the data destination. After that choice, request it explicitly:

    node <skill folder>/scripts/website-project.mjs analyze --project unslop-project --ai-enrich

This sends a bounded subset of business facts, evidence source metadata and competitor observations. Private business and evidence notes are excluded. The generated review is interpretation, not new evidence; it cannot upgrade source statuses and requires human checking. Deterministic reports are always created, including when the optional AI review fails.
This generates the strategy package under `strategy/`:

- Business brief and fact/evidence ledger.
- Competitor landscape and supplied public-page observations.
- Positioning hypotheses.
- Opportunity map.
- Recommended future sitemap and page purposes.

Review all warnings, missing evidence references and research dates. Competitor page patterns are prompts for investigation, not evidence of competitor weakness or proof that your business needs the same pages.

### Stage 4 — Human strategy approval

Read the business brief, competitor landscape, positioning options, opportunity map and recommended sitemap. Confirm that the offer and audience are accurate, choose the positioning direction, check every important claim, and revise the future sitemap.

Only after that review, record approval:

```bash
node <skill folder>/scripts/website-project.mjs approve --project unslop-project --positioning --positioning-choice "Outcome-led" --sitemap
```

Approvals record the selected positioning angle and exact sitemap pages. The approved pages are saved to strategy/approved-sitemap.json, and page briefs are generated from this approved list rather than the initial recommendations. Approvals are tied to hashes of the approved files and underlying research/intelligence. If the research or strategy changes, the approval is invalidated and must be recorded again. Positioning approval is blocked if the minimum business context is missing.

After recording approvals, follow [Design review](design-review.md). Refresh the plan, compare ideas against the same approved facts and record a direction and reason. The design choice is separate from the strategy approvals. Revisit it if research or the approved scope changes.

### Stage 5 — Prepare page briefs and build prompt

```bash
node <skill folder>/scripts/website-project.mjs prepare --project unslop-project
```

This creates:

- `implementation/implementation-prompt.md` — instructions for the coding agent.
- `implementation/page-briefs/*.md` — a purpose, audience and evidence brief for each approved page.

Give the coding agent the implementation prompt and ask it to follow the brief. The agent must inspect the actual codebase and assets, select the user-approved positioning, write page copy from the fact ledger, implement the approved page scope and preserve the design identity. The script prepares the strategy handoff; the coding agent performs the semantic research, copywriting, design and code implementation.

### Stage 6 — Website implementation

The coding agent should work in this order:

1. Inspect the project framework, routes, tokens, assets, component library and scripts.
2. Establish shared messaging, approved product terminology and brand voice.
3. Write the approved page content; mark unsupported claims and unresolved FAQs rather than inventing them.
4. Build the chosen structure around the approved content. Run the rendered review on a local preview and verify the actual visitor task manually.
5. Implement shared navigation, footer, responsive patterns, forms and working CTAs.
6. Add metadata, semantic headings, useful internal links and appropriate structured data.
7. Preserve the approved sitemap and positioning. Ask before broadening scope.

Use [marketing content](../references/marketing-content.md), [SEO](../references/marketing-seo.md), [conversion](../references/marketing-conversion.md) and the existing visual design references.

### Stage 7 — Quality assurance and handoff

Run available build/test commands, render pages at desktop and mobile widths, inspect links/forms/navigation, review keyboard/focus/contrast behaviour, and audit all claims against the fact ledger. Report what was actually checked and what could not be checked. Do not claim measured SEO rankings, conversion lifts, accessibility compliance or performance wins without those measurements.

Use:

```bash
node <skill folder>/scripts/website-project.mjs status --project unslop-project
```

The status command shows the project's current stage and approvals. If the site changes materially, use `refresh`; this re-crawls the site and invalidates downstream strategy approvals.

## Workspace layout

```text
unslop-project/
  project.json
  README.md
  business-research.json
  site/
    site-inventory.json
    site-audit.md
    site-map.md
    content-plan.md
  strategy/
    business-intelligence.json
    business-brief.md
    competitor-landscape.md
    positioning-options.md
    opportunity-map.md
    recommended-sitemap.md
    approved-sitemap.json
  implementation/
    implementation-prompt.md
    page-briefs/
```

## Commands

- `init [url] --name NAME --out DIR` — initialize a project and optionally crawl the first-party website.
- `analyze --project DIR [--crawl-competitors]` — compile the intelligence package.
- `approve --project DIR --positioning --positioning-choice "Outcome-led" --sitemap` — select and approve a positioning direction and the edited sitemap.
- `prepare --project DIR` — create the implementation prompt and page briefs after valid approvals.
- `refresh --project DIR [--url URL]` — refresh the site inventory and invalidate downstream approvals.
- `status --project DIR` — show stage status.

Crawls remain bounded, same-origin, robots-aware and limited to public pages by default. The orchestrator does not log into websites, bypass access restrictions, submit forms or automatically publish content. Keep credentials and private data out of the research file unless the user has explicitly authorized their use and the project has a secure handling process.


## Content production

After approval, use [the content production workflow](content-production.md) to turn the shared strategy into complete page-specific copy. The prepare command generates the shared content workspace and page assignments; the coding agent completes the drafts and review. Do not present briefs as finished copy.
### Stage 8 — Content review dashboard and controlled publishing

After page briefs and the shared content-production workspace exist, open the local review interface:

```bash
node <skill folder>/scripts/content-dashboard.mjs --project unslop-project
```

The dashboard reads the project inventory, briefs, content drafts, claim ledger, business research and competitor intelligence. Use it to write drafts, compare headline/section variations, approve or request changes for individual sections, and review the SEO checklist and claim flags. Section decisions are tied to the current text hash; changed copy must be reviewed again. Dashboard state and variations are persisted in `content-dashboard.json`.

To enable publishing into the local website repository, configure a `.unslop-content-map.json` with explicit page-slug-to-content-file mappings and start with `--site-dir ../website`. The mapped destination must be an existing text content file, such as Markdown or MDX, with one unique ordered marker pair. Publishing replaces only the text between those markers, keeps a one-time backup beside the destination, requires all current sections to be approved, rejects unfinished starter placeholders and blocks heuristic claims without a matching verified evidence record. See [content-dashboard.md](content-dashboard.md) for the exact mapping format and safeguards.

Publishing does not commit, push, build or deploy the website. Inspect the resulting diff and run the target website's tests/build before committing or deploying. The dashboard binds to localhost, has no authentication and must not be exposed to a network.



