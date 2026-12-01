# Business and competitor intelligence

This workflow turns a website crawl and structured research into a decision-ready marketing brief. It does not guess a market, invent customer evidence or declare a competitor weaker based on superficial page differences.

## 1. Prepare the inputs

First crawl the user's own website:

```bash
node <skill folder>/scripts/site-crawl.mjs https://example.com --out unslop-site-audit --max-pages 30 --delay 1000
```

Create a research file from the built-in template:

```bash
node <skill folder>/scripts/business-intel.mjs --template business-research.json
```

Fill in the `business`, `evidence` and `competitors` sections. An example is in [business-research.example.json](../../../examples/marketing/business-research.example.json). Replace all fictional details and example domains before using the file for a real business.

## 2. Research standards

For the business, prefer first-party documentation: approved product descriptions, feature docs, pricing pages, release notes, customer interviews, sales/support notes and approved case studies. Record the exact source URL or document, the observation/access date and the status of each claim.

For each competitor, identify the relevant competitor and why it is a meaningful alternative. Gather only evidence relevant to a customer decision: actual offer, audience, workflow, public positioning, product capability, pricing/limits when published and proof. Distinguish visible website copy from verified product capabilities. Use official competitor pages for facts about their offer; use independent sources for market or customer claims where possible. Record publication date and access date. Do not scrape protected content, log in, bypass robots or copy their marketing language.

Use these evidence statuses:

- `verified` — corroborated by an accessible, attributable source.
- `user-provided` — supplied by the user and not independently checked.
- `hypothesis` — a plausible interpretation that needs validation.
- `unknown` — not established.

Never upgrade a user-provided or hypothetical statement to verified without a source. Do not treat a competitor's heading as proof that its product supports a capability.

## 3. Generate the intelligence package

```bash
node <skill folder>/scripts/business-intel.mjs \
  --site unslop-site-audit/site-inventory.json \
  --research business-research.json \
  --out unslop-business-intel
```

To additionally take a bounded public-site snapshot of each listed competitor:

```bash
node <skill folder>/scripts/business-intel.mjs \
  --site unslop-site-audit/site-inventory.json \
  --research business-research.json \
  --crawl-competitors \
  --max-pages 12 \
  --delay 1200 \
  --out unslop-business-intel
```

Competitor crawls are optional, sequential, same-origin and subject to each competitor's robots rules. The crawler blocks local/private targets by default, does not authenticate or execute JavaScript, and has limits on page count, delay, time, response bytes and redirects. Use it only for public websites you are permitted to inspect. A failed or incomplete crawl is not evidence that a page or feature does not exist.

## 4. Output files

- `business-intelligence.json` — normalized business context, evidence ledger, current site summary, competitor observations, positioning hypotheses, opportunities and proposed sitemap.
- `business-brief.md` — business, audience, problem, outcome, mechanism, differentiation, proof and unknowns.
- `competitor-landscape.md` — supplied competitor positioning and observations, plus public page inventory when crawled.
- `positioning-options.md` — outcome-led, problem-led and differentiation-led hypotheses where sufficient inputs exist.
- `opportunity-map.md` — prioritized on-site issues and potential content/architecture opportunities with caveats.
- `recommended-sitemap.md` — proposed future pages and page-purpose briefs.
- `competitor-crawls.json` — included only when competitor crawling was enabled and at least one crawl completed.

## 5. Interpret responsibly

The tool intentionally avoids numeric market scores and unsupported "competitor gap" claims. A page type present on a competitor and absent from your bounded crawl is a prompt to investigate, not proof your site needs the same page. Recommendations are conditional when they depend on pricing, proof, audience differences or other missing facts.

Before writing or redesigning pages:

1. Review every material fact and its evidence status.
2. Validate audience/problem language with actual customer research when possible.
3. Compare product capabilities feature-by-feature only using comparable, current evidence.
4. Approve the positioning direction and sitemap.
5. Decide which proof can legally and accurately be published.
6. Turn the approved page briefs into content and implementation work.

The intelligence package is a strategic starting point, not a substitute for customer research, legal review, market sizing, analytics or expert judgment.
