# Website intelligence: crawl, inventory and plan

This reference explains the built-in first-pass crawler and how to turn its output into a useful website strategy. The crawler is an inventory tool, not a browser automation platform or a substitute for human/content research.

## Run the crawler

From the project in which the skill is installed:

```bash
node <skill folder>/scripts/site-crawl.mjs https://example.com --out unslop-site-audit --max-pages 30 --delay 1000
```

The default output folder contains:

- `site-inventory.json` — page metadata, headings, text excerpts, links, CTA labels, image alt information, schema types, response information, warnings and automated findings.
- `site-audit.md` — page inventory and prioritized heuristic findings.
- `site-map.md` — discovered URL/path structure, inbound/outgoing discovered links, possible orphan pages and internal links not visited by the crawl.
- `content-plan.md` — per-page heuristic type, current title/H1, detected CTAs and prompts for human/agent review.

Supported options:

- `--max-pages 30` — maximum URL attempts, from 1 to 200.
- `--delay 1000` — minimum delay between page requests in milliseconds. The crawl respects a longer `Crawl-delay` when found.
- `--timeout 15000` — per-request timeout in milliseconds.
- `--out unslop-site-audit` — output directory.
- `--allow-private` — opt-in for an internal/private site that the user owns or is explicitly authorized to inspect. This disables the crawler's local/private-network host block; use only for a trusted target.

## Crawl behaviour and safeguards

- Starts at the supplied HTTP(S) URL and stays on the exact same origin (scheme, host and port).
- Reads `robots.txt`; it honors selected user-agent rules and sitemap declarations. If robots cannot be safely read due to a network/server error, it pauses rather than assuming permission.
- Discovers same-origin sitemap URLs and same-origin links from HTML pages.
- Uses a single request at a time with a configurable delay, request timeout, response byte limit and redirect limit.
- Blocks localhost, private/reserved IPs, local hostnames and DNS names resolving to non-public addresses by default. It rechecks hosts during redirects and sitemap fetches.
- Skips common non-HTML asset types and query-string URLs in this first version to avoid crawling faceted/search URL spaces.
- Does not submit forms, authenticate, bypass access restrictions, click destructive controls or execute site JavaScript.
- A page excluded by robots, failed DNS, oversized response, redirect policy or network failure is reported or skipped; inspect warnings and failures before drawing conclusions.

Only crawl sites the user owns or is authorized to inspect. Do not use the private-host override against a target whose authorization is unclear.

## What the crawler can and cannot tell you

The crawler can inventory static HTML that is present in the HTTP response: page titles/descriptions, canonical links, H1-H3 headings, internal links, image alt attributes, text length/excerpts, obvious CTA labels and JSON-LD types. The initial rules can flag missing/duplicate metadata, heading gaps, short extracted copy, missing image alt attributes, missing obvious CTAs and discovered broken internal links.

It cannot reliably establish:

- JavaScript-rendered content that is absent from the HTML response.
- Whether content is persuasive, differentiated, accurate or aligned to real customer language.
- Search volume, keyword difficulty, rankings or competitor traffic.
- Whether testimonials, customer logos, certifications or quantified claims are genuine.
- Accessibility conformance, Core Web Vitals, conversion rate or user satisfaction.
- The ideal future sitemap. `site-map.md` describes what was discovered, not what should exist.

Treat automated findings as review prompts. They are not SEO scores, conversion predictions or compliance assessments.

## Turn inventory into strategy

After the crawl:

1. Review failures, warnings, page cap and robots status. Do not infer that missing URLs do not exist.
2. Group discovered pages by business role: home, product/service, pricing, about, use case, case study, integrations, resources and contact.
3. Compare the current page inventory to the business brief and customer journey.
4. Identify duplicate, conflicting or missing messages and proof.
5. Research competitors only where it helps answer a specific positioning question. Use authorized, publicly accessible sources and cite material findings with publication/access dates. Do not copy competitor copy or assets.
6. Propose a future sitemap separately from the discovered site map. For each proposed page, state audience, purpose, search/visit intent, message, evidence needed, CTA and useful internal links.
7. Build a fact ledger that separates verified facts, user-provided claims, hypotheses and unknowns.
8. Draft page content only after the positioning and architecture are clear; send substantial site-wide changes for review unless the user asked for autonomous implementation.

The crawler output is an input to the marketing website workflow, not a final strategy decision.
