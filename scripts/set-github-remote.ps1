# Point this repo at your GitHub remote and optionally fix package.json URLs.
# Usage: .\scripts\set-github-remote.ps1 -Username your-github-username

param(
  [Parameter(Mandatory = $true)]
  [string]$Username
)

$ErrorActionPreference = "Stop"
$root = Resolve-Path (Join-Path $PSScriptRoot "..")
$git = "C:\Program Files\Git\cmd\git.exe"
if (-not (Test-Path $git)) {
  $gitCmd = Get-Command git -ErrorAction SilentlyContinue
  if ($gitCmd) { $git = $gitCmd.Source } else { throw "Git not found" }
}

$repo = "https://github.com/$Username/global-harm-observatory.git"
Set-Location $root

$remotes = & $git remote 2>$null
if ($remotes -contains "origin") {
  & $git remote set-url origin $repo
  Write-Host "Updated origin -> $repo"
} else {
  & $git remote add origin $repo
  Write-Host "Added origin -> $repo"
}

$pkg = Join-Path $root "package.json"
$json = Get-Content $pkg -Raw
$json = $json -replace 'global-harm-observatory/global-harm-observatory', "$Username/global-harm-observatory"
Set-Content $pkg $json -NoNewline

$about = Join-Path $root "public\about.html"
$pricing = Join-Path $root "public\pricing.html"
foreach ($file in @($about, $pricing)) {
  if (Test-Path $file) {
    (Get-Content $file -Raw) -replace 'global-harm-observatory/global-harm-observatory', "$Username/global-harm-observatory" | Set-Content $file -NoNewline
  }
}

Write-Host ""
Write-Host "Done. Next:" -ForegroundColor Cyan
Write-Host "  git add -A && git commit -m `"chore: set GitHub remote to $Username`""
Write-Host "  git push -u origin main"
