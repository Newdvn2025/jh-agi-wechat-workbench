# 纸间排版（Paperroom）· 开源本地自媒体工作台

一款**无需登录、零云端依赖、可完全运行在自己电脑上的微信公众号创作与排版工作台**。  
支持接入任意 **OpenAI 兼容接口（Base URL + API Key + Model）**，文本与图像模型可独立配置，一键完成「选题/文案 → AI 排版（含 Mermaid 流程图）→ 个人 IP 配图落位 → 公众号草稿箱推送」。

## 核心特性

- **纯本地部署，无需账号登录**：所有文章草稿、选题、个人 IP 档案与 API 密钥均保存在你自己的电脑（`.paperroom-data/` 与浏览器本地存储），不上传任何第三方服务器。
- **任意 OpenAI 兼容 API（文本 + 图像独立配置）**：
  - 文本处理（`/v1/chat/completions`）：支持 OpenAI、DeepSeek、硅基流动 SiliconFlow、阿里云百炼兼容模式、OpenRouter、NewAPI/OneAPI、本机 Ollama / LM Studio 等。
  - 图像处理（`/v1/images/generations` & `/v1/images/edits`）：可复用文本 API 凭据，也可单独填写图像服务的 Base URL、API Key 与模型名（同时兼容返回 `b64_json` 与 `url`）。
- **手机端优先 + PC 端自由精排**：
  - 粘贴文案或选题 → 输入一条指令（或留空直接排版）→ 自动生成规范公众号 Markdown 与 Mermaid 纵向流程图。
  - 内置多套精美公众号排版主题与暗黑模式预览，一键复制到微信公众号后台。
- **个人 IP 资产与配图工作流**：
  - 4 步创建专属 IP 数字资产全景卡（支持高清 PNG 导出）、自动推荐品牌四色卡、开篇名片与文末关注卡。
  - 按段落语义自动规划配图位置并生成插图直接落位，支持一键生成公众号封面。
- **可选：直推微信公众号草稿箱**：在「设置 → 公众号草稿箱」填入自己的 AppID 与 AppSecret（并将当前机器的公网出口 IP 加入公众号白名单），即可一键推送草稿。

## 快速开始（1 分钟跑起来）

### 环境要求
- Node.js `>= 20`

### 方式一：开发模式（推荐日常本机使用）

```bash
git clone <你的仓库地址>
cd 纸间排版
npm install
npm run dev
```

浏览器打开 `http://127.0.0.1:5173` 即可使用，无需注册登录。

### 方式二：本地生产模式（适合常驻后台 / NAS / 局域网部署）

```bash
npm install
npm run build
npm start
```

默认监听 `http://127.0.0.1:3000`。如需允许手机或局域网其他设备访问，可指定监听地址：

```bash
HOST=0.0.0.0 PORT=3000 npm start
```

## 配置 AI 模型（OpenAI 兼容接口）

启动后，点击页面中的 **「设置 → 模型设置」**，直接填写即可（也支持点击内置快捷模板一键填入 Base URL）：

| 服务商 | 文本 Base URL | 推荐文本模型 | 图像 Base URL / 模型 |
| --- | --- | --- | --- |
| **OpenAI 官方** | `https://api.openai.com/v1` | `gpt-4.1-mini` | 复用文本凭据 / `gpt-image-1` |
| **DeepSeek** | `https://api.deepseek.com/v1` | `deepseek-chat` | 取消勾选复用，单独填写生图服务 |
| **硅基流动 SiliconFlow** | `https://api.siliconflow.cn/v1` | `Qwen/Qwen2.5-72B-Instruct` | 复用文本凭据 / `Kwai-Kolors/Kolors` |
| **阿里云百炼（兼容）** | `https://dashscope.aliyuncs.com/compatible-mode/v1` | `qwen-max` | 复用文本凭据 / `qwen-image-plus` |
| **OpenRouter** | `https://openrouter.ai/api/v1` | `openai/gpt-4.1-mini` | 单独填写生图服务 |
| **Ollama 本机模型** | `http://127.0.0.1:11434/v1` | `qwen2.5:14b` | API Key 可留空 |

> 也可以复制 `.env.example` 为 `.env.local` 通过环境变量预设配置，详见 [`.env.example`](./.env.example)。

## 隐私与安全说明

- 本仓库不包含任何硬编码 API Key、账号系统或云端埋点。
- 你在网页端填写的 API Key 与公众号 AppSecret 仅写入本机 `.paperroom-data/` 目录（文件权限 `0600`），该目录及 `.env` / `.env.local` 均已加入 `.gitignore`，不会被提交到 Git。

## License

[MIT](./LICENSE)
