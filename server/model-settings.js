import { readFile, mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { destination, isLocalOrLanHost, json, readRequest } from './format.js';

export const PROVIDER_PRESETS = [
  {
    id: 'deepseek',
    label: 'DeepSeek',
    textBaseUrl: 'https://api.deepseek.com/v1',
    textModel: 'deepseek-flash',
    imageBaseUrl: '',
    imageModel: '',
    textModels: [
      { id: 'deepseek-flash', badge: '★ 推荐 · V4.1 Flash（最新主力）', note: '官方最新 DeepSeek-V4.1-Flash：支持快/慢思考与原生识图、1M 上下文，中文语感自然、去 AI 味强，日常 80% 公众号成稿首选。', recommended: true },
      { id: 'deepseek-v4-pro', badge: 'V4 Pro · 顶级深度长文', note: '官方旗舰 DeepSeek-V4-Pro：1M 上下文与顶级深度推理，适合行业分析、观点拆解与高密度干货长文。' },
    ],
    imageModels: [],
  },
  {
    id: 'volcengine',
    label: '火山引擎方舟',
    textBaseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
    textModel: 'doubao-seed-2-1-pro-260915',
    imageBaseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
    imageModel: 'doubao-seedream-5-5-261028',
    textModels: [
      { id: 'doubao-seed-2-1-pro-260915', badge: '★ 推荐 · Seed 2.1 Pro 旗舰', note: '1M 超长上下文与多模态深度思考旗舰，中文网感好、节奏流畅，适合爆款图文与深度专栏。', recommended: true },
      { id: 'doubao-seed-evolving', badge: '持续进化版 · 抗幻觉强', note: '方舟高频迭代旗舰（1M 上下文），抗幻觉与长程任务执行强，适合复杂资料整合与复盘长文。' },
      { id: 'doubao-seed-2-1-lite-260915', badge: 'Seed 2.1 Lite · 高性价比', note: '1M 上下文兼顾速度与成本，适合高频日更、文章润色与常规改稿。' },
      { id: 'doubao-seed-2-1-turbo-260628', badge: 'Seed 2.1 Turbo · 极速响应', note: '256K 上下文、生成极快，适合快速 Markdown 整理、标题摘要与配图方案规划。' },
      { id: 'deepseek-v4.1-flash', badge: '方舟托管 DeepSeek V4.1', note: '在火山方舟内直接调用 DeepSeek-V4.1-Flash，免单独开号，长文文笔自然。' },
    ],
    imageModels: [
      { id: 'doubao-seedream-5-5-261028', badge: '★ 推荐 · Seedream 5.5 旗舰', note: '官方最新 5.5 旗舰：多图融合、真实质感与中文小字渲染最强，公众号封面与 IP 插图首选。', recommended: true },
      { id: 'doubao-seedream-5-0-pro-260628', badge: 'Seedream 5.0 Pro · 精准编辑', note: '专业版，构图稳健、参考图编辑精准，适合个人 IP 角色一致性插画。' },
      { id: 'doubao-seedream-5-0-flash-260915', badge: 'Seedream 5.0 Flash · 极速省钱', note: '兼顾速度与成本的快速出图模型，适合文章多张正文插图批量生成。' },
      { id: 'doubao-seedream-4-5-251128', badge: 'Seedream 4.5 · 多图排版强', note: '文生图/图生图与视觉排版能力均衡，适合信息看板图与图文海报。' },
      { id: 'doubao-seedream-4-0-250828', badge: 'Seedream 4.0 · 经典 4K 高清', note: '经典高清模型，画风稳定可控，适合专栏头图与背景视觉。' },
    ],
  },
  {
    id: 'dashscope',
    label: '阿里云百炼',
    textBaseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    textModel: 'qwen4-max',
    imageBaseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    imageModel: 'qwen-image-3.0-pro',
    textModels: [
      { id: 'qwen4-max', badge: '★ 推荐 · Qwen4 旗舰（最新）', note: '通义最新一代旗舰，支持深度思考与原生多模态识图，中文长文写作、6 维精修与 IP 照片分析最强。', recommended: true },
      { id: 'qwen3.8-max', badge: 'Qwen3.8 Max · 高阶长文', note: '面向复杂任务的高阶 Max 模型，结构严谨、细节扎实，适合深度专栏与方法论拆解。' },
      { id: 'qwen3.7-plus', badge: 'Qwen3.7 Plus · 均衡主力', note: '性能、速度与价格最均衡的 Plus 主力，适合高频日更与文章润色。' },
      { id: 'qwen3.8-flash', badge: 'Qwen3.8 Flash · 极致速度低价', note: '追求极致速度与低成本，适合快速 Markdown 整理、标题摘要与配图规划。' },
      { id: 'qwen-long', badge: 'Qwen Long · 超长资料萃取', note: '专为超长文档与多篇样文导入设计，适合长文洗稿与跨题材写作风格萃取。' },
    ],
    imageModels: [
      { id: 'qwen-image-3.0-pro', badge: '★ 推荐 · 通义生图 3.0 Pro', note: '最高 2048×2048 高清，复杂图文指令与中文文字渲染极强，公众号封面与 IP 插图首选。', recommended: true },
      { id: 'qwen-image-3.0', badge: '通义生图 3.0 · 标准主力', note: '出图稳定、单张性价比高，适合日常文章多张正文插图批量生成。' },
      { id: 'wan2.7-image-pro', badge: '万相 2.7 Pro · 光影海报旗舰', note: '万相最新专业版，光影与构图精致，适合 2.35:1 宽幅封面与品牌海报。' },
      { id: 'wan2.7-image', badge: '万相 2.7 · 标准均衡', note: '速度与画质兼得，适合高频图文配图与风格化插画。' },
      { id: 'qwen-image-2.0-pro', badge: '通义生图 2.0 Pro · 经典稳定', note: '前代主力稳定版，手绘与扁平风格还原度稳，适合常规配图。' },
    ],
  },
  {
    id: 'tencent',
    label: '腾讯云混元',
    textBaseUrl: 'https://api.hunyuan.cloud.tencent.com/v1',
    textModel: 'hy4',
    imageBaseUrl: '',
    imageModel: '',
    textModels: [
      { id: 'hy4', badge: '★ 推荐 · 混元 4 旗舰（最新）', note: '新一代混元 4 主力旗舰（最高 1M 上下文），中文语感天然贴合微信生态阅读习惯，长文成稿首选。', recommended: true },
      { id: 'hy4-flash', badge: '混元 4 Flash · 极速高性价比', note: '响应快、成本低，适合日常公众号日更、Markdown 整理与润色改稿。' },
      { id: 'hunyuan-t1', badge: '混元 T1 · 正式版深度思考', note: '强推理混合架构且解码极快，适合深度观察、观点评论与复杂结构拆解。' },
      { id: 'hunyuan-turbos-latest', badge: 'TurboS · 经典快思考旗舰', note: '长短思维链自适应融合，稳定流畅，适合资讯解读与常规专栏。' },
      { id: 'hunyuan-vision-1.5-instruct', badge: '混元视觉 1.5 · 图文多模态', note: '支持图像识别、分析推理与 OCR，适合上传照片提取个人 IP 外观特征。' },
    ],
    imageModels: [],
  },
  {
    id: 'gemini',
    label: 'Google Gemini',
    textBaseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    textModel: 'gemini-3.5-flash',
    imageBaseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    imageModel: 'gemini-3-pro-image-preview',
    textModels: [
      { id: 'gemini-3.5-flash', badge: '★ 推荐 · Gemini 3.5 Flash', note: '官方最新极速思考主力，多模态识图准、长文逻辑稳，日常写作与参考图分析体验最佳。', recommended: true },
      { id: 'gemini-3-flash', badge: 'Gemini 3 Flash · 均衡思考', note: '内置思考推理能力，兼顾文笔与响应速度，适合公众号成稿与 6 维改稿。' },
      { id: 'gemini-3.1-flash-lite', badge: 'Gemini 3.1 Flash Lite · 极致省钱', note: '轻量快速推理版本，成本极低，适合高频排版整理、摘要与配图规划。' },
      { id: 'gemini-2.5-pro', badge: 'Gemini 2.5 Pro · 深度长文', note: '经典深度推理与超长上下文旗舰，适合重磅专题与跨题材写作风格萃取。' },
      { id: 'gemini-2.5-flash', badge: 'Gemini 2.5 Flash · 经典稳定', note: '输出格式极稳，适合常规写作与 Mermaid 流程图生成。' },
    ],
    imageModels: [
      { id: 'gemini-3-pro-image-preview', badge: '★ 推荐 · Gemini 3 Pro 原生生图', note: 'OpenAI 兼容接口直出，画质细腻、构图高级且文字与指令遵循极强，精品封面与 IP 插图首选。', recommended: true },
      { id: 'gemini-2.5-flash-image', badge: 'Gemini 2.5 Flash 原生生图', note: '出图快、性价比高，适合日常文章多张正文插图批量生成。' },
    ],
  },
  {
    id: 'openai',
    label: 'OpenAI 官方',
    textBaseUrl: 'https://api.openai.com/v1',
    textModel: 'gpt-6.2-sol',
    imageBaseUrl: 'https://api.openai.com/v1',
    imageModel: 'gpt-image-2.6-sunburst',
    textModels: [
      { id: 'gpt-6.2-sol', badge: '★ 推荐 · GPT-6.2 Sol 均衡旗舰', note: '高智能与成本的最佳平衡，遵循指令精准，适合日常公众号成稿、改稿与全流程创作。', recommended: true },
      { id: 'gpt-6.3-astra', badge: 'GPT-6.3 Astra · 顶级旗舰', note: 'OpenAI 顶级前沿模型，复杂推理与长文掌控力最强，适合深度专题与高难度 6 维精修。' },
      { id: 'gpt-6.1-terra', badge: 'GPT-6.1 Terra · 极速多模态', note: '快速高效、视觉理解与自然流畅表达出众，适合参考图分析与高频日更。' },
      { id: 'o4-mini', badge: 'o4-mini · 高效推理', note: '擅长结构化论证、方法论梳理与硬核干货拆解。' },
      { id: 'gpt-4o', badge: 'GPT-4o · 经典多模态', note: '经典多模态主力，兼容性成熟，适合常规图文整理。' },
    ],
    imageModels: [
      { id: 'gpt-image-2.6-sunburst', badge: '★ 推荐 · GPT-Image 2.6 Sunburst', note: 'OpenAI 最新旗舰生图，预渲染布局规划、文字渲染与多模态编辑精度最高。', recommended: true },
      { id: 'gpt-image-2.6-flare', badge: 'GPT-Image 2.6 Flare · 极速生图', note: '极速生成版本，适合快速试稿与批量正文插图。' },
      { id: 'gpt-image-2', badge: 'GPT-Image 2 · 标准通用', note: '稳定均衡的 2 代标准生图模型，适合日常封面与 IP 配图。' },
    ],
  },
  {
    id: 'ollama',
    label: 'Ollama 本机',
    textBaseUrl: 'http://127.0.0.1:11434/v1',
    textModel: 'qwen3:14b',
    imageBaseUrl: '',
    imageModel: '',
    textModels: [
      { id: 'qwen3:14b', badge: '★ 推荐 · Qwen3 14B 本机主力', note: '16G+ 显存/内存流畅运行，中文写作与排版质量均衡。', recommended: true },
      { id: 'qwen3:8b', badge: 'Qwen3 8B · 轻薄本友好', note: '8G 内存可流畅运行，适合快速排版与摘要整理。' },
      { id: 'deepseek-r1:14b', badge: '本机推理 · 逻辑拆解', note: '本地离线思考模型，适合观点分析与提纲梳理。' },
      { id: 'qwen2.5:14b', badge: '经典中文 · 稳定输出', note: '经典开源中文主力，指令遵循稳定。' },
      { id: 'gemma3:12b', badge: 'Google 开源 · 轻量多语', note: '排版结构工整，适合双语与资讯类内容整理。' },
    ],
    imageModels: [],
  },
];

const settingsPath = join(homedir(), '.config', 'paperroom', 'paperroom-model-settings.json');

function bail(message, status = 400) {
  throw Object.assign(new Error(message), { status });
}

function normalizeKey(input) {
  if (input === undefined || input === null) return '';
  if (typeof input !== 'string') bail('请粘贴 API Key 的文本。');
  let key = input.replace(/[\u200b-\u200d\ufeff]/g, '').trim();
  key = key.replace(/^(?:authorization:\s*)?bearer\s+/i, '').trim();
  if (/^(?:"[^"]*"|'[^']*'|“[^”]*”|‘[^’]*’)$/.test(key)) key = key.slice(1, -1).trim();
  if (key && !/^[\x21-\x7e]+$/.test(key)) bail('API Key 中包含空格、换行或非英文字符，请重新复制。');
  return key;
}

function normalizeBaseUrl(input, label) {
  const value = typeof input === 'string' ? input.trim().replace(/\/+$/, '') : '';
  if (!value) return '';
  const checked = destination(value, '/chat/completions');
  if (!checked) bail(`${label} 格式无效，请填写以 https://（或本机/局域网 http://）开头的 Base URL。`);
  return value;
}

function normalizeModel(input) {
  return typeof input === 'string' ? input.trim().slice(0, 120) : '';
}

function maskKey(key) {
  if (!key) return '';
  if (key.length <= 8) return '••••';
  return key.slice(0, 4) + '…' + key.slice(-4);
}

export function modelSettings(env, { path = settingsPath, fetcher = fetch } = {}) {
  const defaultTextBase = (env.OPENAI_TEXT_BASE_URL || env.OPENAI_BASE_URL || env.PAPERROOM_AI_BASE_URL || 'https://api.openai.com/v1').trim();
  const defaultTextKey = (env.OPENAI_TEXT_API_KEY || env.OPENAI_API_KEY || env.PAPERROOM_AI_API_KEY || '').trim();
  const defaultTextModel = (env.OPENAI_TEXT_MODEL || env.PAPERROOM_AI_MODEL || 'deepseek-flash').trim();
  const defaultImageBase = (env.OPENAI_IMAGE_BASE_URL || env.PAPERROOM_AI_IMAGE_BASE_URL || '').trim();
  const defaultImageKey = (env.OPENAI_IMAGE_API_KEY || env.PAPERROOM_AI_IMAGE_API_KEY || '').trim();
  const defaultImageModel = (env.OPENAI_IMAGE_MODEL || env.PAPERROOM_AI_IMAGE_MODEL || 'qwen-image-3.0-pro').trim();

  const defaults = {
    text: { baseUrl: defaultTextBase, apiKey: defaultTextKey, model: defaultTextModel },
    image: {
      useTextAuth: !defaultImageBase && !defaultImageKey,
      baseUrl: defaultImageBase,
      apiKey: defaultImageKey,
      model: defaultImageModel,
    },
  };

  async function load() {
    try {
      const parsed = JSON.parse(await readFile(path, 'utf8'));
      if (parsed && typeof parsed === 'object' && parsed.text) return parsed;
      return null;
    } catch (error) {
      if (error.code === 'ENOENT') return null;
      throw error;
    }
  }

  function resolve(saved) {
    const active = saved || defaults;
    const textBase = active.text?.baseUrl || defaults.text.baseUrl;
    const textKey = active.text?.apiKey ?? defaults.text.apiKey;
    const textModel = active.text?.model || defaults.text.model;
    const useTextAuth = active.image?.useTextAuth !== false;
    const imageBase = useTextAuth ? textBase : (active.image?.baseUrl || '');
    const imageKey = useTextAuth ? textKey : (active.image?.apiKey || '');
    const imageModel = active.image?.model || '';
    return {
      text: { base: textBase, key: textKey, model: textModel },
      image: { base: imageBase, key: imageKey, model: imageModel },
    };
  }

  function describe(saved) {
    const resolved = resolve(saved);
    const active = saved || defaults;
    const textUrl = destination(resolved.text.base, '/chat/completions');
    const imageUrl = destination(resolved.image.base, '/images/generations');
    return {
      saved: Boolean(saved),
      textConfigured: Boolean(textUrl && resolved.text.model && (resolved.text.key || isLocalOrLanHost(textUrl.hostname))),
      imageConfigured: Boolean(imageUrl && resolved.image.model && (resolved.image.key || isLocalOrLanHost(imageUrl.hostname))),
      text: {
        baseUrl: active.text?.baseUrl || defaults.text.baseUrl,
        model: active.text?.model || defaults.text.model,
        hasKey: Boolean(active.text?.apiKey),
        keyHint: maskKey(active.text?.apiKey || ''),
      },
      image: {
        useTextAuth: active.image?.useTextAuth !== false,
        baseUrl: active.image?.baseUrl || '',
        model: active.image?.model ?? defaults.image.model,
        hasKey: Boolean(active.image?.apiKey),
        keyHint: maskKey(active.image?.apiKey || ''),
      },
      presets: PROVIDER_PRESETS,
    };
  }

  function buildConfig(input, saved) {
    const prev = saved || defaults;
    const textBaseUrl = normalizeBaseUrl(input.text?.baseUrl ?? prev.text.baseUrl, '文本 API Base URL');
    const textModel = normalizeModel(input.text?.model ?? prev.text.model);
    const typedTextKey = normalizeKey(input.text?.apiKey);
    const textApiKey = input.text?.clearKey ? '' : (typedTextKey || prev.text.apiKey || '');
    if (!textBaseUrl) bail('请填写文本 API 的 Base URL（如 https://api.openai.com/v1）。');
    if (!textModel) bail('请填写文本模型名称（如 gpt-4.1-mini、deepseek-chat）。');

    const useTextAuth = input.image?.useTextAuth !== false;
    const imageBaseUrl = useTextAuth ? '' : normalizeBaseUrl(input.image?.baseUrl ?? prev.image.baseUrl, '图像 API Base URL');
    const typedImageKey = normalizeKey(input.image?.apiKey);
    const imageApiKey = useTextAuth ? '' : (input.image?.clearKey ? '' : (typedImageKey || prev.image.apiKey || ''));
    const imageModel = normalizeModel(input.image?.model ?? prev.image.model);

    return {
      text: { baseUrl: textBaseUrl, apiKey: textApiKey, model: textModel },
      image: { useTextAuth, baseUrl: imageBaseUrl, apiKey: imageApiKey, model: imageModel },
    };
  }

  async function save(config) {
    const temporary = path + '.' + randomUUID() + '.tmp';
    await mkdir(dirname(path), { recursive: true, mode: 0o700 });
    try {
      await writeFile(temporary, JSON.stringify(config, null, 2), { mode: 0o600, flag: 'wx' });
      await rename(temporary, path);
    } finally {
      await rm(temporary, { force: true });
    }
  }

  async function testText(config) {
    const { base, key, model } = config.text;
    const url = destination(base, '/chat/completions');
    if (!url || !model) bail('请先填写完整的文本 Base URL 和模型名称。');
    if (!key && !isLocalOrLanHost(url.hostname)) bail('请先填写文本 API Key（仅本机/局域网模型允许留空）。');
    let response;
    try {
      response = await fetcher(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(key ? { authorization: 'Bearer ' + key } : {}) },
        body: JSON.stringify({ model, messages: [{ role: 'user', content: 'Reply OK.' }], max_tokens: 16 }),
        redirect: 'error',
        signal: AbortSignal.timeout(18000),
      });
    } catch {
      bail('连接文本 API 失败或超时，请检查 Base URL 与网络连通性。', 502);
    }
    if (!response.ok) await response.body?.cancel();
    if (response.status === 401) bail('文本 API 返回 401：API Key 无效或已过期。', 422);
    if (response.status === 403 || response.status === 404) bail(`文本 API 返回 ${response.status}：请检查 Base URL（是否需要 /v1）及模型名「${model}」是否可用。`, 422);
    if (response.status === 429) bail('文本 API 返回 429：请求过于频繁或账户余额不足。', 429);
    if (!response.ok) bail(`文本 API 返回 HTTP ${response.status}，请检查接口配置。`, 502);
    const result = await response.json().catch(() => null);
    if (!result?.choices?.[0]?.message?.content?.trim()) bail('文本 API 已响应，但未返回标准 OpenAI choices 内容。', 502);
  }

  async function testImage(config) {
    const { base, key, model } = config.image;
    const url = destination(base, '/images/generations');
    if (!url || !model) bail('请先填写图像 Base URL（或勾选复用文本 API）和图像模型名称。');
    if (!key && !isLocalOrLanHost(url.hostname)) bail('请先填写图像 API Key（仅本机/局域网模型允许留空）。');
    const host = url.hostname.toLowerCase();
    const modelLower = String(model || '').toLowerCase();
    const isVolcengine = /volces\.com$|volcengineapi\.com$/i.test(host) || modelLower.includes('seedream');
    const isGemini = host === 'generativelanguage.googleapis.com' || host.endsWith('.googleapis.com');
    const isDashscope = host === 'dashscope.aliyuncs.com' || host.endsWith('.dashscope.aliyuncs.com');

    const payload = {
      model,
      prompt: 'A minimalist warm cream paper notebook icon, clean flat vector',
      size: isVolcengine ? '2048x2048' : '1024x1024',
      n: 1,
      ...(isGemini ? { response_format: 'b64_json' } : {}),
    };

    let response;
    try {
      response = await fetcher(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(key ? { authorization: 'Bearer ' + key } : {}) },
        body: JSON.stringify(payload),
        redirect: 'error',
        signal: AbortSignal.timeout(60000),
      });
    } catch {
      bail('连接图像 API 失败或超时，请检查图像 Base URL 与网络连通性。', 502);
    }

    if (isDashscope && !response.ok && [400, 404, 405].includes(response.status)) {
      await response.body?.cancel();
      let nativeRes;
      try {
        nativeRes = await fetcher('https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation', {
          method: 'POST',
          headers: { 'content-type': 'application/json', ...(key ? { authorization: 'Bearer ' + key } : {}) },
          body: JSON.stringify({
            model,
            input: { messages: [{ role: 'user', content: [{ text: payload.prompt }] }] },
            parameters: { size: '1024*1024', n: 1, watermark: false },
          }),
          redirect: 'error',
          signal: AbortSignal.timeout(60000),
        });
      } catch {
        bail('连接阿里云百炼生图 API 失败或超时，请检查网络连通性。', 502);
      }
      if (!nativeRes.ok) await nativeRes.body?.cancel();
      if (nativeRes.status === 401) bail('图像 API 返回 401：API Key 无效或已过期。', 422);
      if (nativeRes.status === 403 || nativeRes.status === 404) bail(`图像 API 返回 ${nativeRes.status}：请检查模型名「${model}」是否可用。`, 422);
      if (nativeRes.status === 429) bail('图像 API 返回 429：请求过于频繁或账户余额不足。', 429);
      if (!nativeRes.ok) bail(`阿里云百炼生图 API 返回 HTTP ${nativeRes.status}，请检查接口配置。`, 502);
      const nativeData = await nativeRes.json().catch(() => null);
      const contents = nativeData?.output?.choices?.[0]?.message?.content;
      const found = Array.isArray(contents) ? contents.find(c => typeof c?.image === 'string' && c.image) : null;
      if (!found?.image) bail('阿里云百炼生图 API 已响应，但未返回有效图片地址。', 502);
      return;
    }

    if (!response.ok) await response.body?.cancel();
    if (response.status === 401) bail('图像 API 返回 401：API Key 无效或已过期。', 422);
    if (response.status === 403 || response.status === 404) bail(`图像 API 返回 ${response.status}：请检查图像 Base URL 及模型名「${model}」是否可用。`, 422);
    if (response.status === 429) bail('图像 API 返回 429：请求过于频繁或账户余额不足。', 429);
    if (!response.ok) bail(`图像 API 返回 HTTP ${response.status}，请检查接口配置。`, 502);
    const result = await response.json().catch(() => null);
    const first = result?.data?.[0];
    if (!first?.b64_json && !first?.url) bail('图像 API 已响应，但未返回标准 OpenAI data[0].b64_json 或 url。', 502);
  }

  return {
    async current() { return resolve(await load()); },
    async endpoint(req, res) {
      try {
        const saved = await load();
        if (req.method === 'GET') return json(res, 200, describe(saved));
        if (req.method !== 'POST') return json(res, 405, { error: '此操作需要 POST。' });
        const input = await readRequest(req, 8192);
        if (input?.action === 'reset') {
          await rm(path, { force: true });
          return json(res, 200, describe(null));
        }
        if (!['test', 'test-image', 'save'].includes(input?.action)) bail('模型设置操作无效。');
        const config = buildConfig(input, saved);
        if (input.action === 'test') {
          await testText(resolve(config));
          return json(res, 200, { ok: true });
        }
        if (input.action === 'test-image') {
          await testImage(resolve(config));
          return json(res, 200, { ok: true });
        }
        await save(config);
        return json(res, 200, describe(config));
      } catch (error) {
        return json(res, error.status || 502, { error: error.status ? error.message : '模型设置读取或保存失败。' });
      }
    },
  };
}
