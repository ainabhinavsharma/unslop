# Workflow: create or improve a marketing website

Use this workflow when the user asks to create a marketing website, plan several marketing pages, rewrite site-wide content, improve positioning or combine content and design work. For a narrow UI-only request, keep using the existing screen-redesign process.

For a full new-site or substantial full-site engagement, prefer the [one-stop website project workflow](one-stop-website-project.md) and `scripts/website-project.mjs`. The orchestrator holds the workspace and stage state. This file remains the detailed strategy, content, design and QA playbook for each stage. Use the focused steps below for smaller tasks or when the project is already in progress.

## Working contract

- Confirm the requested scope: one section, one page or the full site.
- Inspect the project before choosing a framework, routing approach or component system. Reuse the current stack unless the user asks otherwise.
- Treat user-approved facts, copy and brand decisions as constraints.
- Do not invent product functionality, customer proof, commercial terms, metrics, security claims or legal statements.
- Keep observed facts, user-provided statements, research findings and hypotheses distinguishable.
- For a multi-page or high-impact change, show the proposed business brief, sitemap, messaging and implementation plan for review unless the user explicitly asks for autonomous execution.
- If required information is missing, ask only the questions that materially change the content or implementation. Make low-risk assumptions explicit.

## Phase 1: inspect and understand

1. Inspect the repository tree, framework, routes, styles, component library, existing page content, metadata, tests and run scripts.
2. If an authorized website URL is supplied and Node.js is available, read [references/website-intelligence.md](../references/website-intelligence.md) and run `node <skill folder>/scripts/site-crawl.mjs <url> --out unslop-site-audit --max-pages 30 --delay 1000`. Review the JSON inventory, audit, discovered URL map and per-page content plan. Do not present the discovered URL map as the ideal future sitemap.
3. Inspect any additional pages that are accessible and within the user's requested scope. Respect authentication, robots rules and rate limits. Do not bypass access controls.
4. Create a compact business brief with: offer, audience, problem, desired outcome, mechanism, differentiation, market/locale, brand voice, conversion goal and available proof.
5. Mark each brief item as verified, user-provided, hypothesis or unknown. Record source locations or URLs for important facts.
6. Identify the smallest set of questions needed to resolve unknowns that affect the page promise, product accuracy, pricing, trust or CTA.

The crawler has a strict same-origin boundary, a page/byte/timeout cap, request pacing, robots handling and a private-host block. Read the limitations in the website intelligence reference; use `--allow-private` only for a site the user owns or is explicitly authorized to inspect.

## Phase 1A: business and competitor intelligence

After the first-party site inventory exists, create a research template and populate it using approved business materials and relevant public sources:

```bash
node <skill folder>/scripts/business-intel.mjs --template business-research.json
```

Read [references/business-competitor-intelligence.md](../references/business-competitor-intelligence.md). Record source URLs, source titles, publication dates where available and the date accessed. Distinguish verified facts, user-provided statements, hypotheses and unknowns. Competitor observations should cover only relevant buying criteria—offer, audience, workflow, public positioning, published pricing/limits and proof. Do not infer product capability from marketing headlines or claim a competitor is weaker without comparable evidence.

Generate the package:

```bash
node <skill folder>/scripts/business-intel.mjs --site unslop-site-audit/site-inventory.json --research business-research.json --out unslop-business-intel
```

Optional `--crawl-competitors` snapshots the listed public competitor sites within strict limits; read the safety guidance first. Review all generated files, fix missing evidence references and validate positioning hypotheses. Treat competitor page-type differences as questions to investigate, not proof that the same pages are necessary. Present the brief, competitor landscape, positioning options, opportunity map and proposed sitemap for approval before substantial implementation.

## Phase 2: position and plan

1. Draft the core value proposition and 3–5 distinct messaging pillars.
2. Identify the primary audience and, when relevant, buyer, user and technical evaluator.
3. Map relevant alternatives and objections. Use external competitor research only when available; cite the research in the working report and do not copy competitor expression or assets.
4. Propose a sitemap. For each page list: purpose, intended visitor, search/visit intent, primary message, required proof, primary CTA and internal links.
5. Identify missing evidence. Recommend what should be collected rather than creating placeholder proof that could be mistaken for real proof.
6. Present the brief, positioning and sitemap for review when scope is broader than a small page edit.

## Phase 3: write page content

For each page:

1. State the audience, page goal, intent, promise and primary action.
2. Create the section outline and explain each section's job.
3. Draft page-specific headings, body copy, evidence captions, real next steps and metadata. Answer recurring questions where they arise.
4. Map important claims to the fact ledger. Flag unsupported claims for review.
5. Check repetition across sections and pages. Each section should add a new argument, explanation, example or proof point.
6. Check terminology and voice against the shared brand brief.
7. Present substantial copy changes as a content diff or section-by-section draft when practical.

Use references/marketing-content.md for positioning, voice and page-writing rules. Apply references/marketing-seo.md for search structure and references/marketing-conversion.md for CTA and visitor-journey decisions.

## Phase 4: design and implement

1. Follow [Design review](design-review.md) to research, compare and adapt alternative structures before committing to the five-line direction.
2. Keep approved text locked when requested. Otherwise, size and compose the design around the actual final copy, not placeholder lengths.
3. Choose section layouts based on the message: product demos for product explanations, comparison layouts for meaningful choices, process diagrams for multi-step services and real imagery where it adds context.
4. Preserve the existing framework, tokens and accessible components unless there is a clear reason to change them.
5. Implement all pages and shared navigation consistently. Avoid creating a different visual system on every route.
6. Keep interactive controls functional; do not ship decorative buttons, fake forms, dead links or fictional product UI.

## Phase 5: quality assurance

Review content and implementation separately, then together. Run the local review on representative routes and compare the results with previous screenshots. Test links, forms, recovery and reading order by hand.

**Content:** clarity, specificity, differentiation, completeness, evidence, factual accuracy, voice, repetition, CTA accuracy and page intent.

**SEO:** titles, descriptions, headings, URL and canonical handling, internal links, image alt text, indexability and structured data where appropriate.

**UX and accessibility:** navigation, information scent, focus order, keyboard use, labels, error states, contrast, reduced motion, touch targets and responsive reading order.

**Implementation:** run available tests and build commands, inspect rendered pages at relevant viewports, check console/network errors when possible, verify forms and links, and compare screenshots with the original where relevant.

Report checks that were not run. Do not claim a performance, accessibility, SEO, ranking or conversion result without the corresponding measurement.

## Deliverables

For a full-site engagement, aim to leave:

- A business/brand brief and fact ledger.
- A sitemap and page-purpose map.
- Messaging architecture and voice guide.
- Approved page content and metadata.
- Implemented pages and shared navigation.
- QA findings, unresolved questions and evidence gaps.

For a single-page request, scale these deliverables down rather than creating unnecessary documents.
