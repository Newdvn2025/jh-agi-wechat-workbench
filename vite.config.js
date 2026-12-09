import { resolve } from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import { assetStore } from './server/assets.js';
import { formatEndpoint, json } from './server/format.js';
import { imageEndpoint } from './server/image.js';
import { modelSettings } from './server/model-settings.js';
import { wechatSettings } from './server/wechat-settings.js';
import { wechatDraftEndpoint } from './server/wechat.js';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), ['OPENAI_', 'PAPERROOM_', 'WECHAT_']);
  const dataDirectory = resolve(process.cwd(), env.PAPERROOM_DATA_DIR || '.paperroom-data');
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

  const attach = server => {
    server.middlewares.use('/api/model-settings', settings.endpoint);
    server.middlewares.use('/api/format', format);
    server.middlewares.use('/api/images', images);
    server.middlewares.use('/api/ip/format', format);
    server.middlewares.use('/api/ip/images', images);
    server.middlewares.use('/api/assets', assets.endpoint);
    server.middlewares.use('/api/wechat/draft', wechat.draft);
    server.middlewares.use('/api/wechat/settings', wechat.endpoint);
  };

  return {
    server: {
      fs: {
        deny: [
          '.env', '.env.*', '*.{crt,pem}', '**/.git/**',
          '**/paperroom-model-settings.json*', '**/.paperroom-data/**',
          '**/assets/*.img', '**/wechat-draft-*.json', '**/wechat-credentials.json*',
          dataDirectory + '/**',
        ],
      },
    },
    plugins: [{ name: 'paperroom-local-api', configureServer: attach, configurePreviewServer: attach }],
  };
});
