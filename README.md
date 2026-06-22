# Global Harm Observatory

**全球公共伤害观察站** · 开源城市级公共事件地图与档案库

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D18-brightgreen)](package.json)
[![Stack](https://img.shields.io/badge/stack-Node%20%2B%20Leaflet-6ee7c8)](docs/TECH_STACK.md)

> **不是猎奇暴力地图，而是可查证、可筛选、可分享的公共记录系统。**
>
> 一张暗色玻璃风世界地图，叠加城市级热力与事件档案——为研究者、媒体、NGO 和关心公共安全的开发者而生。

[English](#english) · [中文](#中文) · [技术架构](docs/TECH_STACK.md) · [参与贡献](CONTRIBUTING.md)

---

## 中文

### 为什么值得关注？

大多数「事件地图」要么过于娱乐化，要么无法追溯来源。本项目走另一条路：

| 特点 | 说明 |
|------|------|
| **克制呈现** | 城市级坐标，不展示血腥内容，不制造刺激性排行榜 |
| **来源可溯** | 每条记录标注核实状态、来源层级与摘要 |
| **开箱即用** | 无需数据库，JSON 文件 + 单进程 Node 服务即可跑起来 |
| **伦理内置** | 匿名提交进审核队列，敏感内容自动打风险标签 |
| **现代界面** | 毛玻璃暗色 UI、热力层、时间轴筛选、国家档案页 |
| **完全开源** | MIT 协议，可 fork、可自托管、可二次开发 |

适合作为：**OSINT 教学 demo**、**新闻素养课案例**、**公共安全数据可视化起点**，或你自己运营的事件档案站底座。

### 30 秒上手

```bash
git clone https://github.com/global-harm-observatory/global-harm-observatory.git
cd global-harm-observatory
npm install
cp .env.example .env
npm start
```

浏览器打开 **http://127.0.0.1:4173**  
Windows 用户可直接双击 **`start.bat`**。

### 你能看到什么？

- **世界地图** + 可开关热力层 + 核实/待证标记图例
- **多维筛选**：关键词、国家、类型、核实状态、日期区间
- **时间轴滑块**：按月份缩窄观察窗口
- **趋势面板**：按国家、类型、状态分布
- **事件档案页**：可分享的单条 URL（`/events/EVT-…`）
- **国家页**：`/country/XX` 聚合统计与小地图
- **REST API**：公开只读，方便接入你自己的分析工具

> 仓库内置 **样例数据**（`data/events.json`），用于演示 UI 与 API，不代表实时监控。

### 技术栈一览

```
┌─────────────┐     ┌──────────────┐     ┌─────────────┐
│  浏览器      │────▶│  Node.js     │────▶│  data/*.json │
│  HTML/CSS/JS │     │  原生 http    │     │  事件/城市索引 │
│  Leaflet     │     │  审核 API     │     │  提交队列     │
└─────────────┘     └──────────────┘     └─────────────┘
```

| 层级 | 技术 |
|------|------|
| 前端 | 原生 JavaScript + Glassmorphism CSS |
| 地图 | Leaflet + leaflet.heat（已打包到 `public/vendor/`） |
| 后端 | Node.js 18+，零 Express 依赖 |
| 存储 | JSON 文件（MVP 阶段） |
| 部署 | Docker · PM2 · Nginx 配置示例齐全 |

深入阅读 → [docs/TECH_STACK.md](docs/TECH_STACK.md)

### 目录结构

```
public/     前端页面、样式、地图脚本
src/        HTTP 服务、地理编码、审核逻辑
data/       公开事件、城市索引、提交队列
tests/      自动化测试
docs/       部署、传播、产品设计文档
deploy/     服务器安装与 Nginx 示例
```

### 部署者检查清单

- [ ] 在 `.env` 中设置强随机 `ADMIN_TOKEN`
- [ ] 生产环境建议 `PUBLIC_SUBMISSIONS=false`
- [ ] 仅发布经过审核、允许公开的事件数据
- [ ] 配置 HTTPS（见 [docs/DEPLOY.md](docs/DEPLOY.md)）
- [ ] 在 About 页配置你的纠错渠道（GitHub Issues 或自有域名邮箱）

### 文档索引

| 文档 | 内容 |
|------|------|
| [GITHUB_SETUP.md](docs/GITHUB_SETUP.md) | 推送到 GitHub 的步骤 |
| [PROMO.md](docs/PROMO.md) | 中英文推广文案 |
| [RELEASE_v0.1.0.md](docs/RELEASE_v0.1.0.md) | GitHub Release 模板 |
| [CHANGELOG.md](CHANGELOG.md) | 版本更新记录 |
| [OVERVIEW.zh-CN.md](docs/OVERVIEW.zh-CN.md) | 中文技术概览（推荐阅读） |
| [TECH_STACK.md](docs/TECH_STACK.md) | 架构、API、扩展建议 |
| [DEPLOY.md](docs/DEPLOY.md) | 云服务器部署 |
| [传播指南.md](docs/传播指南.md) | 运营与传播原则 |
| [PRODUCT_DESIGN.zh-CN.md](docs/PRODUCT_DESIGN.zh-CN.md) | 完整产品设计方案 |
| [SECURITY.md](SECURITY.md) | 安全策略 |
| [CONTRIBUTING.md](CONTRIBUTING.md) | 如何参与贡献 |

### 许可证

[MIT](LICENSE) — 自由使用、修改与分发，保留版权声明即可。

---

## English

### The idea

**Global Harm Observatory** is an open-source MVP for mapping publicly reported harm incidents at **city-level precision**—with verification status, source chains, and a moderation pipeline baked in.

It is deliberately **not** a sensational violence feed. Think: restrained archive, not outrage engine.

### Highlights

- Dark glassmorphism map UI with heat layer and timeline scrubber
- Shareable per-event archive pages
- Public read API + token-protected moderation endpoints
- JSON-backed—no database setup for the demo
- Risk flags for sensitive submissions (child safety, graphic media, PII, etc.)
- Docker / PM2 / Nginx recipes included

### Quick start

```bash
git clone https://github.com/global-harm-observatory/global-harm-observatory.git
cd global-harm-observatory
npm install
cp .env.example .env
npm start
# → http://127.0.0.1:4173
```

```bash
npm test
docker compose up -d --build
```

### Environment

| Variable | Dev default | Notes |
|----------|-------------|-------|
| `HOST` | `127.0.0.1` | Use `0.0.0.0` on servers |
| `PORT` | `4173` | HTTP port |
| `ADMIN_TOKEN` | `local-dev-only` | **Required** in production |
| `PUBLIC_SUBMISSIONS` | `true` | Set `false` without a review workflow |

### Public API

- `GET /api/events` — filterable list
- `GET /api/events/:id` — single record
- `GET /api/countries` — country roll-up
- `GET /api/analytics` — aggregates for map/trends
- `GET /health` — health check

### Who is this for?

- Developers learning **ethical OSINT UI** patterns
- Journalists / researchers needing a **self-hosted** incident index
- NGOs prototyping a **verifiable** public archive
- Anyone who wants a **Leaflet + Node** starter without React bloat

### Docs & publishing

- [Publish to GitHub](docs/GITHUB_SETUP.md) · [Promotion copy](docs/PROMO.md) · [Release notes template](docs/RELEASE_v0.1.0.md)
- [Tech stack](docs/TECH_STACK.md) · [Changelog](CHANGELOG.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

### License
