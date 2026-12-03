# Check local capabilities

Run from the Unslop repository root:

```powershell
node skills/unslop/scripts/doctor.mjs
node skills/unslop/scripts/doctor.mjs --project <website-project>
```

The diagnostic checks the Node.js minimum, Git availability, known agent/skill paths, optional Playwright package presence, optional FFmpeg command, and a supplied project manifest. It does not change files, reveal secret values, make network requests or launch Codex, Antigravity, a browser or a provider. App discovery is a local signal only; actual skill loading must be verified inside the supported agent application.
