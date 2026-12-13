# Snowiest · 簌雪

[Ezhana](https://github.com/Ezhana) 的个人站点，使用 [Astro](https://astro.build/) 构建。

- 线上站点：<https://ezhana.github.io/snowiest/>
- 源码仓库：<https://github.com/Ezhana/snowiest>
- 内容仓库：私有（`Ezhana/snowiest-content`），构建时同步到 `.content/`
- 托管：GitHub Pages（`main` 分支推送后由 GitHub Actions 自动构建并部署）

## 本地开发

```sh
pnpm install
pnpm content:sync  # 拉取私有内容仓库到 .content/
pnpm dev        # 启动开发服务器，默认 http://localhost:4321
pnpm build      # 构建到 ./dist
pnpm preview    # 预览构建结果
```

没有内容仓库权限时，可以用示例内容构建：`CONTENT_FALLBACK=1 pnpm build`（`pnpm dev` 同理）。

其他命令：

| 命令                | 作用                                |
| :------------------ | :---------------------------------- |
| `pnpm content`      | 创建内容、维护标签，见下文          |
| `pnpm content:sync` | 拉取/更新私有内容仓库到 `.content/` |
| `pnpm lint`         | 运行 ESLint                         |
| `pnpm format`       | 使用 Prettier 格式化                |
| `pnpm format:check` | 检查格式                            |

## 项目结构

```text
├── .github/workflows/deploy.yml  # GitHub Pages 部署流水线
├── .content/                     # 私有内容仓库的本地同步（gitignore）
├── examples/content/             # 无内容仓库权限时使用的示例内容
├── public/                       # 静态资源
├── scripts/content.mjs           # content CLI（moment / blog / link / tag）
├── scripts/content-sync.mjs      # 同步/回退内容仓库
├── src/
│   ├── assets/                   # 参与构建优化的图片
│   ├── components/               # 组件：pages/ 为双语页面实现，其余按 feature 分目录
│   ├── lib/                      # 内容查询、标签数据与跨 feature 客户端工具
│   ├── i18n/                     # 中英文案（界面文案 + 页面文案）与路由
│   ├── layouts/                  # 页面与文章布局
│   ├── pages/                    # 路由（中文根路径 + /en 英文路由）
│   ├── styles/                   # 全局样式与文章排版
│   └── consts.ts                 # 站点信息（名称、作者、链接）
├── docs/                         # 写作、内容管理与 CLI 文档
├── astro.config.mjs              # site / base 与集成配置
└── package.json
```

内容新建、frontmatter、标签、草稿和发布规则见 [docs/content-authoring.md](docs/content-authoring.md)，`pnpm content` 的命令与约定见 [docs/content-cli.md](docs/content-cli.md)，站点分析（GTM / GA4）的配置见 [docs/analytics.md](docs/analytics.md)。

快速开始：

```sh
pnpm content:sync
pnpm content moment add 今天把 content CLI 写完了 --tag engineering
pnpm content blog new
pnpm content blog publish <slug>
pnpm content link add https://astro.build --name Astro --tag engineering
pnpm content tag add seo --zh 搜索 --en SEO
```

## 部署

站点部署在 GitHub Pages 的项目子路径 `/snowiest/` 下，因此 `astro.config.mjs` 同时配置了：

```js
site: 'https://ezhana.github.io',
base: '/snowiest',
```

站内绝对路径统一通过 `withBase()`（`src/consts.ts`）拼接，保证资源与链接带上 `/snowiest` 前缀。

推送到 `main` 分支，或在 GitHub Actions 页面手动触发 **Deploy to GitHub Pages** 工作流即可发布。部署工作流用只读 deploy key 拉取私有内容仓库；内容仓库推送后通过 `SITE_DISPATCH_TOKEN` 触发部署（未配置时仍会由每日定时构建发布）。

## 许可

本站代码使用 [MIT](LICENSE) 许可；除另有说明外，原创文章内容使用 [CC BY-NC-SA 4.0](LICENSE-CONTENT) 许可。
