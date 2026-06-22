#!/usr/bin/env bash
# 在全新 Ubuntu 22.04+ 上安装运行环境（需 root 或 sudo）
set -euo pipefail

APP_DIR="${APP_DIR:-/var/www/global-harm-observatory}"

echo "==> 安装 Node.js 20"
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs nginx

echo "==> 安装 PM2"
sudo npm install -g pm2

if [ -f "$APP_DIR/ecosystem.config.cjs" ]; then
  echo "==> 启动应用"
  cd "$APP_DIR"
  pm2 start ecosystem.config.cjs
  pm2 save
  echo "请配置 Nginx：参考 deploy/nginx-gho.conf.example"
  echo "请执行：cp .env.example .env && nano .env"
else
  echo "请先将代码放到 $APP_DIR"
fi
