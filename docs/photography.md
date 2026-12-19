# 摄影页实施方案

摄影页由 Astro 静态生成。生产启用前，先按下方「首次部署顺序」更新站点版本、模块、应用授权和任务包。

## 本地预览与上传

本地预览只读取指定目录。把下文对接示例中的数组保存为 `manifest.json`，同目录放置以对应 UUID 命名的 JPEG，如 `018ad312-e410-4bb1-8891-f189bbca522e.jpg`。在 `frontend/` 运行以下命令，更新清单后重新启动开发服务器。

```sh
node scripts/prepare-photography.mjs <测试目录>
corepack yarn dev
```

打开 `/photography` 查看照片墙。准备脚本会清空上次生成的摄影图片。用内容为 `[]` 的清单可回到空墙。运行 `node --test scripts/prepare-photography.test.mjs` 验证方向、直方图、元数据清理和错误输入。

发布时，在作者电脑配置环境变量 `CROCUTA_API_URL`（服务根地址，不带 `/api`）及 `CROCUTA_API_TOKEN`（作者应用凭证）。可设置 `DRWF_SITE_URL` 指定验收站点，默认检查 `https://drwf.ink`。在站点仓库根目录用 Python 3 运行，以下每行都是独立操作，每次成功写入均自动触发整站发布。

```sh
python scripts/upload-photo.py upload photo.jpg
python scripts/upload-photo.py edit <UUID> --note "抬头时，花已经开了。" --location "公园南门"
python scripts/upload-photo.py edit <UUID> --taken-at 2022-02-01T16:11:01
python scripts/upload-photo.py build <UUID>
```

编辑时传空字符串清空相应字段。命令在 `~/.drwf/photography/` 保存本地绝对路径与 UUID 的对应关系及最近的运行 ID，不保存凭证。同一路径重试复用 ID，换路径时可用 `upload photo.jpg --id <UUID>` 指定已有作品。相同 ID 不允许替换图片。任务失败可以用 `build` 重试。命令会核对详情 HTML 是否引用对应作品，判断本轮是否确实切换仍以服务器 `current` 为准。

**上传即发布。** 作者只需运行一次上传命令。每张成功写入 Crocuta 的成图都进入照片墙清单，上传命令自动触发 `blog-build`。整站切换到新版本后，访客即可在 drwf.ink 查看照片。寄语、位置和拍摄时间都可以留空或事后修改。

[照片墙与悬停稿](https://www.figma.com/design/gRA2cpj2PG1xjT51EfgeDs?node-id=236-163) · [晴空花枝](https://www.figma.com/design/gRA2cpj2PG1xjT51EfgeDs?node-id=238-905) · [旧墙](https://www.figma.com/design/gRA2cpj2PG1xjT51EfgeDs?node-id=238-1027) · [手机展开态](https://www.figma.com/design/gRA2cpj2PG1xjT51EfgeDs?node-id=238-1114)

## 仓库与模块分工

站点的 `crocuta-module/` 与 Crocuta 的 `crocuta/modules/drwf/` 都指向独立仓库 [drwf.ink-crocuta-module](https://github.com/feightwywx/drwf.ink-crocuta-module)。摄影和博客共用这个仓库，分别注册为两个 Crocuta 模块。

| 仓库 | 相对仓库根目录的路径 | 职责 |
| --- | --- | --- |
| drwf.ink | `frontend/`、`scripts/upload-photo.py` | Astro 页面、图片处理、作者上传命令。现有 `obsidian-plugin/` 继续负责博客 |
| drwf.ink-crocuta-module | 新增 `photography/`，与 `blog/` 同级 | 照片 Card、JPEG 校验、EXIF 提取、读写接口和共享模型 |
| Crocuta | `crocuta/app.py`、`requirements.txt`、`task_payloads/blog-build/` | 注册模块、安装解码依赖、扩展现有构建任务。沿用现有执行器和发布脚本 |

## 一张照片如何上线

1. 作者明确指定一张 JPEG 成图。上传命令首次生成 UUID 并在本地记住它，向 `PUT /api/photography/photos/{id}` 发送图片。Crocuta 校验、提取拍摄数据并保存，返回作品信息。**只上传准备公开的图片**，不扫描 OneDrive，也不自动导入设计用图。
2. 上传命令收到成功响应后立即调用 `POST /tasks/blog-build/runs`，记录运行 ID 并跟踪结果。作者无须补齐文字、确认公开或另行启动构建。后续通过命令编辑文字或日期时，写入成功后走同一流程。
3. 任务读取博客内容和全部摄影作品，一次生成整站 `dist/`。执行器切换 `current` 后，照片墙和详情同时更新。原始 JPEG 只供授权的构建任务读取，访客访问静态派生图。

自动触发由作者命令负责。直接调用底层写入接口只更新数据，下一次整站构建会包含这次写入。这样摄影模块无需持有任务凭证，沿用现有静态发布流程，代价是每次上传都要等待一次整站构建。

## drwf.ink 前端

本节路径均相对站点仓库的 `frontend/`。本地前端开发可直接读取测试清单，无需初始化后端子模块。

### 页面与导航

| 入口 | 文件 | 行为 |
| --- | --- | --- |
| `/photography` | `src/pages/photography/index.astro` | 按日期从新到旧渲染正方形照片链接。只加载缩略图，首屏外懒加载 |
| `/photography/{id}` | `src/pages/photography/[id].astro` | 由 `getStaticPaths` 生成独立静态页。直达和刷新都能打开，页面只携带当前作品和相邻链接 |
| 交互与数据 | `src/photography/` | 分开处理构建期读取、取色、照片墙悬停、详情切换。浏览器不导入 Sharp 或私有清单 |

在 `src/components/Navigation.astro` 的桌面 `md-navigation-rail` 和手机抽屉增加「摄影」，两个路由都归属该栏目。手机沿用 Blog 的 `md-top-app-bar` 标题样式、滚动行为和左侧整高 Drawer，标题只显示 `drwf.ink`。摄影页保留冷灰底色和蓝灰选中态，详情重点色跟随照片。

在 `src/layouts/SiteLayout.astro` 输出摄影页标识，由 `src/styles/photography.css` 限定深色、页边距和可见控件。照片墙保留导航，隐藏主题切换和页脚。详情占满 `100dvh`，隐藏全站导航、页脚和回顶按钮。照片链接的可访问名称和详情页标题由前端按照片墙顺序生成，如「摄影作品 · 第 2 张」，不要求作者填写描述，作品地址始终使用 UUID。

当前 `Navigation.astro` 换页时保留导航实例，`syncPage` 只同步部分状态。沿用现有 `swapRootAttributes`，让页面标识随 HTML 更新，靠该标识控制常驻导航的样式。不要改写 `drwf-theme` 或用摄影深色覆盖用户的 `data-theme`。从浅色博客进入、刷新再返回，仍应恢复原来的主题和阅读字体。

### 新版详情接入注意事项

独立预览只用于确认详情页内的布局、信息卡和照片缩放拖动。预览中的摄影首页 tile 效果、卡片放大到整屏及返回时的过渡均与正式站不符，接入时保留正式站这两处现有实现。改动前后在桌面和手机对照检查照片墙、进入详情和返回原卡片，桌面另核对悬停效果。

### 照片墙与悬停

| 预览宽度 | 列数 | 方格边长与间隔 |
| --- | --- | --- |
| 1440 px | 4 | 332 px，间隔 8 px，左侧导航 80 px |
| 944 px | 3 | 280 px，间隔 8 px |
| 390 px | 2 | 189 px，间隔 4 px，顶部使用手机栏 |

用 CSS Grid 均分可用宽度，`aspect-ratio: 1` 和 `object-fit: cover` 居中裁切。以上数值是核对点。建议从 1100 px 起四列，窄于 900 px 跟随现有站点切到手机导航和两列，避免为预览另设一套导航断点。缩略图不叠加常驻文字。加载时每张卡片独立显示冷灰色骨架和扫光，图片解码完成后用 320 ms 淡入。已加载的图片直接显示，开启减少动态效果时停用扫光和淡入。

交互以最后一版本地预览为准。外层链接固定命中区域，内层照片、光晕和波点在同一透视平面上变换。

- 中心最大放大至 **111.5%**。以相对中心的指针位移驱动倾斜，横纵方向到边缘分别约 15.5° 和 13.5°。投影四角后向内修正靠边卡片的位置，网格使用 `overflow: clip`，悬停不改变页面宽高。
- 用 `requestAnimationFrame` 按帧间隔推进。倾斜与缩放分别做临界阻尼跟随，时间常数约 83 ms、放大 128 ms、回落 108 ms。约半秒完成九成放大，反向移动保留速度。光环单独按约 100 ms 指数跟随。
- 将缓动后的指针位置反投影到照片平面。光晕与环形遮罩共用圆心，渐变半径为边长的 65%，最亮处在半径约 45% 处。白点以 12 px 间距固定在照片上，移动遮罩只改变可见度。
- 触屏点击直接看图，键盘焦点有可见轮廓。减少动态效果时停用倾斜和缩放。移出回落后停止逐帧计算，页面卸载时取消帧和监听。

### 详情与看图

详情页占满 `100dvh`，背景保持深暗，隐藏全站导航、页脚和回顶按钮。左上角胶囊放返回、上一张、下一张，桌面和手机一致；返回用 `md-filled-tonal-icon-button`，切图和手机展开按钮用 `md-icon-button`，点按涟漪和焦点环由 Material Web 组件提供。只有一张时隐藏切图操作，全屏按钮和全屏状态已移除。照片在信息卡上方按原比例居中完整显示，使用 `contain`。

桌面和宽屏底部是从底边进出的圆角横排信息卡（左右各 16 px、距底 16 px、高 92 px、圆角 28 px），首次进入时从底边滑入，离开时滑回底边：

| 区域 | 具体排版 |
| --- | --- |
| 左侧 | 拍摄日期与时间；下方是 12 px 寄语和带位置图标的位置文字，两项独立可选，缺失时整行收起 |
| 中部 | 相机和镜头；焦距、光圈、快门、ISO 四项横向等分。组间有细分隔线，缺项不占位 |
| 右侧 | RGB 直方图，202 × 33 px，RGB 亮色细轮廓、暗色填充，通道使用滤色混合；SVG 用 `viewBox` 和 `preserveAspectRatio="none"` 适配外框 |

原型右栏的 `.side` 样式保留在样式表中备用，脚本不会按宽度或方向自动切换。

手机默认显示底部收起的信息卡，只保留日期、寄语和位置；点信息区或右侧展开按钮后，从底边向上展开显示时间、设备、参数和直方图。收起/展开高度约 86 / 202 px（无寄语和位置时 66 / 180 px，只有直方图时为 130 px），并预留安全区。展开/收起不重置当前缩放。缺项不占位，只有直方图时只显示居中直方图。日期按 `taken_at ?? file_created_at` 回退，两者都没有时显示「无拍摄日期」；作品排序和主题色仍按构建期数据生成。

滚轮、双击/双击触摸、双指捏合可在 1–8 倍档位间连续缩放，缩放使用平滑过渡，不会从 1 倍直接跳到铺满。默认 100% 完整看图；逐步放大到铺满档位（2 倍）时以 `cover` 铺满整个视口并延伸到信息卡背后，继续放大保持覆盖，拖动范围按视口边界限制，展开或收起卡片时随可用区域重算，不能露出底色或黑边。放大后单指/鼠标拖动查看；未放大时左右滑动切图。点击照片、导航和信息卡之外的黑色区域返回照片墙。键盘支持左右键切图、`+`/`=`/`-`/`0` 缩放，`Esc` 先退出放大再返回照片墙。返回按钮立即复位缩放，由视图过渡同步收起信息卡、胶囊并返回原 tile，不再先等待 320 ms 的离场计时器。

照片链接按正常历史记录进入详情，直达和刷新都保持完整页面。照片墙与详情之间继续使用站点现有的 tile 到照片的视图过渡，`prefers-reduced-motion` 时跳过，不采用原型的前一版照片墙和照片淡入/缩放进出。切图使用相邻作品链接并替换当前详情历史项，支持首尾循环；切图时更新图片、深色主题、参数、直方图和移动端展开状态。

详情页的 `.site` 保持满视口高度，避免视图过渡只截到 0 高页面快照。墙与详情切换时，照片、信息卡、胶囊和移动端 `.mobile-app-bar` 分别使用 `photo-card`、`photo-info`、`photo-tools`、`photo-appbar` 过渡组：卡片从底边滑入/滑回，胶囊从上方滑入/滑回，移动端 AppBar 单独淡出/滑入，不再随根快照瞬间出现。详情之间切换时先预解码目标图并标记 `switch`，隐藏旧 `site-page` 快照、直接显示新快照，避免整页淡入淡出造成黑屏闪烁。

## Crocuta 摄影模块

在独立模块仓库新增 `photography/__init__.py`、`photography/cards.py`（Pydantic 模型）、`photography/api.py`（注册与鉴权）和 `photography/jpeg.py`（JPEG 校验与 EXIF 提取）。保持包入口和共享模型不依赖 FastAPI 或图像库，构建任务可以单独导入清单模型。

在 Crocuta 的 `crocuta/app.py` 中，保留现有 `blog` 注册，向 `ENABLED_MODULES` 加入 `"photography": "crocuta.modules.drwf.photography.api"`。其中 `drwf` 只用于 Python 导入路径。HTTP 前缀和权限模块名分别为 `/api/photography` 和 `photography`。

首版使用一个 `CardDefinition`，名称 `photo`，表 `photography_photo`，`expose=False`。一张成图和它的元数据一起写入 PostgreSQL，沿用 Crocuta 的 UUID 主键。摄影作品独立于博客的 `blog_assets`，所有记录都参加构建。

| 字段 | 存储与来源 | 公开规则 |
| --- | --- | --- |
| `id` | UUID，导入脚本首次生成，重试复用 | 稳定详情地址与图片路径 |
| `data` | `bytea`，作者指定的 JPEG 成图 | 仅构建任务按 ID 读取，原文件不进静态目录 |
| `taken_at` | 可空 `timestamp without time zone`，来自相机本地拍摄时间，可手工更正 | 保持相机钟面时间，不推断时区或转成访客时区。缺失时回退到原文件创建时间 |
| `file_created_at` | 可空 `timestamp without time zone`，由上传端读取原文件创建时间 | 仅在拍摄时间为空时用于日期显示和排序。两者均缺失时显示「无拍摄日期」 |
| `note`、`location` | 两个独立的可空 `text`，手动填写 | 按纯文本渲染，空白视为未填。位置不从 GPS 推断 |
| `exif` | `jsonb`，只保留机身、镜头、焦距、光圈、曝光时间、ISO | 缺项不显示，全部缺失时底部只保留直方图 |

导入端用 Pillow 解码验证实际 JPEG，读取 `DateTimeOriginal` 和允许公开的拍摄字段。曝光时间保留分数精度，焦距用毫米。不要把整段 EXIF、GPS、序列号、作者路径、内嵌预览或文件修改时间作为公开数据。直方图、主题色和缩略图可从成图重算，不存表。

### HTTP 契约

以下路径相对 `/api/photography`，通过 `module.http` 注册。请求沿用 Bearer 应用凭证。表内操作名也是回调名，供权限资源和测试引用。

| 请求 | 操作名 | 所需 Card 权限 | 行为 |
| --- | --- | --- | --- |
| `PUT /photos/{id}` | `import_photo` | `create`、`read` | 请求体为 `image/jpeg` 原始字节。可选查询参数 `file_created_at` 使用本地时间，例如 `2025-05-25T12:02:51`。保存后立即进入清单，返回单张元数据 |
| `GET /photos/{id}` | `get_photo` | `read` | 供作者核对单张元数据，不返回成图字节 |
| `PATCH /photos/{id}` | `edit_photo` | `update`、`read` | 仅更新显式提交的 `note`、`location`、`taken_at`，返回更新后的元数据 |
| `GET /photos` | `list_photos` | `read` | 按 `COALESCE(taken_at, file_created_at) DESC NULLS LAST, id ASC` 返回全部作品的元数据数组，不带图像字节 |
| `GET /photos/{id}/image` | `read_photo_image` | `read` | 按 UUID 读取成图，以 `image/jpeg` 返回。单张查询、修改或取图时 ID 不存在均返回 404 |

**重复与冲突。** 用 `CardStore.create(..., record_id=id)` 创建。主键冲突时按 ID 读取并比较成图字节。完全相同则返回已有作品，保留人工修改。相同 ID、不同字节返回 409，上传命令停止，不触发构建。新 ID 视为新作品，不按文件名猜测覆盖关系。无效图片、未知编辑字段返回 422。PATCH 省略的字段保持原值，显式传 `null` 清空可选项。

**读取与授权。** 模块接口声明 `requires`，回调实际执行 Card 检查。现有 `CardStore.list_ids()` 会取全部列并做 JSON 序列化。清单查询前调用 `module.hooks.check(photos.operation("read"))`，只查询 `id`、`taken_at`、`note`、`location`、`exif`，避免读入全部 JPEG。单图用 `photos.get(id)` 读取。写入模型配置二进制序列化，HTTP 元数据响应使用独立模型。补全 OpenAPI 的 JPEG 请求和二进制响应说明。

- 上传命令使用作者应用凭证，授予前三个 HTTP 操作和对应的 `photo` Card 权限，另授予 `sys_task` 的 `trigger_task`、`get_task_run` 两项 `http/invoke` 权限。命令只触发 `blog-build`。
- 构建读取应用只增加后两个 HTTP 操作及 `photo/read`。摄影模块不开放通用 Card 路由。
- `CROCUTA_RUNNER_TOKEN` 仍只负责执行器。沿用 `CROCUTA_TASK_API_TOKEN` 向任务容器注入 `CROCUTA_API_TOKEN`。访客、评论代理和前端脚本都不持有这些凭证。

### 对接示例

以「晴空花枝」为例。以下 UUID 和文字仅用于测试环境。仅执行上传命令就能完成发布，第一轮清单里的 `note` 和 `location` 均可为 `null`。

```text
PUT  /api/photography/photos/018ad312-e410-4bb1-8891-f189bbca522e   (image/jpeg)
POST /tasks/blog-build/runs
GET  /task-runs/{run_id}
```

如需事后补写寄语和位置，命令向同一作品地址发送 PATCH，成功后自动触发下一轮构建。

```json
{
  "note": "抬头时，花已经开了。",
  "location": "公园南门"
}
```

构建任务调用 `GET /api/photography/photos`，以下为补写后的清单节选。

```json
[
  {
    "id": "018ad312-e410-4bb1-8891-f189bbca522e",
    "taken_at": "2022-02-01T16:11:01",
    "note": "抬头时，花已经开了。",
    "location": "公园南门",
    "exif": {
      "camera": "FUJIFILM X-S10",
      "lens": "XF18-55mmF2.8-4 R LM OIS",
      "focal_length_mm": 55,
      "f_number": 9,
      "exposure_time": "1/170",
      "iso": 160
    }
  }
]
```

用上面的 ID 请求 `GET /api/photography/photos/018ad312-e410-4bb1-8891-f189bbca522e/image`。清单与图片按 UUID 关联，任意一张下载失败就中止本轮，保留线上版本。

## 构建和发布如何衔接

当前 Crocuta 的 `task_payloads/blog-build/crocuta/build_blog.py` 从指定 `SITE_REVISION` 下载站点，将 `frontend/` 作为构建工作目录，清理随仓库附带的文章和博客图片，再按 Crocuta 的数据构建。保留现有文章过滤和至少一篇博客卡片的检查。摄影清单允许为空，非空时逐项处理全部记录。

| 阶段 | 位置与工作 | 交付给下一步 |
| --- | --- | --- |
| 取数 | Crocuta 的 `task_payloads/blog-build/task.json` 在现有 `shared_files` 中追加 `crocuta/modules/drwf/photography/__init__.py` 和 `crocuta/modules/drwf/photography/cards.py`。在 `build_blog.py` 从 `.modules.drwf.photography.cards` 导入清单模型，校验后逐张下载 | 本次任务临时目录内的 `photos/manifest.json` 与 `photos/{id}.jpg`，位于站点源码目录之外 |
| 处理成图 | 在 `frontend/` 执行 `corepack yarn install --immutable` 后、`corepack yarn build` 前，运行`node scripts/prepare-photography.mjs <输入目录>` | `frontend/public/statics/photography/{id}/tile.webp`、同目录的 `view.webp` 和构建专用的 `frontend/.generated/photography.json` |
| 生成页面 | `frontend/src/photography/photos.ts` 读取生成清单，在 Astro 构建环境生成照片主题，向照片墙和详情路由提供同一排序 | 将完整的 `frontend/dist/` 复制到任务输出 `dist/`，包括 `photography/` 和 `statics/photography/`，不含原图、任务清单或凭证 |
| 发布 | 在任务交出 `dist/` 前核对清单、页面和图片。执行器仍由 `scripts/task-runner.ps1` 调用 `scripts/publish-blog.py` | 仅在配置 `BlogPublishRoot` 时将整站发布到 `releases/<run-id>` 并切换 `current` |

任务与前端共用上文的发布清单格式。`manifest.json` 是原样校验后的公开字段数组，文件名由 ID 推导。准备脚本输出的 `.generated/photography.json` 保留顺序，每项追加 `tile_url`、`view_url`、校正方向后的 `width`、`height` 和 `histogram`（`r`、`g`、`b` 各 256 个整数）。前端根据 `view_url` 读取本地展示图取色，按拍摄时间倒序排列，缺失时使用文件创建时间，两者都没有的排在最后。同一时间按 UUID 升序排列。照片墙、编号和相邻作品链接使用这个顺序。清单中不写入本地绝对路径。

### 图片与主题

- **只向公开目录写派生图。** 用现有 Sharp 按方向校正成图、转换到 sRGB，再编码为不带源元数据的 WebP。缩略图最大 1024 px 正方形，详情图长边最大 3840 px，保持原比例且不放大小图。用 UUID 拼路径，禁止直接复用上传文件名。
- **直方图取自完整成图。** 对校正后的全幅 RGB 分别统计 256 档，三条曲线共用最大值，首版沿用预览的 `(count / max) ** 0.48` 映射。生成清单保留通道计数，详情页构建时输出 SVG。一次处理一张，处理完释放像素缓冲，不让访客下载大图后再计算。
- **取色跟随作品。** 用完整构图的小样在 Astro 构建侧调用已有的 Material Color Utilities。参考 `frontend/src/blog/cover-theme.ts` 的 Sharp 采样和暗色令牌。交互稿用 `QuantizerCelebi`、`Score` 和 `themeFromSourceColor`，博客现用 `QuantizerMap`，保留博客原算法。摄影只使用暗色方案，把重点色、信息栏表面色和文字色限定到当前详情。直方图通道色固定。对照花枝的冷蓝与旧墙的暖红检查效果。
- **本地与生产分开。** 本地可用同一个准备脚本读取指定测试目录。忽略 `frontend/.generated/` 和 `frontend/public/statics/photography/`，不提交个人照片。每次准备都从空的摄影输出目录开始。本地未准备清单时仍能构建首页和博客。合法空清单不显示摄影入口，生成无作品的照片墙，详情和图片为零。生产取数失败、输入缺失或图片损坏必须让任务失败，不能当作空清单发布。

上传命令读取本机文件创建时间，系统未提供时留空。准备脚本仅在本地清单省略 `file_created_at` 且无拍摄时间时读取输入文件的创建时间。构建任务显式保留空值，避免使用临时下载时间。已有旧版摄影表的环境需先备份、停服并执行 Crocuta 的 `scripts/add-photo-file-created-at.sql`，新库自动建表。

### 首次部署顺序

1. 在独立模块仓库完成 `photography/`，用 Crocuta 独立测试库验证注册、`initialize_cards` 建表、权限和 OpenAPI。通过后先提交并推送模块仓库。
2. 在 drwf.ink 和 Crocuta 分别将 `crocuta-module`、`crocuta/modules/drwf` 的子模块指针更新到同一个模块提交，随各自改动提交。站点推送后，将 `build_blog.py` 的 `SITE_REVISION` 固定到可下载的**站点仓库提交**。任务包里的 Python 文件取自 Crocuta 检出的子模块，不能依赖站点源码压缩包包含子模块内容。
3. 部署已注册摄影模块并安装 Pillow 的 Crocuta，配置作者与构建应用权限。用更新后的 `task.json` 和任务源码重新打包，备份并替换 `sys_task_definition.payload` 中的 `blog-build` ZIP。现有 `seed_tasks` 跳过已有任务，单纯重启不会更新任务包。
4. 先用测试环境的「晴空花枝」「旧墙」和无 EXIF 样本验证整条链路。生产启用前核对执行器的 `BlogPublishRoot`。未配置该参数时任务只产出构建文件。

### 上传结果与重试

| 情况 | 上传命令的处理 |
| --- | --- |
| 上传响应超时 | 用本地保存的同一 UUID 和文件重试，避免重复创建作品 |
| 任务接口返回 202 | 保存运行 ID，按 `GET /task-runs/{run_id}` 跟踪。任务成功后核对线上详情可访问，部署验收时确认 `current` 指向本轮 |
| 任务接口返回 409 | 仅当原因是已有活动任务时，等待并重试触发。上一轮可能已经读取清单，不能把它的成功视作本次上传已上线。任务配置错误直接报告 |
| 触发或构建失败 | 显示作品 ID、可用的运行 ID 和错误。作品已保存，下次整站构建仍会包含它。可直接重试构建，无需重传照片 |

## 分步验收

| 阶段 | 通过条件 |
| --- | --- |
| 模块 | 独立库验证仅上传 JPEG 即可在清单中查到，覆盖同 ID 重传、不同内容冲突、错误图片和局部更新。缺凭证返回 401，缺 HTTP 或 Card 权限返回 403。构建应用不能改数据或调用通用 Card 接口。执行模块、权限与 OpenAPI 测试 |
| 图片和数据 | 用一横一竖、含方向标记和缺 EXIF 的样本验证构图。每个通道计数之和等于全幅像素数。检查生成图无 GPS、EXIF 或内嵌缩略图。寄语和位置四种有无组合均不留空行 |
| 前端 | 在 `frontend/` 运行 `corepack yarn check` 和 `corepack yarn build`。核对 1440、944、390 三种宽度，检查最右列、快速反向移动、减少动态效果、直达与刷新、历史与返回原卡片、桌面和手机底部信息卡及展开、无全屏按钮、滚轮平滑缩放（首档不直接铺满）/双击/双指缩放、放大后拖动与边界（含展开卡片时无露底）、点黑色区域返回、键盘与滑动切图、手机抽屉及主题恢复。确认照片墙不请求详情图 |
| 整站 | 测试任务先只产出 `dist/`。核对 N 条记录对应 N 个详情和 2N 个派生图，分别验证空清单和缺图。回归首页、博客、评论及 `/blog/39`、`/blog/71`、`/blog/85`。在测试发布环境只运行一次上传命令，确认自动触发、切换和详情可访问，再验证任务冲突与失败重试 |

首版只做单张上传、可选信息编辑和随整站自动发布。相册分组、批量同步、在线管理和增量发布等有实际需要时再设计。
