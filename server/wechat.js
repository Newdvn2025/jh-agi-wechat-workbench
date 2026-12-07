import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { isIP } from 'node:net';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { json, readRequest } from './format.js';

const apiBase = 'https://api.weixin.qq.com/cgi-bin/';
const localHost = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i;
const localAddress = new Set(['127.0.0.1','::1','::ffff:127.0.0.1']);
const imageData = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/;
const pngSignature = Buffer.from('89504e470d0a1a0a','hex');
const jpegSignature = Buffer.from('ffd8ff','hex');
const imageHosts = new Set(['mmbiz.qpic.cn','mmbiz.qlogo.cn']);
const unsupportedElements = new Set(['script','style','iframe','object','embed','svg','picture','video','audio','math','base','link','form']);

function fail(message,status=400,details={}) {
  return Object.assign(new Error(message),{status,...details});
}
function metadata(value,label,max,required=false) {
  if (value != null && typeof value !== 'string') throw fail('请检查'+label+'。');
  const text=(value ?? '').trim();
  if ((required && !text) || [...text].length>max || /[\u0000-\u001f\u007f]/.test(text)) {
    throw fail(label+(required?'必填，':'')+'最多 '+max+' 字，请使用单行文字。');
  }
  return text;
}
function uploadInput(value,label,maxBytes) {
  const match=typeof value==='string' && imageData.exec(value);
  if (!match) throw fail(label+'请使用 JPG 或 PNG。');
  const [,format,encoded]=match;
  if (encoded.length>Math.ceil(maxBytes*4/3)+4) throw fail(label+'超出微信图片大小限制。',413);
  const bytes=Buffer.from(encoded,'base64');
  const signature=format==='png' ? pngSignature : jpegSignature;
  if (bytes.length>=maxBytes) throw fail(label+'超出微信图片大小限制。',413);
  if (!bytes.subarray(0,signature.length).equals(signature)) throw fail(label+'的文件内容与格式不符。');
  const form=new FormData();
  form.set('media',new Blob([bytes],{type:'image/'+format}),format==='png'?'picture.png':'picture.jpg');
  return form;
}
function isWechatImage(value) {
  try {
    const url=new URL(value);
    return ['http:','https:'].includes(url.protocol) && !url.username && !url.password && !url.port && imageHosts.has(url.hostname) && !/[<>"'\s]/.test(value);
  } catch {return false;}
}
function articleInput(body) {
  const title=metadata(body?.title,'文章标题',32,true);
  const author=metadata(body?.author,'作者',8);
  const digest=metadata(body?.digest,'摘要',120);
  const html=body?.html;
  if (typeof html!=='string' || !html.trim()) throw fail('请先确认文章正文。');
  const images=new Map();
  let imageCount=0;
  const segments=[];
  let cursor=0;
  for (const tag of html.matchAll(/<([a-z][a-z0-9:-]*)\b(?:"[^"]*"|'[^']*'|[^"'<>])*>/gi)) {
    const name=tag[1].toLowerCase();
    const attributes=[...tag[0].matchAll(/([^\s=/"'<>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=`<>]+)))?/g)].slice(1);
    const unsupported=attributes.some(attribute=>{
      const key=attribute[1].toLowerCase();
      return key==='srcset' || key.startsWith('on') ||
        (key==='style' && /\burl\s*\(/i.test(attribute[2] ?? attribute[3] ?? attribute[4] ?? ''));
    });
    if (unsupported || unsupportedElements.has(name)) throw fail('正文含有无法保留的媒体或外链背景，请先转换为正文内的 JPG 或 PNG。');
    if (name!=='img') continue;
    const sources=attributes.filter(attribute=>attribute[1].toLowerCase()==='src');
    const source=sources.length===1 ? sources[0] : null;
    const value=source?.[2] ?? source?.[3];
    if (!value) throw fail('正文有图片缺少有效地址，请更新图片后再推送。');
    imageCount++;
    if (isWechatImage(value)) continue;
    if (!value.startsWith('data:')) throw fail('第 '+imageCount+' 张图片无法同步，请将它保存到本机后重新插入。');
    if (!images.has(value)) images.set(value,uploadInput(value,'正文第 '+imageCount+' 张图片',1024*1024));
    if (images.size>40) throw fail('单篇文章最多同步 40 张不同的本机图片。',413);
    segments.push(html.slice(cursor,tag.index+source.index),{value});
    cursor=tag.index+source.index+source[0].length;
  }
  segments.push(html.slice(cursor));
  if (imageCount!==(html.match(/<img\b/gi) || []).length) throw fail('正文含有未闭合的图片标签，请刷新预览后重试。');
  return {title,author,digest,cover:uploadInput(body.cover,'封面',2*1024*1024),images,segments};
}

function safeIp(message) {
  if (typeof message!=='string') return '';
  const address=message.match(/(?:invalid\s+ip|\bip)\s*[:：]?\s*([0-9a-f:.]+)/i)?.[1]?.replace(/\.$/,'');
  return address && isIP(address) ? address : '';
}

function wechatFailure(data,operation) {
  const code=Number(data.errcode);
  const ip=code===40164 ? safeIp(data.errmsg) : '';
  const details={apiCode:code,definite:true,...(ip?{ip}:{})};
  if (code===40164) {
    return fail('微信拒绝了服务器出口'+(ip?' IP '+ip:' IP')+'。请将出口 IP 加入公众号的接口 IP 白名单。',403,details);
  }
  if ([48001,50001].includes(code)) return fail('该公众号未开通「'+operation+'」接口权限。',403,details);
  if ([40001,40013,40125].includes(code) && operation==='连接测试') {
    return fail('微信拒绝了公众号凭据，请核对 AppID、AppSecret 和所属公众号。',403,details);
  }
  return fail('微信「'+operation+'」接口返回错误 '+code+'。',502,details);
}

export function wechatDraftEndpoint({appId='',appSecret='',fetcher=fetch,
  ledger=join(homedir(),'.config','paperroom','wechat-draft-ledger')}={}) {
  appId=appId.trim();
  appSecret=appSecret.trim();
  const configured=Boolean(appId && appSecret);
  let tokenCache;
  let pendingToken;
  const pendingDrafts=new Map();

  async function call(path,operation,body,query={},token) {
    const url=new URL(path,apiBase);
    for (const [key,value] of Object.entries(query)) url.searchParams.set(key,value);
    if (token) url.searchParams.set('access_token',token);
    let response,data;
    try {
      const isForm=body instanceof FormData;
      response=await fetcher(url,{
        method:'POST',headers:isForm?{}:{'content-type':'application/json'},
        body:isForm?body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(26000),
      });
      data=await response.json();
    } catch {
      throw fail('微信「'+operation+'」接口连接失败或响应无法读取。',502);
    }
    if (Number(data?.errcode)) throw wechatFailure(data,operation);
    if (!response.ok || !data || typeof data!=='object') throw fail('微信「'+operation+'」接口返回异常。',502);
    return data;
  }
  async function accessToken() {
    if (tokenCache?.expires>Date.now()) return tokenCache.token;
    pendingToken ??= (async()=>{
      const data=await call('stable_token','连接测试',{
        grant_type:'client_credential',appid:appId,secret:appSecret,force_refresh:false,
      });
      if (!data.access_token) throw fail('微信没有返回接口访问凭据。',502);
      tokenCache={token:data.access_token,expires:Date.now()+Math.max(0,Number(data.expires_in)*1000-60000)};
      return tokenCache.token;
    })().finally(()=>{pendingToken=undefined;});
    return pendingToken;
  }
  async function request(path,operation,body,query) {
    const token=await accessToken();
    try {return await call(path,operation,body,query,token);}
    catch(error) {
      if (![40001,40014,42001].includes(error.apiCode)) throw error;
      if (tokenCache?.token===token) tokenCache=undefined;
      return call(path,operation,body,query,await accessToken());
    }
  }
  async function receipt(path) {
    try {return JSON.parse(await readFile(path,'utf8'));}
    catch(error) {if (error.code==='ENOENT') return null; throw error;}
  }
  async function writeReceipt(path,result) {
    const next=path+'.'+randomUUID()+'.tmp';
    try {
      await writeFile(next,JSON.stringify(result),{flag:'wx',mode:0o600});
      await rename(next,path);
    } finally {await rm(next,{force:true}).catch(()=>{});}
  }
  function reuse(current) {
    if (!current.mediaId) throw fail('同一篇内容的草稿提交结果待确认。请先检查公众号草稿箱。',409,{uncertain:true});
    return {...current,reused:true};
  }
  async function verify(mediaId,article) {
    try {
      const stored=(await request('draft/get','核对草稿',{media_id:mediaId})).news_item?.[0];
      if (!stored) return {verified:false,formatVerified:false,verification:'unavailable'};
      const formatVerified=stored.content===article.content;
      const verified=formatVerified && stored.title===article.title &&
        (stored.author || '')===article.author && (!article.digest || stored.digest===article.digest) &&
        (!stored.thumb_media_id || stored.thumb_media_id===article.thumb_media_id);
      return {verified,formatVerified,verification:verified?'match':'changed'};
    } catch {return {verified:false,formatVerified:false,verification:'unavailable'};}
  }

  async function createDraft(path,input) {
    const existing=await receipt(path);
    if (existing) return reuse(existing);
    const urls=new Map();
    for (const [source,file] of input.images) {
      const {url}=await request('media/uploadimg','上传正文图片',file);
      if (!isWechatImage(url)) throw fail('微信没有返回可用的正文图片地址。',502);
      urls.set(source,url.replaceAll('&','&amp;'));
    }
    const content=input.segments.map(segment=>typeof segment==='string' ? segment : 'src="'+urls.get(segment.value)+'"').join('');
    if (Buffer.byteLength(content)>=1024*1024) {
      throw fail('上传图片后的正文 HTML 达到 1 MB，无法继续提交。',413);
    }
    const {media_id:coverId}=await request('material/add_material','上传封面素材',input.cover,{type:'image'});
    if (!coverId) throw fail('微信没有返回封面素材 ID。',502);
    const article={article_type:'news',title:input.title,author:input.author,digest:input.digest,content,
      thumb_media_id:coverId,need_open_comment:0,only_fans_can_comment:0};
    await mkdir(ledger,{mode:0o700,recursive:true});
    try {await writeFile(path,'{}',{mode:0o600,flag:'wx'});}
    catch(error) {
      if (error.code==='EEXIST') return reuse(await receipt(path) || {});
      throw error;
    }
    let mediaId;
    try {
      const data=await request('draft/add','创建草稿',{articles:[article]});
      mediaId=data.media_id;
      if (typeof mediaId!=='string' || !mediaId) throw fail('微信没有返回草稿 ID。',502);
    } catch(error) {
      if (error.definite) {
        await rm(path,{force:true});
        throw error;
      }
      throw fail('微信草稿提交结果暂时无法确认。请先检查公众号草稿箱。',502,{uncertain:true});
    }
    const created={mediaId,verified:false,formatVerified:false,verification:'unavailable'};
    try {await writeReceipt(path,created);} catch {
      return {...created,reused:false};
    }
    const result={mediaId,...await verify(mediaId,article)};
    await writeReceipt(path,result).catch(()=>{});
    return {...result,reused:false};
  }

  return async (req,res)=>{
    const remote=req.socket?.remoteAddress;
    if (!localHost.test(req.headers.host || '') || (remote && !localAddress.has(remote))) {
      return json(res,403,{error:'请通过工作台的本机服务推送公众号草稿。'});
    }
    const check=req.method==='GET' && new URLSearchParams(req.url?.split('?')[1]).get('check')==='1';
    if (req.method==='GET' && !check) return json(res,200,{configured});
    if (req.method!=='POST' && !check) return json(res,405,{error:'此操作需要 POST。'});
    if (!configured) return json(res,503,{configured,error:'尚未设置公众号 AppID 和 AppSecret。'});
    try {
      if (check) {
        await accessToken();
        return json(res,200,{configured,connected:true});
      }
      const body=await readRequest(req,32_000_000);
      const input=articleInput(body);
      const hash=createHash('sha256').update(JSON.stringify([appId,input.title,input.author,input.digest,body.html,body.cover])).digest('hex');
      const path=join(ledger,'wechat-draft-'+hash+'.json');
      const running=pendingDrafts.get(hash);
      if (running) return json(res,200,{...await running,reused:true});
      const work=createDraft(path,input);
      pendingDrafts.set(hash,work);
      try {return json(res,200,await work);}
      finally {pendingDrafts.delete(hash);}
    } catch(error) {
      return json(res,error.status || 500,{
        error:error.status ? error.message : '无法读取或保存本机草稿记录。',
        ...(check ? {configured,connected:false} : {}),
        ...(error.uncertain?{uncertain:true}:{}),
        ...(error.apiCode?{apiCode:error.apiCode}:{}),
        ...(error.ip?{ip:error.ip}:{}),
      });
    }
  };
}
