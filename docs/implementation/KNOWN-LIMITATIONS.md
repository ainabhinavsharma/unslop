# Known limitations and phase 0 risks

This file records baseline gaps and current verification limits. Findings are signals and risks; heuristic matches are not proof of AI authorship.

| Area | Baseline limitation/risk | Planned phase |
|---|---|---|
| Run status/recovery | No unified run registry/status envelope, transaction journal, locking, crash recovery or cross-operation correlation. | 1 |
| Sitemap | A sitemap fetch exception can collapse to an empty list without a sufficiently visible reason. | 1 |
| Competitors | Failed competitor crawls may be logged while analysis continues; final durable per-competitor status/coverage is incomplete. | 1 |
| Snapshot assets | Stylesheet/asset retrieval can fall back to empty/original references without a complete capture manifest. | 1 |
| Publishing | Destination write and publication metadata write are separate; first backup is reused rather than versioned. | 1, 7 |
| Filesystem paths | Transaction and installer paths have containment checks and recovery protections, but the complete matrix of symlink/race behavior across every dashboard write path is not verified. | 1, 7, 8 |
| Page classification | Static classification now reports confidence, evidence and alternatives and leaves ambiguous pages unknown; persistent user overrides and runtime page states are not implemented. | 3 |
| CTA/journeys | Static destinations, route templates, section association and unknown functionality are reported. Browser visibility, keyboard behavior, form submission and complete journey validation are not implemented. | 3, 8 |
| Audit | Deterministic source, design-token, copy, static HTML/SEO and framework/route signals have reproducible evidence and coverage. Current conventions include Next.js, SvelteKit, Nuxt and static HTML; this is not complete framework/runtime discovery and does not inspect rendered visuals, browser interactions, computed accessibility, runtime errors or authenticated routes. | 2, 8 |
| Specialist agents | Versioned specialist handoffs, deterministic local checks, conflict reporting and explicit unavailable-role states exist. Native agents/providers, full capability discovery, cancellation and live integrations remain unverified or unimplemented. | 4 |
| Design | Three deterministic structured concepts and review-only section selections with coherence checks exist. Rendered full-page previews, responsive comparisons and an approval lifecycle do not. | 5, 6 |
| Dashboard | Content and research workflows remain, with a review-only design selection API/view. Audit, approval, apply/rollback and QA do not form a complete end-to-end workspace. | 6 |
| Browser QA | No complete route/device/browser visual and functional QA matrix. Optional browser utilities do not prove full QA. | 8 |
| Agent compatibility | Installer payload can be tested in CI; proprietary app discovery and invocation cannot be claimed from that result. | 9 |
| CLI usability | `content-dashboard.mjs` prints usage with no arguments but rejects `--help`; the project and installer CLIs do expose help. | 1 |
| External services | Live provider, MCP, analytics and SEO integrations have no credentials/authorization in this run. | 4, 9 |
| Governance | Baseline repository settings/API indicate merge methods, but branch-protection state needs separate verified review; no admin settings will be changed in this task. | 9 |

## Phase 1 implementation and remaining verification

- Shared run statuses, durable dashboard request records, redacted API failures, atomic writes, locks, stale-lock recovery, symlink-aware path checks, versioned transaction backups, journal recovery, snapshot capture manifests, crawl statuses, and multi-target installer rollback are implemented on the feature branch.
- Dashboard recovery reports incomplete transactions and requires a user-confirmed rollback. Recovery checks the target hash and refuses to overwrite a file changed since interruption.
- The Phase 1 work is checkpointed as `PARTIAL` because this account cannot create symlink fixtures (`EPERM`) and has no Playwright/Chromium installation. The snapshot runner records missing browser/capture errors; actual asset capture remains unverified.
- Historical Phase 1 full-suite snapshot: `node --test` on Node `v22.16.0` produced 88 pass, 9 fail, 5 skipped. The latest full local run is recorded in `docs/implementation/PROGRESS.md` and `TEST-MATRIX.md`; all 9 Windows failures still occur during `story-path.test.mjs` symbolic-link fixture setup (`EPERM`), while optional browser/environment tests skip explicitly.
- No test result here proves Linux symlink coverage, real browser rendering, a full OS-level power-loss recovery simulation, or proprietary Codex/Antigravity runtime behavior.

## Environment-specific baseline gaps

- Nine local `story-path` tests could not create Windows symlinks (`EPERM`) in the current account. The baseline Ubuntu CI result does not establish CI status for the latest feature-branch commits. Run the Windows full suite only where symlink privileges are available; do not weaken symlink tests to obtain a local pass.
- Local full Node run required the same disposable no-op FFmpeg stub used in CI. This tests argument validation only; it is not a real video-render test.
- No Playwright/Chromium/FFmpeg rendering, actual Codex/Antigravity runtime, live provider, customer site, authenticated page or device matrix was exercised.
