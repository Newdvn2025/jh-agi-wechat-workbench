import { destination, isLocalOrLanHost, json, readRequest } from './format.js';

const imageData = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
const sizes = {
  avatar: '1024x1024',
  avatarGrid: '1024x1024',
  views: '1536x1024',
  sample: '1536x1024',
  scene: '1536x1024',
  header: '1536x1024',
  article: '1536x1024',
  cover: '1536x1024',
  footer: '1536x1024',
  poster: '1024x1536',
  illustrationBoard: '1536x1024',
  starPoster: '1536x1024',
};

const volcengineSizes = {
  avatar: '2048x2048',
  avatarGrid: '2048x2048',
  poster: '1440x2560',
  views: '2560x1440',
  sample: '2560x1440',
  scene: '2560x1440',
  header: '2560x1440',
  article: '2560x1440',
  cover: '2560x1440',
  footer: '2560x1440',
  illustrationBoard: '2560x1440',
  starPoster: '2560x1440',
};

const dashscopeSizes = {
  avatar: '1024*1024',
  avatarGrid: '1024*1024',
  poster: '928*1664',
  views: '1664*928',
  sample: '1664*928',
  scene: '1664*928',
  header: '1664*928',
  article: '1664*928',
  cover: '1664*928',
  footer: '1664*928',
  illustrationBoard: '1664*928',
  starPoster: '1664*928',
};

const DASHSCOPE_MULTIMODAL_URL = 'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation';

function detectImageProvider(baseUrl, model) {
  let host = '';
  try { host = new URL(String(baseUrl || '')).hostname.toLowerCase(); } catch { /* ignore */ }
  const modelLower = String(model || '').toLowerCase();
  if (/volces\.com$|volcengineapi\.com$/i.test(host) || modelLower.includes('seedream')) return 'volcengine';
  if (host === 'generativelanguage.googleapis.com' || host.endsWith('.googleapis.com')) return 'gemini';
  if (host === 'dashscope.aliyuncs.com' || host.endsWith('.dashscope.aliyuncs.com')) return 'dashscope';
  return 'openai';
}

function buildEditForm({ model, prompt, size, references }) {
  const form = new FormData();
  form.set('model', model);
  form.set('prompt', prompt);
  form.set('size', size);
  form.set('n', '1');
  references.forEach((reference, index) => {
    const [type, encoded] = reference.slice(5).split(';base64,');
    const ext = (type.split('/')[1] || 'png').replace('jpeg', 'jpg');
    form.append('image[]', new Blob([Buffer.from(encoded, 'base64')], { type }), `reference-${index + 1}.${ext}`);
  });
  return form;
}

async function resolveImageData(item, fetcher) {
  if (typeof item?.b64_json === 'string' && item.b64_json.trim()) {
    const raw = item.b64_json.trim();
    return raw.startsWith('data:image/') ? raw : 'data:image/png;base64,' + raw;
  }
  if (typeof item?.url === 'string' && /^https?:\/\//i.test(item.url)) {
    const fetched = await fetcher(item.url, { signal: AbortSignal.timeout(60000) });
    if (!fetched.ok) throw new Error('Failed to fetch generated image URL');
    const contentType = (fetched.headers.get('content-type') || 'image/png').split(';')[0].trim();
    const mime = /^image\/(?:png|jpeg|webp)$/i.test(contentType) ? contentType.toLowerCase() : 'image/png';
    const bytes = Buffer.from(await fetched.arrayBuffer());
    return `data:${mime};base64,${bytes.toString('base64')}`;
  }
  return '';
}

export function imageEndpoint({ base, key, model, saveAsset }, fetcher = fetch) {
  const generateUrl = destination(base, '/images/generations');
  const editUrl = destination(base, '/images/edits');
  const configured = Boolean(generateUrl && model && (key || isLocalOrLanHost(generateUrl.hostname)));

  return async (req, res) => {
    if (req.method === 'GET') return json(res, 200, { configured, model, standardModel: model, base });
    if (req.method !== 'POST') return json(res, 405, { error: '此操作需要 POST。' });
    if (!configured) return json(res, 503, { error: '请先在「模型设置」中配置图像 API 的 Base URL、API Key 与图像模型名。' });
    try {
      const body = await readRequest(req, 10_000_000);
      const { kind, prompt, references = [] } = body ?? {};
      if (!Object.hasOwn(sizes, kind) || typeof prompt !== 'string' || !prompt.trim() || prompt.length > 8000 ||
          !Array.isArray(references) || references.length > 2 ||
          references.some(image => typeof image !== 'string' || !imageData.test(image)) ||
          (kind === 'views' && !references.length)) {
        return json(res, 400, { error: '图片用途、提示词或角色参考图有误。' });
      }
      const provider = detectImageProvider(base, model);
      const size = provider === 'volcengine' ? (volcengineSizes[kind] || '2048x2048') : sizes[kind];
      const authHeaders = key ? { authorization: 'Bearer ' + key } : {};

      let response;
      let dashscopeNativeData = null;

      if (provider === 'volcengine') {
        const payload = {
          model,
          prompt: prompt.trim(),
          size,
          n: 1,
          ...(references.length ? { image: references.length === 1 ? references[0] : references } : {}),
        };
        response = await fetcher(generateUrl, {
          method: 'POST',
          headers: { 'content-type': 'application/json', ...authHeaders },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(180000),
          redirect: 'error',
        });
      } else if (provider === 'gemini') {
        response = await fetcher(generateUrl, {
          method: 'POST',
          headers: { 'content-type': 'application/json', ...authHeaders },
          body: JSON.stringify({ model, prompt: prompt.trim(), size, n: 1, response_format: 'b64_json' }),
          signal: AbortSignal.timeout(180000),
          redirect: 'error',
        });
      } else if (provider === 'dashscope') {
        const compatRes = await fetcher(generateUrl, {
          method: 'POST',
          headers: { 'content-type': 'application/json', ...authHeaders },
          body: JSON.stringify({ model, prompt: prompt.trim(), size, n: 1 }),
          signal: AbortSignal.timeout(180000),
          redirect: 'error',
        }).catch(() => null);
        if (compatRes && (compatRes.ok || ![400, 404, 405].includes(compatRes.status))) {
          response = compatRes;
        } else {
          await compatRes?.body?.cancel();
          const nativeRes = await fetcher(DASHSCOPE_MULTIMODAL_URL, {
            method: 'POST',
            headers: { 'content-type': 'application/json', ...authHeaders },
            body: JSON.stringify({
              model,
              input: {
                messages: [{
                  role: 'user',
                  content: [
                    ...references.map(img => ({ image: img })),
                    { text: prompt.trim() },
                  ],
                }],
              },
              parameters: {
                size: dashscopeSizes[kind] || '1024*1024',
                n: 1,
                prompt_extend: true,
                watermark: false,
              },
            }),
            signal: AbortSignal.timeout(180000),
            redirect: 'error',
          });
          if (nativeRes.status === 401) return json(res, 502, { error: '图像 API 鉴权失败（401），请检查图像 API Key。', upstreamStatus: 401, code: 'upstream_auth_error' });
          if (nativeRes.status === 404) return json(res, 502, { error: '图像 API 返回 404，请检查阿里云百炼模型名是否正确。', upstreamStatus: 404, code: 'upstream_http_error' });
          if (!nativeRes.ok) return json(res, 502, { error: '阿里云百炼生图返回 HTTP ' + nativeRes.status + '，请检查模型名、权限或账户额度。', upstreamStatus: nativeRes.status, code: 'upstream_http_error' });
          dashscopeNativeData = await nativeRes.json();
        }
      } else {
        // When reference images are supplied, try OpenAI /images/edits first;
        // if upstream does not support /images/edits (400/404/405/501), fall back cleanly to /images/generations.
        if (references.length && editUrl) {
          response = await fetcher(editUrl, {
            method: 'POST',
            headers: authHeaders,
            body: buildEditForm({ model, prompt, size, references }),
            signal: AbortSignal.timeout(180000),
            redirect: 'error',
          }).catch(() => null);
          if (response && !response.ok && [400, 404, 405, 415, 422, 501].includes(response.status)) {
            await response.body?.cancel();
            response = null;
          }
        }

        if (!response) {
          response = await fetcher(generateUrl, {
            method: 'POST',
            headers: { 'content-type': 'application/json', ...authHeaders },
            body: JSON.stringify({ model, prompt, size, n: 1 }),
            signal: AbortSignal.timeout(180000),
            redirect: 'error',
          });
        }
      }

      let image = '';
      if (dashscopeNativeData) {
        const contents = dashscopeNativeData?.output?.choices?.[0]?.message?.content;
        const found = Array.isArray(contents) ? contents.find(c => typeof c?.image === 'string' && c.image) : null;
        image = await resolveImageData(found ? { url: found.image } : null, fetcher);
      } else {
        if (response.status === 401) return json(res, 502, { error: '图像 API 鉴权失败（401），请检查图像 API Key。', upstreamStatus: 401, code: 'upstream_auth_error' });
        if (response.status === 404) return json(res, 502, { error: '图像 API 返回 404，请检查图像 Base URL 与模型名是否正确。', upstreamStatus: 404, code: 'upstream_http_error' });
        if (!response.ok) return json(res, 502, { error: '图像模型返回 HTTP ' + response.status + '，请检查模型名、权限或账户额度。', upstreamStatus: response.status, code: 'upstream_http_error' });

        const data = await response.json();
        const first = data?.data?.[0];
        image = await resolveImageData(first, fetcher);
      }
      if (typeof image !== 'string' || !imageData.test(image)) {
        return json(res, 502, { error: '图像服务没有返回可用图片（需返回 b64_json 或可访问的图片 url）。' });
      }

      if (saveAsset && kind !== 'avatarGrid' && body.store !== false) {
        try {
          const asset = await saveAsset(image, { kind: kind === 'starPoster' ? 'footer' : kind, draftId: body.draftId, shotId: body.shotId, name: body.name });
          return json(res, 200, { asset, image: asset.src });
        } catch {
          return json(res, 200, { image, warning: '图片已生成，但没有写入本地图片库。请立即下载备份。' });
        }
      }
      return json(res, 200, { image });
    } catch (error) {
      return json(res, error.status || 502, { error: error.status ? error.message : '生图服务连接失败或超时。' });
    }
  };
}
