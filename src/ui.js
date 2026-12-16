import { papers, paperSurface } from './paper.js';
import { cover, defaults, palettes, themes } from './catalog.js';
import { blockPart, esc, renderArticle, safeUrl, styleFor } from './document.js';
import { colorsFor, partsFor, styleParts } from './appearance.js';

const paths = {
  brand:'<path d="M6 3.5h8l4 4V20H6zM14 3.5V8h4M9 12h6M9 15.5h4"/>',
  mark:'<path d="M5 4h10l4 4v12H5zM14 4v5h5M8 13h8M8 16h6"/>',
  edit:'<path d="m15.5 5 3.5 3.5M5 19l4.4-1 10-10a2.5 2.5 0 0 0-3.5-3.5l-10 10z"/>',
  quote:'<path d="M10 6C7 7 5 9 5 13v4h5v-5H6m13-6c-3 1-5 3-5 7v4h5v-5h-4"/>',
  bullets:'<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
  ordered:'<path d="M10 6h10M10 12h10M10 18h10M4 4h2v5M4 13a2 2 0 1 1 3 2l-3 3h4"/>',
  code:'<path d="m8 7-5 5 5 5m8-10 5 5-5 5m-3-13-2 16"/>',
  table:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M3 15h18M11 5v14"/>',
  line:'<path d="M5 12h14"/>',
  quick:'<path d="M13 2 4 14h7l-1 8 10-12h-7z"/>',
  blocks:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  layers:'<path d="m12 3 9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  spark:'<path d="M12 2c0 6-4 10-10 10 6 0 10 4 10 10 0-6 4-10 10-10-6 0-10-4-10-10Z"/>',
  folder:'<path d="M3 7V5h7l2 2h9v13H3z"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',
  diagonal:'<path d="M6 18 18 6M7 6h11v11"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 4H6a2 2 0 0 0-2 2v10"/>',
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
  upload:'<path d="M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4"/>',
  link:'<path d="m10 13 4-4m-6 1-3 3a4 4 0 0 0 6 6l3-3m2-2 3-3a4 4 0 0 0-6-6l-3 3"/>',
  mobile:'<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18h2"/>',
  desktop:'<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/>',
  image:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="m4 18 5-5 3 3 4-5 5 5"/>',
  settings:'<path d="M4 6h5m4 0h7M4 12h10m4 0h2M4 18h3m4 0h9M9 4v4m5 2v4M7 16v4"/>',
  eye:'<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.5"/>',
  search:'<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 5 5"/>',
  check:'<path d="m5 12 4 4L19 6"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  heart:'<path d="M12 20 4 12a4.5 4.5 0 0 1 8-4.2 4.5 4.5 0 0 1 8 4.2z"/>',
  undo:'<path d="m8 4-5 5 5 5M3 9h11a5 5 0 0 1 0 10h-2"/>',
  trash:'<path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7"/>',
  grip:'<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" stroke-width="3"/>',
  up:'<path d="m6 15 6-6 6 6"/>',
  user:'<circle cx="12" cy="8.5" r="3.5"/><path d="M5 19.5c1.5-3.2 4-4.5 7-4.5s5.5 1.3 7 4.5"/>',
  bulb:'<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.8 10.6c.7.6 1.2 1.4 1.3 2.4h5c.1-1 .6-1.8 1.3-2.4A6 6 0 0 0 12 3Z"/>',
  send:'<path d="M21 3 10 14M21 3l-7 18-4-7-7-4 18-7Z"/>',
  coin:'<circle cx="12" cy="12" r="8.5"/><path d="M9.5 9.5h5M9.5 12.5h5M12 7.5v9"/>',
  wechat:'<path d="M9.5 4.5C5.9 4.5 3 6.9 3 9.9c0 1.7.9 3.2 2.4 4.2L4.6 17l2.9-1.5c.6.2 1.3.3 2 .3.3 0 .6 0 .9-.1-.2-.6-.4-1.2-.4-1.8 0-3 2.9-5.4 6.5-5.4.3 0 .6 0 .9.1C16.7 6.2 13.4 4.5 9.5 4.5Z"/><path d="M16.5 10.5c-3 0-5.5 2-5.5 4.5s2.5 4.5 5.5 4.5c.6 0 1.2-.1 1.7-.2l2.3 1.2-.6-2.2c1.2-.8 2.1-2 2.1-3.3 0-2.5-2.5-4.5-5.5-4.5Z"/>',
  shield:'<path d="M12 3 5 6v5.5c0 4.6 3 8.5 7 9.8 4-1.3 7-5.2 7-9.8V6l-7-3Z"/><path d="m9.2 12 2 2 3.8-4"/>',
  bookmark:'<path d="M6 4h12v17l-6-4-6 4V4Z"/>',
  palette:'<circle cx="12" cy="12" r="9"/><circle cx="8.5" cy="10" r="1.1"/><circle cx="12" cy="7.8" r="1.1"/><circle cx="15.5" cy="10" r="1.1"/><path d="M12 21a3 3 0 0 0 3-3c0-1.5-1-2.3-1-3.2 0-1 1-1.8 2.2-1.8H18a3 3 0 0 0 3-3"/>',
  refresh:'<path d="M20 11A8 8 0 0 0 6.3 6.3L4 8.5M4 4v4.5h4.5M4 13a8 8 0 0 0 13.7 4.7L20 15.5M20 20v-4.5h-4.5"/>',
};

export const icon = (name, size = 18) => '<svg aria-hidden="true" width="' + size + '" height="' + size +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">' +
  (paths[name] || '') + '</svg>';
export const button = (action, label, { glyph = '', classes = '', value = '', title = '', attrs = '' } = {}) =>
  '<button type="button" class="' + classes + '" data-action="' + action + '" data-value="' + esc(value) + '" ' +
  (title ? 'title="' + esc(title) + '" aria-label="' + esc(title) + '" ' : '') + attrs + '>' +
  (glyph ? icon(glyph, 16) : '') + (label ? '<span>' + esc(label) + '</span>' : '') + '</button>';

export const views = [
  { id:'topics', url:'topics', label:'选题', icon:'edit' },
  { id:'ai', url:'create', label:'创作', desktopLabel:'AI 创作', icon:'spark', intro:'粘入草稿或一句选题，一键变成公众号文章。' },
  { id:'articles', url:'articles', label:'文章', desktopLabel:'我的文章', desktopNav:true, nested:true,parent:'me', icon:'folder', intro:'每篇文章的排版风格与配图位置都独立固定保存。' },
  { id:'quick', url:'editor', label:'快速排版', desktopLabel:'快速排版', icon:'quick', intro:'用 Markdown 精细编辑正文与字号行距（适合电脑端深度调整）。', desktopNav:true },
  { id:'free', url:'component-editor', label:'自由排版', desktopLabel:'自由排版', icon:'blocks', intro:'组合标题、正文和配图，把样式调到每一个组件。', desktopNav:true },
  { id:'templates', url:'templates', label:'模板库', desktopLabel:'模板库', icon:'layers', intro:'挑选整篇排版主题，固定应用到当前文章。', desktopNav:true },
  { id:'me', url:'me', label:'我的', icon:'user' },
  { id:'ips', url:'ip-plaza', label:'我的 IP', icon:'user', nested:true,parent:'me' },
  { id:'columns', url:'columns', label:'栏目预设', icon:'layers', nested:true,parent:'me' },
];

export function shell(view, title, openMobile, { aiStep = 'write' } = {}) {
  const selected = views.find(item => item.id === view) || views[0];
  const editing = view === 'quick' || view === 'free';
  const isAi = view === 'ai';
  const isHub = ['topics','me','articles','ips','columns'].includes(view);
  const immersive = isAi && (aiStep === 'preview' || aiStep === 'generating');
  const pageTitle = editing ? title : (selected.desktopLabel || selected.label);
  return `<aside class="rail ${immersive ? 'mobile-hidden' : ''}">
    <a class="brand" href="./create" data-nav="ai" aria-label="赛博净弘自媒体工作台"><span class="brand-icon"><img src="/brand/jinghong-avatar.png" width="30" height="30" alt=""></span><span class="brand-name"><strong>赛博净弘自媒体<br>工作台</strong></span></a>
    <nav aria-label="主导航">${views.filter(item=>!item.nested).map(item => `<a href="./${item.url}" data-nav="${item.id}" class="${item.desktopNav ? 'desktop-nav-item' : ''}" aria-label="${item.desktopLabel || item.label}" ${item.id === (selected.parent || view) ? 'aria-current="page"' : ''}>${icon(item.icon,20)}<span class="nav-mobile-label">${item.label}</span><span class="nav-desktop-label">${item.desktopLabel || item.label}</span></a>`).join('')}</nav>
    <div class="profile" title="草稿保存在此浏览器"><span aria-hidden="true"></span><strong>本地工作区</strong></div>
  </aside>
  <main class="main ${editing?'is-editor':''} ${isAi?'is-ai':''} ${immersive?'is-immersive':''}">
    <header class="topbar ${immersive ? 'mobile-hidden' : ''}">
      <div class="crumb">
        <span class="mobile-brand-mark"><img src="/brand/jinghong-avatar.png" width="28" height="28" alt=""><strong>赛博净弘自媒体工作台</strong></span>
        <span class="desktop-crumb">${icon(selected.icon,17)}<strong>${editing ? selected.desktopLabel : (selected.desktopLabel || selected.label)}</strong>${isAi ? `<span class="topbar-draft-title" title="${esc(title)}">· ${esc(title)}</span>` : ''}</span>
      </div>
      <div class="top-actions">
        ${isAi ? button('welcome-open','指引',{classes:'btn quiet small mobile-guide-btn',title:'查看 3 步新手指引'}) : ''}
        ${editing ? '<span class="saved" id="save-status"><i></i>已保存</span>' +
          button('article-pipeline','发布流水线',{glyph:'arrow',classes:'btn quiet pipeline-control',title:'发布流水线'}) +
          button('ip-studio-current','IP 与配图',{glyph:'spark',classes:'btn quiet article-ip-control',title:'IP 与配图'}) +
          button('export','导出',{glyph:'download',classes:'btn quiet export-control',title:'导出'}) +
          button('copy','复制到公众号',{glyph:'copy',classes:'btn primary'}) :
          isAi ? '<span class="saved pc-only-inline" id="save-status"><i></i>已保存</span>' +
            button('ai-new-article','新文章',{glyph:'plus',classes:'btn small pc-only-inline'}) +
            button('copy','复制到公众号',{glyph:'copy',classes:'btn primary pc-only-inline'}) :
          view === 'templates' ? button('save-template','创建模板',{glyph:'plus',classes:'btn primary'}) : ''}
      </div>
    </header>
    <div class="workspace">
      ${isAi || isHub ? '' : `<div class="page-head ${editing?'doc-head':''}">
        <div class="page-title"><div class="title-line"><h1>${esc(pageTitle)}</h1>${editing ? button('rename','',{glyph:'edit',classes:'icon-btn rename',title:'重命名草稿'}) : ''}</div>
        ${editing?'':'<p>'+selected.intro+'</p>'}</div>
        ${editing ? `<a class="btn small mobile-back-ai" href="./create" data-nav="ai">${icon('spark',14)}<span>返回创作页</span></a>` :
          view === 'templates' ? `<div class="ip-page-actions"><a class="btn small mobile-back-ai" href="./me" data-nav="me">返回我的</a>${button('open-style-lab','组合元素样式',{glyph:'settings',classes:'btn'})}</div>` : ''}
      </div>`}
      ${editing ? `<div class="mobile-tabs" aria-label="编辑视图">${(view === 'quick' ? [['edit','Markdown'],['preview','预览'],['style','样式']] : [['edit','素材'],['preview','画布'],['style','属性']]).map(([key, label]) => button('mobile',label,{value:key,classes:openMobile === key ? 'on' : '',attrs:'aria-pressed="'+(openMobile===key)+'"'})).join('')}</div>` : ''}
      <div id="workspace-content" ${editing ? 'data-mobile="' + openMobile + '"' : ''}></div>
    </div>
  </main>`;
}

export function themeCard(theme, tiny = false) {
  const style = theme.style || styleFor(theme);
  const colors = colorsFor(style);
  if (tiny) {
    const preview = renderArticle(['## 标题'],style).querySelector('h2');
    return `<div class="theme-art theme-thumb" style="background:${colors.pale}"><div aria-hidden="true" style="background:${colors.paper};color:${colors.ink}">${preview.outerHTML}</div></div>`;
  }
  const sample = theme.custom || theme.kind==='free' ? theme.blocks || [theme.markdown] :
    ['# '+theme.headline.replaceAll('\n','')+'\n\n'+theme.deck+'。'+(theme.showPhoto?'\n\n![海岸风景]('+cover+')':'')+'\n\n## 从一个小问题出发\n\n> 把一个细节写清楚，就足够让读者进入现场。\n\n- 留下一个新的观察'];
  const preview = renderArticle(sample,style);
  return `<div class="theme-art real-theme" style="--preview-tint:${colors.pale};--preview-accent:${colors.accent}">
    <div class="theme-sheet" aria-hidden="true">${preview.outerHTML}</div></div>`;
}
function swatchStrip(colors) {
  return `<div class="palette-strip" aria-label="主题配色">${['color','accent','paper','pale','ink'].map(key=>`<i style="background:${colors[key]}"></i>`).join('')}</div>`;
}

export function ranges(items, values, action) {
  return items.map(([key, name, min, max, step, unit]) => `<label class="range-row">
    <span>${name}</span><output>${values[key]}${unit}</output>
    <input type="range" min="${min}" max="${max}" step="${step}" value="${values[key]}" data-setting="${key}" data-action="${action}">
  </label>`).join('');
}
export const coreRanges = [
  ['size','正文字号',12,24,1,' px'],['line','行间距',1.3,2.6,0.05,' 倍'],['gap','段落间距',4,32,1,' px'],
];
export const advancedRanges = [
  ['titleSize','文章标题 H1',20,44,1,' px'],['sectionSize','章节标题 H2',14,30,1,' px'],
  ['subSize','小标题 H3',12,24,1,' px'],['quoteSize','引言字号',12,24,1,' px'],
  ['padding','两侧留白',8,45,1,' px'],['spacing','字间距',0,4,0.2,' px'],
  ['tableSize','表格字号',11,20,1,' px'],['codeSize','代码字号',11,20,1,' px'],
];
function paperPicker(style) {
  const colors=colorsFor(style);
  return '<fieldset class="paper-picker"><legend>纸张背景</legend><div class="paper-options">'+papers.map(([id,label])=>{
    const swatch=paperSurface(id,colors);
    const decoration='background-color:'+swatch.backgroundColor+';background-image:'+swatch.backgroundImage+';background-size:'+swatch.backgroundSize;
    const selected=id===(style.paperTexture || 'plain');
    return '<label class="paper-option"><input type="radio" name="paper-texture" data-style-select="paperTexture" value="'+id+'" '+(selected?'checked':'')+'><span class="paper-swatch" aria-hidden="true" style="'+decoration+'"></span><span>'+label+'</span></label>';
  }).join('')+'</div></fieldset>';
}

export function styleControls(style, showThemes = true) {
  return `${showThemes ? `<section class="settings-group"><div class="section-head"><h3>排版模板</h3>${button('open-theme-lab','整篇主题',{glyph:'diagonal',classes:'text-btn'})}</div>
    <div class="theme-options">${themes.slice(0, 3).map(t => `<button type="button" aria-pressed="${t.id === style.theme}" class="theme-option ${t.id === style.theme ? 'chosen' : ''}" data-action="quick-theme" data-value="${t.id}">${themeCard(t,true)}<span>${t.name}</span></button>`).join('')}</div>
  </section>` : ''}
  <section class="settings-group"><div class="section-head"><h3>配色与样式</h3>${button('open-style-lab','打开样式库',{glyph:'diagonal',classes:'text-btn'})}</div>
    <div class="active-palette">${swatchStrip(colorsFor(style))}<span>${style.colors?'自定义配色':(palettes.find(p=>p.id===style.palette)||palettes[0]).name}</span></div>
    ${paperPicker(style)}
    <div class="section-head">${button('article-footer','配置文末',{classes:'text-btn'})}</div>
    <label class="select-row">章节标题<select data-style-select="chapter">${styleParts[1].choices.map(([value,label])=>`<option value="${value}" ${partsFor(style).chapter===value?'selected':''}>${label}</option>`).join('')}</select></label>
  </section>
  <section class="settings-group"><div class="section-head"><h3>正文排版</h3>${button('reset-style','重置',{classes:'text-btn'})}</div>
    <label class="select-row">字体<select data-style-select="font"><option value="sans" ${style.font==='sans' ? 'selected' : ''}>无衬线</option><option value="serif" ${style.font==='serif' ? 'selected' : ''}>宋体</option><option value="mono" ${style.font==='mono' ? 'selected' : ''}>等宽字体</option></select></label>
    ${ranges(coreRanges, style, 'style-range')}
    <details class="advanced"><summary>标题与阅读细节</summary>${ranges(advancedRanges, style, 'style-range')}
      <label class="select-row">首行缩进<input type="checkbox" data-style-select="indent" ${style.indent ? 'checked' : ''}></label>
    </details>
  </section>`;
}

const tool = (command, label, title, glyph = '') => button('format',label,{value:command,title,glyph,classes:'tool'});
export function quickView(device, sync, style) {
  return `<div class="editor-grid quick-grid">
  <section class="surface editor-pane mobile-edit"><div class="panel-head"><div class="panel-title">${icon('mark')}<h2>Markdown</h2></div><div class="panel-actions">${button('ai-format','AI 模式',{glyph:'spark',classes:'btn small ai-entry'})}${button('import','导入',{glyph:'upload',classes:'btn small'})}${button('send-free','转自由排版',{glyph:'arrow',classes:'text-btn compact'})}</div></div>
  <div class="toolbar" aria-label="Markdown 格式工具">
    ${tool('h1','H1','一级标题')}${tool('h2','H2','二级标题')}${tool('h3','H3','三级标题')}<i></i>
    ${tool('bold','B','加粗')}${tool('italic','I','斜体')}${tool('strike','S','删除线')}${tool('quote','','引用','quote')}<i></i>
    ${tool('list','','无序列表','bullets')}${tool('ordered','','有序列表','ordered')}${tool('code','','代码','code')}${tool('table','','表格','table')}${tool('rule','','分割线','line')}
    ${button('link','',{glyph:'link',title:'插入链接',classes:'tool'})}${button('image','',{glyph:'image',title:'插入图片',classes:'tool'})}
  </div>
  <label class="sr-only" for="markdown">Markdown 正文</label><textarea id="markdown" placeholder="粘贴原文，或直接写 Markdown…" spellcheck="false"></textarea>
  <footer class="panel-foot"><span id="word-count"></span>${button('restore-demo','载入示例',{classes:'text-btn'})}</footer></section>
  <section class="surface preview-pane mobile-preview"><div class="panel-head"><div class="panel-title">${icon('eye')}<h2>文章预览</h2></div>
    <div class="segmented" aria-label="预览设备">${[['mobile','mobile','手机'],['desktop','desktop','电脑'],['long','image','长图']].map(([key,glyph,title]) => button('device','',{glyph,title,value:key,classes:device===key ? 'on' : '',attrs:'aria-pressed="'+(device===key)+'"'})).join('')}</div></div>
    <div id="preview-scroll" class="preview-scroll"><div class="paper-frame ${device}" id="preview"></div></div>
    <footer class="panel-foot"><label class="sync"><input type="checkbox" data-sync ${sync ? 'checked' : ''}>滚动跟随</label>${device === 'long' ? button('png','下载长图',{glyph:'download',classes:'text-btn'}) : button('wechat-dark','看深色',{classes:'text-btn',title:'公众号深色预览'})}</footer>
  </section>
  <aside class="surface style-pane mobile-style"><div class="panel-head"><div class="panel-title">${icon('settings')}<h2>排版设置</h2></div>${button('save-template','存为模板',{classes:'text-btn'})}</div><div class="settings-scroll" id="style-controls">${styleControls({...defaults,...style})}</div></aside></div>`;
}

const categoryIcons = { 标题:'mark', 正文:'mark', 图文:'image', 引导:'spark', 布局:'blocks', 背景:'layers' };
export function freeView({ search, category, materialTab, block, style, count, canUndo, canRedo }) {
  const part = block && styleParts.find(part=>part.key===blockPart(block.markdown));
  return `<div class="editor-grid free-grid">
  <section class="surface materials-pane mobile-edit"><div class="panel-head"><div class="panel-title">${icon('layers')}<h2>组件素材</h2></div></div>
    <div class="materials-head"><div class="tabs">${['素材库','成品模板'].map(label => button('material-tab',label,{value:label,classes:materialTab===label?'on':''})).join('')}</div>
    <label class="search">${icon('search',16)}<input data-filter="material" type="search" value="${esc(search)}" placeholder="搜索素材或模板" aria-label="搜索素材或模板"></label>
    ${materialTab === '素材库' ? '<div class="chips">'+['全部','标题','正文','图文','引导','布局','背景'].map(value=>button('material-category',value,{value,classes:category===value?'on':''})).join('')+'</div>' : ''}</div>
    <div class="materials-scroll" id="materials"></div>
  </section>
  <section class="surface preview-pane mobile-preview"><div class="panel-head"><div class="panel-title">${icon('blocks')}<h2>文章画布</h2></div><div class="panel-actions">
    ${button('undo','',{glyph:'undo',title:'撤销',classes:'icon-btn',attrs:canUndo?'':'disabled'})}
    ${button('redo','',{glyph:'undo',title:'重做',classes:'icon-btn redo',attrs:canRedo?'':'disabled'})}
    ${button('import','导入',{glyph:'upload',classes:'btn small'})}${button('free-preview','预览',{glyph:'eye',classes:'btn small'})}</div></div>
    <div class="preview-scroll free-scroll" id="free-scroll"><div class="free-paper" id="free-paper"></div></div>
    <footer class="panel-foot"><span>${count} 个组件</span>${button('clear-free','清空画布',{classes:'text-btn'})}</footer>
  </section>
  <aside class="surface style-pane mobile-style"><div class="panel-head"><div class="panel-title">${icon('settings')}<h2>画布属性</h2></div><div class="panel-actions">${button('article-footer','文末',{classes:'text-btn'})+button('open-theme-lab','整篇主题',{classes:'text-btn'})}${button('save-template','',{glyph:'copy',classes:'icon-btn',title:'存为模板'})}</div></div>
    <div class="settings-scroll"><section class="settings-group"><div class="section-head"><h3>所选组件</h3></div>${block ? `<label class="field">组件内容<textarea id="block-editor" rows="6" spellcheck="false">${esc(block.markdown)}</textarea></label>
      <div class="block-actions">
       ${button('block-up','',{glyph:'up',title:'上移组件',classes:'btn small'})}${button('block-down','',{glyph:'down',title:'下移组件',classes:'btn small'})}
       ${button('duplicate-block','',{glyph:'copy',title:'复制组件',classes:'btn small'})}${button('remove-block','',{glyph:'trash',title:'删除组件',classes:'btn small'})}
       ${button('image','插图',{glyph:'image',classes:'btn small'})}
      </div>
      <label class="select-row">对齐方式<select data-block-select="align"><option value="">跟随整篇</option><option value="left" ${block.style?.align==='left'?'selected':''}>左对齐</option><option value="center" ${block.style?.align==='center'?'selected':''}>居中</option></select></label>
      <label class="select-row">组件样式<select data-block-select="variant"><option value="">普通</option><option value="callout" ${block.variant==='callout'?'selected':''}>主题色底卡</option></select></label>
      ${part ? `<label class="select-row">${part.label}样式<select data-block-part="${part.key}"><option value="">跟随整篇</option>${part.choices.map(([key,label])=>`<option value="${key}" ${block.style?.parts?.[part.key]===key?'selected':''}>${label}</option>`).join('')}</select></label>` : ''}
      <label class="select-row">组件字号<input type="number" min="12" max="44" data-block-select="size" value="${esc(block.style?.size || '')}" placeholder="自动"></label>
      ` : '<p class="hint">选中画布里的组件后编辑。</p>'}</section>
    <details class="settings-group free-style" ${block?'':'open'}><summary>整篇排版</summary>${styleControls(style,false)}</details></div>
  </aside></div>`;
}

export function materialCard(material) {
  return `<button type="button" class="material" data-action="add-block" data-value="${material.id}"><div class="material-art sample-${material.id}">${material.id === 'image' || material.id === 'caption' ? '<div class="sample-photo"></div>' : material.id === 'rule' ? '<hr>' : esc(material.sample)}</div><div>${icon(categoryIcons[material.category],14)}<span>${material.label}</span>${icon('plus',14)}</div></button>`;
}

export function templatePage(filter, purposes) {
  return `<section class="catalog surface template-catalog"><div class="catalog-filters">
  <div class="tabs">${[['all','全部模板'],['quick','快速模板'],['free','精致模板'],['favorite','我的收藏'],['recent','最近使用'],['custom','我创建的']].map(([key,label]) => button('template-type',label,{value:key,classes:filter.type===key?'on':''})).join('')}</div>
  <div class="catalog-tools"><label class="search">${icon('search',17)}<input data-filter="template" value="${esc(filter.query)}" type="search" placeholder="搜索模板名称" aria-label="搜索模板名称"></label>
    <select data-filter="purpose" aria-label="模板用途"><option value="">全部用途</option>${purposes.map(p=>`<option ${filter.purpose===p?'selected':''}>${p}</option>`).join('')}</select>
    <select data-filter="order" aria-label="排序"><option value="featured">推荐顺序</option><option value="recent" ${filter.order==='recent'?'selected':''}>最近添加</option><option value="name" ${filter.order==='name'?'selected':''}>名称排序</option></select>
  </div></div><div class="catalog-content" id="catalog-results"></div></section>`;
}
export function templateTile(template, fav) {
  return `<article class="catalog-card">${themeCard(template)}${button('favorite','',{glyph:'heart',value:template.id,title:fav?'取消收藏':'收藏模板',classes:'favorite '+(fav?'on':''),attrs:'aria-pressed="'+fav+'"'})}
    <div class="card-info"><small>${template.custom?'我创建的':template.kind==='quick'?'快速模板':'精致模板'} · ${esc(template.purpose)}</small><h3>${esc(template.name)}</h3>${swatchStrip(colorsFor(template.style))}
    <div class="card-actions">${button('template-preview','预览',{classes:'btn small',value:template.id})}${button('apply-template','使用模板',{glyph:'arrow',classes:'btn primary small',value:template.id})}</div></div></article>`;
}
export function ipPage(profiles, example, activeIpId = '') {
  function personalCard(profile) {
    const src = safeUrl(profile.image || '', true);
    const image = src
      ? `<img src="${esc(src)}" alt="">`
      : `<span aria-hidden="true">${esc(profile.name.slice(0, 1))}</span>`;
    const styleBadge = profile.dna?.portraitStyle || '';
    const hasViews = Boolean(profile.dna?.views);
    const selected = activeIpId === profile.id;
    return `<article class="ip-library-card ${selected ? 'is-selected' : ''}">
      <div class="ip-library-image">${image}</div>
      <div class="ip-library-info">
        <div class="ip-card-title-row">
          <h3>${esc(profile.name)}</h3>
          ${styleBadge ? `<small class="ip-badge">${esc(styleBadge)}</small>` : ''}
          ${hasViews ? `<small class="ip-badge subtle">三视图</small>` : ''}
        </div>
        <p>${esc(profile.note || profile.dna?.appearance || '已保存的个人角色设定')}</p>
      </div>
      <div class="ip-card-actions">
        ${button('ip-use-for-article', selected ? '当前在用 · 去配图' : '用于文章配图', { value:profile.id, classes:'btn primary small', glyph:'spark' })}
        ${button('ip-studio-open', '编辑', { value:profile.id, classes:'btn small', title:'编辑 · ' + profile.name })}
      </div>
    </article>`;
  }
  const demoCard = `<article class="ip-library-card is-demo">
    <div class="ip-library-image"><div class="character-art" aria-hidden="true" style="--char-x:0%;--char-y:0%;--char-bg:#e9bc59"></div></div>
    <div class="ip-library-info">
      <div class="ip-card-title-row"><h3>${esc(example.name)}</h3><small class="ip-badge">Demo</small></div>
      <p>${esc(example.note)}</p>
    </div>
    <div class="ip-card-actions">
      ${button('ip-demo', '查看示例', { value:example.id, classes:'btn small' })}
    </div>
  </article>`;

  return `<div class="ip-library">
    <section class="ip-library-section" aria-labelledby="personal-ip-heading">
      <div class="ip-library-head">
        <div>
          <h2 id="personal-ip-heading">我的专属 IP（${profiles.length}）</h2>
          <p>可以创建多个不同人设或画风的 IP，写完文章配图时一键切换选用。</p>
        </div>
      </div>
      ${profiles.length ? `<div class="ip-library-grid">${profiles.map(personalCard).join('')}
        <button type="button" class="ip-add-card" data-action="ip-studio-new">
          ${icon('plus', 20)}<strong>继续创建新 IP</strong><span>支持多账号、多栏目独立角色形象</span>
        </button>
      </div>` : `<div class="ip-library-empty">
        <div class="ip-empty-icon">${icon('user', 24)}</div>
        <h3>创建属于你自己的 IP 形象</h3>
        <p>上传一张照片或写下角色特征，AI 会生成固定形象；之后给每篇文章配图时直接选它，配图会自动插进对应章节。</p>
        ${button('ip-studio-new', '创建我的第一个 IP', { glyph:'plus', classes:'btn primary' })}
      </div>`}
    </section>
    <section class="ip-library-section" aria-labelledby="example-ip-heading">
      <div class="ip-library-head">
        <div>
          <h2 id="example-ip-heading">参考 Demo</h2>
          <p>仅保留一个完整示例，方便了解 IP 配图与固定落位效果。</p>
        </div>
      </div>
      <div class="ip-library-grid">${demoCard}</div>
    </section>
  </div>`;
}

export function empty(title, message, actions = '') {
  return `<div class="empty"><span>${icon('mark',25)}</span><h3>${esc(title)}</h3><p>${esc(message)}</p>${actions ? '<div class="empty-actions">'+actions+'</div>':''}</div>`;
}
