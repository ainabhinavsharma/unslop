# Deterministic project audit

Use this workflow for a read-only source inventory. It does not install dependencies, run project scripts, make network requests, change source files or claim visual/accessibility certification.

## Run

From the Unslop repository or an installed skill copy:

```powershell
node .\skills\unslop\scripts\audit-project.mjs --root .\path\to\website
```

Use `--out DIRECTORY` to choose another report folder and `--max-files N` to lower the file-count budget. The default output is written beneath the target project's `.unslop\audits\<run-id>` folder. Review both `audit.json` and `audit.md`.

The scanner skips dependency/build/cache directories and symbolic links, reads source files only, limits each file to 2 MB, limits total input to 50 MB, and has a 30-second scan budget. It detects frameworks and build scripts but never executes scripts or installs packages. Static route templates are discovered for Next.js App/Pages Router, SvelteKit `+page` files, Nuxt `pages/*.vue`, and HTML files. URL aliases such as `/`, `/index.html`, and directory `index.html` are reconciled in the QA coverage report; runtime-generated routes, middleware, aliases and authenticated pages still require runtime verification.

## Interpret results

- Each finding is a reproducible static signal with a stable finding ID, rule/version, source path and line, evidence excerpt, confidence, correction, alternative and change risk.
- Confidence describes confidence that the source pattern matched; it is not confidence that the pattern is harmful or that a person/model authored it.
- Numeric claims are flagged for evidence review because this static scan cannot resolve the project's claim ledger.
- A missing result does not prove the site is correct. Runtime-generated content, route parameters, authenticated pages and imported design tokens may be missed.
- Rendered-visual and interaction categories remain `NOT_RUN` in this command. A full UX assessment requires an authorized browser run with screenshot, DOM, console, request and route evidence.
- Findings are not auto-remediated. Review against the actual product and record any suppression with a reason and expiry in the audit follow-up.

The report has no overall AI-slop score. Use severity, confidence, affected routes, reachability and implementation effort to plan human review.
