# 本次对话成果

## 需求

制作一个主题为“人工智能应用课程笔记”的网站，要求：

- 第一讲：人工智能的介绍
- 第二讲：DeepSeek 模型部署到 Codex 教程 + GitHub 使用
- 第三讲：Codex 的应用
- 访客可以自己添加笔记内容
- 能在公网上访问，并把项目保存到 GitHub 账户

## 已完成

- 一个纯 Node.js、零第三方依赖的课程笔记网站。
- 三个讲义页面，内容覆盖上述三讲。
- “我的笔记”页面，支持新增、编辑、删除笔记。
- 每一讲页面底部有独立的笔记区，自动按章节归档。
- 服务端将笔记持久化到 `data/notes.json`。
- GitHub Pages 静态版放在 `docs/`，无需服务器即可浏览。
- 已在本地和公网隧道上验证页面与笔记接口。

## 技术方案

- 前端：原生 HTML、CSS、JavaScript
- 后端：Node.js 内置 `http`、`fs` 模块
- 数据：JSON 文件（本地版）；浏览器 `localStorage`（GitHub Pages 静态版）
- 公网发布：本地隧道（临时）；GitHub Pages（长期静态访问）

## 目录说明

```text
server.js          Node.js 服务器（静态页面 + 笔记 API）
public/            完整动态网站的页面与脚本
docs/              GitHub Pages 静态站点
data/notes.json    笔记数据
build-pages.js     从 public 生成 docs 的构建脚本
```

GitHub Pages 不能运行 Node.js 后端，因此 Pages 版本中的笔记保存在访问者自己的浏览器里。若需要所有访客共享同一份笔记，需要把 Node 服务部署到支持后端的平台，例如 Render、Railway 或 Fly.io。
