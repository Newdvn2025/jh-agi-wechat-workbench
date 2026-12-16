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
    textModel: 'deepseek-chat',
    imageBaseUrl: '',
    imageModel: '',
    textModels: [
      { id: 'deepseek-chat', badge: '★ 推荐 · 综合写作主力', note: '中文语感自然、去 AI 味强、性价比极高，适合 80% 公众号成稿与改稿。', recommended: true },
      { id: 'deepseek-reasoner', badge: '深度思考 · 逻辑长文', note: '带深度推理链，适合行业分析、观点拆解与高密度干货长文（速度略慢）。' },
      { id: 'deepseek-v3', badge: '通用 V3 · 稳定均衡', note: '结构规整、遵循指令稳，适合排版整理与标题摘要提炼。' },
      { id: 'deepseek-r1', badge: '深度推理 · 复杂选题', note: '擅长复杂逻辑推演与框架梳理，适合深度复盘类专栏。' },
      { id: 'deepseek-coder', badge: '技术专栏 · 代码友好', note: '适合技术教程、AI 工具测评与代码讲解类公众号。' },
    ],
    imageModels: [],
  },
  {
    id: 'volcengine',
    label: '火山引擎方舟',
    textBaseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
    textModel: 'doubao-seed-1-6-250615',
    imageBaseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
    imageModel: 'doubao-seedream-3-0-t2i-250415',
    textModels: [
      { id: 'doubao-seed-1-6-250615', badge: '★ 推荐 · 豆包旗舰写作', note: '中文网感好、节奏流畅，兼顾思考与速度，适合爆款图文与自媒体口吻。', recommended: true },
      { id: 'doubao-seed-1-6-thinking-250615', badge: '深度思考 · 观点剖析', note: '擅长多角度论证与长文框架设计，适合深度专栏与商业分析。' },
      { id: 'doubao-seed-1-6-flash-250615', badge: '极速响应 · 排版润色', note: '生成速度极快、成本低，适合快速 Markdown 整理与标题摘要生成。' },
      { id: 'doubao-1-5-pro-32k-250115', badge: '经典主力 · 稳定输出', note: '文风沉稳克制，适合资讯解读、企业号与科普文章。' },
      { id: 'deepseek-v3-250324', badge: '方舟托管 DeepSeek', note: '在火山方舟内直接调用满血 DeepSeek，免单独注册，长文文笔出色。' },
    ],
    imageModels: [
      { id: 'doubao-seedream-3-0-t2i-250415', badge: '★ 推荐 · 质感与中文理解最强', note: '手绘与 3D IP 质感极佳，中文提示词理解准，公众号封面与正文插图首选。', recommended: true },
      { id: 'doubao-seedream-4-0-250828', badge: '新一代旗舰 · 高清细腻', note: '更高分辨率与细节表现，适合个人 IP 资产全景卡与品牌海报。' },
      { id: 'doubao-seededit-3-0-i2i-250628', badge: '参考图编辑 · IP 一致性', note: '专为垫图/改图优化，适合基于个人照片微调角色动作与场景。' },
      { id: 'doubao-seedream-2-0-t2i', badge: '经典轻量 · 出图更快', note: '速度更快、成本更低，适合快速试稿与批量概念配图。' },
      { id: 'general-v2.1', badge: '写实摄影 · 自然光影', note: '偏写实摄影与自然光影风格，适合生活随笔与游记配图。' },
    ],
  },
  {
    id: 'dashscope',
    label: '阿里云百炼',
    textBaseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    textModel: 'qwen-max',
    imageBaseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    imageModel: 'qwen-image-plus',
    textModels: [
      { id: 'qwen-max', badge: '★ 推荐 · 通义旗舰长文', note: '综合中文写作能力最强，结构严谨、细节扎实，适合主力成稿与 6 维精修。', recommended: true },
      { id: 'qwen-plus', badge: '均衡性价比 · 日常主力', note: '速度与文笔兼得、价格亲民，适合高频日更与文章润色。' },
      { id: 'qwen-turbo', badge: '超快低价 · 排版摘要', note: '毫秒级响应，适合快速 Markdown 格式化、提炼标题摘要与配图规划。' },
      { id: 'qwq-plus', badge: '深度推理 · 逻辑拆解', note: '擅长复杂选题构思、方法论提炼与深度观点展开。' },
      { id: 'qwen-long', badge: '超长上下文 · 风格萃取', note: '支持超长参考资料与多篇样文导入，适合长文改稿与个人文风萃取。' },
    ],
    imageModels: [
      { id: 'qwen-image-plus', badge: '★ 推荐 · 通义旗舰生图', note: '中文语义理解精准，手绘插画与扁平海报还原度高，适合正文插图与封面。', recommended: true },
      { id: 'qwen-image', badge: '标准主力 · 性价比高', note: '出图稳定、单张成本更低，适合日常文章多图批量生成。' },
      { id: 'wanx2.1-t2i-plus', badge: '万相高质 · 细节丰富', note: '光影与构图更精致，适合 2.35:1 宽幅封面与品牌海报。' },
      { id: 'wanx2.1-t2i-turbo', badge: '万相极速 · 快速出图', note: '生成速度极快，适合快速预览创意方向与草稿配图。' },
      { id: 'flux-schnell', badge: 'Flux 极速 · 艺术设计感', note: '偏欧美插画与艺术设计感，出图快，适合科技与设计类文章。' },
    ],
  },
  {
    id: 'tencent',
    label: '腾讯云混元',
    textBaseUrl: 'https://api.hunyuan.cloud.tencent.com/v1',
    textModel: 'hunyuan-turbos-latest',
    imageBaseUrl: '',
    imageModel: '',
    textModels: [
      { id: 'hunyuan-turbos-latest', badge: '★ 推荐 · 混元主力旗舰', note: '响应快、中文表达贴合微信生态阅读习惯，适合日常公众号写作与改稿。', recommended: true },
      { id: 'hunyuan-t1-latest', badge: '深度思考 · 逻辑长文', note: '强推理能力，适合深度观察、观点评论与复杂结构拆解。' },
      { id: 'hunyuan-large', badge: '高质长文 · 细腻表达', note: '文风成熟自然，适合人物访谈、故事叙事与品牌专栏。' },
      { id: 'hunyuan-standard', badge: '稳定均衡 · 通用排版', note: '成本适中、输出稳定，适合常规润色、摘要与栏目日更。' },
      { id: 'hunyuan-lite', badge: '极速轻量 · 免费额度友好', note: '适合纯排版整理、简单扩写与高频轻量测试。' },
    ],
    imageModels: [],
  },
  {
    id: 'gemini',
    label: 'Google Gemini',
    textBaseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    textModel: 'gemini-2.5-flash',
    imageBaseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    imageModel: 'imagen-3.0-generate-002',
    textModels: [
      { id: 'gemini-2.5-flash', badge: '★ 推荐 · 极速全能主力', note: '速度快、长文本理解强、多模态识图准，适合日常写作与参考图分析。', recommended: true },
      { id: 'gemini-2.5-pro', badge: '顶级旗舰 · 深度长文', note: '推理与文笔顶级，适合高难度深度专题、跨题材风格萃取与 6 维精修。' },
      { id: 'gemini-2.5-flash-lite', badge: '极致省钱 · 快速排版', note: '成本极低、响应极快，适合批量排版、摘要与配图方案规划。' },
      { id: 'gemini-2.0-flash', badge: '经典稳定 · 均衡输出', note: '输出格式稳定，适合常规公众号写作与 Mermaid 流程图生成。' },
      { id: 'gemini-2.0-flash-thinking-exp', badge: '思考实验版 · 选题构思', note: '适合脑暴选题方向与拆解复杂逻辑框架。' },
    ],
    imageModels: [
      { id: 'imagen-3.0-generate-002', badge: '★ 推荐 · 摄影级与插画旗舰', note: '光影真实、构图高级、极少崩脸崩手，适合精品封面与编辑插画。', recommended: true },
      { id: 'imagen-3.0-fast-generate-001', badge: '极速版 · 高效试稿', note: '出图速度提升明显，适合批量生成多张正文配图。' },
      { id: 'imagen-4.0-generate-preview-06-06', badge: 'Imagen 4 · 细节升级', note: '细节与文字渲染更强，适合信息图看板与品牌海报。' },
      { id: 'imagen-4.0-ultra-generate-preview-06-06', badge: 'Imagen 4 Ultra · 顶级画质', note: '最高画质档位，适合重要专栏头图与个人 IP 资产卡。' },
      { id: 'imagen-4.0-fast-generate-preview-06-06', badge: 'Imagen 4 Fast · 均衡高效', note: '兼顾新一代画质与出图速度，适合高频图文配图。' },
    ],
  },
  {
    id: 'openai',
    label: 'OpenAI 官方',
    textBaseUrl: 'https://api.openai.com/v1',
    textModel: 'gpt-4.1-mini',
    imageBaseUrl: 'https://api.openai.com/v1',
    imageModel: 'gpt-image-1',
    textModels: [
      { id: 'gpt-4.1-mini', badge: '★ 推荐 · 均衡高性价比', note: '遵循指令精准、格式零出错，适合日常写作、排版与配图规划。', recommended: true },
      { id: 'gpt-4.1', badge: '旗舰写作 · 精细控文', note: '长文质量与风格模仿极强，适合高质量专栏与 6 维精修。' },
      { id: 'gpt-4o', badge: '全能多模态 · 图文兼修', note: '理解参考图准确、文风自然，适合带照片 IP 分析与全流程创作。' },
      { id: 'o4-mini', badge: '高效推理 · 逻辑拆解', note: '擅长结构化论证与硬核干货拆解。' },
      { id: 'gpt-4.1-nano', badge: '极速低价 · 轻量整理', note: '适合纯 Markdown 整理、标题摘要等高频轻量任务。' },
    ],
    imageModels: [
      { id: 'gpt-image-1', badge: '★ 推荐 · 综合旗舰 & 垫图最强', note: '指令遵循极强、支持参考图编辑，个人 IP 一致性与信息图效果出色。', recommended: true },
      { id: 'gpt-image-1-mini', badge: '轻量版 · 性价比高', note: '价格更低、出图更快，适合日常多张正文插图。' },
      { id: 'dall-e-3', badge: '经典插画 · 创意丰富', note: '艺术感与插画氛围强，适合观点随笔与故事类封面。' },
      { id: 'dall-e-2', badge: '经典经济 · 快速草图', note: '成本低，适合简单图标与概念草图。' },
      { id: 'gpt-image-1.5', badge: '新版旗舰 · 细节增强', note: '更高细节与色彩还原，适合精品海报与品牌视觉。' },
    ],
  },
  {
    id: 'ollama',
    label: 'Ollama 本机',
    textBaseUrl: 'http://127.0.0.1:11434/v1',
    textModel: 'qwen2.5:14b',
    imageBaseUrl: '',
    imageModel: '',
    textModels: [
      { id: 'qwen2.5:14b', badge: '★ 推荐 · 本机中文主力', note: '16G+ 显存/内存流畅运行，中文排版与写作质量均衡。', recommended: true },
      { id: 'qwen2.5:7b', badge: '轻量极速 · 8G 内存可跑', note: '适合轻薄本快速排版与摘要整理。' },
      { id: 'deepseek-r1:14b', badge: '本机推理 · 逻辑拆解', note: '本地离线思考模型，适合观点分析与提纲梳理。' },
      { id: 'qwen3:14b', badge: '通义新一代 · 综合升级', note: '新一代开源中文主力，指令遵循与文笔更稳。' },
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
  const defaultTextModel = (env.OPENAI_TEXT_MODEL || env.PAPERROOM_AI_MODEL || 'gpt-4.1-mini').trim();
  const defaultImageBase = (env.OPENAI_IMAGE_BASE_URL || env.PAPERROOM_AI_IMAGE_BASE_URL || '').trim();
  const defaultImageKey = (env.OPENAI_IMAGE_API_KEY || env.PAPERROOM_AI_IMAGE_API_KEY || '').trim();
  const defaultImageModel = (env.OPENAI_IMAGE_MODEL || env.PAPERROOM_AI_IMAGE_MODEL || 'gpt-image-1').trim();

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
    let response;
    try {
      response = await fetcher(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(key ? { authorization: 'Bearer ' + key } : {}) },
        body: JSON.stringify({ model, prompt: 'A minimalist warm cream paper notebook icon, clean flat vector', size: '1024x1024', n: 1 }),
        redirect: 'error',
        signal: AbortSignal.timeout(60000),
      });
    } catch {
      bail('连接图像 API 失败或超时，请检查图像 Base URL 与网络连通性。', 502);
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
