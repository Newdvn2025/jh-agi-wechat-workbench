import { imageDataUrl } from './assets.js';
import { requestAI } from './format-ui.js';
import { ipStarPosterSteps } from './ip-placements.js';

export const starPosterDemo = (import.meta.env?.BASE_URL || '/')+'ip-footer-templates/star-poster-demo.jpg';

export function starPosterCopy(ip) {
  const name=(ip.footerAuthor?.trim() || ip.name?.trim() || '').slice(0,40);
  const headline=ip.footerTitle?.trim().slice(0,80) || '关注'+name+'\n顺手加个星标';
  const custom=ip.cta?.split(/\r?\n/).map(step=>step.trim().slice(0,22)).filter(Boolean) || [];
  const steps=ipStarPosterSteps.split('\n').map((step,index)=>custom[index] || step);
  return {name,headline,steps};
}

export async function generateStarPoster(ip,colors,{draftId,characterStyle}={}) {
  const avatar=ip.image || ip.referencePhoto;
  const {name,headline,steps}=starPosterCopy(ip);
  if (!avatar || !name) throw new Error('请先设置自己的 IP 头像和公众号名称。');
  const references=await Promise.all([avatar,starPosterDemo].map(src=>
    imageDataUrl(src,{mime:'image/jpeg',maxWidth:1440,maxBytes:2_000_000})));
  const prompt=[
    '一次生成一整张可直接用于公众号文末的 16:9 横版「关注加星标」海报，人物、中文标题、四个步骤都画在同一张图里。',
    '第一张图是唯一的角色身份参考，保留其脸型、发型、眼镜或其他辨识特征并延续其材质画法。第二张图只作为已选海报风格的参考，学习破纸、角色破框、手工阴影、标题与四角步骤卡的视觉节奏。更换为第一张图的角色和下面的准确文字，不使用第二张图的人物、头像、账号名和配色。',
    characterStyle && '角色视觉：'+characterStyle,
    '奶油色纸纹背景，撕开的品牌主色纸洞里有一个大幅半身角色探身指向一枚亮星。人物在中央，肩膀、头发和手伸出撕纸开口。下方撕纸字幅与角色相叠，四角放独立且简洁的步骤小插画，加入少量手绘连线。',
    '品牌主色 '+colors.color+'，强调色 '+colors.accent+'。大幅文字与背景保持清晰反差，手机上优先读到关注和星标。画面四边留安全区。',
    '主标题逐字使用：'+JSON.stringify(headline)+'。账号名逐字使用：'+JSON.stringify(name)+'。',
    '四步按左上、右上、左下、右下排列，每格只出现对应的编号与短句：'+steps.map((step,index)=>(index+1)+' '+step).join('；')+'。',
    '用原创建议图标表现账号名片、三点菜单、星标和完成，保证看得懂。不要复制真实应用界面，不要加入其他账号名、二维码、平台标志、粉丝数或水印。',
  ].filter(Boolean).join('\n');
  const {image,warning}=await requestAI('images',{kind:'starPoster',prompt,references,draftId,name:name+' · 关注星标海报'});
  return {image,warning};
}
