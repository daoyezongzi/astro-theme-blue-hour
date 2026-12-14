# Blue Hour · 青蓝时刻

一款用 Astro 7 构建的中文静态博客主题。首页的四幅封面依次呈现纸飞机、雨滴、光圈与纸船。照片墙可以横向漫游，文章可以通过专题、站内引用和全文搜索串联起来。

![青蓝时刻桌面首页](docs/desktop.png)

[手机首页预览](docs/mobile.png) · [使用此模板](https://github.com/daoyezongzi/astro-theme-blue-hour/generate) · [MIT 许可](LICENSE)

## 本地运行

在 GitHub 选择 **Use this template → Create a new repository**，克隆新仓库并进入项目目录。推荐使用 Node.js 24 和 pnpm 11.15.1。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

打开终端显示的本地地址。所有示例文字和插画都包含在仓库内。

## 换成自己的内容

1. 修改 [site.json](src/data/site.json) 中的站名、作者、自序与建站年份。将 `url` 设为站点根地址，供 canonical、站点地图和 RSS 使用。填写 `email` 后会显示公开的联系入口。
2. 复制 [示例文章](src/content/posts/harbour.md) 到同一目录，修改文件名、头部字段与正文。每篇文章的 `uid` 和 `permalink` 必须唯一。日期使用带引号的北京时间。草稿添加 `draft: true`。
3. 将图片放进 `public/photos/`，在 [photos.ts](src/data/photos.ts) 登记文件名和替代文字。图片的 `id` 与文章的 `uid` 相同即可用作封面。默认尺寸为 1600 × 900，其他尺寸可在对应条目填写实际的 `width`、`height`。保留 `hero` 作为自序插图。
4. 在 `site.json` 的 `frames` 中填写四篇带图文章的 ID。为 `featured.writing` 和 `featured.lab` 各选择一篇对应栏目的带图长文。封面摘句优先取正文的第一个引用块。
5. 在 [专题目录](src/content/topics/) 按示例编辑阅读顺序和推荐理由。在 [friends.ts](src/data/friends.ts) 添加友链，在 [关于页](src/pages/about.astro) 填写个人介绍。删除示例文章前，请同步更新首页、专题和正文引用。

| 栏目 | section | categories 任选一项 |
| --- | --- | --- |
| 心海 | writing | 文学、哲学、诗歌 |
| 熔炉 | lab | 研究、技术、开发 |

默认文章类型为 `article`。短札设置 `kind: spark` 后会显示在「星火」。链接其他文章时使用其永久地址，例如 `[在黄昏里取色](/journal/palette/)`。构建时会检查引用对象和章节。

## 验证与部署

```sh
pnpm check
pnpm build
pnpm test
pnpm preview
```

如需测试首页交互和相册，构建后运行 `pnpm exec playwright install chromium` 和 `pnpm test:browser`。桌面和手机预览保存在 `.work/`。

将仓库导入 Netlify 即可使用随附的构建配置。其他静态托管服务选择 Node.js 24、构建命令 `pnpm build` 和输出目录 `dist`。页面链接从域名根目录开始，请绑定独立域名或子域名。全站订阅地址为 `/rss.xml`，两个栏目的订阅地址为 `/writing/rss.xml` 和 `/lab/rss.xml`。

## 许可

主题代码、示例文章和插画采用 [MIT License](LICENSE)。分发时请保留版权及许可声明。
