# Workflow: content production engine

Use this workflow after business research, positioning and sitemap have been approved, or independently when a user asks for substantial marketing copy. It produces a coherent content system across pages rather than isolated AI-generated paragraphs.

## Production outputs

Create a `content-production/` workspace containing:

- `production-plan.md` — approved audience, positioning, goals, page inventory, content priorities and dependencies.
- `brand-voice.md` — 3–5 operational voice traits, tone by context, preferred/avoided language and examples.
- `terminology-glossary.md` — approved brand, product, feature, role and technical terms with capitalization and definitions.
- `claim-ledger.md` — each material public claim, claim type, source/evidence ID, allowed wording, caveat and approval state.
- `seo-topic-map.md` — page intent, primary topic, supporting questions, entities and relevant internal links; research metrics only when sourced.
- `content-drafts/<page>.md` — complete page copy with section hierarchy, headlines, body copy, proof requirements, CTAs, FAQs and metadata.
- `content-review.md` — cross-page consistency, factual, legal/compliance, SEO, accessibility and conversion review.

## Stage A — Build the shared content system

1. Read `business-research.json`, `strategy/business-brief.md`, `strategy/business-intelligence.json`, `strategy/competitor-landscape.md`, `strategy/positioning-options.md`, `strategy/opportunity-map.md` and `strategy/approved-sitemap.json`.
2. Read the selected positioning from the approved project manifest. Do not silently switch to another positioning option.
3. Build one shared message hierarchy: audience, problem, category, promise, mechanism, differentiators, proof, objections and primary action.
4. Create a voice guide with observable writing rules and a glossary. Do not use generic voice adjectives without explaining how they affect sentence structure, vocabulary and tone.
5. Create a claim ledger. Link claims to evidence IDs and exact source URLs/locations. Mark user-provided claims as unverified unless independently supported.
6. Identify missing proof. Propose evidence to collect instead of filling gaps with invented statistics, testimonials, customer logos, awards or certifications.

## Stage B — Produce complete page copy

For every page in the approved sitemap:

1. State page role, audience, search intent, awareness level, conversion goal and message-match requirements.
2. Choose an opening that resolves the visitor's first question. Use the chosen reading order in `design/directions.md` where relevant. A visible heading and a direct answer may be enough.
3. Write a complete section sequence. Each section must add a new reason to understand, trust or act; do not repeat benefits with different adjectives.
4. Explain capabilities through concrete workflows and outcomes. Separate what the product does from what it may help a customer achieve.
5. Add proof modules only where evidence exists. Otherwise add a clearly marked editorial placeholder in the internal draft and list the required evidence in the claim ledger; never render fake proof on the live site.
6. Answer real objections and FAQs based on research or product documentation. Label inferred questions as hypotheses.
7. Add page-specific metadata, heading outline, contextual internal links and meaningful image/diagram briefs with accurate alt-text intent.
8. Include a CTA destination and the expected post-click experience. Do not create a fake form or imply an action exists when it does not.

## Page-specific patterns

- **Homepage:** clarify the offer quickly, establish relevance, explain mechanism, show evidence, differentiate, handle objections and offer a next step. Use only sections that add information.
- **Product/service:** audience fit, job-to-be-done, capabilities, workflow, outcomes, constraints, proof, implementation/support and CTA.
- **Pricing:** exact approved price, billing cadence, inclusions, limits and terms. Include questions only when supported by research. If any are unknown, do not invent a plan or amount.
- **About:** real origin, team, operating principles and verifiable experience. Avoid generic mission copy.
- **Case study:** customer permission, context, challenge, approach, measured outcome, method and limitations. No fabricated customer stories.
- **Use case/industry:** audience-specific context and workflow grounded in actual capability; avoid thin doorway pages.
- **Landing page:** one campaign/audience intent, consistent message match and a focused CTA.

## Stage C — SEO and content architecture

1. Map one primary intent to each page. Avoid near-duplicate pages and keyword stuffing.
2. Build supporting questions and topic clusters from actual audience needs and available keyword research.
3. Write unique title tags and descriptions that accurately summarize each page; do not promise rankings or traffic.
4. Plan contextual internal links with descriptive anchor text and identify orphan-page risks.
5. Recommend schema only when the visible page genuinely qualifies and all fields are supported.
6. Do not invent search volume, difficulty, ranking position or competitor SEO metrics.

## Stage D — Review and approval

Run four separate reviews:

1. **Truth review:** every material claim maps to evidence or is removed/flagged; no fabricated proof, guarantees, pricing, security or compliance statements.
2. **Editorial review:** clarity, specificity, voice, reading level, redundancy, terminology and inclusive language.
3. **Journey review:** visitor questions are answered in the right order; CTA labels, destinations and follow-up expectations are accurate.
4. **SEO/accessibility review:** unique metadata, semantic heading hierarchy, meaningful link text, alt-text guidance, readable structure and no keyword stuffing.

Present a concise list of unresolved claims, missing evidence and owner decisions. Keep drafts separate from publishable website content until the user approves them.

## Stage E — Implement approved content

Only after content approval, integrate copy into the existing website stack. Keep content structured where the project architecture supports it, preserve a single source of truth for shared navigation/CTAs/terminology, and avoid duplicating content in components. Verify all links and forms, responsive layouts, keyboard behaviour, metadata and build/tests.

## Required quality bar

- Copy is complete enough to review in context; briefs and placeholder headings are not presented as finished copy.
- The approved positioning is recognizable across every page without repeating the same paragraph.
- Each page has a distinct job and audience intent.
- Facts, user-provided statements, hypotheses and unknowns remain distinguishable.
- No fabricated customer proof, product capability, pricing, performance, security, legal or certification claim.
- Missing proof is surfaced as a decision or evidence request, not silently omitted from the review.
- Content and design reinforce each other: visual sections explain the message rather than decorate generic slogans.

---

Pagegrove adapts [heydamir/unslop](https://github.com/heydamir/unslop), created by Damir Sokolovsky, under CC BY 4.0. Preserve upstream attribution.
