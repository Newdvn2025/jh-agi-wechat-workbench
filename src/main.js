import { openPublishDialog } from './publish-flow.js';
import { openFooterSettings } from './footer-settings.js';
import { imageDataUrl, listAssets, storeAsset } from './assets.js';
import { paperSurface } from './paper.js';
import { openSettings } from './settings.js';
import './styles.css';
import './gallery.css';
import './studio.css';
import './ai-create.css';
import { aiCreateView, editableParagraphs } from './ai-create.js';
import { articleStage, articlesPage, backToMe, ipHubPage, myPage, welcomeModalBody } from './mobile-hub.js';
import { localFormat } from './format-preserve.js';
import { prepareWechatArticle } from './wechat-article.js';
import { wechatDarkFrame } from './wechat-preview.js';
import { characterStyle, colorsFor, contrast, extractIp, paletteIdeas } from './appearance.js';
import { labBody } from './style-ui.js';
import { openFormatDialog, requestAI } from './format-ui.js';
import { illustrationOffset } from './ip-prompts.js';
import { ipProfileBody, ipStudioBody } from './ip-studio-ui.js';
import { articleKey, demoIp, ipTutorial, originalStudioSlots, fitStudioImage, generateStudioShots, ipDesignPrompt, ipIdentityPrompt, promptPacket, studioLayout, studioPreview } from './ip-studio.js';
import { aiSampleSource, characters, compositions, defaults, demo, demoCharacter, materials, styleSample, themes } from './catalog.js';
import {
  articlePng, download, esc, htmlDocument, htmlToMarkdown, inlineLocalImages, makeBlock,
  readImage, renderArticle, resolveArticleDiagrams, safeUrl, styleFor, toBlocks,
} from './document.js';
import {
  button, empty, freeView, icon, ipPage, materialCard,
  quickView, shell, styleControls, templatePage, templateTile, views,
} from './ui.js';

const app = document.querySelector('#app');
const dialog = document.querySelector('#dialog');
const toast = document.querySelector('#toast');
const storageKey = 'paperroom.workspace.v1';
const builtins = [
  ...[...themes].sort((a,b)=>Number(Boolean(b.featured))-Number(Boolean(a.featured)))
    .map(item => ({ ...item, kind:'quick', style:styleFor(item) })),
  ...compositions.map(item => {
    const theme = themes.find(t => t.id===item.theme);
    return { ...theme, ...item, kind:'free', style:styleFor(theme) };
  }),
];
const createDraft = (title, markdown = '', blocks = [], style = defaults) => ({
  id:crypto.randomUUID(), title, markdown, blocks, quickStyle:structuredClone(style), freeStyle:structuredClone(style), mode:'ai',
});

function loadWorkspace() {
  const first = createDraft('海边手记', demo);
  const initial = { drafts:[first], active:first.id, templates:[], favorites:[], recent:[], ipFavorites:[], plans:[], customIps:[], topics:[], columns:[] };
  try {
    const entry = JSON.parse(localStorage.getItem(storageKey));
    if (entry?.drafts?.some(d => d.id===entry.active)) return { ...initial, ...entry };
  } catch { /* Start with the example when local data is unavailable. */ }
  return initial;
}

let state = loadWorkspace();
const active = () => state.drafts.find(d => d.id===state.active);
const allTemplates = () => [...state.templates, ...builtins];
const currentStyle = () => view === 'free' ? active().freeStyle : active().quickStyle;
function readRoute() {
  const seg = location.pathname.split('/').filter(Boolean).at(-1) || '';
  if (!seg) return 'topics';
  if (seg === 'create') return 'ai';
  if (seg === 'editor' && window.innerWidth <= 768 && !new URLSearchParams(location.search).has('manual')) return 'ai';
  return views.find(item => item.url === seg)?.id || 'ai';
}
let view = readRoute();
let device = 'mobile', sync = true, mobile = view === 'free' ? 'preview' : 'edit';
let aiStep = active().markdown && active().markdown !== demo ? 'preview' : 'write';
let aiBusy = null;
let aiDrawer = '';
let genStage = 0, genError = '', genTimer = null;
let readinessExpanded = false;
let topicTab = 'pending', articleFilter = 'all';
let editingParaIndex = -1;
let copiedGuide = false;
let welcomeSlide = 0;
let modelStatus = { textConfigured:false, textModel:'', imageConfigured:false, wechatConfigured:false };
let selected = null, dragId = null;
let undo = [], redo = [], hasStorage = true, toastTimer;
let materialFilter = { search:'', category:'全部', materialTab:'素材库' };
let templateFilter = { query:'', purpose:'', type:'all', order:'featured' };
let lab, studio, libraryAssets=[];

function notify(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add('show');
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3600);
}
function updateSaveStatus() {
  const status = document.querySelector('#save-status');
  if (status) {
    status.innerHTML = '<i></i>' + (hasStorage ? '已保存' : '本地保存失败');
    status.classList.toggle('failed', !hasStorage);
  }
}
function persist() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
    hasStorage = true;
  } catch {
    hasStorage = false;
  }
  updateSaveStatus();
}
function navigate(next, push = true) {
  if (next !== view) mobile = next === 'free' ? 'preview' : 'edit';
  view = next;
  if (push) {
    const url = new URL('./' + views.find(item=>item.id===view).url, location.href);
    if (url.pathname !== location.pathname) history.pushState({ view }, '', url);
  }
  if (view==='ai' || view==='quick' || view==='free') active().mode = view;
  render();
  persist();
}
window.addEventListener('popstate', () => navigate(readRoute(), false));

function draftSelectedIpId(draft = active()) {
  const candidate = draft.selectedIpId ?? draft.quickStyle?.ip?.profileId ?? draft.illustrationPlan?.ipId ?? '';
  return state.customIps.some(ip => ip.id === candidate) ? candidate : '';
}

function render() {
  const draft = active();
  const scrollPos = document.querySelector('#ai-preview-scroll')?.scrollTop || 0;
  app.innerHTML = shell(view, draft.title, mobile, { aiStep });
  updateSaveStatus();
  const workspace = document.querySelector('#workspace-content');
  if (view === 'ai') {
    const source = draft.aiSource !== undefined ? draft.aiSource : (draft.markdown === demo ? '' : draft.markdown);
    const instruction = draft.aiInstruction || '';
    workspace.innerHTML = aiCreateView({
      draft, step:aiStep, source, instruction, intentMode:draft.aiIntent || '',
      busy:aiBusy, genStage, genError, modelStatus, readinessExpanded,
      themes:allTemplates().filter(t => t.kind === 'quick'),
      customIps:state.customIps, selectedIpId:draftSelectedIpId(draft),
      activeDrawer:aiDrawer, editingParaIndex, copiedGuide, allDrafts:state.drafts,
      columns:state.columns,
      resumableDrafts:state.drafts.filter(item=>item.aiSource?.trim() || (item.markdown!==demo && item.markdown.trim()))
        .sort((a,b)=>(b.updatedAt || 0)-(a.updatedAt || 0)),
    });
    updateAiPreview(scrollPos);
  }
  if (view === 'articles') workspace.innerHTML = articlesPage(state.drafts,state.active,allTemplates(),articleFilter);
  if (view === 'me') workspace.innerHTML = myPage();
  if (view === 'topics') workspace.innerHTML = topicsPage({topics:state.topics,pending:pendingTopics(),drafts:state.drafts,tab:topicTab});
  if (view === 'columns') workspace.innerHTML = columnsPage();
  if (view === 'quick') {
    workspace.innerHTML = quickView(device,sync,draft.quickStyle);
    document.querySelector('#markdown').value = draft.markdown;
    updateQuick();
    setupScroll();
  }
  if (view === 'free') {
    workspace.innerHTML = freeView({
      ...materialFilter, block:draft.blocks.find(b=>b.id===selected), style:draft.freeStyle,
      count:draft.blocks.length, canUndo:undo.length>0, canRedo:redo.length>0,
    });
    renderMaterials();
    renderBlocks();
  }
  if (view === 'templates') {
    const purposes = [...new Set(allTemplates().map(t=>t.purpose))];
    workspace.innerHTML = templatePage(templateFilter,purposes);
    renderTemplates();
  }
  if (view === 'ips') {
    renderIps();
  }
}
function updateAiPreview(initialScroll) {
  const draft = active();
  const preview = document.querySelector('#ai-preview');
  if (!preview) return;
  const scroll = initialScroll ?? (document.querySelector('#ai-preview-scroll')?.scrollTop || 0);
  preview.replaceChildren(draft.markdown.trim()
    ? renderArticle([draft.markdown], draft.quickStyle)
    : renderArticle(['粘入文字并点击「开始排版」，排好的公众号文章会在这里全屏呈现。'], draft.quickStyle));
  const scroller = document.querySelector('#ai-preview-scroll');
  if (scroller) scroller.scrollTop = scroll;
}
function updateQuick() {
  const draft = active();
  const preview = document.querySelector('#preview');
  if (!preview) return;
  preview.replaceChildren(draft.markdown.trim() ? renderArticle([draft.markdown],draft.quickStyle) : renderArticle(['在左侧开始写作。'],draft.quickStyle));
  const count = draft.markdown.replace(/!\[[^\]]*\]\([^)]+\)/g, '').replace(/\s/g,'').length;
  document.querySelector('#word-count').textContent = count + ' 字符 · 约 ' + Math.ceil(count/400) + ' 分钟阅读';
}
function setupScroll() {
  const editor = document.querySelector('#markdown');
  const preview = document.querySelector('#preview-scroll');
  editor.addEventListener('scroll', () => {
    if (!sync) return;
    const available = editor.scrollHeight - editor.clientHeight;
    if (available > 0) {
      const ratio = editor.scrollTop / available;
      preview.scrollTop = ratio * Math.max(0, preview.scrollHeight - preview.clientHeight);
    }
  });
}
function updateStyling(refreshControls = false) {
  if (view === 'quick') {
    if (refreshControls) document.querySelector('#style-controls').innerHTML = styleControls(currentStyle());
    updateQuick();
  }
  if (view === 'free') refreshControls ? renderFree() : renderBlocks();
  persist();
}
function renderFree(scrollId) {
  const scroll = document.querySelector('#free-scroll')?.scrollTop || 0;
  const materialScroll = document.querySelector('#materials')?.scrollTop || 0;
  const settingsScroll = document.querySelector('.settings-scroll')?.scrollTop || 0;
  render();
  if (view !== 'free') return;
  document.querySelector('#free-scroll').scrollTop = scroll;
  document.querySelector('#materials').scrollTop = materialScroll;
  document.querySelector('.settings-scroll').scrollTop = settingsScroll;
  if (scrollId) document.getElementById('block-' + scrollId)?.scrollIntoView({ block:'nearest' });
}
function renderBlocks() {
  const draft = active();
  const paper = document.querySelector('#free-paper');
  paper.style.paddingInline = draft.freeStyle.padding + 'px';
  Object.assign(paper.style,paperSurface(draft.freeStyle.paperTexture,colorsFor(draft.freeStyle)));
  paper.innerHTML = '';
  if (!draft.blocks.length) {
    paper.innerHTML = empty('从一张空白纸开始','从素材库添加组件，也可以用模板或已有文章开始。',
      button('browse-free','选择模板',{classes:'btn primary small'}) + button('import','导入文章',{classes:'btn small'}));
    return;
  }
  const chapter = { value:0 };
  for (const [index, block] of draft.blocks.entries()) {
    const row = document.createElement('div');
    row.id = 'block-' + block.id;
    row.className = 'canvas-block' + (block.id===selected ? ' selected' : '');
    row.dataset.blockId = block.id;
    const select = document.createElement('button');
    select.type = 'button';
    select.className = 'grip';
    select.dataset.action = 'select-block';
    select.dataset.value = block.id;
    select.draggable = true;
    select.setAttribute('aria-label', '选择或拖动' + (block.label || '组件'));
    select.title = '拖动调整顺序';
    select.innerHTML = icon('grip',16);
    const content = renderArticle([block],draft.freeStyle,{ chapter,header:index===0,footer:index===draft.blocks.length-1,transparentPaper:true });
    content.className = 'block-preview';
    content.style.padding = '0';
    if (!block.markdown.trim()) content.textContent = '点击编辑这个空组件';
    row.append(select, content);
    paper.append(row);
  }
}
function renderMaterials() {
  const result = document.querySelector('#materials');
  const query = materialFilter.search.trim().toLowerCase();
  if (materialFilter.materialTab === '成品模板') {
    const records = allTemplates().filter(t=>t.kind==='free' && t.name.toLowerCase().includes(query));
    result.innerHTML = records.map(t=>`<button type="button" class="material template-material" data-action="apply-template" data-value="${esc(t.id)}"><strong>${esc(t.name)}</strong><span>${esc(t.purpose)}</span>${icon('plus',16)}</button>`).join('') ||
      empty('没有找到模板','试试更短的搜索词。');
    return;
  }
  const records = materials.filter(m=>(materialFilter.category === '全部' || m.category === materialFilter.category) && (m.label+m.sample).toLowerCase().includes(query));
  result.innerHTML = records.map(materialCard).join('') || empty('没有找到素材','试试其他关键词或分类。');
}
function renderTemplates() {
  const query = templateFilter.query.trim().toLowerCase();
  const { type, purpose, order } = templateFilter;
  let records = allTemplates().filter(t=>{
    const matchesType = {
      all:true, quick:t.kind==='quick', free:t.kind==='free', favorite:state.favorites.includes(t.id),
      recent:state.recent.includes(t.id), custom:t.custom,
    }[type];
    return matchesType && (!purpose || purpose===t.purpose) && t.name.toLowerCase().includes(query);
  });
  if (type === 'recent') records.sort((a,b)=>state.recent.indexOf(a.id)-state.recent.indexOf(b.id));
  else if (order === 'name') records.sort((a,b)=>a.name.localeCompare(b.name,'zh-CN'));
  else if (order === 'recent') records = [...records.filter(t=>t.custom), ...records.filter(t=>!t.custom).reverse()];
  document.querySelector('#catalog-results').innerHTML = records.length ?
    '<div class="catalog-count">'+records.length+' 套模板</div><div class="card-grid">' + records.map(t=>templateTile(t,state.favorites.includes(t.id))).join('')+'</div>' :
    empty('这里还没有模板','调整筛选条件，或在编辑器里存一套自己的模板。');
}
function renderIps() {
  const workspace=document.querySelector('#workspace-content');
  workspace.innerHTML=ipHubPage({
    profiles:state.customIps, example:demoCharacter, activeIpId:draftSelectedIpId(),
  });
}

function showDialog(title, body, className = '') {
  dialog.className = className;
  dialog.innerHTML = `<div class="dialog-head"><h2 id="dialog-title">${esc(title)}</h2>${button('close','',{glyph:'close',title:'关闭',classes:'icon-btn'})}</div><div class="dialog-body">${body}</div>`;
  if (!dialog.open) dialog.showModal();
}
function formDialog(title, fields, onSubmit, confirmText = '确定') {
  showDialog(title,`<form id="dialog-form">${fields}<div class="form-error" role="alert"></div><div class="dialog-actions">${button('close','取消',{classes:'btn'})}<button class="btn primary" type="submit">${esc(confirmText)}</button></div></form>`);
  const form = dialog.querySelector('form');
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const submit = form.querySelector('[type=submit]');
    submit.disabled = true;
    try {
      const keepOpen = await onSubmit(new FormData(form));
      if (!keepOpen) dialog.close();
    } catch (error) { form.querySelector('.form-error').textContent = error.message; }
    finally { submit.disabled = false; }
  });
}
const field = (label, name, value = '', attrs = '') => `<label class="field">${label}<input name="${name}" value="${esc(value)}" ${attrs}></label>`;

function snapshot() {
  undo.push({ blocks:structuredClone(active().blocks), selected, style:{ ...active().freeStyle } });
  if (undo.length>35) undo.shift();
  redo = [];
}
function travel(from,to) {
  const old = from.pop();
  if (!old) return;
  to.push({ blocks:structuredClone(active().blocks), selected, style:{...active().freeStyle} });
  active().blocks = old.blocks;
  active().freeStyle = old.style;
  selected = old.selected;
  persist();
  renderFree();
}
function updateBlocks(mutate, focus = false) {
  snapshot();
  mutate(active().blocks);
  persist();
  renderFree(focus ? selected : null);
}
function appendBlock(block) {
  updateBlocks(blocks => {
    const index = blocks.findIndex(b=>b.id===selected);
    blocks.splice(index<0 ? blocks.length : index+1,0,block);
    selected = block.id;
  },true);
}
function moveBlock(direction) {
  const index = active().blocks.findIndex(b=>b.id===selected);
  const to = index + direction;
  if (index<0 || to<0 || to>=active().blocks.length) return;
  updateBlocks(blocks=>blocks.splice(to,0,...blocks.splice(index,1)),true);
}
function updateMarkdown(text, caret) {
  const editor = document.querySelector('#markdown');
  active().markdown = text;
  if (editor) {
    editor.value = text;
    if (caret !== undefined) { editor.focus(); editor.setSelectionRange(caret,caret); }
  }
  updateQuick();
  persist();
}
function insertQuick(text, selection) {
  const editor = document.querySelector('#markdown');
  const [start,end] = selection || [editor.selectionStart,editor.selectionEnd];
  updateMarkdown(editor.value.slice(0,start) + text + editor.value.slice(end), start + text.length);
}
function format(command) {
  const editor = document.querySelector('#markdown');
  const { value, selectionStart:start, selectionEnd:end } = editor;
  const selection = value.slice(start,end);
  const inline = { bold:['**','**'], italic:['*','*'], strike:['~~','~~'], code:['`','`'] }[command];
  if (inline) {
    insertQuick(inline[0]+(selection || '文字')+inline[1]);
    return;
  }
  const block = { table:'\n\n| 列一 | 列二 |\n| --- | --- |\n| 内容 | 内容 |\n\n', rule:'\n\n---\n\n' }[command];
  if (block) { insertQuick(block); return; }
  const prefix = { h1:'# ',h2:'## ',h3:'### ',quote:'> ',list:'- ',ordered:'1. ' }[command];
  if (!prefix) return;
  const from = start===0 ? 0 : value.lastIndexOf('\n',start-1)+1;
  const nextLine = value.indexOf('\n', end);
  const to = nextLine<0 ? value.length : nextLine;
  const updated = value.slice(from,to).split('\n').map((line,index)=>
    (command==='ordered' ? index+1+'. ' : prefix)+line.replace(/^(#{1,6}|>|[-+*]|\d+\.)\s+/, '')
  ).join('\n');
  insertQuick(updated || prefix,[from,to]);
}
function insertImage(url, alt, selection) {
  const safe = safeUrl(url,true);
  if (!safe) throw new Error('请输入 HTTPS 图片地址或上传本地图片。');
  const image = '![' + alt.replace(/[\[\]\n]/g,' ') + '](<' + safe.replaceAll('>','%3E') + '>)';
  if (view==='quick') insertQuick('\n\n'+image+'\n\n',selection);
  if (view==='free') appendBlock(makeBlock(image,'配图'));
}
function imageDialog() {
  const editor = document.querySelector('#markdown');
  const selection = editor ? [editor.selectionStart,editor.selectionEnd] : null;
  showDialog('插入图片',`<p class="hint">上传本地图片，或粘贴图片的公开链接。</p>
    <form id="image-form">${field('替代文字','alt','配图','maxlength="80"')}${field('图片链接','url','','type="url" placeholder="https://…"')}
    <label class="field">上传本地图片<input type="file" name="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif,image/bmp"></label>
    <div class="form-error" role="alert"></div><div class="dialog-actions">${button('close','取消',{classes:'btn'})}<button class="btn primary" type="submit">插入图片</button></div></form>`);
  dialog.querySelector('form').addEventListener('submit', async event=>{
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const submit = form.querySelector('[type=submit]');
    submit.disabled = true;
    try {
      const file = data.get('file');
      insertImage(file.size ? await readImage(file) : data.get('url'), data.get('alt'), selection);
      dialog.close();
    } catch(error) { form.querySelector('.form-error').textContent = error.message; }
    finally { submit.disabled = false; }
  });
}
function addImported(markdown, name) {
  if (!markdown.trim()) throw new Error('没有可导入的正文。');
  if (markdown.length > 2_000_000) throw new Error('正文大小请控制在 2 MB 字符以内。');
  if (view === 'free') {
    const blocks = toBlocks(markdown);
    if (!blocks.length) throw new Error('没有可导入的组件。');
    updateBlocks(existing=>{ existing.push(...blocks); selected=blocks[0].id; },true);
  } else if (view === 'ai') {
    const draft = active();
    if (!draft.markdown.trim() || draft.markdown === demo) {
      if (name) draft.title = name;
      draft.aiSource = markdown;
      draft.markdown = localFormat(markdown);
      aiStep = 'preview';
      persist();
      render();
    } else {
      const next = createDraft(name || '导入的文章', localFormat(markdown), [], draft.quickStyle);
      next.aiSource = markdown;
      aiStep = 'preview';
      createAndOpen(next, 'ai');
    }
  } else if (!active().markdown.trim()) {
    if (name) active().title = name;
    updateMarkdown(markdown);
    render();
  } else {
    createAndOpen(createDraft(name || '导入的文章',markdown,[],active().quickStyle),'quick');
  }
  notify('文章已导入');
}
function importDialog() {
  formDialog('导入文章',`<p class="hint">支持 Markdown、纯文本和 HTML 文件。公开网页链接需允许浏览器读取。</p>
    <label class="field">选择文件<input type="file" name="source" accept=".md,.markdown,.txt,.html,.htm"></label>
    ${field('网页链接','url','','type="url" placeholder="https://…"')}
    <label class="field">粘贴 Markdown 或正文<textarea name="text" rows="5" placeholder="在这里粘贴文章…"></textarea></label>`, async data=>{
    const file = data.get('source');
    const url = data.get('url').trim();
    if (file.size) {
      if (!/\.(md|markdown|txt|html?)$/i.test(file.name)) throw new Error('请选择 Markdown、TXT 或 HTML 文件。');
      if (file.size>2*1024*1024) throw new Error('文件大小请控制在 2 MB 以内。');
      const content = await file.text();
      addImported(/\.html?$/i.test(file.name) ? htmlToMarkdown(content) : content,file.name.replace(/\.[^.]+$/,''));
    } else if (url) {
      if (!safeUrl(url) || !/^https?:/i.test(url)) throw new Error('请输入公开的 HTTP 或 HTTPS 网页链接。');
      let content, type, source;
      try {
        const response = await fetch(url,{ signal:AbortSignal.timeout(10000), credentials:'omit' });
        if (!response.ok) throw new Error('页面暂时无法读取');
        type = response.headers.get('content-type') || '';
        source = response.url || url;
        content = await response.text();
      } catch { throw new Error('此网页禁止跨站读取或暂时无法打开。可复制正文，或另存为 HTML 后导入。'); }
      addImported(type.includes('html') ? htmlToMarkdown(content,source) : content,'链接导入');
    } else addImported(String(data.get('text')),'导入的文章');
  },'导入文章');
}

function visibleBlocks() {
  return view==='free' ? active().blocks : [active().markdown];
}
function article() {
  return renderArticle(visibleBlocks(),currentStyle());
}
function articleIsEmpty() {
  return !visibleBlocks().some(block => (typeof block === 'string' ? block : block.markdown).trim());
}
function fileTitle() {
  return active().title.replace(/[\\/:*?"<>|]/g,'-').slice(0,90) || '公众号文章';
}
async function copyArticle() {
  if (articleIsEmpty()) { notify('先添加文章内容'); return; }
  const source = article();
  const text = view==='free' ? active().blocks.map(b=>b.markdown).join('\n\n') : active().markdown;
  if (navigator.clipboard?.write && typeof ClipboardItem !== 'undefined') {
    try {
      const html = inlineLocalImages(source).then(async ()=>{
        await Promise.allSettled([...source.querySelectorAll('img[src^="data:"]')].map(image=>image.decode()));
        prepareWechatArticle(source);
        return new Blob([source.outerHTML],{type:'text/html'});
      });
      await navigator.clipboard.write([new ClipboardItem({ 'text/html':html, 'text/plain':new Blob([text],{type:'text/plain'}) })]);
      notify('已复制富文本，可直接粘贴到公众号');
      return;
    } catch { /* Try selection-based rich text copy when permission is denied. */ }
  }
  await inlineLocalImages(source);
  prepareWechatArticle(source);
  const frame = document.createElement('div');
  Object.assign(frame.style,{position:'fixed',left:'-10000px',top:'0',width:'430px'});
  frame.append(source);
  document.body.append(frame);
  const selection = window.getSelection();
  const range = document.createRange();
  range.selectNodeContents(frame);
  selection.removeAllRanges();
  selection.addRange(range);
  let copied;
  try { copied = document.execCommand('copy'); }
  finally { selection.removeAllRanges(); frame.remove(); }
  if (copied) notify('已复制富文本，可粘贴到公众号');
  else notify('浏览器未授权剪贴板，请导出 HTML。');
}
async function exportAs(type) {
  if (articleIsEmpty()) { notify('先添加文章内容'); return; }
  if (type==='markdown') {
    const markdown = view==='free' ? active().blocks.map(b=>b.markdown).join('\n\n') : active().markdown;
    download(fileTitle()+'.md',new Blob([markdown],{type:'text/markdown;charset=utf-8'}));
  }
  if (type==='html') {
    const content = article();
    await inlineLocalImages(content);
    download(fileTitle()+'.html',new Blob([htmlDocument(content,active().title)],{type:'text/html;charset=utf-8'}));
  }
  if (type==='png') {
    notify('正在生成长图…');
    download(fileTitle()+'.png',await articlePng(article()));
    notify('长图已导出');
  }
  if (dialog.open) dialog.close();
}
function createAndOpen(draft, mode) {
  state.drafts.unshift(draft);
  state.active = draft.id;
  selected = null;
  undo = [];
  redo = [];
  navigate(mode);
}
function applyThemeToStyle(baseStyle, nextStyle) {
  const { ip, ending } = baseStyle || {};
  return {
    ...structuredClone(nextStyle),
    ...(ip ? { ip:structuredClone(ip) } : {}),
    ...(ending !== undefined ? { ending } : {}),
  };
}
function pendingTopics() {
  const started = new Set(state.drafts.map(draft=>draft.topicId));
  return state.topics.filter(topic=>!started.has(topic.id));
}
function columnsPage() {
  return `<section class="hub-page">
    ${backToMe()}
    <div class="hub-head"><h1>栏目预设</h1>${button('column-edit','新建栏目',{glyph:'plus',classes:'btn primary'})}</div>
    <div class="topic-panel">
      ${state.columns.length ? state.columns.map(column=>`<div class="topic-row">
        <div class="topic-copy"><strong>${esc(column.name)}</strong>${column.audience ? `<p>${esc(column.audience)}</p>` : ''}</div>
        ${button('column-edit','编辑',{value:column.id,classes:'btn small'})}
      </div>`).join('') : '<p class="hint">保存一套写作要求、版式和 IP，可在创作时选用。</p>'}
    </div>
  </section>`;
}
function editColumn(id) {
  const column=state.columns.find(item=>item.id===id);
  const select=(label,key,options)=>`<label class="field">${label}<select name="${key}">
    <option value="">沿用文章当前设置</option>${options.map(({id,name})=>`<option value="${esc(id)}" ${column?.[key]===id?'selected':''}>${esc(name)}</option>`).join('')}
  </select></label>`;
  formDialog(column?'编辑栏目':'新建栏目',`
    ${field('栏目名称','name',column?.name || '','required maxlength="60" placeholder="例如：工具实测"')}
    ${field('读者定位（选填）','audience',column?.audience || '','maxlength="160"')}
    <label class="field">文章结构（选填）<textarea name="structure" rows="3" maxlength="500">${esc(column?.structure || '')}</textarea></label>
    ${select('排版模板','themeId',allTemplates().filter(item=>item.kind==='quick'))}
    ${select('默认 IP','ipId',state.customIps)}
    <label class="field">文末引导（选填）<textarea name="ending" rows="2" maxlength="180">${esc(column?.ending || '')}</textarea></label>
    ${column ? button('column-delete','删除栏目',{value:id,classes:'text-btn'}) : ''}
  `,data=>{
    const values=Object.fromEntries([...data].map(([key,value])=>[key,value.trim()]));
    if (!values.name) throw new Error('请输入栏目名称。');
    const previous=state.columns;
    state.columns=[{id:column?.id || crypto.randomUUID(),...values},...previous.filter(item=>item.id!==column?.id)];
    persist();
    if (!hasStorage) {
      state.columns=previous;
      throw new Error('本机存储空间不足，栏目未保存。');
    }
    render();
    notify('已保存栏目预设');
  },'保存栏目');
  dialog.classList.add('topic-dialog');
}
function applyColumn(id) {
  const draft=active();
  const column=state.columns.find(item=>item.id===id);
  draft.columnId=column?.id || '';
  draft.columnInstruction=column ? [column.audience && '目标读者：'+column.audience,column.structure && '文章结构：'+column.structure].filter(Boolean).join('\n') : '';
  if (column) {
    const template=allTemplates().find(item=>item.id===column.themeId);
    for (const key of ['quickStyle','freeStyle']) {
      if (template) draft[key]=applyThemeToStyle(draft[key],template.style);
      if (column.ending) draft[key]={...draft[key],ending:column.ending,
        ...(draft[key].ip ? {ip:{...draft[key].ip,cta:column.ending,footerLayout:'follow'}} : {})};
    }
    if (state.customIps.some(item=>item.id===column.ipId)) {
      selectDraftIp(column.ipId,draft);
      if (column.ending) for (const key of ['quickStyle','freeStyle']) {
        Object.assign(draft[key].ip,{cta:column.ending,footerLayout:'follow'});
      }
    }
  }
  persist();
  if (column) notify('已应用「'+column.name+'」');
}
function markArticlePublished(id) {
  const draft=state.drafts.find(item=>item.id===id);
  if (!draft || articleStage(draft)!=='pushed') return;
  formDialog('标记已发布',`
    <p class="hint">请在微信公众号后台发布这篇草稿后，再更新工作台里的状态。</p>
    <label class="field">公众号文章链接（选填）<input type="url" name="url" inputmode="url" maxlength="2048" placeholder="https://"></label>
  `,data=>{
    if (articleStage(draft)!=='pushed') return;
    const url=String(data.get('url') || '').trim();
    if (url && (!/^https?:\/\//i.test(url) || !URL.canParse(url))) throw new Error('请输入有效的文章链接。');
    draft.publishedAt=Date.now();
    draft.publishedUrl=url;
    persist();
    if (!hasStorage) {
      delete draft.publishedAt;
      delete draft.publishedUrl;
      throw new Error('本机存储空间不足，状态未保存。');
    }
    render();
    notify('已标记为已发布');
  },'确认已发布');
  dialog.classList.add('topic-dialog');
}
function editTopic(id) {
  const topic = state.topics.find(item=>item.id===id);
  formDialog(topic ? '编辑选题' : '记选题',`
    ${field('一句想法','title',topic?.title || '','required maxlength="160" placeholder="例如：我怎么用 AI 整理采访笔记"')}
    <details class="topic-extras" ${topic?.url || topic?.notes ? 'open' : ''}>
      <summary>添加链接或素材（选填）</summary>
      <label class="field">原文链接<input type="url" name="url" value="${esc(topic?.url || '')}" inputmode="url" maxlength="2048" placeholder="https://"></label>
      <label class="field">素材笔记<textarea name="notes" rows="4" maxlength="4000" placeholder="摘录几句，或记下你想写的角度">${esc(topic?.notes || '')}</textarea></label>
    </details>
    ${topic ? button('topic-delete','删除选题',{value:id,classes:'text-btn'}) : ''}
  `,data=>{
    const values=parseTopic(data);
    const previous=state.topics;
    state.topics=[{id:topic?.id || crypto.randomUUID(),...values},...previous.filter(item=>item.id!==topic?.id)];
    persist();
    if (!hasStorage) {
      state.topics=previous;
      throw new Error('本机存储空间不足，选题未保存。');
    }
    render();
    notify('已保存选题');
  },'保存选题');
  dialog.classList.add('topic-dialog');
}
function startTopic(id) {
  const existing=state.drafts.find(draft=>draft.topicId===id);
  if (existing) { actions['open-draft'](existing.id); return; }
  const topic=state.topics.find(item=>item.id===id);
  if (!topic) return;
  const draft=createDraft(topic.title,'',[],styleFor(themes[0]));
  Object.assign(draft,{topicId:id,aiSource:topicSource(topic),aiIntent:'expand',updatedAt:Date.now()});
  if (dialog.open) dialog.close();
  aiStep='write';
  aiDrawer='';
  editingParaIndex=-1;
  createAndOpen(draft,'ai');
  document.querySelector('#ai-source')?.scrollIntoView({block:'nearest'});
}
function openDrafts() {
  const all = allTemplates();
  const rows = state.drafts.map(d => {
    const style = d.mode === 'free' ? d.freeStyle : d.quickStyle;
    const colors = colorsFor(style);
    const themeName = all.find(t => t.id === style.theme)?.name || '自定义样式';
    const shots = d.illustrationPlan?.shots || [];
    const placed = shots.filter(s => s.image && (d.markdown.includes(s.image) || d.blocks.some(b => b.markdown.includes(s.image)))).length;
    const ipName = d.illustrationPlan?.ipName || style.ip?.name || '';
    const isCurrent = d.id === state.active;
    return `<div class="list-row draft-row ${isCurrent ? 'is-current' : ''}">
      <div class="draft-row-meta">
        <div class="draft-row-title">${icon('mark', 16)}<strong>${esc(d.title)}</strong>${isCurrent ? '<small class="ip-badge">当前</small>' : ''}</div>
        <div class="draft-row-tags">
          <span><i class="ai-dot" style="background:${colors.color}"></i><i class="ai-dot" style="background:${colors.accent}"></i>${esc(themeName)}</span>
          ${ipName ? `<span>IP：${esc(ipName)}</span>` : ''}
          ${placed ? `<span>已固定 ${placed} 张配图</span>` : (shots.length ? `<span>${shots.length} 处配图方案</span>` : '')}
        </div>
      </div>
      <div class="draft-row-actions">
        ${button('open-draft', isCurrent ? '继续看' : '打开', { value:d.id, classes:isCurrent ? 'btn primary small' : 'btn small' })}
        ${button('delete-draft', '', { glyph:'trash', value:d.id, classes:'icon-btn', title:'删除草稿' })}
      </div>
    </div>`;
  }).join('');
  showDialog('我的文章草稿', `<p class="hint">每篇文章独立固定保存自己的排版样式与已插入配图。</p>
    <div class="draft-list">${rows}</div>
    <div class="dialog-actions">${button('new-draft', '新建文章', { glyph:'plus', classes:'btn primary' })}</div>`);
}
function toggle(collection,value) {
  state[collection] = state[collection].includes(value) ? state[collection].filter(id=>id!==value) : [...state[collection],value];
  persist();
}
function saveTemplate() {
  if (view==='templates') {
    formDialog('创建模板','<p class="hint">选择模板类型后，当前草稿会保存到「我创建的」。</p>' +
      field('模板名称','name',active().title,'required maxlength="36"')+
      '<label class="field">类型<select name="kind"><option value="quick">快速模板</option><option value="free">精致模板</option></select></label>',
      data=>storeTemplate(data.get('name'),data.get('kind')),'保存模板');
    return;
  }
  formDialog('存为模板',field('模板名称','name',active().title,'required maxlength="36"'),data=>storeTemplate(data.get('name'),view==='free'?'free':'quick'),'保存模板');
}
function storeTemplate(name, kind) {
  if (!name.trim()) throw new Error('请填写模板名称。');
  const draft = active();
  const style = kind==='quick' ? draft.quickStyle : draft.mode==='quick' ? draft.quickStyle : draft.freeStyle;
  const blocks = kind==='quick' ? [draft.markdown || demo] :
    draft.mode==='free' && draft.blocks.length ? structuredClone(draft.blocks) : toBlocks(draft.markdown);
  if (kind==='free' && !blocks.length) throw new Error('先添加要保存的组件。');
  state.templates.unshift({ id:crypto.randomUUID(),name:name.trim(),purpose:'自定义',kind,style:{...style},blocks,custom:true });
  persist();
  if (view==='templates') { templateFilter = { query:'',purpose:'',type:'custom',order:'featured' }; render(); }
  notify('已保存到「我创建的」');
}
function templatePreview(template) {
  const blocks = template.blocks || [template.markdown || styleSample];
  showDialog(template.name,`<div class="modal-paper"></div>
    <div class="dialog-actions">${button('apply-template','使用模板',{value:template.id,glyph:'arrow',classes:'btn primary'})}</div>`,'preview-dialog');
  dialog.querySelector('.modal-paper').append(renderArticle(blocks,template.style));
}
function useTemplate(template) {
  state.recent = [template.id, ...state.recent.filter(id=>id!==template.id)].slice(0,40);
  if (dialog.open) dialog.close();
  if (template.kind==='quick') {
    const draft = active();
    draft.quickStyle = applyThemeToStyle(draft.quickStyle, template.style);
    const targetView = window.innerWidth <= 768 || draft.mode === 'ai' ? 'ai' : 'quick';
    if (targetView === 'ai') aiStep = 'preview';
    navigate(targetView);
    notify('已为本文固定套用「'+template.name+'」');
    return;
  }
  const blocks = template.blocks ? template.blocks.map(block=>({...structuredClone(block),id:crypto.randomUUID()})) : toBlocks(template.markdown);
  const draft = createDraft(template.name,blocks.map(b=>b.markdown).join('\n\n'),blocks,template.style);
  draft.mode = 'free';
  createAndOpen(draft, window.innerWidth <= 768 ? 'ai' : 'free');
  if (window.innerWidth <= 768) aiStep = 'preview';
  notify('已用模板创建草稿');
}
function displayPlan(plan) {
  showDialog(plan.title,`<p class="hint">提示词和角色参考图已保存到「我的创作方案」。</p><label class="field">图像生成提示词<textarea rows="6" readonly>${esc(plan.prompt)}</textarea></label>
    <div class="dialog-actions wrap">${button('download-ref','下载角色参考图',{glyph:'download',value:plan.character,classes:'btn'})}
    ${button('plan-insert','放入排版',{glyph:'arrow',value:plan.id,classes:'btn'})}${button('plan-copy','复制提示词',{glyph:'copy',value:plan.id,classes:'btn primary'})}</div>`);
}
function showPlans() {
  const list = state.plans.map(plan=>`<div class="list-row"><span>${icon('spark')}<strong>${esc(plan.title)}</strong></span>${button('open-plan','打开',{classes:'btn small',value:plan.id})}</div>`).join('');
  showDialog('我的创作方案',list ? '<div class="draft-list">'+list+'</div>' : empty('还没有创作方案','在广场选择一个角色，填写场景和动作开始。'));
}
async function characterReference(id,size = 512) {
  const index = characters.findIndex(c=>c.id===id);
  if (index<0) throw new Error('参考角色不存在。');
  const image = new Image();
  image.src = './images/characters.jpg';
  await image.decode();
  const width = image.naturalWidth/3;
  const height = image.naturalHeight/2;
  const canvas = document.createElement('canvas');
  canvas.width=size;
  canvas.height=size;
  canvas.getContext('2d').drawImage(image,index%3*width,Math.floor(index/3)*height,width,height,0,0,size,size);
  return canvas;
}

function openLab(tab, profile, initialStyle) {
  const target = view==='free' || (view!=='quick' && active().mode==='free') ? 'free' : 'quick';
  const style = structuredClone(initialStyle || active()[target+'Style']);
  lab = {
    style, tab, target, profile, category:'chapter', useExample:tab!=='themes', paletteFilter:'all',
    templateId:style.theme, templates:allTemplates().filter(t=>t.kind==='quick'),
    ideas:profile?.ideas || [],
  };
  renderLab();
}
function renderLab() {
  const sameTab = dialog.querySelector('[data-lab-tab]')?.dataset.labTab===lab.tab;
  const scroll = sameTab ? dialog.querySelector('[data-lab-scroll]')?.scrollTop || 0 : 0;
  const focused = sameTab && dialog.contains(document.activeElement) ? document.activeElement.dataset : null;
  showDialog('样式库',labBody(lab),'lab-dialog');
  const list = dialog.querySelector('[data-lab-scroll]');
  if (list) list.scrollTop=scroll;
  if (focused?.action) {
    [...dialog.querySelectorAll('[data-action]')].find(btn=>btn.dataset.action===focused.action &&
      btn.dataset.value===focused.value)?.focus({preventScroll:true});
  } else if (focused?.paletteFilter!==undefined) dialog.querySelector('[data-palette-filter]')?.focus();
  drawLabPreview();
}
function drawLabPreview() {
  const preview = document.querySelector('#lab-preview-paper');
  if (!preview) return;
  const draft = active();
  const blocks = lab.target==='free' ? draft.blocks : [draft.markdown];
  const hasContent = blocks.some(block=>(typeof block==='string' ? block : block.markdown).trim());
  const scroll = preview.scrollTop;
  const label = dialog.querySelector('.lab-preview-heading > span');
  if (label) label.textContent = lab.useExample || !hasContent ? '样式示例' : '文章预览';
  preview.replaceChildren(renderArticle(lab.useExample || !hasContent ? [styleSample] : blocks,lab.style));
  preview.scrollTop = scroll;
}
function setLabColor(role,value,otherType) {
  lab.style.colors = {...colorsFor(lab.style),[role]:value};
  const other = dialog.querySelector('[data-lab-'+(otherType)+'="'+role+'"]');
  if (other) other.value = value.toUpperCase();
  const {paper,ink} = colorsFor(lab.style);
  dialog.querySelector('#lab-contrast').textContent = contrast(paper,ink).toFixed(1)+':1';
  dialog.querySelectorAll('.lab-palette.on').forEach(tile=>tile.classList.remove('on'));
  drawLabPreview();
}
async function uploadLabIp(file) {
  const workingLab = lab;
  try {
    const source = await readImage(file);
    const extracted = await extractIp(source);
    if (workingLab!==lab || !dialog.open) return;
    const name = file.name.replace(/\.[^.]+$/,'').slice(0,40);
    lab.profile = { image:extracted.image,name };
    lab.style.ip = { image:extracted.image,name,header:true,chapters:true };
    lab.ideas = extracted.palettes;
    lab.style.colors = lab.ideas[0].colors;
    lab.tab = 'palette';
    lab.paletteFilter = 'ip';
    renderLab();
    notify('已从图像生成三套配色');
  } catch (error) { notify(error.message || '图像读取失败。'); }
}
async function designIp(id) {
  const character = lookupCharacter(id);
  const image = character.image || (characters.includes(character) ? (await characterReference(id,128)).toDataURL('image/webp',.82) : '');
  const recipe = characterStyle(character);
  const colors = colorsFor(recipe);
  const profile = { ...character,image,ideas:character.ideas || paletteIdeas(colors.color,colors.accent) };
  const style = character.style || {
    ...styleFor(themes[0]), ...recipe,
    ip:{ name:character.name,image,header:true,chapters:true },
  };
  openLab('palette',profile,style);
}
function applyLab() {
  if (lab.target==='free') snapshot();
  active()[lab.target+'Style'] = structuredClone(lab.style);
  dialog.close();
  navigate(lab.target);
  notify('整篇样式已应用');
}
function saveLabTheme() {
  const previous = lab;
  formDialog('保存为主题',field('主题名称','name','','required maxlength="36" placeholder="例如：我的蓝橙专栏"'),data=>{
    const name = data.get('name').trim();
    if (!name) throw new Error('请填写主题名称。');
    state.templates.unshift({ id:crypto.randomUUID(),name,purpose:'自定义',kind:'quick',
      custom:true,style:structuredClone(previous.style),blocks:[styleSample] });
    persist();
    lab=previous;
    lab.templates=allTemplates().filter(t=>t.kind==='quick');
    renderLab();
    notify('主题已收藏到「我创建的」');
    return true;
  },'保存主题');
}
function saveIpStyle() {
  const {profile,style,ideas} = lab;
  const name = style.ip?.name?.trim();
  if (!name) { notify('先填一个 IP 名称'); return; }
  const id = profile.kind==='我的 IP' ? profile.id : crypto.randomUUID();
  const saved = {
    id,name,kind:'我的 IP',note:'自定义的文章配色与角色样式。',image:profile.image,
    colors:colorsFor(style),style:structuredClone(style),ideas:ideas.map(idea=>structuredClone(idea)),
    ...(profile.dna ? {dna:{...profile.dna,name}} : {}),
  };
  state.customIps = [saved,...state.customIps.filter(item=>item.id!==id)];
  lab.profile = saved;
  persist();
  if (view==='ips') renderIps();
  notify('已保存到「我的 IP」');
}

function activeEditorMode() {
  if (view==='quick' || view==='free') return view;
  if (view==='ai') return 'quick';
  return active().mode==='free' ? 'free' : 'quick';
}
function draftContent(draft=active(),mode=activeEditorMode()) {
  return mode==='free' ? draft.blocks.map(block=>block.markdown).join('\n\n') : draft.markdown;
}
function openAIFlow() {
  openFormatDialog({
    showDialog,button,source:draftContent()===demo?'':draftContent(),
    choices:allTemplates().filter(item=>item.kind==='quick'),
    onIllustrate:()=>openIpStudio({startWithPlan:true,flow:true}),
    onApply:(markdown,themeId,save)=>{
      const title=markdown.match(/^#\s+(.+)$/m)?.[1].trim().slice(0,48) || '整理后的文章';
      const theme=lookupTemplate(themeId);
      const style=theme?.style || active()[activeEditorMode()+'Style'];
      if (!save) return renderArticle([markdown],style);
      const draft=createDraft(title,markdown,[],style);
      draft.flowStep='illustration';
      dialog.close();
      createAndOpen(draft,'quick');
      notify('已保存排版，可继续配图');
    },
  });
}
function openArticlePipeline() {
  const draft=active();
  const next=draft.flowStep==='publish'?'draft-publish':draft.flowStep==='footer'?'article-footer-flow':'article-illustrate';
  showDialog('发布流水线',`<div class="pipeline-menu">
    <div><strong>正文与排版</strong><p class="hint">用 AI 整理 Markdown、按要求改稿，或继续编辑当前草稿。</p>
      ${button('ai-format','打开 AI 模式',{glyph:'spark',classes:'btn'})}${button('close','返回高级编辑',{classes:'btn quiet'})}</div>
    <div><strong>正文配图</strong><p class="hint">规划位置、挑选或生成图片，再插入文章。</p>
      ${button('article-illustrate','配图方案',{classes:next==='article-illustrate'?'btn primary':'btn'})}
      ${button('asset-library','本地配图库',{classes:'btn quiet'})}</div>
    <div><strong>文末</strong><p class="hint">添加寄语、作者简介、关注或星标引导，也可以留空。</p>
      ${button('article-footer-flow','设置文末',{classes:next==='article-footer-flow'?'btn primary':'btn'})}</div>
    <div><strong>公众号草稿</strong><p class="hint">生成标题、摘要和封面，预览正文后推送到草稿箱。</p>
      ${button('draft-publish','准备发布',{classes:next==='draft-publish'?'btn primary':'btn'})}</div>
  </div>`,'pipeline-dialog');
}
async function openArticleFooter({flow=false}={}) {
  const draft=active();
  const mode=activeEditorMode();
  const source=draftContent(draft,mode);
  showDialog('文末配置','<p class="hint">正在加载本地图片…</p>');
  let assets=[];
  try {
    assets=(await listAssets()).filter(item=>['article','footer','upload','cover'].includes(item.kind));
  } catch { /* Text and manual configuration still work. */ }
  if (active()!==draft || !dialog.open) return;
  openFooterSettings({
    showDialog,button,source,style:draft[mode+'Style'],
    footerAssets:assets.map(asset=>({name:asset.name || '已保存图片',src:asset.src})),
    onStoreImage:async(img,{name}={})=>(await storeAsset(img,{draftId:draft.id,kind:'footer',name})).src,
    onApply:style=>{
      if (draft!==active()) return;
      if (mode==='free') snapshot();
      draft[mode+'Style']=style;
      if (flow) draft.flowStep='publish';
      persist();
      render();
      if (flow) openDraftPublish();
      else notify('文末已应用到文章');
    },
  });
}
function openDraftPublish(draft=active(),mode=activeEditorMode()) {
  const source=draftContent(draft,mode);
  if (!source.trim()) {notify('请先添加文章正文'); return;}
  draft.flowStep='publish';
  persist();
  openPublishDialog({
    showDialog,button,source,draft,
    article:()=>renderArticle(mode==='free'?draft.blocks:[draft.markdown],draft[mode+'Style']),
    onSave:publication=>{
      const previous=articleStage(draft);
      draft.publication=publication;
      persist();
      if (view==='articles' && articleStage(draft)!==previous) render();
    },
    onBack:()=>view==='articles' ? dialog.close() : openArticleFooter({flow:true}),
  });
}
async function openAssetLibrary(returnTo='') {
  const draft=active();
  const back=returnTo==='studio'
    ? button('asset-library-back','返回配图方案',{classes:'btn'})
    : button('article-pipeline','返回发布流水线',{classes:'btn'});
  showDialog('本地配图库','<p class="hint" data-asset-content role="status">正在读取已保存图片…</p>','asset-dialog');
  const mount=dialog.querySelector('[data-asset-content]');
  try {
    await migrateDraftImages(draft);
    const assets=await listAssets();
    if (!dialog.open || !mount.isConnected) return;
    const shown=assets.filter(asset=>!['avatar','views'].includes(asset.kind));
    libraryAssets=shown;
    const current=shown.filter(asset=>asset.draftId===draft.id);
    const others=shown.filter(asset=>asset.draftId!==draft.id);
    const cards=items=>items.map(asset=>`<article class="asset-card">
      <img loading="lazy" src="${esc(asset.src)}" alt="${esc(asset.name || '本地生成图片')}">
      <strong>${esc(asset.name || '本地图片')}</strong>
      <div class="publish-inline"><a class="btn small" href="${esc(asset.src)}" download>下载</a>
      ${button('asset-insert','插入当前正文',{value:asset.id,classes:'btn small'})}</div></article>`).join('');
    showDialog('本地配图库',`<div class="asset-library">${current.length?`<h3>当前草稿</h3><div class="asset-grid">${cards(current)}</div>`:''}
      ${others.length?`<h3>其他草稿与已保存图片</h3><div class="asset-grid">${cards(others)}</div>`:''}
      ${shown.length?'':'<p class="hint">这里还没有图片。完成生图后，图片会自动保存到这里。</p>'}</div>
      <div class="dialog-actions">${back}</div>`,'asset-dialog');
  } catch(error) { if (mount.isConnected) mount.textContent=error.message; }
}
async function migrateDraftImages(draft) {
  const shots=draft.illustrationPlan?.shots || [];
  let changed=false;
  for (const shot of shots) {
    const source=shot.image;
    if (!/^data:image\/(?:png|jpeg|webp);base64,/i.test(source || '')) continue;
    try {
      const asset=await storeAsset(source,{draftId:draft.id,kind:'article',name:shot.heading,shotId:shot.id});
      shot.image=asset.src;
      draft.markdown=draft.markdown.replaceAll(source,asset.src);
      for (const block of draft.blocks) block.markdown=block.markdown.replaceAll(source,asset.src);
      changed=true;
    } catch { /* The original image remains intact if migration fails. */ }
  }
  if (changed) persist();
}
function insertLibraryAsset(id) {
  const asset=libraryAssets.find(item=>item.id===id);
  if (!asset) return;
  const draft=active();
  const mode=activeEditorMode();
  const text=draftContent(draft,mode);
  if (text.includes(asset.src)) {notify('文章里已经有这张图片'); return;}
  const plan=draft.illustrationPlan;
  const savedShot=asset.draftId===draft.id && plan?.shots.find(item=>item.id===asset.shotId && (!asset.name || item.heading===asset.name));
  const shot=savedShot
    ? {...savedShot,image:asset.src}
    : {kind:'ending',heading:asset.name || '文章配图',image:asset.src};
  if (mode==='free') snapshot();
  addStudioPicture(draft,{target:mode,markdown:text},shot);
  if (savedShot) Object.assign(savedShot,shot);
  if (plan) plan.articleKey=articleKey(draftContent(draft,mode));
  dialog.close();
  navigate(mode);
  notify('已插入当前文章');
}

async function openIpStudio({profile,isDemo=false,profileOnly=false,flow=false,returnToArticle=false,returnToAi=false} = {}) {
  const draft=active();
  const target=activeEditorMode();
  if (!isDemo && !profileOnly && !profile) {
    const selectedId=draftSelectedIpId(draft);
    if (selectedId) profile=state.customIps.find(item=>item.id===selectedId);
  }
  if (!isDemo && !profileOnly && draft.illustrationPlan?.shots.some(shot=>shot.image?.startsWith('data:'))) {
    await migrateDraftImages(draft);
    if (active()!==draft) return;
  }
  const draftStyle=draft[target+'Style'];
  const base = isDemo ? styleFor(themes.find(t=>t.id==='morning-edition')) : profileOnly ? profile?.style || styleFor(themes[0]) : draftStyle;
  const oldIp = isDemo ? {} : profile ? profile.dna || profile.style?.ip || {} : profileOnly ? {} : draftStyle.ip || {};
  const source = isDemo ? characters.find(c=>c.id==='duck') : profile;
  const image = source?.image || oldIp.image || oldIp.referencePhoto || (source && characters.includes(source)
    ? (await characterReference(source.id,160)).toDataURL('image/webp',.82) : '');
  const defaultIp = { name:source?.name || '',role:'',bio:source?.note || '',appearance:source?.trait || '',
    anchors:'',style:'',portraitStyle:'编辑手绘',avoid:'',variation:'',header:true,chapters:true,headerLayout:'masthead',footerLayout:'follow',
    tagline:'',footerTitle:'',cta:!profile && !profileOnly ? draftStyle.ending || '' : '',
  };
  const demoBrand = isDemo ? {...demoIp,bio:'把写作到发布的每一步讲清楚。',
    tagline:'河湾写作课',footerTitle:'下次继续一起做排版',
    cta:'如果你在打磨自己的公众号，欢迎关注，之后一起练习标题、图文和移动端阅读。'} : {};
  const ip = {...defaultIp,type:profile && !oldIp.referencePhoto ? 'virtual' : 'real',...oldIp,...demoBrand,image};
  if (!isDemo && !profileOnly && !profile && draftStyle.ip && !oldIp.footerLayout && !draftStyle.ending) ip.footerLayout='none';
  const blocks = isDemo ? [ipTutorial] : target==='free' ? draft.blocks : [draft.markdown];
  const markdown = blocks.map(block=>typeof block==='string'?block:block.markdown).join('\n\n');
  const savedPlan = !isDemo && !profileOnly ? draft.illustrationPlan : null;
  const shots=(savedPlan?.shots || []).map(shot=>({...shot,
    inserted:shot.image ? markdown.includes(shot.image) : Boolean(shot.inserted && savedPlan.articleKey===articleKey(markdown)),
  }));
  studio = {
    draftId:draft.id, flow, profileOnly, returnToArticle, returnToAi, previewOpen:isDemo, target,title:isDemo?'一封活动招募信，怎么写得让人看完就能报名':draft.title,
    markdown,blocks,articleStyle:{...base},ip,tab:'prompts',
    ordinary:profile ? false : (savedPlan?.ordinary ?? !ip.name),demo:isDemo,curatedDemo:isDemo || Boolean(draft.ipDemo),
    profileId:profile?.kind==='我的 IP' ? profile.id : ip.profileId,
    slots:savedPlan?.slots || [...originalStudioSlots],visualStyle:savedPlan?.style || '跟随 IP 风格',
    shots,candidates:[],dirty:Boolean(profile && shots.length && savedPlan.ipName!==ip.name),designPrompt:'',
    profiles:state.customIps,paletteIdeas:profile?.ideas || state.customIps.find(p=>p.id===ip.profileId)?.ideas || [],

  };
  if (profile && !studio.ip.profileId) studio.ip.profileId=profile.id;
  if (isDemo) {
    studio.articleStyle.parts={...studio.articleStyle.parts,title:'plain'};
    studio.shots=generateStudioShots(studio);
  }
  renderIpStudio();
  if (!isDemo && !profileOnly) {
    const opened=studio;
    try {
      const assets=await listAssets({draftId:draft.id,kind:'article'});
      if (studio!==opened || !dialog.open || opened.busy) return;
      if (!opened.shots.length && assets.length) {
        const byId=new Map();
        for (const asset of assets) if (asset.shotId && !byId.has(asset.shotId)) byId.set(asset.shotId,asset);
        opened.shots=generateStudioShots(opened).filter(shot=>byId.has(shot.id));
      }
      const hydrated=attachSavedImages(opened.shots,assets,opened.markdown);
      if (hydrated.some((shot,index)=>shot!==opened.shots[index])) {
        opened.shots=hydrated;
        persistStudioPlan(opened);
        renderIpStudio();
      }
    } catch { /* Stored draft metadata remains usable while the image library is offline. */ }
  }
}
function attachSavedImages(shots,assets,markdown) {
  return shots.map(shot=>{
    if (shot.image) return shot;
    const found=assets.find(asset=>asset.shotId===shot.id && (!asset.name || asset.name===shot.heading));
    return found ? {...shot,image:found.src,inserted:markdown.includes(found.src)} : shot;
  });
}
function renderIpStudio() {
  if (studio.profileOnly) {
    const body=dialog.querySelector('.dialog-body');
    const scroll=body?.scrollTop || 0;
    const advanced=Boolean(body?.querySelector('.ip-profile-more')?.open || studio.designPrompt);
    showDialog(studio.profileId?'IP 详情':'新建 IP',ipProfileBody(studio,advanced),'ip-profile-dialog');
    dialog.querySelector('.dialog-body').scrollTop=scroll;
    return;
  }
  const sameTab = dialog.querySelector('.studio-tab-content')?.dataset.tab===studio.tab;
  const scroll = sameTab ? dialog.querySelector('.studio-tab-content').scrollTop : 0;
  const previewScroll = dialog.querySelector('#studio-article')?.scrollTop || 0;
  showDialog('IP 工作台',ipStudioBody(studio),'ip-studio-dialog');
  const controls=dialog.querySelector('.studio-tab-content');
  controls.dataset.tab=studio.tab;
  controls.scrollTop=scroll;
  drawStudioPreview();
  dialog.querySelector('#studio-article').scrollTop=previewScroll;
}
function drawStudioPreview() {
  const node = dialog.querySelector('#studio-article');
  if (!node) return;
  const scroll = node.scrollTop;
  node.replaceChildren(studioPreview(studio));
  node.scrollTop=scroll;
}
function studioMessage(message) {
  const feedback=dialog.querySelector('[data-studio-feedback]');
  if (feedback) feedback.textContent=message;
}
function studioIsOpen(current) {
  return studio===current && dialog.open && (dialog.classList.contains('ip-studio-dialog') || dialog.classList.contains('ip-profile-dialog'));
}
function dirtyStudio() {
  if (studio.busy) studio.revision=(studio.revision || 0)+1;
  studio.dirty=studio.shots.length>0;
  const status=dialog.querySelector('[data-studio-status]');
  if (studio.dirty && status) status.textContent='设定或画风已调整，重新生成可更新提示词。';
}
async function regenerateStudio() {
  if (studio.busy) return;
  if (!studio.ordinary && (!studio.ip.name.trim() || !(studio.ip.image || studio.ip.appearance.trim() || studio.ip.anchors.trim()))) {
    studioMessage('请先选择一个已有 IP，或在 IP 设定中填写名称并添加外观锚点或参考图。'); return;
  }
  if (!studio.markdown.trim() || !studio.slots.length) { studioMessage('请先添加正文并选择配图位置。'); return; }
  const pending=studio;
  const revision=studio.revision;
  const baseShots=generateStudioShots(studio);
  if (!baseShots.length) {studioMessage('请选择其他位置，或在正文中加入章节标题。'); return;}
  studio.busy=true;
  renderIpStudio();
  studioMessage('正在分析文章的关键画面…');
  let shots=baseShots;
  let feedback='配图方案已生成。';
  try {
    const {name,appearance,anchors,avoid,style}=studio.ip;
    const data=await requestAI('format',{
      source:studio.markdown,mode:'illustrations',
      context:{ip:studio.ordinary ? null : {name,appearance,anchors,avoid,style},visualStyle:studio.visualStyle,
        placements:baseShots.map(({id,kind,heading,placement})=>({id,kind,heading,placement}))},
    });
    const concepts=new Map(data.shots.map(shot=>[shot.id,shot]));
    const byLength=(value,limit)=>typeof value==='string' ? value.trim().slice(0,limit) : '';
    shots=baseShots.map(shot=>{
      const idea=concepts.get(shot.id);
      const scene=byLength(idea?.scene,850);
      if (!scene) return shot;
      const purpose=byLength(idea.purpose,360) || shot.purpose;
      const palette=byLength(idea.palette,240);
      const prompt=shot.prompt.split('\n').map(line=>{
        if (line.startsWith('画面任务：')) return '画面任务：'+purpose;
        if (line.startsWith('场景和构图：')) return '场景和构图：'+scene+(palette?'\n场景主题色：'+palette:'');
        return line;
      }).join('\n');
      return {...shot,scene,purpose,prompt};
    });
    if (!shots.some((shot,index)=>shot!==baseShots[index])) feedback='已提供本地配图方案。模型未返回可用的新场景。';
  } catch(error) {feedback='已提供本地配图方案。'+error.message;}
  finally {pending.busy=false;}
  if (!studioIsOpen(pending)) return;
  if (pending.revision!==revision) {renderIpStudio(); studioMessage('配图设定已变化，请重新生成方案。'); return;}
  const prior=studio.shots;
  let assets=[];
  try {assets=await listAssets({draftId:studio.draftId,kind:'article'});} catch { /* Keep existing references. */ }
  if (!studioIsOpen(pending) || pending.revision!==revision) return;
  studio.shots=attachSavedImages(shots.map(shot=>{
    const earlier=prior.find(item=>item.id===shot.id && item.heading===shot.heading);
    return earlier?.image ? {...shot,image:earlier.image,inserted:studio.markdown.includes(earlier.image)} : shot;
  }),assets,studio.markdown);
  studio.dirty=false;
  persistStudioPlan(studio);
  renderIpStudio();
  studioMessage(feedback);
}

async function generateStudioImage(kind,id) {
  if (studio.busy || (kind==='article' && studio.dirty)) return;
  const pending=studio;
  const revision=studio.revision;
  const {ip,ordinary}=studio;
  const shot=studio.shots.find(item=>item.id===id);
  const profileAvatar=studio.profileOnly && kind==='avatar';
  const subject=ip.referencePhoto || (profileAvatar ? ip.image : '');
  const styleRef=profileAvatar && ip.styleReference;
  const references=kind==='avatar' ? [subject,styleRef] :
    kind==='views' || kind==='sample' ? [ip.image,kind==='sample' ? ip.views : ip.referencePhoto] :
    ordinary ? [] : [ip.image || ip.referencePhoto,ip.views];
  if (kind==='article' && (!shot || (!ordinary && !references.some(Boolean) && !ip.appearance.trim()))) {
    studioMessage('请先设置主形象或描述角色外观。'); return;
  }
  if (kind==='avatar' && !subject && ((profileAvatar && ip.type==='real') || !ip.appearance.trim())) {
    studioMessage(profileAvatar && ip.type==='real' ? '请先上传清晰的真人参考照。' : '请描述角色形象或上传形象参考图。'); return;
  }
  if ((kind==='views' || kind==='sample') && !ip.image) {
    studioMessage('请先选择主形象。'); return;
  }
  const identity=ipIdentityPrompt(ip,Boolean(kind==='avatar' ? subject : references.some(Boolean)));
  const styleInstruction=styleRef
    ? (subject ? '第一张图片提供角色身份。第二张' : '唯一一张') + '图片只参考色彩、材质与画法，忽略其中的人物、动物与构图。'
    : '';
  const sampleScenes=['在与定位相关的环境中做一个有辨识度的动作','用一个动作向读者讲解与角色定位相关的内容','在不同的环境中和符合栏目主题的道具互动'];
  const prompt=kind==='avatar'
    ? [identity,styleInstruction,'生成一个原创角色的半身主形象，正面或轻微侧身，浅色干净背景。完整展示辨识元素，无文字或水印。'].filter(Boolean).join('\n')
    : kind==='views' ? identity + '\n' + ipDesignPrompt(ip)
    : kind==='sample' ? identity + '\n生成适用于公众号的横版配图样张，单一角色，' + sampleScenes[(ip.samples?.length || 0)%sampleScenes.length] + '。无文字或水印。'
    : shot.prompt+(ordinary?'':'\n'+identity+'可按文章内容改换姿态和场景，保留固定服装及配件。');
  studio.busy=true;
  renderIpStudio();
  studioMessage('正在生成图片，提示词和已选参考图将发送到百炼…');
  let message='';
  try {
    const images=await Promise.all(references.filter(Boolean).map(ref=>ref.startsWith('data:') ? ref :
      imageDataUrl(ref,{mime:'image/jpeg',maxWidth:1200,maxBytes:2_000_000})));
    const {image,warning}=await requestAI('images',{kind,prompt,references:images,draftId:pending.demo || pending.profileOnly ? '' : pending.draftId,
      shotId:shot?.id,name:shot?.heading || ip.name});
    if (!studioIsOpen(pending) || pending.revision!==revision) return;
    if (kind==='article') {
      const prevSrc=shot.placedSrc || shot.image;
      shot.image=image;
      const targetDraft=!pending.demo && state.drafts.find(item=>item.id===pending.draftId);
      if (targetDraft) {
        if (pending.target==='free') snapshot();
        placeShotInDraft(targetDraft,shot,image,prevSrc);
        pending.blocks=pending.target==='free' ? targetDraft.blocks : [targetDraft.markdown];
        pending.markdown=pending.blocks.map(block=>typeof block==='string'?block:block.markdown).join('\n\n');
        persistStudioPlan(pending);
        render();
      } else {
        shot.inserted=pending.markdown.includes(image);
      }
    } else if (kind==='views') ip.views=image;
    else if (kind==='sample') ip.samples=[...(ip.samples || []),image];
    else if (profileAvatar) pending.candidates.push(image);
    else {ip.image=image; delete ip.views;}
    message=warning || (kind==='article'?'配图已生成并直接插到文章对应位置。':profileAvatar?'方案已生成，点击卡片选为主形象。':'图片已生成，请查看角色是否一致。');
  } catch(error) {
    message=error.message;
  } finally {
    pending.busy=false;
    if (studioIsOpen(pending)) {
      renderIpStudio();
      studioMessage(message);
    }
  }
}

function saveStudioProfile() {
  if (studio.busy) return;
  const name=studio.ip.name.trim();
  if (!name) { studioMessage('请为 IP 填写名称。'); return; }
  if (studio.profileOnly && (!studio.ip.role.trim() || !studio.ip.image)) {
    studioMessage(!studio.ip.role.trim() ? '请填写 IP 定位与用途。' : '请先生成并选择主形象。');
    return;
  }
  const id=studio.profileId || crypto.randomUUID();
  studio.profileId=id;
  studio.ip={...studio.ip,name,profileId:id};
  const dna=structuredClone(studio.ip);
  if (studio.profileOnly) {
    delete dna.referencePhoto;
    delete dna.styleReference;
  }
  const style=studioLayout({...studio,ip:dna});
  const item={id,name,kind:'我的 IP',note:studio.ip.bio || studio.ip.role || '自定义文章 IP',
    image:studio.ip.image,colors:colorsFor(style),style,ideas:structuredClone(studio.paletteIdeas),dna};
  state.customIps=[item,...state.customIps.filter(profile=>profile.id!==id)];
  persist();
  if (!hasStorage) {studioMessage('浏览器存储空间不足，当前设定尚未保存。'); return;}
  if (view==='ips') renderIps();
  if (studio.returnToArticle) {
    openIpStudio({profile:item,flow:studio.flow});
    notify('IP 已保存并选入配图方案');
  } else if (studio.returnToAi) {
    dialog.close();
    selectDraftIp(item.id);
    aiStep = 'preview';
    navigate('ai');
    notify('已创建并选用「'+item.name+'」');
  } else {
    dialog.close();
    notify('已保存到「我的 IP」');
  }
}
function savedStudioPlan(current=studio) {
  if (!current.shots.length) return null;
  return {ipId:current.ordinary ? '' : (current.ip.profileId || ''),ipName:current.ip.name,ordinary:current.ordinary,style:current.visualStyle,slots:[...current.slots],
    articleKey:articleKey(current.markdown),shots:current.shots.map(shot=>({...shot}))};
}
function persistStudioPlan(current) {
  if (current.demo || !current.shots.length) return;
  const draft=state.drafts.find(item=>item.id===current.draftId);
  if (draft) {draft.illustrationPlan=savedStudioPlan(current); persist();}
}
function applyIpStudio(continueFlow=false) {
  if (studio.busy || active().id!==studio.draftId) return;
  if (!studio.ordinary && !studio.ip.name.trim()) { studioMessage('请为 IP 填写名称。'); return; }
  const draft=active();
  const pending=studio.shots.filter(shot=>shot.image&&!shot.inserted);
  if (studio.target==='free') snapshot();
  if (!studio.ordinary) draft[studio.target+'Style']=studioLayout(studio);
  for (const shot of pending) addStudioPicture(draft,studio,shot);
  persistStudioPlan(studio);
  if (studio.flow || continueFlow) draft.flowStep='footer';
  dialog.close();
  navigate(studio.target);
  if (continueFlow) openArticleFooter({flow:true});
  else notify(pending.length ? '已将 '+pending.length+' 张图片插入正文' : '已保存配图方案');
}
function createIpDemo() {
  const draft=createDraft(studio.title,studio.markdown,toBlocks(studio.markdown),studioLayout(studio));
  draft.ipDemo=true;
  draft.illustrationPlan=savedStudioPlan();
  dialog.close();
  createAndOpen(draft,'free');
  notify('已创建演示草稿');
}
async function updateStudioImage(key,file) {
  const pending=studio;
  try {
    if (!pending || pending.busy) return;
    const type=pending.ip.type;
    if (key==='referencePhoto') {
      const [data,photo]=await Promise.all([readImage(file).then(extractIp),fitStudioImage(file)]);
      if (!studioIsOpen(pending) || pending.busy || pending.ip.type!==type) return;
      studio.paletteIdeas=data.palettes;
      studio.articleStyle.colors=data.palettes[0].colors;
      studio.ip.referencePhoto=photo;
      if (!studio.profileOnly && !studio.ip.image) studio.ip.image=data.image;
      dirtyStudio();
    } else {
      const src=await fitStudioImage(file);
      if (!studioIsOpen(pending) || pending.busy) return;
      studio.ip[key]=src;
    }
    renderIpStudio();
  } catch (error) { studioMessage(error.message); }
}
function placeShotInDraft(draft, shot, newSrc, explicitPrevSrc = '') {
  if (!newSrc) return;
  const prevSrc = explicitPrevSrc || shot.placedSrc || (shot.image !== newSrc ? shot.image : '');
  const hasPrev = prevSrc && (draft.markdown.includes(prevSrc) || draft.blocks.some(b => b.markdown.includes(prevSrc)));
  if (hasPrev) {
    if (prevSrc !== newSrc) {
      draft.markdown = draft.markdown.replaceAll(prevSrc, newSrc);
      for (const block of draft.blocks) block.markdown = block.markdown.replaceAll(prevSrc, newSrc);
    }
    shot.image = newSrc;
    shot.placedSrc = newSrc;
    shot.inserted = true;
    return;
  }
  if (draft.markdown.includes(newSrc)) {
    shot.image = newSrc;
    shot.placedSrc = newSrc;
    shot.inserted = true;
    return;
  }
  const alt = (shot.heading || '文章配图').replace(/[\[\]\r\n]/g, ' ').trim();
  const picture = '![' + alt + '](' + newSrc + ')';
  const offset = illustrationOffset(draft.markdown, shot);
  const before = draft.markdown.slice(0, offset).replace(/\s+$/, '');
  const after = draft.markdown.slice(offset).replace(/^\s+/, '');
  draft.markdown = (before ? before + '\n\n' : '') + picture + (after ? '\n\n' + after : '');
  if (draft.blocks.length) {
    const full = draft.blocks.map(b => b.markdown).join('\n\n');
    const blockOffset = illustrationOffset(full, shot);
    let index = 0;
    let position = 0;
    while (index < draft.blocks.length && position < blockOffset) {
      position += draft.blocks[index].markdown.length + 2;
      index++;
    }
    draft.blocks.splice(index, 0, makeBlock(picture, '配图'));
  }
  shot.image = newSrc;
  shot.placedSrc = newSrc;
  shot.inserted = true;
}

function addStudioPicture(draft,current,shot) {
  if (!shot.image) return;
  placeShotInDraft(draft, shot, shot.image);
  current.blocks = current.target === 'quick' ? [draft.markdown] : draft.blocks;
  current.markdown = current.blocks.map(block=>typeof block==='string'?block:block.markdown).join('\n\n');
}
function insertStudioShot(id) {
  const shot=studio.shots.find(item=>item.id===id);
  const draft=active();
  if (studio.demo || !shot?.image || studio.busy || draft.id!==studio.draftId) return;
  if (studio.target==='free') snapshot();
  addStudioPicture(draft,studio,shot);
  persistStudioPlan(studio);
  render();
  renderIpStudio();
  studioMessage(hasStorage?'配图已插入正文。':'已插入预览。浏览器草稿保存失败，但图片仍在本地配图库。');
}

async function copyStudioPrompt(shot) {
  if (studio.dirty) { studioMessage('先重新生成，再复制更新后的提示词。'); return; }
  try {
    await navigator.clipboard.writeText(shot ? shot.prompt : promptPacket(studio));
    studioMessage(shot ? '已复制这一张的提示词。' : '已复制整组配图提示词。');
  } catch { studioMessage('浏览器未授权复制，可下载清单。'); }
}

async function refreshModelStatus() {
  try {
    const [textRes, imgRes, wxRes] = await Promise.all([
      fetch('/api/format', { signal:AbortSignal.timeout(3000) }).then(r => r.json()).catch(() => ({})),
      fetch('/api/images', { signal:AbortSignal.timeout(3000) }).then(r => r.json()).catch(() => ({})),
      fetch('/api/wechat/draft', { signal:AbortSignal.timeout(3000) }).then(r => r.json()).catch(() => ({})),
    ]);
    const next = {
      textConfigured:Boolean(textRes.configured),
      textModel:textRes.model || '',
      imageConfigured:Boolean(imgRes.configured),
      wechatConfigured:Boolean(wxRes.configured),
    };
    const changed = JSON.stringify(next) !== JSON.stringify(modelStatus);
    modelStatus = next;
    if (changed && (view === 'ai' || view === 'ips') && !aiBusy) render();
  } catch { /* Offline local formatting still works. */ }
}

function selectDraftIp(ipId, draft = active()) {
  const profile = state.customIps.find(item => item.id === ipId);
  draft.selectedIpId = profile ? profile.id : '';
  if (profile) {
    const dna = profile.dna || profile.style?.ip || {};
    const ipData = {
      ...structuredClone(dna),
      image:profile.image || dna.image || '',
      name:profile.name,
      profileId:profile.id,
      header:dna.header ?? true,
      chapters:dna.chapters ?? true,
    };
    draft.quickStyle = { ...draft.quickStyle, ip:ipData };
    draft.freeStyle = { ...draft.freeStyle, ip:structuredClone(ipData) };
  } else {
    delete draft.quickStyle.ip;
    delete draft.freeStyle.ip;
  }
  persist();
}

function extractArticleTitle(markdown, fallback = '新文章') {
  const h1 = markdown.match(/^#\s+(.+)$/m)?.[1]?.replace(/[*_`~]/g, '').trim();
  if (h1) return h1.slice(0, 48);
  const firstLine = markdown.split('\n').map(l => l.replace(/^[#>*\-\s]+/, '').trim()).find(Boolean);
  return (firstLine || fallback).slice(0, 36);
}

function openWelcomeModal(index = 0) {
  welcomeSlide = index;
  showDialog('欢迎使用公众号自媒体工作台', welcomeModalBody(welcomeSlide), 'welcome-dialog');
}

function buildIntentInstruction(intent, custom) {
  const extra = custom.trim();
  if (intent === 'polish') {
    return '精简啰嗦重复表达，把长段拆成适合手机阅读的短段落，提炼清晰的小标题与加粗金句，若存在步骤关系可整理为流程图。' + (extra ? ' 额外要求：' + extra : '');
  }
  if (intent === 'expand') {
    return '围绕这个选题写一篇结构清晰、有呼吸感的完整公众号文章，包含吸引人的标题、分段小标题、金句引用与总结，必要时加入流程图。' + (extra ? ' 额外要求：' + extra : '');
  }
  return extra;
}

function startGenProgress(fast = false) {
  clearInterval(genTimer);
  genStage = 0;
  genError = '';
  const interval = fast ? 210 : 1800;
  genTimer = setInterval(() => {
    if (genStage < 3) {
      genStage += 1;
      const items = document.querySelectorAll('.gen-step-list li');
      items.forEach((li, idx) => {
        li.className = idx < genStage ? 'done' : idx === genStage ? 'active' : '';
        const badge = li.querySelector('.gen-check');
        if (badge) badge.textContent = idx < genStage ? '✓' : String(idx + 1);
      });
    }
  }, interval);
}

async function submitAiCreate({ forceLocal = false } = {}) {
  if (aiBusy) return;
  const sourceEl = document.querySelector('#ai-source');
  const instructionEl = document.querySelector('#ai-instruction');
  const draft0 = active();
  const source = (sourceEl ? sourceEl.value : draft0.aiSource || '').trim();
  const customInst = (instructionEl ? instructionEl.value : draft0.aiInstruction || '').trim();
  if (!source) { notify('先粘贴一段文字，或写一句选题想法'); sourceEl?.focus(); return; }

  const shortTopic = source.replace(/\s/g, '').length <= 55;
  const intent = forceLocal ? 'preserve' : (draft0.aiIntent || (shortTopic && modelStatus.textConfigured ? 'expand' : 'preserve'));
  const direction = forceLocal ? '' : buildIntentInstruction(intent, [intent==='preserve' ? '' : draft0.columnInstruction,customInst].filter(Boolean).join('\n'));

  if (!forceLocal && !modelStatus.textConfigured && (intent !== 'preserve' || customInst)) {
    draft0.aiSource = source;
    draft0.aiInstruction = customInst;
    draft0.aiIntent = intent;
    persist();
    openSettings({ showDialog, button });
    notify('连接 AI 模型后即可润色或按选题写全文；不连接也可选「原文直接排版」');
    return;
  }

  let targetDraft = draft0;
  const hasFixedPictures = targetDraft.illustrationPlan?.shots?.some(s => s.image && targetDraft.markdown.includes(s.image));
  const isDifferentArticle = targetDraft.markdown.trim() && targetDraft.markdown !== demo &&
    targetDraft.aiSource && targetDraft.aiSource.trim() !== source && source !== targetDraft.markdown.trim() && hasFixedPictures;
  if (isDifferentArticle) {
    const fresh = createDraft('新文章', '', [], applyThemeToStyle(targetDraft.quickStyle, targetDraft.quickStyle));
    fresh.selectedIpId = draftSelectedIpId(targetDraft);
    fresh.columnId = targetDraft.columnId;
    fresh.columnInstruction = targetDraft.columnInstruction;
    state.drafts.unshift(fresh);
    state.active = fresh.id;
    targetDraft = fresh;
  }

  targetDraft.aiSource = source;
  targetDraft.updatedAt = Date.now();
  targetDraft.aiInstruction = customInst;
  targetDraft.aiIntent = intent;
  const useRemote = !forceLocal && modelStatus.textConfigured;
  aiBusy = { kind:'format', message:'正在为你排好这篇文章…' };
  aiDrawer = '';
  aiStep = 'generating';
  startGenProgress(!useRemote);
  render();

  try {
    let markdown;
    if (useRemote) {
      const data = await requestAI('format', { source, direction, mode:'smart' });
      markdown = data.markdown;
    } else {
      await new Promise(resolve => setTimeout(resolve, 820));
      markdown = localFormat(source);
    }
    if (!markdown?.trim()) throw new Error('未能生成有效正文，请重试。');
    clearInterval(genTimer);
    targetDraft.markdown = markdown;
    targetDraft.updatedAt = Date.now();
    targetDraft.title = extractArticleTitle(markdown, targetDraft.title === '海边手记' ? '新文章' : targetDraft.title);
    if (targetDraft.blocks.length) targetDraft.blocks = toBlocks(markdown);
    aiStep = 'preview';
    aiBusy = null;
    persist();
    render();
  } catch (error) {
    clearInterval(genTimer);
    aiBusy = null;
    genError = error.message || '网络或模型响应超时，可先用本地排版查看效果。';
    render();
  }
}

async function planDraftIllustrations(draft = active()) {
  if (!draft.markdown.trim()) { notify('请先生成或输入文章正文'); return []; }
  const ipId = draftSelectedIpId(draft);
  const profile = state.customIps.find(item => item.id === ipId);
  const ordinary = !profile;
  const ip = profile ? { ...(profile.dna || {}), name:profile.name, image:profile.image, profileId:profile.id } : {};
  const visualStyle = draft.illustrationPlan?.style || '跟随 IP 风格';
  const slots = draft.illustrationPlan?.slots || [...originalStudioSlots];
  const baseShots = generateStudioShots({ title:draft.title, markdown:draft.markdown, ip, slots, visualStyle, curatedDemo:false, ordinary });
  if (!baseShots.length) { notify('文章较短，建议先添加章节后再规划配图'); return []; }

  let shots = baseShots;
  if (modelStatus.textConfigured) {
    try {
      const { name, appearance, anchors, avoid, style } = ip;
      const data = await requestAI('format', {
        source:draft.markdown, mode:'illustrations',
        context:{
          ip:ordinary ? null : { name, appearance, anchors, avoid, style },
          visualStyle,
          placements:baseShots.map(({ id, kind, heading, placement }) => ({ id, kind, heading, placement })),
        },
      });
      const concepts = new Map((data.shots || []).map(s => [s.id, s]));
      shots = baseShots.map(shot => {
        const idea = concepts.get(shot.id);
        const scene = typeof idea?.scene === 'string' ? idea.scene.trim().slice(0, 850) : '';
        if (!scene) return shot;
        const purpose = (typeof idea.purpose === 'string' && idea.purpose.trim().slice(0, 360)) || shot.purpose;
        const palette = typeof idea.palette === 'string' ? idea.palette.trim().slice(0, 240) : '';
        const prompt = shot.prompt.split('\n').map(line => {
          if (line.startsWith('画面任务：')) return '画面任务：' + purpose;
          if (line.startsWith('场景和构图：')) return '场景和构图：' + scene + (palette ? '\n场景主题色：' + palette : '');
          return line;
        }).join('\n');
        return { ...shot, scene, purpose, prompt };
      });
    } catch { /* Fall back cleanly to deterministic local shot plan. */ }
  }

  const prior = draft.illustrationPlan?.shots || [];
  const merged = shots.map(shot => {
    const earlier = prior.find(item => item.id === shot.id && item.heading === shot.heading);
    return earlier?.image
      ? { ...shot, image:earlier.image, placedSrc:earlier.placedSrc || earlier.image, inserted:draft.markdown.includes(earlier.image) }
      : shot;
  });
  draft.illustrationPlan = {
    ipId:profile?.id || '',
    ipName:profile?.name || '',
    ordinary,
    style:visualStyle,
    slots,
    articleKey:articleKey(draft.markdown),
    shots:merged,
  };
  persist();
  return merged;
}

async function generateOneDraftShot(shotId, draft = active()) {
  const plan = draft.illustrationPlan;
  const shot = plan?.shots.find(item => item.id === shotId);
  if (!shot) return false;
  if (!modelStatus.imageConfigured) {
    openSettings({ showDialog, button });
    notify('请先在模型设置中填写百炼 API Key，或点「换图」上传本地图片');
    return false;
  }
  const ipId = draftSelectedIpId(draft);
  const profile = state.customIps.find(item => item.id === ipId);
  const ordinary = !profile;
  const dna = profile?.dna || profile?.style?.ip || {};
  const references = ordinary ? [] : [profile.image || dna.referencePhoto, dna.views].filter(Boolean);
  if (!ordinary && !references.length && !(dna.appearance?.trim() || dna.anchors?.trim())) {
    openIpStudio({ profile, profileOnly:true, returnToAi:true });
    notify('请先为「' + profile.name + '」上传一张参考图或填写外观特征');
    return false;
  }
  const prompt = shot.prompt + (ordinary ? '' : '\n' + ipIdentityPrompt(dna,Boolean(references.length)) + '可按文章内容改换姿态和场景，保留固定服装及配件。');
  const images = await Promise.all(references.map(ref => ref.startsWith('data:')
    ? ref
    : imageDataUrl(ref, { mime:'image/jpeg', maxWidth:1200, maxBytes:2_000_000 })));
  const { image } = await requestAI('images', {
    kind:'article', prompt, references:images, draftId:draft.id, shotId:shot.id, name:shot.heading,
  });
  const prevSrc = shot.placedSrc || shot.image;
  placeShotInDraft(draft, shot, image, prevSrc);
  plan.ipId = profile?.id || '';
  plan.ipName = profile?.name || '';
  plan.ordinary = ordinary;
  plan.articleKey = articleKey(draft.markdown);
  persist();
  return true;
}

function jumpToDraftShot(shotId) {
  const draft = active();
  const shot = draft.illustrationPlan?.shots.find(item => item.id === shotId);
  const scroller = document.querySelector('#ai-preview-scroll');
  const container = document.querySelector('#ai-preview');
  if (!shot || !scroller || !container) return;
  let target = shot.image
    ? [...container.querySelectorAll('img')].find(img => img.getAttribute('src') === shot.image || img.src.endsWith(shot.image))
    : null;
  if (!target && shot.kind === 'chapter') {
    target = [...container.querySelectorAll('h2,h3')].find(el => el.textContent.includes(shot.heading));
  }
  if (!target && shot.kind === 'ending') target = container.lastElementChild;
  if (!target) target = container.firstElementChild;
  if (target) {
    scroller.scrollTo({ top:Math.max(0, scroller.scrollTop + target.getBoundingClientRect().top - scroller.getBoundingClientRect().top - 32), behavior:'smooth' });
    target.classList.remove('just-landed');
    void target.offsetWidth;
    target.classList.add('just-landed');
  }
}

function editMarkdownSheet() {
  const draft = active();
  formDialog('修改文章文字', `<p class="hint">已插入的配图与流程图代码块会保留在对应位置。</p>
    <label class="field">Markdown 正文<textarea name="markdown" rows="13" style="font-size:15px;line-height:1.75">${esc(draft.markdown)}</textarea></label>`, data => {
    const next = String(data.get('markdown') ?? '');
    if (!next.trim()) throw new Error('正文不能为空。');
    draft.markdown = next;
    draft.title = extractArticleTitle(next, draft.title);
    if (draft.blocks.length) draft.blocks = toBlocks(next);
    persist();
    render();
    notify('文字已更新');
  }, '保存修改');
}
const lookupCharacter = id => [...state.customIps,...characters].find(c=>c.id===id);
const lookupTemplate = id => allTemplates().find(t=>t.id===id);
const lookupPlan = id => state.plans.find(p=>p.id===id);

const actions = {
  close:()=>dialog.close(), 'model-settings':()=>openSettings({showDialog,button}), 'wechat-settings':()=>openSettings({showDialog,button},'keys'), drafts:openDrafts, 'my-ips':showPlans,
  'welcome-open':()=>openWelcomeModal(0),
  'welcome-slide':idx=>openWelcomeModal(Number(idx)),
  'welcome-dismiss':()=>{
    state.welcomed = true;
    persist();
    if (dialog.open) dialog.close();
  },
  'welcome-try-sample':()=>{
    state.welcomed = true;
    if (dialog.open) dialog.close();
    const draft = active();
    draft.aiSource = aiSampleSource + '\n\n```mermaid\nflowchart TD\n  A["粘入草稿或选题"] --> B["选一种处理方式"]\n  B --> C["生成排版与流程图"]\n  C --> D["选专属 IP 配图落位"]\n```';
    draft.aiInstruction = '';
    draft.aiIntent = 'preserve';
    const box = document.querySelector('#ai-source');
    if (box) box.value = draft.aiSource;
    const inst = document.querySelector('#ai-instruction');
    if (inst) inst.value = '';
    persist();
    if (view !== 'ai') navigate('ai');
    submitAiCreate({ forceLocal:true });
  },
  'toggle-readiness':()=>{
    readinessExpanded = !readinessExpanded;
    render();
  },
  'new-draft':()=> {
    dialog.close();
    aiStep = 'write';
    aiDrawer = '';
    createAndOpen(createDraft('新文章', '', [], styleFor(themes[0])), view==='free' ? 'free' : (window.innerWidth<=768 || view==='ai' || view==='articles' ? 'ai' : 'quick'));
    notify('已新建文章');
  },
  'topic-tab':tab=>{topicTab=tab;render();},
  'article-filter':filter=>{articleFilter=filter;render();},
  'article-ready':id=>{
    const draft=state.drafts.find(item=>item.id===id);
    if (!draft || articleStage(draft)!=='writing') return;
    draft.readyAt=Date.now();
    persist();
    if (!hasStorage) {
      delete draft.readyAt;
      notify('本机存储空间不足，状态未保存');
      return;
    }
    render();
    notify('已设为待推送');
  },
  'article-push':id=>{
    const draft=state.drafts.find(item=>item.id===id);
    if (draft && articleStage(draft)==='ready') openDraftPublish(draft,draft.mode==='free'?'free':'quick');
  },
  'article-mark-published':markArticlePublished,
  'column-edit':editColumn,
  'column-delete':id=>{
    if (!window.confirm('确定删除这个栏目预设？')) return;
    const previous=state.columns;
    state.columns=previous.filter(column=>column.id!==id);
    persist();
    if (!hasStorage) {
      state.columns=previous;
      notify('本机存储空间不足，栏目未删除');
      return;
    }
    dialog.close();
    render();
    notify('已删除栏目预设');
  },
  'topic-edit':editTopic,
  'topic-start':startTopic,
  'topic-delete':id=>{
    if (!window.confirm('确定删除这个选题？')) return;
    const previous=state.topics;
    state.topics=previous.filter(topic=>topic.id!==id);
    persist();
    if (!hasStorage) {
      state.topics=previous;
      notify('选题未删除，本机存储不可用');
      return;
    }
    dialog.close();
    render();
    notify('已删除选题');
  },
  'open-draft':id=>{
    state.active = id;
    selected = null;
    undo = [];
    redo = [];
    aiDrawer = '';
    if (dialog.open) dialog.close();
    const target = active();
    aiStep = target.markdown.trim() ? 'preview' : 'write';
    navigate(window.innerWidth <= 768 && target.mode !== 'free' ? 'ai' : (target.mode === 'articles' ? 'ai' : (target.mode || 'ai')));
  },
  'delete-draft':id=>{
    const target = state.drafts.find(d => d.id === id);
    if (!target || !window.confirm('确定删除「' + target.title + '」？')) return;
    state.drafts = state.drafts.filter(d => d.id !== id);
    if (!state.drafts.length) state.drafts.push(createDraft('新文章'));
    if (state.active === id) {
      state.active = state.drafts[0].id;
      if (aiStep !== 'write') aiStep = active().markdown.trim() ? 'preview' : 'write';
      aiDrawer = '';
      editingParaIndex = -1;
      selected = null;
      undo = [];
      redo = [];
    }
    persist();
    render();
    if (dialog.open) openDrafts();
    notify('已删除「' + target.title + '」');
  },
  'ai-step':value=>{
    aiStep = value;
    aiDrawer = '';
    editingParaIndex = -1;
    render();
  },
  'ai-new-article':()=>{
    aiStep = 'write';
    aiDrawer = '';
    createAndOpen(createDraft('新文章', '', [], styleFor(themes[0])), 'ai');
    document.querySelector('#ai-source')?.focus();
  },
  'ai-intent':value=>{
    const draft = active();
    draft.aiIntent = value;
    const box = document.querySelector('#ai-source');
    if (box) draft.aiSource = box.value;
    persist();
    render();
  },
  'ai-open-drawer':name=>{
    aiDrawer = aiDrawer === name ? '' : name;
    editingParaIndex = -1;
    if (aiDrawer !== 'finish') copiedGuide = false;
    render();
  },
  'ai-close-drawer':()=>{
    aiDrawer = '';
    editingParaIndex = -1;
    render();
  },
  'ai-pick-paper':texture=>{
    const draft = active();
    draft.quickStyle = { ...draft.quickStyle, paperTexture:texture };
    persist();
    render();
  },
  'ai-open-para':idx=>{
    editingParaIndex = Number(idx);
    render();
    document.querySelector('#para-inline-input')?.focus();
  },
  'ai-cancel-para':()=>{
    editingParaIndex = -1;
    render();
  },
  'ai-save-para':idxStr=>{
    const inputEl = document.querySelector('#para-inline-input');
    if (!inputEl) return;
    const draft = active();
    const chunks = draft.markdown.replace(/\r\n?/g, '\n').split(/\n{2,}/);
    const idx = Number(idxStr);
    if (idx >= 0 && idx < chunks.length) {
      const val = inputEl.value.trim();
      if (val) chunks[idx] = val;
      else chunks.splice(idx, 1);
      draft.markdown = chunks.filter(c => c.trim()).join('\n\n');
      draft.title = extractArticleTitle(draft.markdown, draft.title);
      if (draft.blocks.length) draft.blocks = toBlocks(draft.markdown);
      persist();
    }
    editingParaIndex = -1;
    render();
    notify('段落已更新');
  },
  'ai-fill-revise':text=>{
    const el = document.querySelector('#ai-revise-input');
    if (el) { el.value = text; el.focus(); }
  },
  'ai-run-revise':async()=>{
    if (aiBusy) return;
    const el = document.querySelector('#ai-revise-input');
    const req = el?.value.trim() || '';
    if (!req) { notify('请先写一句调整要求'); el?.focus(); return; }
    if (!modelStatus.textConfigured) {
      openSettings({ showDialog, button });
      notify('请先连接 AI 模型以使用一句话调整功能');
      return;
    }
    const draft = active();
    aiBusy = { kind:'format', message:'正在按要求调整…' };
    render();
    try {
      const data = await requestAI('format', { source:draft.markdown, direction:req, mode:'revise' });
      if (data.markdown?.trim()) {
        draft.previousMarkdown = draft.markdown;
        draft.markdown = data.markdown;
        draft.title = extractArticleTitle(data.markdown, draft.title);
        if (draft.blocks.length) draft.blocks = toBlocks(data.markdown);
        aiDrawer = '';
        persist();
        notify('已按要求调整，不满意可在「再调整」里撤回');
      }
    } catch (error) {
      notify(error.message || '调整失败，请重试');
    } finally {
      aiBusy = null;
      render();
    }
  },
  'ai-undo-revise':()=>{
    const draft = active();
    if (!draft.previousMarkdown) return;
    draft.markdown = draft.previousMarkdown;
    delete draft.previousMarkdown;
    draft.title = extractArticleTitle(draft.markdown, draft.title);
    if (draft.blocks.length) draft.blocks = toBlocks(draft.markdown);
    aiDrawer = '';
    persist();
    render();
    notify('已撤回上一次调整');
  },
  'ai-copy-with-guide':async()=>{
    await copyArticle();
    clearTimeout(toastTimer);
    toast.classList.remove('show');
    copiedGuide = true;
    render();
  },
  'ai-fallback-local':()=>submitAiCreate({ forceLocal:true }),
  'ai-cancel-gen':()=>{
    clearInterval(genTimer);
    aiBusy = null;
    genError = '';
    aiStep = 'write';
    render();
  },
  'ai-paste':async()=>{
    const box = document.querySelector('#ai-source');
    if (!box) return;
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) { notify('剪贴板是空的'); box.focus(); return; }
      box.value = text;
      active().aiSource = text;
      persist();
      render();
      notify('已粘贴剪贴板内容');
    } catch {
      box.focus();
      notify('请长按输入框直接粘贴');
    }
  },
  'ai-load-sample':()=>{
    const draft = active();
    draft.aiSource = aiSampleSource;
    draft.aiInstruction = '';
    persist();
    render();
    notify('已填入示例文案，点击按钮即可转化排版');
  },
  'ai-clear-source':()=>{
    const draft = active();
    draft.aiSource = '';
    draft.aiInstruction = '';
    persist();
    render();
    document.querySelector('#ai-source')?.focus();
  },
  'ai-use-current':()=>{
    const draft = active();
    draft.aiSource = draft.markdown;
    aiStep = 'write';
    persist();
    render();
    document.querySelector('#ai-instruction')?.focus();
    notify('已载入当前正文，写一句修改指令即可');
  },
  'ai-preset':value=>{
    const draft = active();
    draft.aiInstruction = value;
    const sourceEl = document.querySelector('#ai-source');
    if (sourceEl) draft.aiSource = sourceEl.value;
    persist();
    render();
  },
  'ai-submit':submitAiCreate,
  'ai-pick-theme':id=>{
    const template = lookupTemplate(id) || { style:styleFor(themes.find(t => t.id === id) || themes[0]), name:'主题' };
    const draft = active();
    draft.quickStyle = applyThemeToStyle(draft.quickStyle, template.style);
    persist();
    render();
    notify('已固定为「' + template.name + '」样式');
  },
  'ai-select-ip':id=>{
    selectDraftIp(id);
    render();
    const chosen = state.customIps.find(item => item.id === id);
    notify(chosen ? '本文配图已选用「' + chosen.name + '」' : '已切换为普通配图');
  },
  'ai-create-ip':()=>openIpStudio({ profileOnly:true, returnToAi:true }),
  'ip-use-for-article':id=>{
    selectDraftIp(id);
    aiStep = 'preview';
    aiDrawer = 'illustrate';
    navigate('ai');
    const chosen = state.customIps.find(item => item.id === id);
    if (chosen) notify('已选用「' + chosen.name + '」，可一键生成配图');
  },
  'ai-plan-shots':async()=>{
    if (aiBusy) return;
    aiBusy = { kind:'plan', message:'正在分析文章章节并规划配图位置…' };
    render();
    try {
      const shots = await planDraftIllustrations(active());
      if (shots.length) notify('已规划 ' + shots.length + ' 处配图位置');
    } finally {
      aiBusy = null;
      render();
    }
  },
  'ai-gen-shot':async id=>{
    if (aiBusy) return;
    const draft = active();
    aiBusy = { kind:'shot', message:'正在生成配图并插入对应段落…' };
    render();
    let ok = false;
    try {
      ok = await generateOneDraftShot(id, draft);
      if (ok) {
        aiDrawer = '';
        notify('配图已落进正文对应位置');
      }
    } finally {
      aiBusy = null;
      render();
      if (ok) jumpToDraftShot(id);
    }
  },
  'ai-generate-all-shots':async()=>{
    if (aiBusy) return;
    const draft = active();
    if (!draft.markdown.trim()) { notify('请先生成或输入文章正文'); return; }
    aiBusy = { kind:'all', message:'正在规划本文配图位置…' };
    render();
    let lastPlacedId = '';
    try {
      let shots = draft.illustrationPlan?.shots || [];
      if (!shots.length) shots = await planDraftIllustrations(draft);
      if (!shots.length) return;
      if (!modelStatus.imageConfigured) {
        openSettings({ showDialog, button });
        notify('已规划 ' + shots.length + ' 处配图位置；填写百炼 API Key 后可一键生图落位');
        return;
      }
      const pendingShots = shots.filter(s => !s.image);
      const targets = pendingShots.length ? pendingShots : shots;
      let done = 0;
      for (const [idx, shot] of targets.entries()) {
        aiBusy = { kind:'all', message:`正在生成第 ${idx + 1}/${targets.length} 张配图并落入「${shot.heading}」…` };
        render();
        const ok = await generateOneDraftShot(shot.id, draft);
        if (!ok) break;
        done++;
        lastPlacedId = shot.id;
      }
      if (done) {
        aiDrawer = '';
        notify(`已完成 ${done} 张配图，并自动落入正文对应位置`);
      }
    } finally {
      aiBusy = null;
      render();
      if (lastPlacedId) jumpToDraftShot(lastPlacedId);
    }
  },
  'ai-jump-shot':jumpToDraftShot,
  'ai-edit-markdown':editMarkdownSheet,
  rename:()=>formDialog('重命名草稿',field('草稿名称','name',active().title,'required maxlength="48"'),data=>{
    const name = data.get('name').trim();
    if (!name) throw new Error('请填写草稿名称。');
    active().title = name;
    persist();
    render();
  },'保存'),
  mobile:value=>{
    mobile = value;
    document.querySelector('#workspace-content').dataset.mobile = value;
    document.querySelectorAll('.mobile-tabs button').forEach(btn=>{
      const isActive=btn.dataset.value===value;
      btn.classList.toggle('on',isActive);
      btn.setAttribute('aria-pressed',String(isActive));
    });
  },
  format, image:imageDialog, import:importDialog,
  'ai-format':openAIFlow,
  'article-pipeline':openArticlePipeline,
  'article-illustrate':()=>openIpStudio({startWithPlan:true,flow:true}),
  'article-footer':()=>openArticleFooter(),
  'article-footer-flow':()=>openArticleFooter({flow:true}),
  'draft-publish':()=>openDraftPublish(),
  'asset-library':openAssetLibrary,
  'asset-library-back':()=>openIpStudio({startWithPlan:true,flow:studio?.flow}),
  'asset-insert':insertLibraryAsset,
  'open-style-lab':()=>openLab(view==='templates'?'parts':'palette'),
  'open-theme-lab':()=>openLab('themes'),
  'ip-studio-current':()=>openIpStudio(),
  'ip-studio-new':()=>openIpStudio({profileOnly:true}),
  'ip-studio-open':value=>openIpStudio({profile:lookupCharacter(value),profileOnly:true}),
  'ip-studio-create-for-article':()=>openIpStudio({profileOnly:true,flow:studio.flow,returnToArticle:true}),
  'ip-studio-preview':()=>{studio.previewOpen=!studio.previewOpen; renderIpStudio();},
  'ip-demo':()=>openIpStudio({isDemo:true}),
  'ip-studio-tab':value=>{ studio.tab=value; renderIpStudio(); },
  'ip-studio-regenerate':regenerateStudio,
  'ip-studio-generate-asset':kind=>generateStudioImage(kind),
  'ip-studio-pick-avatar':src=>{
    if (studio.busy || studio.ip.image===src || !studio.candidates.includes(src)) return;
    if (studio.ip.image && !studio.candidates.includes(studio.ip.image)) studio.candidates.unshift(studio.ip.image);
    studio.ip.image=src;
    delete studio.ip.views;
    delete studio.ip.samples;
    renderIpStudio();
  },
  'ip-studio-generate-shot':id=>generateStudioImage('article',id),
  'ip-studio-insert-shot':insertStudioShot,
  'ip-studio-save':saveStudioProfile,
  'ip-delete':id=>{
    const profile=state.customIps.find(item=>item.id===id);
    if (!profile) return;
    formDialog('删除 IP','<p>删除「'+esc(profile.name)+'」后，已经插入文章的配图会保留，之后的配图不能再选这个 IP。</p>',()=>{
      state.customIps=state.customIps.filter(item=>item.id!==id);
      persist();
      render();
      notify('已删除「'+profile.name+'」');
    },'删除');
  },
  'ip-studio-palette':index=>{
    studio.articleStyle.colors=studio.paletteIdeas[Number(index)].colors;
    drawStudioPreview();
    studioMessage('已应用这套参考图配色。');
  },
  'ip-studio-design-prompt':()=>{
    if (!studio.ip.name.trim() || !(studio.ip.appearance.trim() || studio.ip.anchors.trim())) {
      studioMessage('请填写 IP 名称，以及外观或至少一项识别锚点。');
      return;
    }
    studio.designPrompt=ipDesignPrompt(studio.ip);
    renderIpStudio();
    dialog.querySelector('[data-studio-design-prompt]').scrollIntoView({block:'nearest'});
  },
  'ip-studio-copy-design':async()=>{
    try {
      await navigator.clipboard.writeText(ipDesignPrompt(studio.ip));
      studioMessage('已复制角色设定图提示词。');
    } catch { studioMessage('浏览器未授权复制，可选中提示词手动复制。'); }
  },
  'ip-studio-apply':()=>applyIpStudio(),
  'ip-studio-continue':()=>applyIpStudio(true),
  'ip-demo-open':createIpDemo,
  'ip-studio-remove-image':value=>{
    if (studio.busy) return;
    delete studio.ip[value];
    if (value==='image') studio.paletteIdeas=[];
    renderIpStudio();
  },
  'ip-studio-jump':id=>{
    if (!studio.previewOpen) {studio.previewOpen=true;renderIpStudio();}
    const marker=[...dialog.querySelectorAll('[data-studio-marker]')].find(item=>item.dataset.studioMarker===id);
    if (!marker) return;
    const viewport=dialog.querySelector('#studio-article');
    viewport.scrollTop+=marker.getBoundingClientRect().top-viewport.getBoundingClientRect().top-12;
  },
  'ip-studio-copy':()=>copyStudioPrompt(),
  'ip-studio-copy-shot':id=>copyStudioPrompt(studio.shots.find(shot=>shot.id===id)),
  'ip-studio-download':()=>{
    if (studio.dirty) { studioMessage('先重新生成，再下载更新后的清单。'); return; }
    const filename = studio.title.replace(/[\\/:*?"<>|]/g,'-').slice(0,48);
    download(filename+'-配图提示词.md',new Blob([promptPacket(studio)],{type:'text/markdown;charset=utf-8'}));
    studioMessage('已导出配图提示词清单。');
  },
  'ip-design':designIp,
  'lab-tab':value=>{ lab.tab=value; renderLab(); },
  'lab-theme':id=>{
    const template = lookupTemplate(id);
    lab.templateId=id;
    const {ip,ending} = lab.style;
    lab.style={...structuredClone(template.style), ...(ip ? {ip} : {}), ...(ending!==undefined ? {ending} : {})};
    renderLab();
  },
  'lab-part-category':value=>{ lab.category=value; renderLab(); },
  'lab-part':value=>{ lab.style.parts={...lab.style.parts,[lab.category]:value}; renderLab(); },
  'lab-palette':value=>{ lab.style.palette=value; delete lab.style.colors; renderLab(); },
  'lab-idea':value=>{ lab.style.colors=lab.ideas[Number(value)].colors; renderLab(); },
  'lab-toggle-example':()=>{ lab.useExample=!lab.useExample; renderLab(); },
  'lab-apply':applyLab,
  'lab-save-theme':saveLabTheme,
  'save-ip-style':saveIpStyle,
  link:()=>{
    const editor = document.querySelector('#markdown');
    const range = [editor.selectionStart,editor.selectionEnd];
    formDialog('插入链接',field('链接文字','text',editor.value.slice(...range),'required')+
      field('链接地址','url','','type="url" required placeholder="https://…"'),data=>{
      const url = safeUrl(data.get('url'));
      if (!url) throw new Error('请输入有效的公开链接。');
      insertQuick('['+data.get('text').replace(/[\[\]\n]/g,' ')+'](<'+url.replaceAll('>','%3E')+'>)',range);
    },'插入');
  },
  device:value=>{
    device = value;
    const previous = document.querySelector('#preview-scroll').scrollTop;
    render();
    document.querySelector('#preview-scroll').scrollTop = previous;
  },
  'restore-demo':()=>{
    if (active().markdown === demo) { notify('当前已载入示例'); return; }
    if (!active().markdown.trim()) { updateMarkdown(demo); return; }
    formDialog('载入示例','<p>将打开一份新的示例草稿，原稿保留在「我的草稿」。</p>',
      ()=>createAndOpen(createDraft('海边手记',demo),'quick'),'打开示例');
  },
  'send-free':()=>{
    if (!active().markdown.trim()) { notify('先添加文章内容'); return; }
    const convert = ()=>{
      const draft = active();
      snapshot();
      draft.blocks = toBlocks(draft.markdown);
      draft.freeStyle = { ...draft.quickStyle };
      selected = null;
      navigate('free');
      notify('已拆分成 '+draft.blocks.length+' 个组件');
    };
    if (active().blocks.length) formDialog('更新自由排版','<p>将用当前 Markdown 重新生成这个草稿的组件。可在自由排版中撤销。</p>',convert,'重新生成');
    else convert();
  },
  'quick-theme':value=>{
    active().quickStyle = applyThemeToStyle(active().quickStyle, styleFor(themes.find(t=>t.id===value)));
    updateStyling(true);
  },
  'reset-style':()=>{
    const theme = themes.find(t=>t.id===currentStyle().theme) || themes[0];
    active()[view==='free'?'freeStyle':'quickStyle'] = styleFor(theme);
    updateStyling(true);
  },
  'material-tab':value=>{ materialFilter.materialTab=value; renderFree(); },
  'material-category':value=>{ materialFilter.category=value; renderFree(); },
  'add-block':value=>{
    const item = materials.find(m=>m.id===value);
    appendBlock(makeBlock(item.markdown,item.label,item.variant));
  },
  'select-block':id=>{ selected = id; renderFree(); },
  'block-up':()=>moveBlock(-1), 'block-down':()=>moveBlock(1),
  'duplicate-block':()=>{
    const block = active().blocks.find(b=>b.id===selected);
    if (block) appendBlock({ ...structuredClone(block), id:crypto.randomUUID() });
  },
  'remove-block':()=>updateBlocks(blocks=>{
    const index = blocks.findIndex(b=>b.id===selected);
    if (index>=0) blocks.splice(index,1);
    selected = blocks[Math.max(0,index-1)]?.id || null;
  }),
  undo:()=>travel(undo,redo), redo:()=>travel(redo,undo),
  'clear-free':()=>{
    if (!active().blocks.length) { notify('画布已经是空白'); return; }
    formDialog('清空画布','<p>清空此草稿的组件。可以通过撤销恢复。</p>',()=>updateBlocks(blocks=>{
      blocks.length=0; selected=null;
    }),'清空画布');
  },
  'free-preview':()=>{
    if (articleIsEmpty()) { notify('先添加文章内容'); return; }
    showDialog('文章预览',`<div class="article-preview-actions">${button('wechat-dark','公众号深色预览',{classes:'btn small'})}</div><div class="modal-paper"></div>`,'preview-dialog');
    dialog.querySelector('.modal-paper').append(article());
  },
  'wechat-dark':async()=>{
    if (articleIsEmpty()) { notify('先添加文章内容'); return; }
    showDialog('公众号深色预览','<p class="hint dark-preview-note">使用微信团队公开的算法模拟手机深色阅读。</p><div class="dark-preview-shell"></div>','preview-dialog');
    const target=dialog.querySelector('.dark-preview-shell');
    const content=article();
    await resolveArticleDiagrams(content);
    if (target.isConnected) target.append(wechatDarkFrame(content));
  },
  'browse-free':()=>{
    templateFilter = { query:'',purpose:'',type:'free',order:'featured' };
    navigate('templates');
  },
  'template-type':value=>{ templateFilter.type=value; render(); },
  favorite:value=>{ toggle('favorites',value); renderTemplates(); },
  'template-preview':value=>templatePreview(lookupTemplate(value)),
  'apply-template':value=>useTemplate(lookupTemplate(value)),
  'save-template':saveTemplate,
  'open-plan':value=>displayPlan(lookupPlan(value)),
  'plan-copy':async value=>{
    await navigator.clipboard.writeText(lookupPlan(value).prompt);
    notify('已复制角色提示词');
  },
  'download-ref':async id=>{
    const canvas = await characterReference(id);
    const blob = await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.92));
    if (!blob) throw new Error('参考图无法导出。');
    download(lookupCharacter(id).name+'.jpg',blob);
  },
  'plan-insert':async value=>{
    const plan = lookupPlan(value);
    const picture = await characterReference(plan.character);
    const markdown = '# '+plan.title+'\n\n!['+lookupCharacter(plan.character).name+']('+picture.toDataURL('image/jpeg',.88)+')\n\n## 场景\n\n'+plan.scene+'\n\n## 故事\n\n'+plan.action;
    dialog.close();
    createAndOpen(createDraft(plan.title,markdown,toBlocks(markdown)),'free');
    notify('已将角色参考图和故事放入草稿');
  },
  copy:copyArticle,
  export:()=>showDialog('导出文章','<div class="export-list">'+[
    ['html','HTML','保留样式，适合归档或浏览器打开'],
    ['markdown','Markdown','保留正文结构，方便继续编辑'],
    ['png','长图 PNG','按移动端宽度生成图片'],
  ].map(([value,title,info])=>`<div class="list-row"><span><strong>${title}</strong><small>${info}</small></span>${button('export-as','下载',{glyph:'download',value,classes:'btn small'})}</div>`).join('')+'</div>'),
  'export-as':exportAs,
  png:()=>exportAs('png'),
};

document.addEventListener('click',async event=>{
  const nav = event.target.closest('[data-nav]');
  if (nav && !event.metaKey && !event.ctrlKey) { event.preventDefault(); navigate(nav.dataset.nav); return; }
  const backdrop = event.target.closest('[data-action-backdrop]');
  if (backdrop) { actions[backdrop.dataset.actionBackdrop]?.(); return; }
  const cardAction = event.target.closest('[data-action-card]');
  if (cardAction && !event.target.closest('button,a')) { actions[cardAction.dataset.actionCard]?.(cardAction.dataset.value); return; }
  const handle = event.target.closest('.drawer-handle[data-action]');
  if (handle) { actions[handle.dataset.action]?.(); return; }
  const control = event.target.closest('button[data-action]');
  if (control) {
    try { await actions[control.dataset.action]?.(control.dataset.value); }
    catch (error) { notify(error.message || '操作失败，请重试。'); }
    return;
  }
  const row = event.target.closest('.canvas-block');
  if (row) { event.preventDefault(); actions['select-block'](row.dataset.blockId); }
});
document.addEventListener('input',event=>{
  const input = event.target;
  if (input.id==='ai-source') {
    active().aiSource = input.value;
    active().updatedAt = Date.now();
    const trimmed = input.value.trim();
    const len = trimmed.replace(/\s/g, '').length;
    const countEl = document.querySelector('.write-count');
    if (countEl) countEl.textContent = len ? `${len} 字` : '支持文案 / 选题 / 流程';
    const panel = document.querySelector('.intent-panel');
    if (panel) {
      panel.classList.toggle('is-visible', Boolean(trimmed));
      panel.classList.toggle('is-collapsed', !trimmed);
    }
    persist();
  }
  if (input.id==='ai-instruction') {
    active().aiInstruction = input.value;
    persist();
  }
  if (input.id==='markdown') {
    active().markdown = input.value;
    active().updatedAt = Date.now();
    updateQuick();
    persist();
  }
  if (input.id==='block-editor') {
    const block = active().blocks.find(b=>b.id===selected);
    if (!block) return;
    if (!input.dataset.history) {
      snapshot();
      input.dataset.history = 'set';
      document.querySelector('[data-action=undo]').disabled = false;
      document.querySelector('[data-action=redo]').disabled = true;
    }
    block.markdown = input.value;
    active().updatedAt = Date.now();
    renderBlocks();
    persist();
  }
  if (input.dataset.setting) {
    currentStyle()[input.dataset.setting] = Number(input.value);
    const counter = input.parentElement.querySelector('output');
    counter.value = input.value + counter.value.replace(/^[\d.]+/,'');
    updateStyling();
  }
  if (input.dataset.studioField && studio) {
    const key=input.dataset.studioField;
    if (key==='footerLayout' && studio.ip.footerLayout!==input.value) {
      const {footerTitle,cta,footerLayout}=studio.ip;
      studio.ip.footerCopy={...studio.ip.footerCopy,[footerLayout]:{footerTitle,cta}};
      Object.assign(studio.ip,{footerTitle:'',cta:'',...studio.ip.footerCopy[input.value],footerLayout:input.value});
      dirtyStudio();
      renderIpStudio();
      return;
    }
    studio.ip[key]=input.type==='checkbox'?input.checked:input.value;
    if (key==='type') {
      delete studio.ip.referencePhoto;
      delete studio.ip.image;
      delete studio.ip.views;
      delete studio.ip.samples;
      studio.candidates=[];
      studio.paletteIdeas=[];
      renderIpStudio();
      return;
    }
    if (key === 'portraitStyle') {
      dialog.querySelectorAll('.ip-style-card').forEach(card => {
        card.classList.toggle('on', card.querySelector('input')?.value === input.value);
      });
    }
    if (['name','role','bio','appearance','anchors','style','avoid','variation','portraitStyle'].includes(key)) {
      dirtyStudio();
      if (studio.designPrompt) {
        studio.designPrompt=ipDesignPrompt(studio.ip);
        const prompt=dialog.querySelector('[data-studio-design-prompt]');
        if (prompt) prompt.value=studio.designPrompt;
      }
    }
    const generate=dialog.querySelector('[data-action="ip-studio-generate-asset"][data-value="avatar"]');
    if (studio.profileOnly && generate) generate.disabled=studio.busy || !(studio.ip.referencePhoto || (studio.ip.type==='real' ? studio.ip.image : studio.ip.appearance.trim()));
    drawStudioPreview();
  }
  if (input.dataset.studioSlot && studio) {
    const role=input.dataset.studioSlot;
    studio.slots=input.checked ? [...new Set([...studio.slots,role])] : studio.slots.filter(slot=>slot!==role);
    dirtyStudio();
    drawStudioPreview();
  }
  if (input.hasAttribute('data-studio-visual-style') && studio) { studio.visualStyle=input.value; dirtyStudio(); drawStudioPreview(); }
  if (input.dataset.labColor && lab) setLabColor(input.dataset.labColor,input.value,'hex');
  if (input.dataset.labHex && lab && /^#[0-9a-f]{6}$/i.test(input.value)) setLabColor(input.dataset.labHex,input.value,'color');
  if (input.dataset.labIp && lab) {
    lab.style.ip ??= {};
    lab.style.ip[input.dataset.labIp] = input.type==='checkbox' ? input.checked : input.value;
    drawLabPreview();
  }
  if (input.hasAttribute('data-lab-ending') && lab) { lab.style.ending=input.value; drawLabPreview(); }
  if (input.dataset.filter==='material') { materialFilter.search = input.value; renderMaterials(); }
  if (input.dataset.filter==='template') { templateFilter.query = input.value; renderTemplates(); }
});
document.addEventListener('change',event=>{
  const input = event.target;
  if (input.hasAttribute('data-sync')) sync = input.checked;
  if (input.hasAttribute('data-column-apply')) applyColumn(input.value);
  if (input.hasAttribute('data-studio-picture-mode') && studio) {
    studio.ordinary=input.value==='ordinary';
    if (!studio.ordinary && !studio.ip.profileId && state.customIps.length===1) {
      openIpStudio({profile:state.customIps[0],flow:studio.flow}).catch(error=>studioMessage(error.message));
      return;
    }
    dirtyStudio();
    renderIpStudio();
  }
  if (input.hasAttribute('data-studio-profile') && studio) {
    const profile=state.customIps.find(item=>item.id===input.value);
    if (profile && profile.id!==studio.ip.profileId) openIpStudio({profile,flow:studio.flow}).catch(error=>studioMessage(error.message));
    else {
      studio.ordinary=input.value==='ordinary';
      dirtyStudio();
      renderIpStudio();
    }
  }
  if (input.dataset.aiShotUpload && input.files[0]) {
    const shotId = input.dataset.aiShotUpload;
    const file = input.files[0];
    const draft = active();
    const shot = draft.illustrationPlan?.shots.find(s => s.id === shotId);
    if (shot) {
      (async () => {
        try {
          const dataUrl = await fitStudioImage(file);
          let src = dataUrl;
          try {
            const saved = await storeAsset(dataUrl, { draftId:draft.id, kind:'article', name:shot.heading, shotId:shot.id });
            src = saved.src;
          } catch { /* Keep inline data URL when asset store is offline. */ }
          const prevSrc = shot.placedSrc || shot.image;
          placeShotInDraft(draft, shot, src, prevSrc);
          draft.illustrationPlan.articleKey = articleKey(draft.markdown);
          aiDrawer = '';
          persist();
          render();
          jumpToDraftShot(shotId);
          notify('配图已落入「' + shot.heading + '」对应位置');
        } catch (error) { notify(error.message || '图片上传失败'); }
      })();
    }
    return;
  }
  if (input.dataset.studioImage && input.files[0]) updateStudioImage(input.dataset.studioImage,input.files[0]);
  if (input.hasAttribute('data-ip-file') && input.files[0]) uploadLabIp(input.files[0]);
  if (input.dataset.filter==='purpose') { templateFilter.purpose = input.value; renderTemplates(); }
  if (input.dataset.filter==='order') { templateFilter.order = input.value; renderTemplates(); }
  if (input.hasAttribute('data-palette-filter')) { lab.paletteFilter=input.value; renderLab(); }
  if (input.dataset.styleSelect) {
    const key = input.dataset.styleSelect;
    const style = currentStyle();
    if (key==='chapter') style.parts = {...style.parts,chapter:input.value};
    else style[key] = input.type==='checkbox' ? input.checked : input.value;
    updateStyling();
  }
  if (input.dataset.blockPart) {
    const block = active().blocks.find(b=>b.id===selected);
    if (!block) return;
    snapshot();
    block.style ??= {};
    block.style.parts ??= {};
    const key = input.dataset.blockPart;
    if (input.value) block.style.parts[key]=input.value;
    else delete block.style.parts[key];
    if (!Object.keys(block.style.parts).length) delete block.style.parts;
    persist();
    renderFree();
  }
  if (input.dataset.blockSelect) {
    const block = active().blocks.find(b=>b.id===selected);
    if (!block) return;
    snapshot();
    const key = input.dataset.blockSelect;
    if (key==='variant') block.variant = input.value;
    else {
      block.style ??= {};
      if (!input.value) delete block.style[key];
      else if (key==='size') {
        const size = Math.max(12,Math.min(44,Number(input.value)));
        Object.assign(block.style,{ size,titleSize:size,sectionSize:size,subSize:size,quoteSize:size });
      } else block.style[key] = input.value;
      if (key==='size' && !input.value) for (const key of ['titleSize','sectionSize','subSize','quoteSize']) delete block.style[key];
    }
    persist();
    renderFree();
  }
});
document.addEventListener('paste',async event=>{
  if (dialog.open) return;
  if (event.target.id === 'ai-source') {
    const html = event.clipboardData?.getData('text/html') || '';
    if (/<(?:h[1-6]|blockquote|table|img|ul|ol|strong|b)\b/i.test(html)) {
      const converted = htmlToMarkdown(html);
      if (converted.trim()) {
        event.preventDefault();
        const box = event.target;
        box.setRangeText(converted, box.selectionStart, box.selectionEnd, 'end');
        active().aiSource = box.value;
        persist();
      }
    }
    return;
  }
  if (view!=='quick' && view!=='free') return;
  const file = [...(event.clipboardData?.files || [])].find(item=>item.type.startsWith('image/'));
  const inEditor = event.target.id==='markdown' || event.target.id==='block-editor';
  if (file && (view==='free' || inEditor)) {
    event.preventDefault();
    const selection = view==='quick' ? [event.target.selectionStart,event.target.selectionEnd] : null;
    try { insertImage(await readImage(file),'粘贴图片',selection); }
    catch (error) { notify(error.message); }
    return;
  }
  const text = event.clipboardData?.getData('text/plain');
  if (view==='free' && !event.target.closest('input,textarea,[contenteditable]') && text?.trim()) {
    event.preventDefault();
    const added = toBlocks(text);
    if (added.length) updateBlocks(blocks=>{ blocks.push(...added); selected=added[0].id; },true);
  }
});
document.addEventListener('dragstart',event=>{
  const handle = event.target.closest('.grip[draggable]');
  if (!handle) return;
  dragId = handle.dataset.value;
  event.dataTransfer.setData('text/plain',dragId);
  event.dataTransfer.effectAllowed='move';
});
document.addEventListener('dragover',event=>{
  const row = event.target.closest('.canvas-block');
  if (!dragId || !row || row.dataset.blockId===dragId) return;
  event.preventDefault();
  event.dataTransfer.dropEffect='move';
  document.querySelector('.drag-target')?.classList.remove('drag-target');
  row.classList.add('drag-target');
});
document.addEventListener('drop',event=>{
  const row = event.target.closest('.canvas-block');
  if (!dragId || !row) return;
  event.preventDefault();
  const from = active().blocks.findIndex(b=>b.id===dragId);
  const to = active().blocks.findIndex(b=>b.id===row.dataset.blockId);
  if (from>=0 && to>=0 && from!==to) updateBlocks(blocks=>blocks.splice(to,0,...blocks.splice(from,1)));
  document.querySelector('.drag-target')?.classList.remove('drag-target');
  dragId=null;
});
document.addEventListener('dragend',()=>{
  dragId=null;
  document.querySelector('.drag-target')?.classList.remove('drag-target');
});
document.addEventListener('keydown',event=>{
  if (view!=='free' || dialog.open || !(event.metaKey || event.ctrlKey) || event.key.toLowerCase()!=='z' ||
    event.target.closest('input,textarea,[contenteditable]')) return;
  event.preventDefault();
  if (event.shiftKey) actions.redo();
  else actions.undo();
});

dialog.addEventListener('close', () => refreshModelStatus());
render();
persist();
refreshModelStatus();
if (view==='ips' && new URLSearchParams(location.search).get('demo')==='1') {
  openIpStudio({isDemo:true}).catch(error=>notify(error.message));
} else if (!state.welcomed && window.innerWidth <= 860) {
  openWelcomeModal(0);
}
import { parseTopic, topicsPage, topicSource } from './topics.js';
