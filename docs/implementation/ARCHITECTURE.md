# Unslop implementation architecture

**Baseline:** `a58cb6c4fe3b9d2040ac498cef3ed4dfaaf73b06` (`main`, 2026-12-02)
**Status:** Phase 0 architecture lock with Phase 1 reliability foundation implemented; later target modules below remain planned unless marked in `PROGRESS.md`.

## Current component map

| Area | Current implementation | Contract to preserve |
|---|---|---|
| Shared agent instructions | `skills/unslop/SKILL.md`, workflows and references | Keep one agent-neutral skill payload for Codex and Antigravity; progressive loading is planned in Phase 9. |
| Installer | `install.mjs`, `install.ps1`, `install.sh` | Preserve `auto`, `codex`, `antigravity`, `both`, `user`, `project`, `CODEX_HOME`, backup behavior and shared `.agents/skills/unslop` path. |
| Website project CLI | `skills/unslop/scripts/website-project.mjs` | Preserve `init`, `configure-ai`, `validate`, `analyze`, `approve`, `prepare`, `refresh`, `status`; project manifest v1 remains readable. |
| Crawler and static page extraction | `skills/unslop/scripts/site-crawl.mjs` | Preserve bounded same-origin crawling, robots handling, HTTP(S) restrictions, public-host checks and explicit `--allow-private` boundary. |
| Reliability and transactions | `skills/unslop/scripts/reliability.mjs` | Shared statuses, durable dashboard run records, path containment, locking, atomic writes and recoverable multi-root transactions. |
| Static project audit | `skills/unslop/scripts/audit-engine.mjs`, `audit-project.mjs` | Read-only deterministic source scan, stable evidence findings, route/framework signals and explicit browser coverage gaps. |
| Business intelligence/providers | `skills/unslop/scripts/business-intel.mjs` | Deterministic remains available; Ollama and OpenAI-compatible use are optional, consent-gated and unverified. |
| Local content workspace | `skills/unslop/scripts/content-dashboard.mjs`, `skills/unslop/dashboard/index.html` | Keep localhost-only operation, existing API routes, project data paths, approvals, variations and guarded content publishing. Extend this server/UI rather than making a duplicate dashboard. |
| Snapshot/story tools | `snapshot.mjs`, `story.mjs`, `story-path.mjs` | Keep optional-tool boundaries explicit; missing Playwright, browser or FFmpeg must not be described as a successful capture. |
| Windows support | `scripts/windows/Setup-Unslop.ps1`, `Start-Dashboard.ps1` | PowerShell-first operator path; Node CLI stays cross-platform. |
| Tests/CI | `test/*.test.mjs`, `.github/workflows/*.yml` | Retain Node 22 suite, Windows CLI/installer tests, PowerShell smoke test and separate demo recording. |

The repository has 70 tracked files and no root or skill `package.json`. Core scripts use Node built-ins. The deterministic workflow must not gain a mandatory package manager, paid provider or external service.

## Target architecture and boundaries

1. Keep a single local-first core; agent integrations are capability adapters, not separate product implementations.
2. Add structured run/artifact modules for audit, page intelligence, specialist handoffs, design concepts, transactional apply and QA. Extend existing scripts incrementally and retain existing data paths.
3. Persist new run data below versioned project subfolders (`audit/runs`, `design/runs`, `implementation/checkpoints`, `implementation/transactions`, `qa/runs`) only after a migration/compatibility design is implemented. Keep `project.json` v1 readable and preserve unknown fields.
4. Make run status, coverage, evidence, warnings, errors and next actions first-class data. A missing optional capability produces `PARTIAL`, `SKIPPED`, `BLOCKED` or `NOT_RUN`, never a false pass.
5. Treat AI-style audit results as evidence-backed pattern risks, not proof of authorship. Keep deterministic checks useful without a provider or browser.
6. Require exact input hashes and human approval before project-wide implementation. Stage, journal, verify and roll back only files owned by the transaction.
7. Keep dashboard loopback-only; never allow crawler content to become agent instructions; redact secrets and personal form values.

## Phase dependency order

`0 Baseline → 1 Reliability → 2 Audit → 3 Page/section/CTA → 4 Specialists → 5 Concepts → 6 Design studio → 7 Transactional apply → 8 QA → 9 Agent parity/release`.

Phases 2–8 depend on the status, persistence, path-safety and recovery primitives from Phase 1. Dashboard design work follows stable artifact schemas (Phases 2–5). Documentation and README claims follow verified feature gates, not scaffolding.

## Decision record

- **Runtime:** Node.js 22+, current built-ins first; optional browser/provider dependencies remain optional.
- **Data:** preserve current schema v1; version new entities and migrations, back up before migration, retain unrecognized fields.
- **Providers:** deterministic default; named provider, data subset and endpoint shown before external transfer.
- **Agents:** detect capabilities; use native delegation only when available and a validated sequential handoff otherwise.
- **Apply:** preview and explicit approval, safe staging, transaction journal, post-apply QA and verified rollback.
- **Delivery:** phase checkpoints on feature branches and PRs to `main`; no direct main changes or auto-merge.
