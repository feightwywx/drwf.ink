# drwf.ink

.direwolf 的个人站。包含：

- [x] 首页
- [x] Blog
- [ ] 摄影相册
- [ ] 角色画廊

## 特性

- Material Design 3 设计
- 统一且多变的色彩方案
- 卡片跟随页面导航连续流转

### 首页

- 支持拼写的随机打字机Slogan
- 个人简介
- SNS链接
- 项目链接

### Blog

- 博客总列表、分类列表、标签列表
- 排版面向技术、生活和文学优化

#### 写作流程

安装 [Obsidian 插件](obsidian-plugin/README.md)，Obsidian 对接 Crocuta 后端，即可将 Obsidian 仓库推送到 Blog。

#### Frontmatter 格式

```yaml
title: 致：好朋友布兰迪
category: 随笔
created: "2026-12-07 19:37:00"
modified: "2026-12-07 23:22:57"
tags:
  - 短篇
is_publish: true
preferred_style:
  font: serif
```

其中，可以通过 `preferred_style.font` 的 `sans` 或 `serif` 指定这篇文章优先选择非衬线或者衬线字体。

#### 列表页简介

使用 `<!-- more -->` 标签指定。

#### 非公开文章

指定 `is_publish` 为 `false` 的文章不会发布。可以用于非公开文章存档或草稿。

#### 文章密码

可在 frontmatter 中添加文章密码。提示可省略。

```yaml
password:
  pass: "42"
  hint: "Answer to the Ultimate Question of Life, the Universe, and Everything"
```

加锁文章会在列表隐藏摘要，文章页带有 `noindex` 标记。浏览器在本地比对并记住密码，再次访问时自动解锁。

这是一个前端密码，密码和正文均可从网页源码读取，**请勿用于保密**。

## 开发环境

### 前端

确保安装 Node.js 22.12+。

```sh
cd frontend
corepack yarn install --immutable
corepack yarn dev
corepack yarn check
corepack yarn build
corepack yarn start
```

本项目使用 Material Design Web Component 的一个 [Fork](https://github.com/feightwywx/material-web)。包存储在 `frontend/vendor/` 中。

Blog 部分，本仓库在 `frontend/blog/` 中预置了一些文章，用于演示和测试用途。

### 后端

本项目使用 [Crocuta](https://github.com/feightwywx/crocuta) 作为统一后端处理博文、评论等内容。

`crocuta-module/` 与 Crocuta 的 `crocuta/modules/drwf/` 是[同一独立仓库](https://github.com/feightwywx/drwf.ink-crocuta-module) 的两个 Git 子模块。博客代码位于子模块的 `blog/` 目录。仅开发前端无需初始化子模块。

```sh
# 在网站仓库根目录初始化模块
git submodule update --init crocuta-module

# 或单独克隆到其他目录
git clone https://github.com/feightwywx/drwf.ink-crocuta-module.git crocuta-module
```

模块更新后，需要在两个父仓库分别更新并提交子模块指针。

前端开发时，在环境变量或 `frontend/.env.local` 中配置 Crocuta 服务的连接信息：

```env
CROCUTA_URL=http://127.0.0.1:8000
CROCUTA_TOKEN=your_token
```

为了评论IP的正确获取，还需要确保 Crocuta 后端正确配置了可信IP参数，如：

```env
CROCUTA_FORWARDED_ALLOW_IPS=127.0.0.1,172.23.0.1
```

本示例中的 `172.23.0.1` 为Docker网关IP，需要按实际情况修改。

## 生产构建

在 Obsidian 中同步文章和图片后，执行「构建并部署博客」。

Crocuta 的 `blog-build` 任务从 GitHub 拉取本仓库指定版本的代码，从 Crocuta 获取要发布的文章和图片。构建完成后，执行器将任务输出的 `dist/` 部署到生产环境。

首次切换到 `frontend/` 布局时，需用支持该目录的新版 `build_blog.py` 重新打包任务。更新前端时，需要将代码推送到 GitHub，并将 Crocuta 数据库中 `blog-build` 任务包里的 `SITE_REVISION` 更新为对应的 Commit SHA。

## TODOs

### Blog

#### Feature

- [x] 支持切换正文的无衬线字体和思源宋体
- [x] 删除 Crocuta 的 `blog_article` 表中的哈希校验字段
- [x] 通过 Rail 底部或 App Bar 右侧的图标按钮循环切换自动（跟随系统）、亮色、暗色，并记住选择
- [x] 文章列表的分页器（设计稿+实现）
- [x] 评论区首版（发表、显示和回复）
- [ ] 站内搜索
- [ ] 分享卡片
- [ ] SEO

#### Animation & Design

- [x] 优化文章页排版
- [x] 文章详情页的category/tag条背景需要用surfaceContainerHighest（filledCard配色方案）
- [x] 页面切换过程顶部浮动不定进度加载条（不影响页面布局）
- [x] FAB从右边进入和离开屏幕的动画
- [x] Rail上GitHub filled按钮的hover、press高度变化和涟漪
- [x] Rail胶囊切换激活状态的动画（底色胶囊横向展开）
- [x] elevated card的高度变化和涟漪
- [x] 带背景图的elevated card的hover效果遗漏了
- [x] tag切换颜色变化的渐变和点按涟漪
- [x] 页面切换过程整体渐变
- [x] drawer列表项的点按涟漪
- [x] header card 连续动画、归档返回区上伸和文章分类标签栏下伸
- [x] 标题卡上伸和下伸时带着圆角一起滑出、缩回
- [x] 上伸和下伸跟随标题卡移动，保持与主体边缘相接
- [x] 默认分类与生活互切时，保留标题卡和返回区的连续性，只过渡变化的内容

### 摄影

- [x] 排查并消除照片详情切回照片墙时明显的延迟
- [x] 补齐照片详情页底部信息卡与左上胶囊的进出动画
- [x] 消除照片详情页切换照片时黑屏闪烁
- [x] 修复移动端在照片详情与照片墙之间切换时 App Bar 闪烁
- [x] 核对返回、上一张/下一张和移动端展开详情按钮是否使用 icon button，补齐缺失的涟漪效果
