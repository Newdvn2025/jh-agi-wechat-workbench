import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { dirname } from 'node:path';
import { json, readRequest } from './format.js';

export function wechatSettings(path, defaults, createPublisher) {
  async function load() {
    try { return JSON.parse(await readFile(path,'utf8')); }
    catch (error) { if (error.code==='ENOENT') return null; throw error; }
  }
  let current, publisher;
  return {
    async draft(req,res) {
      let config;
      try { config=await load() || defaults; }
      catch { return json(res,503,{error:'无法读取公众号密钥设置。'}); }
      if (!publisher || current.appId!==config.appId || current.appSecret!==config.appSecret) {
        current=config;
        publisher=createPublisher(config);
      }
      return publisher(req,res);
    },
    async endpoint(req,res) {
      if (!/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(req.headers.host || '') ||
          !['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)) {
        return json(res,403,{error:'请通过本机服务配置公众号密钥。'});
      }
      try {
        const saved=await load();
        const active=saved || defaults;
        const describe=(source,stored)=>({appId:source.appId || '',configured:Boolean(source.appId && source.appSecret),saved:stored});
        if (req.method==='GET') return json(res,200,describe(active,Boolean(saved)));
        if (req.method!=='POST') return json(res,405,{error:'请使用 POST 保存。'});
        const body=await readRequest(req,4096);
        if (body?.action==='reset') {
          await rm(path,{force:true});
          return json(res,200,describe(defaults,false));
        }
        const appId=typeof body?.appId==='string' ? body.appId.trim() : '';
        const typedSecret=typeof body?.appSecret==='string' ? body.appSecret.trim() : '';
        const appSecret=typedSecret || (active.appId===appId ? active.appSecret : '');
        if (!/^wx[\da-z]{16}$/i.test(appId) || !/^[\x21-\x7e]{1,256}$/.test(appSecret || '')) {
          return json(res,400,{error:'请填写完整的公众号 AppID 和 AppSecret。更换 AppID 时需同时填写对应的 AppSecret。'});
        }
        const temporary=path+'.'+randomUUID()+'.tmp';
        await mkdir(dirname(path),{recursive:true,mode:0o700});
        try {
          await writeFile(temporary,JSON.stringify({appId,appSecret}),{flag:'wx',mode:0o600});
          await rename(temporary,path);
        } finally { await rm(temporary,{force:true}); }
        return json(res,200,describe({appId,appSecret},true));
      } catch(error) {
        return json(res,error.status || 500,{error:error.status ? error.message : '公众号密钥设置读取或保存失败。'});
      }
    },
  };
}
