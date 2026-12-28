[CmdletBinding()]
param(
    [ValidateSet("auto", "codex", "antigravity", "both")]
    [string]$Agent = "auto",
    [ValidateSet("user", "project")]
    [string]$Scope = "user",
    [string]$ProjectDir,
    [string]$HomeDirectory
)

$ErrorActionPreference = "Stop"
$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) {
    throw "Node.js 22 or newer is required. Install it from https://nodejs.org/ and reopen PowerShell."
}
$version = (& node --version).Trim()
if ($version -notmatch '^v?(\d+)\.' -or [int]$Matches[1] -lt 22) {
    throw "Node.js 22 or newer is required. Found $version."
}
$installer = Join-Path $PSScriptRoot "install.mjs"
$argsList = @($installer, "--agent", $Agent, "--scope", $Scope)
if ($ProjectDir) { $argsList += @("--project-dir", $ProjectDir) }
if ($HomeDirectory) { $argsList += @("--home", $HomeDirectory) }
& node @argsList
if ($LASTEXITCODE -ne 0) { throw "Pagegrove installer exited with code $LASTEXITCODE." }
