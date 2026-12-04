---
name: unslop
description: Audits, improves and creates websites with evidence-led marketing content, product-specific visual design and thoughtful user experience. Use for UI polish, marketing copy, positioning, sitemap planning, SEO, conversion and full website work.
license: CC-BY-4.0
metadata:
  author: Damir Sokolovsky
  x: https://x.com/heydamir
  site: https://heydamir.design/unslop
---

# Unslop

unslop was created by Damir Sokolovsky ([@heydamir](https://x.com/heydamir)), who started the Unslopping series on X. It is licensed under CC BY 4.0, so keep this credit in any copy or adaptation.

Vibecoded UI fails in the same predictable ways. Every surface glows, every label has an emoji, spacing is whatever the model typed that day, and the copy shouts. Unslopping fixes the craft and keeps the product. The features, content and order of sections stay. What changes is that every size, color, word and image becomes deliberate.

Removing slop is only half the job. A screen that is clean but could belong to any product is the next template. Every run ends with a screen that only this product could have.

The difference between slop and craft is where the richness goes. Slop spreads color and effects over the chrome, the backgrounds, buttons, borders and labels. Craft keeps the chrome quiet and puts the richness into one or two moments of content that people remember, like a rendered object, a beautiful chart or an image from the product's world.

Work like a designer doing a redline pass, one layer at a time, across the whole screen.

## Choose the workflow

Unslop supports focused interface work and broader marketing website work. Choose the narrowest workflow that satisfies the user's request; do not turn a small UI task into a full-site project.

- **UI polish or redesign:** read [the UI redesign workflow](references/ui-redesign-workflow.md) for the five-line direction and nine visual passes. Preserve product facts, approved copy and section order unless asked otherwise.
- **Content audit:** inspect page content, messaging, SEO basics and conversion paths without editing when the user asks for an audit. Read [workflows/content-audit.md](workflows/content-audit.md).
- **Repository audit:** for a read-only source inventory with reproducible static findings and explicit coverage limits, run [workflows/audit-project.md](workflows/audit-project.md) and use `scripts/audit-project.mjs`. This deterministic scan does not establish AI authorship or replace browser-based review.
- **Page and journey inventory:** inspect `pageIntelligence` in audit JSON for static type/section/CTA signals. Runtime destinations and behavior remain `NOT_RUN` without safe browser checks.
- **Specialist handoffs:** use [workflows/specialist-review.md](workflows/specialist-review.md) for deterministic evidence-linked reports; unconfigured agent/provider roles remain visible.
- **Design alternatives:** use [workflows/design-studio.md](workflows/design-studio.md) and `scripts/generate-design-concepts.mjs` for three unapproved manifests per classified page. The dashboard can save review-only section choices; previews and approvals are not implemented.
- **Transactional plans:** use [workflows/apply-approved-design.md](workflows/apply-approved-design.md). Require approval for the exact plan hash; never present `NOT_RUN` build/browser checks as acceptance.
- **Quality summary:** use [workflows/quality-gate.md](workflows/quality-gate.md) to aggregate evidence and preserve all missing gates as non-pass statuses.
- **Marketing content:** understand the business and audience, establish positioning, plan the page and write or improve copy. Read [references/marketing-content.md](references/marketing-content.md).
- **Multi-page content production:** after strategy approval, create a shared voice guide, terminology glossary, evidence-backed claim ledger, complete page drafts, SEO topic map and review gates. Read [workflows/content-production.md](workflows/content-production.md).
- **Content Intelligence Dashboard:** when a prepared website project needs an ongoing content workspace, run [scripts/content-dashboard.mjs](scripts/content-dashboard.mjs) and follow [workflows/content-dashboard.md](workflows/content-dashboard.md). Use it to edit drafts, compare versions, approve sections, inspect evidence/SEO and publish only through explicit content-file mappings.
- **New website or substantial full-site marketing project:** use [workflows/one-stop-website-project.md](workflows/one-stop-website-project.md) and the [website-project orchestrator](scripts/website-project.mjs) to connect site inventory, business/competitor intelligence, approvals and implementation handoff.
- **Marketing website creation or full-site improvement:** use [workflows/marketing-website.md](workflows/marketing-website.md), supported by [references/marketing-content.md](references/marketing-content.md), [references/marketing-seo.md](references/marketing-seo.md) and [references/marketing-conversion.md](references/marketing-conversion.md).

For multi-page work, do not start by writing every page. Inspect the project and available source material, build a fact-aware business brief, propose positioning and a sitemap, and get approval before broad implementation unless the user explicitly authorizes autonomous execution. For a one-page copy edit, scale the process down.

Always distinguish verified facts, user-provided statements, hypotheses and unknowns. Never fabricate product features, customer names, testimonials, statistics, pricing, guarantees, certifications, integrations or performance outcomes. Preserve approved content when asked to lock it. If research tools are available, record sources for material claims and competitor observations; do not copy competitors' wording or assets.

## What good looks like

- **One bright element.** Each screen has one polished thing that carries the color and the craft, a rendered object, a painted scene or a rich chart. Everything around it is quiet, so it reads instantly.
- **Quiet chrome.** Navigation, buttons and text use the tinted neutrals and one accent. Nothing glows, nothing competes with the bright element.
- **A clear idea.** You can say in one sentence what the visual shows and why it belongs to this product.
- **Text on calm space.** The headline sits on a part of the image or layout that was left empty for it, short and specific, with one primary and one secondary action and nothing stacked under them.
- **Real product, real material.** Previews look like the real app with plausible data, and objects look like real things with weight, light and shadow.

Which visual styles tend to work, and which fail, is in [references/visuals.md](references/visuals.md). Finished examples to learn from are in [references/refs.md](references/refs.md), and code treatments like drawing an image in glyphs are in [references/effects.md](references/effects.md).

## Run it

1. **Look at the screen.** Find the files that render it. If you can run the app or open the file in a browser and take a screenshot, do it, so you judge what people see and not only the code.
   - Only a link to a live site, no code? Save the page with `node <skill folder>/scripts/snapshot.mjs <url> unslop/original.html` and work on a copy of that file. A local HTML file works in place of the URL. Add `--dark` or `--light` to match the theme the user sees. It also saves `original.live.png`, a screenshot of the live page, so render the saved copy and compare the two before you start. The script scrolls through the page first, so lazy-loaded sections and images are captured. Animated backgrounds drawn by scripts do not survive, so describe them in the audit from the live page.
   - Only a screenshot? Rebuild the screen as one static HTML file first, matching it closely, and treat that as the original.
   - In both cases the result is a redesigned page in code that the user can hand to whoever owns the real site, so say that in the report.
2. **Audit.** Go through [references/signs.md](references/signs.md) and list every sign you find, one line each with where it lives. If the screen is in Arabic, Persian, Urdu or Hebrew, or should be, read [references/rtl.md](references/rtl.md) first. Its rules win where they differ from the passes.
3. **Decide how much to change.** Read the audit honestly before planning anything.
   - **Heavy slop**, many signs across color, type, icons and copy. Run the full process below.
   - **Light slop**, a screen that is mostly designed with a few signs left. Polish mode. Fix only what the audit found, take the direction from the existing brand instead of inventing a new one, and keep the palette, type, layout and visual. Bigger ideas, like a moment that is missing or a scene for the hero, go into the report as suggestions, not changes.
   - **No slop.** Say so plainly and suggest two or three small refinements at most, with exact values. Apply them only if the user agrees, and stop there. Never change a good screen just to make it different.
4. **Set the direction and stop.** Follow the five-line direction in [the UI redesign workflow](references/ui-redesign-workflow.md). Derive it from what the page says the product does and who it is for, never from trends. Show the audit and direction to the user and wait before editing unless they already authorized the changes.
5. **Fix in nine passes, in order.** Use the ordered passes and rules in [the UI redesign workflow](references/ui-redesign-workflow.md). Finish each pass across the whole screen before starting the next.
6. **Check.** Use that workflow's checklist, render again and compare with the audit list. Fix remaining issues.
7. **Report** the direction, a few lines per pass about what changed, and any image prompt you wrote.
8. **Record, when asked or when the user wants something to share.** Build the story file and render the video described in [Story video](references/ui-redesign-workflow.md#story-video). If the user asks for it at the start, write each pass into the story file as you go.

Keep a run quick. Render the screen to check it at most three times. When you generate an image, start it right after the direction is confirmed and keep doing the first passes while it runs, instead of waiting for it.

Exact values for every pass live in [references/tokens.md](references/tokens.md).

## Business and competitor intelligence

For site-wide marketing strategy, do not jump from a crawler report straight to copy. First gather first-party business facts and dated, attributable competitor evidence, then compile a decision-ready brief:

```bash
node <skill folder>/scripts/business-intel.mjs --template business-research.json
node <skill folder>/scripts/business-intel.mjs --site unslop-site-audit/site-inventory.json --research business-research.json --out unslop-business-intel
```

Read [references/business-competitor-intelligence.md](references/business-competitor-intelligence.md). Fill the template with the business offer, audiences, problems, outcomes, mechanism, differentiation, conversion goal, markets, proof and competitor observations. Cite every material research claim with source URL, title and access date. Do not fabricate facts or treat website copy as proof of product functionality.

For project workspaces, prefer the existing Content Intelligence Dashboard's **Business & competitors** view for this intake. It writes to the same `business-research.json` file; do not create a parallel data store. Run `website-project.mjs validate --project <project>` before analysis. Structural errors must be fixed; warnings and missing inputs must be surfaced to the user. Business facts can link to evidence through `business.evidenceRefs`; a link alone does not change a source's status. Preserve older research files that do not yet contain `evidenceRefs`. Saving changed research in the dashboard invalidates prior positioning/sitemap approvals and marks the intelligence package stale.

AI assistance is optional. New workspaces default to deterministic-only analysis. Offer a user-controlled provider choice through website-project.mjs configure-ai: deterministic, local/private Ollama or an explicitly configured OpenAI-compatible endpoint. Never silently select a remote provider, require a paid API, or send business data without separate informed consent. AI review is invoked only with analyze --ai-enrich or a dashboard consent action; API keys come from environment variables and must never be stored in project files. Treat the result as unverified interpretation, preserve every supplied evidence status and cite only the evidence IDs in the research data. Remote endpoints require HTTPS. The deterministic reports remain available if AI is disabled or fails.
Optional `--crawl-competitors` takes bounded, sequential public-site snapshots for the listed competitors. Review crawl notes and limitations. The generated positioning statements are hypotheses, and the recommended sitemap is a proposal—not an automatic instruction to implement every page. Present the brief, competitor landscape, positioning options, opportunity map and sitemap for user review before broad changes.

## Website intelligence

When a user supplies a website URL and asks for a site-wide audit or improvement, use the bounded crawler before making broad recommendations when Node.js is available and the user is authorized to inspect the site:

```bash
node <skill folder>/scripts/site-crawl.mjs https://example.com --out unslop-site-audit --max-pages 30 --delay 1000
```

Read [references/website-intelligence.md](references/website-intelligence.md) first. Review `site-inventory.json`, `site-audit.md`, `site-map.md` and `content-plan.md`. The discovered URL map is not a recommended future sitemap; propose the future information architecture separately based on the business brief and visitor journey.

The crawler is bounded, same-origin and robots-aware. It does not execute JavaScript, log in, submit forms or bypass restrictions. Never use `--allow-private` unless the user owns or is explicitly authorized to inspect the internal target. If Node.js is unavailable, the crawler cannot run, or the site is not permitted, disclose the limitation and use only the site material the user has authorized.

## Marketing website quality gate

When creating or changing marketing pages, add these checks to the existing visual checklist:

- [ ] A visitor can identify the offer, intended audience and relevant outcome quickly
- [ ] Each page has a clear purpose, one primary action and a valid destination for that action
- [ ] Positioning is specific to the business and does not rely on unsupported superlatives
- [ ] Product, customer, pricing, performance, security and compliance claims have a source or are flagged for approval
- [ ] No fake testimonials, customer logos, review counts, awards, scarcity or conversion statistics are present
- [ ] Sections add distinct information and do not repeat the same benefit in different words
- [ ] Page titles, descriptions, headings, internal links and image alt text are appropriate to the page
- [ ] The experience is understandable and functional on mobile and with keyboard navigation
- [ ] Forms, CTAs, links and interactive demonstrations work and accurately describe what happens next
- [ ] Any SEO, accessibility, performance or conversion checks not actually run are reported as not run

Use the dedicated marketing workflow and references linked above; do not force these checks onto a UI-only request.


## Agent compatibility and shared entry point

This skill is agent-neutral. Codex and Google Antigravity receive the same `SKILL.md`, scripts, workflows and references; do not fork instructions by agent. The installer at the repository root handles global Codex (`~/.agents/skills/unslop` or `$CODEX_HOME/skills/unslop`) and Antigravity (`~/.gemini/config/skills/unslop`) destinations, or the shared project path `.agents/skills/unslop`.

When invoked, identify the user's goal and select the narrowest matching workflow above. All features remain available from either agent: UI/visual design, website/content audit, business and competitor intelligence, one-stop website planning, content production, dashboard setup/review, and QA. Read the linked workflow/reference before using a feature. For script-driven work, inspect the relevant script's `--help` output before running it, use the project paths the user supplied, and explain any prerequisite.

The agent does not replace the local Node.js runtime. Dashboard and project scripts run in the user's local workspace; do not imply that installing the skill installs Node.js, grants browser access, configures an AI provider, or automatically deploys a website. Ask before destructive changes or publishing, preserve existing features, and report checks truthfully.

## Beginner-friendly project setup

For users who are unsure what business information to gather first, offer the guided CLI wizard:

```bash
node scripts/website-project.mjs init --interactive --out ../example-project
```

It accepts partial answers, stores the supplied details in the existing `business-research.json` schema and leaves evidence sourcing and competitor records for the Business & competitors dashboard. It is an optional convenience; preserve the existing non-interactive CLI, dashboard editor, project manifest and approval gates.
