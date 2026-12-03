# Prepare and apply an approved implementation plan

Create a JSON changes file containing normalized project-relative paths and proposed text content. Each target must be inside the project, unique, unchanged and clean in Git. The plan stores exact before/after hashes and is written locally; review its file list, rationale, risk, and plan hash.

```powershell
node skills/unslop/scripts/implementation-plan.mjs --project <project> --source-revision <git-sha> --changes <changes.json> --approval <approved-design.json> --plan .unslop/plans/current.json
```

The planner blocks missing or stale concept approval, source revision changes, dirty targets, duplicate paths and path traversal. To apply, run the separately printed command with `--approve-hash <exact-plan-hash>`. Unapproved or modified plans cannot apply. Writes use the shared transaction journal and versioned backups; resulting hashes are checked.

The current dashboard selection state is review-only and does not create the approved-design record. Build, test and browser QA are `NOT_RUN` by this primitive. Do not represent a successful file transaction as product acceptance; run the project's authorized checks and inspect the result before release. Recovery can use the transaction ID recorded in `.unslop/journals/` and the existing recovery workflow.
