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
      const size = sizes[kind];
      const authHeaders = key ? { authorization: 'Bearer ' + key } : {};

      let response;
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

      if (response.status === 401) return json(res, 502, { error: '图像 API 鉴权失败（401），请检查图像 API Key。' });
      if (response.status === 404) return json(res, 502, { error: '图像 API 返回 404，请检查图像 Base URL 与模型名是否正确。' });
      if (!response.ok) return json(res, 502, { error: '图像模型返回 HTTP ' + response.status + '，请检查模型名、权限或账户额度。' });

      const data = await response.json();
      const first = data?.data?.[0];
      const image = await resolveImageData(first, fetcher);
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
