<div align="center">

<img src="./docs/images/readme-hero.jpg" alt="净弘AGI公众号工作台" width="100%" />

# 净弘AGI公众号工作台（开源本地版）

**与线上生产版同源 · 零登录 · 纯本地数据 · 任意 OpenAI 兼容 API（文本 + 图像独立配置）· 一键直推公众号草稿箱**

[![License: MIT](https://img.shields.io/badge/License-MIT-amber.svg)](./LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D20-green.svg)](https://nodejs.org/)
[![OpenAI Compatible](https://img.shields.io/badge/API-OpenAI%20Compatible-blue.svg)](#第二步配置-ai-模型文本--图像独立配置)

</div>

---

## 这是什么？

**净弘AGI公众号工作台（开源本地版）** 与线上生产版共享同一套前端交互、排版引擎、个人 IP 工作台、写作风格库、栏目配方、6 维改稿工作室与公众号发布流水线，唯一区别是**去除账号登录与云端计费，直接开放给你接入自己的 AI API Key 本地运行**。

你不需要注册任何账号，也不需要把草稿、素材和 API Key 交给第三方平台——所有文章、选题、写作风格、个人 IP 档案、本地图库与密钥全部保存在你自己的电脑或服务器上。

<p align="center">
  <img src="./docs/images/editor-overview.png" alt="净弘AGI公众号工作台编辑器整体界面" width="100%" />
</p>

---

## 核心特性（与线上生产版同步）

| 模块 | 核心能力 |
| --- | --- |
| **Editorial Paper & Ink 全新界面** | PC 端 4 组侧边导航（内容创作 / 精修发布 / 品牌资产 / 账号设置）+ 手机端 4 Tab 底部导航与手势抽屉，兼顾长文写作沉浸感与移动端极速出稿 |
| **AI 写作与 6 维改稿工作室** | 支持一句选题写全文、粘贴文案智能排版、参考文改写；内置 6 维精修指令（语感、开头、节奏、结构、流程图、收尾）与可复制的 AI 异常诊断信息 |
| **写作风格库 & 风格萃取器** | 贴入自己的历史样文或偏好，AI 剥离题材表象、萃取跨题材通用的「专属写作风格档案」（含文风画像、句段呼吸、开篇手法、反 AI 腔禁用词红线），写稿与改稿一键套用 |
| **栏目配方绑定** | 为不同公众号栏目绑定「写作风格 + 排版主题 + 个人 IP + 刊头/文末」，新建文章一键套用整套栏目规范 |
| **3 步可交付个人 IP 工作台** | 上传照片或描述虚拟形象 → 选择画风与品牌四色卡 → 自动生成高清「个人 IP 数字资产全景卡」；文章选定 IP 后自动联动品牌色、开篇名片、文末星标卡、正文双模式插图与 2.35:1 封面 |
| **快速排版 + 自由组件排版** | 20+ 套排版主题、6 种纸张纹理、暗黑模式预览、Mermaid 流程图自动转高清 PNG、10 类元素 53 种组件变体自由拖拽微调 |
| **发布流水线 & 草稿箱直推** | AI 一键生成标题 / 摘要 / 2.35:1 封面；支持富文本一键复制到公众号后台、HTML / Markdown / 长图 PNG 导出，以及绑定公众号 AppID/AppSecret 直推草稿箱 |
| **通用 OpenAI 兼容 API（BYOK）** | 文本（`/v1/chat/completions`）与图像（`/v1/images/generations` & `/images/edits`）独立配置或复用，内置 DeepSeek、火山引擎方舟、阿里云百炼、腾讯云混元、Google Gemini、OpenAI、Ollama 快捷模板，支持一键测试连通性 |

---

## 保姆级使用指南（5 步上手）

### 第一步：启动工作台（任选一种方式）

#### 方式 A：本地开发 / 日常使用（推荐）
要求本机已安装 [Node.js 20+](https://nodejs.org/)：

```bash
git clone https://github.com/Newdvn2025/jh-agi-wechat-workbench.git
cd jh-agi-wechat-workbench
npm install
npm run dev
```
启动后浏览器打开 `http://127.0.0.1:5173` 即可使用。

#### 方式 B：本地生产模式（适合常驻后台 / 局域网手机访问）
```bash
npm install
npm run build
npm start
```
默认监听 `http://127.0.0.1:3000`。如果想用手机在同一 Wi-Fi 下访问：
```bash
HOST=0.0.0.0 PORT=3000 npm start
```
然后手机浏览器打开 `http://<你电脑的局域网IP>:3000`。

#### 方式 C：Docker 一键部署（适合 NAS / 服务器）
```bash
docker compose up -d --build
```
访问 `http://localhost:3000`，所有图片与配置会持久化保存在 `./.paperroom-data` 目录。

---

### 第二步：配置 AI 模型（文本 + 图像独立配置）

1. 打开工作台后，点击左侧 **「AI 模型」**（手机端在 **「我的 → 配置 AI 模型」**）。
2. 在 **「AI 模型配置」** 页面中，你可以点击顶部的**快捷模板**一键填入，或手动填写任意 **OpenAI 兼容接口**：
   - **文本处理 API（`/v1/chat/completions`）**：填写 `Base URL`、`API Key` 和 `文本模型名称`。
   - **图像处理 API（`/v1/images/generations`）**：如果生图与文本用同一家服务商，保持勾选「复用上方文本 API」即可；如果用不同服务商（例如 DeepSeek 写稿 + OpenAI / 硅基流动生图），取消勾选并单独填写图像的 `Base URL`、`API Key` 和 `图像模型名称`。
3. 填好后可分别点击 **「测试文本连接」** 与 **「测试图像连接」** 验证连通性，最后点击 **「保存配置」**。

| 常见服务商 | 文本 Base URL | 推荐文本模型 | 图像模型建议 |
| --- | --- | --- | --- |
| **DeepSeek** | `https://api.deepseek.com/v1` | `deepseek-flash` / `deepseek-v4-pro` | 取消勾选复用，下拉选火山/百炼/Gemini 生图 |
| **火山引擎方舟** | `https://ark.cn-beijing.volces.com/api/v3` | `doubao-seed-2-1-pro-260915` | 复用文本凭据 / `doubao-seedream-5-5-261028` |
| **阿里云百炼（兼容模式）** | `https://dashscope.aliyuncs.com/compatible-mode/v1` | `qwen4-max` | 复用文本凭据 / `qwen-image-3.0-pro` |
| **腾讯云混元** | `https://api.hunyuan.cloud.tencent.com/v1` | `hy4` / `hunyuan-t1` | 取消勾选复用，下拉选火山/百炼/Gemini 生图 |
| **Google Gemini** | `https://generativelanguage.googleapis.com/v1beta/openai` | `gemini-3.5-flash` | 复用文本凭据 / `gemini-3-pro-image-preview` |
| **OpenAI 官方** | `https://api.openai.com/v1` | `gpt-6.2-sol` | 复用文本凭据 / `gpt-image-2.6-sunburst` |
| **Ollama 本机模型** | `http://127.0.0.1:11434/v1` | `qwen3:14b` | API Key 可留空 |

也支持通过 `.env` / `.env.local` 环境变量预配置，参考 [`.env.example`](./.env.example)。

---

### 第三步：沉淀个人 IP 与写作风格

1. **创建个人 IP**：进入 **「我的 IP → 创建个人 IP」**，按 3 步完成形象上传/描述、画风选择与品牌四色卡确认，可导出高清资产全景卡。
2. **萃取写作风格 & 绑定栏目**：进入 **「风格与栏目」**，粘贴 1–3 段你的代表作样文，一键萃取去 AI 味的个人写作风格，并绑定到常用栏目配方中。

---

### 第四步：写一篇文章并自动配图、排版

1. 进入 **「AI 创作」**，粘贴你的选题或草稿文案，可选挂接你的「写作风格」或「栏目配方」。
2. 在 **6 维改稿工作室** 中精修文章、自动生成 **Mermaid 流程图**，确认无误后进入排版与配图。
3. 选定你的个人 IP，系统会自动规划配图位置（`实操小剧场` / `干货指点图`），一键生图并落位到文章对应段落。
4. 完成后点击 **「复制到公众号」** 直接粘贴到微信公众号后台，或进入 **「发布与推送」** 生成标题、摘要和封面。

---

### 第五步（可选）：绑定微信公众号草稿箱

如果你希望不复制粘贴、直接一键推送到公众号草稿箱：
1. 进入 **「公众号绑定」**。
2. 登录 [微信开发者平台](https://developers.weixin.qq.com/)，选择你的公众号进入开发配置，获取 `AppID` 与 `AppSecret`（IP 白名单也在该网站内配置）。
3. 将运行本工作台的机器**公网出口 IP** 加入公众号的「IP 白名单」（如果不确定公网出口 IP，可先保存凭据后点击「测试公众号连接」，微信报错会直接返回当前出口 IP）。
4. 测试通过后即可在 **「发布与推送」** 一键直推草稿箱。

---

## 隐私与安全说明

- **无账号、无云端上传**：草稿、选题、风格库与本地设置仅保存在你本机的浏览器与 `.paperroom-data/` 目录中。
- **密钥不回传前端**：你在「AI 模型配置」和「公众号绑定」填写的密钥仅保存在本机服务端配置文件中（权限 `0600`），接口仅向前端返回脱敏状态。
- **Git 安全**：`.env`、`.env.local` 与 `.paperroom-data/` 均已加入 `.gitignore`，不会误提交任何个人密钥。

## 常见问题（FAQ）

- **Q：我的生图接口不支持 `/images/edits` 怎么办？**  
  A：系统在带参考图生图时会优先尝试 `/images/edits`，若上游返回不支持（400/404/405/501 等），会自动无缝回退到 `/images/generations`。
- **Q：生图接口返回的是图片 URL 而不是 Base64 怎么办？**  
  A：后端会自动兼容处理：遇到 `url` 时会自动下载并转存到本机 `.paperroom-data/assets/`，不会因为外链过期而裂图。
- **Q：只想用文本排版，不想配生图模型可以吗？**  
  A：可以。图像模型名称留空即可正常使用全部 AI 写作、风格萃取、6 维改稿、Mermaid 流程图与样式主题功能。

## License

[MIT](./LICENSE)
