# Baseline test and capability matrix

**Baseline commit:** `a58cb6c4fe3b9d2040ac498cef3ed4dfaaf73b06`
**Local environment:** Node `v22.16.0`; Git `2.53.0.windows.1`; Windows PowerShell `5.1`; PowerShell `7.6.9`.

## Phase 1 checkpoint (feature branch)

| Area | Command/evidence | Result/status |
|---|---|---|
| Focused reliability, dashboard, installer, story and snapshot tests | `node --test test/reliability.test.mjs test/content-dashboard.test.mjs test/installer.test.mjs test/story.test.mjs test/snapshot.test.mjs` | `PASS`: 47 pass, 5 explicit environment skips (one symlink fixture; four Playwright/Chromium captures). |
| Full local Node suite | `node --test` | `PARTIAL`: 88 pass, 9 fail, 5 skipped. Every failure is legacy `story-path.test.mjs` setup failing to create Windows symbolic links (`EPERM`); browser-dependent captures check the failure manifest and skip because Playwright/Chromium is unavailable. |
| Snapshot failure visibility | `test/snapshot.test.mjs` with missing browser stack | Capture manifests are written with `FAILED`, run ID, redacted error and next action; render assertions explicitly skip because the browser is unavailable. |
| Transactions/recovery | `test/reliability.test.mjs`, `test/content-dashboard.test.mjs` | Injected staged-write failure rolls back; simulated interrupted journal rolls back only matching hashes; conflicts remain untouched; stale dead-process lock and concurrent lock tests pass. |
| Installer rollback | `test/installer.test.mjs` | Injected later-target failure restores prior installed target. |
| Compatibility | schema-v1 fixture round-trip in `test/reliability.test.mjs` | `PASS`; schemaVersion, file map and state preserved. |

## Phase 2 checkpoint (feature branch)

| Area | Command/evidence | Result/status |
|---|---|---|
| Deterministic audit engine | `node --test test/audit-engine.test.mjs` | `PASS`: 7 pass, 0 fail. Includes clean branded gradient, static HTML defects, evidence fields/stable finding IDs, Next dynamic route template, repeated source class patterns, off-scale spacing, scan budgets, argument validation and JSON/Markdown CLI artifacts. |
| Repository self-audit | `node skills/unslop/scripts/audit-project.mjs --root . --out <temporary-directory>` | `PARTIAL`: 65/82 files in the repository's supported source extensions, 132 static findings/signals, 0 static route declarations. Temporary output removed after inspection. |
| Complete suite after Phase 2 | `node --test` | `PARTIAL`: 95 pass, 9 fail, 5 skipped. All failures are known local Windows symlink fixture setup errors; snapshot browser captures are explicitly skipped after verifying a `FAILED` capture manifest. |
| Browser/rendered categories | audit report coverage | `NOT_RUN`: no Playwright/Chromium installation. The engine does not claim rendered visual, interaction, runtime accessibility or authenticated route coverage. |

| Area | Baseline evidence | Result/status |
|---|---|---|
| Main-branch full Node suite | GitHub Actions run [46837173359](https://github.com/ainabhinavsharma/unslop/actions/runs/46837173359) on baseline commit | `PASS` (recorded CI result) |
| Local complete Node suite | `node --test test/*.test.mjs` on Windows, with the CI-style temporary FFmpeg stub | `PARTIAL`: 74 pass, 9 fail, 4 skipped. All 9 failures are `story-path.test.mjs` symlink fixtures; Windows rejected symlink creation with `EPERM`. This is an environment limitation, not evidence those assertions fail on supported CI. |
| Windows project CLI + installer lane | `node --test test/website-project.test.mjs test/installer.test.mjs` | `PASS`: 10 tests, 0 failures/skips. |
| PowerShell setup check | Native Windows PowerShell 5.1: `scripts/windows/Setup-Unslop.ps1 -CheckOnly` | `PASS`; Node 22, Git and required files detected; check-only made no changes. |
| PowerShell dashboard launcher smoke | Native Windows PowerShell 5.1 started a temporary initialized project with a mapped site directory; `GET /api/state` | `PASS`; HTTP 200. Temporary project was not retained. |
| Browser screenshot/rendering | `snapshot.mjs`, `story.mjs` optional Playwright/Chromium/FFmpeg | `NOT_RUN`; missing browser stack is not assumed installed. |
| Providers/MCP/analytics | Optional integration paths | `NOT_RUN`; no live provider credentials, MCP servers or analytics access supplied. |
| Proprietary Codex/Antigravity runtime | Real desktop/IDE/CLI invocation | `NOT_RUN`; do not claim app-level verification. |
| Framework/device matrix | Static HTML and major framework fixtures plus responsive browsers | `NOT_RUN` in Phase 0. |

## Reproduction commands

```powershell
node --test test/*.test.mjs
node --test test/website-project.test.mjs test/installer.test.mjs
.\scripts\windows\Setup-Unslop.ps1 -CheckOnly
```

The full suite's CI workflow provides a no-op `ffmpeg` executable for story argument validation. On this Windows account, symlink fixture creation is denied; the CI workflow currently runs the complete suite on Ubuntu. Preserve the distinction between that local limitation and the successful main-branch CI result.

## Existing compatibility regression coverage

- `test/website-project.test.mjs`: initialization, approval digest invalidation, validation, optional provider setup, guided setup and malformed URL rejection.
- `test/content-dashboard.test.mjs`: drafts, hash-bound approvals, evidence checks, variants, publish guards, provider consent and dashboard views.
- `test/business-intel.test.mjs`: business/evidence schema, provenance, competitor records, deterministic mode and optional provider request behavior.
- `test/installer.test.mjs`: agent destinations, shared project installation and invalid agent names.
- `test/site-crawl.test.mjs`, `test/snapshot.test.mjs`, `test/story-path.test.mjs`, `test/story.test.mjs`, `test/marketing-workflow.test.mjs`: crawler, snapshot/story, path containment, marketing workflow.
- `docs/implementation/fixtures/project-v1.json`: synthetic schema v1 manifest. Phase 1 must add explicit fixture-based read/write and unknown-field preservation regression coverage before migrations are introduced.
