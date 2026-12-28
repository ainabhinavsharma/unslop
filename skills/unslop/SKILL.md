---
name: unslop
description: Audits, improves and creates websites with evidence-led marketing content, product-specific visual design and thoughtful user experience. Use for UI polish, marketing copy, positioning, sitemap planning, SEO, conversion and full website work.
license: CC-BY-4.0
metadata:
  author: Damir Sokolovsky
  x: https://x.com/heydamir
  site: https://heydamir.design/unslop
---

# Pagegrove

The original Unslop skill was created by Damir Sokolovsky ([@heydamir](https://x.com/heydamir)), who started the Unslopping series on X. It is licensed under CC BY 4.0, so keep this credit in any copy or adaptation.

Vibecoded UI fails in the same predictable ways. Every surface glows, every label has an emoji, spacing is whatever the model typed that day, and the copy shouts. Unslopping fixes the craft and keeps the product. The features, content and order of sections stay. What changes is that every size, color, word and image becomes deliberate.

Removing slop is only half the job. A screen that is clean but could belong to any product is the next template. Every run ends with a screen that only this product could have.

Start with a task a real person is trying to finish. Identify the materials that make that task easier, such as a sample submission, a price breakdown or a record of past work. Give those materials space before adding decoration.

## Choose the workflow

Pagegrove supports focused interface work and broader marketing website work. Choose the narrowest workflow that satisfies the user's request; do not turn a small UI task into a full-site project.

- **UI polish or redesign:** use the existing screen audit, five-line direction and nine visual passes below. Preserve product facts, approved copy and section order unless asked otherwise.
- **Content audit:** inspect page content, messaging, SEO basics and conversion paths without editing when the user asks for an audit. Read [workflows/content-audit.md](workflows/content-audit.md).
- **Marketing content:** understand the business and audience, establish positioning, plan the page and write or improve copy. Read [references/marketing-content.md](references/marketing-content.md).
- **Multi-page content production:** after strategy approval, create a shared voice guide, terminology glossary, evidence-backed claim ledger, complete page drafts, SEO topic map and review gates. Read [workflows/content-production.md](workflows/content-production.md).
- **Content Intelligence Dashboard:** when a prepared website project needs an ongoing content workspace, run [scripts/content-dashboard.mjs](scripts/content-dashboard.mjs) and follow [workflows/content-dashboard.md](workflows/content-dashboard.md). Use it to edit drafts, compare versions, approve sections, inspect evidence/SEO and publish only through explicit content-file mappings.
- **New website or substantial full-site marketing project:** use [workflows/one-stop-website-project.md](workflows/one-stop-website-project.md) and the [website-project orchestrator](scripts/website-project.mjs) to connect site inventory, business/competitor intelligence, approvals and implementation handoff.
- **Marketing website creation or full-site improvement:** use [workflows/marketing-website.md](workflows/marketing-website.md), supported by [references/marketing-content.md](references/marketing-content.md), [references/marketing-seo.md](references/marketing-seo.md) and [references/marketing-conversion.md](references/marketing-conversion.md).

For multi-page work, do not start by writing every page. Inspect the project and available source material, build a fact-aware business brief, propose positioning and a sitemap, and get approval before broad implementation unless the user explicitly authorizes autonomous execution. For a one-page copy edit, scale the process down.

Always distinguish verified facts, user-provided statements, hypotheses and unknowns. Never fabricate product features, customer names, testimonials, statistics, pricing, guarantees, certifications, integrations or performance outcomes. Preserve approved content when asked to lock it. If research tools are available, record sources for material claims and competitor observations; do not copy competitors' wording or assets.

## What good looks like

- A visitor can tell where to start, what the action costs and what follows it.
- The layout reflects this product's content and the constraints of the visitor's device. A useful search box can earn the opening just as easily as a photograph.
- Every example, number, image and interaction has a source or a clear purpose. Removing the brand name still leaves a recognisable product.
- For a new design or a broad redesign, follow [Design review](workflows/design-review.md). Study relevant work and an adjacent field, compare three to five genuinely different structures with the same facts, and test the strongest ones. Adapt them using project evidence and previous decisions. For a small fix, use only the checks relevant to that fix.

Which visual styles tend to work, and which fail, is in [references/visuals.md](references/visuals.md). Finished examples to learn from are in [references/refs.md](references/refs.md), and code treatments like drawing an image in glyphs are in [references/effects.md](references/effects.md).

## Run it

1. **Look at the screen.** Find the files that render it. If you can run the app or open the file in a browser and take a screenshot, do it, so you judge what people see and not only the code.
   - Only a link to a live site, no code? Save the page with `node <skill folder>/scripts/snapshot.mjs <url> unslop/original.html` and work on a copy of that file. A local HTML file works in place of the URL. Add `--dark` or `--light` to match the theme the user sees. It also saves `original.live.png`, a screenshot of the live page, so render the saved copy and compare the two before you start. The script scrolls through the page first, so lazy-loaded sections and images are captured. Animated backgrounds drawn by scripts do not survive, so describe them in the audit from the live page.
   - Only a screenshot? Rebuild the screen as one static HTML file first, matching it closely, and treat that as the original.
   - In both cases the result is a redesigned page in code that the user can hand to whoever owns the real site, so say that in the report.
2. **Audit.** Use [references/signs.md](references/signs.md) to find candidates. For each, give the route, viewport, observed evidence, severity, impact and proposed fix. Explain useful conventions worth keeping. Check mobile and desktop. For right-to-left scripts read [references/rtl.md](references/rtl.md) first. Its rules win where they differ from these passes.
3. **Decide how much to change.** Read the audit honestly before planning anything.
   - **Heavy slop**, many signs across color, type, icons and copy. Run the full process below.
   - **Light slop**, a screen that is mostly designed with a few signs left. Polish mode. Fix only what the audit found, take the direction from the existing brand instead of inventing a new one, and keep the palette, type, layout and visual. Bigger ideas, like a moment that is missing or a scene for the hero, go into the report as suggestions, not changes.
   - **No slop.** Say so plainly and suggest two or three small refinements at most, with exact values. Apply them only if the user agrees, and stop there. Never change a good screen just to make it different.
4. **Set the direction and stop.** Write the five lines described below. Show the audit and the direction to the user and wait for their answer before editing, since changing the direction later means redoing everything. If you have a tool for asking the user questions, ask through it, otherwise ask in plain text and stop. Skip the wait only when the user already said to just do it.
5. **Implement.** Use the nine areas below as review questions. Start with the largest obstacle to completing the task. Respect the approved scope and voice.
6. **Check.** Render the result. Compare it with the starting point, previous reviews and the most relevant alternative. Retest every blocker and explain unresolved warnings.
7. **Report** the chosen direction, rejected alternatives and reasons, changes made, tests run and remaining uncertainties.
8. **Record, when asked or when the user wants something to share.** Build the story file and render the video described in [Story video](#story-video). If the user asks for it at the start, write each pass into the story file as you go.

Recheck after material changes. Stop when the visitor can finish the task, the original problems are accounted for and further changes have no demonstrated benefit. If a test is unavailable, say what remains unverified.

Use the values in [references/tokens.md](references/tokens.md) and the nine areas below as starting points when the project lacks a system. Existing accessible conventions, the user's brief and observed task needs take priority over stylistic defaults.

## Direction

Before touching anything, write five short lines. Derive them from what the page says the product does and who it is for. Never from what is trending.

- **Product.** What it does and for whom, in one plain sentence.
- **Character.** Two or three concrete words, like `calm, exact, a little warm` or `fast, technical, playful`. Words like clean, modern, sleek, minimal and premium are not allowed, because they describe every template.
- **World.** The place or material the product naturally belongs to. A note app lives near paper and ink, a monitoring tool near instruments and night shifts, a travel app near maps and window light. This world sets the tint of the neutrals, the accent and the visual.
- **Evidence.** What artifact or information will let the visitor check the most important statement?
- **Interaction.** How will the visitor use it on desktop and mobile? What should happen if the next step fails?

The examples here only show the shape of an answer. Derive yours from the product in front of you, even when an example happens to fit.

If the product already has a real brand, like a logo file, a color or a typeface that is not slop, keep it and build the direction around it. A violet to blue gradient, sparkles and glow are slop even when they sit in the logo, so they do not count as brand unless the user says they do.

## 1. Spacing

- Use the project's spacing scale. A 4px step can help when building one from scratch.
- Align related controls and allow rows to grow with translated text, zoom and wrapped labels.
- Space shows grouping. Space inside a group is smaller than space between groups, so a list reads as one block and sections read as separate ones.
- Things line up. Icons sit in one column, labels start on one line, numbers align right in one column. Nothing is nudged off the line with a stray translate or odd margin.
- Padding follows density. Compact panels and sidebars around 16, cards 20 to 24, page edges 24 to 32.
- Navigation is the densest part of an app. Rows are 32 to 36 tall with 2 to 4 between them, icons in one column, labels on one line. A section label sits closer to its own items than to the section above it, like 24 above and 8 below. Measure the sidebar after the pass, it is where spacing breaks most often.
- Remove one-off values that break the rhythm, like `mt-[13px]` or `py-[11px]`, and replace them with steps from the scale.

## 2. Color

- Identify which colours convey brand, hierarchy, data and state. Keep the distinctions people rely on. Test every state with its real background.
- Limit competing accents around controls. A chart may need multiple colours with labels, patterns or markers for interpretation.
- Accent with text on it reaches 4.5 to 1 contrast. If it does not, darken it or put dark text on it. Accent used as text or ink on a light surface needs the same contrast, so use a darker shade of it there.
- On dark themes the primary button can be an off white from the ramp with dark text, and the accent can live in a smaller place like the selection or a key figure. This often looks more deliberate than a colored button.
- Semantic colors only carry meaning, like green for a good change and red for an error, and they are toned down to sit inside the palette.
- Retain effects that explain depth, identity or state without reducing legibility. Remove decorative layers that obscure the subject. Check borders, focus rings and text at the least legible point in a gradient.

## 3. Icons

- Every emoji used as an icon or as decoration in a label becomes a line icon from one set. Use the set the project already has, otherwise lucide.
- One size and one stroke everywhere, 16 or 18px with a 1.5 stroke.
- Icons take the color of their text role, usually secondary or muted. They never get their own colors.
- The icon box has the same width in every row and the gap to the label is fixed, 8 or 10, so labels align.
- Drop icons that add nothing, like an emoji in every card title or before every section label. Categories that need color get a small status dot.

## 4. Copy

These rules apply to interface copy and short UI strings. Marketing pages need enough explanatory detail to answer visitor questions; do not reduce page copy to interface microcopy. In marketing mode, follow [references/marketing-content.md](references/marketing-content.md) for positioning, page-specific messaging, evidence and voice. Keep the no-fabrication rule across both modes.

- Headlines say what the product does for whom, in plain words, so they could not fit another product. Use the facts already on the page and do not invent new ones.
- No exclamation marks in interface text, and never `!!`.
- No greeting headlines like `Welcome back, Damir! 👋`. The title names the context, like the page name or the period, for example `October 2026`.
- Short labels. `Search`, not `Search anything...`.
- A change says what it compares to, like `+12% vs last month` or `3 fewer vs last month`.
- Headlines, subheads, labels, buttons and captions end without a period. Only paragraphs of several sentences keep their periods.
- No hype words like supercharge, seamless, unlock, magic, revolutionize or game-changing, and no `AI-powered` on everything.
- Claims that cannot be checked, like `Loved by 10,000+ teams` or `10x faster`, become quiet and specific if the user confirms they are real, and are removed otherwise. Ask, and list them in the report.
- Mark demonstration data as illustrative. Keep fictional records out of evidence, customer claims and production content.
- Badges like `PRO`, `New ✨` or `Beta 🚀` go away unless the product really needs them, and then they are quiet text.

## 5. Type

- Use type that supports the project's languages, numerals and character. Check the actual fonts and fallbacks on long words and narrow screens.
- Choose scale, weight, measure and case by reading purpose. Keep the existing hierarchy if it works.
- Small text never gets negative letter spacing. Readability on small text means bigger, a bit bolder or slightly looser. Tight tracking is only for large display text.
- Numbers use `tabular-nums` and one format across the screen. If one figure is `$48,210`, the next is not `$124,860.40`.

## 6. Layout

- Preserve approved content and order for UI-only work. For broader changes, justify the opening, reading order and next step with the visitor task.
- Compare ways of presenting the same material. A searchable inventory, a worked example and a dated field report invite different decisions. Never require a full-height banner or a split layout.
- Respect established conventions for familiar tasks. A grid of products with comparable attributes can be useful. A row of equal cards for unrelated claims can hide priority.
- Keep navigation predictable. Verify the destination and outcome of every action. Avoid repeated prompts where a visitor has no new reason to act.
- Design the narrow view separately. Keep a comparison meaningful, preserve context on return and expose keyboard alternatives. Check real content at intermediate widths and enlarged text.

## 7. Details

- Nested radius. An inner radius equals the outer radius minus the padding between them, never less than 4. Controls 8 to 10, cards 12 to 16, panels 14 to 20. Not everything is a pill.
- Counts and meta become quiet text, often mono and muted, instead of glowing pills.
- Keyboard shortcuts become small keycaps.
- Charts sit on a muted grid with muted mono labels. No rainbow bars inside one series, no glowing bars, no uppercase day labels. If the chart is placeholder noise, replace it with data that tells something real.
- Charts have a hierarchy, like text. One main chart is clearly the biggest thing on the screen, drawn with care, like smooth lines or a mirrored comparison. Anything else that shows data is smaller and different in kind, like a ranked list with thin bars or a short table, never a second chart of the same size.
- One accent per chart. The thing that matters, like the current month, the line you are tracking or the plan that grew, gets the accent, and everything else sits in neutral steps of the ramp. Several hues only when the chart really has to tell series apart, and even then one leads and the rest are quiet.
- Stat cards are numbers. A label, a big figure and a change with what it compares to. No sparklines, tallies, mini bars or icons added to fill them, they read as decoration. A card can hold a real looking object when it is the very thing its number counts, like a paid receipt next to paid revenue or bank cards next to spend. Use as many as make sense for that dashboard, as long as each one reads on its own and none of them is a mini chart.
- Vary the sizes. Cards of equal width side by side, each with the same kind of content, read as a template. Give the grid a rhythm, like three or four compact stats in a row above one wide chart, or a wide chart next to a narrow list.
- Pick the chart type for the data. A trend is a line, a comparison is bars, a share is one stacked bar or a list with bars, a single goal is a progress bar.
- The active state is a small surface step with a hairline highlight, not a gradient with a glow.
- Hover and focus states exist and stay inside the palette. A visible focus ring for keyboard users.
- The logo is the product name in the main family, plus a simple mark if there is one. No gradient wordmark and no sparkle tile.
- The signature detail from the direction appears where it belongs and nowhere else.

## 8. Visuals

- Decorative filler goes. Glossy blobs, orbs, nebulas, floating cubes, glowing grids, holographic brains and robots say nothing about the product.
- Use a real artifact when it helps a visitor judge the offer. Prefer authorised product screens, original photos, sample work or a useful diagram. A text-led opening can stand alone.
- For an illustrative scene, read [references/visuals.md](references/visuals.md). A generated image cannot substantiate a real customer, result or product feature.
- Study [references/refs.md](references/refs.md) for principles. Explain what transfers and where the analogy breaks down. Avoid copying layouts, wording, code and assets.

## 9. Motion

- Remove motion that loops for no reason, like `animate-pulse` or `animate-ping` on things that are not live, shimmer on headings, breathing glows, floating elements and parallax.
- Remove `transition-all`, bouncy springs, `hover:scale` on cards and anything that moves more than a few pixels on hover.
- Keep motion that explains something. A hover is a quick color or surface change, a press is a tiny scale down, a menu fades and rises a few pixels from where it opens, a changed number tweens.
- Transition color, background, border, opacity and transform, and name them, like `transition-colors` or `transition-[transform,opacity]` in Tailwind, instead of a catch all. Never animate width, height, top, left, margins or large blurs, they stutter on weak devices.
- One easing curve and a few durations across the screen, from the tokens. Short for feedback, a little longer for things that enter.
- At most one entrance on load, a short fade and rise for the main content with a small stagger. Not every card flying in from a different side.

## Story video

A short video where the screen unslops itself step by step, with red redlines on the slop. Look at [refs/story-dashboard-frames.webp](references/refs/story-dashboard-frames.webp) before you build it, eight frames from it in order. That video went viral, and this is how it works:

- **Nothing is swapped, everything morphs.** One page, and each step only changes CSS, so padding, gaps, sizes, colors, radii and shadows tween from the old value to the new one in place. You see the spacing open up, the purple drain out, the corners soften.
- **A wave.** Elements start a few dozen milliseconds apart from the top left down, so a change runs across the screen instead of everything flipping at once.
- **Text rolls.** Copy that changes blurs out, and the new words rise in letter by letter.
- **Redlines first.** The slop gets red selection boxes with tags, a spacing step shows red measurements that turn white once fixed, a details step outlines corners with their radius.
- **Close and short.** Square, cropped close on the part that changes most, so it reads on a phone, and about 10 seconds.

It adds a few minutes, so make it only when the user wants it.

1. **One story file.** Build `unslop-story/story.html`, a standalone copy of the original screen with its styles in the file. Keep the original rules as they are, they are step 0.
2. **Steps.** Three to five, merging passes so each one changes something you can see, like `Spacing`, `Color and icons`, `Type and copy`, `Details`. A new chart or visual goes into the last step. List them in the head as `<meta name="unslop-steps" content="Spacing, Color and icons, Type and copy, Details">`. A name containing Spacing shows spacing measurements, one containing Details shows corner outlines.
3. **Each step is CSS on top.** Write the changes of step 1 under `.s1`, step 2 under `.s2` and so on, like `.s1 .card { padding: 24px }` or `.s2 body { background-color: #141415 }`. The classes add up, so step 3 still has the rules of steps 1 and 2. Change values, never structure, so the browser can tween them.
4. **What cannot tween, and how to handle it.**
   - Gradients, glows and washes: put them on their own layer and fade its `opacity` to 0, with the solid color underneath changing. Gradient text goes on the `.from` span only, never on the swap or its parent, because a text clip also catches the hidden new text.
   - Pills: write their radius as half the height, like `23px`, not `9999px`, or the corner only changes in the last frame.
   - Use swaps sparingly, only where the words change, at most eight in a story. Twenty swaps blurring at once read as a cut between two pictures, which is exactly what the video must not look like. Weight, size, tracking and color changes tween on their own, so they never need a swap. A new font family switches directly in its step, without swaps.
   - Text that changes, a new font family, an emoji that becomes an icon: `<span class="swap" data-at="3"><span class="from">Welcome back, Damir! 👋</span><span class="to">October 2026</span></span>`. At step 3 the old part blurs out and the new one rolls in.
   - Emoji that become icons: put the new icon next to the emoji inside the same box, both absolutely stacked, and crossfade their `opacity` in the step. That is not a swap and does not count toward the limit.
   - Things that disappear, like a `New ✨` badge: `data-out="2"` collapses them at step 2.
   - Things that appear, like a legend: `data-in="4"` fades them in at step 4. Reserve their space so nothing jumps.
5. **Redlines.** The measurements follow the elements live, so their numbers count from the old value to the new one while things move. That is the moment people watch, so choose them well.
   - `data-gap` goes on the blocks of a vertical stack, like the brand row, the search, the navigation group and the plans group in a sidebar, or the headline, the stat row and the chart in the main column. Not on every row, or the screen fills with tiny 2px tags. Aim for four to six measured gaps per stack, and give each stack its own name if there is more than one, like `data-gap="sidebar"` and `data-gap="main"`.
   - `data-radius` goes on two to four buttons and cards whose corners change.
   - `data-slop="Gradient text"` and so on marks the slop for a short first beat, at most five, on the clearest examples that sit apart from each other, with short tags. It is optional, the reference video has none.
6. **Only the screen and its background.** The video shows the story page as it is, with no extra window, border or shadow around it, so the page's own background fills the frame and the screen is the only box. If the screen sits in a window that grows to desktop proportions, anchor it to the left in the story so it widens to the right instead of gliding sideways. The story page renders 1440 wide and at least 900 tall, so do not size things from `100vh`, and keep `position: fixed` for background layers only.
7. **Camera.** `<meta name="unslop-frame" content="0 0 960">` sets which part of the page fills the frame, as x, y and width in page pixels. Point x and y at the screen's own top left corner, so the frame starts with the page background around it, and crop close on where the most visible change happens, usually the sidebar or headline and the first cards.
8. **Render.** `node <skill folder>/scripts/story.mjs unslop-story/story.html unslop-story.mp4`, square by default, `--wide` for 16:9. It needs Playwright and ffmpeg, so if either is missing, tell the user the one command that installs it. To watch it live first, run it with `--play` instead of the output path, and it loops in a browser window until closed. Pull a few frames with ffmpeg and look at them before you hand it over. Checking the story file and the video does not count toward the render limit of a run.
9. **The story file is a presentation piece.** The clean result still ships as normal code in the project's own stack, without `.s` classes or story attributes. Every video carries a small `unslop by @heydamir` credit, as the license asks.

## Do not

- Do not rename the product, even when the name has AI in it. Keep a real logo as it is. When the logo itself is slop, like an emoji or a sparkle in a gradient tile, redraw it flat: the wordmark alone in the new type, or a simple glyph from the product's idea in one solid color. Never a glossy or gradient ball, a glow or a gradient tile, those read as AI at first sight.
- Do not change what the product is. In UI-only mode, keep its features, approved content and the order of sections unless the user asks for more. In explicitly requested marketing/content mode, improve messaging and page structure within the agreed scope, but never invent capabilities or facts and never overwrite content the user has approved or locked. Placeholder content that means nothing may be replaced with content that does.
- Do not replace removed decoration with new decoration, and do not swap one trend for another like glass, grain, noise, neon or bento grids.
- Do not invent features, claims or data.
- Do not fall back to the same look for every product. The direction decides the palette tint, type and visual, not habit.

## Checklist

- [ ] The direction is written and every pass follows it
- [ ] Spacing groups related information and accommodates variable text
- [ ] Icons, labels and numbers each sit in one aligned column
- [ ] Text, state and focus indicators have adequate contrast across backgrounds
- [ ] No emoji left in the interface
- [ ] One icon set at one size and stroke
- [ ] Type remains legible with long labels, zoom and fallback fonts
- [ ] Right to left screens follow [references/rtl.md](references/rtl.md): `dir` and `lang` set, logical properties, the layout mirrored, directional icons flipped, mixed text isolated, one digit system, zero letter spacing on Arabic
- [ ] No exclamation marks, no trailing periods on short strings, no greeting headline, no unverified claims
- [ ] Numbers in one format with tabular figures
- [ ] Nested radii add up
- [ ] Table row states read apart: header, value in use, selection and keyboard focus are each recognizable
- [ ] Buttons share the control radius, no square corners against the component style
- [ ] The opening helps the visitor start. Every visual clarifies an actual question.
- [ ] Review the rendered mobile and desktop versions and explain any repeated structure.
- [ ] No looping or bouncy motion, one easing curve, no animated layout properties
- [ ] Template check. If you swapped the product name for another product's, would the screen still fit? If yes, push the direction harder in the copy, the visual and the signature detail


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
