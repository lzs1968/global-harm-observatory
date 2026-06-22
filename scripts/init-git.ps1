# Initialize Git repository (run once after installing Git)

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot\..

$gitCmd = Get-Command git -ErrorAction SilentlyContinue
$git = $null
if ($gitCmd) { $git = $gitCmd.Source }
if (-not $git -and (Test-Path "$env:LOCALAPPDATA\Programs\Git\cmd\git.exe")) {
  $git = "$env:LOCALAPPDATA\Programs\Git\cmd\git.exe"
}
if (-not $git -and (Test-Path "C:\Program Files\Git\cmd\git.exe")) {
  $git = "C:\Program Files\Git\cmd\git.exe"
}

if (-not $git) {
  Write-Host "Git not found. Install from https://git-scm.com/download/win" -ForegroundColor Red
  exit 1
}

if (Test-Path .git) {
  Write-Host "Repository already initialized."
} else {
  & $git init
  Write-Host "Initialized empty Git repository."
}

& $git add -A
& $git status

Write-Host ""
Write-Host "Next steps:" -ForegroundColor Cyan
Write-Host "  1. Review 'git status' above"
Write-Host "  2. git commit -m `"Initial open-source release`""
  Write-Host "  3. Create repo on GitHub: global-harm-observatory"
  Write-Host "  4. git remote add origin https://github.com/<your-username>/global-harm-observatory.git"
Write-Host "  5. git branch -M main && git push -u origin main"
