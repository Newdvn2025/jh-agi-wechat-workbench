import { readFile, mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { destination, json, readRequest } from './format.js';

export const regions = {
  'cn-beijing': {label:'中国大陆 · 北京',host:'dashscope.aliyuncs.com'},
  'ap-southeast-1': {label:'新加坡',host:'dashscope-intl.aliyuncs.com'},
  'cn-hongkong': {label:'中国香港',host:'cn-hongkong.dashscope.aliyuncs.com'},
  'us-east-1': {label:'美国 · 弗吉尼亚',host:'dashscope-us.aliyuncs.com'},
};
const models = ['qwen4-max','qwen3.7-plus','qwen3.8-flash'];
const defaultRegion = 'cn-beijing';
const workspacePattern = /^(?:[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?)?$/i;
const localHost = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i;
const settingsPath = join(homedir(),'.config','paperroom','paperroom-model-settings.json');

function bail(message,status=400) {
  throw Object.assign(new Error(message),{status});
}

function normalizeKey(input) {
  if (input === undefined) return '';
  if (typeof input !== 'string') bail('请粘贴 API Key 的文本。');
  let key=input.replace(/[\u200b-\u200d\ufeff]/g,'').trim();
  key=key.replace(/^(?:authorization:\s*)?bearer\s+/i,'').trim();
  if (/^(?:"[^"]*"|'[^']*'|“[^”]*”|‘[^’]*’)$/.test(key)) key=key.slice(1,-1).trim();
  if (key && !/^[\x21-\x7e]+$/.test(key)) bail('Key 中间有空格、换行或非英文字符。请复制控制台中完整的 Key。');
  return key;
}

export function modelSettings(env,{path=settingsPath,fetcher=fetch,testModels={}}={}) {
  const envWorkspace=env.DASHSCOPE_WORKSPACE_ID || '';
  const defaults={
    apiKey:env.PAPERROOM_AI_API_KEY || env.DASHSCOPE_API_KEY || '',
    region:defaultRegion,
    workspace:workspacePattern.test(envWorkspace) ? envWorkspace : '',
    model:env.PAPERROOM_AI_MODEL || models[0],
  };
  const imageModel=env.PAPERROOM_AI_IMAGE_MODEL || 'qwen-image-3.0-pro';
  const standardImageModel=env.PAPERROOM_AI_IMAGE_STANDARD_MODEL || 'qwen-image-3.0';

  async function load() {
    try {return JSON.parse(await readFile(path,'utf8'));}
    catch(error) {if (error.code==='ENOENT') return null; throw error;}
  }

  function resolve(saved) {
    const options=saved || defaults;
    const {region,workspace,apiKey:key,model}=options;
    const domain=workspace ? workspace+'.'+region+'.maas.aliyuncs.com' : regions[region].host;
    const base='https://'+domain+'/compatible-mode/v1';
    const imageBase=!saved && (env.PAPERROOM_AI_IMAGE_BASE_URL || env.PAPERROOM_AI_BASE_URL);
    return {
      text:{key,model,base:(!saved && env.PAPERROOM_AI_BASE_URL) || base},
      image:{key,model:imageModel,standardModel:standardImageModel,
        ...(imageBase ? {base:imageBase} : {nativeBase:'https://'+domain})},
    };
  }
  function describe(saved) {
    const active=saved || defaults;
    const setup=saved || {region:defaultRegion,workspace:'',model:models[0]};
    return {
      configured:Boolean(active.apiKey), saved:Boolean(saved),
      region:setup.region, workspace:setup.workspace, model:setup.model, activeModel:active.model,
      regions:Object.entries(regions).map(([id,{label}])=>({id,label})),
      imageModel,standardImageModel,
      testModels,
    };
  }
  function validate(input,saved) {
    const key=normalizeKey(input.key) || saved?.apiKey;
    if (!key) bail('请先填写百炼 API Key。');
    if (/^sk-sp-/i.test(key)) {
      bail('这是百炼套餐专用 Key（sk-sp-）。请在百炼的「API Key 管理」复制按量付费通用 Key。',422);
    }
    const region=input.region ?? saved?.region ?? defaultRegion;
    const workspace=input.workspace ?? saved?.workspace ?? '';
    const model=input.model ?? saved?.model ?? models[0];
    if (!Object.hasOwn(regions,region) || ![...models,saved?.model].includes(model) || typeof workspace!=='string' || !workspacePattern.test(workspace)) {
      bail('请检查模型、地域与业务空间 ID。');
    }
    return {apiKey:key,region,workspace,model};
  }
  async function save(config) {
    const temporary=path+'.'+randomUUID()+'.tmp';
    await mkdir(dirname(path),{recursive:true,mode:0o700});
    try {
      await writeFile(temporary,JSON.stringify(config),{mode:0o600,flag:'wx'});
      await rename(temporary,path);
    } finally {await rm(temporary,{force:true});}
  }
  async function test(config,region) {
    const {key,base,model}=config.text;
    let response;
    try {
      response=await fetcher(destination(base,'/chat/completions'),{
        method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+key},
        body:JSON.stringify({model,messages:[{role:'user',content:'Reply OK.'}],enable_thinking:false,max_completion_tokens:32}),
        redirect:'error',signal:AbortSignal.timeout(18000),
      });
    } catch {
      bail('连接百炼失败或超时，请稍后重试。',502);
    }
    if (!response.ok) await response.body?.cancel();
    const regionLabel=region ? regions[region].label : '环境配置的接入地址';
    if (response.status===401) bail('百炼返回 401（'+regionLabel+'）。请核对 Key 是否完整；如果 Key 来自其他地域，请展开「高级设置」切换。',422);
    if (response.status===403 || response.status===404) bail('百炼返回 '+response.status+'（'+regionLabel+'）。请检查当前 Key 对 '+model+' 的权限和该地域的模型可用性。',422);
    if (response.status===429) bail('百炼返回 429。请检查账户额度或稍后重试。',429);
    if (!response.ok) bail('文字模型返回 HTTP '+response.status+'。请检查模型权限与用量。',502);
    const result=await response.json().catch(()=>null);
    if (!result?.choices?.[0]?.message?.content?.trim()) bail('百炼未返回可验证的文字结果，请稍后重试。',502);
  }
  return {
    async current() {return resolve(await load());},
    async endpoint(req,res) {
      if (!localHost.test(req.headers.host || '')) return json(res,403,{error:'请在本机打开模型设置。'});
      try {
        const saved=await load();
        if (req.method==='GET') return json(res,200,describe(saved));
        if (req.method!=='POST') return json(res,405,{error:'此操作需要 POST。'});
        const input=await readRequest(req,4096);
        if (input?.action==='reset') {
          await rm(path,{force:true});
          return json(res,200,describe(null));
        }
        if (input?.action!=='test' && input?.action!=='save') bail('模型设置操作无效。');
        if (input.action==='test' && !normalizeKey(input.key) && !saved && defaults.apiKey) {
          if (/^sk-sp-/i.test(defaults.apiKey) && !env.PAPERROOM_AI_BASE_URL) {
            bail('环境中配置的是百炼套餐专用 Key（sk-sp-）。请填写按量付费通用 Key。',422);
          }
          await test(resolve(null));
          return json(res,200,{ok:true});
        }
        const config=validate(input,saved);
        await test(resolve(config),config.region);
        if (input.action==='test') return json(res,200,{ok:true});
        await save(config);
        return json(res,200,describe(config));
      } catch(error) {
        return json(res,error.status || 502,{error:error.status ? error.message : '模型设置暂时无法读取、保存或连接。'});
      }
    },
  };
}
