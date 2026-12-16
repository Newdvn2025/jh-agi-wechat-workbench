// Diagrams in article Markdown.
// 1. ```mermaid fences render to a static PNG (works in previews, exports and WeChat drafts).
// 2. Plain arrow chains such as「选题 → 写作 → 排版」render as native step cards, which read well on phones.
const diagramCache = new Map();
const pendingFigures = new WeakMap();
const diagramErrors = new WeakMap();
let library;
let sequence = 0;
let queue = Promise.resolve();

const baseConfig = {
  startOnLoad:false,
  securityLevel:'strict',
  htmlLabels:false,
  flowchart:{ htmlLabels:false, useMaxWidth:false, nodeSpacing:28, rankSpacing:36, padding:10, curve:'basis' },
  sequence:{ useMaxWidth:false },
  mindmap:{ useMaxWidth:false },
  timeline:{ useMaxWidth:false },
  suppressErrorRendering:true,
  maxTextSize:16000,
  maxEdges:200,
  fontFamily:'system-ui, "PingFang SC", "Microsoft YaHei", sans-serif',
};

function getMermaid() {
  library ??= import('mermaid').then(({ default:mermaid })=>mermaid).catch(error=>{
    library = null;
    throw error;
  });
  return library;
}

const supported = /^(flowchart|graph|sequenceDiagram|stateDiagram(?:-v2)?|mindmap|timeline|pie|journey|gantt|classDiagram|erDiagram|quadrantChart|xychart-beta)\b/i;

// Keep the diagram to static content. Styling directives are dropped instead of rejected,
// because language models often add them; the article theme supplies the colours.
export function cleanMermaid(source) {
  let lines = String(source).replace(/\r\n?/g,'\n').split('\n')
    .filter(line=>!/^\s*%%/.test(line))
    .filter(line=>!/^\s*(?:style|classDef|class|linkStyle|click|callback)\s+/i.test(line))
    .map(line=>line.replace(/:::[\w-]+/g,''));
  while (lines.length && !lines[0].trim()) lines.shift();
  if (!lines.length) throw new Error('流程图是空的。');
  const header = lines[0].trim();
  if (!supported.test(header)) {
    // Bare edge lists like「A --> B」are treated as a top-down flowchart.
    if (lines.some(line=>/-->|---|==>|-\.->/.test(line))) lines.unshift('flowchart TD');
    else throw new Error('暂不支持这种图表，请改用 flowchart 流程图。');
  }
  const definition = lines.join('\n').trim();
  if (definition.length > 16000) throw new Error('流程图过长，请拆成两张图。');
  if (/@import\b|url\s*\(|\b(?:img|icon)\s*:|\$\$|<\s*\/?\s*(?:img|svg|iframe|object|embed|script|style)\b|javascript:/i.test(definition)) {
    throw new Error('流程图请使用普通节点与连线，移除外部资源或公式。');
  }
  return definition;
}

// Language models often write labels with brackets or long sentences. Quote and wrap them.
function quoteLabels(definition) {
  if (!/^\s*(?:flowchart|graph)\b/i.test(definition)) return definition;
  const wrap = text=>{
    const plain = text.replace(/^"|"$/g,'').replace(/"/g,'\'');
    const chars = [...plain];
    if (chars.length <= 11 || plain.includes('<br')) return plain;
    const rows = [];
    for (let i=0;i<chars.length;i+=10) rows.push(chars.slice(i,i+10).join(''));
    return rows.join('<br/>');
  };
  return definition.split('\n').map((line,index)=>{
    if (index===0) return line;
    return line
      .replace(/(^|[\s;&>-])([\w\u3400-\u9fff]+)\[(?![[(/\\])([^\]\n]+?)\](?!\])/g,(m,lead,id,text)=>lead+id+'["'+wrap(text)+'"]')
      .replace(/(^|[\s;&>-])([\w\u3400-\u9fff]+)\((?![([])([^()\n]+?)\)(?!\))/g,(m,lead,id,text)=>lead+id+'("'+wrap(text)+'")')
      .replace(/(^|[\s;&>-])([\w\u3400-\u9fff]+)\{(?!\{)([^{}\n]+?)\}(?!\})/g,(m,lead,id,text)=>lead+id+'{"'+wrap(text)+'"}')
      .replace(/\|([^|\n]+)\|/g,(m,text)=>'|"'+text.replace(/^"|"$/g,'').replace(/"/g,'\'')+'"|');
  }).join('\n');
}

const toTopDown = definition=>definition.replace(/^(\s*(?:flowchart|graph))\s+(?:LR|RL)\b/i,'$1 TD');

function themeFor(colors = {}) {
  const ink = colors.ink || '#2b2b33';
  const color = colors.color || '#3d4a7a';
  const pale = colors.pale || '#eef0f7';
  const paper = colors.paper || '#ffffff';
  return {
    theme:'base',
    themeVariables:{
      background:paper, mainBkg:pale, primaryColor:pale, primaryBorderColor:color, primaryTextColor:ink,
      secondaryColor:paper, secondaryBorderColor:color, secondaryTextColor:ink,
      tertiaryColor:paper, tertiaryBorderColor:color, tertiaryTextColor:ink,
      lineColor:color, textColor:ink, nodeTextColor:ink, edgeLabelBackground:paper, clusterBkg:paper, clusterBorder:color,
      actorBkg:pale, actorBorder:color, actorTextColor:ink, signalColor:ink, signalTextColor:ink, noteBkgColor:pale, noteBorderColor:color,
      fontSize:'15px', fontFamily:baseConfig.fontFamily,
    },
  };
}

function viewBoxOf(svg) {
  const graphic = new DOMParser().parseFromString(svg,'image/svg+xml').documentElement;
  const [, , width, height] = (graphic.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
  return { graphic, width, height };
}

async function rasterize(svg, background) {
  const { graphic, width, height } = viewBoxOf(svg);
  if (graphic.localName !== 'svg' || !(width > 0 && height > 0) || !Number.isFinite(width*height)) {
    throw new Error('无法读取流程图尺寸。');
  }
  const hasForeignText = [...graphic.querySelectorAll('foreignObject')].some(el => el.textContent.trim());
  for (const element of graphic.querySelectorAll('script, foreignObject, image, iframe, object, embed')) element.remove();
  if (hasForeignText && !graphic.querySelector('text')) {
    throw new Error('流程图包含无法转为静态图片的 HTML 节点，请改用标准 flowchart 节点语法。');
  }
  graphic.setAttribute('width',String(Math.ceil(width)));
  graphic.setAttribute('height',String(Math.ceil(height)));
  graphic.removeAttribute('style');
  const label = graphic.querySelector('title')?.textContent.trim() || '流程图';
  const encoded = new XMLSerializer().serializeToString(graphic);
  const url = URL.createObjectURL(new Blob([encoded],{type:'image/svg+xml'}));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    const scale = Math.min(2.5,3000/Math.max(width,height));
    canvas.width = Math.max(1,Math.ceil(width*scale));
    canvas.height = Math.max(1,Math.ceil(height*scale));
    const context = canvas.getContext('2d');
    context.fillStyle = background || '#fff';
    context.fillRect(0,0,canvas.width,canvas.height);
    context.drawImage(image,0,0,canvas.width,canvas.height);
    return { src:canvas.toDataURL('image/png'), width:Math.min(680,Math.ceil(width)), label };
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function renderSvg(mermaid, definition, colors) {
  mermaid.initialize({ ...baseConfig, ...themeFor(colors) });
  const host = document.createElement('div');
  Object.assign(host.style,{position:'fixed',left:'-10000px',top:'0',visibility:'hidden',width:'760px'});
  host.setAttribute('aria-hidden','true');
  document.body.append(host);
  try {
    return (await mermaid.render('paperroom-diagram-'+(++sequence),definition,host)).svg;
  } finally {
    host.remove();
  }
}

function renderDiagram(source, colors) {
  let definition;
  try { definition = cleanMermaid(source); } catch(error) { return Promise.reject(error); }
  // Mermaid keeps one global configuration, so diagrams render one at a time.
  const job = queue.then(async ()=>{
    const mermaid = await getMermaid();
    const attempts = [definition];
    const quoted = quoteLabels(definition);
    if (quoted !== definition) attempts.push(quoted);
    let svg, used;
    for (const attempt of attempts) {
      try { svg = await renderSvg(mermaid,attempt,colors); used = attempt; break; } catch { /* try the repaired version */ }
    }
    if (!svg) throw new Error('流程图无法渲染，请检查 Mermaid 语法。');
    // Wide left-to-right charts become unreadable on a phone, so turn them top-down.
    const { width, height } = viewBoxOf(svg);
    if (width > 520 && width > height*1.8 && toTopDown(used) !== used) {
      try { svg = await renderSvg(mermaid,toTopDown(used),colors); } catch { /* keep the original layout */ }
    }
    return rasterize(svg, colors?.paper);
  });
  queue = job.catch(()=>{});
  return job;
}

function diagramFor(source, colors) {
  const key = JSON.stringify([source,colors?.color,colors?.pale,colors?.ink,colors?.paper]);
  if (diagramCache.has(key)) return diagramCache.get(key);
  const state = {};
  state.promise = renderDiagram(source,colors).then(image=>{
    state.image = image;
    return image;
  }).catch(error=>{
    diagramCache.delete(key);
    throw error;
  });
  diagramCache.set(key,state);
  if (diagramCache.size > 30) diagramCache.delete(diagramCache.keys().next().value);
  return state;
}

const mermaidFence = /^language-(?:mermaid|flowchart|graph)$/i;
const plainFence = /^language-(?:text|plain|txt|flow)$/i;
const diagramHeader = /^\s*(?:flowchart|graph)\s+(?:TD|TB|BT|RL|LR)\b|^\s*(?:sequenceDiagram|stateDiagram(?:-v2)?|mindmap|timeline|pie|journey|gantt)\b/i;

/* ---------- Arrow chains: 「选题 → 写作 → 排版 → 发布」 ---------- */
const arrowSplit = /\s*(?:→|->|=>|⟶|➜|➡️?|➔|-->|——>|—>|=+>)\s*/;
const cleanStep = step=>step.trim()
  .replace(/^[\[【(（]([^\]】)）]+)[\]】)）]$/,'$1')
  .replace(/^[\d一二三四五六七八九十]+[.、．)]\s*/,'')
  .trim();

export function arrowSteps(text) {
  const value = String(text).trim();
  if (!value || value.length > 260 || /\n/.test(value)) return null;
  if (!arrowSplit.test(value)) return null;
  const steps = value.split(arrowSplit).map(cleanStep);
  if (steps.length < 3 || steps.some(step=>!step || [...step].length > 42)) return null;
  return steps;
}
function verticalSteps(lines) {
  // Lines alternating text and a down arrow: A / ↓ / B / ↓ / C, or each line starting with ↓ / ->
  const items = lines.map(line=>line.trim()).filter(Boolean);
  if (items.length >= 5) {
    const steps = [];
    let valid = true;
    for (const [index,item] of items.entries()) {
      const arrow = /^(?:↓|⬇️?|∨|\|)$/.test(item);
      if (index % 2 === 1 ? !arrow : arrow) { valid = false; break; }
      if (!arrow) steps.push(cleanStep(item));
    }
    if (valid && steps.length >= 3 && steps.every(step=>step && [...step].length <= 42)) return steps;
  }
  return null;
}

function paragraphLines(paragraph) {
  const clone = paragraph.cloneNode(true);
  for (const br of clone.querySelectorAll('br')) br.replaceWith('\n');
  return clone.textContent.split('\n').map(line=>line.trim()).filter(Boolean);
}

function stepFlow(steps, colors = {}) {
  const color = colors.color || '#3d4a7a';
  const pale = colors.pale || '#eef0f7';
  const ink = colors.ink || '#2b2b33';
  const accent = colors.accent || color;
  const flow = document.createElement('section');
  flow.dataset.articleFlow = '';
  Object.assign(flow.style,{margin:'18px 0',padding:'12px',borderRadius:'10px',backgroundColor:pale+'66',border:'1px solid '+color+'28',textAlign:'center',boxSizing:'border-box'});
  const compact = steps.length <= 4 && steps.every(step=>[...step].length <= 5);
  steps.forEach((step,index)=>{
    const card = document.createElement('section');
    const number = document.createElement('span');
    number.textContent = String(index+1);
    Object.assign(number.style,{display:'inline-block',minWidth:'20px',height:'20px',marginRight:'8px',borderRadius:'10px',
      backgroundColor:color,color:'#fff',fontSize:'12px',lineHeight:'20px',fontWeight:'700',textAlign:'center',verticalAlign:'middle'});
    const label = document.createElement('span');
    label.textContent = step;
    Object.assign(label.style,{verticalAlign:'middle'});
    card.append(number,label);
    Object.assign(card.style,{
      display:compact ? 'inline-block' : 'block', boxSizing:'border-box', margin:compact ? '4px 0' : '0 auto',
      maxWidth:'100%', padding:'9px 13px', border:'1px solid '+color+'45', borderRadius:'8px',
      backgroundColor:colors.paper || '#ffffff', color:ink, fontSize:'14px', lineHeight:'1.55', fontWeight:'600', textAlign:compact ? 'center' : 'left',
    });
    flow.append(card);
    if (index < steps.length-1) {
      const arrow = document.createElement('section');
      arrow.textContent = compact ? '→' : '↓';
      arrow.setAttribute('aria-hidden','true');
      Object.assign(arrow.style,{display:compact ? 'inline-block' : 'block',margin:compact ? '0 5px' : '3px 0',color:accent,
        fontSize:'15px',fontWeight:'700',lineHeight:'1.2',textAlign:'center'});
      flow.append(arrow);
    }
  });
  return flow;
}

function isMermaidCode(code) {
  if ([...code.classList].some(name=>mermaidFence.test(name))) return true;
  if (code.classList.length) return false;
  const first = code.textContent.split('\n').find(line=>line.trim() && !line.trim().startsWith('%%')) || '';
  return diagramHeader.test(first);
}

function renderArrowFlows(fragment, colors) {
  for (const paragraph of [...fragment.querySelectorAll('p')]) {
    if (paragraph.querySelector('img,a,code') || paragraph.closest('li,blockquote,td,th')) continue;
    const lines = paragraphLines(paragraph);
    const steps = (lines.length === 1 && arrowSteps(lines[0])) || verticalSteps(lines);
    if (steps) paragraph.replaceWith(stepFlow(steps,colors));
  }
  for (const code of [...fragment.querySelectorAll('pre > code')]) {
    if (isMermaidCode(code)) continue;
    if (code.classList.length && ![...code.classList].some(name=>plainFence.test(name))) continue;
    const lines = code.textContent.split('\n').map(line=>line.trim()).filter(Boolean);
    const steps = (lines.length === 1 && arrowSteps(lines[0])) || verticalSteps(lines);
    if (steps) code.parentElement.replaceWith(stepFlow(steps,colors));
  }
}

export function renderArticleDiagrams(fragment, colors) {
  renderArrowFlows(fragment, colors);
  for (const code of [...fragment.querySelectorAll('pre > code')].filter(isMermaidCode)) {
    const source = code.textContent.trim();
    const pre = code.parentElement;
    const figure = document.createElement('figure');
    figure.dataset.articleDiagram = '';
    figure.style.margin = '16px 0';
    pre.replaceWith(figure);
    const substitute = ({src,width,label})=>{
      const image = document.createElement('img');
      image.alt = label;
      image.src = src;
      image.width = width;
      Object.assign(image.style,{display:'block',width:width+'px',maxWidth:'100%',height:'auto',margin:'0 auto',objectFit:'contain'});
      figure.replaceChildren(image);
    };
    const entry = diagramFor(source, colors);
    if (entry.image) {
      substitute(entry.image);
      continue;
    }
    const caption = document.createElement('figcaption');
    caption.setAttribute('role','status');
    caption.textContent = '正在绘制流程图…';
    Object.assign(caption.style,{fontSize:'0.85em',margin:'0 0 6px',opacity:'.7',textAlign:'center'});
    figure.append(caption);
    const work = entry.promise.then(substitute,error=>{
      caption.textContent = error.message;
      figure.append(pre);
      diagramErrors.set(figure,error);
    });
    pendingFigures.set(figure,work);
  }
}

export async function resolveArticleDiagrams(article) {
  const figures = [...article.querySelectorAll('[data-article-diagram]')];
  await Promise.allSettled(figures.map(figure=>pendingFigures.get(figure)));
  for (const figure of figures) {
    const error = diagramErrors.get(figure);
    if (error && !figure.dataset.diagramDegraded) {
      figure.dataset.diagramDegraded = 'true';
      const caption = figure.querySelector('figcaption');
      if (caption) caption.textContent = '⚠ 流程图渲染失败（已保留原始代码）：' + error.message;
    }
  }
  return article;
}
