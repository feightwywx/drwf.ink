# drwf.ink 仓库协作说明

## 开发与验证

- 修改代码或文章内容后，在 `frontend/` 下按改动范围运行 `corepack yarn check` 和 `corepack yarn build`。涉及界面时核对桌面和手机。涉及文章时，用 `/blog/39` 检查标题锚点和代码块，用 `/blog/71` 检查正文插图和图片预览，用 `/blog/85` 检查随文章指定格式和衬线字体。
- 长任务分块进度维护到`PROGRESS.md`，整个长任务完成后清空文件。及时清理防止文件过大。
- 只写必要代码：不要对正常不会出现的问题做判断，不要处理未来可能出现的异常
- 问题已验证并开始处理新需求时，先把上一个需求的改动commit。

## 文章与资源

- `frontend/blog/` 是用于静态构建测试的文章，生产流程中的文章应该从Crocuta服务抓取。不要私自改动文章。
- 文章图片位于 `frontend/public/statics/blog/`。提交该目录的图片时按 `.gitattributes` 走 Git LFS。

## 界面与 Figma

参考 [设计稿](https://www.figma.com/design/gRA2cpj2PG1xjT51EfgeDs)。

新界面要求先出设计稿给用户确认后再动工。

- 如非特殊要求，全站页面以Material Design 3设计规范为准。保留标题大卡片的现有圆角。
- 首页完整展示 Projects 和页脚。博客画板省略页脚。长内容的 Figma 预览按桌面 16:9、手机 9:18 截取。
- 文章头图区，手机标题卡随内容定高，桌面端标题和日期整体垂直居中。
- 桌面文章大纲位于标签区下方、正文右侧，滚动后吸顶。
- 延续 Manrope 的拉丁标题和 Roboto 的正文样式。Figma 中为 Manrope 标题里的中文显式设置画板使用的中文字体。
