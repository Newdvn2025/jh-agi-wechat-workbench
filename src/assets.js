import { requestAI } from './format-ui.js';

function workspaceHeaders() {
  const workspace = document.querySelector('meta[name="paperroom-workspace"]')?.content;
  return workspace ? { 'X-Paperroom-Workspace': workspace } : {};
}

export async function listAssets({draftId,kind}={}) {
  const params=new URLSearchParams();
  if (draftId) params.set('draftId',draftId);
  if (kind) params.set('kind',kind);
  const response=await fetch('/api/assets?'+params,{headers:workspaceHeaders(),signal:AbortSignal.timeout(5000)});
  const result=await response.json();
  if (!response.ok) throw new Error(result.error);
  return result.assets;
}

export async function storeAsset(image,{draftId,kind,name,shotId}={}) {
  const {asset}=await requestAI('assets',{image,draftId,kind,name,shotId});
  return asset;
}

export async function persistImageUrl(dataUrl, meta = {}) {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) return dataUrl;
  try {
    const asset = await storeAsset(dataUrl, meta);
    return asset?.src || dataUrl;
  } catch {
    return dataUrl;
  }
}

export async function deleteAsset(id) {
  const response = await fetch('/api/assets/' + encodeURIComponent(id), {
    method: 'DELETE',
    headers: workspaceHeaders(),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || '删除图片失败。');
  return result;
}

export async function generateIllustration(input,{whiteBackground=false}={}) {
  if (!whiteBackground) return requestAI('images',input);
  const result=await requestAI('images',{...input,store:false});
  const image=await imageDataUrl(result.image,{mime:'image/jpeg',maxWidth:1800,maxBytes:2_000_000});
  try {
    const asset=await storeAsset(image,input);
    return {image:asset.src,asset};
  } catch {
    return {image,warning:'图片已生成，请保存备份。本地配图库暂时无法写入。'};
  }
}

function renderImageElementToDataUrl(image, { mime = 'image/png', maxWidth = 1600, maxBytes = 1_000_000 } = {}) {
  const canvas = document.createElement('canvas');
  const naturalW = image.naturalWidth || image.width || 1;
  const naturalH = image.naturalHeight || image.height || 1;
  const ratio = Math.min(1, maxWidth / Math.max(naturalW, naturalH));
  const candidateMimes = mime === 'image/png' ? ['image/png', 'image/webp', 'image/jpeg'] : [mime];
  for (const targetMime of candidateMimes) {
    for (const scale of [1, 0.82, 0.65, 0.48, 0.34]) {
      canvas.width = Math.max(1, Math.round(naturalW * ratio * scale));
      canvas.height = Math.max(1, Math.round(naturalH * ratio * scale));
      const context = canvas.getContext('2d');
      if (targetMime === 'image/jpeg') {
        context.fillStyle = '#fff';
        context.fillRect(0, 0, canvas.width, canvas.height);
      } else {
        context.clearRect(0, 0, canvas.width, canvas.height);
      }
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const result = canvas.toDataURL(targetMime, 0.86);
      if (result.length * 0.75 <= maxBytes) return result;
    }
  }
  throw Object.assign(new Error('图片尺寸过大，压缩后仍超过上传上限，请裁剪后重试。'), {
    code: 'image_exceeds_max_bytes',
  });
}

function loadDomImage(src, crossOrigin = false) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (crossOrigin) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('图片解码失败'));
    img.src = src;
  });
}

export async function imageDataUrl(source, { mime = 'image/png', maxWidth = 1600, maxBytes = 1_000_000 } = {}) {
  const raw = typeof source === 'string' ? source.trim() : '';
  if (!raw) {
    throw Object.assign(new Error('未找到可读取的图片地址（图片为空）。'), {
      code: 'image_source_empty',
    });
  }
  if (raw.startsWith('data:image/')) {
    try {
      const img = await loadDomImage(raw, false);
      return renderImageElementToDataUrl(img, { mime, maxWidth, maxBytes });
    } catch (err) {
      throw Object.assign(new Error('内嵌图片数据损坏，请重新上传该图片。'), {
        code: err?.code || 'data_image_decode_failed',
        detail: raw.slice(0, 64),
      });
    }
  }

  let resolvedUrl = raw;
  let isSameOrigin = false;
  try {
    if (!raw.startsWith('blob:')) {
      const parsed = new URL(raw, window.location.origin);
      resolvedUrl = parsed.href;
      isSameOrigin = parsed.origin === window.location.origin;
    } else {
      isSameOrigin = true;
    }
  } catch {
    throw Object.assign(new Error(`图片地址格式无效（${raw.slice(0, 80)}），请重新上传本地图片。`), {
      code: 'invalid_image_url',
      detail: raw,
    });
  }

  let blob;
  try {
    const response = await fetch(resolvedUrl, {
      credentials: isSameOrigin ? 'same-origin' : 'omit',
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) {
      const errJson = await response.json().catch(() => ({}));
      const reason = errJson?.error || `HTTP ${response.status}`;
      throw Object.assign(
        new Error(`图片读取失败（${reason}）。该图片可能已失效，请重新上传后再试。`),
        {
          status: response.status,
          code: `asset_fetch_http_${response.status}`,
          endpoint: isSameOrigin ? new URL(resolvedUrl).pathname : resolvedUrl,
          detail: `${resolvedUrl} -> HTTP ${response.status} ${errJson?.error || ''}`.trim(),
        },
      );
    }
    const contentType = (response.headers.get('Content-Type') || '').toLowerCase();
    if (contentType && !contentType.startsWith('image/') && !contentType.startsWith('application/octet-stream')) {
      throw Object.assign(
        new Error(`图片地址未返回有效图像（返回类型 ${contentType}），请重新上传本地图片。`),
        {
          code: 'asset_not_image',
          endpoint: isSameOrigin ? new URL(resolvedUrl).pathname : resolvedUrl,
          detail: `${resolvedUrl} -> Content-Type: ${contentType}`,
        },
      );
    }
    blob = await response.blob();
  } catch (err) {
    if (err?.code) throw err;
    throw Object.assign(
      new Error(
        isSameOrigin
          ? `本地/云端图片加载超时或连接中断（${raw.slice(0, 60)}），请检查网络或重新上传图片。`
          : '外链图片受防盗链或跨域限制无法直接读取，请先将图片保存到本地后再上传。',
      ),
      {
        code: isSameOrigin ? 'asset_fetch_network_error' : 'external_image_cors',
        detail: `${resolvedUrl} -> ${err?.message || 'fetch failed'}`,
      },
    );
  }

  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await loadDomImage(objectUrl, false);
    return renderImageElementToDataUrl(img, { mime, maxWidth, maxBytes });
  } catch (err) {
    throw Object.assign(
      new Error(err?.code === 'image_exceeds_max_bytes' ? err.message : '图片文件无法解码（可能不是标准 PNG/JPG/WebP），请换一张图片重新上传。'),
      {
        code: err?.code || 'blob_image_decode_failed',
        detail: `${resolvedUrl} (${blob?.type || 'unknown'}, ${blob?.size || 0} bytes)`,
      },
    );
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
