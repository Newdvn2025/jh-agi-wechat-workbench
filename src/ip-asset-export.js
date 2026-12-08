import { download, esc } from './document.js';

const imageExtensions = {
  'image/png':'png',
  'image/jpeg':'jpg',
  'image/webp':'webp',
  'image/gif':'gif',
  'image/avif':'avif',
};
const textEncoder = new TextEncoder();

function filenamePart(value, fallback) {
  return String(value ?? '').replace(/[<>:"/\\|?*\p{Cc}]/gu, '-').trim().replace(/^[. ]+|[. ]+$/g, '').slice(0, 64) || fallback;
}

async function collectAssets(assets) {
  return Promise.all(assets.map(async (asset, index) => {
    const {src, kind = '', status, version} = asset;
    const title = asset.title || kind || '图片';
    const row = {title, kind, status:status || (src ? '待确认' : '待制作'), version, description:asset.description || asset.purpose || ''};
    if (!src) return row;
    try {
      const url = new URL(src, location.href);
      const isRasterData = url.protocol === 'data:' && /^data:image\/(?:png|jpeg|webp|gif|avif);base64,/i.test(src);
      if (!isRasterData && url.origin !== location.origin) throw new Error();
      const response = await fetch(url, { mode:'same-origin', redirect:'error' });
      if (!response.ok) throw new Error();
      const blob = await response.blob();
      const extension = imageExtensions[blob.type];
      if (!extension || !blob.size) throw new Error();
      const label = String(kind).toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'image';
      const file = 'images/' + String(index + 1).padStart(2, '0') + '-' + label + '.' + extension;
      return {...row, source:src, blob, file};
    } catch {
      throw new Error('无法导出「' + title + '」，请确认图片仍可读取。');
    }
  }));
}

function profileManifest(profile, rows) {
  const paths = new Map(rows.filter(row => row.source).map(row => [row.source, row.file]));
  const portable = JSON.parse(JSON.stringify(profile, (key, value) => {
    if (key === 'referencePhoto' || key === 'styleReference') return undefined;
    if (typeof value !== 'string') return value;
    if (paths.has(value)) return paths.get(value);
    if (/^(?:blob:|data:image\/|(?:https?:\/\/[^/]+)?\/api\/assets\/)/i.test(value)) return undefined;
    return value;
  }));
  return {...portable, exportVersion:1, assets:rows.map(({title,kind,status,version,description,file}) => ({title,kind,status,version,description,file}))};
}

function asDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('读取离线预览图片失败。'));
    reader.readAsDataURL(blob);
  });
}

function overview(profile, rows, standalone) {
  const name = profile.name || profile.dna?.name || '个人 IP';
  const dna = profile.dna || profile;
  const info = [
    ['账号定位', dna.role || profile.role],
    ['主页简介', dna.bio || profile.bio],
    ['首发平台', dna.platform || profile.platform],
    ['首发选题', profile.topic || dna.launchTopic],
  ].filter(([, value]) => typeof value === 'string' && value.trim());
  const colors = Object.values(profile.colors || {}).filter(value => typeof value === 'string' && /^#[\da-f]{3}(?:[\da-f]{3})?$/i.test(value));
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(name)} · IP 资产总览</title>
<style>
  * { box-sizing:border-box; }
  body { margin:0; color:#222725; background:#f4f5f0; font:16px/1.6 system-ui,sans-serif; }
  main { max-width:1090px; margin:0 auto; padding:clamp(18px,5vw,54px); }
  h1 { margin:0 0 16px; font-size:clamp(26px,5vw,42px); line-height:1.15; }
  h2 { margin:0; font-size:1.1rem; }
  header { padding-block-end:22px; border-block-end:1px solid #d8dcd4; }
  dl { display:grid; grid-template-columns:max-content minmax(0,1fr); gap:4px 14px; margin-block:12px; }
  dt { color:#49594e; font-weight:600; }
  dd { margin:0; white-space:pre-wrap; overflow-wrap:anywhere; }
  .palette { display:flex; flex-wrap:wrap; gap:8px; margin:12px 0; padding:0; list-style:none; }
  .swatch { display:inline-block; width:.9em; height:.9em; margin-right:.3em; border:1px solid #0003; border-radius:50%; }
  .assets { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr)); gap:14px; margin-block-start:20px; }
  article { overflow:hidden; border:1px solid #d8dcd4; border-radius:12px; background:#fff; }
  article img { display:block; width:100%; height:230px; object-fit:contain; background:#edf0eb; }
  article div { padding:12px 16px 16px; }
  article p { margin:4px 0; color:#49594e; overflow-wrap:anywhere; }
  a { color:#155b40; }
</style>
</head>
<body><main>
<header>
  <h1>${esc(name)} · IP 资产总览</h1>
  ${info.length ? `<dl>${info.map(([label,value]) => `<dt>${label}</dt><dd>${esc(value)}</dd>`).join('')}</dl>` : ''}
  ${colors.length ? `<ul class="palette" aria-label="品牌配色">${[...new Set(colors)].map(color => `<li><span class="swatch" style="background:${color}"></span>${color}</li>`).join('')}</ul>` : ''}
  ${standalone ? '' : '<a href="profile.json" download>下载 IP 档案</a>'}
</header>
${rows.length ? `<section class="assets" aria-label="素材">${rows.map(row => {
    const image = row.dataUrl || row.file;
    const version = row.version ? ' · 版本 ' + esc(row.version) : '';
    return `<article>
      ${image ? `<img src="${esc(image)}" alt="${esc(row.title)}" loading="lazy">` : ''}
      <div>
        <h2>${esc(row.title)}</h2>
        <p>${esc(row.status)}${version}</p>
        ${row.description ? `<p>${esc(row.description)}</p>` : ''}
        ${image ? `<a href="${esc(image)}" download="${esc(row.file.split('/').pop())}">下载图片</a>` : ''}
      </div>
    </article>`;
  }).join('')}</section>` : '<p>暂无素材。</p>'}
</main></body></html>`;
}

const crcTable = Uint32Array.from({length:256}, (_, index) => {
  for (let bit = 0; bit < 8; bit++) index = (index >>> 1) ^ ((index & 1) ? 0xedb88320 : 0);
  return index;
});

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255];
  return (crc ^ 0xffffffff) >>> 0;
}

function zipArchive(entries) {
  const fileParts = [];
  const centralParts = [];
  let fileOffset = 0;
  let centralSize = 0;
  for (const {filename, bytes} of entries) {
    const name = textEncoder.encode(filename);
    const checksum = crc32(bytes);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true);
    local.setUint16(12, 0x21, true);
    local.setUint32(14, checksum, true);
    local.setUint32(18, bytes.byteLength, true);
    local.setUint32(22, bytes.byteLength, true);
    local.setUint16(26, name.byteLength, true);
    fileParts.push(local.buffer, name, bytes);

    const central = new DataView(new ArrayBuffer(46));
    central.setUint32(0, 0x02014b50, true);
    central.setUint16(4, 20, true);
    new Uint8Array(central.buffer, 6, 26).set(new Uint8Array(local.buffer, 4, 26));
    central.setUint32(42, fileOffset, true);
    centralParts.push(central.buffer, name);

    fileOffset += 30 + name.byteLength + bytes.byteLength;
    centralSize += 46 + name.byteLength;
  }
  if (entries.length > 0xffff || fileOffset + centralSize > 0xffffffff) throw new Error('素材包太大，请减少导出图片。');
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, entries.length, true);
  end.setUint16(10, entries.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, fileOffset, true);
  return new Blob([...fileParts, ...centralParts, end.buffer], {type:'application/zip'});
}

export async function downloadIpAssetPack(profile, assets) {
  const rows = await collectAssets(assets);
  const images = rows.filter(row => row.blob);
  const files = await Promise.all(images.map(async ({file,blob}) => ({
    filename:file, bytes:new Uint8Array(await blob.arrayBuffer()),
  })));
  const filename = filenamePart(profile.name || profile.dna?.name, '个人 IP') + '-资产包.zip';
  const archive = zipArchive([
    {filename:'index.html', bytes:textEncoder.encode(overview(profile, rows, false))},
    {filename:'profile.json', bytes:textEncoder.encode(JSON.stringify(profileManifest(profile, rows), null, 2))},
    ...files,
  ]);
  download(filename, archive);
  return {count:images.length, filename};
}

export async function downloadIpAssetOverview(profile, assets) {
  const rows = await collectAssets(assets);
  const images = rows.filter(row => row.blob);
  await Promise.all(images.map(async row => { row.dataUrl = await asDataUrl(row.blob); }));
  const filename = filenamePart(profile.name || profile.dna?.name, '个人 IP') + '-资产总览.html';
  download(filename, new Blob([overview(profile, rows, true)], {type:'text/html;charset=utf-8'}));
  return {count:images.length, filename};
}
