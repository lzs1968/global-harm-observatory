$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Host "[错误] 未检测到 Node.js，请先安装 Node.js 18 或更高版本。" -ForegroundColor Red
  Write-Host "下载地址: https://nodejs.org/"
  Read-Host "按 Enter 退出"
  exit 1
}

$env:HOST = "127.0.0.1"
$env:PORT = "4173"

Write-Host ""
Write-Host "========================================"
Write-Host " 全球公共伤害观察站 - 本地前端"
Write-Host " 地址: http://127.0.0.1:$($env:PORT)"
Write-Host " 按 Ctrl+C 可停止服务"
Write-Host "========================================"
Write-Host ""

Start-Process "http://127.0.0.1:$($env:PORT)"
node server.js
