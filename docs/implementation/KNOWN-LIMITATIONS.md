# Known limitations and phase 0 risks

This file describes the audited baseline, not features added by this branch. Findings are signals and risks; heuristic matches are not proof of AI authorship.

| Area | Baseline limitation/risk | Planned phase |
|---|---|---|
| Run status/recovery | No unified run registry/status envelope, transaction journal, locking, crash recovery or cross-operation correlation. | 1 |
| Sitemap | A sitemap fetch exception can collapse to an empty list without a sufficiently visible reason. | 1 |
| Competitors | Failed competitor crawls may be logged while analysis continues; final durable per-competitor status/coverage is incomplete. | 1 |
| Snapshot assets | Stylesheet/asset retrieval can fall back to empty/original references without a complete capture manifest. | 1 |
| Publishing | Destination write and publication metadata write are separate; first backup is reused rather than versioned. | 1, 7 |
| Filesystem paths | Dashboard containment is lexical and does not establish symlink-resolved containment for all write targets. | 1, 7, 8 |
| Page classification | Mainly URL/title/heading signals; no confidence, evidence, alternatives or manual override model. | 3 |
| CTA/journeys | Keyword-based label extraction; no complete destination/functionality/visibility/keyboard/journey validation. | 3, 8 |
| Audit | No complete evidence-first code/DOM/rendered/interaction/responsive audit engine or coverage report. | 2, 8 |
| Specialist agents | No common validated specialist handoff schema, conflict view or capability registry. | 4 |
| Design | Guidance exists, but three full-page previewable concepts, section mixing and coherence approval do not. | 5, 6 |
| Dashboard | Current local dashboard focuses on content; it has no audit/design/transaction/QA workspaces. | 6 |
| Browser QA | No complete route/device/browser visual and functional QA matrix. Optional browser utilities do not prove full QA. | 8 |
| Agent compatibility | Installer payload can be tested in CI; proprietary app discovery and invocation cannot be claimed from that result. | 9 |
| CLI usability | `content-dashboard.mjs` prints usage with no arguments but rejects `--help`; the project and installer CLIs do expose help. | 1 |
| External services | Live provider, MCP, analytics and SEO integrations have no credentials/authorization in this run. | 4, 9 |
| Governance | Baseline repository settings/API indicate merge methods, but branch-protection state needs separate verified review; no admin settings will be changed in this task. | 9 |

## Environment-specific baseline gaps

- Nine local `story-path` tests could not create Windows symlinks (`EPERM`) in the current account. Full Ubuntu CI is green on baseline. Run the Windows full suite only where symlink privileges are available; do not weaken symlink tests to obtain a local pass.
- Local full Node run required the same disposable no-op FFmpeg stub used in CI. This tests argument validation only; it is not a real video-render test.
- No Playwright/Chromium/FFmpeg rendering, actual Codex/Antigravity runtime, live provider, customer site, authenticated page or device matrix was exercised.
