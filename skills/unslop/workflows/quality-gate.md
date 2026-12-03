# Quality gate report

Build an evidence report from an audit and any available later-phase artifacts:

```powershell
node skills/unslop/scripts/quality-report.mjs --audit .unslop/audits/<run-id>/audit.json --concepts .unslop/design-concepts.json --specialists .unslop/reviews/<run-id>/orchestration.json --out .unslop/qa/<run-id>.json
```

Optional `--browser` and `--implementation` inputs contribute only when supplied. Missing checks remain `NOT_RUN` or `PARTIAL`; a browser result must include verified route/CTA coverage, reviewed visuals and at least six declared viewport runs before it can count as a pass. The report does not run project scripts or interact with live forms, payments, email, or accounts. Automated accessibility output does not certify WCAG conformance.

This report is a coverage summary. The complete phase 8 acceptance gate also requires actual browser/visual/manual accessibility evidence, the declared device matrix and human review.
