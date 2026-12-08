import { wechatSettings } from './server/wechat-settings.js';
import { wechatDraftEndpoint } from './server/wechat.js';
import { resolve } from 'node:path';
import { assetStore } from './server/assets.js';
import { defineConfig, loadEnv } from 'vite';
import { destination, formatEndpoint, json } from './server/format.js';
import { imageEndpoint } from './server/image.js';
import { modelSettings } from './server/model-settings.js';

export default defineConfig(({mode})=>{
  const env=loadEnv(mode,process.cwd(),['PAPERROOM_','DASHSCOPE_API_KEY','DASHSCOPE_WORKSPACE_ID']);
  const dataDirectory=resolve(process.cwd(),env.PAPERROOM_DATA_DIR || '.paperroom-data');
  const assets=assetStore(resolve(dataDirectory,'assets'));
  const magpieBase=env.PAPERROOM_MAGPIE_BASE_URL;
  if (magpieBase && !['127.0.0.1','localhost','[::1]'].includes(destination(magpieBase,'/chat/completions')?.hostname)) {
    throw new Error('PAPERROOM_MAGPIE_BASE_URL 必须是本机 Magpie 网关地址。');
  }
  const magpie={base:magpieBase,key:'magpie-paperroom'};
  const testModels={
    text:magpieBase && env.PAPERROOM_MAGPIE_TEXT_MODEL,
    image:magpieBase && env.PAPERROOM_MAGPIE_IMAGE_MODEL,
  };
  const settings=modelSettings(env,{path:resolve(dataDirectory,'paperroom-model-settings.json'),testModels});
  const wechat=wechatSettings(resolve(dataDirectory,'wechat-credentials.json'),{
    appId:env.PAPERROOM_WECHAT_APP_ID,appSecret:env.PAPERROOM_WECHAT_APP_SECRET,
  },config=>wechatDraftEndpoint({...config,ledger:resolve(dataDirectory,'wechat-drafts')}));
  const withSettings=(create,kind)=>async(req,res)=>{
    let config;
    try {config=await settings.current();}
    catch {return json(res,503,{error:'无法读取本机模型设置。'});}
    return create(config[kind])(req,res);
  };
  const format=testModels.text
    ? formatEndpoint({...magpie,model:testModels.text,provider:'Magpie'})
    : withSettings(formatEndpoint,'text');
  const images=testModels.image
    ? imageEndpoint({...magpie,model:testModels.image,standardModel:testModels.image,magpie:true,saveAsset:assets.save})
    : withSettings(config=>imageEndpoint({...config,saveAsset:assets.save}),'image');
  const attach=server=>{
    server.middlewares.use('/api/model-settings',settings.endpoint);
    server.middlewares.use('/api/format',format);
    server.middlewares.use('/api/assets',assets.endpoint);
    server.middlewares.use('/api/wechat/draft',wechat.draft);
    server.middlewares.use('/api/wechat/settings',wechat.endpoint);
    server.middlewares.use('/api/images',images);
    server.middlewares.use('/api/ip/format',format);
    server.middlewares.use('/api/ip/images',images);
  };
  return {
    server:{fs:{deny:['.env','.env.*','*.{crt,pem}','**/.git/**','**/paperroom-model-settings.json*','**/.paperroom-data/**','**/assets/*.img','**/wechat-draft-*.json','**/wechat-credentials.json*',dataDirectory+'/**']}},
    plugins:[{name:'paperroom-ai',configureServer:attach,configurePreviewServer:attach}],
  };
});
