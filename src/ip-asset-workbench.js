import { ipIdentityPrompt } from './ip-studio.js';

export const ipAssetKinds = [
  {id:'scene',label:'角色一致性试拍',description:'对照头像母版，检查角色换了动作、衣着或工作环境后是否仍然可辨认。'},
  {id:'header',label:'公众号刊头',description:'用于文章开头的横向品牌图。'},
  {id:'cover',label:'公众号首发封面',description:'用于公众号发布和分享，兼顾横图与方形裁切。'},
  {id:'article',label:'正文配图',description:'把真实文章里一个值得画出来的场景或步骤做成插图。'},
  {id:'footer',label:'文末介绍卡',description:'把定稿头像和主页简介带到文章末尾。'},
  {id:'poster',label:'IP 全景海报',description:'将账号定位、头像、配色、场景和公众号应用画成一张完整海报。'},
];
export const ipAssetStatuses = {
  draft:'待确认',
  confirmed:'已确认',
  previous:'曾确认',
  outdated:'待重做',
};

const trim = (value,max) => typeof value==='string' ? value.trim().slice(0,max) : '';
const source = value => typeof value==='string' ? value.trim() : '';

export function normalizeIpAssetProject(value) {
  const project = value || {};
  const palette = Array.isArray(project.palette) ? project.palette : [];
  const topics = Array.isArray(project.topics) ? project.topics : [];
  return {
    platform:'wechat',
    topics:topics.map(topic=>trim(topic,80)).filter(Boolean).slice(0,3),
    palette:[...new Set(palette.map(color=>trim(color,24).toUpperCase()).filter(color=>/^#[0-9A-F]{6}$/.test(color)))].slice(0,5),
    articleTitle:trim(project.articleTitle,120),
    articleBrief:trim(project.articleBrief,2000),
    sceneBrief:trim(project.sceneBrief,600),
    avatarApproved:source(project.avatarApproved),
    consistencyApproved:source(project.consistencyApproved),
    assets:Object.fromEntries(ipAssetKinds.map(({id})=>{
      const entries=project.assets?.[id];
      return [id,Array.isArray(entries) ? entries.filter(entry=>source(entry?.src)).map((entry,index)=>({
        src:source(entry.src),
        version:Number.isSafeInteger(entry.version) && entry.version>0 ? entry.version : entries.length-index,
        status:Object.hasOwn(ipAssetStatuses,entry.status) ? entry.status : 'draft',
        createdAt:trim(entry.createdAt,40),
      })) : []];
    })),
  };
}

const assetDirections = {
  scene:'生成一张横向角色一致性试拍图。以自然分隔的三格呈现同一角色，分别变化衣着、手部动作或工作环境。每格人物的头肩清楚可辨，至少一格略侧身，采用一致的渲染风格与取景距离，便于和头像母版并排检查。角色固定的服饰或配饰不可替换。只画画面，无文字。',
  header:'生成一张公众号文章刊头横图。用同一角色的上半身或一个有辨识度的动作承接文章主题，保持品牌色与简洁留白。重要元素远离画幅边缘，手机缩小后主体依旧清晰。为随后排版的标题留出一侧干净背景，图内不绘制标题或文字。',
  cover:'生成一张公众号首发封面横图，把文章最具象的主题画成一个主体明确的场景。角色和关键道具放在画面中央的方形安全区域，保证左右裁掉后仍能读图。图内无文字。',
  article:'生成一张正文横版配图，选择文章摘要里一个明确的动作、物件或步骤关系来表达。使用同一角色，通过画面交代这个内容点。只有素材明确给出数据、标签或步骤时才使用原值；没有来源的数据一律不画。无题注和水印。',
  footer:'生成一张横向文末介绍卡。角色头像或半身像留在一侧，品牌配色负责层次，另一侧做成手机易读的简介区。只使用给定的账号名和主页简介，保持中文正确清楚。没有简介就为后续排版留白。无二维码、假按钮、关注量或平台标识。',
  poster:'直接生成一张完整的纵向个人 IP 全景海报。布局包含居中的头像主视觉、定位与配色色样、一组同角色动作与工作场景，以及公众号刊头、封面和文末卡的视觉应用示意。头像用明确圆形小图辅助检查。账号名与一句话定位作为主要文字，内容主题可只用短词；使用给定中文，避免长段文字。视觉应用是海报中的原创示意，无真实账号界面、二维码、水印或虚构数据。',
};

export function ipAssetPrompt({kind,ip,project,hasScene=false,direction=''}) {
  if (!Object.hasOwn(assetDirections,kind)) throw new Error('未知的 IP 素材类型。');
  const {palette,topics,articleTitle,articleBrief,sceneBrief}=normalizeIpAssetProject(project);
  return [
    ipIdentityPrompt(ip,true),
    hasScene
      ? '第一张参考图是已经确认的头像母版。第二张是通过核对的工作场景试拍，只从中复用角色一致性、允许的动作空间和画法。身份以头像母版为准。'
      : '附图是已经确认的头像母版，以它为唯一的角色身份参考。',
    '保持固定的脸型、发型、眉眼和关键配饰，或虚拟角色的物种、剪影和标志。在新姿势和新环境下保持同一角色与同一画法。',
    trim(ip.name,80) && '账号名称：'+trim(ip.name,80),
    trim(ip.bio,300) && '主页简介：'+trim(ip.bio,300),
    palette.length && '品牌配色：'+palette.join('、')+'。品牌色用于背景与点缀，保留角色自身配色。',
    topics.length && '内容主题：'+topics.join('；'),
    articleTitle && '本篇真实文章：'+articleTitle,
    articleBrief && '文章内容或画面要点：'+articleBrief,
    kind==='scene' && sceneBrief && '本次希望测试的变化：'+sceneBrief,
    assetDirections[kind],
    trim(direction,600) && '本轮修改：'+trim(direction,600),
  ].filter(Boolean).join('\n');
}
