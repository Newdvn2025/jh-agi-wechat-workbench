import { randomUUID } from 'node:crypto';
import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { json, readRequest } from './format.js';

const uuid=/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
const dataImage=/^data:(image\/(?:png|jpeg|webp));base64,([a-z0-9+/]+={0,2})$/i;
const kinds=new Set(['article','cover','avatar','views','sample','footer','upload','scene','header','poster','illustrationBoard']);

export function assetStore(directory) {
  async function save(image, info={}) {
    const match=typeof image==='string' && dataImage.exec(image);
    if (!match) throw Object.assign(new Error('只支持 PNG、JPEG 或 WebP 图片。'),{status:400});
    const data=Buffer.from(match[2],'base64');
    if (data.length>10_000_000) throw Object.assign(new Error('图片超过 10 MB。'),{status:413});
    const mime=match[1].toLowerCase();
    const isImage=mime==='image/png' ? data.subarray(0,8).toString('hex')==='89504e470d0a1a0a' :
      mime==='image/jpeg' ? data.subarray(0,3).toString('hex')==='ffd8ff' :
      data.subarray(0,4).toString()==='RIFF' && data.subarray(8,12).toString()==='WEBP';
    if (!isImage) throw Object.assign(new Error('图片内容与文件格式不一致。'),{status:400});
    const id=randomUUID();
    const meta={
      id,src:'/api/assets/'+id,mime,kind:kinds.has(info.kind)?info.kind:'upload',
      draftId:typeof info.draftId==='string' && uuid.test(info.draftId) ? info.draftId : '',
      name:typeof info.name==='string' ? info.name.slice(0,100) : '',
      shotId:typeof info.shotId==='string' ? info.shotId.slice(0,100) : '',
      createdAt:new Date().toISOString(),
    };
    await mkdir(directory,{recursive:true,mode:0o700});
    const metadata=join(directory,id+'.json');
    const imagePath=join(directory,id+'.img');
    try {
      await writeFile(imagePath,data,{flag:'wx',mode:0o600});
      await writeFile(metadata+'.tmp',JSON.stringify(meta),{flag:'wx',mode:0o600});
      await rename(metadata+'.tmp',metadata);
    } catch(error) {
      await Promise.allSettled([rm(metadata+'.tmp',{force:true}),rm(imagePath,{force:true})]);
      throw error;
    }
    return meta;
  }

  async function get(id) {
    return JSON.parse(await readFile(join(directory,id+'.json'),'utf8'));
  }

  return {save,async endpoint(req,res) {
    const url=new URL(req.url,'http://localhost');
    const id=url.pathname.replace(/^\//,'');
    try {
      if (req.method==='GET' && uuid.test(id)) {
        const meta=await get(id);
        const data=await readFile(join(directory,id+'.img'));
        res.writeHead(200,{'content-type':meta.mime,'content-length':data.length,
          'cache-control':'private, max-age=31536000, immutable','x-content-type-options':'nosniff'});
        res.end(data);
        return;
      }
      if (id) return json(res,404,{error:'找不到这张本地图片。'});
      if (req.method==='POST') {
        const input=await readRequest(req,14_000_000);
        return json(res,201,{asset:await save(input?.image,input ?? {})});
      }
      if (req.method!=='GET') return json(res,405,{error:'图片库操作无效。'});
      const files=await readdir(directory).catch(error=>{
        if (error.code==='ENOENT') return [];
        throw error;
      });
      const draftId=url.searchParams.get('draftId');
      const kind=url.searchParams.get('kind');
      const entries=await Promise.all(files.filter(file=>file.endsWith('.json')&&uuid.test(file.slice(0,-5)))
        .map(file=>get(file.slice(0,-5))));
      const assets=entries.filter(item=>(!draftId || draftId===item.draftId)&&(!kind || kind===item.kind))
        .sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
      return json(res,200,{assets});
    } catch(error) {
      const status=error.status || (error.code==='ENOENT'?404:500);
      return json(res,status,{error:error.status?error.message:status===404?'找不到这张本地图片。':'本地图片库读取或写入失败。'});
    }
  }};
}
