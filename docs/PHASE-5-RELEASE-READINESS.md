# Phase 5 — Release readiness and validation

**Status:** Phases 1–5 implemented on main. Node.js 22 tests, native Windows PowerShell smoke test and refreshed dashboard video recording passed.

## Automated validation

- Node.js 22 test suite: passed.
- Windows PowerShell smoke job: passed on windows-latest.
- Windows setup script executed in check-only mode and verified repository files, Node.js 22+ and Git.
- PowerShell dashboard launcher started a temporary project with an optional site directory; the smoke test received HTTP 200 from the dashboard state API.
- The test suite covers the existing CLI/dashboard workflow, evidence validation, approval invalidation, provider configuration, explicit consent, secrets exclusion, bounded AI payloads, and compatibility of both competitor/research sub-views.

Validation run:

https://github.com/ainabhinavsharma/unslop/actions/runs/46745473878

## Product walkthrough

The repository includes a browser-recorded MP4 walkthrough generated from the shipped Content Intelligence Dashboard and a fictional test project. The refreshed recording now includes the guided research editor, the restored competitor-messaging comparison and the optional AI provider controls. The recording uses a fictional sample project.

Recording workflow:

https://github.com/ainabhinavsharma/unslop/actions/workflows/content-dashboard-demo.yml

Video: [Content Intelligence Dashboard walkthrough (MP4)](demos/content-dashboard-walkthrough.mp4)

The refreshed recording workflow completed successfully:

https://github.com/ainabhinavsharma/unslop/actions/runs/46745358667

## External acceptance boundaries

- No production Ollama endpoint or OpenAI-compatible API key was supplied for a live provider call. Provider request/response handling is covered by mocked tests; each organisation should test its approved provider and model before using it with business information.
- No real customer website or production content repository was supplied. Website-specific crawler results, publishing mappings, marker pairs, builds and deployments must be validated in the target project before publishing.
- The dashboard is a local single-user tool without authentication or role-based access. Keep it bound to localhost; do not expose it to a public or shared network.
- Original creator attribution to Damir Sokolovsky and CC BY 4.0 terms remain intact. DBERT is credited separately as the internship programme.

## Final operator checklist

1. Clone or update the Unslop repository and install the skill in the selected coding agent.
2. Run the PowerShell setup check on Windows or check Node.js 22+ and Git on other platforms.
3. Create a project and use the Business & competitors editor to record supplied facts and source references.
4. Run validate, then analyze; review the business brief, competitor report, positioning and sitemap.
5. Keep deterministic AI mode unless the project owner approves a specific provider and data destination.
6. Record positioning and sitemap approval, prepare briefs, and complete human section/evidence reviews.
7. Configure the mapped website directory, inspect the Git diff and run the website's own tests/build before publishing.
