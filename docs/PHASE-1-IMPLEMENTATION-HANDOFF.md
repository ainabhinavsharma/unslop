# Unslop Phase 1 — baseline audit and implementation hand-off

**Repository:** https://github.com/ainabhinavsharma/unslop  
**Implementation branch:** `improve/phase-1-guided-setup-windows`  
**Programme acknowledgement:** DBERT Internship Program — https://dbert.in/  
**Original project attribution:** Unslop by Damir Sokolovsky; retain the existing CC BY 4.0 attribution and licence.

## Agreed implementation preferences

- **AI provider:** choice during setup. Do not silently select a provider, require a paid API, or send project data to an external service without explicit user consent.
- **Windows startup:** PowerShell-first.
- **Audience:** non-technical business users and interns, while retaining developer/CLI workflows.
- **Scope:** improve existing Unslop capabilities. Do not add product modules or replace the current workflow.
- **Compatibility:** preserve existing project manifests, generated artefacts, CLI commands, dashboard routes, approval hashes and publishing safeguards.

## Baseline audit

The current repository already contains:

1. A coding-agent skill and visual-design workflow.
2. A website project CLI in `skills/unslop/scripts/website-project.mjs` with `init`, `analyze`, `approve`, `prepare`, `refresh` and `status` commands.
3. First-party site crawling and business/competitor intelligence generation.
4. Explicit positioning and sitemap approvals, tied to SHA-256 digests of the reviewed inputs.
5. Implementation briefs and content-production guidance.
6. A local Content Intelligence Dashboard with overview, page editing, variations, section reviews, claims/evidence, SEO checks and competitor messaging.
7. Guarded publishing through an explicit content map and unique marker pairs, with a first-publish backup.
8. Existing Node-based test and demo workflows documented in the repository.

### Gaps confirmed in the baseline

- First-time project setup creates a starter `README.md` that is much shorter than the repository guide and does not explain each stage in enough detail.
- The original workflow had required manual research-file editing. Phase 2 now adds a guided Business & competitors editor in the existing dashboard, while retaining `business-research.json` as the canonical format.
- Windows users currently need to remember the long Node command to start the dashboard.
- There is no root or skill-level `package.json` at the paths checked. Setup must not introduce a package-manager requirement.
- The baseline intelligence engine was deterministic/rule-based. Phase 3 adds an optional provider layer while retaining deterministic-only analysis as the default.

## Phase 1 changes

### Windows setup check

`scripts/windows/Setup-Unslop.ps1` checks the required repository files, Node.js 22+, and Git. It does not install software, modify global settings, or change project data.

Run from the repository root:

```powershell
.\scripts\windows\Setup-Unslop.ps1
```

### Windows dashboard launcher

`scripts/windows/Start-Dashboard.ps1` validates Node.js and the project manifest, then starts the existing dashboard script. It supports a custom port and optional website directory for the existing guarded publishing workflow.

```powershell
.\scripts\windows\Start-Dashboard.ps1 -Project ..\example-project
```

With publishing configured:

```powershell
.\scripts\windows\Start-Dashboard.ps1 -Project ..\example-project -SiteDir ..\example-website
```

The dashboard remains bound to localhost. Keep the PowerShell window open while using it; press Ctrl+C to stop it.

### Compatibility

The scripts are wrappers around the existing Node entry points. They do not replace the CLI, change the project schema, add dependencies, or weaken approval and publishing gates.

## Development status and remaining phases

- **Phase 1 — Windows-first setup:** merged into `main` and validated in a native Windows GitHub Actions job. The setup script ran in check-only mode; the PowerShell launcher started the dashboard with a project and optional site directory and the API returned HTTP 200.
- **Phase 2 — Guided research and provenance:** implemented in `main`. The dashboard now edits business facts, evidence records and competitor observations; source IDs can be linked to facts; the validator checks research structure; analysis reports evidence provenance; research changes invalidate prior approvals.
- **Phase 3 — Optional AI provider setup:** implemented on main. Projects default to deterministic mode; users can configure local Ollama or an OpenAI-compatible API. The dashboard and CLI require a distinct consent action before sending a bounded research subset. Keys are read from environment variables and not written to project files. AI output is explicitly unverified.
- **Phase 4 — End-to-end workflow usability:** implemented on main. The generated project README now walks interns through dashboard research, validation, optional AI, analysis, approvals and preparation. The dashboard keeps the guided research editor and the original Competitor messaging comparison side by side. Project status reports the selected AI mode.
- **Phase 5 — Compatibility and release readiness:** the Node.js 22 test job and native Windows PowerShell smoke job both passed on the same main-branch run. The browser-recorded walkthrough is being refreshed; live provider credentials and a real customer website are intentionally not assumed.

## Compatibility and release acceptance criteria

- Existing project folders created by earlier Unslop versions continue to work.
- Existing CLI commands remain available.
- No AI provider is mandatory; provider selection is explicit and user-controlled.
- No project content is sent to a remote provider without informed consent.
- AI-generated interpretations never turn unsupported claims into verified facts.
- Human approval remains required for positioning, sitemap, section review and publishing.
- Publishing continues to require explicit mappings, marker pairs and evidence checks.
- No new modules, analytics product, hosted service or automatic deployment workflow.
- Preserve Damir Sokolovsky's original attribution and CC BY 4.0 licence. Credit DBERT separately as the internship programme.

## Validation record

- Baseline files inspected: `README.md`, `skills/unslop/SKILL.md`, `skills/unslop/scripts/website-project.mjs`, `skills/unslop/scripts/business-intel.mjs`, `skills/unslop/scripts/content-dashboard.mjs` and `skills/unslop/dashboard/index.html`.
- Confirmed default branch: `main`.
- Phase 1 work is isolated on `improve/phase-1-guided-setup-windows`.
- Node.js and native Windows CI passed on main: https://github.com/ainabhinavsharma/unslop/actions/runs/46745473878.
- The refreshed browser walkthrough was recorded and committed by GitHub Actions: https://github.com/ainabhinavsharma/unslop/actions/runs/46745358667.
- Optional Ollama/OpenAI-compatible requests are covered by mocked transport tests; no real provider credentials or production endpoint were available for an external live request.
- The dashboard remains local-only, has no login/role system, and must not be exposed to the public internet.
