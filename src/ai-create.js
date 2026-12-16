import { renderAiLoadingBanner, renderDiagnosticErrorCard } from './ai-diagnostics.js';
import { colorsFor } from './appearance.js';
import { palettes } from './catalog.js';
import { esc, safeUrl } from './document.js';
import { confirmedIllustrationScheme, illustrationStyles } from './ip-illustration-scheme.js';
import { readinessCard } from './mobile-hub.js';
import { papers } from './paper.js';
import { button, icon } from './ui.js';
import { REVISE_DIMENSIONS } from './writing-styles.js';

const slotNames = { opening:'开篇', chapter:'章节', ending:'文末' };

const intentModes = [
  {
    id: 'preserve',
    title: '原文直接排版',
    desc: '一个字不改，自动识别主副标题、重点引用与流程图',
    needsAi: false,
  },
  {
    id: 'polish',
    title: '帮我润色优化',
    desc: '精简啰嗦表达、拆成适合手机读的短段，必要时补流程图',
    needsAi: true,
  },
  {
    id: 'expand',
    title: '按选题写全文',
    desc: '把一句想法或提纲，扩写成结构完整的公众号文章',
    needsAi: true,
  },
];

const genSteps = [
  '读懂文稿与创作意图',
  '梳理标题层级与阅读节奏',
  '绘制流程图与重点卡片',
  '套用文章版式与留白',
];

const reviseQuick = [
  '把开头缩成三句话，更快进入主题',
  '梳理文中的关键步骤，补一张清晰的流程图',
  '把长段落拆短，提炼几句加粗金句',
];

export function editableParagraphs(markdown) {
  const rawChunks = String(markdown || '').replace(/\r\n?/g, '\n').split(/\n{2,}/);
  const blocks = [];
  let i = 0;
  while (i < rawChunks.length) {
    const startIndex = i;
    let raw = rawChunks[i];
    const trimmedStart = raw.trim();
    const fenceMatch = trimmedStart.match(/^(`{3,}|~{3,})/);
    if (fenceMatch) {
      const fenceChar = fenceMatch[1][0];
      const fenceLen = fenceMatch[1].length;
      const closeRe = new RegExp(`^${fenceChar}{${fenceLen},}\\s*$`);
      const hasClosingInChunk = chunk => {
        const lines = chunk.split('\n');
        const from = chunk === raw ? 1 : 0;
        for (let k = from; k < lines.length; k++) {
          if (closeRe.test(lines[k].trim())) return true;
        }
        return false;
      };
      if (!hasClosingInChunk(raw)) {
        while (i + 1 < rawChunks.length) {
          i += 1;
          raw += '\n\n' + rawChunks[i];
          if (hasClosingInChunk(rawChunks[i])) break;
        }
      }
    }
    const trimmed = raw.trim();
    if (trimmed) {
      const isImage = /^!\[[^\]]*\]\((?:<[^>]+>|[^)]+)\)$/.test(trimmed);
      const isDiagram = /^```(?:mermaid|flowchart|graph|flow)\b/i.test(trimmed);
      const isCode = !isDiagram && /^(?:`{3,}|~{3,})/.test(trimmed);
      blocks.push({ index: startIndex, raw, trimmed, isImage, isDiagram, isCode });
    }
    i += 1;
  }
  return blocks;
}

function renderStyleDrawer({ draft, themes }) {
  const style = draft.quickStyle;
  const currentTexture = style.paperTexture || 'plain';
  const currentSize = Number(style.size) || 15;
  const currentLine = Number(style.line) || 1.75;
  const sizeChoices = [
    [14, '14 紧凑'],
    [15, '15 标准'],
    [16, '16 舒朗'],
    [17, '17 大字'],
  ];
  const lineChoices = [
    [1.6, '紧凑 1.6'],
    [1.75, '标准 1.75'],
    [2.0, '呼吸感 2.0'],
  ];
  return `<div class="drawer-body">
    <div class="drawer-group">
      <div class="drawer-group-head"><strong>整篇版式风格</strong><small>点选后上方文章即时生效</small></div>
      <div class="style-card-strip" role="radiogroup" aria-label="选择文章风格">
        ${themes.map(theme => {
          const colors = colorsFor(theme.style);
          const chosen = !style.colors && theme.id === style.theme;
          return `<button type="button" class="style-preview-card ${chosen ? 'on' : ''}" data-action="ai-pick-theme" data-value="${esc(theme.id)}" aria-pressed="${chosen}">
            <div class="style-card-sample" style="background:${colors.paper};color:${colors.ink};border-color:${colors.color}30">
              <span class="style-sample-h" style="color:${colors.color}">标题样式</span>
              <span class="style-sample-p">正文段落留白与阅读节奏</span>
              <i class="style-sample-bar" style="background:${colors.accent}"></i>
            </div>
            <div class="style-card-foot">
              <strong>${esc(theme.name)}</strong>
              <small>${esc(theme.purpose || '通用')}</small>
            </div>
          </button>`;
        }).join('')}
      </div>
    </div>
    <div class="drawer-group">
      <div class="drawer-group-head"><strong>正文字号与行距</strong><small>适配手机阅读节奏</small></div>
      <div class="paper-pill-row" role="radiogroup" aria-label="选择正文字号">
        ${sizeChoices.map(([val, label]) => `<button type="button" class="paper-pill ${currentSize === val ? 'on' : ''}" data-action="ai-pick-fontsize" data-value="${val}" aria-pressed="${currentSize === val}">${label}</button>`).join('')}
      </div>
      <div class="paper-pill-row" role="radiogroup" aria-label="选择正文行距">
        ${lineChoices.map(([val, label]) => {
          const active = Math.abs(currentLine - val) < 0.06;
          return `<button type="button" class="paper-pill ${active ? 'on' : ''}" data-action="ai-pick-lineheight" data-value="${val}" aria-pressed="${active}">${label}</button>`;
        }).join('')}
      </div>
    </div>
    <div class="drawer-group">
      <div class="drawer-group-head"><strong>纸张底纹</strong></div>
      <div class="paper-pill-row" role="radiogroup" aria-label="选择纸张底纹">
        ${papers.map(([id, label]) => `<button type="button" class="paper-pill ${currentTexture === id ? 'on' : ''}" data-action="ai-pick-paper" data-value="${esc(id)}" aria-pressed="${currentTexture === id}">${esc(label)}</button>`).join('')}
      </div>
    </div>
    <div class="drawer-foot-links">
      ${button('article-footer', '设置文末名片', { classes:'btn small' })}
      ${button('open-style-lab', '元素与配色实验室', { classes:'btn small' })}
      <a class="btn small" href="./editor" data-nav="quick">Markdown 精修 →</a>
    </div>
  </div>`;
}

function renderIllustrateDrawer({ draft, customIps, selectedIpId, busy, drawerError = null }) {
  const shots = draft.illustrationPlan?.shots || [];
  const insertedCount = shots.filter(s => s.image && draft.markdown.includes(s.image)).length;
  const ungeneratedCount = shots.filter(s => !s.image && s.sceneType!=='screenshot').length;
  const isBusy = Boolean(busy && busy.kind !== 'format');
  const selectedIp = customIps.find(item => item.id === selectedIpId);
  const scheme = confirmedIllustrationScheme(selectedIp);
  const ipCfg = draft.quickStyle?.ip;
  const brandColorsOn = Boolean(selectedIp && draft.quickStyle?.colors);
  const headerOn = Boolean(selectedIp && ipCfg && ipCfg.header !== false);
  const footerOn = Boolean(selectedIp && ipCfg && ipCfg.footerLayout && ipCfg.footerLayout !== 'none');

  return `<div class="drawer-body">
    <div class="drawer-group">
      <div class="drawer-group-head">
        <strong>1. 选谁出镜？</strong>
        <a class="text-btn" href="./ip-plaza" data-nav="ips">管理我的 IP</a>
      </div>
      <div class="ip-avatar-strip" role="radiogroup" aria-label="选择配图角色">
        ${customIps.map(ip => {
          const src = safeUrl(ip.image || '', true);
          const on = selectedIpId === ip.id;
          return `<button type="button" class="ip-avatar-card ${on ? 'on' : ''}" data-action="ai-select-ip" data-value="${esc(ip.id)}" aria-pressed="${on}">
            <div class="ip-avatar-circle">${src ? `<img src="${esc(src)}" alt="">` : `<span>${esc(ip.name.slice(0, 1))}</span>`}</div>
            <strong>${esc(ip.name)}</strong>
          </button>`;
        }).join('')}
        <button type="button" class="ip-avatar-card ${!selectedIpId ? 'on' : ''}" data-action="ai-select-ip" data-value="" aria-pressed="${!selectedIpId}">
          <div class="ip-avatar-circle plain">${icon('image', 18)}</div>
          <strong>普通配图</strong>
        </button>
        <button type="button" class="ip-avatar-card add" data-action="ai-create-ip">
          <div class="ip-avatar-circle add">${icon('plus', 18)}</div>
          <strong>30秒建IP</strong>
        </button>
      </div>
      ${selectedIp ? `<div class="ip-scheme-status">
        <span>${scheme ? '已套用配图方案 · '+esc(illustrationStyles[scheme.style].label) : '文章配图沿用头像画风'}</span>
        ${button('ip-illustration-open',scheme?.board?'查看配图画板':'设置配图画板',{value:selectedIp.id,classes:'text-btn',attrs:isBusy?'disabled':''})}
      </div>` : ''}
      ${selectedIp ? `<div class="ip-linkage-bar" aria-label="公众号品牌联动组件">
        <span class="ip-linkage-label">已联动场景：</span>
        <button type="button" class="ip-linkage-pill ${brandColorsOn ? 'on' : ''}" data-action="ai-toggle-ip-fixture" data-value="colors" aria-pressed="${brandColorsOn}">
          <i style="background:${selectedIp.colors?.color || '#311d92'}"></i><span>品牌四色</span>
        </button>
        <button type="button" class="ip-linkage-pill ${headerOn ? 'on' : ''}" data-action="ai-toggle-ip-fixture" data-value="header" aria-pressed="${headerOn}">
          <span>开篇名片</span>
        </button>
        <button type="button" class="ip-linkage-pill ${footerOn ? 'on' : ''}" data-action="ai-toggle-ip-fixture" data-value="footer" aria-pressed="${footerOn}">
          <span>文末关注卡</span>
        </button>
      </div>` : ''}
    </div>

    <div class="drawer-group">
      <div class="drawer-group-head">
        <strong>2. ${shots.length ? `将在这 ${shots.length} 处落位（已插 ${insertedCount} 张）` : scheme ? '按正文匹配配图类型' : '自动匹配「实操小剧场 / 干货指点图」'}</strong>
        ${shots.length ? button('ai-plan-shots', '重排位置', { classes:'text-btn', attrs:isBusy ? 'disabled' : '' }) : ''}
      </div>

      ${isBusy ? renderAiLoadingBanner(busy.message, '正在调用生图模型并写入云端图库，请稍候…') : ''}
      ${!isBusy && drawerError ? renderDiagnosticErrorCard(drawerError, { compact:true, action:'文章配图生成' }) : ''}

      ${shots.length ? `<div class="drawer-shot-list">
        ${shots.map(shot => {
          const placed = Boolean(shot.image && draft.markdown.includes(shot.image));
          const sceneBadge = shot.sceneLabel || slotNames[shot.kind] || '插图';
          const sceneBrief = String(shot.scene || shot.purpose || '').trim();
          return `<div class="drawer-shot-row ${placed ? 'is-placed' : ''}">
            <button type="button" class="drawer-shot-locate" data-action="ai-jump-shot" data-value="${esc(shot.id)}">
              <div class="ai-shot-thumb">${shot.image ? `<img src="${esc(shot.image)}" alt="">` : `<span>${esc(slotNames[shot.kind] || '插图')}</span>`}</div>
              <div class="ai-shot-meta">
                <strong><span class="ai-shot-badge">${esc(sceneBadge)}</span>${esc(shot.heading)}</strong>
                <small>${placed ? '✓ 已插在正文 · 点此查看' : esc(shot.placement)}</small>
              </div>
            </button>
            <div class="ai-shot-btns">
              ${shot.sceneType==='screenshot'?'':button('ai-gen-shot', busy?.shotId===shot.id ? '生成中…' : (shot.image ? '重绘' : '生图'), { value:shot.id, classes:'btn small'+(busy?.shotId===shot.id ? ' is-loading' : ''), attrs:isBusy ? 'disabled' : '' })}
              <label class="btn small ai-upload-shot">${shot.sceneType==='screenshot'?'上传真实截图':'换图'}
                <input type="file" class="sr-only" data-ai-shot-upload="${esc(shot.id)}" accept="image/png,image/jpeg,image/webp,image/gif,image/avif,image/bmp" ${isBusy ? 'disabled' : ''}>
              </label>
            </div>
            ${shot.sceneType==='screenshot' ? '' : `<details class="ai-shot-prompt-details">
              <summary>画面描述与微调</summary>
              ${sceneBrief ? `<p class="hint">${esc(sceneBrief)}</p>` : ''}
              <input type="text" class="ai-shot-note-input" data-ai-shot-note="${esc(shot.id)}" value="${esc(shot.userNote || '')}" placeholder="补充这一张的微调要求（选填，如：换成俯拍视角、色调更温暖）…" ${isBusy ? 'disabled' : ''}>
            </details>`}
          </div>`;
        }).join('')}
      </div>` : `<p class="hint">${scheme ? '按段落内容匹配配图类型，生成后插入正文。' : selectedIp ? `用「${esc(selectedIp.name)}」的形象，按段落内容匹配可解释观点的画面。` : 'AI 会阅读文章结构，挑出最需要画面的段落，生成后直接插进对应位置。'}</p>`}
    </div>

    <div class="drawer-primary-bar">
      ${!shots.length
        ? `<button type="button" class="btn primary drawer-main-btn ${isBusy ? 'is-loading' : ''}" data-action="ai-generate-all-shots" ${isBusy ? 'disabled' : ''}>
            ${isBusy ? '<span class="ai-spinner sm" aria-hidden="true"></span>' : icon('spark', 17)}<span>${isBusy ? (busy?.message || '配图生成中…') : (selectedIp ? `用「${esc(selectedIp.name)}」生成配图` : '一键规划并生成配图')}</span>
          </button>
          ${button('ai-plan-shots', '仅先看位置', { classes:'btn', attrs:isBusy ? 'disabled' : '' })}`
        : ungeneratedCount
          ? `<button type="button" class="btn primary drawer-main-btn ${isBusy ? 'is-loading' : ''}" data-action="ai-generate-all-shots" ${isBusy ? 'disabled' : ''}>
              ${isBusy ? '<span class="ai-spinner sm" aria-hidden="true"></span>' : icon('spark', 17)}<span>${isBusy ? (busy?.message || '配图生成中…') : `生成剩余 ${ungeneratedCount} 张并自动落位`}</span>
            </button>`
          : `<button type="button" class="btn primary drawer-main-btn" data-action="ai-close-drawer">
              ${icon('check', 17)}<span>全部已落位，回到文章</span>
            </button>`}
    </div>
  </div>`;
}

function renderEditDrawer({ draft, editingIndex }) {
  const blocks = editableParagraphs(draft.markdown);
  return `<div class="drawer-body">
    <div class="drawer-group-head">
      <strong>点任意段落直接改字（或直接在正文中轻触段落）</strong>
      <div class="drawer-head-links">
        ${button('ai-edit-markdown', '弹窗改全文', { classes:'text-btn' })}
        <a class="text-btn" href="./editor" data-nav="quick">MD 编辑器 →</a>
      </div>
    </div>
    <div class="para-edit-list">
      ${blocks.map(item => {
        if (item.isImage) return `<div class="para-protected"><span>🖼 已插入配图（自动保留位置）</span></div>`;
        if (item.isDiagram) return `<div class="para-protected"><span>📊 流程图组件（自动保留）</span></div>`;
        if (item.isCode) return `<div class="para-protected"><span>💻 代码块组件（自动保留）</span></div>`;
        if (editingIndex === item.index) {
          return `<div class="para-card editing" data-para-card="${item.index}">
            <textarea id="para-inline-input" rows="4">${esc(item.raw)}</textarea>
            <div class="para-card-actions">
              ${button('ai-cancel-para', '取消', { classes:'btn small' })}
              ${button('ai-save-para', '保存这一段', { value:String(item.index), classes:'btn primary small' })}
            </div>
          </div>`;
        }
        const isHeading = /^#+\s/.test(item.trimmed);
        const cleanText = item.trimmed.replace(/^#+\s+/, '');
        return `<button type="button" class="para-card ${isHeading ? 'is-heading' : ''}" data-para-card="${item.index}" data-action="ai-open-para" data-value="${item.index}">
          <span>${esc(cleanText)}</span>
          <small>修改</small>
        </button>`;
      }).join('')}
    </div>
  </div>`;
}

function renderReviseDrawer({
  draft, busy, drawerError = null, writingStyles = [], reviseCategory = 'voice', reviseDraftText = '',
}) {
  const isBusy = busy?.kind === 'format';
  const activeCat = REVISE_DIMENSIONS.find(c => c.id === reviseCategory) || REVISE_DIMENSIONS[0];
  const activeStyle = writingStyles.find(s => s.id === draft.writingStyleId);
  const hasPromptText = Boolean(reviseDraftText.trim());
  const ctaLabel = isBusy
    ? '正在调用模型调整文章…'
    : (!hasPromptText && activeStyle)
      ? `按「${activeStyle.name}」文风重写语感`
      : '按要求重新调整';

  return `<div class="drawer-body">
    <div class="drawer-group">
      <div class="revise-style-row">
        <div class="revise-style-left">
          <span class="revise-style-label">${icon('spark', 14)}<span>写作风格：</span></span>
          ${writingStyles.length
            ? `<select data-wstyle-apply aria-label="引入写作风格" ${isBusy ? 'disabled' : ''}>
                <option value="">默认标准修改（不套特定文风）</option>
                ${writingStyles.map(ws => `<option value="${esc(ws.id)}" ${draft.writingStyleId === ws.id ? 'selected' : ''}>✦ ${esc(ws.name)}</option>`).join('')}
              </select>`
            : `<span class="revise-style-default">默认标准修改</span>`}
        </div>
        <button type="button" class="text-btn" data-action="wstyle-edit" ${isBusy ? 'disabled' : ''}>
          ${writingStyles.length ? '+ 新建风格' : '+ 建专属风格库'}
        </button>
      </div>

      <div class="drawer-group-head">
        <strong>不知道怎么调？点选下方方向（支持多选组合）</strong>
        ${draft.previousMarkdown ? button('ai-undo-revise', '撤回上次修改', { glyph:'undo', classes:'text-btn' }) : ''}
      </div>

      <div class="revise-cat-tabs" role="tablist" aria-label="调稿维度分类">
        ${REVISE_DIMENSIONS.map(cat => {
          const on = cat.id === activeCat.id;
          return `<button type="button" role="tab" aria-selected="${on}" class="revise-cat-tab ${on ? 'on' : ''}" data-action="ai-revise-cat" data-value="${esc(cat.id)}" ${isBusy ? 'disabled' : ''}>${esc(cat.label)}</button>`;
        }).join('')}
      </div>

      <div class="revise-option-grid">
        ${activeCat.items.map(item => {
          const picked = reviseDraftText.includes(item.prompt);
          return `<button type="button" class="revise-option-btn ${picked ? 'on' : ''}" data-action="ai-toggle-revise-item" data-value="${esc(item.prompt)}" aria-pressed="${picked}" ${isBusy ? 'disabled' : ''}>
            <strong>${picked ? '✓ ' : '+ '}${esc(item.title)}</strong>
          </button>`;
        }).join('')}
      </div>

      <div class="revise-textarea-wrap">
        <div class="revise-textarea-head">
          <span>本次具体调整指令${activeStyle ? `（将同步套用「${esc(activeStyle.name)}」文风）` : ''}</span>
          ${hasPromptText ? `<button type="button" class="text-btn" data-action="ai-clear-revise" ${isBusy ? 'disabled' : ''}>清空已选</button>` : ''}
        </div>
        <textarea id="ai-revise-input" class="ai-instruction-input" rows="3" placeholder="${activeStyle ? `可直接点击下方按钮用「${esc(activeStyle.name)}」重写全文语感，或点选上方标签/自由补充要求…` : '点选上方任意调稿方向自动组合到这里，也可以像聊天一样自由补充…'}" ${isBusy ? 'readonly' : ''}>${esc(reviseDraftText)}</textarea>
      </div>

      ${isBusy ? `${renderAiLoadingBanner(busy.message || '正在按要求重新调整全文…', '一般需要 8–20 秒，完成后支持一键撤回')}
        <div class="revise-stream-meta">
          <small>已耗时 <span data-gen-elapsed>0s</span></small>
          ${button('ai-cancel', '取消生成', { classes:'text-btn' })}
        </div>
        <pre class="gen-stream-preview" data-stream-preview hidden></pre>` : ''}
      ${!isBusy && drawerError ? renderDiagnosticErrorCard(drawerError, { compact:true, action:'AI 改稿微调' }) : ''}
    </div>
    <div class="drawer-primary-bar">
      <button type="button" class="btn primary drawer-main-btn ${isBusy ? 'is-loading' : ''}" data-action="ai-run-revise" ${isBusy ? 'disabled' : ''}>
        ${isBusy ? '<span class="ai-spinner sm" aria-hidden="true"></span>' : icon('spark', 17)}<span>${esc(ctaLabel)}</span>
      </button>
    </div>
  </div>`;
}

function renderFinishDrawer({ draft, themes, copiedGuide }) {
  const style = draft.quickStyle;
  const currentTheme = themes.find(item => item.id === style.theme);
  const themeLabel = currentTheme?.name || (palettes.find(p => p.id === style.palette)?.name ?? '默认版式');
  const chars = draft.markdown.replace(/!\[[^\]]*\]\([^)]+\)/g, '').replace(/\s/g, '').length;
  const placedCount = (draft.illustrationPlan?.shots || []).filter(s => s.image && draft.markdown.includes(s.image)).length;

  return `<div class="drawer-body finish-drawer-body">
    <div class="finish-summary-card">
      <small>成稿已就绪</small>
      <h3>${esc(draft.title)}</h3>
      <div class="finish-stats">
        <span>${chars} 字</span>
        <span>·</span>
        <span>风格「${esc(themeLabel)}」</span>
        ${placedCount ? `<span>·</span><span>已嵌 ${placedCount} 张配图</span>` : ''}
      </div>
    </div>

    ${copiedGuide ? `<div class="paste-guide-card" role="status">
      <strong>✓ 已复制带样式全文，按这 3 步粘贴：</strong>
      <ol>
        <li><span>1</span>打开电脑「微信公众平台」或手机「订阅号助手」</li>
        <li><span>2</span>点击「发表 → 图文」，把光标放进正文区</li>
        <li><span>3</span>直接粘贴（长按粘贴或 Ctrl+V），版式与流程图完整保留</li>
      </ol>
    </div>` : ''}

    <div class="finish-actions-stack">
      <button type="button" class="btn primary finish-main-btn" data-action="ai-copy-with-guide">
        ${icon('copy', 18)}<span>${copiedGuide ? '再次复制到公众号' : '复制到公众号（最常用）'}</span>
      </button>
      <div class="finish-sub-grid">
        ${button('open-publish-view', '推送到草稿箱', { glyph:'send', classes:'btn' })}
        ${button('png', '保存高清长图', { glyph:'image', classes:'btn' })}
      </div>
      <div class="finish-more-row">
        ${button('export', '导出 HTML / Markdown 文件', { glyph:'download', classes:'text-btn' })}
      </div>
    </div>
  </div>`;
}

export function renderAiDrawerLayer({
  draft, activeDrawer = '', themes = [], customIps = [], selectedIpId = '',
  writingStyles = [], reviseCategory = 'voice', reviseDraftText = '',
  busy = null, drawerError = null, editingParaIndex = -1, copiedGuide = false, expanded = false,
}) {
  if (!activeDrawer) return '';
  const drawerTitles = {
    style: '切换排版风格与字号底纹',
    illustrate: '给文章配专属 IP 或插图',
    edit: '修改文章文字',
    revise: '多维调稿与写作风格润色',
    finish: '完成并交付公众号',
  };
  const drawerContent = activeDrawer === 'style' ? renderStyleDrawer({ draft, themes })
    : activeDrawer === 'illustrate' ? renderIllustrateDrawer({ draft, customIps, selectedIpId, busy, drawerError })
    : activeDrawer === 'edit' ? renderEditDrawer({ draft, editingIndex: editingParaIndex })
    : activeDrawer === 'revise' ? renderReviseDrawer({ draft, busy, drawerError, writingStyles, reviseCategory, reviseDraftText })
    : activeDrawer === 'finish' ? renderFinishDrawer({ draft, themes, copiedGuide })
    : '';
  return `<div class="drawer-backdrop" data-action-backdrop="ai-close-drawer"></div>
    <aside class="bottom-drawer drawer-${esc(activeDrawer)} ${expanded ? 'is-expanded' : ''}" role="dialog" aria-label="${esc(drawerTitles[activeDrawer] || '操作面板')}">
      <div class="drawer-handle" data-action="ai-close-drawer" title="上滑拉高视野，下滑关闭" aria-hidden="true"><i></i></div>
      <div class="drawer-head">
        <h3>${esc(drawerTitles[activeDrawer] || '')}</h3>
        <div class="drawer-head-btns">
          ${button('ai-toggle-drawer-expand', expanded ? '半屏' : '展开', { classes: 'text-btn drawer-expand-btn' })}
          ${button('ai-close-drawer', '', { glyph:'close', classes:'icon-btn', title:'收起面板' })}
        </div>
      </div>
      ${drawerContent}
    </aside>`;
}

export function aiCreateView({
  draft, step, source, instruction, intentMode = 'preserve', busy, genStage = 0, genError = '', genErrorDiag = null, drawerError = null,
  modelStatus, readinessExpanded = false, isOnline = false, accountBalance = null,
  themes, customIps, selectedIpId,
  activeDrawer = '', drawerExpanded = false, editingParaIndex = -1, copiedGuide = false, allDrafts = [], resumableDrafts = [],
  columns = [], writingStyles = [], reviseCategory = 'voice', reviseDraftText = '',
}) {
  // 1. Full-screen Generating State
  if (step === 'generating') {
    const hasErr = Boolean(genError || genErrorDiag);
    return `<div class="ai-generating-screen" role="status" aria-live="polite">
      <div class="gen-paper-anim ${hasErr ? 'is-paused' : ''}" aria-hidden="true">
        <div class="gen-sheet back"></div>
        <div class="gen-sheet front"><i></i><i></i><i class="short"></i></div>
      </div>
      <h2>${hasErr ? '模型调用遇到问题' : '正在为你排好这篇文章'}</h2>
      ${hasErr
        ? `<div class="gen-diag-wrap">${renderDiagnosticErrorCard(genErrorDiag || genError, { action:'AI 创作排版' })}</div>`
        : `<p class="gen-sub"><span class="ai-spinner sm" aria-hidden="true"></span> 一般需要 10–20 秒，排好后立即展示成稿 · <span data-gen-elapsed>0s</span></p>
           <pre class="gen-stream-preview" data-stream-preview hidden></pre>`}
      <ol class="gen-step-list">
        ${genSteps.map((label, idx) => {
          const stateClass = hasErr ? '' : idx < genStage ? 'done' : idx === genStage ? 'active' : '';
          return `<li class="${stateClass}">
            <span class="gen-check">${idx < genStage ? '✓' : idx + 1}</span>
            <span>${esc(label)}</span>
          </li>`;
        }).join('')}
      </ol>
      ${hasErr ? `<div class="gen-error-actions">
        ${button('ai-fallback-local', '先用本地排版看效果', { classes:'btn primary' })}
        ${button('ai-submit', '重新尝试调用模型', { classes:'btn' })}
        ${button('ai-cancel-gen', '返回修改输入', { classes:'btn quiet' })}
      </div>` : `<div class="gen-error-actions">
        ${button('ai-cancel', '取消生成', { classes:'btn quiet' })}
      </div>`}
    </div>`;
  }

  // Build home write pane
  const trimmedSource = source.trim();
  const charLen = trimmedSource.replace(/\s/g, '').length;
  const isShortTopic = charLen > 0 && charLen <= 55;
  const activeWritingStyle = writingStyles.find(ws => ws.id === draft.writingStyleId);
  const effectiveIntent = intentMode || (isShortTopic ? 'expand' : (activeWritingStyle ? 'polish' : 'preserve'));
  const hasCustomInst = Boolean(instruction.trim());
  const submitCtaLabel = effectiveIntent === 'preserve' && !hasCustomInst
    ? '免费智能排版'
    : effectiveIntent === 'expand'
      ? 'AI 按选题写全文'
      : effectiveIntent === 'polish'
        ? 'AI 润色并排版'
        : 'AI 按要求排版';
  const topicBannerHtml = draft.topicId
    ? `<div class="composer-active-voice-note" role="note">
        <strong>✦ 已从选题带入：</strong>
        <span>${esc(draft.title || '选题灵感')}</span>
        <em>（可直接修改补充，点击下方「${esc(submitCtaLabel)}」展开成稿）</em>
      </div>`
    : '';
  const recentDrafts = resumableDrafts.slice(0, 4);

  const recipeBarHtml = `<div class="composer-recipe-bar" aria-label="写作风格与栏目配方">
    <div class="composer-recipe-item">
      <div class="composer-recipe-head">
        <span>${icon('spark', 13)} 写作风格</span>
        ${writingStyles.length
          ? `<a class="text-btn" href="./columns" data-nav="columns">管理风格库 (${writingStyles.length})</a>`
          : `<button type="button" class="text-btn" data-action="wstyle-edit">+ 建专属风格库</button>`}
      </div>
      ${writingStyles.length
        ? `<select data-wstyle-apply aria-label="选择本次写作风格">
            <option value="">默认标准文风（不套特定风格）</option>
            ${writingStyles.map(ws => `<option value="${esc(ws.id)}" ${draft.writingStyleId === ws.id ? 'selected' : ''}>✦ ${esc(ws.name)}${ws.tagline ? ` · ${ws.tagline.slice(0, 14)}` : ''}</option>`).join('')}
          </select>`
        : `<button type="button" class="composer-empty-pill" data-action="wstyle-edit">
            <span>当前：默认标准改写</span><em>点此一键提炼我的文风 →</em>
          </button>`}
    </div>

    <div class="composer-recipe-item">
      <div class="composer-recipe-head">
        <span>${icon('bookmark', 13)} 栏目配方</span>
        ${columns.length
          ? `<a class="text-btn" href="./columns" data-nav="columns">管理栏目 (${columns.length})</a>`
          : `<button type="button" class="text-btn" data-action="column-edit">+ 建栏目配方</button>`}
      </div>
      ${columns.length
        ? `<select data-column-apply aria-label="选择栏目预设">
            <option value="">不限定固定栏目</option>
            ${columns.map(column => {
              const linkedWs = writingStyles.find(s => s.id === column.writingStyleId);
              return `<option value="${esc(column.id)}" ${draft.columnId === column.id ? 'selected' : ''}>${esc(column.name)}${linkedWs ? `（含文风：${linkedWs.name}）` : ''}</option>`;
            }).join('')}
          </select>`
        : `<button type="button" class="composer-empty-pill" data-action="column-edit">
            <span>未套固定栏目</span><em>打包读者+文风+IP →</em>
          </button>`}
    </div>
    ${activeWritingStyle ? `<div class="composer-active-voice-note">
      <strong>✦ 已引入文风「${esc(activeWritingStyle.name)}」：</strong>
      <span>${esc(activeWritingStyle.tagline || activeWritingStyle.voiceSummary || '写稿与润色时将严格遵守你的句段呼吸与禁用词红线')}</span>
      ${effectiveIntent === 'preserve' ? '<em>（提示：选「帮我润色优化」或「按选题写全文」即可生效此文风）</em>' : ''}
    </div>` : ''}
  </div>`;

  const writeSection = `<section class="write-home" aria-label="开始创作">
    ${readinessCard(modelStatus, readinessExpanded, { isOnline, balance: accountBalance })}

    <div class="write-greeting">
      <div>
        <h1>今天写点什么？</h1>
        <p>粘入写好的文字，或只写一句选题想法。</p>
      </div>
      <button type="button" class="sample-pill-btn" data-action="welcome-try-sample">
        ${icon('spark', 14)}<span>用示例试一下</span>
      </button>
    </div>

    ${recipeBarHtml}
    ${topicBannerHtml}

    <div class="write-paper-card">
      <label class="sr-only" for="ai-source">粘贴文案或输入选题</label>
      <textarea id="ai-source" class="write-textarea" rows="7" placeholder="写下一个想法或选题，比如「新人做公众号最容易踩的 3 个坑」。&#10;&#10;也可以直接粘贴写好的草稿。">${esc(source)}</textarea>
      <div class="write-card-bar">
        <div class="write-tools">
          ${button('ai-paste', '粘贴', { glyph:'copy', classes:'btn small' })}
          ${button('import', '导入文件', { glyph:'upload', classes:'btn small' })}
          ${trimmedSource ? button('ai-clear-source', '清空', { classes:'text-btn' }) : ''}
        </div>
        <span class="write-count">${charLen ? `${charLen} 字` : '支持文案 / 选题 / 流程'}</span>
      </div>
    </div>

    <div class="intent-panel ${trimmedSource ? 'is-visible' : 'is-collapsed'}">
      <div class="intent-head"><strong>怎么处理这段内容？</strong></div>
      <div class="intent-cards" role="radiogroup" aria-label="处理方式">
        ${intentModes.map(mode => {
          const on = effectiveIntent === mode.id;
          const recommend = mode.id === 'expand' && isShortTopic;
          const needKey = mode.needsAi && !modelStatus.textConfigured;
          return `<button type="button" class="intent-card ${on ? 'on' : ''}" data-action="ai-intent" data-value="${mode.id}" aria-pressed="${on}">
            <span class="intent-radio" aria-hidden="true"></span>
            <div class="intent-card-copy">
              <div class="intent-title-line">
                <strong>${esc(mode.title)}</strong>
                ${mode.id === 'preserve' && !isShortTopic ? '<small class="intent-badge">默认</small>' : ''}
                ${recommend ? '<small class="intent-badge seal">短选题推荐</small>' : ''}
                ${needKey ? '<small class="intent-badge muted">需连接模型</small>' : ''}
              </div>
              <p>${esc(mode.desc)}</p>
            </div>
          </button>`;
        }).join('')}
      </div>

      <label class="custom-inst-field">
        <span>或者补充一句具体要求（选填）</span>
        <input id="ai-instruction" type="text" value="${esc(instruction)}" placeholder="例如：语气轻松一点，把步骤画成流程图…">
      </label>
    </div>

    <div class="write-cta-wrap">
      <button type="button" class="btn primary write-main-cta" data-action="ai-submit">
        ${icon('spark', 18)}<span>${esc(submitCtaLabel)}</span>
      </button>
    </div>

    <div class="recent-articles">
      <div class="recent-head">
        <strong>继续写</strong>
        <a class="text-btn" href="./articles" data-nav="articles">全部 (${allDrafts.length})</a>
      </div>
      ${recentDrafts.length ? `<div class="recent-strip">
        ${recentDrafts.map(d => {
          const c = colorsFor(d.quickStyle);
          const themeName = themes.find(t => t.id === d.quickStyle.theme)?.name || '自定义版式';
          const picCount = (d.illustrationPlan?.shots || []).filter(s => s.image && d.markdown.includes(s.image)).length;
          return `<div class="recent-item">
            <button type="button" class="recent-card" data-action="open-draft" data-value="${esc(d.id)}">
              <i class="recent-bar" style="background:${c.color}"></i>
              <strong>${esc(d.title==='新文章' && d.aiSource?.trim() ? d.aiSource.trim().split('\n')[0] : d.title)}</strong>
              <small>${d.markdown.trim() ? esc(themeName)+(picCount ? ` · ${picCount}图` : '') : '写作中'}</small>
            </button>
            ${button('delete-draft', '', { glyph:'trash', value:d.id, classes:'icon-btn recent-delete', title:'删除「' + d.title + '」' })}
          </div>`;
        }).join('')}
      </div>` : '<p class="hint">开始写作后，草稿会出现在这里。</p>'}
    </div>
  </section>`;

  // Build Full-screen Result Pane + Bottom Dock + Independent Half-Screen Drawer Slot
  const shots = draft.illustrationPlan?.shots || [];
  const insertedCount = shots.filter(s => s.image && draft.markdown.includes(s.image)).length;
  const drawerLayerHtml = renderAiDrawerLayer({
    draft, activeDrawer, themes, customIps, selectedIpId, writingStyles, reviseCategory, reviseDraftText,
    busy, drawerError, editingParaIndex, copiedGuide, expanded: drawerExpanded,
  });

  const resultSection = `<section class="result-stage" aria-label="成稿预览">
    <header class="result-topbar">
      <button type="button" class="result-back-btn" data-action="ai-step" data-value="write">
        <span aria-hidden="true">←</span><span>创作输入</span>
      </button>
      <button type="button" class="result-title-btn" data-action="rename" title="点击修改文章标题">
        <strong>${esc(draft.title)}</strong>${icon('edit', 13)}
      </button>
      <div class="result-top-right">
        ${button('wechat-dark', '深色', { classes:'text-btn', title:'公众号深色阅读模拟' })}
        <a class="text-btn" href="./editor" data-nav="quick">MD精修</a>
      </div>
    </header>

    <div class="result-canvas" id="ai-preview-scroll" title="轻触任意段落可直接改字">
      <div class="paper-frame mobile result-paper" id="ai-preview"></div>
    </div>

    <nav class="result-dock" id="ai-result-dock" aria-label="成稿操作栏">
      <button type="button" class="dock-tool ${activeDrawer === 'style' ? 'on' : ''}" data-action="ai-open-drawer" data-value="style">
        ${icon('layers', 20)}<span>风格</span>
      </button>
      <button type="button" class="dock-tool ${activeDrawer === 'illustrate' ? 'on' : ''}" data-action="ai-open-drawer" data-value="illustrate">
        ${icon('image', 20)}<span data-dock-illustrate-label>配图${insertedCount ? `(${insertedCount})` : ''}</span>
      </button>
      <button type="button" class="dock-tool ${activeDrawer === 'edit' ? 'on' : ''}" data-action="ai-open-drawer" data-value="edit">
        ${icon('edit', 20)}<span>改字</span>
      </button>
      <button type="button" class="dock-tool ${activeDrawer === 'revise' ? 'on' : ''}" data-action="ai-open-drawer" data-value="revise">
        ${icon('spark', 20)}<span>再调整</span>
      </button>
      <button type="button" class="btn primary dock-finish-btn" data-action="ai-open-drawer" data-value="finish">
        <span>完成</span>
      </button>
    </nav>

    <div id="ai-drawer-slot">${drawerLayerHtml}</div>
  </section>`;

  return `<div class="ai-workbench" data-ai-step="${esc(step)}">
    <div class="ai-columns">
      ${writeSection}
      ${resultSection}
    </div>
  </div>`;
}
