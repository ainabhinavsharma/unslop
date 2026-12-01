# Unslop

**Create websites with a clear message, a distinctive design and a useful user experience.**

Unslop is a coding-agent skill for auditing, improving and creating websites. This fork preserves the original Unslop visual-design workflow and adds a marketing-website content workflow: understand the business, clarify positioning, plan pages, write specific and supportable copy, and bring that content into a coherent website experience.

This repository adapts [heydamir/unslop](https://github.com/heydamir/unslop), created by Damir Sokolovsky ([@heydamir](https://x.com/heydamir)). The original project, license and attribution are retained. This fork adds marketing website strategy, business and competitor intelligence, and a coordinated content-production workflow while preserving the upstream visual-design principles and tools.

**Project development:** This Unslop upgrade is developed as a project under the [DBERT Internship Program](https://dbert.in/).

## What Unslop does

Unslop works with an existing codebase or, where the agent can access it, a live website. It is designed for developers using coding agents and for founders, marketers and agencies who can describe the outcome they need.

### Four ways to use it

- **Audit** — inspect a page or website and report design, content, UX, SEO and accessibility issues without editing files.
- **Polish** — improve an existing interface while preserving the product, its approved content and its existing brand identity.
- **Create content** — develop a marketing brief, messaging, sitemap and page copy from the information available about a business.
- **Create or improve a website** — combine content strategy, page architecture, visual direction, implementation and quality checks across the agreed scope.

Use natural language. Examples:

```text
/unslop audit this website. Do not change any files.
/unslop improve the homepage hero, but keep the approved copy unchanged.
/unslop create the marketing content for this SaaS homepage from the product docs.
/unslop plan a five-page marketing website for this business, then show me the sitemap and messaging before implementation.
/unslop review the whole site for content gaps, confusing navigation and weak conversion paths.
```

The agent should identify which mode fits the request. A UI-only request stays UI-focused; a marketing request uses the content workflow. For larger projects, Unslop proposes a plan and waits for approval before broad changes unless the user explicitly asks it to proceed autonomously.

## Marketing website workflow

The new marketing workflow is evidence-led. It does not start by inventing a clever headline. It starts by understanding what the business actually offers and what a visitor needs to know.

1. **Business understanding** — inspect the repository, existing site, product documentation and user-provided material. Record facts, assumptions and unanswered questions separately.
2. **Audience and positioning** — identify the intended audience, problem, alternatives, differentiators, value proposition and reasons to believe. Research competitors or search demand only when tools and permission allow it.
3. **Information architecture** — propose the sitemap, page purpose, audience intent, primary action and internal links for each page.
4. **Messaging** — define the core promise, supporting pillars, proof points, objections, terminology and brand voice.
5. **Page content** — create page-specific headlines, sections, feature explanations, CTAs, FAQs, metadata and supporting content.
6. **Design and implementation** — select a product-specific visual direction and design sections around the message, evidence and visitor action.
7. **Quality assurance** — review clarity, factual support, consistency, search intent, conversion paths, accessibility, mobile behaviour and implementation quality.

The initial focus is **marketing websites**: SaaS and B2B homepages, product and service pages, pricing, about, case studies, integrations, lead-generation pages and campaign landing pages. The documentation is structured so additional content types can be added later without changing the core visual workflow.

See [the marketing workflow](skills/unslop/workflows/marketing-website.md), [content audit workflow](skills/unslop/workflows/content-audit.md), [content guidelines](skills/unslop/references/marketing-content.md), [SEO guidance](skills/unslop/references/marketing-seo.md) and [conversion guidance](skills/unslop/references/marketing-conversion.md).

## Content production engine

After strategy and sitemap approval, the project generator now prepares a shared content-production workspace alongside page briefs:

- `content-production/production-plan.md` — approved positioning, page scope and production sequence.
- `brand-voice.md` — operational voice rules for consistent writing.
- `terminology-glossary.md` — canonical product and brand language.
- `claim-ledger.md` — source-backed claims, allowed wording and verification state.
- `seo-topic-map.md` — page intent, topics and internal-link planning.
- `content-drafts/` — destination for complete, page-specific marketing copy.
- `content-review.md` — factual, editorial, SEO, conversion and accessibility review gates.

The page briefs instruct the coding agent to write complete copy—not merely headings or wireframes. The generator creates the shared production system and assignments; the agent completes drafts from approved research and evidence. Review [the content production workflow](skills/unslop/workflows/content-production.md).

## One-stop website project workflow

For a new website or substantial site-wide improvement, use one command entry point that connects crawling, business research, competitor intelligence, strategy approval, page briefs and implementation handoff.

```bash
# Existing website: initialize and crawl
node skills/unslop/scripts/website-project.mjs init https://example.com --name "Example" --out unslop-project

# New website: start from a business brief (no existing URL)
node skills/unslop/scripts/website-project.mjs init --name "Example" --out unslop-project

# Fill unslop-project/business-research.json with actual business facts and sourced competitor observations.
node skills/unslop/scripts/website-project.mjs analyze --project unslop-project --crawl-competitors

# Review strategy/*.md, then explicitly approve
node skills/unslop/scripts/website-project.mjs approve --project unslop-project --positioning --positioning-choice "Outcome-led" --sitemap

# Generate agent implementation prompt and page briefs
node skills/unslop/scripts/website-project.mjs prepare --project unslop-project
```

The project workspace keeps the inventory, research, strategy, approvals, content-production system and implementation briefs together. The approved sitemap is saved separately and is the exact source used to generate page briefs. The script does not replace research or write final site copy; it prepares a traceable handoff for the coding agent to complete after the user approves the strategy. It also supports `refresh` and `status`. Read the [one-stop workflow](skills/unslop/workflows/one-stop-website-project.md).

## Existing visual-design workflow

The original Unslop design approach remains part of this fork:

- **Audit** the visible interface and identify concrete design problems.
- **Direction** derives a character, visual world, signature and a small number of moments from the actual product.
- **Nine ordered passes** cover spacing, color, icons, copy, typography, layout, details, visuals and motion.
- **Real visuals** should explain or represent the product, not act as generic decoration. Image generation is optional and paid generation requires user approval.
- **Story video** can show a short before-and-after transformation when requested. It requires Playwright, Chromium and ffmpeg.

The visual rules are references, not a mandate to make every brand look the same. Preserve intentional brand characteristics; remove accidental visual noise. A polished screen should still look like it belongs to its product.

## Install

### Claude Code

Add this fork as a marketplace and install the plugin:

```bash
claude plugin marketplace add ainabhinavsharma/unslop
claude plugin install unslop@unslop-community
```

Start a new Claude Code session or run `/reload-plugins` in an existing session. To install for one project, use the appropriate `--scope local` or `--scope project` option supported by your Claude Code version.

### Codex

Install the skill from this repository:

```text
$skill-installer install https://github.com/ainabhinavsharma/unslop/tree/main/skills/unslop
```

Or copy `skills/unslop` into `~/.agents/skills/unslop/` for a user-level installation, or `.agents/skills/unslop/` in a project.

### Google Antigravity

Copy `skills/unslop` into `~/.gemini/config/skills/unslop/`, or into the project's supported skills directory.

### Live-site snapshots and story videos

For the existing snapshot/story utilities, install Playwright and Chromium from the project where the skill runs:

```bash
npm install -D playwright
npx playwright install chromium
```

Story videos also require `ffmpeg` on your PATH. A live-site workflow depends on the coding agent's browser/network access and the site's access rules; a URL alone does not grant access to protected content.

### Website intelligence (first-pass crawler)

Inventory a permitted public website and generate a page audit, discovered URL map and per-page content review plan:

```bash
node <skill folder>/scripts/site-crawl.mjs https://example.com --out unslop-site-audit --max-pages 30 --delay 1000
```

The output folder contains `site-inventory.json`, `site-audit.md`, `site-map.md` and `content-plan.md`. The crawler is same-origin, bounded, rate-limited and robots-aware. It does not execute JavaScript or bypass access controls. Private/local targets are blocked unless the user explicitly authorizes the opt-in `--allow-private` flag. Read [website intelligence guidance](skills/unslop/references/website-intelligence.md) before using it.

### Business & competitor intelligence

Turn the website inventory and sourced business research into a strategy package:

```bash
# Create a structured research template
node <skill folder>/scripts/business-intel.mjs --template business-research.json

# Generate a business and competitor intelligence package
node <skill folder>/scripts/business-intel.mjs \
  --site unslop-site-audit/site-inventory.json \
  --research business-research.json \
  --out unslop-business-intel
```

Optionally add bounded public competitor crawls with `--crawl-competitors --max-pages 12 --delay 1200`. Outputs include a business brief, competitor landscape, evidence ledger, positioning hypotheses, opportunity map and recommended sitemap. Competitor research itself must be sourced; the script does not invent market facts or scrape behind access controls. Read [business and competitor intelligence guidance](skills/unslop/references/business-competitor-intelligence.md).

## Project structure

```text
.claude-plugin/          Claude Code plugin and marketplace metadata
skills/unslop/
  SKILL.md               Main skill and mode selection
  dashboard/             Local Content Intelligence Dashboard UI
  workflows/             Focused task workflows, including content production and dashboard
  references/             Design, content, SEO and conversion guidance
  scripts/                Website project, crawler, dashboard and story utilities
examples/                 UI and marketing-content examples
test/                     Automated checks
```

## Principles and safeguards

- **Keep facts grounded.** Never invent product capabilities, customer names, testimonials, review scores, certifications, statistics, guarantees or performance claims.
- **Separate facts from hypotheses.** Label assumptions, inferred audience needs and research findings. Ask for missing high-impact facts rather than silently filling them in.
- **Use evidence.** Link claims to source material where possible. Flag unsupported claims for review; do not turn placeholders into apparent proof.
- **Write for people first.** Use specific language, explain outcomes and trade-offs, and avoid keyword stuffing or generic AI hype.
- **Keep brand voice coherent.** Reuse an approved brief and terminology across pages. Do not flatten every brand into one tone or visual template.
- **Preserve user control.** Audit-only means no edits. Present sitemap, positioning and broad design direction for approval before large implementations unless instructed otherwise.
- **Respect privacy and access.** Do not bypass authentication, robots rules, rate limits or other site restrictions while crawling or researching.
- **Preserve attribution.** This fork adapts work licensed under CC BY 4.0. Retain attribution to Damir Sokolovsky and link to the upstream project when redistributing the adapted material.

## Examples

- [Marketing brief example](examples/marketing/saas-brief.md)
- [Homepage content example](examples/marketing/homepage-content.md)
- [Existing UI examples](examples/)

The marketing examples are fictional and are provided to demonstrate structure, not to make claims about a real product.

## Contributing

Keep workflows focused and composable. Prefer adding a reference or a dedicated workflow over making `SKILL.md` an unstructured catalogue of rules. Add tests when introducing required files or cross-document links. Test changes with the repository's existing Node test files and the new marketing documentation test:

```bash
node --test test/*.test.mjs
```

## Attribution and license

This repository is an adaptation of [heydamir/unslop](https://github.com/heydamir/unslop), created by Damir Sokolovsky ([@heydamir](https://x.com/heydamir)). The original license and attribution requirements are retained. The adapted material is distributed under [CC BY 4.0](LICENSE). When sharing this fork or an adaptation, credit the original creator, link to the upstream project and indicate that changes were made.
