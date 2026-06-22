# Global Harm Observatory · 技术说明

> 一份能跑起来的「伦理优先」事件地图 MVP——代码量小，但设计意图完整。

## 一句话架构

**浏览器静态页** 调用 **Node 单进程 API**，读写 **本地 JSON 文件**。没有 ORM，没有前端构建链，部署成本低，审计路径短。

## 为什么选择这套栈？

| 决策 | 理由 |
|------|------|
| 原生 `http` 而非 Express | 依赖极少，适合教学、审计与长期维护 |
| JSON 文件存储 | MVP 零配置；fork 后可换 PostgreSQL |
| 原生 JS 前端 | 无 Webpack/Vite，改完即刷新 |
| Leaflet 本地化 | 不依赖 unpkg，国内环境更稳 |
| 城市级坐标 | 降低误伤与隐私风险 |
| Token 审核 API | 公开站只读，写操作隔离 |

## 核心模块

```
server.js          入口，读取 HOST/PORT
src/app.js         路由、API、静态资源、审核队列
src/geocode.js     城市名 → 坐标（city-index.json）
public/app.js      主地图：筛选、热力、时间轴、趋势
public/shared.js   徽章、格式化工具
data/events.json   公开事件库
data/submissions.json  待审提交（仓库默认为空）
```

## 数据流

```
访客浏览器
  ├─ GET /              → index.html + app.js
  ├─ GET /api/events    → 筛选后的事件列表
  └─ GET /api/analytics → 热力/统计

匿名提交者（可选）
  └─ POST /api/submissions → submissions.json（待审）

审核员（需 x-admin-token）
  ├─ GET  /api/submissions
  ├─ PATCH /api/submissions/:id/review
  └─ POST /api/submissions/:id/publish → events.json
```

## 前端亮点

- **Glassmorphism** 暗色 UI（`public/styles.css`）
- **热力层** + 核实/待证标记图例
- **双面板**：地图 + 记录列表 / 趋势图
- **时间轴 scrubber**：按月过滤
- **ResizeObserver** 修复 Leaflet 在 flex 布局中的尺寸问题

## 安全与伦理机制

- 管理接口必须 `x-admin-token`
- 公开 API 不返回 `internalNotes` 等内部字段
- `detectRiskFlags()` 对敏感词自动标记审核队列
- 生产环境强制配置 `ADMIN_TOKEN`

## 测试

```bash
npm test
```

覆盖：提交校验、风险检测、公开 API、地理编码。

## 扩展路线图（fork 友好）

1. SQLite / Postgres 替换 JSON
2. 管理后台 SPA
3. 多语言 UI
4. 自建瓦片服务器
5. Webhook 通知审核员

## 外部服务

| 服务 | 用途 | 可替换 |
|------|------|--------|
| CARTO 暗色瓦片 | 底图 | 是 |
| Google Fonts | 字体 | 是（可本地化） |

---

完整英文版见 [TECH_STACK.md](./TECH_STACK.md)。
