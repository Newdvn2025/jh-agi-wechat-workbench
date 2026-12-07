import { readableOn } from './appearance.js';

const set = (node,props) => Object.assign(node.style,props);
function span(text, props) {
  const el = document.createElement('span');
  el.textContent = text;
  set(el,props);
  return el;
}
function ornament(text,props) {
  const element = span(text,props);
  element.setAttribute('aria-hidden','true');
  return element;
}
function inheritText(container) {
  for (const item of container.querySelectorAll('a, b, strong, code')) {
    set(item,{color:'inherit',backgroundColor:'transparent'});
  }
}
export function avatar(src, size, color) {
  const img = document.createElement('img');
  img.src = src;
  img.alt = '';
  set(img,{ width:size+'px', height:size+'px', objectFit:'cover', borderRadius:'8px',
    verticalAlign:'middle', border:'1px solid '+color, display:'inline-block', margin:'0 8px 0 0' });
  return img;
}
export function articleIdentity(article, ip, src, {color, accent, pale}, end = false, ending = '') {
  const row = document.createElement('section');
  const label = document.createElement('p');
  if (end) {
    set(row,{ borderTop:'1px solid '+accent, margin:'28px 0 0', padding:'14px 12px', backgroundColor:pale, textAlign:'center' });
    set(label,{ margin:'0', fontSize:'13px', color, lineHeight:'1.75', whiteSpace:'pre-wrap' });
    label.textContent = ending;
  } else {
    set(row,{ borderBottom:'1px solid '+accent, margin:'0 0 18px', padding:'0 0 10px' });
    set(label,{ margin:0, fontSize:'12px', color, fontWeight:'700', lineHeight:'1.5' });
    if (src) label.append(avatar(src,30,accent));
    label.append(document.createTextNode(ip.name));
  }
  row.append(label);
  article.append(row);
}

export function applyTypography(fragment, parts, colors, chapter, ip, src) {
  const { color, accent, pale, ink, paper } = colors;
  const reverse = readableOn(color);
  const muted = color+'50';
  const emphasis = {
    ink:{},
    underline:{ textDecoration:'underline', textDecorationColor:accent, textUnderlineOffset:'3px' },
    wash:{ color, backgroundColor:pale, borderBottom:'1px solid '+accent, padding:'0 2px' },
    inkbar:{ color:reverse, backgroundColor:color, borderRadius:'2px', padding:'1px 3px' },
  };
  for (const strong of fragment.querySelectorAll('strong, b')) set(strong,emphasis[parts.emphasis]);
  const imageVariants = {
    flush:{},
    round:{ borderRadius:'6px' },
    mat:{ padding:'7px', backgroundColor:paper, border:'1px solid '+muted, borderBottom:'3px solid '+accent },
    shadow:{ borderRadius:'8px', border:'1px solid '+muted, boxShadow:'0 5px 14px '+color+'25' },
  };
  for (const image of fragment.querySelectorAll('img')) set(image,imageVariants[parts.image]);
  const titleVariants = {
    bar:{ borderBottom:'4px solid '+accent, paddingBottom:'10px' },
    center:{ textAlign:'center', borderTop:'2px solid '+color, borderBottom:'1px solid '+accent, padding:'13px 4px' },
    cover:{ backgroundColor:color, color:reverse, borderBottom:'6px solid '+accent, padding:'18px 16px' },
    border:{ textAlign:'center', border:'1px solid '+muted, outlineOffset:'-5px', outline:'1px solid '+accent, padding:'16px 11px' },
    plain:{ letterSpacing:'-0.05em' },
    masthead:{ borderTop:'4px double '+color, borderBottom:'1px solid '+muted, padding:'13px 0 15px', letterSpacing:'0.015em' },
    folio:{ backgroundColor:pale, borderLeft:'6px solid '+color, borderBottom:'3px solid '+accent, padding:'14px 12px', letterSpacing:'0.005em' },
  };
  for (const title of fragment.querySelectorAll('h1')) {
    set(title,titleVariants[parts.title]);
    if (parts.title==='cover') inheritText(title);
  }
  const chapterVariants = {
    underline:{},
    rail:{ backgroundColor:pale, borderLeft:'4px solid '+accent, padding:'7px 11px' },
    boxed:{ border:'1px solid '+muted, borderLeft:'5px solid '+accent, padding:'7px 11px' },
    number:{ borderBottom:'1px solid '+muted, paddingBottom:'6px' },
    stamp:{},
    split:{ borderBottom:'1px solid '+accent, paddingBottom:'8px' },
    dot:{},
    center:{ textAlign:'center', borderTop:'1px solid '+muted, borderBottom:'1px solid '+muted, padding:'9px 4px' },
    index:{ borderBottom:'1px solid '+muted, paddingBottom:'7px' },
    ornament:{ textAlign:'center', letterSpacing:'0.035em', padding:'4px 0' },
    ribbon:{ backgroundColor:pale, borderLeft:'4px solid '+accent, borderBottom:'1px solid '+muted, padding:'6px 10px', borderRadius:'0 6px 6px 0' },
  };
  for (const heading of fragment.querySelectorAll('h2')) {
    chapter.value += 1;
    set(heading,chapterVariants[parts.chapter]);
    const label = document.createElement('span');
    if (parts.chapter==='underline') set(label,{ borderBottom:'4px solid '+accent, paddingBottom:'2px', lineHeight:'1.65' });
    if (parts.chapter==='stamp') set(label,{ color:reverse, backgroundColor:color, display:'inline-block', padding:'4px 10px', borderBottom:'3px solid '+accent });
    label.append(...heading.childNodes);
    if (ip?.chapters && src) heading.append(avatar(src,28,accent));
    if (parts.chapter==='number') heading.append(span(String(chapter.value).padStart(2,'0'),{
      color, backgroundColor:pale, display:'inline-block', fontSize:'0.72em', padding:'1px 5px', marginRight:'8px', borderBottom:'2px solid '+accent,
    }));
    if (parts.chapter==='index') heading.append(span(String(chapter.value).padStart(2,'0'),{
      color:reverse, backgroundColor:color, borderBottom:'2px solid '+accent, borderRadius:'4px',
      padding:'2px 6px', marginRight:'7px', fontSize:'0.68em', verticalAlign:'middle',
    }));
    if (parts.chapter==='dot') heading.append(span('●',{ color, fontSize:'0.7em', marginRight:'8px' }));
    if (parts.chapter==='ornament') heading.append(ornament('◇',{color, fontSize:'0.77em', marginRight:'0.48em'}));
    heading.append(label);
    if (parts.chapter==='ornament') heading.append(ornament('◇',{color, fontSize:'0.77em', marginLeft:'0.48em'}));
    if (parts.chapter==='stamp') inheritText(label);
  }
  const subtitles = {
    rail:{ borderLeft:'2px solid '+accent, paddingLeft:'8px' },
    dot:{},
    tag:{ backgroundColor:pale, padding:'4px 8px', borderRadius:'5px' },
    label:{ textDecoration:'underline', textDecorationColor:accent, textUnderlineOffset:'4px' },
    plain:{},
  };
  for (const title of fragment.querySelectorAll('h3')) {
    set(title,subtitles[parts.subtitle]);
    if (parts.subtitle==='dot') title.prepend(span('•',{ color, fontSize:'1.25em', marginRight:'5px' }));
  }
  const quotes = {
    rail:{ backgroundColor:pale, borderLeft:'4px solid '+accent },
    note:{ backgroundColor:pale, borderRadius:'12px', border:'1px solid '+muted },
    editorial:{ backgroundColor:pale, padding:'10px 13px 14px' },
    center:{ backgroundColor:pale, textAlign:'center', borderTop:'1px solid '+accent, borderBottom:'1px solid '+accent },
    mat:{ backgroundColor:pale, padding:'13px 16px', borderTop:'1px solid '+muted, borderBottom:'3px double '+muted, fontStyle:'italic' },
    wash:{ backgroundColor:pale, padding:'12px 14px', borderLeft:'5px solid '+color, borderBottom:'2px solid '+accent, borderRadius:'0 8px 8px 0' },
  };
  for (const quote of fragment.querySelectorAll('blockquote')) {
    set(quote,quotes[parts.quote]);
    if (parts.quote==='editorial') quote.prepend(span('“',{ display:'block', color, lineHeight:'.85', fontSize:'2.45em', fontFamily:'Georgia,serif' }));
  }
  if (parts.list!=='native') for (const list of fragment.querySelectorAll('ul, ol')) {
    set(list,{ listStyleType:'none', paddingLeft:'10px' });
    const ordered = list.tagName==='OL';
    const start = Number(list.getAttribute('start') || 1);
    [...list.children].forEach((item,index)=>{
      if (item.tagName!=='LI') return;
      const marker = ordered ? String(start+index)+'.' : parts.list==='checks' ? '✓' : '•';
      const text = parts.list==='ledger' ? span(ordered ? String(start+index) : '·',{
        display:'inline-block', minWidth:'1.5em', lineHeight:'1.5', fontSize:'.76em', fontWeight:'750',
        padding:'0 2px', textAlign:'center', borderRadius:'0.75em', color:reverse, backgroundColor:color, marginRight:'7px',
      }) : span(marker,{ display:'inline-block', minWidth:'1.35em', color, fontWeight:'750', textAlign:'left' });
      const p = item.firstElementChild;
      if (p?.tagName==='P' && item.firstChild===p) p.prepend(text);
      else item.prepend(text);
    });
  }
  for (const cell of fragment.querySelectorAll('th, td')) {
    const top = cell.tagName==='TH';
    if (parts.table==='minimal') set(cell,{ border:'0', borderBottom:'1px solid '+muted, backgroundColor:paper });
    else if (parts.table==='striped') set(cell,{ border:'0', borderBottom:'1px solid '+muted,
      backgroundColor:top || cell.parentElement.rowIndex%2===0 ? pale : paper });
    else if (parts.table==='solid') {
      set(cell,{border:'0',borderBottom:'1px solid '+muted,backgroundColor:top ? color : cell.parentElement.rowIndex%2===0 ? pale : paper});
      if (top) {
        set(cell,{color:reverse,borderBottom:'2px solid '+accent});
        inheritText(cell);
      }
    }
  }
  for (const pre of fragment.querySelectorAll('pre')) {
    const dark = parts.code==='terminal';
    set(pre,{ backgroundColor:dark ? '#242d37' : pale, color:dark ? '#eff4f7' : ink, borderRadius:'7px', maxWidth:'100%' });
    if (parts.code==='paper') set(pre,{
      backgroundColor:pale, border:'1px solid '+muted, borderTop:'3px solid '+accent, borderRadius:'4px', padding:'12px',
    });
    const code = pre.querySelector('code');
    if (code) set(code,{ color:'inherit', backgroundColor:'transparent', padding:'0' });
    if (parts.code==='window') pre.prepend(span('●  ●  ●',{
      display:'block', lineHeight:'1.25', color, fontSize:'9px', letterSpacing:'2px', paddingBottom:'7px',
    }));
  }
  const dividers = {
    line:{ borderTop:'1px solid '+muted },
    short:{ borderTop:'3px solid '+accent, width:'38px', margin:'24px auto' },
    dashed:{ borderTop:'1px dashed '+color },
    diamond:{ width:'8px', height:'8px', border:'1px solid '+color, backgroundColor:accent, transform:'rotate(45deg)', margin:'26px auto' },
  };
  for (const line of fragment.querySelectorAll('hr')) set(line,dividers[parts.divider]);
}
