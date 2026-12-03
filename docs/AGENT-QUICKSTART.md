# Unslop with Codex and Google Antigravity

This guide covers the same Unslop skill and workflows in both agents. The scripts and project data are shared; only the skill discovery location and the way you invoke a skill differ.

## One-command installation

First install Node.js 22 or newer and Git. Clone the repository once:

```bash
git clone https://github.com/ainabhinavsharma/unslop.git
cd unslop
```

**Windows (PowerShell)**

```powershell
.\install.ps1
```

**macOS / Linux**

```bash
bash ./install.sh
```

The default `--agent auto` detects Codex and Antigravity from their command-line tools and standard configuration folders. It installs to every detected agent. If neither can be detected (for example, the desktop app is installed in a non-standard location), it installs both standard global skill copies so you can still use either agent.

Choose explicitly when preferred:

```bash
node install.mjs --agent codex
node install.mjs --agent antigravity
node install.mjs --agent both
```

To install only in the currently opened website repository, run the installer with that repository as the project directory:

```bash
node /path/to/unslop/install.mjs --scope project --project-dir .
```

The project installation goes to `.agents/skills/unslop/`, the shared workspace skill location supported by both Codex and Antigravity. Commit that folder if your team wants to share the skill with the project.

The installer requires Node.js 22+, uses only Node.js built-in modules, copies the complete skill (instructions, workflows, references, dashboard and scripts), and backs up an existing Unslop skill folder before replacing it. It does not install Node.js, Git, Codex or Antigravity for you.

Run the local read-only capability check when you need to confirm the environment:

```powershell
node skills/unslop/scripts/doctor.mjs
node skills/unslop/scripts/doctor.mjs --project <website-project>
```

It reports Node/Git, detectable skill paths, optional browser/FFmpeg capabilities and project manifest status. It does not launch Codex or Antigravity; app-level skill discovery still needs manual verification.

## Where it installs

| Agent | User-wide skill location | Project skill location |
|---|---|---|
| OpenAI Codex | `~/.agents/skills/unslop/` (or `$CODEX_HOME/skills/unslop/` when CODEX_HOME is set) | `.agents/skills/unslop/` |
| Google Antigravity App / IDE / CLI | `~/.gemini/config/skills/unslop/` | `.agents/skills/unslop/` |

The project location is shared by both. The installer deliberately uses Antigravity's current `~/.gemini/config/skills` path, not the older legacy path.

## Reload and verify

- **Codex:** start a new Codex conversation/session if the skill list does not refresh. Ask Codex to list available skills and confirm `unslop`.
- **Antigravity App / IDE:** open Agent Customizations / Skills and confirm `unslop` appears. Use `/unslop` to invoke it. Start a new conversation if needed.
- **Antigravity CLI:** run `/skills reload` or start a new session; invoke `/unslop`.

The installed folder must contain `SKILL.md`, `scripts/`, `workflows/` and `references/`. If the skill is missing, run `node install.mjs --agent both` again.

## Guided project setup for beginners

From the Unslop repository root, run:

```bash
node skills/unslop/scripts/website-project.mjs init --interactive --out ../example-project
```

Answer the questions you know; press Enter to skip unknown details. Separate multiple audiences, problems, outcomes, differentiators or voice traits with semicolons. The wizard creates the normal project manifest and pre-fills the existing `business-research.json` structure. It does not invent sources or competitor facts: add evidence records and competitor observations in the dashboard before analysis. Existing non-interactive `init` commands remain supported.

## Common workflow available in either agent

Once installed, open the website repository in the agent and use the skill. The agent reads the same `SKILL.md` and supporting files regardless of which product launched it.

| Goal | Prompt to use |
|---|---|
| Full website audit without edits | `Use Unslop to audit this website's content, UX, visual design, SEO basics and conversion journey. Do not edit files yet.` |
| UI polish / redesign | `Use Unslop's visual-design workflow to improve this screen. Preserve features, content and behaviour; show me the audit and design direction first.` |
| Business & competitor intelligence | `Use Unslop to build a fact-based business brief and competitor landscape. Separate sourced facts, user statements, hypotheses and unknowns.` |
| New website / complete rebuild | `Use Unslop's one-stop website workflow. Research and propose positioning and sitemap first; wait for my approval before implementation.` |
| Content production | `Use Unslop to prepare complete page drafts from the approved strategy, voice guide and evidence ledger. Do not invent proof.` |
| Content dashboard | `Use Unslop to prepare the content dashboard for the project and tell me the exact command and URL to open it.` |
| Final QA | `Use Unslop to review the implementation against the approved sitemap, content, accessibility basics, responsive behaviour and existing tests. Report checks and gaps honestly.` |
| Static repository scan | `Use Unslop's read-only audit command to inspect source files. Do not edit files; preserve all browser-only checks as NOT_RUN.` |
| Compare deterministic design directions | `Use Unslop to generate three structured design directions from the audit report, then explain which pages were unknown and that previews were not rendered.` |
| Review specialist handoffs | `Run deterministic specialist handoffs from the audit evidence. Do not contact a remote provider or treat unconfigured roles as completed.` |

### Start a website project

Run these commands from the cloned Unslop repository:

```bash
# Existing website
node skills/unslop/scripts/website-project.mjs init https://example.com --name "Example Business" --out ../example-project

# New website with no existing URL
node skills/unslop/scripts/website-project.mjs init --name "Example Business" --out ../example-project

# Validate research, then generate business and competitor intelligence
node skills/unslop/scripts/website-project.mjs validate --project ../example-project
node skills/unslop/scripts/website-project.mjs analyze --project ../example-project

# After a human approves the positioning and sitemap
node skills/unslop/scripts/website-project.mjs approve --project ../example-project --positioning --positioning-choice "Outcome-led" --sitemap
node skills/unslop/scripts/website-project.mjs prepare --project ../example-project

# Start the local dashboard
node skills/unslop/scripts/content-dashboard.mjs --project ../example-project
```

Ask your coding agent to read `../example-project/implementation/implementation-prompt.md`, all page briefs and content-production guidance before implementing the approved work. The same files and commands work from Codex and Antigravity.

## Feature and compatibility checklist

Use this checklist for each release. A passing filesystem/installer test confirms installation layout and payload integrity; it does not simulate the proprietary Codex or Antigravity application itself.

| Check | Codex | Antigravity |
|---|---|---|
| Correct global skill folder | `~/.agents/skills/unslop` | `~/.gemini/config/skills/unslop` |
| Shared project skill folder | `.agents/skills/unslop` | `.agents/skills/unslop` |
| Skill manifest present | `SKILL.md` | `SKILL.md` |
| Workflow / scripts / references copied | CI installer smoke test | CI installer smoke test |
| Agent app discovery and invocation | Verify in Codex app/CLI | Verify in Antigravity app/IDE/CLI |
| Full feature execution | Run prompts above in the installed agent | Run prompts above in the installed agent |

**Current verification boundary:** CI can verify Node.js installation, correct destination folders and copied skill contents on Windows and Ubuntu. It cannot launch the proprietary desktop agents in GitHub-hosted runners. Therefore, do not describe the app-level invocation rows as automatically tested. See the repository Actions checks for the latest results.

## Troubleshooting

- **Node.js version error:** install Node.js 22 or newer, close and reopen the terminal, and rerun the installer.
- **Skill not visible:** check the exact path above, then restart/reload the agent. For Antigravity CLI use `/skills reload`.
- **Agent auto-detection missed an app:** run `node install.mjs --agent both` to install both global skill locations.
- **Permission denied on macOS/Linux:** use a user installation; do not run the installer with sudo.
- **Existing folder replaced:** the installer prints the backup path. Restore it manually if you had local customisations.
- **Dashboard will not start:** run `node --version` and confirm Node.js 22+, then use the dashboard command above. The dashboard is local-only and should remain bound to localhost.

## What the agents do not install

Codex and Antigravity provide the model, tools and permissions. Unslop supplies reusable instructions and local scripts. Installing Unslop does not grant website access, browser automation, paid API access or credentials. Optional AI enrichment still requires a separately configured provider and the user's own credentials. Some scripts (for example, screenshot/video capture) may have optional external runtime requirements documented by the relevant workflow.
