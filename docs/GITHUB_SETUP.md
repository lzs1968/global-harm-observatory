# GitHub 发布指南

按顺序完成即可将本地仓库推到 GitHub（不含任何个人隐私配置）。

## 1. 创建空仓库

1. 登录 GitHub → **New repository**
2. Repository name: `global-harm-observatory`
3. Public，**不要**勾选 README / .gitignore（本地已有）
4. 创建

## 2. 配置本仓库 Git 身份（仅当前项目）

在项目根目录 PowerShell 执行（替换为你的 GitHub 信息）：

```powershell
$git = "C:\Program Files\Git\cmd\git.exe"
cd "你的项目路径"

& $git config user.name "你的GitHub昵称"
& $git config user.email "你的邮箱或12345678+用户名@users.noreply.github.com"
```

> 以上只写入 `.git/config`，不修改全局配置。

## 3. 推送

```powershell
& $git remote add origin https://github.com/你的用户名/global-harm-observatory.git
& $git push -u origin main
```

若 `remote origin` 已存在：

```powershell
& $git remote set-url origin https://github.com/你的用户名/global-harm-observatory.git
& $git push -u origin main
```

## 4. 更新仓库链接（推送后做一次）

把以下文件中的 `global-harm-observatory/global-harm-observatory` 或 `<你的用户名>` 改成你的真实路径：

- `package.json` → `repository`, `bugs`, `homepage`
- `README.md` → clone URL
- `public/about.html` → Issues 链接
- `public/pricing.html` → Issues 链接
- `CHANGELOG.md` → release tag URL

或全局替换（PowerShell）：

```powershell
$u = "你的用户名"
(Get-Content package.json -Raw) -replace 'global-harm-observatory/global-harm-observatory', "$u/global-harm-observatory" | Set-Content package.json -NoNewline
```

## 5. 填写仓库 About

见 [PROMO.md](./PROMO.md) 中的 Description 与 Topics。

## 6. 创建 Release

1. GitHub → **Releases** → **Draft a new release**
2. Tag: `v0.1.0`，Target: `main`
3. 标题与正文：复制 [RELEASE_v0.1.0.md](./RELEASE_v0.1.0.md)

## 7. 可选：启用 GitHub Actions

推送后 Actions 页会自动出现 **CI** workflow（`npm test`）。首次需在仓库 **Actions** 标签页启用。

## 常见问题

| 问题 | 处理 |
|------|------|
| `git: command not found` | 使用完整路径 `"C:\Program Files\Git\cmd\git.exe"` |
| `Author identity unknown` | 执行第 2 步 config |
| `failed to push` 认证失败 | 使用 GitHub Personal Access Token 代替密码，或安装 GitHub CLI `gh auth login` |
| 想改本地文件夹名 | 重命名为 `global-harm-observatory` 不影响 Git 历史 |
