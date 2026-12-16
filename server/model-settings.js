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
  },
  {
    id: 'volcengine',
    label: '火山引擎方舟',
    textBaseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
    textModel: 'doubao-seed-1-6-250615',
    imageBaseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
    imageModel: 'doubao-seedream-3-0-t2i-250415',
  },
  {
    id: 'dashscope',
    label: '阿里云百炼',
    textBaseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    textModel: 'qwen-max',
    imageBaseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    imageModel: 'qwen-image-plus',
  },
  {
    id: 'tencent',
    label: '腾讯云混元',
    textBaseUrl: 'https://api.hunyuan.cloud.tencent.com/v1',
    textModel: 'hunyuan-turbos-latest',
    imageBaseUrl: '',
    imageModel: '',
  },
  {
    id: 'gemini',
    label: 'Google Gemini',
    textBaseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    textModel: 'gemini-2.5-flash',
    imageBaseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    imageModel: 'imagen-3.0-generate-002',
  },
  {
    id: 'openai',
    label: 'OpenAI 官方',
    textBaseUrl: 'https://api.openai.com/v1',
    textModel: 'gpt-4.1-mini',
    imageBaseUrl: 'https://api.openai.com/v1',
    imageModel: 'gpt-image-1',
  },
  {
    id: 'ollama',
    label: 'Ollama 本机',
    textBaseUrl: 'http://127.0.0.1:11434/v1',
    textModel: 'qwen2.5:14b',
    imageBaseUrl: '',
    imageModel: '',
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
