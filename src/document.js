import { paperSurface } from './paper.js';
import { marked } from 'marked';
import { defaults } from './catalog.js';
import { colorsFor, partsFor } from './appearance.js';
import { applyTypography, articleIdentity } from './typography.js';
import { ipFooter, ipHeader } from './ip-placements.js';
import { renderArticleDiagrams, resolveArticleDiagrams } from './diagrams.js';

export { resolveArticleDiagrams } from './diagrams.js';

export const esc = value => String(value ?? '').replace(/[&<>"']/g, char => (
  { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]
));
export function safeUrl(value, image = false) {
  const url = String(value ?? '').trim();
  if (/^https?:\/\/[^\s]+$/i.test(url)) return url;
  if (image && /^data:image\/(png|jpe?g|webp|gif|avif|bmp);base64,[a-z0-9+/=]+$/i.test(url)) return url;
  if (image && /^\/api\/assets\/[a-f0-9-]{36}$/i.test(url)) return url;
  if (image && /^\.?\/(?:images|brand|ip-style-examples|ip-portrait-styles|ip-footer-templates)\/[a-z0-9._/-]+$/i.test(url) && !url.includes('..')) return url;
  if (!image && /^(mailto:[^\s]+|#[\w-]+)$/i.test(url)) return url;
  return '';
}

const contentTags = new Set('H1 H2 H3 H4 H5 H6 P BR STRONG B EM I DEL S STRIKE BLOCKQUOTE UL OL LI HR TABLE THEAD TBODY TFOOT TR TH TD A IMG CODE PRE FIGURE FIGCAPTION DIV SECTION ARTICLE SPAN SUB SUP'.split(' '));
const discardTags = new Set('SCRIPT STYLE SVG MATH IFRAME OBJECT EMBED TEMPLATE LINK META FORM'.split(' '));

function sanitizeHtml(html, baseUrl) {
  const resolve = (value, image) => {
    const safe = safeUrl(value, image);
    if (safe || !baseUrl || !value) return safe;
    try { return safeUrl(new URL(value, baseUrl).href, image); }
    catch { return ''; }
  };
  const source = document.createElement('template');
  source.innerHTML = html;
  for (const element of [...source.content.querySelectorAll('*')].reverse()) {
    const tag = element.tagName.toUpperCase();
    if (discardTags.has(tag)) { element.remove(); continue; }
    if (!contentTags.has(tag)) { element.replaceWith(...element.childNodes); continue; }
    const src = tag === 'IMG' ? resolve(element.getAttribute('src') || '', true) : '';
    const href = tag === 'A' ? resolve(element.getAttribute('href') || '', false) : '';
    const alt = element.getAttribute('alt') || '';
    const start = element.getAttribute('start') || '';
    const codeClass = tag === 'CODE' ? [...element.classList].find(name=>/^language-[\w-]+$/i.test(name)) || '' : '';
    for (const attr of [...element.attributes]) element.removeAttribute(attr.name);
    if (tag === 'IMG') {
      if (!src) { element.remove(); continue; }
      element.setAttribute('src', src);
      element.setAttribute('alt', alt);
    }
    if (href) {
      element.setAttribute('href', href);
      element.setAttribute('target', '_blank');
      element.setAttribute('rel', 'noopener noreferrer');
    }
    if (tag === 'OL' && /^\d+$/.test(start)) element.setAttribute('start', start);
    if (codeClass) element.classList.add(codeClass.toLowerCase());
  }
  return source;
}

export function styleFor(theme) {
  return { ...defaults, theme:theme.id, palette:theme.palette,
    font:theme.layout === 'letter' || theme.layout === 'press' ? 'serif' : 'sans',
    line:theme.layout === 'guide' ? 1.75 : defaults.line,
    ...theme.typography,
  };
}

const fontFamilies = {
  sans:'-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif',
  serif:'"Songti SC","Noto Serif CJK SC","SimSun",Georgia,serif',
  mono:'"SFMono-Regular","Menlo","Microsoft YaHei",monospace',
};

export function renderArticle(blocks, config, options = {}) {
  const settings = { ...defaults, ...config };
  const colors = colorsFor(settings);
  const { color, accent, pale, ink } = colors;
  const parts = partsFor(settings);
  const ip = settings.ip;
  const src = ip ? safeUrl(ip.image || '', true) : '';
  const chapter = options.chapter || { value:0 };
  const article = document.createElement('section');
  const px = key => Number(settings[key]) + 'px';
  Object.assign(article.style, {
    padding:'26px ' + px('padding'), lineHeight:settings.line,
    fontSize:px('size'), fontFamily:fontFamilies[settings.font] || fontFamilies.sans,
    color:ink, ...(options.transparentPaper ? {backgroundColor:'transparent'} : paperSurface(settings.paperTexture,colors)), overflowWrap:'anywhere', boxSizing:'border-box',
    letterSpacing:px('spacing'), textAlign:settings.align === 'center' ? 'center' : 'left',
  });
  const styles = {
    H1:{ fontSize:px('titleSize'), lineHeight:1.33, textWrap:'balance', color, letterSpacing:'-0.035em', margin:'4px 0 16px', fontWeight:800 },
    H2:{ fontSize:px('sectionSize'), color, lineHeight:1.5, margin:'25px 0 12px', fontWeight:750 },
    H3:{ fontSize:px('subSize'), color, margin:'19px 0 8px', lineHeight:1.5 },
    P:{ margin:'0 0 '+px('gap'), textIndent:settings.indent ? '2em' : '0' },
    BLOCKQUOTE:{ margin:'14px 0', padding:'9px 12px', color:ink, fontSize:px('quoteSize') },
    IMG:{ display:'block', width:'auto', maxWidth:'100%', height:'auto', margin:'12px auto', boxSizing:'border-box' },
    UL:{ paddingLeft:'1.4em', margin:'10px 0 '+px('gap') },
    OL:{ paddingLeft:'1.6em', margin:'10px 0 '+px('gap') },
    LI:{ margin:'4px 0' },
    HR:{ border:'0', margin:'24px 0' },
    A:{ color, textDecoration:'underline' },
    TABLE:{ width:'100%', borderCollapse:'collapse', tableLayout:'fixed', margin:'16px 0', fontSize:px('tableSize') },
    TH:{ border:'1px solid '+color+'50', padding:'6px', backgroundColor:pale, color },
    TD:{ border:'1px solid '+color+'50', padding:'6px' },
    PRE:{ padding:'10px', whiteSpace:'pre-wrap', margin:'14px 0' },
    CODE:{ fontFamily:fontFamilies.mono, fontSize:px('codeSize'), backgroundColor:pale, padding:'1px 3px', borderRadius:'3px' },
    STRONG:{ color, textDecorationColor:accent },
  };
  if (options.header!==false) {
    const identity = ipHeader(ip,src,colors);
    if (identity) article.append(identity);
    else if (ip?.header && ip.name) articleIdentity(article,ip,src,colors);
  }
  blocks.forEach(block => {
    if (typeof block !== 'string' && block.style && Object.keys(block.style).length) {
      const individual = renderArticle([{ ...block, style:null }], { ...settings, ...block.style, parts:{...settings.parts,...block.style.parts} }, { chapter,header:false,footer:false });
      individual.style.padding = '0';
      individual.style.backgroundColor = 'transparent';
      article.append(individual);
      return;
    }
    const markdown = typeof block === 'string' ? block : block.markdown;
    const fragment = sanitizeHtml(marked.parse(markdown,{gfm:true,breaks:true})).content;
    for (const element of fragment.querySelectorAll('*')) {
      Object.assign(element.style,styles[element.tagName] || {});
      if (element.matches('blockquote p, li p')) { element.style.margin = '0'; element.style.textIndent = '0'; }
      if (element.matches('p:has(> img)')) element.style.textIndent = '0';
    }
    applyTypography(fragment,parts,colors,chapter,ip,src);
    renderArticleDiagrams(fragment,colors);
    if (typeof block !== 'string' && block.variant === 'callout') {
      const wrapper = document.createElement('section');
      Object.assign(wrapper.style,{padding:'12px 16px',margin:'10px 0',backgroundColor:pale,borderRadius:'5px'});
      wrapper.append(fragment);
      article.append(wrapper);
      return;
    }
    article.append(fragment);
  });
  if (options.footer!==false) {
    const ending = ipFooter(ip,src,colors);
    if (ending) article.append(ending);
    else if (!ip?.footerLayout && settings.ending?.trim()) articleIdentity(article,ip,src,colors,true,settings.ending);
  }
  return article;
}

export function blockPart(markdown) {
  const token = marked.lexer(markdown).find(token=>token.type!=='space');
  if (!token) return '';
  if (token.type==='heading') return ['','title','chapter','subtitle'][token.depth] || '';
  if (token.type==='paragraph') {
    const elements = token.tokens.filter(item=>item.type!=='text' || item.raw.trim());
    if (elements.length===1 && elements[0].type==='image') return 'image';
    if (elements.some(item=>item.type==='strong')) return 'emphasis';
  }
  return {blockquote:'quote',list:'list',table:'table',code:'code',hr:'divider'}[token.type] || '';
}

export function makeBlock(markdown, label = '', variant = '') {
  return { id:crypto.randomUUID(), markdown, label, variant };
}

export function markdownDefinitions(tokens) {
  return Object.entries(tokens.links).map(([name, link]) =>
    '[' + name + ']: <' + link.href.replaceAll('>', '%3E') + '>' + (link.title ? ' ' + JSON.stringify(link.title) : '')
  ).join('\n');
}

export function toBlocks(markdown) {
  const tokens = marked.lexer(markdown);
  const definitions = markdownDefinitions(tokens);
  return tokens.filter(token => token.type !== 'space').map(token => {
    const labels = { heading:'标题', blockquote:'引言引用', list:'清单段落', table:'信息表格',
      hr:'分割线', code:'代码块', paragraph:'正文段落', html:'导入内容' };
    const label = /^!\[/.test(token.raw) ? '配图' : /^(?:mermaid|flowchart|graph|flow)$/i.test(token.lang || '') ? '流程图' : labels[token.type] || '正文段落';
    const markdown = token.raw.trim();
    return makeBlock(markdown + (definitions && /\[/.test(markdown) ? '\n\n' + definitions : ''), label);
  });
}

let converterPromise;
async function getTurndown() {
  converterPromise ??= import('turndown').then(({ default: TurndownService }) => {
    const instance = new TurndownService({ headingStyle:'atx', codeBlockStyle:'fenced', bulletListMarker:'-' });
    instance.addRule('strikethrough', {
      filter:['del','s','strike'],
      replacement: content => '~~' + content + '~~',
    });
    instance.addRule('table', {
      filter:'table',
      replacement: (_, node) => {
        const rows = [...node.querySelectorAll('tr')].map(row => [...row.cells].map(cell => (
          cell.textContent.trim().replace(/\s+/g, ' ').replace(/\|/g, '\\|')
        )));
        if (!rows.length) return '';
        const columns = Math.max(...rows.map(row => row.length));
        rows.splice(1, 0, Array(columns).fill('---'));
        const lines = rows.map(row => '| ' + Array.from({ length:columns }, (_, index) => row[index] || '').join(' | ') + ' |');
        return '\n\n' + lines.join('\n') + '\n\n';
      },
    });
    return instance;
  });
  return converterPromise;
}

export async function htmlToMarkdown(html, baseUrl) {
  const converter = await getTurndown();
  const inert = new DOMParser().parseFromString(html, 'text/html');
  const main = inert.querySelector('article') || inert.querySelector('main') || inert.body;
  return converter.turndown(sanitizeHtml(main.innerHTML,baseUrl).innerHTML);
}

export function readImage(file) {
  if (!/^image\/(png|jpe?g|webp|gif|avif|bmp)$/i.test(file.type)) {
    return Promise.reject(new Error('请选择 JPG、PNG、WebP、GIF、AVIF 或 BMP 图片。'));
  }
  if (file.size > 3 * 1024 * 1024) return Promise.reject(new Error('单张图片请控制在 3 MB 内。'));
  return asDataUrl(file);
}

function asDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('图片读取失败。'));
    reader.readAsDataURL(blob);
  });
}

export function download(filename, blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 15000);
}

export function htmlDocument(article, title) {
  for (const img of article.querySelectorAll('img')) img.src = new URL(img.src, location.href).href;
  return '<!doctype html><html lang="zh-CN"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' +
    esc(title) + '</title><body style="margin:0 auto;max-width:760px">' + article.outerHTML + '</body></html>';
}

export async function inlineLocalImages(article, includeRemote = false) {
  await resolveArticleDiagrams(article);
  await Promise.all([...article.querySelectorAll('img')].map(async img => {
    const source = img.getAttribute('src');
    if (source.startsWith('data:')) return;
    const url = new URL(source, location.href);
    if (!includeRemote && url.origin !== location.origin) return;
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error('图片请求失败');
      const blob = await response.blob();
      if (!/^image\/(png|jpe?g|webp|gif|avif|bmp)$/i.test(blob.type)) throw new Error('图片格式不受支持');
      img.src = await asDataUrl(blob);
    } catch {
      throw new Error('有图片无法读取。请将外链图片保存后重新上传，再试一次。');
    }
  }));
}

export async function articlePng(article) {
  await inlineLocalImages(article, true);
  const frame = document.createElement('div');
  frame.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml');
  Object.assign(frame.style, { width:'460px', position:'absolute', left:'-10000px', top:'0' });
  frame.append(article);
  document.body.append(frame);
  let height;
  try {
    await Promise.all([...article.querySelectorAll('img')].map(img => img.decode()));
    height = Math.ceil(frame.getBoundingClientRect().height);
  } finally { frame.remove(); }
  if (height > 12000) throw new Error('文章超过单张长图的高度限制，请分段导出。');
  frame.style.position = 'static';
  const markup = new XMLSerializer().serializeToString(frame);
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="460" height="' + height +
    '"><foreignObject width="100%" height="100%">' + markup + '</foreignObject></svg>';
  const image = new Image();
  image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = 920;
  canvas.height = height * 2;
  const ctx = canvas.getContext('2d');
  ctx.scale(2, 2);
  ctx.drawImage(image, 0, 0);
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('长图生成失败。')), 'image/png'));
}
