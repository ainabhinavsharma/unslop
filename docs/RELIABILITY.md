# Reliability fixes and migration guide

This change set addresses the 65 findings from the review of [a58cb6c](https://github.com/ainabhinavsharma/unslop/commit/a58cb6c4fe3b9d2040ac498cef3ed4dfaaf73b06). The table links the main implementation for each finding. Some changes span multiple commits. A code change does not prove every environment or failure mode has been tested.

## Upgrade an existing project

1. Close all writers. Save an independent copy of the project, untracked content drafts, review metadata and target website. Files overwritten by an earlier release can only be recovered from existing copies or version history.
2. Update the repository and reinstall the skill with the same scope used previously. An explicit `--home` now takes priority over `CODEX_HOME`. Reload the agent and restart the dashboard. Do not run `init` inside an existing workspace. Use `status --project "path to project"`.
3. Run `validate` and `analyze` with the same project argument. Early workspaces have no recorded analysis fingerprints and need fresh analysis. Examine the warnings and files under `.unslop-suggestions`. Owner-edited content is kept in place. Compare suggestions and merge the desired changes manually. Edited positioning files are backed up before regeneration. Change the underlying research to revise the generated positioning options.
4. Review the proposed scope, including retained routes, and explicitly defer or retire unwanted rows. The generated sitemap and approved page list control active scope. Use `approve` with the reviewed positioning choice and sitemap, then `prepare`. A new approval invalidates prior section decisions in managed projects. Use the current routeFiles mapping in project.json when locating briefs and drafts. Ignore older briefs that no longer appear there.
5. Simple paths generally keep their prior filenames. Nested, reserved, long and multilingual paths use distinct filenames. If preparation reports a legacy collision, move the ambiguous file to a unique backup name outside the active route names. Preserve every previous version. Prepare again, inspect the unassigned files in Pages and copy only confirmed content to empty destinations. Never infer ownership from the old flattened filename alone.
6. Confirm every page and source, approve current sections and inspect the destination diff after a test publication. The first .unslop.bak backs up the original file only. Keep version control for later rollback. A published file still needs your website’s build and deployment process.

## Behavior for integrations

- Mutating dashboard clients must use the current state returned by GET /api/state. Draft saves and promotions use the page revision. Reviews also send sectionHash. Publishing also sends destinationRevision. Research, provider and AI requests send researchRevision. Handle HTTP 409 by showing the difference and obtaining a fresh decision. Re-create variations made against an obsolete draft.
- Evidence IDs are case-sensitive and may contain letters, digits, dots, hyphens and underscores. Use verified for the underlying evidence status. Ledger wording must match the claim or allowed wording after normalization. Review nonempty caveats manually. Heuristic checks cannot verify the truth of a claim.
- Exit 2 indicates partial results for optional project analysis failures or a crawl with failed requests or no inspected HTML. Inspect project.json analysisResult and the crawl warnings before consuming results. Check the seed URL and use an HTML path without query parameters.
- Writers coordinate via .unslop-write.lock within a workspace. Wait for the writer to finish. After a crash, verify no writer remains before removing the stale lock. Avoid publishing from different projects to the same file at the same time.
- Run `node --test test/*.test.mjs` on Node 22 or newer. Install the pinned Playwright version from CI and Chromium, set UNSLOP_BROWSER_TEST=1 and run the suite again to require browser coverage. Use `node scripts/record-content-dashboard-demo.mjs --check` for a local end-to-end browser exercise without video encoding. CI also renders a real story using FFmpeg. Windows may skip the two link-specific tests when symbolic links are unavailable.

## Finding index

| Audit ID | Priority | Original issue | Main change |
| --- | --- | --- | --- |
| W01 | P0 | Initialization replaces existing work | [faa2596](https://github.com/ainabhinavsharma/unslop/commit/faa2596a79585f5fef84eef8b969c99971907ba1) |
| W02 | P0 | Regeneration removes editorial work | [faa2596](https://github.com/ainabhinavsharma/unslop/commit/faa2596a79585f5fef84eef8b969c99971907ba1) |
| W03 | P1 | Approval can certify an obsolete offer | [faa2596](https://github.com/ainabhinavsharma/unslop/commit/faa2596a79585f5fef84eef8b969c99971907ba1) |
| W04 | P2 | Status contradicts the preparation check | [faa2596](https://github.com/ainabhinavsharma/unslop/commit/faa2596a79585f5fef84eef8b969c99971907ba1) |
| W05 | P1 | Retired pages return to the dashboard | [dc56337](https://github.com/ainabhinavsharma/unslop/commit/dc56337caf7fa4bd2b5b6ce9d6cb706c5fa01d26) |
| W06 | P1 | Sitemap edits silently change scope | [faa2596](https://github.com/ainabhinavsharma/unslop/commit/faa2596a79585f5fef84eef8b969c99971907ba1) |
| W07 | P0 | Two routes overwrite each other’s copy | [faa2596](https://github.com/ainabhinavsharma/unslop/commit/faa2596a79585f5fef84eef8b969c99971907ba1) |
| W08 | P2 | Requested analysis steps can fail with exit zero | [faa2596](https://github.com/ainabhinavsharma/unslop/commit/faa2596a79585f5fef84eef8b969c99971907ba1) |
| W09 | P1 | A short guided session exits successfully without a project | [faa2596](https://github.com/ainabhinavsharma/unslop/commit/faa2596a79585f5fef84eef8b969c99971907ba1) |
| W10 | P2 | A failed first crawl leaves an unusable manifest | [faa2596](https://github.com/ainabhinavsharma/unslop/commit/faa2596a79585f5fef84eef8b969c99971907ba1) |
| W11 | P2 | Generated commands lose paths containing spaces | [faa2596](https://github.com/ainabhinavsharma/unslop/commit/faa2596a79585f5fef84eef8b969c99971907ba1) |
| W12 | P1 | Positioning approval can differ from the reviewed text | [faa2596](https://github.com/ainabhinavsharma/unslop/commit/faa2596a79585f5fef84eef8b969c99971907ba1) |
| W13 | P2 | Changing sites can mix the old and new domains | [faa2596](https://github.com/ainabhinavsharma/unslop/commit/faa2596a79585f5fef84eef8b969c99971907ba1) |
| D01 | P0 | Business research controls are inert | [02a6740](https://github.com/ainabhinavsharma/unslop/commit/02a67402166db752b9d8ee83fa30d5bb5fb0cb97) |
| D02 | P1 | All pages discards unsaved changes | [dc56337](https://github.com/ainabhinavsharma/unslop/commit/dc56337caf7fa4bd2b5b6ce9d6cb706c5fa01d26) |
| D03 | P1 | A stale reviewer can approve unseen replacement text | [dc56337](https://github.com/ainabhinavsharma/unslop/commit/dc56337caf7fa4bd2b5b6ce9d6cb706c5fa01d26) |
| D04 | P1 | Section identity can collide or survive a structural edit | [dc56337](https://github.com/ainabhinavsharma/unslop/commit/dc56337caf7fa4bd2b5b6ce9d6cb706c5fa01d26) |
| D05 | P2 | A valid variation cannot be promoted | [dc56337](https://github.com/ainabhinavsharma/unslop/commit/dc56337caf7fa4bd2b5b6ce9d6cb706c5fa01d26) |
| D06 | P1 | Common unsupported claims pass the publication check | [dc56337](https://github.com/ainabhinavsharma/unslop/commit/dc56337caf7fa4bd2b5b6ce9d6cb706c5fa01d26) |
| D07 | P1 | Stale strategy can still be published | [dc56337](https://github.com/ainabhinavsharma/unslop/commit/dc56337caf7fa4bd2b5b6ce9d6cb706c5fa01d26) |
| D08 | P1 | Published status hides a later rejection | [dc56337](https://github.com/ainabhinavsharma/unslop/commit/dc56337caf7fa4bd2b5b6ce9d6cb706c5fa01d26) |
| D09 | P2 | Evidence IDs and statuses disagree between tools | [dc56337](https://github.com/ainabhinavsharma/unslop/commit/dc56337caf7fa4bd2b5b6ce9d6cb706c5fa01d26) |
| D10 | P1 | Evidence for 50 users clears a claim of 150 users | [dc56337](https://github.com/ainabhinavsharma/unslop/commit/dc56337caf7fa4bd2b5b6ce9d6cb706c5fa01d26) |
| D11 | P1 | One publish can break the next publish | [dc56337](https://github.com/ainabhinavsharma/unslop/commit/dc56337caf7fa4bd2b5b6ce9d6cb706c5fa01d26) |
| D12 | P1 | Review remains enabled while editing unsaved text | [dc56337](https://github.com/ainabhinavsharma/unslop/commit/dc56337caf7fa4bd2b5b6ce9d6cb706c5fa01d26) |
| D13 | P2 | Page navigation is mouse-dependent | [dc56337](https://github.com/ainabhinavsharma/unslop/commit/dc56337caf7fa4bd2b5b6ce9d6cb706c5fa01d26) |
| D14 | P1 | Multilingual draft text is corrupted across chunks | [faa2596](https://github.com/ainabhinavsharma/unslop/commit/faa2596a79585f5fef84eef8b969c99971907ba1) |
| D15 | P0 | Concurrent saves report success while losing records | [faa2596](https://github.com/ainabhinavsharma/unslop/commit/faa2596a79585f5fef84eef8b969c99971907ba1) |
| D16 | P1 | Editing one competitor can erase observation-specific sources | [dc56337](https://github.com/ainabhinavsharma/unslop/commit/dc56337caf7fa4bd2b5b6ce9d6cb706c5fa01d26) |
| D17 | P1 | AI review can use a different provider or research revision than displayed | [dc56337](https://github.com/ainabhinavsharma/unslop/commit/dc56337caf7fa4bd2b5b6ce9d6cb706c5fa01d26) |
| D18 | P2 | SEO checks award credit for missing or unrelated evidence | [dc56337](https://github.com/ainabhinavsharma/unslop/commit/dc56337caf7fa4bd2b5b6ce9d6cb706c5fa01d26) |
| D19 | P2 | Review notes are hidden and partial approvals lack a filter | [dc56337](https://github.com/ainabhinavsharma/unslop/commit/dc56337caf7fa4bd2b5b6ce9d6cb706c5fa01d26) |
| D20 | P1 | Publishing can report failure after changing the target | [dc56337](https://github.com/ainabhinavsharma/unslop/commit/dc56337caf7fa4bd2b5b6ce9d6cb706c5fa01d26) |
| D21 | P2 | Standalone drafts can become invisible | [dc56337](https://github.com/ainabhinavsharma/unslop/commit/dc56337caf7fa4bd2b5b6ce9d6cb706c5fa01d26) |
| D22 | P2 | Publish can look available without a usable mapping | [dc56337](https://github.com/ainabhinavsharma/unslop/commit/dc56337caf7fa4bd2b5b6ce9d6cb706c5fa01d26) |
| B01 | P2 | Validation accepts research that crashes analysis | [01a1797](https://github.com/ainabhinavsharma/unslop/commit/01a1797a79f96f8a824354121033fb0cf44278c7) |
| B02 | P1 | Competitors on a shared domain receive each other’s data | [01a1797](https://github.com/ainabhinavsharma/unslop/commit/01a1797a79f96f8a824354121033fb0cf44278c7) |
| B03 | P2 | Incomplete AI output is presented as a complete report | [01a1797](https://github.com/ainabhinavsharma/unslop/commit/01a1797a79f96f8a824354121033fb0cf44278c7) |
| B04 | P1 | An established website can have no approvable sitemap | [01a1797](https://github.com/ainabhinavsharma/unslop/commit/01a1797a79f96f8a824354121033fb0cf44278c7) |
| B05 | P2 | Customer stories can be classified as About | [01a1797](https://github.com/ainabhinavsharma/unslop/commit/01a1797a79f96f8a824354121033fb0cf44278c7) |
| B06 | P2 | A missing competitor source can disappear from the status column | [01a1797](https://github.com/ainabhinavsharma/unslop/commit/01a1797a79f96f8a824354121033fb0cf44278c7) |
| C01 | P1 | An exact robots exclusion is ignored | [0e5f25d](https://github.com/ainabhinavsharma/unslop/commit/0e5f25d98ee736d37ecb7ab150988f4ff0759b36) |
| C02 | P2 | Navigation disappears and external links are reported as internal | [0e5f25d](https://github.com/ainabhinavsharma/unslop/commit/0e5f25d98ee736d37ecb7ab150988f4ff0759b36) |
| C03 | P2 | A bad character reference loses the entire page | [0e5f25d](https://github.com/ainabhinavsharma/unslop/commit/0e5f25d98ee736d37ecb7ab150988f4ff0759b36) |
| C04 | P1 | Redirect targets are fetched without a fresh robots decision | [0e5f25d](https://github.com/ainabhinavsharma/unslop/commit/0e5f25d98ee736d37ecb7ab150988f4ff0759b36) |
| C05 | P2 | The page-limit warning is effectively unreachable | [0e5f25d](https://github.com/ainabhinavsharma/unslop/commit/0e5f25d98ee736d37ecb7ab150988f4ff0759b36) |
| C06 | P1 | A query-bearing start URL can yield a silent empty audit | [0e5f25d](https://github.com/ainabhinavsharma/unslop/commit/0e5f25d98ee736d37ecb7ab150988f4ff0759b36) |
| C07 | P1 | A 404 can be reported as zero HTTP failures | [0e5f25d](https://github.com/ainabhinavsharma/unslop/commit/0e5f25d98ee736d37ecb7ab150988f4ff0759b36) |
| C08 | P2 | Sitemap work sits outside the crawl budget | [0e5f25d](https://github.com/ainabhinavsharma/unslop/commit/0e5f25d98ee736d37ecb7ab150988f4ff0759b36) |
| C09 | P2 | Redirects create conflicting page identities | [0e5f25d](https://github.com/ainabhinavsharma/unslop/commit/0e5f25d98ee736d37ecb7ab150988f4ff0759b36) |
| C10 | P3 | The documented heading-gap check is absent | [0e5f25d](https://github.com/ainabhinavsharma/unslop/commit/0e5f25d98ee736d37ecb7ab150988f4ff0759b36) |
| I01 | P1 | An isolated install can target the configured Codex home | [821b6d0](https://github.com/ainabhinavsharma/unslop/commit/821b6d06828fb96b269e828029059a4074968560) |
| I02 | P2 | Installing both agents can leave mixed versions | [821b6d0](https://github.com/ainabhinavsharma/unslop/commit/821b6d06828fb96b269e828029059a4074968560) |
| I03 | P3 | A failed copy can leave partial installation files | [821b6d0](https://github.com/ainabhinavsharma/unslop/commit/821b6d06828fb96b269e828029059a4074968560) |
| I04 | P3 | Port zero prints an unusable launcher URL | [821b6d0](https://github.com/ainabhinavsharma/unslop/commit/821b6d06828fb96b269e828029059a4074968560) |
| S01 | P2 | A directory can reach the story file reader | [821b6d0](https://github.com/ainabhinavsharma/unslop/commit/821b6d06828fb96b269e828029059a4074968560) |
| S02 | P1 | A render deletes a shared frame directory | [821b6d0](https://github.com/ainabhinavsharma/unslop/commit/821b6d06828fb96b269e828029059a4074968560) |
| S03 | P2 | Preview errors can exit successfully | [821b6d0](https://github.com/ainabhinavsharma/unslop/commit/821b6d06828fb96b269e828029059a4074968560) |
| S04 | P2 | A mistyped viewport option silently captures the wrong size | [821b6d0](https://github.com/ainabhinavsharma/unslop/commit/821b6d06828fb96b269e828029059a4074968560) |
| S05 | P2 | Saved snapshots may depend on the original machine | [821b6d0](https://github.com/ainabhinavsharma/unslop/commit/821b6d06828fb96b269e828029059a4074968560) |
| Q01 | P2 | One optional Windows capability breaks nine tests | [821b6d0](https://github.com/ainabhinavsharma/unslop/commit/821b6d06828fb96b269e828029059a4074968560) |
| Q02 | P2 | Story tests can fail or pass before testing metadata | [821b6d0](https://github.com/ainabhinavsharma/unslop/commit/821b6d06828fb96b269e828029059a4074968560) |
| Q03 | P1 | A green pipeline missed a dead dashboard tab | [deead64](https://github.com/ainabhinavsharma/unslop/commit/deead6455cd1214c6a56f48f674c07f9f3871281) |
| Q04 | P1 | A manual demo run can carry unrelated commits to main | [02a6740](https://github.com/ainabhinavsharma/unslop/commit/02a67402166db752b9d8ee83fa30d5bb5fb0cb97) |
| Q05 | P3 | Browser coverage and versions depend on the runner | [deead64](https://github.com/ainabhinavsharma/unslop/commit/deead6455cd1214c6a56f48f674c07f9f3871281) |
