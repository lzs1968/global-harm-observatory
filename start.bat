@echo off
chcp 65001 >nul
cd /d "%~dp0"

where node >nul 2>&1
if errorlevel 1 (
  echo [错误] 未检测到 Node.js，请先安装 Node.js 18 或更高版本。
  echo 下载地址: https://nodejs.org/
  pause
  exit /b 1
)

set HOST=127.0.0.1
set PORT=4173

echo.
echo ========================================
echo  全球公共伤害观察站 - 本地前端
echo  地址: http://127.0.0.1:%PORT%
echo  按 Ctrl+C 可停止服务
echo ========================================
echo.

start "" "http://127.0.0.1:%PORT%"
node server.js

if errorlevel 1 (
  echo.
  echo [错误] 服务启动失败。若提示端口被占用，请关闭占用 %PORT% 端口的程序后重试。
  pause
)
