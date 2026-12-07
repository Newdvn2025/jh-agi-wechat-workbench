import { palettes } from './catalog.js';
import { colorRoles, colorsFor, contrast, isDarkColor, partsFor, styleParts } from './appearance.js';
import { esc, renderArticle } from './document.js';
import { button, icon, themeCard } from './ui.js';

function paletteStrip(colors) {
  return '<div class="palette-strip">'+colorRoles.map(([key,label])=>
    `<i title="${label} ${colors[key].toUpperCase()}" style="background:${colors[key]}"></i>`).join('')+'</div>';
}

function palettePanel(lab) {
  const {style, ideas, paletteFilter} = lab;
  const colors = colorsFor(style);
  const filters = [['all','全部'],['light','浅色纸面'],['dark','深色纸面']];
  if (ideas.length) filters.push(['ip','从 IP 提取']);
  const packs = [
    ...ideas.map((idea,index)=>({...idea,id:String(index),custom:true})),
    ...palettes.map(palette=>({...palette,colors:colorsFor({palette:palette.id})})),
  ].filter(p=>paletteFilter==='all' ||
    (paletteFilter==='ip' ? p.custom : isDarkColor(p.colors.paper)===(paletteFilter==='dark')));
  return `<div class="lab-palette-tools"><label>配色方案 <select data-palette-filter>${filters.map(([value,label])=>
    `<option value="${value}" ${value===paletteFilter?'selected':''}>${label}</option>`).join('')}</select></label><small>${packs.length} 套</small></div>
    <div class="lab-palettes" data-lab-scroll role="group" aria-label="可用配色">${packs.map(p=>{
      const chosen = p.custom ? colorRoles.every(([key])=>colors[key]===p.colors[key]) : !style.colors && style.palette===p.id;
      return `<button type="button" data-action="${p.custom?'lab-idea':'lab-palette'}" data-value="${p.id}" class="lab-palette ${chosen?'on':''}" aria-pressed="${chosen}" aria-label="${esc(p.name)}">${paletteStrip(p.colors)}<strong>${esc(p.name)}</strong></button>`;
    }).join('')}</div><div class="lab-colors">${colorRoles.map(([role,label])=>`<label>${label}<span><input type="color" data-lab-color="${role}" value="${colors[role]}" aria-label="${label}颜色"><input type="text" data-lab-hex="${role}" value="${colors[role].toUpperCase()}" maxlength="7" pattern="#[0-9a-fA-F]{6}" aria-label="${label} HEX"></span></label>`).join('')}</div>
    <p class="hint">正文与纸面对比度 <output id="lab-contrast">${contrast(colors.ink,colors.paper).toFixed(1)}:1</output></p>`;
}

function themePanel(lab) {
  return `<div class="lab-themes" data-lab-scroll role="group" aria-label="可用主题">${lab.templates.map(theme=>{
    const colors = colorsFor(theme.style);
    const chosen = theme.id===lab.templateId;
    return `<button type="button" class="lab-theme ${chosen?'on':''}" data-action="lab-theme" data-value="${esc(theme.id)}" aria-pressed="${chosen}">
      <div class="lab-theme-sample" aria-hidden="true">${themeCard(theme,true)}</div>
      <strong>${esc(theme.name)}</strong>${paletteStrip(colors)}
    </button>`;
  }).join('')}</div>`;
}

function partsPanel({style,category}) {
  const active = styleParts.find(part=>part.key===category) || styleParts[0];
  const colors = colorsFor(style);
  const selected = partsFor(style)[active.key];
  return `<div class="chips part-tabs">${styleParts.map(part=>button('lab-part-category',part.label,{value:part.key,classes:part.key===active.key?'on':''})).join('')}</div>
    <div class="parts-grid" data-lab-scroll role="group" aria-label="${active.label}样式">${active.choices.map(([value,label])=>{
      const recipe = {...style,parts:{...style.parts,[active.key]:value},ip:null,ending:''};
      const example = renderArticle([active.sample],recipe).querySelector(active.test).outerHTML;
      return `<button type="button" class="part-tile ${selected===value?'on':''}" aria-pressed="${selected===value}" aria-label="${label}" data-action="lab-part" data-value="${value}"><div class="part-example" aria-hidden="true" style="background:${colors.paper};color:${colors.ink}">${example}</div><span>${label}</span></button>`;
    }).join('')}</div>`;
}

function ipPanel({style,profile}) {
  return `<div class="lab-ip-preview">${profile?.image ? '<img src="'+esc(profile.image)+'" alt="当前 IP">' : ''}<div><label class="field">上传 IP 形象<input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif,image/bmp" data-ip-file></label><p class="hint">上传后从图片取色，生成三套搭配。</p></div></div>
    <label class="field">IP 名称<input type="text" maxlength="40" data-lab-ip="name" value="${esc(style.ip?.name || profile?.name || '')}" placeholder="输入品牌或角色名"></label>
    <div class="lab-toggles"><label><input type="checkbox" data-lab-ip="header" ${style.ip?.header?'checked':''}> 显示在文章开头</label><label><input type="checkbox" data-lab-ip="chapters" ${style.ip?.chapters?'checked':''}> 显示在章节标题</label></div>
    <label class="field">固定结尾<textarea rows="3" maxlength="160" data-lab-ending placeholder="例如：关注这个专栏，继续读下一篇。">${esc(style.ending || '')}</textarea></label>
    ${profile?.image ? button('save-ip-style','保存到我的 IP',{glyph:'plus',classes:'btn small'}) : ''}`;
}

export function labBody(lab) {
  const tabs = [
    ['themes','整篇主题',themePanel],['palette','配色',palettePanel],['parts','元素样式',partsPanel],['ip','IP 与结尾',ipPanel],
  ];
  const panel = tabs.find(([key])=>key===lab.tab)[2];
  return `<div class="style-lab" data-lab-tab="${lab.tab}"><div class="lab-controls"><div class="tabs lab-tabs" role="group" aria-label="样式库分类">${tabs.map(([key,label])=>button('lab-tab',label,{value:key,classes:lab.tab===key?'on':'',attrs:'aria-pressed="'+(lab.tab===key)+'"'})).join('')}</div>
    <div class="lab-content">${panel(lab)}</div></div>
    <div class="lab-preview"><div class="lab-preview-heading">${icon('eye',16)}<span>${lab.useExample?'样式示例':'文章预览'}</span>${button('lab-toggle-example',lab.useExample?'看当前稿':'看样式示例',{classes:'text-btn'})}</div>
    <div id="lab-preview-paper" class="lab-preview-paper" role="region" aria-label="文章预览" tabindex="0"></div></div></div>
    <div class="dialog-actions lab-actions">${button('lab-save-theme','保存为主题',{glyph:'plus',classes:'btn'})}
    ${button('lab-apply','应用到当前稿',{glyph:'check',classes:'btn primary'})}</div>`;
}
