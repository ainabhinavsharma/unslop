# Review deterministic design concepts

Generate concept manifests from a completed local static audit:

```powershell
node skills/unslop/scripts/generate-design-concepts.mjs --audit <audit.json> --out .unslop/design-concepts.json
```

Start the existing dashboard on the Unslop project workspace and open **Design concepts**. The view compares the three structured direction manifests and lets a user save a section-by-section choice for later review. The saved selection has an input hash and becomes stale if the concept manifest changes.

This is not a rendered preview or an approval flow. Every concept preview is `NOT_RUN`; the selection remains `NOT_APPROVED`; no source files are changed. Unknown page types are listed as skipped. Do not use a saved selection as approval to implement.
