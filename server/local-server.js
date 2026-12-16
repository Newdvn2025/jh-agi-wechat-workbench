import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assetStore } from './assets.js';
import { formatEndpoint, json } from './format.js';
import { imageEndpoint } from './image.js';
import { modelSettings } from './model-settings.js';
import { wechatSettings } from './wechat-settings.js';
import { wechatDraftEndpoint } from './wechat.js';

function loadDotEnv(root) {
  for (const name of ['.env', '.env.local']) {
    const file = join(root, name);
    if (!existsSync(file)) continue;
    for (const rawLine of readFileSync(file, 'utf8').split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const idx = line.indexOf('=');
      if (idx <= 0) continue;
      const key = line.slice(0, idx).trim();
      let val = line.slice(idx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!(key in process.env)) process.env[key] = val;
    }
  }
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

export function createLocalServer({ root = process.cwd(), env = process.env } = {}) {
  const distDir = resolve(root, 'dist');
  const dataDirectory = resolve(root, env.PAPERROOM_DATA_DIR || '.paperroom-data');
  const assets = assetStore(resolve(dataDirectory, 'assets'));
  const settings = modelSettings(env, { path: resolve(dataDirectory, 'paperroom-model-settings.json') });
  const wechat = wechatSettings(
    resolve(dataDirectory, 'wechat-credentials.json'),
    {
      appId: env.WECHAT_APP_ID || env.PAPERROOM_WECHAT_APP_ID || '',
      appSecret: env.WECHAT_APP_SECRET || env.PAPERROOM_WECHAT_APP_SECRET || '',
    },
    config => wechatDraftEndpoint({ ...config, ledger: resolve(dataDirectory, 'wechat-drafts') }),
  );

  const withSettings = (create, kind) => async (req, res) => {
    let config;
    try { config = await settings.current(); }
    catch { return json(res, 503, { error: '无法读取本机模型设置。' }); }
    return create(config[kind])(req, res);
  };

  const format = withSettings(formatEndpoint, 'text');
  const images = withSettings(config => imageEndpoint({ ...config, saveAsset: assets.save }), 'image');

  return createServer(async (req, res) => {
    const pathname = (req.url || '/').split('?')[0];
    try {
      if (pathname === '/api/model-settings') return await settings.endpoint(req, res);
      if (pathname === '/api/format' || pathname === '/api/ip/format') return await format(req, res);
      if (pathname === '/api/images' || pathname === '/api/ip/images') return await images(req, res);
      if (pathname === '/api/assets' || pathname.startsWith('/api/assets/')) {
        req.url = req.url.replace(/^\/api\/assets/, '') || '/';
        return await assets.endpoint(req, res);
      }
      if (pathname === '/api/wechat/settings') return await wechat.endpoint(req, res);
      if (pathname === '/api/wechat/draft') return await wechat.draft(req, res);
      if (pathname.startsWith('/api/')) return json(res, 404, { error: '接口不存在。' });

      // Serve built static assets from dist/
      let safePath = decodeURIComponent(pathname).replace(/^\/+/, '');
      if (safePath.includes('..') || safePath.startsWith('.')) {
        res.writeHead(403);
        return res.end('Forbidden');
      }
      let filePath = join(distDir, safePath || 'index.html');
      let fileStat = await stat(filePath).catch(() => null);
      if (!fileStat || !fileStat.isFile()) {
        filePath = join(distDir, 'index.html');
        fileStat = await stat(filePath).catch(() => null);
      }
      if (!fileStat || !fileStat.isFile()) {
        res.writeHead(503, { 'content-type': 'text/plain; charset=utf-8' });
        return res.end('未找到 dist/ 构建产物，请先运行 npm run build。');
      }
      const ext = extname(filePath).toLowerCase();
      const body = await readFile(filePath);
      res.writeHead(200, {
        'content-type': MIME[ext] || 'application/octet-stream',
        'cache-control': ext === '.html' ? 'no-cache' : 'public, max-age=31536000, immutable',
      });
      res.end(body);
    } catch (error) {
      if (!res.headersSent) json(res, 500, { error: error?.message || '本地服务内部错误。' });
      else res.end();
    }
  });
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  loadDotEnv(process.cwd());
  const host = process.env.HOST || '127.0.0.1';
  const port = Number(process.env.PORT || 3000);
  const server = createLocalServer({ root: process.cwd(), env: process.env });
  server.listen(port, host, () => {
    console.log(`\nPaperroom 本地工作台已启动: http://${host}:${port}\n`);
  });
}
