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

## Material Web

The site uses the `feightwywx/material-web` fork. `vendor/material-web-7513f667.tgz` is an npm package built from [commit 7513f667](https://github.com/feightwywx/material-web/commit/7513f667486a2d37e089779d10ada87f6516e1ec).

To refresh it, check out the desired commit of the fork in a separate clone and run `npm ci`, `npm run build`, and `npm pack` in a POSIX environment. Copy the archive into `vendor/` with the new commit in its filename, update the `@material/web` path in `package.json`, and run `corepack yarn install` to update `yarn.lock`.

## TODOs

### Feature

- [ ] 文章列表的分页器（设计稿+实现）
- [ ] 评论区设计稿（低优先级，需敲定细节）

### Animation

- [ ] 页面切换过程顶部浮动不定进度加载条（不影响页面布局）
- [ ] FAB从右边进入和离开屏幕的动画
- [ ] Rail上GitHub filled按钮的hover、press高度变化和涟漪
- [ ] Rail胶囊切换激活状态的动画（底色胶囊横向展开）
- [ ] elevated card的高度变化和涟漪
- [ ] 带背景图的elevated card的hover效果遗漏了
- [ ] tag切换颜色变化的渐变和点按涟漪
- [ ] 页面切换过程整体渐变
- [ ] drawer列表项的点按涟漪
- [ ] header card连续性（低优先级，需敲定细节）