# Evidence-linked specialist review

Run specialist handoffs from an existing local audit report:

```powershell
node skills/unslop/scripts/review-specialists.mjs --audit .unslop/audits/<run-id>/audit.json --out .unslop/reviews/<run-id>
```

The workflow sends only framework/route summaries and evidence references with hashes; source excerpts are omitted. Built-in deterministic SEO, accessibility and technical checks run when their static evidence exists. Other specialist roles are reported as `NOT_CONFIGURED` until a supported local agent or provider adapter is explicitly installed. Remote context transfer requires explicit consent through the adapter API. Every handoff is versioned JSON and retains `PASS`, `PARTIAL`, `BLOCKED`, `FAILED`, `TIMED_OUT` or `NOT_CONFIGURED` status. Conflicts are recorded and never resolved silently.

This command does not invoke Codex or Antigravity, connect to MCP, call a remote provider, inspect a live website, or change project files. Specialist recommendations are review inputs, not authorization to implement them.
