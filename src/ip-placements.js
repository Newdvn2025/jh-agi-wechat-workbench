import { readableOn } from './appearance.js';

export const ipHeaders = [
  ['ipcard','横排品牌名片'],
  ['portrait','角色封面'],
  ['byline','简洁署名'],
  ['masthead','编辑部刊头'],
  ['colorblock','品牌色块'],
];

export const ipFooters = [
  ['starposter','大角色星标海报'],
  ['ipcard','IP 关注收尾卡'],
  ['starhero','横幅星标卡'],
  ['stargrid','星标步骤卡'],
  ['follow','关注卡片'],
  ['bio','作者简介'],
  ['star','简洁星标'],
  ['note','刊末寄语'],
  ['image','宽图收尾'],
];

export const isIpStarFooter = layout => ['star','starhero','stargrid','starposter'].includes(layout);
export const ipStarSteps = '打开公众号主页\n点右上角更多\n选择「设为星标」';
const starPosterSteps = [
  {title:'打开账号名片',detail:'进入公众号主页',glyph:'▤'},
  {title:'点开更多',detail:'找到右上角菜单',glyph:'···'},
  {title:'设为星标',detail:'在菜单里点一下',glyph:'★'},
  {title:'星标完成',detail:'下次更好找',glyph:'✓'},
];
export const ipStarPosterSteps = starPosterSteps.map(step=>step.title).join('\n');

export function ipWithFooterLayout(ip,layout) {
  if (layout===ip.footerLayout) return ip;
  const {footerLayout,footerTitle,cta}=ip;
  const footerCopy={...ip.footerCopy,[footerLayout || 'ipcard']:{footerTitle,cta}};
  return {...ip,footerLayout:layout,footerCopy,footerTitle:'',cta:'',...footerCopy[layout]};
}

const set = (element,style) => Object.assign(element.style,style);
const text = value => typeof value === 'string' ? value.trim() : '';

function section(style) {
  const element = document.createElement('section');
  set(element,{maxWidth:'100%',boxSizing:'border-box',overflowWrap:'anywhere',lineHeight:'1.65',...style});
  return element;
}

function paragraph(container,value,style) {
  if (!value) return;
  const element = document.createElement('p');
  element.textContent = value;
  set(element,{margin:'0',textIndent:'0',...style});
  container.append(element);
}

function imageUrl(value) {
  const url = text(value);
  if (/^https?:\/\/[^\s]+$/i.test(url)) return url;
  if (/^data:image\/(png|jpe?g|webp|gif|avif|bmp);base64,[a-z0-9+/=]+$/i.test(url)) return url;
  if (/^\/api\/assets\/[a-f0-9-]{36}$/i.test(url)) return url;
  if (/^\.?\/images\/[a-z0-9._/-]+$/i.test(url) && !url.includes('..')) return url;
  return '';
}

function image(container,url,alt,style) {
  const src = imageUrl(url);
  if (!src) return;
  const element = document.createElement('img');
  element.setAttribute('src',src);
  element.alt = alt;
  set(element,{boxSizing:'border-box',maxWidth:'100%',height:'auto',...style});
  container.append(element);
}

function pill(container,value,backgroundColor,color) {
  if (!value) return;
  const label = document.createElement('span');
  label.textContent = value;
  set(label,{display:'inline-block',padding:'2px 8px',borderRadius:'99px',
    fontSize:'11px',fontWeight:'700',lineHeight:'1.5',backgroundColor,color});
  container.append(label);
}

function portrait(container,src,size,margin,border) {
  image(container,src,'',{
    display:'inline-block',width:size+'px',height:size+'px',verticalAlign:'middle',
    margin,borderRadius:'50%',objectFit:'cover',border,
  });
}

function bannerImage(container,src,alt) {
  image(container,src,alt,{
    display:'block',width:'100%',margin:'12px auto 0',borderRadius:'9px',
  });
}

function profile(container,ip,src,foreground,accent,{size = 40, nameSize = 17} = {}) {
  const name = text(ip.name);
  const bio = text(ip.bio);
  image(container,src,'',{
    display:'inline-block',width:size+'px',height:size+'px',verticalAlign:'middle',
    margin:'0 10px 0 0',objectFit:'cover',borderRadius:'8px',border:'1px solid '+accent,
  });
  if (!name && !bio) return;
  const identity = section({display:'inline-block',verticalAlign:'middle',color:foreground});
  paragraph(identity,name,{fontSize:nameSize+'px',fontWeight:'750',lineHeight:'1.5'});
  paragraph(identity,bio,{fontSize:'13px',lineHeight:'1.65'});
  container.append(identity);
}

export function ipHeader(ip,src,colors) {
  const layout = ip?.headerLayout || (ip?.header ? 'ipcard' : '');
  if (!ipHeaders.some(([key])=>key===layout) || ip.header===false) return null;
  const tagline = text(ip.tagline);
  const banner = imageUrl(ip.headerImage);
  if (!text(ip.name) && !text(ip.bio) && !tagline && !banner && !imageUrl(src)) return null;
  const {color,accent,pale,ink} = colors;
  if (layout === 'portrait') {
    const onBrand = readableOn(color);
    const card = section({
      margin:'0 0 22px',padding:'17px 15px',borderRadius:'13px',borderBottom:'4px solid '+accent,
      backgroundColor:color,textAlign:'left',color:onBrand,
    });
    card.setAttribute('aria-label','文章刊头');
    const hasPortrait = !banner && imageUrl(src);
    const copy = section({display:'inline-block',verticalAlign:'middle',width:hasPortrait?'calc(100% - 83px)':'100%'});
    paragraph(copy,text(ip.name),{margin:'0 0 4px',fontSize:'22px',fontWeight:'800',lineHeight:'1.3'});
    paragraph(copy,tagline || text(ip.bio),{fontSize:'13px',lineHeight:'1.55'});
    card.append(copy);
    if (hasPortrait) portrait(card,src,68,'0 0 0 15px','2px solid '+accent);
    if (banner) bannerImage(card,banner,'刊头配图');
    return card;
  }
  if (layout === 'ipcard') {
    const card = section({
      margin:'0 0 22px', padding:'13px 15px', borderRadius:'12px',
      backgroundColor:pale, border:'1px solid '+color+'26', borderLeft:'4px solid '+color,
      textAlign:'left', color:ink,
    });
    card.setAttribute('aria-label','文章刊头');
    portrait(card,src,46,'0 12px 0 0','2px solid '+accent);
    const copy = section({display:'inline-block', verticalAlign:'middle', maxWidth:imageUrl(src) ? 'calc(100% - 62px)' : '100%'});
    paragraph(copy,text(ip.name),{fontSize:'16px', fontWeight:'800', color, lineHeight:'1.35'});
    paragraph(copy,tagline || text(ip.bio),{margin:'3px 0 0', fontSize:'12.5px', color:ink, opacity:'0.82', lineHeight:'1.45'});
    card.append(copy);
    if (banner) bannerImage(card,banner,'刊头配图');
    return card;
  }
  const base = {margin:'0 0 21px',textAlign:'left',color};
  const layouts = {
    byline:{padding:'3px 0 11px',borderBottom:'1px solid '+accent},
    masthead:{padding:'11px 0 14px',borderTop:'5px double '+color,borderBottom:'1px solid '+accent},
    colorblock:{padding:'14px 13px',backgroundColor:color,borderBottom:'4px solid '+accent,color:readableOn(color)},
  };
  const row = section({...base,...layouts[layout]});
  row.setAttribute('aria-label','文章刊头');

  if (layout==='masthead' && tagline) {
    paragraph(row,tagline,{
      backgroundColor:pale,padding:'4px 8px',borderLeft:'3px solid '+accent,
      margin:'0 0 10px',fontSize:'12px',fontWeight:'650',letterSpacing:'0.06em',
    });
  }
  profile(row,ip,src,layouts[layout].color || color,accent,{
    size:layout==='byline'?34:42,nameSize:layout==='masthead'?23:layout==='colorblock'?21:15,
  });
  if (layout!=='masthead') paragraph(row,tagline,{margin:'7px 0 0',fontSize:'12px',letterSpacing:'0.025em'});
  image(row,banner,'刊头配图',{display:'block',width:'100%',margin:'11px auto 0',borderRadius:'4px'});
  return row;
}

function starFooter(ip,src,colors,layout,name,bio) {
  const {color,accent,ink,pale,paper} = colors;
  const onBrand = readableOn(color);
  const onAccent = readableOn(accent);
  const art = imageUrl(ip.footerImage);
  const hero = layout === 'starhero';
  const row = section({
    margin:'28px 0 0',padding:'14px',backgroundColor:pale,border:'1px solid '+color+'30',
    borderRadius:'13px',textAlign:'left',color:ink,
  });
  row.setAttribute('aria-label','文章页尾');
  const head = section(hero ? {
    padding:'14px 12px',borderRadius:'10px',borderBottom:'3px solid '+accent,
    backgroundColor:color,color:onBrand,
  } : {padding:'0 1px 9px',color});
  const avatarSize = hero ? 70 : 38;
  const showAvatar = (!hero || !art) && imageUrl(src);
  const copy = section({display:'inline-block',verticalAlign:'middle',
    maxWidth:showAvatar ? 'calc(100% - '+(avatarSize+12)+'px)' : '100%'});
  if (hero) pill(copy,name || '关注公众号',accent,onAccent);
  paragraph(copy,text(ip.footerTitle) || (hero ? '常来看看，记得加星标' : '给公众号加个星标'),{
    fontSize:hero?'19px':'17px',fontWeight:'800',lineHeight:'1.35',margin:hero?'5px 0 0':'0',
  });
  paragraph(copy,(hero ? '' : name) || bio,{fontSize:'12px',lineHeight:'1.45',margin:'4px 0 0'});
  head.append(copy);
  if (showAvatar) portrait(head,src,avatarSize,'0 0 0 12px','2px solid '+accent);
  if (art && hero) bannerImage(head,art,text(ip.footerImageAlt) || '角色收尾图');
  row.append(head);
  const steps = (text(ip.cta) || ipStarSteps).split(/\r?\n/).map(text).filter(Boolean);
  const list = section({margin:hero?'10px 0 0':'0',fontSize:'12px',textAlign:'left'});
  const columns = Math.min(3,steps.length);
  steps.forEach((step,index)=>{
    const item = section({
      display:hero?'block':'inline-block',verticalAlign:'top',whiteSpace:'normal',
      width:hero?'100%':'calc('+100/columns+'% - 6px)',
      minHeight:hero?'0':'64px',padding:hero?'4px 2px':'7px 6px',
      margin:hero?'0':'0 2px 4px',borderRadius:'7px',backgroundColor:hero?pale:paper,
    });
    pill(item,String(index+1),hero ? accent : color,hero ? onAccent : onBrand);
    const caption = document.createElement('span');
    caption.textContent = step;
    set(caption,{display:hero?'inline':'block',margin:hero?'0 0 0 8px':'4px 0 0',fontWeight:'650',lineHeight:'1.4'});
    item.append(caption);
    list.append(item);
  });
  row.append(list);
  if (art && !hero) bannerImage(row,art,text(ip.footerImageAlt) || '角色收尾图');
  return row;
}

function starPoster(ip,src,{color,accent,ink,pale,paper},name) {
  const row=section({
    margin:'28px 0 0',padding:'12px 8px',borderRadius:'14px',backgroundColor:pale,
    color:ink,textAlign:'center',border:'1px solid '+color+'2e',
  });
  row.setAttribute('aria-label','文章页尾');
  if (imageUrl(ip.footerPoster)) {
    set(row,{padding:'0',border:'0',backgroundColor:'transparent'});
    image(row,ip.footerPoster,(name?'关注'+name+'，':'关注公众号，')+'顺手加个星标。图中包含四个设置步骤。',{
      display:'block',width:'100%',borderRadius:'10px',margin:'0',
    });
    return row;
  }
  paragraph(row,text(ip.footerTitle) || '关注加星标，下次更好找',{
    color,fontSize:'22px',fontWeight:'900',lineHeight:'1.28',margin:'2px 0 10px',
  });
  const columns=section({fontSize:'0',textAlign:'center'});
  const rail=()=>section({display:'inline-block',verticalAlign:'middle',width:'27%',padding:'0 2px'});
  const left=rail(),right=rail();
  const custom=text(ip.cta).split(/\r?\n/).map(text).filter(Boolean);
  const steps=custom.length && text(ip.cta)!==ipStarPosterSteps
    ? custom.map((title,index)=>({...starPosterSteps[index],title,detail:''}))
    : starPosterSteps;
  const tileFor=(step,index)=>{
    const tile=section({
      margin:'4px 0',padding:'6px 4px',minHeight:'70px',backgroundColor:paper,
      border:'1px solid '+color+'22',borderRadius:'9px',textAlign:'left',
    });
    const tag=section({fontSize:'0'});
    pill(tag,String(index+1),color,readableOn(color));
    const glyph=document.createElement('span');
    glyph.textContent=step.glyph || '·';
    glyph.setAttribute('aria-hidden','true');
    set(glyph,{display:'inline-block',marginLeft:'3px',fontSize:'13px',fontWeight:'800',color});
    tag.append(glyph);
    tile.append(tag);
    paragraph(tile,step.title,{margin:'4px 0 0',fontSize:'12px',fontWeight:'800',lineHeight:'1.35'});
    paragraph(tile,step.detail,{margin:'3px 0 0',fontSize:'10px',lineHeight:'1.35'});
    return tile;
  };
  for (const [index,step] of steps.entries()) {
    // 默认海报按左上、右上、左下、右下编号。
    (index%2 ? right : left).append(tileFor(step,index));
  }
  const hero=section({display:'inline-block',verticalAlign:'middle',width:'46%',padding:'0 3px',textAlign:'center'});
  const portraitSrc=imageUrl(ip.footerImage) || imageUrl(src);
  const portraitFrame=section({padding:'4px',backgroundColor:accent,borderRadius:'16px',border:'2px solid '+paper});
  image(portraitFrame,portraitSrc,text(ip.footerImageAlt) || '账号角色主形象',{
    display:'block',width:'100%',aspectRatio:'1',objectFit:'cover',borderRadius:'11px',
  });
  if (portraitSrc) hero.append(portraitFrame);
  const credit=section({margin:'3px 0 0',padding:'3px 1px',color,overflowWrap:'anywhere'});
  paragraph(credit,name,{fontSize:'12px',fontWeight:'750',lineHeight:'1.35'});
  hero.append(credit);
  columns.append(left,hero,right);
  row.append(columns);
  return row;
}

export function ipFooter(ip,src,colors) {
  const layout = ip?.footerLayout;
  if (!ipFooters.some(([key])=>key===layout)) return null;
  const {color,accent,ink,pale} = colors;
  const name = text(ip.footerAuthor ?? ip.name);
  const bio = text(ip.footerBio ?? ip.bio);
  if (layout==='starposter') return starPoster(ip,src,colors,name);
  if (layout === 'starhero' || layout === 'stargrid') return starFooter(ip,src,colors,layout,name,bio);
  if (layout === 'ipcard') {
    const art = imageUrl(ip.footerImage);
    if (!name && !bio && !imageUrl(src) && !art && !text(ip.cta) && !text(ip.footerTitle)) return null;
    const card = section({
      margin:'28px 0 0', padding:'16px 16px', borderRadius:'14px',
      backgroundColor:pale, border:'1px solid '+color+'30', textAlign:'left', color:ink,
    });
    card.setAttribute('aria-label','文章页尾');
    pill(card,name ? '关注 · ' + name : '关注本专栏',color,readableOn(color));
    const body = section({margin:'10px 0 0'});
    portrait(body,src,48,'0 12px 0 0','2px solid '+accent);
    const info = section({display:'inline-block', verticalAlign:'middle', maxWidth:imageUrl(src) ? 'calc(100% - 64px)' : '100%'});
    paragraph(info,text(ip.footerTitle) || (name ? '我是'+name+'，下篇继续见' : '谢谢你读到这里'),{fontSize:'15px', fontWeight:'750', color, lineHeight:'1.4'});
    paragraph(info,text(ip.cta) || bio || '如果这篇内容对你有启发，欢迎点个关注与在看。',{margin:'4px 0 0', fontSize:'12.5px', lineHeight:'1.55', opacity:'0.86'});
    body.append(info);
    card.append(body);
    if (art) bannerImage(card,art,text(ip.footerImageAlt) || '角色收尾图');
    return card;
  }
  const tagline = ip.footerBio == null ? text(ip.tagline) : '';
  const cta = text(ip.cta);
  const title = text(ip.footerTitle);
  const footerImage = imageUrl(ip.footerImage);
  if (layout==='image' && !footerImage) return null;
  const base = {margin:'27px 0 0',padding:'14px 12px',color:ink,textAlign:'left'};
  const layouts = {
    follow:{backgroundColor:pale,textAlign:'center',borderTop:'3px solid '+accent,borderRadius:'6px'},
    bio:{backgroundColor:pale,borderLeft:'4px solid '+accent},
    star:{backgroundColor:pale,border:'1px solid '+color+'50',borderLeft:'4px solid '+accent},
    note:{borderTop:'4px double '+color,borderBottom:'1px solid '+accent,textAlign:'center'},
    image:{padding:'12px 0 0',textAlign:'center',borderTop:'1px solid '+accent},
  };
  const row = section({...base,...layouts[layout]});
  row.setAttribute('aria-label','文章页尾');
  const titleStyle = {margin:'0 0 7px',color,fontSize:'17px',fontWeight:'750',lineHeight:'1.45'};
  if (layout==='follow') {
    image(row,src,'',{
      display:'inline-block',width:'46px',height:'46px',objectFit:'cover',border:'1px solid '+accent,
      margin:'0 auto 8px',borderRadius:'9px',
    });
    paragraph(row,title || (name ? '关注「'+name+'」' : '关注本专栏'),titleStyle);
    paragraph(row,tagline || bio,{fontSize:'13px'});
  }
  if (layout==='bio') {
    paragraph(row,title || '作者简介',{...titleStyle,fontSize:'13px',letterSpacing:'0.06em'});
    profile(row,{name,bio},src,color,accent);
    paragraph(row,tagline,{margin:'8px 0 0',fontSize:'13px'});
  }
  if (layout==='star') {
    paragraph(row,title || '设为星标',titleStyle);
    const directions = document.createElement('ol');
    set(directions,{padding:'0 0 0 1.5em',margin:'0',fontSize:'13px',listStyleType:'decimal',textAlign:'left'});
    const instructions = (cta || ipStarSteps).split(/\r?\n/).map(text).filter(Boolean);
    for (const instruction of instructions) {
      const step = document.createElement('li');
      step.textContent = instruction;
      set(step,{margin:'0',padding:'0 0 0 2px'});
      directions.append(step);
    }
    row.append(directions);
    if (name) {
      const credit=section({margin:'9px 0 0',padding:'6px 0 0',borderTop:'1px solid '+accent,color});
      profile(credit,{name},src,color,accent,{size:28,nameSize:13});
      row.append(credit);
    }
  }
  if (layout==='note') {
    paragraph(row,title || '刊末寄语',titleStyle);
    paragraph(row,tagline || bio || (!cta ? '谢谢读到这里。' : ''),{fontSize:'13px'});
    paragraph(row,name,{margin:'7px 0 0',fontSize:'12px',color});
  }
  if (layout==='image') paragraph(row,title,titleStyle);
  image(row,footerImage,text(ip.footerImageAlt) || (name ? name+'的页尾图片' : '页尾图片'),{
    display:'block',width:layout==='image' ? '100%' : '66%',maxWidth:layout==='image' ? '100%' : '168px',
    margin:'10px auto 0',borderRadius:'4px',
  });
  if (layout!=='star') paragraph(row,cta,{
    margin:'9px 0 0',padding:'7px 0 0',borderTop:'1px solid '+accent,
    fontSize:'13px',fontWeight:'650',color,whiteSpace:'pre-wrap',
  });
  return row;
}
