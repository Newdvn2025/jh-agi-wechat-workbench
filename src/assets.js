import { requestAI } from './format-ui.js';

export async function listAssets({draftId,kind}={}) {
  const params=new URLSearchParams();
  if (draftId) params.set('draftId',draftId);
  if (kind) params.set('kind',kind);
  const response=await fetch('/api/assets?'+params,{signal:AbortSignal.timeout(5000)});
  const result=await response.json();
  if (!response.ok) throw new Error(result.error);
  return result.assets;
}

export async function storeAsset(image,{draftId,kind,name,shotId}={}) {
  const {asset}=await requestAI('assets',{image,draftId,kind,name,shotId});
  return asset;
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

export function imageDataUrl(source,{mime='image/png',maxWidth=1600,maxBytes=1_000_000}={}) {
  return new Promise((resolve,reject)=>{
    const image=new Image();
    if (!source.startsWith('data:')) image.crossOrigin='anonymous';
    image.onload=()=>{
      try {
        const canvas=document.createElement('canvas');
        const ratio=Math.min(1,maxWidth/Math.max(image.naturalWidth,image.naturalHeight));
        for (const scale of [1,.8,.6,.45,.32]) {
          canvas.width=Math.max(1,Math.round(image.naturalWidth*ratio*scale));
          canvas.height=Math.max(1,Math.round(image.naturalHeight*ratio*scale));
          const context=canvas.getContext('2d');
          if (mime==='image/jpeg') {
            context.fillStyle='#fff';
            context.fillRect(0,0,canvas.width,canvas.height);
          }
          context.drawImage(image,0,0,canvas.width,canvas.height);
          const result=canvas.toDataURL(mime,.88);
          if (result.length * .75 <= maxBytes) return resolve(result);
        }
        reject(new Error('图片压缩后仍超过公众号上传上限。'));
      } catch {reject(new Error('图片无法读取，请先上传到本地图片库。'));}
    };
    image.onerror=()=>reject(new Error('有图片无法读取。请确认图片还在本地，或将外链图片下载后重新上传。'));
    image.src=source;
  });
}
