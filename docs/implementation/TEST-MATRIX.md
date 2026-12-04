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

| Phase 9 Windows deterministic lane | `node --test test/website-project.test.mjs test/installer.test.mjs test/content-dashboard.test.mjs test/page-intelligence.test.mjs test/specialists.test.mjs test/design-concepts.test.mjs test/implementation-planner.test.mjs test/quality-gate.test.mjs test/doctor.test.mjs` | `PASS`: 43 pass, 0 fail, 0 skipped, run locally on Node 22.16.0. | This is not the hosted Windows CI result. |`r`n`r`n## Existing compatibility regression coverage

- `test/website-project.test.mjs`: initialization, approval digest invalidation, validation, optional provider setup, guided setup and malformed URL rejection.
- `test/content-dashboard.test.mjs`: drafts, hash-bound approvals, evidence checks, variants, publish guards, provider consent and dashboard views.
- `test/business-intel.test.mjs`: business/evidence schema, provenance, competitor records, deterministic mode and optional provider request behavior.
- `test/installer.test.mjs`: agent destinations, shared project installation and invalid agent names.
- `test/site-crawl.test.mjs`, `test/snapshot.test.mjs`, `test/story-path.test.mjs`, `test/story.test.mjs`, `test/marketing-workflow.test.mjs`: crawler, snapshot/story, path containment, marketing workflow.
- `docs/implementation/fixtures/project-v1.json`: synthetic schema v1 manifest. Phase 1 must add explicit fixture-based read/write and unknown-field preservation regression coverage before migrations are introduced.

## Added phase coverage (local, Node 22.16.0 on Windows)

| Phase | Command/evidence | Result/status | Boundary |
|---|---|---|---|
| 3 Page/section/CTA intelligence | `node --test test/page-intelligence.test.mjs test/audit-engine.test.mjs` | `PASS`: 10 tests | Static HTML fixtures only; runtime visibility, keyboard, links, forms and all framework routes are not covered. |
| 4 Specialist handoffs | `node --test test/specialists.test.mjs test/page-intelligence.test.mjs test/audit-engine.test.mjs` | `PASS`: 16 tests | Adapter behavior is mocked. No Codex, Antigravity, MCP or provider integration was invoked. |
| 5 Design concepts | `node --test test/design-concepts.test.mjs test/specialists.test.mjs test/page-intelligence.test.mjs test/audit-engine.test.mjs` | `PASS`: 19 tests | Manifest and composition tests only. No preview/browser/device test or generated asset. |
| 6 Dashboard design selection | `node --test test/content-dashboard.test.mjs test/design-concepts.test.mjs` | `PASS`: 14 tests | API persistence, idempotency and stale input are tested. No browser E2E or assistive-technology review. |
| 7 Transaction plan/apply | `node --test test/implementation-planner.test.mjs test/reliability.test.mjs` | `PARTIAL`: 15 pass, 1 skip | Synthetic Git repositories verify exact-hash apply and transaction rollback; symlink fixture skipped because Windows denies link creation. Target-project build and browser QA remain `NOT_RUN`. |
| 8 Quality gate report | `node --test test/quality-gate.test.mjs test/implementation-planner.test.mjs` | `PASS`: 9 tests | Includes false-pass prevention for empty/incomplete routes, concept runs/pages/previews and specialists, plus explicit CTA/apply/accessibility failure propagation. No actual browser, visual, route, CTA, accessibility or full release matrix evidence. |

All suites added in phases 3–8 are included by the Ubuntu workflow's `node --test test/*.test.mjs`. The Windows lane is extended to run the new deterministic suites. A macOS lane is configured to run the full suite. Hosted CI results must be checked before describing these additions as green on those platforms.

## Latest release-gate runs

| Area | Command/evidence | Result/status | Boundary |
|---|---|---|---|
| Phase 9 doctor checks | `node --test test/doctor.test.mjs test/quality-gate.test.mjs test/specialists.test.mjs` | `PASS`: 11 pass, 0 fail. | Does not exercise real agent runtimes. |
| Full local Windows suite | `node --test` | `PARTIAL`: 124 pass, 9 fail, 5 skipped. All nine failures are `story-path.test.mjs` fixture setup cases before assertions because this account cannot create symlinks (`EPERM`). | Symlink assertions remain unverified locally; latest hosted Linux evidence predates the current quality-gate and skill-size checkpoints; macOS result remains unverified. |
| Hosted Ubuntu full suite | PR run 47175165050, job `test` | `PASS` on the earlier checkpoint: 128 pass, 0 fail, 4 skipped (132 total). | All skips are browser/viewport captures because Playwright or Chromium was not installed. This predates the current quality-gate changes and is not visual/browser QA. |
| Hosted Windows deterministic lane | PR run 47175165050, job `windows-cli-tests` | `PASS`: 44 pass, 0 fail, 0 skipped. | Does not execute the symlink-only cases from `story-path.test.mjs`. |
| Hosted Windows PowerShell and installer smoke | PR run 47175165050, jobs `windows-powershell-smoke`, `installer-smoke` | `PASS`: both jobs passed. | Does not prove skill discovery/invocation inside either agent app. |
| Hosted macOS full suite | PR run 47175165050, job `macos-cli-tests` | `NOT_VERIFIED`: first attempt canceled; rerun remained queued at latest check. | macOS result is still required for the declared CI matrix. |
| Dashboard Windows path regression | Earlier PR run 47167836774 failed on cross-volume relative paths; fix in PR run 47170482697 | `PASS` on latest Windows lane. Local affected suite: 22 pass, 0 fail, 1 symlink skip. | Failure cause was different canonical path roots; result/backup paths now derive from the canonical website root. |
| Global skill doctor packaging regression | `node --test test/doctor.test.mjs test/installer.test.mjs`; real Antigravity app session; direct installed-script runs | `PASS`: 7 local tests pass; Antigravity discovered the installed skill and ran its global doctor with exit 0 / `READY_WITH_OPTIONAL_GAPS`; both global copies match all 51 repository payload files; direct installed scripts report project `AVAILABLE` with schema v1. | The app-level doctor was not repeated after the schema-fixture correction. This does not test agent coding/editing parity or project visual QA. |
| Synthetic whole-pipeline fixture | `audit-project` → `review-specialists` → `generate-design-concepts` → `quality-report` against seven local HTML pages | `PARTIAL`: 7 pages classified (landing, product, pricing, about, contact, dashboard, docs); 19 same-origin links resolved; 0 internal destinations unknown; 7 concept manifests generated; QA report written with 7 next actions. | The quality command returns exit 2 because the report remains `PARTIAL`: browser/visual/functional, implementation and accessibility evidence is absent. Specialist adapters are not configured; no CTA functionality was tested. Synthetic fixture only. |
| Antigravity post-fix installed workflow | Refreshed project-local package; audit → specialist review → concepts → QA; read-only review requested in Antigravity | Scripts: audit/review/concepts exit 0; 7/7 pages classified, 9 routes, 0 unknown internal destinations, 7 concepts generated, 0 skipped. Quality exit 2 by design; status `PARTIAL`, 7 next actions. The app review request was submitted but the app switched to a different active chat before its result could be confirmed. | Do not count the app-level post-fix artifact review as passed. Existing Antigravity skill discovery/doctor smoke passed separately. Browser/CTA/accessibility and implementation gates remain not run. Synthetic fixture only. |
| Antigravity skill preload compatibility | `node --test test/skill-compatibility.test.mjs test/installer.test.mjs` | `PASS`: 6 tests; shared `SKILL.md` is 17,589 bytes, below Antigravity's documented 24,000-byte preload limit; all links in the split redesign guidance resolve. | Filesystem and installer regression only; Antigravity desktop discovery/invocation after this refactor still requires a real-app check. |
| Route and homepage regressions | `node --test test/page-intelligence.test.mjs test/audit-engine.test.mjs` | `PASS`: 12 tests, 0 failures. | Covers source-relative links from root and nested static pages, discovered HTML routes and root-index landing classification. Does not test framework runtime routes or rendered interactions. |
| Codex app skill smoke | Manual user runs in Codex | `NOT_VERIFIED`: global path returned `EPERM` before doctor execution; a relative path attempt could not find the file because the chat was rooted elsewhere. | The project-local doctor command passes locally. The user has the exact absolute path inside `work/antigravity-smoke` for a same-session retry. |
| Framework file-route inventory regression | `node --test test/audit-engine.test.mjs test/page-intelligence.test.mjs` | `PASS`: 13 tests, 0 failures/skips. Adds SvelteKit root/group/dynamic and Nuxt index/catch-all route fixtures. | Static file convention only; no framework build, runtime, alias, guard or browser route validation. |
| Latest full local Node suite | `node --test` | `PARTIAL`: 129 pass, 9 fail before assertions, 5 skipped (143 total). | All 9 failures are `story-path.test.mjs` symbolic-link fixture setup `EPERM` on this Windows account; optional browser/environment tests are skipped. No assertion failures were reported. Latest hosted PR CI was inaccessible in this session and is not inferred from older results. |
| Dynamic CTA route-template matching | `node --test test/page-intelligence.test.mjs test/audit-engine.test.mjs` | `PASS`: 14 tests, 0 failures/skips. Covers required, optional and catch-all parameters plus a negative extra-segment case. | Source URL shape match only; browser navigation and action behavior remain `NOT_RUN`. |
| Content dashboard help flags | `node --test test/content-dashboard.test.mjs` | `PASS`: 12 tests, 0 failures/skips; `--help`, `-h`, and no arguments print usage successfully without starting a server. | Does not assess dashboard browser accessibility or visual usability. |
| Quality route/page alias reconciliation | `node --test test/quality-gate.test.mjs`; installed QA script against fixture artifacts | `PASS`: 6 tests; static `/`, `/index.html`, source-relative file and directory-index aliases reconcile. Fixture QA report has 0 unmatched routes and 0 unknown internal destinations. | Overall quality remains `PARTIAL`; CTA functionality, previews, implementation, browser and accessibility checks remain incomplete. Installed QA re-run was local, not Antigravity app execution. |
| Antigravity desktop doctor smoke after skill refresh | New conversation in isolated `antigravity-plan-smoke`; installed project skill | `PASS`: exit 0 / `READY_WITH_OPTIONAL_GAPS`; Node 22.16.0, Git 2.53 available, valid v1 project, 0 network requests/files changed/secrets printed. | Playwright/Chromium absent (`browserLaunch: NOT_TESTED`) and FFmpeg absent (optional). This verifies doctor/discovery workflow, not browser QA or agent coding parity. |
| Section pricing heuristic false-positive regression | `node --test test/page-intelligence.test.mjs test/audit-engine.test.mjs`; refreshed fixture report; final Antigravity desktop pipeline | `PASS`: 15 tests; “Steps” / “Shift planner” are no longer pricing; Antigravity reports both as `unknown` and `Pricing plans` remains a positive unit case. 0 route gaps. | Deterministic source classification only; browser and semantic human review remain necessary. |
| Exact Windows deterministic CI lane | Workflow test command including project, installer, audit-engine, page intelligence, specialist, design, planner, QA, doctor and skill compatibility tests | `PASS`: 62 tests, 0 failures/skips on local Windows. Audit-engine route tests are now explicitly included in the workflow. | Hosted Windows run after this change is pending; complete Windows suite still hits local-only symlink setup restrictions. |
| Final Antigravity desktop workflow | Installed skill in disposable `antigravity-plan-smoke`; audit → specialists → concepts → quality | `PASS` for command execution: exits `0, 0, 0, 1` (quality exits 1 with expected `PARTIAL`). 7/7 files, 9 routes, 7 typed pages, 0 internal unknown CTAs, 0 unmatched routes, corrected section roles, 21 concepts and all expected files created. | Quality remains `PARTIAL`: concepts unpreviewed/unapproved, 4 roles `NOT_CONFIGURED`, all 22 CTAs unverified, implementation/browser/accessibility `NOT_RUN`. No real-site or visual claims. |
