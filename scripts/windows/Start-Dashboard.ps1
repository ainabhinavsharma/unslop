[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$Project,

    [ValidateRange(0, 65535)]
    [int]$Port = 4173,

    [string]$SiteDir
)

$ErrorActionPreference = "Stop"
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$dashboardScript = Join-Path $repoRoot "skills/unslop/scripts/content-dashboard.mjs"

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    throw "Node.js 22 or newer is required. Run scripts/windows/Setup-Unslop.ps1 after installing Node.js."
}
$versionText = (& node --version).Trim()
if ($versionText -notmatch '^v?(\d+)\.' -or [int]$Matches[1] -lt 22) {
    throw "Node.js 22 or newer is required. Found $versionText."
}
if (-not (Test-Path -LiteralPath $dashboardScript -PathType Leaf)) {
    throw "Dashboard script not found: $dashboardScript"
}

$projectPath = (Resolve-Path -LiteralPath $Project).Path
$manifestPath = Join-Path $projectPath "project.json"
if (-not (Test-Path -LiteralPath $manifestPath -PathType Leaf)) {
    throw "Project manifest not found at $manifestPath. Create a project with website-project.mjs init first."
}

$nodeArgs = @($dashboardScript, "--project", $projectPath, "--port", [string]$Port)
if ($SiteDir) {
    $sitePath = (Resolve-Path -LiteralPath $SiteDir).Path
    $nodeArgs += @("--site-dir", $sitePath)
}

Write-Host "Starting the local Unslop dashboard..." -ForegroundColor Cyan
Write-Host "Project: $projectPath"
Write-Host "Open: http://127.0.0.1:$Port"
Write-Host "Keep this PowerShell window open. Press Ctrl+C to stop."
& node @nodeArgs
if ($LASTEXITCODE -ne 0) {
    throw "The dashboard exited with code $LASTEXITCODE."
}
