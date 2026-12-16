import { createWorkspaceSync } from './workspace-sync.js';
import { openPublishDialog, renderPublishPage } from './publish-page.js';
import { openFooterSettings } from './footer-settings.js';
import { generateIllustration, imageDataUrl, listAssets, persistImageUrl, storeAsset } from './assets.js';
import { paperSurface } from './paper.js';
import { openSettings } from './settings.js';
import './styles.css';
import './gallery.css';
import './studio.css';
import './ai-create.css';
import './ip-card.css';
import './footer-settings.css';
import './design-system.css';
import { installDiagnosticCopyHandler, normalizeAiError } from './ai-diagnostics.js';
import { aiCreateView, editableParagraphs, renderAiDrawerLayer } from './ai-create.js';
import { IP_STYLES, avatarBackgroundPrompt, buildIpPaletteChoices, deriveCustomBrandColors, derivePersonalDna, exportIpPanoramaPng, renderIpPanoramaHtml, renderIpPlacementOptions, selectedAvatarReference, styleMetaFor } from './ip-card.js';
import { ipFooters, ipHeaders, ipWithFooterLayout, isIpStarFooter } from './ip-placements.js';
import { generateStarPoster } from './ip-star-poster.js';
import { articleStage, articlesPage, ipHubPage, renderArticlesResults, welcomeModalBody } from './mobile-hub.js';
import { buildWritingStyleDirective, openWritingStyleBuilder, styleAndColumnsPage } from './writing-styles.js';
import { allViews, ensureShell, updateShell } from './app-shell.js';
import { createPersistence, createRafScheduler, fetchAccountOverview } from './workspace-store.js';
import { renderAccountCenterPage, renderCreditsPage, renderMobileMeHub, renderModelsPage, renderWechatPage } from './personal-pages.js';
import { attachSheetGestures } from './sheet-gesture.js';
import { parseTopic, renderTopicsResults, topicsPage, topicSource } from './topics.js';
import { localFormat } from './format-preserve.js';
import { prepareWechatArticle } from './wechat-article.js';
import { wechatDarkFrame } from './wechat-preview.js';
import { characterStyle, colorsFor, contrast, extractIp, paletteIdeas } from './appearance.js';
import { labBody } from './style-ui.js';
import { openFormatDialog, requestAI, requestAIStream } from './format-ui.js';
import { compactIdentitySuffix, illustrationOffset } from './ip-prompts.js';
import { articleIllustrationPatterns, articleIllustrationReferences, articleIllustrationRules, confirmedIllustrationScheme, illustrationBoardPrompt, illustrationPatterns, illustrationStyles, illustrationStylePrompt } from './ip-illustration-scheme.js';
import { avatarGridCell, avatarGridPrompt, avatarStyleCount, avatarStyleSheet, avatarStyles, finalAvatarPrompt, squareAvatarImage } from './ip-avatar-styles.js';
import { ipAssetKinds, ipAssetPrompt, ipAssetStatuses, normalizeIpAssetProject } from './ip-asset-workbench.js';
import { ipProfileBody, ipStudioBody } from './ip-studio-ui.js';
import { articleKey, demoIp, ipTutorial, originalStudioSlots, fitStudioImage, generateStudioShots, ipDesignPrompt, ipIdentityPrompt, promptPacket, studioLayout, studioPreview } from './ip-studio.js';
import { aiSampleSource, characters, compositions, defaults, demo, demoCharacter, materials, styleSample, themes } from './catalog.js';
import {
  articlePng, download, esc, htmlDocument, htmlToMarkdown, inlineLocalImages, makeBlock,
  readImage, renderArticle, resolveArticleDiagrams, safeUrl, styleFor, toBlocks,
} from './document.js';
import {
  button, empty, freeView, icon, materialCard,
  quickView, styleControls, templatePage, templateTile,
} from './ui.js';

const app = document.querySelector('#app');
const dialog = document.querySelector('#dialog');
const toast = document.querySelector('#toast');
const workspaceId = document.querySelector('meta[name="paperroom-workspace"]')?.content;
const isOnline = Boolean(workspaceId);
const isLocal = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
if (!workspaceId && !isLocal) {
  app.textContent = '工作区加载失败，请重新打开工作台。';
  throw new Error('Missing account workspace');
}
const priorStorageKey = 'paperroom.workspace.v2.' + (workspaceId || 'local');
const storageKey = workspaceId ? 'paperroom.workspace.v3.' + workspaceId : priorStorageKey;

if (workspaceId) {
  const checkWorkspace = async () => {
    try {
      const response = await fetch('/api/auth/email', { signal:AbortSignal.timeout(5000) });
      if (response.ok && (await response.json()).workspaceId !== workspaceId) {
        app.replaceChildren();
        location.replace('/account/');
      }
    } catch { /* A temporary connection failure does not replace the open workspace. */ }
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void checkWorkspace();
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) void checkWorkspace();
  });
}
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

const persistence = createPersistence({ storageKey, priorStorageKey, workspaceId, createDraft });
let state = persistence.load();
state.writingStyles = Array.isArray(state.writingStyles) ? state.writingStyles : [];
const active = () => state.drafts.find(d => d.id===state.active) || state.drafts[0];
const allTemplates = () => [...state.templates, ...builtins];
const currentStyle = () => view === 'free' ? active().freeStyle : active().quickStyle;
function readRoute() {
  const seg = location.pathname.split('/').filter(Boolean).at(-1) || '';
  if (!seg) return 'topics';
  if (seg === 'create') return 'ai';
  const matched = allViews.find(item => item.url === seg);
  if (!matched) return 'ai';
  if (matched.id === 'credits' && !isOnline) return 'models';
  return matched.id;
}
let view = readRoute();
let device = 'mobile', sync = true, mobile = view === 'free' ? 'preview' : 'edit';
let aiStep = active().markdown && active().markdown !== demo ? 'preview' : 'write';
let aiBusy = null;
let aiDrawer = '';
let aiDrawerExpanded = false;
let genStage = 0, genError = '', genErrorDiag = null, aiDrawerError = null, genTimer = null;
let activeAiAbort = null, genElapsedTimer = null, genStartedAt = 0;
let readinessExpanded = false;
let topicTab = 'pending', topicQuery = '';
let articleFilter = 'all', articleQuery = '', articleSort = 'recent', justPushedDraftId = '';
let reviseCategory = 'voice', reviseDraftText = '';
let editingParaIndex = -1;
let copiedGuide = false;
let welcomeSlide = 0;
let modelStatus = { textConfigured:isOnline, textModel:'', imageConfigured:isOnline, wechatConfigured:false };
let accountOverview = { online:isOnline, email:'', isAdmin:false, balance:null, totalRecharged:0, totalSpent:0, ledger:[] };
let selected = null, dragId = null;
let undo = [], redo = [], hasStorage = true, toastTimer;
let materialFilter = { search:'', category:'全部', materialTab:'素材库' };
let templateFilter = { query:'', purpose:'', type:'all', order:'featured' };
let lab, studio, libraryAssets=[];
let cloudSync;
let cloudMessage = '';
let cloudConflict = false;

function workspaceCounts() {
  return {
    drafts: state.drafts.length,
    topics: state.topics.length,
    ips: state.customIps.length,
    columns: state.columns.length,
    writingStyles: (state.writingStyles || []).length,
  };
}

function refreshShellOnly() {
  ensureShell(app, { isOnline });
  updateShell({
    view,
    draftTitle: active()?.title || '未命名文章',
    openMobile: mobile,
    aiStep,
    isOnline,
    hasStorage,
    cloudMessage,
    cloudConflict,
    account: accountOverview,
    modelStatus,
    counts: workspaceCounts(),
  });
}

persistence.onStatus(ok => {
  hasStorage = ok;
  refreshShellOnly();
});

function showCloudStatus() {
  refreshShellOnly();
}

function notify(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add('show');
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3600);
}
function saveLocal({ immediate = false } = {}) {
  hasStorage = persistence.scheduleSave(state, { immediate });
  if (immediate) refreshShellOnly();
}
function persist({ immediate = false } = {}) {
  cloudSync?.changed();
  saveLocal({ immediate });
}
function navigate(next, push = true) {
  persistence.flush();
  let resolved = next;
  if (resolved === 'credits' && !isOnline) resolved = 'models';
  if (resolved !== view) {
    mobile = resolved === 'free' ? 'preview' : 'edit';
    aiDrawerExpanded = false;
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }
  view = resolved;
  if (push) {
    const viewDef = allViews.find(item => item.id === view) || allViews[1];
    const url = new URL('./' + viewDef.url, location.href);
    if (url.pathname !== location.pathname) history.pushState({ view }, '', url);
  }
  if (view==='ai' || view==='quick' || view==='free') active().mode = view;
  render();
  persist();
}
window.addEventListener('popstate', () => navigate(readRoute(), false));

function draftSelectedIpId(draft = active()) {
  const candidate = draft.selectedIpId ?? draft.quickStyle?.ip?.profileId ?? draft.illustrationPlan?.ipId ?? '';
  return reusableIps().some(ip => ip.id === candidate) ? candidate : '';
}
const reusableIps = () => state.customIps;

function updateAccountSummary(patch) {
  accountOverview = { ...accountOverview, ...patch };
  refreshShellOnly();
}

function tagEditablePreviewParagraphs(previewRoot, markdown) {
  const section = previewRoot.querySelector('section');
  if (!section || !markdown.trim()) return;
  const blocks = editableParagraphs(markdown).filter(item => !item.isImage && !item.isDiagram);
  if (!blocks.length) return;
  const candidates = [...section.children].filter(el => {
    const tag = el.tagName;
    if (!['H1', 'H2', 'H3', 'H4', 'P', 'BLOCKQUOTE', 'UL', 'OL'].includes(tag)) return false;
    if (el.querySelector('img, svg') && !el.textContent.trim()) return false;
    return Boolean(el.textContent.trim());
  });
  let cursor = 0;
  for (const el of candidates) {
    const domText = el.textContent.replace(/\s+/g, '').slice(0, 24);
    if (!domText) continue;
    for (let i = cursor; i < blocks.length; i++) {
      const cleanChunk = blocks[i].trimmed.replace(/^[#>*\-\d.\s`~_\[\]()]+/gm, '').replace(/\s+/g, '');
      if (cleanChunk && (cleanChunk.includes(domText.slice(0, 10)) || domText.includes(cleanChunk.slice(0, 10)))) {
        el.dataset.paraIdx = String(blocks[i].index);
        el.title = '轻触直接修改这一段';
        if (editingParaIndex === blocks[i].index && aiDrawer === 'edit') {
          el.classList.add('is-editing-target');
        }
        cursor = i + 1;
        break;
      }
    }
  }
}

function updateAiDrawerOnly() {
  const slot = document.querySelector('#ai-drawer-slot');
  const dock = document.querySelector('#ai-result-dock');
  if (!slot || !dock) {
    render();
    return;
  }
  const draft = active();
  slot.innerHTML = renderAiDrawerLayer({
    draft,
    activeDrawer: aiDrawer,
    themes: allTemplates().filter(t => t.kind === 'quick'),
    customIps: reusableIps(),
    selectedIpId: draftSelectedIpId(draft),
    writingStyles: state.writingStyles || [],
    reviseCategory,
    reviseDraftText,
    busy: aiBusy,
    drawerError: aiDrawerError,
    editingParaIndex,
    copiedGuide,
    expanded: aiDrawerExpanded,
  });
  dock.querySelectorAll('.dock-tool').forEach(btn => {
    btn.classList.toggle('on', btn.dataset.value === aiDrawer);
  });
  const shots = draft.illustrationPlan?.shots || [];
  const insertedCount = shots.filter(s => s.image && draft.markdown.includes(s.image)).length;
  const illLabel = dock.querySelector('[data-dock-illustrate-label]');
  if (illLabel) illLabel.textContent = `配图${insertedCount ? `(${insertedCount})` : ''}`;
  document.querySelectorAll('#ai-preview [data-para-idx]').forEach(el => {
    el.classList.toggle('is-editing-target', aiDrawer === 'edit' && Number(el.dataset.paraIdx) === editingParaIndex);
  });
}

function render() {
  const draft = active();
  const scrollPos = document.querySelector('#ai-preview-scroll')?.scrollTop || 0;
  refreshShellOnly();
  const workspace = document.querySelector('#workspace-content');
  if (!workspace) return;

  if (view === 'ai') {
    const source = draft.aiSource !== undefined ? draft.aiSource : (draft.markdown === demo ? '' : draft.markdown);
    const instruction = draft.aiInstruction || '';
    workspace.innerHTML = aiCreateView({
      draft, step:aiStep, source, instruction, intentMode:draft.aiIntent || '',
      busy:aiBusy, genStage, genError, genErrorDiag, drawerError:aiDrawerError, modelStatus, readinessExpanded,
      isOnline, accountBalance:accountOverview.balance,
      themes:allTemplates().filter(t => t.kind === 'quick'),
      customIps:reusableIps(), selectedIpId:draftSelectedIpId(draft),
      activeDrawer:aiDrawer, drawerExpanded:aiDrawerExpanded, editingParaIndex, copiedGuide, allDrafts:state.drafts,
      columns:state.columns, writingStyles:state.writingStyles || [], reviseCategory, reviseDraftText,
      resumableDrafts:state.drafts.filter(item=>item.aiSource?.trim() || (item.markdown!==demo && item.markdown.trim()))
        .sort((a,b)=>(b.updatedAt || 0)-(a.updatedAt || 0)),
    });
    updateAiPreview(scrollPos);
    return;
  }
  if (view === 'articles') {
    workspace.innerHTML = articlesPage(state.drafts, state.active, allTemplates(), articleFilter, {
      query: articleQuery, sort: articleSort, justPushedId: justPushedDraftId,
    });
    return;
  }
  if (view === 'publish') {
    const mode = activeEditorMode();
    const activeWs = (state.writingStyles || []).find(ws => ws.id === draft.writingStyleId);
    renderPublishPage(workspace, {
      source: draftContent(draft, mode),
      draft,
      writingStyleDirective: activeWs ? buildWritingStyleDirective(activeWs).slice(0, 600) : '',
      article: () => renderArticle(mode === 'free' ? draft.blocks : [draft.markdown], draft[mode + 'Style']),
      onSave: publication => {
        draft.publication = publication;
        persist();
      },
      onPushed: () => handleDraftPushed(draft),
    });
    return;
  }
  if (view === 'topics') {
    workspace.innerHTML = topicsPage({ topics: state.topics, drafts: state.drafts, columns: state.columns, tab: topicTab, query: topicQuery });
    return;
  }
  if (view === 'columns') {
    workspace.innerHTML = styleAndColumnsPage({
      writingStyles: state.writingStyles || [],
      columns: state.columns,
      templates: allTemplates().filter(t => t.kind === 'quick'),
      customIps: reusableIps(),
      activeStyleId: draft.writingStyleId || '',
      activeColumnId: draft.columnId || '',
    });
    return;
  }
  if (view === 'quick') {
    workspace.innerHTML = quickView(device, sync, draft.quickStyle);
    document.querySelector('#markdown').value = draft.markdown;
    updateQuick();
    setupScroll();
    return;
  }
  if (view === 'free') {
    workspace.innerHTML = freeView({
      ...materialFilter, block:draft.blocks.find(b=>b.id===selected), style:draft.freeStyle,
      count:draft.blocks.length, canUndo:undo.length>0, canRedo:redo.length>0,
    });
    renderMaterials();
    renderBlocks();
    return;
  }
  if (view === 'templates') {
    const purposes = [...new Set(allTemplates().map(t=>t.purpose))];
    workspace.innerHTML = templatePage(templateFilter, purposes);
    renderTemplates();
    return;
  }
  if (view === 'ips') {
    renderIps();
    return;
  }
  if (view === 'credits') {
    renderCreditsPage(workspace, {
      workspaceId,
      account: accountOverview,
      onAccountUpdated: updateAccountSummary,
    });
    return;
  }
  if (view === 'models') {
    renderModelsPage(workspace, { isOnline, onUpdated: () => refreshModelStatus() });
    return;
  }
  if (view === 'wechat') {
    renderWechatPage(workspace, { modelStatus, onUpdated: () => refreshModelStatus() });
    return;
  }
  if (view === 'account-center') {
    renderAccountCenterPage(workspace, {
      isOnline,
      account: accountOverview,
      hasStorage,
      cloudMessage,
      cloudConflict,
      counts: workspaceCounts(),
    });
    return;
  }
  if (view === 'me') {
    if (window.innerWidth <= 768) {
      renderMobileMeHub(workspace, {
        isOnline,
        workspaceId,
        account: accountOverview,
        modelStatus,
        hasStorage,
        cloudMessage,
        cloudConflict,
        counts: workspaceCounts(),
        onAccountUpdated: updateAccountSummary,
      });
    } else {
      renderAccountCenterPage(workspace, {
        isOnline,
        account: accountOverview,
        hasStorage,
        cloudMessage,
        cloudConflict,
        counts: workspaceCounts(),
      });
    }
  }
}
function updateAiPreview(initialScroll) {
  const draft = active();
  const preview = document.querySelector('#ai-preview');
  if (!preview) return;
  const scroll = initialScroll ?? (document.querySelector('#ai-preview-scroll')?.scrollTop || 0);
  if (draft.markdown.trim()) {
    preview.replaceChildren(renderArticle([draft.markdown], draft.quickStyle));
    tagEditablePreviewParagraphs(preview, draft.markdown);
  } else {
    preview.replaceChildren(renderArticle(['粘入文字并点击「开始排版」，排好的公众号文章会在这里全屏呈现。'], draft.quickStyle));
  }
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
      const src = file.size
        ? await persistImageUrl(await readImage(file), { draftId: active().id, kind: 'upload', name: String(data.get('alt') || file.name || '') })
        : data.get('url');
      insertImage(src, data.get('alt'), selection);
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
      addImported(/\.html?$/i.test(file.name) ? await htmlToMarkdown(content) : content,file.name.replace(/\.[^.]+$/,''));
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
      addImported(type.includes('html') ? await htmlToMarkdown(content,source) : content,'链接导入');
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
  if (articleIsEmpty()) { notify('先添加文章内容'); return false; }
  const source = article();
  const text = view==='free' ? active().blocks.map(b=>b.markdown).join('\n\n') : active().markdown;
  if (navigator.clipboard?.write && typeof ClipboardItem !== 'undefined') {
    try {
      const html = inlineLocalImages(source).then(async ()=>{
        await Promise.allSettled([...source.querySelectorAll('img')].map(image=>image.decode()));
        prepareWechatArticle(source);
        return new Blob([source.outerHTML],{type:'text/html'});
      });
      await navigator.clipboard.write([new ClipboardItem({ 'text/html':html, 'text/plain':new Blob([text],{type:'text/plain'}) })]);
      notify('已复制富文本，可直接粘贴到公众号');
      return true;
    } catch { /* Try selection-based rich text copy when permission is denied. */ }
  }
  await inlineLocalImages(source);
  await Promise.allSettled([...source.querySelectorAll('img')].map(image=>image.decode()));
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
  if (copied) {
    notify('已复制富文本，可粘贴到公众号');
    return true;
  }
  notify('浏览器未授权剪贴板，请导出 HTML。');
  return false;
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
function handleDraftPushed(draft) {
  draft.lastPushedAt = Date.now();
  draft.updatedAt = Date.now();
  justPushedDraftId = draft.id;
  articleFilter = 'pushed';
  articleQuery = '';
  persist({ immediate: true });
  navigate('articles');
  notify(`✓ 《${draft.title}》已推送至公众号草稿箱，已为你定位到「已推送」列表`);
}

function editWritingStyle(id = '') {
  const existing = id ? (state.writingStyles || []).find(item => item.id === id) : null;
  openWritingStyleBuilder({
    showDialog,
    button,
    existingStyle: existing,
    modelConfigured: modelStatus.textConfigured,
    onOpenSettings: () => {
      openSettings({ showDialog, button });
      notify('连接 AI 模型后即可一键提炼写作风格；你也可点击「跳过提炼」直接手写规则');
    },
    onSave: record => {
      const previous = state.writingStyles || [];
      state.writingStyles = [record, ...previous.filter(item => item.id !== record.id)];
      if (!existing && (view === 'ai' || view === 'quick')) {
        applyWritingStyle(record.id, active(), true);
      }
      persist({ immediate: true });
      if (!hasStorage) {
        state.writingStyles = previous;
        notify('本机存储空间不足，写作风格未保存');
        return;
      }
      render();
      notify(`✓ 已保存写作风格「${record.name}」`);
    },
  });
}

function applyWritingStyle(styleId, targetDraft = active(), silent = false) {
  const draft = targetDraft;
  const ws = (state.writingStyles || []).find(item => item.id === styleId);
  draft.writingStyleId = ws?.id || '';
  if (ws && (!draft.aiIntent || draft.aiIntent === 'preserve')) {
    const srcLen = (draft.aiSource || '').replace(/\s/g, '').length;
    draft.aiIntent = srcLen > 0 && srcLen <= 55 ? 'expand' : 'polish';
  }
  persist();
  if (!silent) {
    notify(ws ? `✦ 已引入写作风格「${ws.name}」` : '已恢复为默认标准文风');
  }
}

function editColumn(id, prefillStyleId = '') {
  const column=state.columns.find(item=>item.id===id);
  const prefilledStyle = prefillStyleId ? (state.writingStyles || []).find(s => s.id === prefillStyleId) : null;
  const select=(label,key,options,emptyText='沿用文章当前设置',fallbackVal='')=>`<label class="field">${label}<select name="${key}">
    <option value="">${esc(emptyText)}</option>${options.map(({id:optId,name})=>`<option value="${esc(optId)}" ${(column?.[key] ?? fallbackVal)===optId?'selected':''}>${esc(name)}</option>`).join('')}
  </select></label>`;
  formDialog(column?'编辑栏目配方':'新建栏目配方',`
    ${field('栏目名称','name',column?.name || (prefilledStyle ? prefilledStyle.name + '专栏' : ''),'required maxlength="60" placeholder="例如：工具实测 / 深度商业复盘"')}
    ${select('绑定默认写作风格（选填，开写自动带入语感）','writingStyleId',state.writingStyles || [],'默认标准文风（不绑定特定风格）',prefillStyleId)}
    ${field('读者定位（选填）','audience',column?.audience || '','maxlength="160" placeholder="例如：忙碌的一人公司创业者与产品人"')}
    <label class="field">文章结构骨架（选填）<textarea name="structure" rows="3" maxlength="500" placeholder="例如：痛点现场 → 底层误区拆解 → 3步实操清单 → 避坑总结">${esc(column?.structure || '')}</textarea></label>
    ${select('绑定排版模板','themeId',allTemplates().filter(item=>item.kind==='quick'))}
    ${select('绑定默认出镜 IP','ipId',reusableIps(),'不绑定固定角色')}
    <label class="field">固定文末引导（选填）<textarea name="ending" rows="2" maxlength="180">${esc(column?.ending || '')}</textarea></label>
    ${column ? button('column-delete','删除栏目',{value:id,classes:'text-btn'}) : ''}
  `,data=>{
    const values=Object.fromEntries([...data].map(([key,value])=>[key,value.trim()]));
    if (!values.name) throw new Error('请输入栏目名称。');
    const previous=state.columns;
    state.columns=[{id:column?.id || crypto.randomUUID(),...values},...previous.filter(item=>item.id!==column?.id)];
    persist({ immediate:true });
    if (!hasStorage) {
      state.columns=previous;
      throw new Error('本机存储空间不足，栏目未保存。');
    }
    render();
    notify('✓ 已保存栏目配方');
  },'保存栏目配方');
  dialog.classList.add('topic-dialog');
}
function applyColumn(id, targetDraft = active(), silent = false) {
  const draft=targetDraft;
  const column=state.columns.find(item=>item.id===id);
  draft.columnId=column?.id || '';
  draft.columnInstruction=column ? [column.audience && '目标读者：'+column.audience,column.structure && '文章结构：'+column.structure].filter(Boolean).join('\n') : '';
  if (column) {
    if (column.writingStyleId && (state.writingStyles || []).some(s => s.id === column.writingStyleId)) {
      applyWritingStyle(column.writingStyleId, draft, true);
    }
    const template=allTemplates().find(item=>item.id===column.themeId);
    for (const key of ['quickStyle','freeStyle']) {
      if (template) draft[key]=applyThemeToStyle(draft[key],template.style);
      if (column.ending) {
        const existingLayout = draft[key].ip?.footerLayout;
        const nextLayout = existingLayout && existingLayout !== 'none' ? existingLayout : 'follow';
        draft[key]={...draft[key],ending:column.ending,
          ...(draft[key].ip ? {ip:{...draft[key].ip,cta:column.ending,footerLayout:nextLayout}} : {})};
      }
    }
    if (reusableIps().some(item=>item.id===column.ipId)) {
      selectDraftIp(column.ipId,draft);
      if (column.ending) for (const key of ['quickStyle','freeStyle']) {
        const existingLayout = draft[key].ip?.footerLayout;
        const nextLayout = existingLayout && existingLayout !== 'none' ? existingLayout : 'follow';
        Object.assign(draft[key].ip,{cta:column.ending,footerLayout:nextLayout});
      }
    }
  }
  persist();
  if (column && !silent) {
    const linkedWs = (state.writingStyles || []).find(s => s.id === column.writingStyleId);
    notify(`✓ 已套用栏目配方「${column.name}」${linkedWs ? `（含文风：${linkedWs.name}）` : ''}`);
  }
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
    persist({ immediate:true });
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
  const colSelect = state.columns.length ? `<label class="field">关联栏目（选填）<select name="columnId">
    <option value="">不限定栏目</option>
    ${state.columns.map(c => `<option value="${esc(c.id)}" ${topic?.columnId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
  </select></label>` : '';
  formDialog(topic ? '编辑选题' : '记选题',`
    ${field('一句想法','title',topic?.title || '','required maxlength="160" placeholder="例如：我怎么用 AI 整理采访笔记"')}
    ${colSelect}
    <details class="topic-extras" ${topic?.url || topic?.notes ? 'open' : ''}>
      <summary>添加链接或素材（选填）</summary>
      <label class="field">原文链接<input type="url" name="url" value="${esc(topic?.url || '')}" inputmode="url" maxlength="2048" placeholder="https://"></label>
      <label class="field">素材笔记<textarea name="notes" rows="4" maxlength="4000" placeholder="摘录几句，或记下你想写的角度">${esc(topic?.notes || '')}</textarea></label>
    </details>
    ${topic ? button('topic-delete','删除选题',{value:id,classes:'text-btn'}) : ''}
  `,data=>{
    const values=parseTopic(data);
    const previous=state.topics;
    state.topics=[{...topic,id:topic?.id || crypto.randomUUID(),...values},...previous.filter(item=>item.id!==topic?.id)];
    persist({ immediate:true });
    if (!hasStorage) {
      state.topics=previous;
      throw new Error('本机存储空间不足，选题未保存。');
    }
    render();
    notify('已保存选题');
  },'保存选题');
  dialog.classList.add('topic-dialog');
}
function startTopic(id, targetMode = 'ai') {
  const existing=state.drafts.find(draft=>draft.topicId===id);
  if (existing) { actions['open-draft'](existing.id); return; }
  const topic=state.topics.find(item=>item.id===id);
  if (!topic) return;
  const draft=createDraft(topic.title, targetMode === 'quick' ? `# ${topic.title}\n\n${topic.notes || ''}`.trim() : '', [], styleFor(themes[0]));
  Object.assign(draft,{topicId:id,aiSource:topicSource(topic),aiIntent:'expand',updatedAt:Date.now()});
  if (topic.columnId) applyColumn(topic.columnId, draft, true);
  if (dialog.open) dialog.close();
  aiStep='write';
  aiDrawer='';
  editingParaIndex=-1;
  createAndOpen(draft, targetMode);
  if (targetMode === 'ai') document.querySelector('#ai-source')?.scrollIntoView({block:'nearest'});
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
    ...(profile.project ? {project:profile.project,profileStep:profile.profileStep} : {}),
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
    writingStyles:state.writingStyles || [],
    initialStyleId:active().writingStyleId || '',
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
    showDialog,button,source,style:draft[mode+'Style'],draftId:draft.id,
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
  const activeWs = (state.writingStyles || []).find(ws => ws.id === draft.writingStyleId);
  openPublishDialog({
    showDialog,button,source,draft,
    writingStyleDirective: activeWs ? buildWritingStyleDirective(activeWs).slice(0, 600) : '',
    article:()=>renderArticle(mode==='free'?draft.blocks:[draft.markdown],draft[mode+'Style']),
    onSave:publication=>{
      const previous=articleStage(draft);
      draft.publication=publication;
      persist();
      if (view==='articles' && articleStage(draft)!==previous) render();
    },
    onPushed: () => handleDraftPushed(draft),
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

async function openIpStudio({profile,isDemo=false,profileOnly=false,flow=false,returnToArticle=false,returnToAi=false,creatorStep=1} = {}) {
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
  const defaultPortraitStyle = profileOnly
    ? (IP_STYLES.some(s => s.id === oldIp.portraitStyle) ? oldIp.portraitStyle : IP_STYLES[0].id)
    : '编辑手绘';
  const defaultIp = { name:source?.name || '',role:'',bio:source?.note || '',appearance:source?.trait || '',
    anchors:'',style:'',portraitStyle:defaultPortraitStyle,avoid:'',variation:'',
    header:true,chapters:!profileOnly,headerLayout:profileOnly ? 'ipcard' : 'masthead',footerLayout:profileOnly ? 'starposter' : 'follow',
    tagline:'',footerTitle:'',cta:!profile && !profileOnly ? draftStyle.ending || '' : '',
  };
  const demoBrand = isDemo ? {...demoIp,bio:'把写作到发布的每一步讲清楚。',
    tagline:'河湾写作课',footerTitle:'下次继续一起做排版',
    cta:'如果你在打磨自己的公众号，欢迎关注，之后一起练习标题、图文和移动端阅读。'} : {};
  const inferredSourceMode = oldIp.sourceMode || (profile && !oldIp.referencePhoto && !profile.image && oldIp.appearance ? 'virtual' : 'photo');
  const ip = {
    ...defaultIp,
    type:inferredSourceMode === 'virtual' ? 'virtual' : 'real',
    ...oldIp,
    ...(profileOnly ? {
      portraitStyle:defaultPortraitStyle,
      sourceMode:inferredSourceMode,
      referencePhoto:oldIp.referencePhoto || (inferredSourceMode === 'photo' ? image : ''),
    } : {}),
    ...demoBrand,
    image,
  };
  if (!isDemo && !profileOnly && !profile && draftStyle.ip && !oldIp.footerLayout && !draftStyle.ending) ip.footerLayout='none';
  const blocks = isDemo ? [ipTutorial] : target==='free' ? draft.blocks : [draft.markdown];
  const markdown = blocks.map(block=>typeof block==='string'?block:block.markdown).join('\n\n');
  const savedPlan = !isDemo && !profileOnly ? draft.illustrationPlan : null;
  const illustrationScheme=confirmedIllustrationScheme(profile);
  const shots=(savedPlan?.shots || []).map(shot=>({...shot,
    inserted:shot.image ? markdown.includes(shot.image) : Boolean(shot.inserted && savedPlan.articleKey===articleKey(markdown)),
  }));
  const initialPaletteIdeas = profile?.ideas || state.customIps.find(p=>p.id===ip.profileId)?.ideas || [];
  const brandChoices = buildIpPaletteChoices({ name:ip.name, bio:ip.bio, extractedIdeas:initialPaletteIdeas });
  const initialArticleStyle = { ...base };
  if (profileOnly) {
    initialArticleStyle.colors = structuredClone(profile?.colors || brandChoices[0].colors);
  }
  studio = {
    draftId:draft.id, flow, profileOnly, returnToArticle, returnToAi, previewOpen:isDemo, target,title:isDemo?'一封活动招募信，怎么写得让人看完就能报名':draft.title,
    markdown,blocks,articleStyle:initialArticleStyle,ip,tab:'prompts',
    ordinary:profile ? false : (savedPlan?.ordinary ?? !ip.name),demo:isDemo,curatedDemo:isDemo || Boolean(draft.ipDemo),
    profileId:profile?.kind==='我的 IP' ? profile.id : ip.profileId,
    slots:savedPlan?.slots || [...originalStudioSlots],visualStyle:savedPlan?.style || '跟随 IP 风格',
    shots,candidates:[...new Set([oldIp.referencePhoto,image].filter(Boolean))],avatarStyles:avatarStyles.slice(0,avatarStyleCount),avatarGrid:null,illustrationScheme,
    dirty:Boolean(shots.length && (savedPlan.ipId!==(profile?.id || ip.profileId || '') || (savedPlan.schemeId || '')!==(illustrationScheme?.id || ''))),designPrompt:'',
    profiles:reusableIps(),paletteIdeas:initialPaletteIdeas,
    brandChoices,customSchemePicked:Boolean(profile?.colors),creatorStep:[1,2,3].includes(creatorStep) ? creatorStep : 1,
    avatarMode:'direct',
    boardMode:illustrationScheme?.uploadedDirect ? 'upload' : 'from-avatar',
    boardIncludeAvatar:true,
    busyLabel:'',lastAction:'',errorDiag:null,boardErrorDiag:null,
    boardStyle:illustrationScheme?.style || 'teaching',boardDirection:illustrationScheme?.direction || '',
    boardDrafts:illustrationScheme?.board ? {[illustrationScheme.style]:illustrationScheme} : {},
    boardAvatar:ip.image || ip.referencePhoto,boardReference:'',boardMessage:'',

    ipProject:normalizeIpAssetProject(profile?.project),profileStep:[1,2,3,4].includes(profile?.profileStep) ? profile.profileStep : 1,assetDirections:{},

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
function refreshLiveIpCard() {
  if (!studio?.profileOnly || !dialog.open) return;
  studio.brandChoices = buildIpPaletteChoices({
    name:studio.ip.name, bio:studio.ip.bio, extractedIdeas:studio.paletteIdeas,
  });
  if (!studio.customSchemePicked) {
    studio.articleStyle.colors = structuredClone(studio.brandChoices[0].colors);
  }
  const liveName = dialog.querySelector('[data-live-ip-name]');
  if (liveName) liveName.textContent = studio.ip.name?.trim() || '你的 IP 名称';
  const liveBio = dialog.querySelector('[data-live-ip-bio]');
  if (liveBio) liveBio.textContent = studio.ip.bio?.trim() || '公众号文章开篇与文末实景小头像效果';
  const mount = dialog.querySelector('#ip-live-card-mount');
  if (mount) {
    mount.innerHTML = renderIpPanoramaHtml(
      {
        id:studio.profileId || 'preview',
        name:studio.ip.name || '你的 IP 名称',
        image:studio.ip.image || studio.ip.referencePhoto,
        colors:studio.articleStyle.colors || studio.brandChoices[0].colors,
        dna:studio.ip,
      },
      { paletteChoices:studio.brandChoices, showPalettePicker:false }
    );
  }
  const headerPlacements = dialog.querySelector('[data-ip-placement-header]');
  if (headerPlacements) headerPlacements.innerHTML = renderIpPlacementOptions(studio, 'header');
  const footerPlacements = dialog.querySelector('[data-ip-placement-footer]');
  if (footerPlacements) footerPlacements.innerHTML = renderIpPlacementOptions(studio, 'footer');
  const genBtn = dialog.querySelector('[data-action="ip-studio-generate-asset"][data-value="avatar"]');
  if (genBtn) genBtn.disabled = Boolean(studio.busy) || !Boolean(selectedAvatarReference(studio) || studio.ip.appearance?.trim() || studio.ip.avatarDirection?.trim());
}

function renderIpStudio() {
  if (studio.profileOnly) {
    const scroll=dialog.classList.contains('ip-profile-dialog') ? dialog.scrollTop : 0;
    const picker=dialog.querySelector('.ip-placements-picker');
    if (picker && scroll) studio.placementPickerOpen=picker.open;
    studio.boardInputsChanged=boardHasPendingInputs(studio);
    showDialog(studio.profileId ? '编辑个人 IP' : '创建个人 IP',ipProfileBody(studio),'ip-profile-dialog');
    dialog.scrollTop=scroll;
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

function openIpIllustrationEditor(id) {
  const profile=state.customIps.find(item=>item.id===id);
  if (profile) return openIpStudio({profile,profileOnly:true,creatorStep:3});
}

function creatorStep(stepVal) {
  const step = Number(stepVal);
  if (!studio?.profileOnly || studio.busy || ![1, 2, 3].includes(step)) return;
  if (step >= 2) {
    if (!studio.ip.name.trim()) {
      studioMessage('请先填写第 1 步的 IP 名称（例如：净弘AGI）。');
      dialog.querySelector('[data-studio-field="name"]')?.focus();
      return;
    }
    if (!(studio.ip.image || studio.ip.referencePhoto)) {
      studioMessage('请先上传一张现成头像，或切换到「AI 生成」制作头像。');
      return;
    }
  }
  studio.errorDiag = null;
  studio.boardErrorDiag = null;
  studio.creatorStep = step;
  renderIpStudio();
  dialog.scrollTop = 0;
}

function boardHasPendingInputs(current) {
  const board=current.boardDrafts[current.boardStyle];
  if (!board) return false;
  if (board.uploadedDirect) return false;
  return Boolean(current.boardAvatar!==(current.ip.image || current.ip.referencePhoto) ||
    (board.direction || '')!==current.boardDirection.trim() ||
    (board.sourceReference || '')!==current.boardReference);
}

async function generateIpIllustrationBoard() {
  const current=studio;
  if (!current?.profileOnly || current.creatorStep!==3 || current.busy) return;
  const {ip,boardStyle:style,boardReference,articleStyle}=current;
  const avatar=ip.image || ip.referencePhoto;
  const useRefMode = current.boardMode === 'from-reference';
  const includeAvatar = !useRefMode || current.boardIncludeAvatar !== false;
  const rawRefs = [includeAvatar ? avatar : '', useRefMode ? boardReference : ''].filter(Boolean);
  if (!rawRefs.length) {
    studioMessage(useRefMode ? '请先上传一张画风参考图，或勾选结合第 1 步头像生成。' : '请先在第 1 步上传或生成角色头像。');
    return;
  }
  const direction=current.boardDirection.trim();
  current.busy=true;
  current.busyLabel='正在调用生图模型绘制五类正文配图画板…';
  current.lastAction='生成 IP 正文配图画板';
  current.boardErrorDiag=null;
  current.boardMessage='';
  renderIpStudio();
  try {
    const refs=await Promise.all(rawRefs.map(src=>src.startsWith('data:') ? src :
      imageDataUrl(src,{mime:'image/jpeg',maxWidth:1024,maxBytes:850_000})));
    const palette=articleStyle.colors;
    const avatarStyle=[
      styleMetaFor(ip.portraitStyle).scenePrompt,
      palette?.color && '主色 '+palette.color,
      palette?.accent && '强调色 '+palette.accent,
      palette?.paper && '底色 '+palette.paper,
    ].filter(Boolean).join('。');
    const prompt=illustrationBoardPrompt({
      style,avatarStyle,direction,
      identity:includeAvatar && avatar ? ('出镜角色：'+ip.name+'。\n'+ipIdentityPrompt({...ip,portraitStyle:'',style:''},true)) : '',
    });
    const {image,warning}=await requestAI('images',{kind:'illustrationBoard',prompt,references:refs,name:(ip.name || 'IP')+' · 正文配图画板'},{action:'生成 IP 正文配图画板'});
    if (current.boardAvatar!==avatar) current.boardDrafts={};
    current.boardAvatar=avatar;
    current.boardDrafts[style]={id:crypto.randomUUID(),style,board:image,rules:articleIllustrationRules,direction,sourceReference:useRefMode?boardReference:'',uploadedDirect:false};
    current.boardMessage=warning || '✓ 配图画板已生成！可继续调整要求重绘，或点击右下角保存整套 IP。';
  } catch (error) {
    current.boardErrorDiag = normalizeAiError(error, { action:'生成 IP 正文配图画板' });
    current.boardMessage = '';
  } finally {
    current.busy=false;
    current.busyLabel='';
    if (studioIsOpen(current)) renderIpStudio();
  }
}

function confirmIpIllustrationEditor() {
  if (!studio?.profileOnly || studio.creatorStep!==3 || studio.busy) return;
  const activeBoard = studio.boardDrafts[studio.boardStyle];
  if (activeBoard?.board) {
    const { sourceReference, ...scheme } = activeBoard;
    scheme.direction = studio.boardDirection.trim();
    studio.illustrationScheme = scheme;
  } else {
    studio.illustrationScheme = null;
  }
  saveStudioProfile();
}

async function generateCreatorFooter() {
  const current=studio;
  if (!current?.profileOnly || ![2,3].includes(current.creatorStep) || current.busy || !isIpStarFooter(current.ip.footerLayout)) return;
  const {ip,articleStyle}=current;
  const avatar=ip.image || ip.referencePhoto;
  if (!avatar) return;
  const fullPoster=ip.footerLayout==='starposter';
  current.busy=true;
  current.busyLabel=fullPoster?'正在结合你的 IP 绘制整张关注星标海报…':'正在生成文末角色插画…';
  current.lastAction=fullPoster?'生成关注星标海报':'生成文末星标插画';
  current.errorDiag=null;
  renderIpStudio();
  studioMessage(current.busyLabel);
  let message='';
  try {
    if (fullPoster) {
      const {image,warning}=await generateStarPoster(ip,articleStyle.colors,{characterStyle:styleMetaFor(ip.portraitStyle).scenePrompt});
      ip.footerPoster=image;
      message=warning || '✓ 整张星标海报已生成，保存后会随 IP 用在文章结尾。';
      return;
    }
    const reference=await imageDataUrl(avatar,{mime:'image/jpeg',maxWidth:1024,maxBytes:850_000});
    const {image,warning}=await requestAI('images',{kind:'footer',references:[reference],name:ip.name+' · 星标插画',prompt:[
      '绘制适合公众号文末的横版插画。一名角色朝读者自然微笑，用手势指向一枚亮色星星。保留参考头像的脸型、发型和配件。',
      '让角色占画面的主体，左右保留少量留白。',
      styleMetaFor(ip.portraitStyle).scenePrompt,
      '主色 '+articleStyle.colors.color+'，点缀色 '+articleStyle.colors.accent+'。保持大色块、留白和手机上可辨认的轮廓。',
      '独立插画，无文字、按钮、截图、软件界面、品牌标识和二维码。',
    ].join('\n')},{action:'生成文末星标插画'});
    ip.footerImage=image;
    ip.footerImageAlt='角色指向一枚星星';
    message=warning || '✓ 角色插画已加入文末预览。';
  } catch(error) {
    current.errorDiag = normalizeAiError(error, { action: current.lastAction });
    message='';
  } finally {
    current.busy=false;
    current.busyLabel='';
    if (studioIsOpen(current)) {renderIpStudio(); if (message) studioMessage(message);}
  }
}
function dirtyStudio() {
  if (studio.busy) studio.revision=(studio.revision || 0)+1;
  studio.dirty=studio.shots.length>0;
  const status=dialog.querySelector('[data-studio-status]');
  if (studio.dirty && status) status.textContent='设定或画风已调整，重新生成可更新提示词。';
}

async function refineIllustrationShots(shots,{markdown,ip,visualStyle,ordinary,illustrationScheme:scheme}) {
  const {name,appearance,anchors,avoid,style}=ip;
  const data=await requestAI('format',{
    source:markdown,mode:'illustrations',
    context:{
      ip:ordinary ? null : {name,appearance,anchors,avoid,style},
      visualStyle,
      ...(scheme && !ordinary ? {scheme:illustrationStylePrompt(scheme,style)} : {}),
      placements:shots.map(({id,kind,heading,placement,sceneType,sceneLabel})=>({
        id,kind,heading,placement,sceneType,sceneLabel,
        ...(scheme && !ordinary ? {composition:[...articleIllustrationPatterns,...illustrationPatterns].find(pattern=>pattern.id===sceneType)?.guide} : {}),
      })),
    },
  });
  const concepts=new Map(data.shots.map(shot=>[shot.id,shot]));
  const limit=(value,size)=>typeof value==='string' ? value.trim().slice(0,size) : '';
  return shots.map(shot=>{
    const idea=concepts.get(shot.id);
    const scene=limit(idea?.scene,850);
    if (!scene) return shot;
    const purpose=limit(idea.purpose,360) || shot.purpose;
    const palette=scheme && !ordinary ? '' : limit(idea.palette,240);
    const prompt=shot.prompt.split('\n').map(line=>{
      if (line.startsWith('画面任务：')) return '画面任务：'+purpose;
      if (line.startsWith('场景和构图：')) return '场景和构图：'+scene+(palette?'\n场景主题色：'+palette:'');
      return line;
    }).join('\n');
    return {...shot,scene,purpose,prompt};
  });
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
    shots=await refineIllustrationShots(baseShots,pending);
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

function clearAvatarGrid() {
  studio.avatarGrid=null;
  dialog.querySelector('[data-avatar-grid]')?.remove();
  const button=dialog.querySelector('[data-action="ip-avatar-grid"]');
  if (button) button.textContent='生成头像九宫格';
}

const approvedIpAvatar = current => Boolean(current.ip.image && current.ip.image===current.ipProject.avatarApproved);
const confirmedIpAsset = (project,kind) => project.assets[kind]?.find(item=>item.status==='confirmed');

function invalidateIpAssets(project,{includeScene=false}={}) {
  if (includeScene) project.consistencyApproved='';
  for (const [kind,versions] of Object.entries(project.assets)) {
    if (kind==='scene' && !includeScene) continue;
    for (const item of versions) item.status='outdated';
  }
}

function setProfileAvatar(current,image) {
  if (current.ip.image===image) return;
  current.ip.image=image;
  current.ipProject.avatarApproved='';
  invalidateIpAssets(current.ipProject,{includeScene:true});
  delete current.ip.views;
  delete current.ip.samples;
}

function syncIpProfileActions() {
  const {ip,ipProject,busy}=studio;
  const ready={
    role:ip.role.trim(),
    article:approvedIpAvatar(studio) && ipProject.consistencyApproved && ipProject.articleTitle && ipProject.articleBrief,
  };
  dialog.querySelectorAll('[data-ip-requires]').forEach(button=>{
    button.disabled=busy || !ready[button.dataset.ipRequires];
  });
  const apply=dialog.querySelector('[data-action="ip-apply-first-article"]');
  if (apply) apply.disabled=busy || !approvedIpAvatar(studio) ||
    !['header','cover','article','footer'].some(kind=>confirmedIpAsset(ipProject,kind));
  dialog.querySelectorAll('[data-ip-asset-version]').forEach(element=>{
    const [kind,version]=element.dataset.ipAssetVersion.split(':');
    const item=ipProject.assets[kind]?.find(candidate=>candidate.version===Number(version));
    if (!item) return;
    element.querySelector('[data-ip-version-status]').textContent='第 '+item.version+' 版 · '+ipAssetStatuses[item.status];
    const confirm=element.querySelector('[data-action="ip-asset-confirm"]');
    if (confirm) confirm.disabled=busy || item.status==='outdated' || !approvedIpAvatar(studio) || (kind!=='scene' && !ready.article);
  });
  const title=dialog.querySelector('[data-ip-phone-title]');
  if (title) title.textContent=ipProject.articleTitle || '文章标题';
  const palette=dialog.querySelector('[data-ip-color-preview]');
  if (palette) palette.innerHTML=ipProject.palette.map(color=>
    '<span><i style="background-color:'+esc(color)+'"></i>'+esc(color)+'</span>').join('');
}

async function runIpProfileTask(activity,work) {
  const current=studio;
  if (!current?.profileOnly || current.busy) return;
  current.busy=true;
  current.busyLabel=activity;
  current.lastAction=activity;
  current.errorDiag=null;
  renderIpStudio();
  studioMessage(activity);
  let message='';
  try {
    message=await work(current);
  } catch (error) {
    current.errorDiag = normalizeAiError(error, { action: activity });
    message='';
  } finally {
    current.busy=false;
    current.busyLabel='';
    if (studioIsOpen(current)) {
      renderIpStudio();
      if (message) studioMessage(message);
    }
  }
}

function suggestIpAccount() {
  if (!studio.ip.role.trim()) { studioMessage('请先填写一句话账号定位。'); return; }
  return runIpProfileTask('正在整理主页简介和内容主题…',async current=>{
    const {bio,topics}=await requestAI('ip/format',{mode:'ipAccount',source:current.ip.role,direction:current.ip.name},{action:'AI 拟定 IP 简介'});
    if (!studioIsOpen(current)) return '';
    current.ip.bio=bio;
    current.ipProject.topics=topics;
    invalidateIpAssets(current.ipProject);
    return '已整理简介和内容主题，可以直接修改。';
  });
}

function extractProfilePhotoDna() {
  const srcPhoto = studio?.ip?.image || studio?.ip?.referencePhoto;
  if (!srcPhoto) return;
  return runIpProfileTask('正在调用视觉模型识别头像外观特征…',async current=>{
    const image=await imageDataUrl(srcPhoto,{mime:'image/jpeg',maxWidth:960,maxBytes:800_000});
    const {appearance,anchors}=await requestAI('ip/format',{mode:'ipPhoto',source:current.ip.type==='real'?'真人 IP':'虚拟形象 IP',image},{action:'AI 识别头像特征'});
    if (!studioIsOpen(current)) return '';
    Object.assign(current.ip,{appearance,anchors});
    clearAvatarGrid();
    invalidateIpAssets(current.ipProject,{includeScene:true});
    return '✓ 已提取外观和辨识点，可按实际形象微调。';
  });
}

function useProfileReferenceAsAvatar() {
  if (!studio.ip.referencePhoto) return;
  return runIpProfileTask('正在保存头像候选…',async current=>{
    const image=await squareAvatarImage(current.ip.referencePhoto);
    const {src}=await storeAsset(image,{kind:'avatar',name:current.ip.name});
    if (!studioIsOpen(current)) return '';
    setProfileAvatar(current,src);
    clearAvatarGrid();
    return '请检查圆形小图效果，再确认头像。';
  });
}

function useCurrentIpArticle() {
  const {ipProject,draftId,target}=studio;
  const draft=active();
  const source=draftContent(draft,target);
  if (draft.id!==draftId || !source.trim() || source===demo) {
    studioMessage('当前没有可带入的实际文章，请填写你的真实选题和内容。');
    return;
  }
  const brief=source.replace(/!\[[^\]]*\]\([^\n]*\)/g,'').replace(/^# .*$/m,'').trim();
  const next=normalizeIpAssetProject({articleTitle:draft.title,articleBrief:brief});
  if (ipProject.articleTitle!==next.articleTitle || ipProject.articleBrief!==next.articleBrief) {
    Object.assign(ipProject,{articleTitle:next.articleTitle,articleBrief:next.articleBrief});
    invalidateIpAssets(ipProject);
  }
  renderIpStudio();
  studioMessage('已带入当前文章，可删减为需要画出来的内容。');
}

function generateIpProjectAsset(kind) {
  const asset=ipAssetKinds.find(item=>item.id===kind);
  if (!asset || !approvedIpAvatar(studio)) { studioMessage('请先确认头像母版。'); return; }
  const {ipProject}=studio;
  if (kind!=='scene' && (!ipProject.consistencyApproved || !ipProject.articleTitle || !ipProject.articleBrief)) {
    studioMessage('请先确认一致性场景，再填写首发文章和要画的内容。');
    return;
  }
  return runIpProfileTask('正在生成'+asset.label+'…',async current=>{
    const {ip,ipProject:project}=current;
    const scene=kind==='scene' ? '' : project.consistencyApproved;
    const references=await Promise.all([ip.image,scene].filter(Boolean).map(src=>
      imageDataUrl(src,{mime:'image/jpeg',maxWidth:1200,maxBytes:2_000_000})));
    const prompt=ipAssetPrompt({kind,ip,project,hasScene:Boolean(scene),direction:current.assetDirections[kind]});
    const {image,warning}=await requestAI('ip/images',{kind,prompt,references,name:[ip.name,asset.label].filter(Boolean).join(' · ')});
    if (!studioIsOpen(current)) return '';
    const versions=project.assets[kind];
    const version=1+Math.max(0,...versions.map(item=>item.version));
    versions.unshift({src:image,version,status:'draft',createdAt:new Date().toISOString()});
    return warning || (asset.label+'第 '+version+' 版已生成，等待确认。');
  });
}

function confirmIpProjectAsset(value) {
  if (!studio?.profileOnly || studio.busy) return;
  const [kind,version]=value.split(':');
  const {ipProject:project}=studio;
  const versions=Object.hasOwn(project.assets,kind) ? project.assets[kind] : [];
  const choice=versions.find(item=>item.version===Number(version));
  if (!choice || choice.status==='outdated' || !approvedIpAvatar(studio) ||
      (kind!=='scene' && (!project.consistencyApproved || !project.articleTitle || !project.articleBrief))) return;
  if (kind==='scene' && project.consistencyApproved!==choice.src) {
    invalidateIpAssets(project);
    project.consistencyApproved=choice.src;
  }
  for (const item of versions) {
    if (item===choice) item.status='confirmed';
    else if (item.status==='confirmed') item.status='previous';
  }
  renderIpStudio();
  studioMessage('已确认第 '+choice.version+' 版。');
}

async function generateProfileAvatar(cellIndex) {
  const pending=studio;
  if (!pending?.profileOnly || pending.busy) return;
  const {ip,avatarGrid,avatarStyles:styles}=pending;
  const final=cellIndex!==undefined;
  const style=final && avatarGrid?.styles[cellIndex];
  const subject=ip.referencePhoto || (ip.type==='real' ? ip.image : '');
  if (final ? !style : styles.length!==avatarStyleCount) return;
  if (!subject && (ip.type==='real' || !ip.appearance.trim())) {
    studioMessage(ip.type==='real' ? '请先上传清晰的真人参考照。' : '请填写角色形象或上传形象参考。');
    return;
  }
  pending.busy=true;
  renderIpStudio();
  studioMessage(final ? '正在生成独立头像…' : '正在生成头像九宫格…');
  let message='';
  try {
    const identity=ipIdentityPrompt({...ip,portraitStyle:''},Boolean(subject));
    const prompt=final ? finalAvatarPrompt(identity,style,Boolean(subject)) : avatarGridPrompt(identity,styles,Boolean(subject));
    const [subjectImage,styleImage]=await Promise.all([
      subject ? imageDataUrl(subject,{mime:'image/jpeg',maxWidth:1200,maxBytes:2_000_000}) : '',
      final ? avatarGridCell(avatarGrid.image,cellIndex) : avatarStyleSheet(styles),
    ]);
    const {image,warning}=await requestAI('ip/images',{
      kind:final ? 'avatar' : 'avatarGrid',prompt,references:[subjectImage,styleImage].filter(Boolean),name:ip.name,
    });
    if (!studioIsOpen(pending)) return;
    if (final) {
      setProfileAvatar(pending,image);
      ip.portraitStyle=style.label;
      delete ip.views;
      delete ip.samples;
      pending.candidates=[];
      pending.avatarGrid={...avatarGrid,selected:cellIndex};
    } else {
      pending.avatarGrid={image,styles:[...styles]};
    }
    message=warning || (final ? '已生成单张头像，请对照参考图并确认头像。' : '九宫格已生成，点击一个编号生成单张头像。');
  } catch (error) {
    message=error.message;
  } finally {
    pending.busy=false;
    if (studioIsOpen(pending)) {
      renderIpStudio();
      studioMessage(message);
      if (final && pending.avatarGrid?.selected===cellIndex) {
        dialog.querySelector('[data-ip-avatar-review]')?.scrollIntoView({block:'nearest'});
      }
    }
  }
}

async function generateStudioImage(kind,id) {
  if (studio.busy || (kind==='article' && studio.dirty)) return;
  const pending=studio;
  const revision=studio.revision;
  const {ip,ordinary,illustrationScheme}=studio;
  const shot=studio.shots.find(item=>item.id===id);
  if (kind==='article' && shot?.sceneType==='screenshot') {
    studioMessage('这一处需要真实截图，请上传已裁剪或标注的截图。');
    return;
  }
  const profileAvatar=studio.profileOnly && kind==='avatar';
  const subject=profileAvatar ? selectedAvatarReference(studio) : ip.referencePhoto;
  const styleRef=profileAvatar && ip.styleReference;
  const articleRefs=articleIllustrationReferences(ip,illustrationScheme,shot?.sceneType);
  const references=kind==='avatar' ? [subject,styleRef] :
    kind==='views' || kind==='sample' ? [ip.image,kind==='sample' ? ip.views : ip.referencePhoto] :
    ordinary ? [] : articleRefs.sources;
  if (kind==='article' && (!shot || (!ordinary && !references.some(Boolean) && !ip.appearance.trim()))) {
    studioMessage('请先设置主形象或描述角色外观。'); return;
  }
  if (kind==='avatar' && !subject && !ip.appearance.trim() && !ip.avatarDirection?.trim()) {
    studioMessage('请先上传一张参考图，或填写角色形象描述。'); return;
  }
  if ((kind==='views' || kind==='sample') && !ip.image) {
    studioMessage('请先选择主形象。'); return;
  }
  const identityIp=kind==='article' && illustrationScheme ? {...ip,portraitStyle:'',style:''} : ip;
  const identity=ipIdentityPrompt(identityIp,Boolean(kind==='avatar' ? subject : references.some(Boolean)));
  const styleInstruction=styleRef
    ? (subject ? '第一张图片提供角色身份。第二张' : '唯一一张') + '图片只参考色彩、材质与画法，忽略其中的人物、动物与构图。'
    : '';
  const sampleScenes=['在与定位相关的环境中做一个有辨识度的动作','用一个动作向读者讲解与角色定位相关的内容','在不同的环境中和符合栏目主题的道具互动'];
  const styleMeta = styleMetaFor(ip.portraitStyle);
  const prompt=profileAvatar
    ? [
        styleMeta.avatarPrompt,
        ip.name?.trim() ? '角色名称：'+ip.name.trim() : '',
        ip.bio?.trim() ? '主做方向与身份气质：'+ip.bio.trim() : '',
        ip.appearance?.trim() ? '角色辨识特征：'+ip.appearance.trim() : '',
        subject
          ? '严格锁定上传参考图中的人物五官、发型、眼镜/配饰与神态，将其转化为「'+styleMeta.label+'」画风的半身主形象。参考图只用于人物身份，重新绘制背景，忽略参考图的背景颜色、光影与场景。'
          : '根据上述文字描述原创设计一个高辨识度、易记住的角色半身主形象。',
        ip.avatarDirection?.trim() && '本次生成要求：'+ip.avatarDirection.trim().slice(0,240),
        avatarBackgroundPrompt(ip,studio.articleStyle.colors),
        '正方形构图，严禁出现任何文字、标题、字母或水印。',
      ].filter(Boolean).join('\n')
    : kind==='avatar'
    ? [identity,styleInstruction,'生成一个原创角色的半身主形象，正面或轻微侧身，浅色干净背景。完整展示辨识元素，无文字或水印。'].filter(Boolean).join('\n')
    : kind==='views' ? identity + '\n' + ipDesignPrompt(ip)
    : kind==='sample' ? identity + '\n生成适用于公众号的横版配图样张，单一角色，' + sampleScenes[(ip.samples?.length || 0)%sampleScenes.length] + '。无文字或水印。'
    : [shot.prompt,!ordinary && identity,!ordinary && articleRefs.guidance].filter(Boolean).join('\n');
  studio.busy=true;
  studio.busyLabel = profileAvatar
    ? '正在按画风与辨识特征绘制 IP 头像…'
    : kind === 'article'
      ? `正在生成「${shot?.heading || '正文'}」配图…`
      : '正在根据提示词和参考图生成图片…';
  studio.lastAction = profileAvatar ? 'AI 生成 IP 头像' : 'AI 生成文章配图';
  studio.errorDiag = null;
  renderIpStudio();
  studioMessage(studio.busyLabel);
  let message='';
  try {
    const images=await Promise.all(references.filter(Boolean).map(ref=>ref.startsWith('data:') ? ref :
      imageDataUrl(ref,{mime:'image/jpeg',maxWidth:1024,maxBytes:850_000})));
    const {image,warning}=await generateIllustration({
      kind,prompt,references:images,draftId:pending.demo || pending.profileOnly ? '' : pending.draftId,
      shotId:shot?.id,name:shot?.heading || ip.name,
    },{whiteBackground:kind==='article' && !ordinary && illustrationScheme?.style==='sketch'});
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
    else if (profileAvatar) {
      ip.image=image;
      if (!pending.candidates.includes(image)) pending.candidates.push(image);
    }
    else {ip.image=image; delete ip.views;}
    message=warning || (kind==='article'?'✓ 配图已生成并直接插到文章对应位置。':profileAvatar?'✓ IP 头像已生成！可继续进入下一步配置品牌色与名片。':'✓ 图片已生成，请查看角色是否一致。');
  } catch(error) {
    pending.errorDiag = normalizeAiError(error, { action: pending.lastAction });
    message='';
  } finally {
    pending.busy=false;
    pending.busyLabel='';
    if (studioIsOpen(pending)) {
      renderIpStudio();
      if (message) studioMessage(message);
    }
  }
}

function buildStudioProfile(current,id) {
  const previous=state.customIps.find(profile=>profile.id===id);
  const savedExtras={
    ...(previous?.project ? {project:previous.project,profileStep:previous.profileStep} : {}),
    ...((current.profileOnly ? current.illustrationScheme : previous?.illustrationScheme)
      ? {illustrationScheme:current.profileOnly ? current.illustrationScheme : previous.illustrationScheme} : {}),
  };
  const name=current.ip.name.trim();
  const dna=structuredClone({...current.ip,name,profileId:id});
  if (current.profileOnly) {
    const styleMeta = styleMetaFor(dna.portraitStyle);
    const finalImage = dna.image || dna.referencePhoto || previous?.image || '';
    dna.image = finalImage;
    dna.personalDna = derivePersonalDna(dna);
    dna.styleDna = styleMeta.styleDna;
    dna.style = styleMeta.scenePrompt;
    dna.header = dna.header !== false;
    dna.headerLayout ||= 'ipcard';
    dna.footerLayout ||= 'ipcard';
    dna.chapters = false;
    delete dna.styleReference;
    if (dna.referencePhoto === finalImage) delete dna.referencePhoto;
    const chosenColors = structuredClone(current.articleStyle?.colors || current.brandChoices?.[0]?.colors || colorsFor(current.articleStyle));
    const style = { ...studioLayout({ ...current, ip:dna }), colors:chosenColors };
    return {
      id, name, kind:'我的 IP', note:dna.bio || dna.role || '个人公众号专属 IP',
      image:finalImage, colors:chosenColors, style, ideas:structuredClone(current.paletteIdeas), dna,...savedExtras,
    };
  }
  const style=studioLayout({...current,ip:dna});
  return {id,name,kind:'我的 IP',note:dna.bio || dna.role || '自定义文章 IP',
    image:dna.image,colors:colorsFor(style),style,ideas:structuredClone(current.paletteIdeas),dna,...savedExtras};
}

function persistStudioProfile(current) {
  const item=buildStudioProfile(current,current.profileId || crypto.randomUUID());
  const previous=state.customIps;
  state.customIps=[item,...previous.filter(profile=>profile.id!==item.id)];
  persist({ immediate:true });
  if (!hasStorage) {
    state.customIps=previous;
    studioMessage('浏览器存储空间不足，当前设定尚未保存。');
    return null;
  }
  current.profileId=item.id;
  current.ip.profileId=item.id;
  return item;
}

function saveStudioProfile() {
  if (studio.busy) return;
  if (!studio.ip.name.trim()) { studioMessage('请先填写 IP 名称（例如：净弘AGI）。'); return; }
  const item=persistStudioProfile(studio);
  if (!item) return;
  if (draftSelectedIpId(active()) === item.id) {
    selectDraftIp(item.id, active(), { applyBrand:true });
  }
  if (view==='ips') renderIps();
  if (studio.returnToArticle) {
    openIpStudio({profile:item,flow:studio.flow});
    notify('IP 已保存并选入配图方案');
  } else if (studio.returnToAi) {
    dialog.close();
    selectDraftIp(item.id, active(), { applyBrand:true });
    aiStep = 'preview';
    aiDrawer = 'illustrate';
    navigate('ai');
    notify('已生成「'+item.name+'」资产卡并套用到当前文章');
  } else {
    dialog.close();
    if (view !== 'ips') render();
    notify('已保存「'+item.name+'」的资产卡、画板与文末样式');
  }
}

function exportIpProject(pack) {
  if (!studio.ip.name.trim() || !approvedIpAvatar(studio)) {
    studioMessage('请填写名称并确认头像母版，然后导出。');
    return;
  }
  return runIpProfileTask('正在整理离线素材…',async current=>{
    const profile=buildStudioProfile(current,current.profileId || crypto.randomUUID());
    const assets=[
      {kind:'avatar',title:'方形头像母版',src:profile.image,status:'已确认',version:1},
      ...ipAssetKinds.flatMap(({id,label,description})=>{
        const versions=profile.project.assets[id];
        return versions.length ? versions.map(item=>({kind:id,title:label,description,...item,
          status:ipAssetStatuses[item.status]})) : [{kind:id,title:label,description,status:'待制作'}];
      }),
      ...(profile.dna.views ? [{kind:'views',title:'角色三视图',src:profile.dna.views,status:'补充素材',version:1}] : []),
      ...(profile.dna.samples || []).map((src,index)=>({kind:'sample',title:'角色样张',src,status:'补充素材',version:index+1})),
    ];
    const {id,name,dna,project,colors}=profile;
    if (dna.headerImage && !assets.some(asset=>asset.src===dna.headerImage)) {
      assets.push({kind:'header',title:'原有刊头',src:dna.headerImage,status:'补充素材',version:1});
    }
    if (dna.footerImage && !assets.some(asset=>asset.src===dna.footerImage)) {
      assets.push({kind:'footer',title:'原有文末配图',src:dna.footerImage,status:'补充素材',version:1});
    }
    if (dna.footerPoster && !assets.some(asset=>asset.src===dna.footerPoster)) {
      assets.push({kind:'footer',title:'关注星标海报',src:dna.footerPoster,status:'补充素材',version:1});
    }
    const metadata={id,name,platform:'微信公众号',topic:project.articleTitle,colors:project.palette.length?project.palette:colors,dna,project,
      personalDNA:{appearance:dna.appearance,anchors:dna.anchors,variation:dna.variation,avoid:dna.avoid},
      styleDNA:{style:dna.portraitStyle,details:dna.style,palette:project.palette},
      generationRules:ipIdentityPrompt(dna,true)};
    const { downloadIpAssetOverview, downloadIpAssetPack } = await import('./ip-asset-export.js');
    const downloadExport=pack ? downloadIpAssetPack : downloadIpAssetOverview;
    const {filename}=await downloadExport(metadata,assets);
    return '已下载 '+filename+'。';
  });
}

function applyIpFirstArticle() {
  if (!studio?.profileOnly || studio.busy || !approvedIpAvatar(studio)) return;
  const draft=active();
  const project=studio.ipProject;
  if (draft.id!==studio.draftId || !draftContent(draft,studio.target).trim() || draftContent(draft,studio.target)===demo || draft.title.trim()!==project.articleTitle) {
    studioMessage('请打开对应的真实文章，再把该文章带入首发素材。');
    return;
  }
  if (!studio.ip.name.trim()) { studioMessage('请先填写 IP 名称。'); return; }
  const cover=confirmedIpAsset(project,'cover');
  const body=confirmedIpAsset(project,'article');
  if (!['header','cover','article','footer'].some(kind=>confirmedIpAsset(project,kind))) return;
  const item=persistStudioProfile(studio);
  if (!item) return;
  if (studio.target==='free') snapshot();
  selectDraftIp(item.id,draft,{applyBrand:true});
  if (cover) draft.publication={...draft.publication,cover:cover.src};
  if (body) {
    const shot={kind:'opening',heading:'首发正文配图',image:body.src};
    placeShotInDraft(draft,shot,body.src,draft.ipFirstAsset?.image || '');
    draft.ipFirstAsset={image:body.src};
    if (draft.illustrationPlan) draft.illustrationPlan.articleKey=articleKey(draftContent(draft,studio.target));
  }
  persist();
  render();
  studioMessage(hasStorage?'已将确认的素材应用到「'+draft.title+'」。':'已应用到预览，本地草稿保存失败。');
}
function savedStudioPlan(current=studio) {
  if (!current.shots.length) return null;
  return {ipId:current.ordinary ? '' : (current.ip.profileId || ''),schemeId:current.ordinary ? '' : (current.illustrationScheme?.id || ''),
    ipName:current.ip.name,ordinary:current.ordinary,style:current.visualStyle,slots:[...current.slots],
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
  if (!pending || pending.busy) return;
  pending.busy = true;
  pending.busyLabel = '正在压缩并保存你上传的图片…';
  pending.errorDiag = null;
  pending.boardErrorDiag = null;
  renderIpStudio();
  let feedbackMsg = '';
  try {
    const type=pending.ip.type;
    if (key==='directAvatar' || key==='referencePhoto') {
      const [data,photo]=await Promise.all([readImage(file).then(extractIp),fitStudioImage(file)]);
      if (!studioIsOpen(pending) || pending.ip.type!==type) return;
      const persistedPhoto = await persistImageUrl(photo, { kind: 'avatar', name: studio.ip.name || 'IP主头像' });
      if (!studioIsOpen(pending) || pending.ip.type!==type) return;
      const oldRef = studio.ip.referencePhoto;
      studio.paletteIdeas=data.palettes;
      studio.ip.referencePhoto=persistedPhoto;
      if (studio.profileOnly) {
        if (key === 'directAvatar' || !studio.ip.image || studio.ip.image === oldRef) {
          studio.ip.image = persistedPhoto;
        }
        if (!studio.candidates.includes(persistedPhoto)) studio.candidates.push(persistedPhoto);
        studio.brandChoices = buildIpPaletteChoices({
          name:studio.ip.name, bio:studio.ip.bio, extractedIdeas:studio.paletteIdeas,
        });
        if (!studio.customSchemePicked) {
          studio.articleStyle.colors = structuredClone(studio.brandChoices[0].colors);
        }
        feedbackMsg = key === 'directAvatar'
          ? '✓ 已有头像上传完成！无需 AI 生成，填写名称后即可直接进入下一步。'
          : '✓ 参考图已就绪，可选择画风后点击 AI 生成头像。';
      } else {
        studio.articleStyle.colors=data.palettes[0].colors;
        if (!studio.ip.image) studio.ip.image=data.image;
      }
      dirtyStudio();
    } else if (key === 'boardDirectUpload' && pending.profileOnly) {
      const inline = await fitStudioImage(file);
      if (!studioIsOpen(pending)) return;
      const persisted = await persistImageUrl(inline, {
        kind: 'illustrationBoard',
        name: (pending.ip.name || 'IP') + ' · 正文配图画板',
      });
      if (!studioIsOpen(pending)) return;
      const style = pending.boardStyle || 'character';
      pending.boardAvatar = pending.ip.image || pending.ip.referencePhoto;
      pending.boardDrafts[style] = {
        id: crypto.randomUUID(),
        style,
        board: persisted,
        rules: articleIllustrationRules,
        direction: pending.boardDirection.trim(),
        uploadedDirect: true,
      };
      pending.boardMessage = '✓ 已上传你的专属 IP 配图样板，可直接点击右下角保存整套 IP！';
      feedbackMsg = pending.boardMessage;
    } else if (key === 'footerPoster' && pending.profileOnly) {
      const inline = await fitStudioImage(file);
      if (!studioIsOpen(pending)) return;
      const persisted = await persistImageUrl(inline, {
        kind: 'footer',
        name: (pending.ip.name || 'IP') + ' · 文末关注海报',
      });
      if (!studioIsOpen(pending)) return;
      pending.ip.footerPoster = persisted;
      feedbackMsg = '✓ 已上传本地文末海报！';
    } else {
      const src=await fitStudioImage(file);
      if (!studioIsOpen(pending)) return;
      if (key==='boardReference' && pending.profileOnly) {
        pending.boardReference = await persistImageUrl(src, { kind: 'upload', name: '配图画风参考' });
        feedbackMsg = '✓ 画风参考图已加载，可点击下方按钮生成配图画板。';
      } else if (key==='avatarReferenceUpload' && pending.profileOnly) {
        pending.avatarReferenceUpload = await persistImageUrl(src, { kind: 'avatar', name: '头像参考图' });
        pending.avatarReferenceChoice='upload';
        feedbackMsg = '✓ 参考图已加载。';
      } else {
        studio.ip[key]=src;
      }
    }
  } catch (error) {
    if (pending.creatorStep === 3) {
      pending.boardErrorDiag = normalizeAiError(error, { action: '上传配图图片' });
    } else {
      pending.errorDiag = normalizeAiError(error, { action: '上传角色图片' });
    }
  } finally {
    pending.busy = false;
    pending.busyLabel = '';
    if (studioIsOpen(pending)) {
      renderIpStudio();
      if (feedbackMsg) studioMessage(feedbackMsg);
    }
  }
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
      textConfigured: isOnline ? true : Boolean(textRes.configured),
      textModel: textRes.model || '',
      textByok: Boolean(textRes.byokActive),
      imageConfigured: isOnline ? true : Boolean(imgRes.configured),
      imageByok: Boolean(imgRes.byokActive),
      wechatConfigured: Boolean(wxRes.configured),
    };
    const changed = JSON.stringify(next) !== JSON.stringify(modelStatus);
    modelStatus = next;
    refreshShellOnly();
    if (changed && (view === 'ai' || view === 'ips' || view === 'me') && !aiBusy) render();
  } catch { /* Offline local formatting still works. */ }
  if (isOnline) {
    fetchAccountOverview(workspaceId).then(summary => {
      updateAccountSummary(summary);
    }).catch(() => {});
  }
}

function selectDraftIp(ipId, draft = active(), {applyBrand=true} = {}) {
  const profile = reusableIps().find(item => item.id === ipId);
  draft.selectedIpId = profile ? profile.id : '';
  if (profile) {
    const dna = profile.dna || profile.style?.ip || {};
    const ipData = {
      ...structuredClone(dna),
      image:profile.image || dna.image || '',
      name:profile.name,
      bio:profile.note || dna.bio || '',
      profileId:profile.id,
      header:dna.header ?? true,
      headerLayout:dna.headerLayout || 'ipcard',
      footerLayout:dna.footerLayout || 'ipcard',
      chapters:dna.chapters ?? false,
    };
    const colors=applyBrand && profile.colors ? {colors:structuredClone(profile.colors)} : {};
    draft.quickStyle = { ...draft.quickStyle, ...colors, ip:ipData };
    draft.freeStyle = { ...draft.freeStyle, ...colors, ip:structuredClone(ipData) };
    if (draft.illustrationPlan && draft.illustrationPlan.ipId !== profile.id && !draft.illustrationPlan.shots?.some(s => s.image)) {
      delete draft.illustrationPlan;
    }
  } else {
    delete draft.quickStyle.ip;
    delete draft.freeStyle.ip;
    delete draft.quickStyle.colors;
    delete draft.freeStyle.colors;
    if (draft.illustrationPlan && !draft.illustrationPlan.shots?.some(s => s.image)) {
      delete draft.illustrationPlan;
    }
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
  showDialog('欢迎使用赛博净弘自媒体工作台', welcomeModalBody(welcomeSlide), 'welcome-dialog');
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

function stopElapsedTicker() {
  clearInterval(genElapsedTimer);
  genElapsedTimer = null;
}

function startElapsedTicker() {
  stopElapsedTicker();
  genStartedAt = Date.now();
  const paint = () => {
    const sec = Math.max(0, Math.floor((Date.now() - genStartedAt) / 1000));
    document.querySelectorAll('[data-gen-elapsed]').forEach(el => {
      el.textContent = sec > 0 ? `已等待 ${sec}s` : '正在连接模型…';
    });
  };
  paint();
  genElapsedTimer = setInterval(paint, 1000);
}

function updateStreamPreview(accumulated) {
  if (!accumulated) return;
  document.querySelectorAll('[data-stream-preview]').forEach(el => {
    el.hidden = false;
    el.textContent = accumulated.length > 1200 ? '…\n' + accumulated.slice(-1200) : accumulated;
    el.scrollTop = el.scrollHeight;
  });
}

function startGenProgress(fast = false) {
  clearInterval(genTimer);
  genStage = 0;
  genError = '';
  genErrorDiag = null;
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
  const activeWs = (state.writingStyles || []).find(ws => ws.id === draft0.writingStyleId);
  const intent = forceLocal
    ? 'preserve'
    : (draft0.aiIntent || (shortTopic && modelStatus.textConfigured ? 'expand' : (activeWs && modelStatus.textConfigured ? 'polish' : 'preserve')));
  const styleDirective = !forceLocal && intent !== 'preserve' && activeWs ? buildWritingStyleDirective(activeWs) : '';
  const direction = forceLocal
    ? ''
    : buildIntentInstruction(intent, [styleDirective, intent==='preserve' ? '' : draft0.columnInstruction, customInst].filter(Boolean).join('\n\n'));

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
  const prevNorm = (targetDraft.aiSource || targetDraft.markdown || '').replace(/\s+/g, '');
  const nextNorm = source.replace(/\s+/g, '');
  const prefix = nextNorm.slice(0, 12);
  const prevPrefix = prevNorm.slice(0, 12);
  const isSignificantlyDifferent = Boolean(prevNorm && nextNorm && prevNorm !== nextNorm) &&
    (hasFixedPictures || (!prevNorm.includes(prefix) && !nextNorm.includes(prevPrefix)));
  const isDifferentArticle = Boolean(targetDraft.markdown.trim() && targetDraft.markdown !== demo && source !== targetDraft.markdown.trim() && isSignificantlyDifferent);
  if (isDifferentArticle) {
    const fresh = createDraft('新文章', '', [], applyThemeToStyle(targetDraft.quickStyle, targetDraft.quickStyle));
    fresh.selectedIpId = draftSelectedIpId(targetDraft);
    fresh.columnId = targetDraft.columnId;
    fresh.columnInstruction = targetDraft.columnInstruction;
    fresh.writingStyleId = targetDraft.writingStyleId || '';
    state.drafts.unshift(fresh);
    state.active = fresh.id;
    targetDraft = fresh;
  }

  targetDraft.aiSource = source;
  targetDraft.updatedAt = Date.now();
  targetDraft.aiInstruction = customInst;
  targetDraft.aiIntent = intent;
  const useRemote = !forceLocal && modelStatus.textConfigured && (intent !== 'preserve' || Boolean(customInst));
  activeAiAbort?.abort();
  const controller = new AbortController();
  activeAiAbort = controller;
  aiBusy = { kind:'format', message:'正在为你排好这篇文章…' };
  aiDrawer = '';
  aiStep = 'generating';
  startGenProgress(!useRemote);
  render();
  startElapsedTicker();

  try {
    let markdown;
    if (useRemote) {
      const data = await requestAIStream('format', { source, direction, mode:'smart' }, {
        action:'AI 创作排版',
        signal:controller.signal,
        onDelta:(_delta, accumulated) => updateStreamPreview(accumulated),
      });
      markdown = data.markdown;
    } else {
      await new Promise(resolve => setTimeout(resolve, 820));
      markdown = localFormat(source);
    }
    if (controller.signal.aborted) return;
    if (!markdown?.trim()) throw new Error('未能生成有效正文，请重试。');
    clearInterval(genTimer);
    stopElapsedTicker();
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
    stopElapsedTicker();
    aiBusy = null;
    if (error?.name === 'AbortError' || controller.signal.aborted) {
      aiStep = 'write';
      genError = '';
      genErrorDiag = null;
      render();
      return;
    }
    genErrorDiag = normalizeAiError(error, { action:'AI 创作排版' });
    genError = genErrorDiag.message || '网络或模型响应超时，可先用本地排版查看效果。';
    render();
  } finally {
    stopElapsedTicker();
    if (activeAiAbort === controller) activeAiAbort = null;
  }
}

async function planDraftIllustrations(draft = active()) {
  if (!draft.markdown.trim()) { notify('请先生成或输入文章正文'); return []; }
  const ipId = draftSelectedIpId(draft);
  const profile = state.customIps.find(item => item.id === ipId);
  const illustrationScheme = confirmedIllustrationScheme(profile);
  const ordinary = !profile;
  const styleMeta = styleMetaFor(profile?.dna?.portraitStyle);
  const ip = profile ? {
    ...(profile.dna || {}),
    name:profile.name,
    bio:profile.note || profile.dna?.bio || '',
    image:profile.image,
    profileId:profile.id,
    appearance:profile.dna?.appearance || derivePersonalDna(profile.dna),
    style:styleMeta.scenePrompt,
    color:profile.colors?.color,
    accent:profile.colors?.accent,
  } : {};
  const visualStyle = draft.illustrationPlan?.style || '跟随 IP 风格';
  const hasFooterCard = !ordinary && draft.quickStyle?.ip?.footerLayout && draft.quickStyle.ip.footerLayout !== 'none';
  const defaultSlots = hasFooterCard ? ['opening', 'chapter'] : [...originalStudioSlots];
  const slots = (draft.illustrationPlan?.ipId === (profile?.id || '') && draft.illustrationPlan?.slots) || defaultSlots;
  const baseShots = generateStudioShots({ title:draft.title, markdown:draft.markdown, ip, slots, visualStyle, curatedDemo:false, ordinary, illustrationScheme });
  if (!baseShots.length) { notify('文章较短，建议先添加章节后再规划配图'); return []; }

  let shots = baseShots;
  if (modelStatus.textConfigured) {
    try {
      shots=await refineIllustrationShots(baseShots,{markdown:draft.markdown,ip,visualStyle,ordinary,illustrationScheme});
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
    schemeId:illustrationScheme?.id || '',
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

function draftIllustrationPlanIsCurrent(draft) {
  const profile=state.customIps.find(item=>item.id===draftSelectedIpId(draft));
  const plan=draft.illustrationPlan;
  return Boolean(plan && (plan.ipId || '')===(profile?.id || '') &&
    (plan.schemeId || '')===(confirmedIllustrationScheme(profile)?.id || ''));
}

async function generateOneDraftShot(shotId, draft = active()) {
  if (!draftIllustrationPlanIsCurrent(draft)) await planDraftIllustrations(draft);
  const plan = draft.illustrationPlan;
  const shot = plan?.shots.find(item => item.id === shotId);
  if (!shot || !draftIllustrationPlanIsCurrent(draft)) return false;
  if (shot.sceneType==='screenshot') {
    notify('这一处需要真实截图，可上传已裁剪或标注的截图。');
    return false;
  }
  if (!modelStatus.imageConfigured) {
    openSettings({ showDialog, button });
    notify('请先在模型设置中配置图像 API Key，或点「换图」上传本地图片');
    return false;
  }
  const ipId = draftSelectedIpId(draft);
  const profile = state.customIps.find(item => item.id === ipId);
  const ordinary = !profile;
  const dna = profile?.dna || profile?.style?.ip || {};
  const scheme=confirmedIllustrationScheme(profile);
  const {sources,guidance}=articleIllustrationReferences({...dna,image:profile?.image || dna.image},scheme,shot.sceneType);
  const references=ordinary ? [] : sources;
  if (!ordinary && !references.length && !(dna.appearance?.trim() || dna.anchors?.trim())) {
    openIpStudio({ profile, profileOnly:true, returnToAi:true });
    notify('请先为「' + profile.name + '」上传一张参考图或填写外观特征');
    return false;
  }
  const identity=scheme ? {...dna,portraitStyle:'',style:''} : dna;
  const noteEl = document.querySelector(`[data-ai-shot-note="${CSS.escape(shot.id)}"]`);
  const userNote = (noteEl ? noteEl.value : (shot.userNote || '')).trim().slice(0, 260);
  if (userNote) shot.userNote = userNote;
  const identitySuffix = !ordinary ? compactIdentitySuffix(identity, Boolean(references.length), shot.prompt) : '';
  const prompt=[shot.prompt, identitySuffix, !ordinary && guidance, userNote ? '本轮画面微调要求：' + userNote : ''].filter(Boolean).join('\n');
  const images = await Promise.all(references.map(ref=>ref.startsWith('data:') ? ref : imageDataUrl(ref,{mime:'image/jpeg',maxWidth:1024,maxBytes:850_000})));
  const { image } = await generateIllustration({
    kind:'article', prompt, references:images, draftId:draft.id, shotId:shot.id, name:shot.heading,
  },{whiteBackground:scheme?.style==='sketch'});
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
  close:()=>dialog.close(),
  'model-settings':()=>openSettings({showDialog,button}),
  'wechat-settings':()=>openSettings({showDialog,button},'keys'),
  drafts:openDrafts,
  'my-ips':showPlans,
  'cloud-sync-now':()=>{
    if (!cloudSync) { notify('当前为本地离线工作区，已自动保存在本机'); return; }
    notify('正在与云端同步工作区…');
    void cloudSync.refresh();
  },
  'cloud-resolve-conflict':()=>{
    if (!cloudSync) return;
    const backup = contents => download('本机工作区冲突备份.json', new Blob([JSON.stringify(contents, null, 2)], { type:'application/json' }));
    if (typeof cloudSync.mergeWithCloud === 'function') void cloudSync.mergeWithCloud(backup);
    else void cloudSync.useCloud(backup);
  },
  'export-workspace-backup':()=>{
    persistence.flush();
    const stamp = new Date().toISOString().slice(0, 10);
    download(`赛博净弘工作区备份-${stamp}.json`, new Blob([JSON.stringify(state, null, 2)], { type:'application/json;charset=utf-8' }));
    notify('已导出完整工作区 JSON 备份');
  },
  'account-logout':async()=>{
    if (!window.confirm('确定退出当前登录账号吗？')) return;
    persistence.flush();
    try {
      await fetch('/api/auth/email', {
        method:'POST',
        headers:{ 'Content-Type':'application/json' },
        body:JSON.stringify({ action:'logout' }),
      });
    } catch { /* Redirect cleanly even if network drops. */ }
    location.replace('/');
  },
  'open-publish-view':()=>{
    if (dialog.open) dialog.close();
    if (window.innerWidth > 768) {
      navigate('publish');
    } else {
      openDraftPublish();
    }
  },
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
  'article-filter':filter=>{
    articleFilter=filter;
    if (filter !== 'pushed' && filter !== 'all') justPushedDraftId = '';
    render();
  },
  'dismiss-pushed-banner':()=>{
    justPushedDraftId = '';
    render();
  },
  'article-ready':id=>{
    const draft=state.drafts.find(item=>item.id===id);
    if (!draft || articleStage(draft)!=='writing') return;
    draft.readyAt=Date.now();
    persist({ immediate:true });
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
    if (!draft) return;
    state.active = draft.id;
    if (window.innerWidth > 768) {
      navigate('publish');
    } else {
      openDraftPublish(draft, draft.mode==='free'?'free':'quick');
    }
  },
  'article-mark-published':markArticlePublished,
  'column-edit':id=>editColumn(id),
  'column-from-style':styleId=>editColumn('', styleId),
  'wstyle-edit':id=>editWritingStyle(id),
  'wstyle-apply-current':id=>{
    applyWritingStyle(id, active());
    render();
  },
  'wstyle-start-draft':id=>{
    const ws = (state.writingStyles || []).find(item => item.id === id);
    if (!ws) return;
    const fresh = createDraft('新文章', '', [], styleFor(themes[0]));
    applyWritingStyle(id, fresh, true);
    aiStep = 'write';
    aiDrawer = '';
    createAndOpen(fresh, 'ai');
    notify(`✦ 已引入写作风格「${ws.name}」新建文章`);
  },
  'wstyle-delete':id=>{
    const target = (state.writingStyles || []).find(item => item.id === id);
    if (!target || !window.confirm(`确定删除写作风格「${target.name}」？`)) return;
    const previous = state.writingStyles || [];
    state.writingStyles = previous.filter(item => item.id !== id);
    for (const col of state.columns) {
      if (col.writingStyleId === id) col.writingStyleId = '';
    }
    for (const d of state.drafts) {
      if (d.writingStyleId === id) d.writingStyleId = '';
    }
    persist({ immediate:true });
    if (!hasStorage) {
      state.writingStyles = previous;
      notify('本机存储空间不足，风格未删除');
      return;
    }
    render();
    notify(`已删除写作风格「${target.name}」`);
  },
  'column-apply-current':id=>{
    applyColumn(id, active());
    render();
  },
  'column-start-draft':id=>{
    const col = state.columns.find(item => item.id === id);
    if (!col) return;
    const fresh = createDraft('新文章', '', [], styleFor(themes[0]));
    applyColumn(id, fresh, true);
    aiStep = 'write';
    aiDrawer = '';
    createAndOpen(fresh, 'ai');
    notify(`已按栏目「${col.name}」新建文章`);
  },
  'column-delete':id=>{
    if (!window.confirm('确定删除这个栏目预设？')) return;
    const previous=state.columns;
    state.columns=previous.filter(column=>column.id!==id);
    persist({ immediate:true });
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
  'topic-start':id=>startTopic(id, 'ai'),
  'topic-start-md':id=>startTopic(id, 'quick'),
  'topic-delete':id=>{
    if (!window.confirm('确定删除这个选题？')) return;
    const previous=state.topics;
    state.topics=previous.filter(topic=>topic.id!==id);
    persist({ immediate:true });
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
    aiDrawerExpanded = false;
    editingParaIndex = -1;
    render();
  },
  'ai-new-article':()=>{
    aiStep = 'write';
    aiDrawer = '';
    aiDrawerExpanded = false;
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
    const next = aiDrawer === name ? '' : name;
    aiDrawer = next;
    aiDrawerError = null;
    if (!next) aiDrawerExpanded = false;
    editingParaIndex = -1;
    if (aiDrawer !== 'finish') copiedGuide = false;
    updateAiDrawerOnly();
  },
  'ai-close-drawer':()=>{
    aiDrawer = '';
    aiDrawerError = null;
    aiDrawerExpanded = false;
    editingParaIndex = -1;
    updateAiDrawerOnly();
  },
  'ai-toggle-drawer-expand':()=>{
    aiDrawerExpanded = !aiDrawerExpanded;
    const sheet = document.querySelector('.bottom-drawer');
    if (sheet) {
      sheet.classList.toggle('is-expanded', aiDrawerExpanded);
      const btn = sheet.querySelector('.drawer-expand-btn span');
      if (btn) btn.textContent = aiDrawerExpanded ? '半屏' : '展开';
    } else {
      updateAiDrawerOnly();
    }
  },
  'ai-pick-paper':texture=>{
    const draft = active();
    draft.quickStyle = { ...draft.quickStyle, paperTexture:texture };
    persist();
    updateAiPreview();
    updateAiDrawerOnly();
  },
  'ai-pick-fontsize':sizeStr=>{
    const size = Number(sizeStr) || 15;
    const draft = active();
    draft.quickStyle = { ...draft.quickStyle, size };
    persist();
    updateAiPreview();
    updateAiDrawerOnly();
  },
  'ai-pick-lineheight':lineStr=>{
    const line = Number(lineStr) || 1.75;
    const draft = active();
    draft.quickStyle = { ...draft.quickStyle, line };
    persist();
    updateAiPreview();
    updateAiDrawerOnly();
  },
  'ai-open-para':idx=>{
    aiDrawer = 'edit';
    editingParaIndex = Number(idx);
    updateAiDrawerOnly();
    const inputEl = document.querySelector('#para-inline-input');
    if (inputEl) {
      const drawerBody = inputEl.closest('.drawer-body');
      const cardEl = inputEl.closest('.para-card');
      if (drawerBody && cardEl) {
        drawerBody.scrollTop = Math.max(0, cardEl.offsetTop - drawerBody.offsetTop - 16);
      }
      inputEl.focus({ preventScroll: true });
    }
  },
  'ai-cancel-para':()=>{
    editingParaIndex = -1;
    updateAiDrawerOnly();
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
    reviseDraftText = text;
    const el = document.querySelector('#ai-revise-input');
    if (el) { el.value = text; el.focus(); }
  },
  'ai-revise-cat':catId=>{
    const el = document.querySelector('#ai-revise-input');
    if (el) reviseDraftText = el.value;
    reviseCategory = catId || 'voice';
    updateAiDrawerOnly();
  },
  'ai-toggle-revise-item':promptClause=>{
    const el = document.querySelector('#ai-revise-input');
    const current = (el ? el.value : reviseDraftText).trim();
    const parts = current ? current.split(/\s*[；;]\s*/).filter(Boolean) : [];
    const idx = parts.indexOf(promptClause);
    if (idx >= 0) parts.splice(idx, 1);
    else parts.push(promptClause);
    reviseDraftText = parts.join('；');
    updateAiDrawerOnly();
  },
  'ai-clear-revise':()=>{
    reviseDraftText = '';
    updateAiDrawerOnly();
  },
  'ai-run-revise':async()=>{
    if (aiBusy) return;
    const el = document.querySelector('#ai-revise-input');
    if (el) reviseDraftText = el.value;
    const req = reviseDraftText.trim();
    const draft = active();
    const activeWs = (state.writingStyles || []).find(ws => ws.id === draft.writingStyleId);
    if (!req && !activeWs) {
      notify('请点选上方任意调稿方向、输入调整要求，或选择一套写作风格');
      el?.focus();
      return;
    }
    if (!modelStatus.textConfigured) {
      openSettings({ showDialog, button });
      notify('请先连接 AI 模型以使用调稿与风格润色功能');
      return;
    }
    const fullDirection = [
      activeWs ? buildWritingStyleDirective(activeWs) : '',
      req || (activeWs ? '保持全文核心事实、原有配图与章节逻辑不变，按上述指定写作风格重写全文的语感、开篇、句段节奏并去除AI腔套话。' : ''),
    ].filter(Boolean).join('\n\n');
    activeAiAbort?.abort();
    const controller = new AbortController();
    activeAiAbort = controller;
    aiDrawerError = null;
    aiBusy = { kind:'format', message: activeWs ? `正在按「${activeWs.name}」文风与要求调整全文…` : '正在调用文字模型按要求调整全文…' };
    render();
    startElapsedTicker();
    try {
      const data = await requestAIStream('format', { source:draft.markdown, direction:fullDirection, mode:'revise' }, {
        action:'AI 多维调稿与风格润色',
        signal:controller.signal,
        onDelta:(_delta, accumulated) => updateStreamPreview(accumulated),
      });
      if (controller.signal.aborted) return;
      if (data.markdown?.trim()) {
        draft.previousMarkdown = draft.markdown;
        draft.markdown = data.markdown;
        draft.title = extractArticleTitle(data.markdown, draft.title);
        if (draft.blocks.length) draft.blocks = toBlocks(data.markdown);
        reviseDraftText = '';
        aiDrawer = '';
        persist();
        notify('✓ 已完成调稿！如不满意可在「再调整」里一键撤回');
      }
    } catch (error) {
      if (error?.name === 'AbortError' || controller.signal.aborted) {
        notify('已取消本次调稿');
      } else {
        aiDrawerError = normalizeAiError(error, { action:'AI 多维调稿与风格润色' });
      }
    } finally {
      stopElapsedTicker();
      if (activeAiAbort === controller) activeAiAbort = null;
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
    const copied = await copyArticle();
    if (!copied) return;
    clearTimeout(toastTimer);
    toast.classList.remove('show');
    copiedGuide = true;
    render();
  },
  'ai-fallback-local':()=>submitAiCreate({ forceLocal:true }),
  'ai-cancel':()=>{
    if (activeAiAbort) {
      activeAiAbort.abort();
      activeAiAbort = null;
    }
    clearInterval(genTimer);
    stopElapsedTicker();
    aiBusy = null;
    genError = '';
    genErrorDiag = null;
    if (aiStep === 'generating') aiStep = 'write';
    render();
    notify('已取消生成');
  },
  'ai-cancel-gen':()=>{
    if (activeAiAbort) {
      activeAiAbort.abort();
      activeAiAbort = null;
    }
    clearInterval(genTimer);
    stopElapsedTicker();
    aiBusy = null;
    genError = '';
    genErrorDiag = null;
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
    updateAiPreview();
    updateAiDrawerOnly();
    notify('已固定为「' + template.name + '」样式');
  },
  'ai-select-ip':id=>{
    selectDraftIp(id);
    render();
    const chosen = state.customIps.find(item => item.id === id);
    notify(chosen ? '已套用「' + chosen.name + '」品牌配色、开篇名片与文末关注卡' : '已切换为普通配图与模板配色');
  },
  'ai-toggle-ip-fixture':kind=>{
    const draft = active();
    const ipId = draftSelectedIpId(draft);
    const profile = state.customIps.find(item => item.id === ipId);
    if (!profile) return;
    for (const styleKey of ['quickStyle', 'freeStyle']) {
      const style = draft[styleKey];
      if (!style.ip) continue;
      if (kind === 'colors') {
        if (style.colors) delete style.colors;
        else if (profile.colors) style.colors = structuredClone(profile.colors);
      } else if (kind === 'header') {
        style.ip = { ...style.ip, header:style.ip.header === false };
      } else if (kind === 'footer') {
        const isOff = !style.ip.footerLayout || style.ip.footerLayout === 'none';
        style.ip = { ...style.ip, footerLayout:isOff ? (profile.dna?.footerLayout || 'ipcard') : 'none' };
      }
    }
    persist();
    render();
  },
  'ai-create-ip':()=>openIpStudio({ profileOnly:true, returnToAi:true }),
  'ip-avatar-mode':mode=>{
    if (!studio?.profileOnly || studio.busy) return;
    studio.avatarMode = mode === 'ai' ? 'ai' : 'direct';
    studio.errorDiag = null;
    renderIpStudio();
  },
  'ip-board-mode':mode=>{
    if (!studio?.profileOnly || studio.busy) return;
    studio.boardMode = ['upload', 'from-avatar', 'from-reference'].includes(mode) ? mode : 'from-avatar';
    studio.boardErrorDiag = null;
    renderIpStudio();
  },
  'ip-board-clear':()=>{
    if (!studio?.profileOnly || studio.busy) return;
    delete studio.boardDrafts[studio.boardStyle];
    studio.illustrationScheme = null;
    studio.boardMessage = '已移除自定义画板，保存后将默认沿用 IP 头像画风。';
    renderIpStudio();
  },
  'ip-pick-avatar-candidate':src=>{
    if (!studio?.profileOnly || studio.busy || !src) return;
    studio.ip.image = src;
    renderIpStudio();
    studioMessage('✓ 已切换当前主头像版本。');
  },
  'ip-extract-dna':extractProfilePhotoDna,
  'ip-save-direct':saveStudioProfile,
  'ip-creator-step':step=>creatorStep(step),
  'ip-pick-paper-color':hex=>{
    if (!studio?.profileOnly || studio.busy || !/^#[0-9a-f]{6}$/i.test(hex)) return;
    studio.customSchemePicked = true;
    studio.articleStyle.colors = { ...studio.articleStyle.colors, paper: hex.toLowerCase() };
    renderIpStudio();
  },
  'ip-source-mode':mode=>{
    if (!studio?.profileOnly || studio.busy) return;
    studio.ip.sourceMode = mode === 'virtual' ? 'virtual' : 'photo';
    studio.ip.type = studio.ip.sourceMode === 'virtual' ? 'virtual' : 'real';
    renderIpStudio();
  },
  'ip-pick-scheme':idxStr=>{
    if (!studio?.profileOnly || studio.busy) return;
    const choice = studio.brandChoices?.[Number(idxStr)];
    if (!choice) return;
    studio.customSchemePicked = true;
    studio.articleStyle.colors = structuredClone(choice.colors);
    if (studio.creatorStep === 2) renderIpStudio();
    else refreshLiveIpCard();
  },
  'ip-placement-pick':value=>{
    if (!studio?.profileOnly || studio.busy) return;
    const [type,id]=value.split(':');
    if (type === 'header') {
      if (id === 'none') {
        studio.ip.header = false;
      } else if (ipHeaders.some(([key]) => key === id)) {
        Object.assign(studio.ip, { header: true, headerLayout: id });
      } else return;
    } else if (type === 'footer') {
      if (id === 'none' || ipFooters.some(([key]) => key === id)) {
        studio.ip = ipWithFooterLayout(studio.ip, id);
      } else return;
    } else return;
    studio.placementPickerOpen=true;
    renderIpStudio();
    dialog.querySelector('[data-action="ip-placement-pick"][aria-pressed="true"][data-value="'+CSS.escape(value)+'"]')?.focus({preventScroll:true});
  },
  'ip-export-card':async id=>{
    const profile = state.customIps.find(item => item.id === id);
    const cardEl = document.querySelector(`[data-ip-panorama="${CSS.escape(id)}"]`);
    if (!profile || !cardEl) return;
    notify('正在生成高清 IP 数字资产全景卡…');
    try {
      const blob = await exportIpPanoramaPng(cardEl);
      const safeName = profile.name.replace(/[\\/:*?"<>|]/g, '-').slice(0, 40) || '我的IP';
      download(`${safeName}-IP资产全景卡.png`, blob);
      notify('已保存「' + profile.name + '」数字资产全景卡 PNG');
    } catch (error) {
      notify(error.message || '导出资产卡失败');
    }
  },
  'ip-use-for-article':id=>{
    const chosen = state.customIps.find(item => item.id === id);
    if (!chosen) return;
    selectDraftIp(id, active(), { applyBrand:true });
    aiStep = 'preview';
    aiDrawer = 'illustrate';
    navigate('ai');
    notify('已套用「' + chosen.name + '」全套配色与名片，可一键生成场景配图');
  },
  'ai-plan-shots':async()=>{
    if (aiBusy) return;
    aiDrawerError = null;
    aiBusy = { kind:'plan', message:'正在分析文章章节并规划配图位置…' };
    render();
    try {
      const shots = await planDraftIllustrations(active());
      if (shots.length) notify('已规划 ' + shots.length + ' 处配图位置');
    } catch (error) {
      aiDrawerError = normalizeAiError(error, { action:'规划文章配图位置' });
    } finally {
      aiBusy = null;
      render();
    }
  },
  'ai-gen-shot':async id=>{
    if (aiBusy) return;
    const draft = active();
    aiDrawerError = null;
    aiBusy = { kind:'shot', shotId:id, message:'正在调用生图模型绘制并插入对应段落…' };
    render();
    let ok = false;
    try {
      ok = await generateOneDraftShot(id, draft);
      if (ok) {
        aiDrawer = '';
        notify('✓ 配图已落进正文对应位置');
      }
    } catch (error) {
      aiDrawerError = normalizeAiError(error, { action:'生成单张文章配图' });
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
    aiDrawerError = null;
    aiBusy = { kind:'all', message:'正在规划本文配图位置…' };
    render();
    let lastPlacedId = '';
    try {
      let shots = draft.illustrationPlan?.shots || [];
      if (!shots.length || !draftIllustrationPlanIsCurrent(draft)) shots = await planDraftIllustrations(draft);
      if (!shots.length) return;
      const drawableShots=shots.filter(shot=>shot.sceneType!=='screenshot');
      if (!drawableShots.length) {
        notify('这些位置需要真实截图，请在对应段落上传。');
        return;
      }
      if (!modelStatus.imageConfigured) {
        openSettings({ showDialog, button });
        notify('已规划 ' + shots.length + ' 处配图位置；配置图像 API Key 后可一键生图落位');
        return;
      }
      const pendingShots = drawableShots.filter(s => !s.image);
      const targets = pendingShots.length ? pendingShots : drawableShots;
      let done = 0;
      let failed = 0;
      let lastError = null;
      for (const [idx, shot] of targets.entries()) {
        aiBusy = { kind:'all', shotId:shot.id, message:`正在绘制第 ${idx + 1}/${targets.length} 张配图并落入「${shot.heading}」…` };
        render();
        try {
          const ok = await generateOneDraftShot(shot.id, draft);
          if (ok) {
            done++;
            lastPlacedId = shot.id;
          } else {
            failed++;
          }
        } catch (shotErr) {
          failed++;
          lastError = shotErr;
        }
      }
      if (done && !failed) {
        aiDrawer = '';
        notify(`✓ 已完成 ${done} 张配图，并自动落入正文对应位置`);
      } else if (done && failed) {
        if (lastError) aiDrawerError = normalizeAiError(lastError, { action:`批量配图（成功 ${done} 张，失败 ${failed} 张）` });
        notify(`已完成 ${done} 张配图，另有 ${failed} 张失败，可在列表中单独重试`);
      } else if (failed && lastError) {
        aiDrawerError = normalizeAiError(lastError, { action:'批量生成文章配图' });
      }
    } catch (error) {
      aiDrawerError = normalizeAiError(error, { action:'批量生成文章配图' });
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
  'ip-creator-card':()=>creatorStep(1),
  'ip-creator-board':()=>creatorStep(3),
  'ip-board-remove-reference':()=>{
    if (!studio?.profileOnly || studio.busy) return;
    studio.boardReference='';
    renderIpStudio();
  },
  'ip-board-footer-generate':generateCreatorFooter,
  'ip-illustration-open':openIpIllustrationEditor,
  'ip-illustration-generate':generateIpIllustrationBoard,
  'ip-illustration-confirm':confirmIpIllustrationEditor,
  'ip-studio-create-for-article':()=>openIpStudio({profileOnly:true,flow:studio.flow,returnToArticle:true}),
  'ip-studio-preview':()=>{studio.previewOpen=!studio.previewOpen; renderIpStudio();},
  'ip-demo':()=>openIpStudio({isDemo:true}),
  'ip-studio-tab':value=>{ studio.tab=value; renderIpStudio(); },
  'ip-studio-regenerate':regenerateStudio,
  'ip-profile-step':value=>{
    const step=Number(value);
    if (!studio?.profileOnly || studio.busy || ![1,2,3,4].includes(step)) return;
    studio.profileStep=step;
    renderIpStudio();
    dialog.scrollTop=0;
  },
  'ip-account-suggest':suggestIpAccount,
  'ip-photo-dna':extractProfilePhotoDna,
  'ip-use-reference-avatar':useProfileReferenceAsAvatar,
  'ip-approve-avatar':()=>{
    if (!studio?.profileOnly || studio.busy || !studio.ip.image) return;
    studio.ipProject.avatarApproved=studio.ip.image;
    renderIpStudio();
    studioMessage('头像母版已确认，可以开始场景一致性检查。');
  },
  'ip-use-current-article':useCurrentIpArticle,
  'ip-asset-generate':generateIpProjectAsset,
  'ip-asset-confirm':confirmIpProjectAsset,
  'ip-export-html':()=>exportIpProject(false),
  'ip-export-pack':()=>exportIpProject(true),
  'ip-apply-first-article':applyIpFirstArticle,
  'ip-avatar-style':id=>{
    if (!studio?.profileOnly || studio.busy) return;
    const style=avatarStyles.find(item=>item.id===id);
    if (!style) return;
    const selected=studio.avatarStyles.includes(style);
    if (!selected && studio.avatarStyles.length===avatarStyleCount) {
      studioMessage('已选满 9 种。先取消一种，再选择新风格。');
      return;
    }
    studio.avatarStyles=selected ? studio.avatarStyles.filter(item=>item!==style) : [...studio.avatarStyles,style];
    studio.avatarGrid=null;
    renderIpStudio();
    dialog.querySelector('[data-action="ip-avatar-style"][data-value="'+id+'"]')?.focus();
  },
  'ip-avatar-grid':()=>generateProfileAvatar(),
  'ip-avatar-final':value=>generateProfileAvatar(Number(value)),
  'ip-studio-generate-asset':kind=>generateStudioImage(kind),
  'ip-studio-pick-avatar':src=>{
    if (studio.busy || studio.ip.image===src || !studio.candidates.includes(src)) return;
    if (studio.ip.image && !studio.candidates.includes(studio.ip.image)) studio.candidates.unshift(studio.ip.image);
    setProfileAvatar(studio,src);
    clearAvatarGrid();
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
    if (studio.profileOnly && value==='referencePhoto') clearAvatarGrid();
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

const scheduleQuickPreview = createRafScheduler(() => updateQuick());
const scheduleBlocksPreview = createRafScheduler(() => renderBlocks());
const scheduleStylePreview = createRafScheduler(() => {
  if (view === 'quick') updateQuick();
  if (view === 'free') renderBlocks();
});

document.addEventListener('submit', event => {
  const form = event.target;
  if (form.id !== 'topic-quick-form') return;
  event.preventDefault();
  try {
    const values = parseTopic(new FormData(form));
    const previous = state.topics;
    state.topics = [{ id: crypto.randomUUID(), ...values }, ...previous];
    persist({ immediate: true });
    if (!hasStorage) {
      state.topics = previous;
      notify('本机存储空间不足，选题未保存');
      return;
    }
    form.reset();
    render();
    notify('✓ 已记入选题库');
  } catch (error) {
    notify(error.message || '选题未能保存');
  }
});

document.addEventListener('click',async event=>{
  const nav = event.target.closest('[data-nav]');
  if (nav && !event.metaKey && !event.ctrlKey) {
    event.preventDefault();
    if (dialog.open) dialog.close();
    navigate(nav.dataset.nav);
    return;
  }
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
  const previewPara = event.target.closest('#ai-preview [data-para-idx]');
  if (previewPara && !event.target.closest('a, button')) {
    actions['ai-open-para'](previewPara.dataset.paraIdx);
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
  if (input.id==='ai-revise-input') {
    reviseDraftText = input.value;
  }
  if (input.dataset.aiShotNote) {
    const shot = active().illustrationPlan?.shots?.find(s => s.id === input.dataset.aiShotNote);
    if (shot) shot.userNote = input.value.slice(0, 260);
  }
  if (input.id==='markdown') {
    active().markdown = input.value;
    active().updatedAt = Date.now();
    scheduleQuickPreview();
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
    scheduleBlocksPreview();
    persist();
  }
  if (input.dataset.setting) {
    currentStyle()[input.dataset.setting] = Number(input.value);
    const counter = input.parentElement.querySelector('output');
    counter.value = input.value + counter.value.replace(/^[\d.]+/,'');
    scheduleStylePreview();
    persist();
  }
  if (studio?.profileOnly && input.hasAttribute('data-ip-board-direction')) {
    studio.boardDirection=input.value;
    const activeBoard = studio.boardDrafts?.[studio.boardStyle];
    if (activeBoard?.uploadedDirect) activeBoard.direction = input.value.trim();
  }
  if (studio?.profileOnly && input.dataset.ipColorPicker) {
    const role = input.dataset.ipColorPicker;
    studio.customSchemePicked = true;
    studio.articleStyle.colors = deriveCustomBrandColors(studio.articleStyle.colors, role, input.value);
    const hexInput = dialog.querySelector(`[data-ip-color-hex="${role}"]`);
    if (hexInput) hexInput.value = input.value.toUpperCase();
    dialog.querySelectorAll('.ip-scheme-pill.on').forEach(el => el.classList.remove('on'));
    refreshLiveIpCard();
  }
  if (studio?.profileOnly && input.dataset.ipColorHex && /^#[0-9a-f]{6}$/i.test(input.value)) {
    const role = input.dataset.ipColorHex;
    studio.customSchemePicked = true;
    studio.articleStyle.colors = deriveCustomBrandColors(studio.articleStyle.colors, role, input.value);
    const pickerInput = dialog.querySelector(`[data-ip-color-picker="${role}"]`);
    if (pickerInput) pickerInput.value = input.value.toLowerCase();
    dialog.querySelectorAll('.ip-scheme-pill.on').forEach(el => el.classList.remove('on'));
    refreshLiveIpCard();
  }
  if (studio?.profileOnly && input.dataset.ipProjectField) {
    const key=input.dataset.ipProjectField;
    const project=studio.ipProject;
    if (['topics','palette','sceneBrief','articleTitle','articleBrief'].includes(key)) {
      const raw=key==='topics' ? input.value.split(/\r?\n/) : key==='palette' ? input.value.split(/[\s,，]+/) : input.value;
      const value=normalizeIpAssetProject({[key]:raw})[key];
      if (JSON.stringify(project[key])!==JSON.stringify(value)) {
        project[key]=value;
        invalidateIpAssets(project,{includeScene:key==='palette' || key==='sceneBrief'});
      }
      syncIpProfileActions();
    }
  }
  if (studio?.profileOnly && input.dataset.ipAssetDirection) {
    studio.assetDirections[input.dataset.ipAssetDirection]=input.value;
  }
  if (input.dataset.studioField && studio) {
    const key=input.dataset.studioField;
    if (key==='footerLayout' && studio.ip.footerLayout!==input.value) {
      studio.ip=ipWithFooterLayout(studio.ip,input.value);
      dirtyStudio();
      renderIpStudio();
      return;
    }
    const previous=studio.ip[key];
    studio.ip[key]=input.type==='checkbox'?input.checked:input.value;
    if (key==='type') {
      delete studio.ip.referencePhoto;
      delete studio.ip.image;
      delete studio.ip.views;
      delete studio.ip.samples;
      studio.candidates=[];
      studio.avatarGrid=null;
      studio.paletteIdeas=[];
      if (studio.profileOnly) {
        studio.ipProject.avatarApproved='';
        invalidateIpAssets(studio.ipProject,{includeScene:true});
      }
      renderIpStudio();
      return;
    }
    if (studio.profileOnly && previous!==studio.ip[key]) {
      if (['appearance','anchors','style','avoid','variation','portraitStyle'].includes(key)) {
        invalidateIpAssets(studio.ipProject,{includeScene:true});
      } else if (['name','role','bio'].includes(key)) {
        invalidateIpAssets(studio.ipProject);
      }
      syncIpProfileActions();
    }
    if (key === 'portraitStyle') {
      dialog.querySelectorAll('.ip-style-card').forEach(card => {
        card.classList.toggle('on', card.querySelector('input')?.value === input.value);
      });
    }
    if (studio.profileOnly) {
      refreshLiveIpCard();
      return;
    }
    if (studio.profileOnly && ['role','appearance','anchors','style','avoid','variation'].includes(key) && studio.avatarGrid) clearAvatarGrid();
    const gridButton=dialog.querySelector('[data-action="ip-avatar-grid"]');
    if (gridButton) gridButton.disabled=studio.busy || studio.avatarStyles.length!==avatarStyleCount || !(studio.ip.referencePhoto || (studio.ip.type==='real' ? studio.ip.image : studio.ip.appearance.trim()));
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
  if (input.dataset.filter==='topic') {
    topicQuery = input.value;
    const results = document.querySelector('#topics-results');
    if (results) results.innerHTML = renderTopicsResults({ topics: state.topics, drafts: state.drafts, columns: state.columns, tab: topicTab, query: topicQuery });
  }
  if (input.dataset.filter==='article') {
    articleQuery = input.value;
    const results = document.querySelector('#articles-results');
    if (results) results.innerHTML = renderArticlesResults(state.drafts, state.active, allTemplates(), articleFilter, { query: articleQuery, sort: articleSort });
  }
});
document.addEventListener('change',event=>{
  const input = event.target;
  if (input.dataset.studioShotUpload && input.files[0]) {
    const current=studio;
    const shot=current?.shots.find(item=>item.id===input.dataset.studioShotUpload && item.sceneType==='screenshot');
    const file=input.files[0];
    if (shot && !current.busy) {
      (async()=>{
        try {
          if (file.size>10_000_000) throw new Error('截图文件请控制在 10 MB 以内。');
          const image=await readImage(file);
          const {src}=await storeAsset(image,{draftId:current.draftId,kind:'article',name:shot.heading,shotId:shot.id});
          if (!studioIsOpen(current) || current.busy || current.dirty) return;
          shot.image=src;
          insertStudioShot(shot.id);
        } catch(error) {
          if (studioIsOpen(current)) studioMessage(error.message);
        }
      })();
    }
  }
  if (input.dataset.actionCheck === 'ip-toggle-board-avatar' && studio?.profileOnly && !studio.busy) {
    studio.boardIncludeAvatar = Boolean(input.checked);
    renderIpStudio();
    return;
  }
  if (input.hasAttribute('data-avatar-reference-choice') && studio?.profileOnly && !studio.busy) {
    studio.avatarReferenceChoice=input.value;
    renderIpStudio();
    dialog.querySelector('[data-avatar-reference-choice]')?.focus({preventScroll:true});
  }
  if (input.hasAttribute('data-ip-illustration-style') && studio?.profileOnly && !studio.busy && Object.hasOwn(illustrationStyles,input.value)) {
    studio.boardStyle=input.value;
    studio.boardDirection=studio.boardDrafts[input.value]?.direction || '';
    studio.boardMessage='';
    renderIpStudio();
    dialog.querySelector('[data-ip-illustration-style]:checked')?.focus({preventScroll:true});
  }
  if (input.hasAttribute('data-sync')) sync = input.checked;
  if (input.hasAttribute('data-wstyle-apply')) {
    applyWritingStyle(input.value);
    if (aiDrawer === 'revise') updateAiDrawerOnly();
    else render();
  }
  if (input.hasAttribute('data-column-apply')) {
    applyColumn(input.value);
    render();
  }
  if (input.hasAttribute('data-studio-picture-mode') && studio) {
    studio.ordinary=input.value==='ordinary';
    const profiles=reusableIps();
    if (!studio.ordinary && !studio.ip.profileId && profiles.length===1) {
      openIpStudio({profile:profiles[0],flow:studio.flow}).catch(error=>studioMessage(error.message));
      return;
    }
    dirtyStudio();
    renderIpStudio();
  }
  if (input.hasAttribute('data-studio-profile') && studio) {
    const profile=reusableIps().find(item=>item.id===input.value);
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
  if (input.dataset.filter==='article-sort') {
    articleSort = input.value;
    const results = document.querySelector('#articles-results');
    if (results) results.innerHTML = renderArticlesResults(state.drafts, state.active, allTemplates(), articleFilter, { query: articleQuery, sort: articleSort, justPushedId: justPushedDraftId });
  }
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
    const plainFallback = event.clipboardData?.getData('text/plain') || '';
    if (/<(?:h[1-6]|blockquote|table|img|ul|ol|strong|b)\b/i.test(html)) {
      event.preventDefault();
      const box = event.target;
      const converted = (await htmlToMarkdown(html)).trim() || plainFallback;
      if (converted) {
        box.setRangeText(converted, box.selectionStart, box.selectionEnd, 'end');
        active().aiSource = box.value;
        active().updatedAt = Date.now();
        box.dispatchEvent(new Event('input', { bubbles: true }));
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
    try {
      const src = await persistImageUrl(await readImage(file), { draftId: active().id, kind: 'upload', name: '粘贴图片' });
      insertImage(src, '粘贴图片', selection);
    }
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

installDiagnosticCopyHandler(notify);
document.addEventListener('error', event => {
  const img = event.target;
  if (img?.tagName === 'IMG' && img.hasAttribute('data-example-img')) {
    img.closest('.ip-example-media')?.classList.add('is-fallback');
  }
}, true);

dialog.addEventListener('close', () => refreshModelStatus());
attachSheetGestures({
  dialog,
  onCloseDrawer: () => {
    if (aiDrawer) actions['ai-close-drawer']();
  },
});

window.addEventListener('resize', createRafScheduler(() => {
  if (view === 'me') render();
}));

if (workspaceId) {
  state.cloudCheckpoint ??= { revision:null, pending:false };
  cloudSync = createWorkspaceSync({
    workspaceId,
    checkpoint:state.cloudCheckpoint,
    contents:() => ({
      drafts:state.drafts,
      topics:state.topics,
      customIps:state.customIps || [],
      writingStyles:state.writingStyles || [],
      columns:state.columns || [],
      templates:state.templates || [],
      favorites:state.favorites || [],
      plans:state.plans || [],
    }),
    apply:({ drafts, topics, customIps, writingStyles, columns, templates, favorites, plans }) => {
      const next = drafts.length ? drafts : [createDraft('未命名文章')];
      state.drafts = next;
      state.topics = topics;
      if (Array.isArray(customIps)) state.customIps = customIps;
      if (Array.isArray(writingStyles)) state.writingStyles = writingStyles;
      if (Array.isArray(columns)) state.columns = columns;
      if (Array.isArray(templates)) state.templates = templates;
      if (Array.isArray(favorites)) state.favorites = favorites;
      if (Array.isArray(plans)) state.plans = plans;
      if (!next.some(draft => draft.id === state.active)) state.active = next[0].id;
      aiStep = active().markdown ? 'preview' : 'write';
      selected = null;
      undo = [];
      redo = [];
      render();
    },
    persist:() => saveLocal({ immediate:true }),
    status:(message, conflict = false) => {
      cloudMessage = message;
      cloudConflict = conflict;
      showCloudStatus();
    },
  });
  cloudMessage = '正在连接云端';
  window.addEventListener('online', cloudSync.refresh);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && !dialog.open) void cloudSync.refresh();
  });
  setInterval(() => {
    if (state.cloudCheckpoint.pending && document.visibilityState === 'visible') void cloudSync.refresh();
  }, 20000);
}
render();
saveLocal({ immediate:true });
void cloudSync?.refresh();
refreshModelStatus();
if (view==='ips' && new URLSearchParams(location.search).get('demo')==='1') {
  openIpStudio({isDemo:true}).catch(error=>notify(error.message));
} else if (!state.welcomed && window.innerWidth <= 768) {
  openWelcomeModal(0);
}
