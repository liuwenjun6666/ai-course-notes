# 人工智能应用 · 课程笔记网站

一个极简的课程笔记网站，包含三讲内容，并支持在线添加、编辑、删除笔记。

## 在线访问

- GitHub 仓库：https://github.com/liuwenjun6666/ai-course-notes
- GitHub Pages：https://liuwenjun6666.github.io/ai-course-notes/

## 功能

- 第一讲：人工智能的介绍
- 第二讲：DeepSeek 模型部署到 Codex 教程 + GitHub 使用
- 第三讲：Codex 的应用
- “我的笔记”：笔记会保存到 `data/notes.json`，支持增删改
- 每一讲页面底部也有专属的笔记区

## 运行

需要 Node.js 18 或更高版本。项目没有第三方依赖。

```bash
node server.js
```

然后打开 http://localhost:8787

## 目录结构

```
server.js            # 纯 Node 服务器：静态文件 + 笔记 API
public/              # 前端页面、样式、脚本
  index.html
  notes.html
  lectures/
    lecture1.html
    lecture2.html
    lecture3.html
data/notes.json      # 笔记数据
```

## 部署到公网

本机运行时，可以用 Cloudflare 快速隧道把本地端口发布到公网：

```bash
cloudflared tunnel --url http://localhost:8787
```

也可以把整个目录推送到 GitHub，再部署到任意支持 Node.js 的平台（Render、Railway、Fly.io 等），获得长期固定的公网地址。

## GitHub Pages 静态版

`docs/` 目录是可直接发布到 GitHub Pages 的静态版本。它不依赖 Node.js 后端，适合公开浏览和演示；笔记会保存在每位访问者自己的浏览器中。

修改 `public/` 中的页面后，重新生成静态版：

```bash
node build-pages.js
```

然后在 GitHub 仓库的 `Settings → Pages` 中把发布来源设为 `Deploy from a branch`，分支选择 `main`，目录选择 `/docs`。
