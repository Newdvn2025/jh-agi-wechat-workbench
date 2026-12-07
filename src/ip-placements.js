import { readableOn } from './appearance.js';

export const ipHeaders = [
  ['byline','简洁署名'],
  ['masthead','编辑部刊头'],
  ['colorblock','品牌色块'],
];

export const ipFooters = [
  ['follow','关注卡片'],
  ['bio','作者简介'],
  ['star','星标引导'],
  ['note','刊末寄语'],
  ['image','宽图收尾'],
];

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
  const layout = ip?.headerLayout;
  if (!ipHeaders.some(([key])=>key===layout) || ip.header===false) return null;
  const tagline = text(ip.tagline);
  const banner = imageUrl(ip.headerImage);
  if (!text(ip.name) && !text(ip.bio) && !tagline && !banner && !imageUrl(src)) return null;
  const {color,accent,pale} = colors;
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

export function ipFooter(ip,src,colors) {
  const layout = ip?.footerLayout;
  if (!ipFooters.some(([key])=>key===layout)) return null;
  const {color,accent,ink,pale} = colors;
  const name = text(ip.footerAuthor ?? ip.name);
  const bio = text(ip.footerBio ?? ip.bio);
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
    const instructions = cta ? cta.split(/\r?\n/).map(text).filter(Boolean) : ['打开公众号主页','在菜单中选择「设为星标」'];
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
