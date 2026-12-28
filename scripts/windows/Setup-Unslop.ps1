[CmdletBinding()]
param(
    [switch]$CheckOnly
)

$ErrorActionPreference = "Stop"
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path

Write-Host "Pagegrove setup check" -ForegroundColor Cyan
Write-Host "Repository: $repoRoot"

$requiredFiles = @(
    "skills/unslop/scripts/website-project.mjs",
    "skills/unslop/scripts/content-dashboard.mjs",
    "skills/unslop/dashboard/index.html"
)

foreach ($relativePath in $requiredFiles) {
    $fullPath = Join-Path $repoRoot $relativePath
    if (-not (Test-Path -LiteralPath $fullPath -PathType Leaf)) {
        throw "Required Pagegrove file is missing: $relativePath"
    }
}

$nodeCommand = Get-Command node -ErrorAction SilentlyContinue
if (-not $nodeCommand) {
    throw "Node.js 22 or newer is required. Install the current LTS release from https://nodejs.org/ and reopen PowerShell."
}

$nodeVersionText = (& node --version).Trim()
if ($nodeVersionText -notmatch '^v?(\d+)\.') {
    throw "Could not understand the installed Node.js version: $nodeVersionText"
}
$nodeMajor = [int]$Matches[1]
if ($nodeMajor -lt 22) {
    throw "Node.js 22 or newer is required. Found $nodeVersionText. Upgrade Node.js and run this check again."
}

$gitCommand = Get-Command git -ErrorAction SilentlyContinue
if (-not $gitCommand) {
    throw "Git is required for repository updates and version control. Install it from https://git-scm.com/downloads."
}
$gitVersionText = (& git --version).Trim()

Write-Host ""
Write-Host "Environment is ready." -ForegroundColor Green
Write-Host "Node.js: $nodeVersionText"
Write-Host "Git: $gitVersionText"
Write-Host ""
Write-Host "Next steps:"
Write-Host "  1. Install the skills/unslop folder in your coding agent."
Write-Host "  2. Create a project with website-project.mjs init."
Write-Host "  3. Follow the project README and the repository README."
Write-Host "  4. Start the dashboard with scripts/windows/Start-Dashboard.ps1."
if ($CheckOnly) {
    Write-Host ""
    Write-Host "Check-only mode: no files or project settings were changed."
}
