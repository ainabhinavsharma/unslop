# Phase 2 — Guided research and evidence provenance

**Status:** Implemented on `main`  
**Programme acknowledgement:** DBERT Internship Program — https://dbert.in/  
**Compatibility:** existing `project.json` schema version 1 and `business-research.json` remain supported.

## What changed

### Guided editor in the existing dashboard
The dashboard's existing competitor view is now **Business & competitors**. It lets a team maintain:
- Business name, website, offer, audience, problems, outcomes, mechanism, differentiation, conversion goal, markets, voice, proof and pricing model.
- Source records with unique ID, status, claim, title, URL, dates and notes.
- Competitors, their public websites, visible positioning, audiences/offers, observations and evidence IDs.
- Field-level links from business facts to evidence IDs via `business.evidenceRefs`.

This is an editor for the existing canonical JSON file, not a second database. Direct JSON editing and automation remain supported.

### Research validation
Run before analysis:

```bash
node skills/unslop/scripts/website-project.mjs validate --project ../example-project
```

The validator checks object and array shapes, URLs, evidence statuses, duplicate/missing IDs, competitor observations and minimum business context. Structural errors stop analysis. Warnings and missing context remain visible to the reviewer; a structurally valid file is not automatically reliable or complete.

### Evidence provenance
Business fact rows now show the linked source IDs and status derived from those records. The business brief adds a research-readiness summary and fact-provenance table. Missing linked evidence is surfaced in the intelligence output. A link alone never upgrades a source to verified.

### Approval safety
Saving changed research in the dashboard marks intelligence stale, clears positioning and sitemap approvals, and resets implementation preparation. Saving an unchanged research object does not invalidate approvals. Existing text-hash reviews and guarded publishing remain intact.

## Main files changed

- `skills/unslop/dashboard/index.html`
- `skills/unslop/scripts/content-dashboard.mjs`
- `skills/unslop/scripts/business-intel.mjs`
- `skills/unslop/scripts/website-project.mjs`
- `skills/unslop/SKILL.md`
- `skills/unslop/workflows/one-stop-website-project.md`
- `README.md`
- `examples/marketing/business-research.example.json`
- `test/business-intel.test.mjs`
- `test/content-dashboard.test.mjs`
- `test/website-project.test.mjs`

## Validation

The repository's Node test workflow passed for the Phase 2 implementation:

https://github.com/ainabhinavsharma/unslop/actions/runs/46742920723

The workflow runs `node --test test/*.test.mjs` on Node.js 22. The new tests cover validation errors/warnings, provenance rendering, CLI validation, dashboard research saving and approval invalidation, and existing dashboard browser-script syntax.

Native Windows testing remains pending for the Phase 1 PowerShell scripts. This is a separate environment-specific check.
