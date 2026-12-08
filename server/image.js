import { destination, json, readRequest } from './format.js';

const imageData = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
const sizes = { avatar:'1024x1024', avatarGrid:'1024x1024', views:'1536x1024', sample:'1280x720',
  scene:'1536x1024', header:'1344x576', article:'1280x720', cover:'1350x600', footer:'1200x600', poster:'1024x1536',
  illustrationBoard:'1536x1280', starPoster:'1536x864' };
const magpieSizes = { cover:'1360x608', footer:'1200x608' };

function magpieImageRequest({model,prompt,size,references,key}) {
  const payload={model,prompt,size,n:1,output_format:'png'};
  const headers={authorization:'Bearer '+key};
  if (!references.length) {
    return {headers:{...headers,'content-type':'application/json'},body:JSON.stringify(payload)};
  }
  const form=new FormData();
  for (const [name,value] of Object.entries(payload)) form.set(name,String(value));
  references.forEach((reference,index)=>{
    const [type,encoded]=reference.slice(5).split(';base64,');
    const extension=type.split('/')[1];
    form.append('image[]',new Blob([Buffer.from(encoded,'base64')],{type}),'reference-'+(index+1)+'.'+extension);
  });
  return {headers,body:form};
}

export function imageEndpoint({base,nativeBase,key,model,standardModel,saveAsset,magpie=false},fetcher = fetch) {
  const url = nativeBase ? new URL('/api/v1/services/aigc/multimodal-generation/generation',nativeBase) : destination(base,'/images/generations');
  const editUrl = magpie ? destination(base,'/images/edits') : null;
  const configured = Boolean(url && key);
  return async (req,res)=>{
    if (req.method === 'GET') return json(res,200,{configured,model,standardModel});
    if (req.method !== 'POST') return json(res,405,{error:'此操作需要 POST。'});
    if (!configured) return json(res,503,{error:'请在工作台的「模型设置」填写百炼 API Key。'});
    try {
      const body = await readRequest(req,10_000_000);
      const {kind,prompt,references = []} = body ?? {};
      if (!Object.hasOwn(sizes,kind) || typeof prompt !== 'string' || !prompt.trim() || prompt.length > 8000 ||
          !Array.isArray(references) || references.length > 2 ||
          references.some(image=>typeof image !== 'string' || !imageData.test(image)) ||
          (kind==='views' && !references.length)) {
        return json(res,400,{error:'图片用途、提示词或角色参考图有误。'});
      }
      const chosenModel=['article','footer'].includes(kind) && !references.length ? standardModel : model;
      const size=sizes[kind];
      const payload = nativeBase ? {
        model:chosenModel,
        input:{messages:[{role:'user',content:[...references.map(image=>({image})),{text:prompt}]}]},
        parameters:{size:size.replace('x','*'),n:1,response_format:'b64_json',prompt_extend:false},
      } : {
        model:chosenModel,prompt,size,n:1,response_format:'b64_json',prompt_extend:false,
        ...(references.length ? {image:references} : {}),
      };
      const upstream=magpie
        ? magpieImageRequest({model:chosenModel,prompt,size:magpieSizes[kind] || size,references,key})
        : {headers:{'content-type':'application/json',authorization:'Bearer '+key},body:JSON.stringify(payload)};
      const response = await fetcher(editUrl && references.length ? editUrl : url,{
        method:'POST',...upstream,
        signal:AbortSignal.timeout(magpie ? 310000 : 170000),redirect:'error',
      });
      if (!response.ok && magpie) {
        await response.body?.cancel();
        return json(res,502,{error:'Magpie 生图返回 HTTP '+response.status+'，请检查所选生图模型和额度。'});
      }
      if (response.status === 401) return json(res,502,{error:'百炼拒绝了当前 API Key（401）。请检查密钥及匹配的业务空间。'});
      if (!response.ok) return json(res,502,{error:'生图模型返回 HTTP '+response.status+'，请检查权限和用量。'});
      const data=await response.json();
      const image=nativeBase ? data.output?.choices?.[0]?.message?.content?.find(item=>item.image)?.image :
        'data:image/png;base64,' + (data.data?.[0]?.b64_json || '');

      if (typeof image!=='string' || !imageData.test(image)) return json(res,502,{error:'生图服务没有返回可用图片。'});
      if (saveAsset && kind!=='avatarGrid' && body.store!==false) {
        try {
          const asset=await saveAsset(image,{kind:kind==='starPoster'?'footer':kind,draftId:body.draftId,shotId:body.shotId,name:body.name});
          return json(res,200,{asset,image:asset.src});
        } catch {
          return json(res,200,{image,warning:'图片已生成，但没有写入本地图片库。请立即下载备份。'});
        }
      }
      return json(res,200,{image});
    } catch(error) {
      return json(res,error.status || 502,{error:error.status ? error.message :
        magpie ? 'Magpie 生图连接失败或超时，请检查本机网关是否正在运行。' : '生图服务连接失败或超时。'});
    }
  };
}
