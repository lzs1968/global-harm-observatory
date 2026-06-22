# 云服务器部署指南

适用于阿里云、腾讯云、华为云、DigitalOcean、Vultr 等 **Linux VPS**（推荐 Ubuntu 22.04 / 24.04）。

## 一、准备

1. 一台云服务器（1 核 1G 即可跑 MVP，建议 1 核 2G）
2. 已备案域名（中国大陆对外提供 Web 服务通常需要）
3. 安全组/防火墙放行：**22**（SSH）、**80**、**443**

本地安装 Node.js 18+ 仅用于打包上传；服务器上也要装 Node。

---

## 二、上传代码

在本地项目根目录：

```bash
# 排除 node_modules，在服务器再安装（如有依赖）
# 本项目运行时仅依赖 Node 内置模块，可不执行 npm install
```

用 `git clone`、`scp` 或 SFTP 将整个项目放到服务器，例如：

```text
/var/www/global-harm-observatory/
├── server.js
├── package.json
├── public/
├── data/
├── src/
└── ecosystem.config.cjs
```

---

## 三、服务器环境

SSH 登录后：

```bash
# 安装 Node 20（示例：Ubuntu）
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

node -v   # 应 >= 18
```

```bash
cd /var/www/gho
cp .env.example .env
nano .env
```

`.env` 示例：

```env
HOST=0.0.0.0
PORT=4173
ADMIN_TOKEN=<generate-a-random-32+-char-secret>
```

生成随机令牌示例：

```bash
openssl rand -hex 32
```

---

## 四、用 PM2 守护进程

```bash
sudo npm install -g pm2
cd /var/www/gho
pm2 start ecosystem.config.cjs
pm2 save
pm2 startup   # 按提示执行，开机自启
```

检查：

```bash
pm2 status
curl http://127.0.0.1:4173/health
```

应返回 `{"ok":true,...}`。

---

## 五、Nginx 反向代理 + HTTPS

安装 Nginx：

```bash
sudo apt-get install -y nginx
```

创建站点配置 `/etc/nginx/sites-available/gho`：

```nginx
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://127.0.0.1:4173;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

启用并重载：

```bash
sudo ln -s /etc/nginx/sites-available/gho /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

申请免费 SSL（Let's Encrypt）：

```bash
sudo apt-get install -y certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com
```

完成后通过 **https://your-domain.com** 访问。

---

## 六、安全建议

| 项 | 做法 |
|----|------|
| 管理令牌 | 仅自己保存 `ADMIN_TOKEN`，不要写进前端 |
| 提交接口 | 公开站已隐藏表单；仍可对 `POST /api/submissions` 做 Nginx 限流或仅内网开放 |
| 防火墙 | 云安全组不要对公网开放 4173，只开放 80/443，由 Nginx 转发 |
| 备份 | 定期备份 `data/events.json`、`data/submissions.json` |
| 更新 | `git pull` 后 `pm2 restart gho-mvp` |

Nginx 限流示例（可选，防刷提交）：

```nginx
limit_req_zone $binary_remote_addr zone=api:10m rate=10r/s;

location /api/submissions {
    limit_req zone=api burst=5 nodelay;
    proxy_pass http://127.0.0.1:4173;
    # ... 其余 proxy_set_header 同上
}
```

---

## 七、外部依赖说明

前端依赖以下第三方资源（需服务器/用户网络能访问）：

| 资源 | 用途 |
|------|------|
| `unpkg.com` | Leaflet、热力插件 |
| `server.arcgisonline.com` | 卫星底图瓦片 |
| `fonts.googleapis.com` | 字体（可改为本地字体以提速） |

若大陆访问不稳定，建议：

1. 将 Leaflet 的 JS/CSS 放到 `public/vendor/` 本地引用  
2. 卫星瓦片换国内合规图源或自建瓦片服务  
3. 字体改用系统字体或自建静态资源

---

## 八、更新与回滚

```bash
cd /var/www/gho
# 备份数据
cp data/events.json data/events.json.bak
# 拉取新代码
git pull
pm2 restart gho-mvp
```

---

## 九、Docker（可选）

项目已包含 `Dockerfile` 与 `docker-compose.yml`：

```bash
cp .env.example .env
# 编辑 .env：HOST=0.0.0.0、ADMIN_TOKEN、PUBLIC_SUBMISSIONS=false
docker compose up -d --build
curl http://127.0.0.1:4173/health
```

生产仍建议前挂 Nginx 与 HTTPS。一键环境脚本：`deploy/install-ubuntu.sh`。

---

## 十、验证清单

- [ ] `https://域名/` 能打开地图  
- [ ] 筛选、热力开关、单击/双击记录正常  
- [ ] `https://域名/health` 返回 ok  
- [ ] 未授权访问 `GET /api/submissions` 返回 401  
- [ ] PM2 重启后服务自动恢复  
