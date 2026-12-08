# 赛博净弘自媒体工作台

这是面向公众号创作者的本地工作台，支持选题写作、文章排版、IP 配图和草稿推送。工作流参考公开页面：[快速排版](https://moyufang.cn/editor)、[自由排版](https://moyufang.cn/component-editor)、[模板库](https://moyufang.cn/templates)、[IP 广场](https://moyufang.cn/ip-plaza)。界面、文章样式、组件和角色素材为本项目独立制作。

## 本地运行

需要 Node.js 20 或更新版本。如果当前预览已启动，可以直接打开 [赛博净弘自媒体工作台](http://127.0.0.1:4268/editor)。

```sh
npm ci
npm run dev -- --port 4268
```

`npm run build` 生成 `dist/`。静态托管需要将前端页面路由回退到 `index.html`。AI 和推送接口由本机服务提供。

## 工作台

手机底部导航为「选题」「创作」「我的」。在选题页切换「待写选题」和「我的选题库」。在「我的」进入文章、栏目预设、IP 和设置。文章进入公众号草稿箱后显示「已推送」，实际发布后可手动标记「已发布」并填写文章链接。

## 功能

| 模块 | 已实现 |
| --- | --- |
| 快速排版 | 粘贴原文后可用 AI 整理为 Markdown，核对结果后套主题新建草稿；支持实时预览、富文本导入、插图、字号行距及手机、宽屏与长图预览 |
| 自由排版 | 从 Markdown 拆成组件，支持素材搜索、编辑、拖拽、撤销和重做；可给单个章节、标题或引用挑选不同样式 |
| 模板库 | 20 套快速样式与 6 套成品模板，支持真实排版预览；10 类元素共 53 个变体，搭配 22 套配色或自定义色。快速与自由排版都可原地切换整篇主题 |
| 我的 IP | 真人或虚拟形象建档、九宫格头像选型、视觉规则与角色一致性确认、公众号首发素材、离线总览及资产包 |
| 发布流水线 | AI 整理或改稿、排版、配图与文末，生成标题 / 摘要 / 封面后推送公众号草稿箱；保留富文本复制与 HTML / Markdown / PNG 导出 |

草稿、收藏、模板、自定义 IP 和创作方案都保存在当前浏览器。网页链接导入依赖来源允许跨站读取。文件导入覆盖 Markdown、TXT 和 HTML。外部图片在导出长图前需要能够读取，也可以重新上传。浏览器已验证富文本剪贴板写入，公众号后台及微信实机效果待实际账号验收。深色预览在独立窗口运行开源算法，复制沿用公众号正文默认字体并给窄屏上的长链接、表格和代码加换行设置。

## IP 与配图演示

打开 [排版教程演示](http://127.0.0.1:4268/ip-plaza?demo=1)。先看「IP 设定」，再切到「刊头与文末」预览样式，或打开「配图方案」查看开篇、三个关键章节和文末共五个画面的放置位置、用途和提示词。「创建演示草稿」会打开一份可修改的新文章。

自己的文章可以从编辑器进入「IP 与配图」。角色设定保存名称、简介、外观、锚点、画风和避免项。生成提示词时先选择开篇、章节或文末，再让配图围绕文章的关键动作。可逐张复制或整组下载 Markdown 清单。配图标记只在工作台预览里出现。

演示沿用原创角色邮差小岚。自己的 IP 从「我的 IP → 新建 IP」进入两步式资产工作台。第一步设置头像、画风、品牌色和开篇名片。第二步预览配图画法、生成或重绘画板，并在底部预览星标收尾。选择「大角色星标海报」并点「AI 生成整张星标海报」，会以个人 IP 和模板示例为参考生成一张完整文末图。最后一次确认整套保存，后续文章可沿用，也可在「文章文末」单独重绘。

## AI 写作、排版与配图

正文配图按 article-illustration 的六类规则安排。一张画板预览类比图、结构图、流程图、对比图和时间线图。遇到要展示真实界面的位置，可以上传原始或已标注的截图。确认后，使用同一个 IP 配图时会按段落匹配类型并沿用已确认的画法。

从「AI 模式」进入。自己的原文由模型标记 Markdown 位置，应用时由程序把标记插回原有文字。也可以从参考文章提炼写作方向、另写一篇，或从自己的选题起稿。也可明确填写修改要求，让 AI 按要求修改。创作和改稿模式都能编辑初稿。确认内容后选择主题、检查预览，再进入配图。

配图可用普通配图或个人 IP。先生成开篇、关键章节和文末的配图方案，再逐张生图；生图成功即保存到本地配图库。点击「保存并插入」把待用图添加到实际正文，可从「发布流水线 → 本地配图库」找回、下载和复用。个人 IP 配图会带上头像或原始参考以及可用的三视图。角色的衣服和道具随文章情境调整。

打开「我的 → 设置 → 模型设置」，粘贴百炼按量付费通用 API Key，再点「验证并保存」。工作台默认使用北京公共接入地址，文字用 `qwen4-max`，普通配图用 `qwen-image-3.0`，头像、三视图和带参考图的配图用 `qwen-image-3.0-pro`，共用同一把 Key。其他地域的 Key 可在「高级设置」选择原地域，使用专属接入时才需要填写业务空间 ID。保存前会验证文字连接，验证失败会显示百炼返回的状态。配置留在本机服务端，移除后恢复环境配置。`npm run dev` 和 `npm run preview` 都提供接口，备用环境配置见 `.env.example`。

本机测试可在 `.env.local` 按 `.env.example` 配置 Magpie。工作台的文字与生图请求会优先使用已配置的 Magpie 模型。

## 推送公众号草稿

1. 在拥有固定出口 IP 的机器运行工作台。在公众号开发设置中将该**出口** IP 加入白名单。在该服务器运行的工作台打开「设置 → 密钥设置」，填写 AppID 和 AppSecret。也可通过服务器环境变量 `PAPERROOM_WECHAT_APP_ID` 和 `PAPERROOM_WECHAT_APP_SECRET` 配置。运行 `npm ci`、`npm run build`，再用 `npm run preview -- --port 4268` 私有启动。服务默认监听回环地址，可通过 SSH 隧道访问。如需公网部署，请在受认证的服务层接入草稿接口。
2. 在「发布流水线」为文末选择作者简介、关注、星标、寄语、宽图或留空。可手写、请 AI 推荐文案，也可上传图片或选用配图库。
3. 在发布页点「AI 生成标题、摘要和封面」，或分别生成并手动修改。封面可以替换为本地图片。「将推送的正文」就是提交草稿所用的内联 HTML；流程图统一生成 PNG。检查内容后点「推送到公众号草稿箱」。
4. 可先在发布页测试账号及出口 IP。草稿创建后会读回标题、摘要和正文。微信如改写样式，界面会提示在后台核对。相同内容的重试复用草稿；结果不确定时先到草稿箱检查。

本地图片和推送记录在 `.paperroom-data/`，可以用 `PAPERROOM_DATA_DIR` 指定持久化目录。迁移部署时保留该目录；草稿文字与样式仍保存在当前浏览器。跨浏览器或切换访问地址前，可导出 HTML 保存带图正文。已生成但从未写入旧版草稿的数据无法从新图库还原。

正文中可直接使用 Mermaid 的 `flowchart` 或 `graph` 围栏。预览、HTML、长图和草稿推送复用静态图；如果语法错误，正文预览会提示，推送会等待修正。

## 纸张背景

快速排版的「配色与样式」和自由排版的「整篇排版」都可以换纸，支持素纸、棉纸、细砂纸、点阵纸、方格纸和横纹信笺。纸张的底色随主题配色走，纹理会保存到草稿并随 HTML 和长图导出。复制到公众号时，实际呈现取决于公众号编辑器保留的样式。

## 方案参考

- [WeMD 主题库](https://github.com/tenngoxars/WeMD/tree/main/templates) 与 [主题设计指南](https://wemd.app/docs/guides/create-theme) 用于参考整篇主题、图文和各层级样式。
- 微信公众平台的 [文章结构规范](https://github.com/wechatjs/verify-article-structure-spec/blob/main/verify_article_structure.md) 用于适配窄屏和优化富文本复制。深色预览使用 [mp-darkmode](https://github.com/wechatjs/mp-darkmode) 1.2.2。
- [少数派](https://sspai.com/post/56879) 的作者介绍与定位、[BranD 的好奇心](https://www.sohu.com/a/722908012_611151) 的可读星标步骤，以及 [Markdown-to-WeChat](https://github.com/leapx-ai/Markdown-to-WeChat) 的文末引导入口，作为工作台原创刊头和文末卡片的参考。
- [Punk微排](https://weipai.iamadrianpunk.com/) 的配色、IP 提色及章节联动。
- [Markdown Nice](https://product.mdnice.com/themes/) 与 [Doocs MD](https://github.com/doocs/md) 的整篇主题与样式扩展。
- [wechat-publish](https://github.com/leebooe/wechat-publish) 的元素级样式覆盖及 [Markdown-to-WeChat](https://github.com/leapx-ai/Markdown-to-WeChat) 的内联渲染和富文本导出。
- [Wechat Format](https://github.com/lyricat/wechat-format) 的公众号 HTML 转换，以及本项目已在用的 [Turndown](https://github.com/mixmark-io/turndown) HTML 转 Markdown。

## 调整入口

- `src/catalog.js` 保存示例文章、模板、素材与角色信息，新增配色数据在 `src/extra-palettes.js`。
- `src/document.js` 实现文档转换、排版、图片处理及导出。
- `src/appearance.js` 和 `src/typography.js` 定义配色角色、元素样式和文章渲染。
- `src/ui.js` 和 `src/style-ui.js` 定义界面结构。`src/styles.css`、`src/gallery.css` 和 `src/studio.css` 分别控制工作台、图库和弹窗的视觉与响应式布局。
- `src/ip-studio*.js`、`src/ip-prompts.js` 和 `src/ip-placements.js` 实现 IP 工作台、教程、刊头页尾与配图提示词。
- `src/wechat-article.js` 和 `src/wechat-preview.js` 实现公众号复制适配与深色预览。
- `src/format-ui.js` 和 `server/format.js` 实现粘贴整理流程与模型调用。
- `src/main.js` 实现草稿、编辑器、模板库、IP 广场的交互。
- `public/images/` 保存用内置 ImageGen 生成的海岸示例及六角色图集。海岸图的提示方向是柔光、低饱和胶片风格的岩石海岸；角色图的提示方向是六个独立场景、柔和布光的哑光潮玩。

当前状态为本地可试用。下一步用实际公众号稿件、账号和模型验证发布效果。
