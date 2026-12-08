import { renderArticle, readImage } from './document.js';
import { demoIp, demoShots, ipTutorial, planIllustrations } from './ip-prompts.js';

const uses = { opening:'开篇插图', chapter:'章节插图', ending:'文末插图' };
export const originalStudioSlots = Object.keys(uses);
export { demoIp, ipTutorial };

export function studioLayout(studio) {
  return { ...studio.articleStyle, ip:{...studio.ip} };
}

export function articleKey(markdown) {
  let hash=2166136261;
  for (let i=0;i<markdown.length;i+=1) hash=Math.imul(hash^markdown.charCodeAt(i),16777619);
  return markdown.length+'-'+(hash>>>0).toString(36);
}

export function generateStudioShots({title,markdown,ip,slots,visualStyle,curatedDemo,ordinary,illustrationScheme}) {
  const usesCurated = curatedDemo && ip.name===demoIp.name && ip.anchors===demoIp.anchors;
  const footers = {
    follow:'为文末关注图留一个干净的文字区，由编辑后期排入一句关注理由。角色用邀请式动作，图中不模拟可点击的按钮和账号界面。',
    bio:'为作者简介图留下头像或短介绍的位置。角色拿着能代表其内容方向的一件物品，背景低信息密度。',
    star:'为星标引导图预留两列空白区，可后期放入准确的操作步骤。角色通过手势引导阅读方向，不绘制虚构账号界面或二维码。',
    note:'按刊末寄语图处理，角色以收起道具或挥手的动作结束，预留放一句落款的空间。',
  };
  return planIllustrations({
    title,markdown,ip:ordinary?{}:ip,slots,style:visualStyle==='跟随 IP 风格' ? '' : visualStyle,
    shots:usesCurated ? demoShots : [],scheme:ordinary ? null : illustrationScheme,
  }).map(shot=>!ordinary && shot.kind==='ending' && footers[ip.footerLayout] ? {
    ...shot,prompt:shot.prompt+'\n文末用途：'+footers[ip.footerLayout],
  } : shot);
}

function markerFor(shot) {
  const marker = document.createElement('aside');
  marker.className = 'studio-marker';
  marker.dataset.studioMarker=shot.id;
  const label = document.createElement('strong');
  label.textContent = uses[shot.kind];
  marker.append(label,document.createTextNode(shot.placement));
  if (shot.image && !shot.inserted) {
    const image = document.createElement('img');
    image.src=shot.image;
    image.alt=shot.purpose;
    marker.append(image);
  }
  return marker;
}

function articleChild(article,element) {
  let item=element;
  while (item.parentElement!==article && item.parentElement) item=item.parentElement;
  return item;
}

function chapterAnchor(article,heading,placement) {
  const start=articleChild(article,heading);
  const boundary=heading.tagName==='H2' ? 'h1,h2,[aria-label="文章页尾"]' : 'h1,h2,h3,[aria-label="文章页尾"]';
  const selector=placement.includes('表格') ? 'table' : placement.includes('清单') ? 'ol,ul' : 'p,blockquote';
  for (let item=start.nextElementSibling;item;item=item.nextElementSibling) {
    if (item.matches(boundary) || item.querySelector(boundary)) break;
    if (item.matches(selector) || item.querySelector(selector)) return item;
  }
  return start;
}

export function studioPreview(studio) {
  const blocks = studio.blocks.some(block=>(typeof block==='string' ? block : block.markdown).trim()) ? studio.blocks : ['请先在编辑器里添加文章正文，再回来设计配图。'];
  const article = renderArticle(blocks,studio.ordinary ? studio.articleStyle : studioLayout(studio));
  if (studio.tab!=='prompts' || studio.dirty) return article;
  const h1 = article.querySelector('h1');
  const foot = article.querySelector('[aria-label="文章页尾"]');
  for (const shot of studio.shots) {
    const marker = markerFor(shot);
    if (shot.kind==='opening') {
      const firstChapter = article.querySelector('h2,h3');
      if (firstChapter) articleChild(article,firstChapter).before(marker);
      else if (h1) h1.after(marker);
      else article.prepend(marker);
    } else if (shot.kind==='chapter') {
      const heading = [...article.querySelectorAll('h2,h3')].find(element=>element.textContent.includes(shot.heading));
      if (heading) chapterAnchor(article,heading,shot.placement).after(marker);
    } else if (foot) foot.before(marker);
    else article.append(marker);
  }
  return article;
}

export function ipIdentityPrompt(ip, hasReference) {
  return [
    hasReference
      ? '保持形象参考中同一角色的轮廓、比例、配色及辨识元素。'
      : '根据文字设计一个原创角色，明确轮廓、比例和辨识元素。',
    ip.type==='real' ? '真人 IP，保留脸型、五官和发型。' : ip.type==='virtual' ? '虚拟 IP，保留设定中的物种或物件形态，不擅自改成人物。' : '',
    ip.role && '角色定位与用途：'+ip.role,
    ip.appearance && '角色外观：'+ip.appearance,
    ip.anchors && '必须保留：'+ip.anchors,
    ip.variation && '可随场景变化：'+ip.variation,
    ip.avoid && '避免：'+ip.avoid,
    (ip.portraitStyle || ip.style) && '角色画风：'+[ip.portraitStyle,ip.style].filter(Boolean).join('，'),
  ].filter(Boolean).join('\n');
}

export function ipDesignPrompt(ip) {
  return [
    '原创角色设定图，使用干净的浅色背景。将同一角色的正面、侧面和背面水平排列，三视图姿态自然、尺寸相同，完整显示轮廓和配件。',
    '角色名称：'+ip.name,
    ip.role && '身份与行为动机：'+ip.role,
    ip.appearance && '外观：'+ip.appearance,
    ip.anchors && '必须固定的辨识元素：'+ip.anchors,
    ip.style && '视觉表现：'+ip.style,
    ip.avoid && '避免：'+ip.avoid,
    '遵循一致的造型、比例、配色和配件位置。光线均匀，画面只显示角色设定，不加标题、签名或水印。',
  ].filter(Boolean).join('\n');
}

export function promptPacket(studio,shots = studio.shots) {
  return `# ${studio.title} · 配图提示词\n\nIP：${studio.ordinary ? '普通配图' : (studio.ip.name || '未命名 IP')}\n\n` + shots.map((shot,index)=>
    `## ${index+1}. ${uses[shot.kind]}｜${shot.heading}\n\n放置：${shot.placement}\n\n用途：${shot.purpose}\n\n${shot.prompt}`).join('\n\n---\n\n');
}

export async function fitStudioImage(file) {
  const img = new Image();
  img.src = typeof file==='string' ? file : await readImage(file);
  await img.decode();
  const ratio = Math.min(1,1200/Math.max(img.naturalWidth,img.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio));
  canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio));
  canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
  return canvas.toDataURL('image/webp',.84);
}
