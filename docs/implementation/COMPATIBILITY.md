# Compatibility and public contracts

**Baseline:** `a58cb6c4fe3b9d2040ac498cef3ed4dfaaf73b06`
**Policy:** additions must retain current paths and behavior or include a tested, reversible migration.

## Existing CLI and installer contracts

| Entry point | Current commands/options |
|---|---|
| `website-project.mjs` | `init [url] --name NAME --out PATH [--interactive]`; `configure-ai --project PATH [--ai-provider deterministic\|ollama\|openai-compatible --ai-model MODEL --ai-base-url URL --ai-key-env NAME]`; `validate`; `analyze [--crawl-competitors --max-pages N --delay MS --ai-enrich]`; `approve --positioning --positioning-choice TEXT --sitemap`; `prepare`; `refresh [--url URL]`; `status`; all project commands use `--project PATH`. Preserve `help`/`--help`. |
| `content-dashboard.mjs` | `--project PATH [--port PORT] [--site-dir PATH]`; binds `127.0.0.1`. It prints usage when no project is supplied, but does not currently accept `--help`. |
| `audit-project.mjs` | New read-only command: `--root PATH [--out DIRECTORY] [--max-files N]`. It never executes target scripts or makes network requests. Reports are versioned JSON and Markdown; browser-only categories remain `NOT_RUN`. |
| `review-specialists.mjs` | `--audit FILE --out DIRECTORY`; deterministic-only orchestration; unavailable agent/provider roles remain visible. |
| `generate-design-concepts.mjs` | `--audit FILE --out FILE`; creates three deterministic manifests per classified static page; previews remain `NOT_RUN`. |
| `quality-report.mjs` | `--audit FILE --out FILE [--concepts FILE --specialists FILE --browser FILE --implementation FILE]`; missing evidence remains non-pass. |
| `implementation-plan.mjs` | `--project PATH --source-revision SHA --changes FILE --plan FILE [--approval FILE]`; write requires a second `--approve-hash` invocation. The dashboard does not yet create design approvals. |
| `doctor.mjs` | Optional read-only local capability check: `[--project PATH]`; it does not launch proprietary agent apps or providers. |
| `install.mjs` | `--agent auto\|codex\|antigravity\|both`; `--scope user\|project`; `--project-dir PATH`; `--home PATH`. |
| Windows setup | `scripts/windows/Setup-Unslop.ps1 [-CheckOnly]`; check-only must not modify files/settings. |
| Windows dashboard | `scripts/windows/Start-Dashboard.ps1 -Project PATH [-Port PORT] [-SiteDir PATH]`. |
| Visual utilities | `snapshot.mjs URL_OR_FILE OUTPUT [LABEL] [--dark\|--light --width N --height N]`; `story.mjs INPUT OUTPUT [--wide]` or `story.mjs INPUT --play`. Playwright, Chromium and FFmpeg are optional capabilities. |

There is no installed global `unslop` executable. Do not document one until it exists and is tested. Do not remove `install.sh` or cross-platform Node entry points when improving PowerShell onboarding.

## Workspace and data contracts

- `project.json`: `schemaVersion: 1`, business/site metadata, `aiProvider`, workflow state and relative file map. Existing workspaces remain readable/writable.
- `business-research.json`: canonical research file; evidence IDs/status and optional `business.evidenceRefs` stay intact.
- `strategy/`: intelligence JSON/reports, reviewed positioning/sitemap and approved sitemap.
- `implementation/` and `content-production/`: existing briefs, content guides, drafts and claim ledger.
- `content-dashboard.json`: schema v1 metadata for section reviews, text hashes, variations and publications.
- Deterministic audit reports: `.unslop/audits/<run-id>/audit.json` and `audit.md` unless `--out` is specified. Schema v1 finding IDs are stable for the same rule/source/line/evidence; run IDs are unique.
- Website publishing: explicit `.unslop-content-map.json` schema v1, existing Markdown/MDX files only, unique ordered markers, approval/evidence checks and backup.
- Agent installation: Codex global `~/.agents/skills/unslop` or `$CODEX_HOME/skills/unslop`; Antigravity global `~/.gemini/config/skills/unslop`; shared project `.agents/skills/unslop`.

Antigravity documents a 24,000-byte preloaded skill-body limit and recommends progressive disclosure for longer guidance ([official skill documentation](https://antigravity.google/docs/skills)). Keep the shared `SKILL.md` below 24,000 total bytes; detailed UI redesign instructions live in linked references. `test/skill-compatibility.test.mjs` enforces the size and local-link contract.

## Dashboard API currently present

`GET /`, `GET /api/state`, `GET /api/design-studio`; POST `/api/save-ai-provider`, `/api/generate-ai-review`, `/api/save-research`, `/api/save-draft`, `/api/review`, `/api/variant`, `/api/promote-variant`, `/api/publish`, `/api/recover-transaction` and `/api/design-selection` (13 routes total). Design selection requires an idempotency key, is persisted locally, and always remains `NOT_APPROVED`; it does not apply project code. Errors retain the `error` field and add stable `code`, `status`, `runId`, and redacted `details`.

## Existing features and safeguards to preserve

Agent-neutral Codex/Antigravity skill; guided project initialization; bounded same-origin robots-aware crawler; business/evidence/competitor research; deterministic and opt-in AI analysis; SHA-256 strategy approvals; page briefs/content production; dashboard drafts/variations/hash-bound reviews; mapped marker-only publishing; PowerShell wrappers; visual references/snapshot/story; Damir Sokolovsky attribution and CC BY 4.0; separate DBERT Internship Program acknowledgement.

## Target support claims

Node 22 is installed and used in the baseline checks. Current CI has Ubuntu full tests and Windows CLI/installer plus PowerShell smoke lanes. React/Vite, Next.js, Vue, Svelte, Angular and authenticated-page behavior are targets from the plan, **not yet tested compatibility claims**. Codex and Antigravity app discovery/invocation require manual real-app checks; installer copying alone does not verify them. No live AI provider, customer website, deployment or design-generation provider was tested in Phase 0.
