# drwf.ink

The personal site and Markdown blog of .direwolf. Astro builds the static pages in `dist/`.

## Development

Use Node.js 22.12 or newer and Yarn 4.5.1.

```sh
corepack yarn install --immutable
corepack yarn dev
corepack yarn check
corepack yarn build
corepack yarn start
```

The files in `blog/` keep their numeric URLs, such as `/blog/39`. The first `<!-- more -->` marker in a post ends its list preview.

Set `is_publish: false` in a post's YAML frontmatter to exclude it from the generated site, including the blog list and category and tag archives. The field defaults to `true`.

To suggest a default body font for an individual post, add this to its YAML frontmatter:

```yaml
preferred_style:
  font: serif
```

`font` accepts `serif` (Source Han Serif) or `sans` (the site default). A reader's saved font choice takes priority. Opening a post never changes that choice.

## Local comment testing

Run Crocuta with PostgreSQL and create a dedicated application with these `blog` grants. See `docs/permissions.md` in Crocuta for app and grant setup.

| Kind | Resource | Action |
| --- | --- | --- |
| `http` | `list_comments` | `invoke` |
| `http` | `create_comment` | `invoke` |
| `card` | `comment` | `read` |
| `card` | `comment` | `create` |

Set `CROCUTA_COMMENTS_URL` to the Crocuta origin (for example, `http://127.0.0.1:8000`) and `CROCUTA_COMMENTS_TOKEN` to the application credential in the ignored `.env.local` file or in the shell before running `corepack yarn dev` or `corepack yarn start`. Shell variables take precedence. Vite forwards the comment route with the credential. The built static site expects the same route to be forwarded by the host.

The proxy forwards `User-Agent` and replaces `X-Forwarded-For` with the client connection address. Set `CROCUTA_FORWARDED_ALLOW_IPS` in the demo's Compose environment to the proxy address as seen by the Crocuta container. For a deployed site, configure the host proxy and Uvicorn's trusted proxy addresses in the same way.

## Material Web

The site uses the `feightwywx/material-web` fork. `vendor/material-web-7513f667.tgz` is an npm package built from [commit 7513f667](https://github.com/feightwywx/material-web/commit/7513f667486a2d37e089779d10ada87f6516e1ec).

To refresh it, check out the desired commit of the fork in a separate clone and run `npm ci`, `npm run build`, and `npm pack` in a POSIX environment. Copy the archive into `vendor/` with the new commit in its filename, update the `@material/web` path in `package.json`, and run `corepack yarn install` to update `yarn.lock`.

## TODOs

### Feature

- [x] 删除 Crocuta 的 `blog_article` 表中的哈希校验字段
- [x] 通过 Rail 底部或 App Bar 右侧的图标按钮循环切换自动（跟随系统）、亮色、暗色，并记住选择
- [x] 文章列表的分页器（设计稿+实现）
- [x] 评论区首版（发表、显示和回复）

### Animation & Design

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
