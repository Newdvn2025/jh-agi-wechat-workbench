import { renderAiLoadingBanner, renderDiagnosticErrorCard } from './ai-diagnostics.js';
import { esc, safeUrl } from './document.js';
import { ipCreatorDialogBody, ipStyleExample, renderExampleThumbHtml } from './ip-card.js';
import { articleIllustrationPatterns, articleIllustrationRules, illustrationBoardPatterns, illustrationStyles } from './ip-illustration-scheme.js';
import { isIpStarFooter, ipFooters, ipHeaders } from './ip-placements.js';
import { button, icon } from './ui.js';

const shotLabels = { opening:'开篇', chapter:'章节', ending:'文末' };
const imageStyles = ['跟随 IP 风格','手绘解释图','编辑插画','纸雕拼贴','复古双色印刷','柔和 3D'];
const input = (label, key, value, { lines = 0, placeholder = '', limit = 120, namespace = 'studio' } = {}) => {
  const attrs = `data-${namespace}-field="${key}" maxlength="${limit}" placeholder="${esc(placeholder)}"`;
  return `<label class="field">${label}${lines
    ? `<textarea rows="${lines}" ${attrs}>${esc(value)}</textarea>`
    : `<input type="text" ${attrs} value="${esc(value)}">`}</label>`;
};
const selection = (label,key,value,choices) => `<label class="field">${label}<select data-studio-field="${key}">${choices.map(([id,name])=>
  `<option value="${esc(id)}" ${value===id?'selected':''}>${esc(name)}</option>`).join('')}</select></label>`;
const check = (label,key,checked,namespace='field') =>
  `<label><input type="checkbox" data-studio-${namespace}="${key}" ${checked?'checked':''}> ${label}</label>`;
const file = (label,key,active) => `<div class="studio-upload"><label class="field studio-file-field">${label}
  <input class="sr-only" type="file" aria-label="${esc(label)}" data-studio-image="${key}" accept="image/png,image/jpeg,image/webp,image/gif,image/avif,image/bmp">
  <span class="studio-file-control" aria-hidden="true">${icon('upload',14)}${active?'更换图片':'选择图片'}</span></label>
  ${active ? button('ip-studio-remove-image','移除',{value:key,classes:'text-btn'}) : ''}</div>`;

function dnaTab({ip,paletteIdeas,designPrompt,demo,profiles,busy}) {
  return `${!demo && profiles.length ? `<label class="field studio-profile">使用已有 IP<select data-studio-profile><option value="">选择 IP</option>${profiles.map(p=>`<option value="${esc(p.id)}" ${ip.profileId===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select></label>` : ''}
    <div class="studio-avatar">
    ${ip.image ? `<img src="${esc(ip.image)}" alt="IP 参考图">` : `<span aria-hidden="true">${icon('spark',27)}</span>`}
    ${file('上传原始头像','referencePhoto',ip.referencePhoto)}
  </div>
  ${paletteIdeas.length ? `<div class="studio-palettes" aria-label="参考图配色">${paletteIdeas.map((idea,index)=>`<button type="button" data-action="ip-studio-palette" data-value="${index}" class="btn small"><i style="background:${idea.colors.color}"></i><i style="background:${idea.colors.accent}"></i>${esc(idea.name)}</button>`).join('')}</div>` : ''}
  <div class="studio-pair">${input('IP 名称','name',ip.name,{limit:40,placeholder:'例如：一名整理知识的邮差'})}
  ${input('栏目一句话介绍','bio',ip.bio,{limit:100,placeholder:'例如：每周拆解一篇公众号写作实战'})}</div>
  ${input('一句话介绍','bio',ip.bio,{limit:100,placeholder:'让读者知道你持续分享什么'})}
  ${input('外观与识别锚点','appearance',ip.appearance,{lines:2,limit:280,placeholder:'轮廓、穿着、标志性物件，以及容易识别的颜色'})}
  ${input('必须保留的元素','anchors',ip.anchors,{limit:200,placeholder:'例如：斜挎包、圆脑袋、橘色短嘴'})}
  ${input('默认画风','style',ip.style,{limit:160,placeholder:'例如：细线条的编辑手绘，保留大面积留白'})}
  ${selection('头像造型','portraitStyle',ip.portraitStyle,[['编辑手绘','编辑手绘'],['柔和 3D','柔和 3D'],['像素插画','像素插画'],['纸雕拼贴','纸雕拼贴'],['复古双色印刷','复古双色印刷']])}
  ${input('避免的改动','avoid',ip.avoid,{limit:160,placeholder:'例如：不增加帽子、眼镜或其他角色'})}
  <div class="studio-prompt-actions">
    ${button('ip-studio-generate-asset','生成 IP 头像',{value:'avatar',classes:'btn small',attrs:busy||!ip.referencePhoto?'disabled':''})}
    ${button('ip-studio-generate-asset','生成全身三视图',{value:'views',classes:'btn small',attrs:busy||!ip.image?'disabled':''})}
  </div>
  ${ip.views ? `<img class="studio-result-image" src="${esc(ip.views)}" alt="角色正面、侧面与背面设定图">` : ''}
  <div class="studio-prompt-actions">${button('ip-studio-design-prompt','生成角色设定图提示词',{glyph:'spark',classes:'btn small'})}
  ${designPrompt ? button('ip-studio-copy-design','复制',{glyph:'copy',classes:'btn small'}) : ''}</div>
  ${designPrompt ? `<label class="field">角色设定图提示词<textarea rows="7" data-studio-design-prompt readonly>${esc(designPrompt)}</textarea></label>` : ''}`;
}
function placementTab({ip}) {
  return `<fieldset class="studio-group">
    <legend>文章开头</legend>
    <div class="studio-toggles">${check('显示刊头','header',ip.header)}</div>
    ${selection('刊头样式','headerLayout',ip.headerLayout,ipHeaders)}
    ${input('刊头短句','tagline',ip.tagline,{limit:80,placeholder:'例如：把写作到发布的每一步讲清楚'})}
    ${file('刊头配图（可选）','headerImage',ip.headerImage)}
  </fieldset>
  <fieldset class="studio-group">
    <legend>正文</legend>
    <div class="studio-toggles">${check('在章节标题旁显示头像','chapters',ip.chapters)}</div>
  </fieldset>
  <fieldset class="studio-group">
    <legend>文章结尾</legend>
    ${selection('文末样式','footerLayout',ip.footerLayout,[['none','不显示'],...ipFooters])}
    ${input('文末标题','footerTitle',ip.footerTitle,{limit:80,placeholder:'例如：下次继续一起做排版'})}
    ${input(isIpStarFooter(ip.footerLayout)?'星标步骤（每行一步）':'文末引导文案','cta',ip.cta,{lines:3,limit:220,placeholder:isIpStarFooter(ip.footerLayout)?'写下读者需要做的操作，一行写一步。':'说清楚为什么关注，或者写一句给读者的话。'})}
    ${file('文末配图（可选）','footerImage',ip.footerImage)}
  </fieldset>`;
}
function promptsTab(studio) {
  const {shots, slots, visualStyle, dirty, ordinary, busy} = studio;
  return `<fieldset class="studio-group studio-prompt-settings"><legend>配图方式</legend>
    <label class="field">角色来源<select data-studio-picture-mode>
      <option value="ordinary" ${ordinary?'selected':''}>普通配图 · 根据文章选场景</option>
      <option value="personal" ${ordinary?'':'selected'}>个人 IP · 保持角色一致</option>
    </select></label>
    ${!ordinary ? `<div class="studio-upload"><label class="field">使用我的 IP<select data-studio-profile><option value="">选择已有 IP</option>${studio.profiles.map(p=>'<option value="'+esc(p.id)+'" '+(studio.ip.profileId===p.id?'selected':'')+'>'+esc(p.name)+'</option>').join('')}</select></label>${button('ip-studio-create-for-article','新建 IP',{glyph:'plus',classes:'btn small'})}</div>` : ''}
    <div class="studio-toggles">${Object.entries(shotLabels).map(([id,name])=>check(name,id,slots.includes(id),'slot')).join('')}</div>
    ${!ordinary && studio.illustrationScheme
      ? '<p class="hint">使用已确认的 IP 配图方案 · '+esc(illustrationStyles[studio.illustrationScheme.style].label)+'</p>'
      : `<label class="field">这组配图的画风<select data-studio-visual-style>${imageStyles.map(name=>
        `<option ${visualStyle===name?'selected':''}>${name}</option>`).join('')}</select></label>`}
    </fieldset>
    <div class="studio-prompt-actions">${button('ip-studio-regenerate',busy?'正在生成…':'生成配图方案',{glyph:'spark',classes:'btn primary small'+(busy?' is-loading':''),attrs:busy?'disabled':''})}
    ${shots.length ? button('ip-studio-copy','复制全部',{glyph:'copy',classes:'btn small'})+button('ip-studio-download','下载清单',{glyph:'download',classes:'btn small'}) : ''}</div>
    ${busy ? renderAiLoadingBanner(studio.busyLabel || '正在调用模型处理配图…','请勿关闭窗口，完成后自动更新预览') : ''}
    ${!busy && studio.errorDiag ? renderDiagnosticErrorCard(studio.errorDiag,{compact:true,action:studio.lastAction || 'IP 工作台生图'}) : ''}
    <p class="hint studio-status" data-studio-status role="status">${dirty ? '设定或画风已调整，重新生成可更新提示词。' : shots.length ? `共 ${shots.length} 张配图，可以在预览中定位。` : '先挑需要配图的位置，再根据当前稿生成。'}</p>
    <div class="studio-shots">${shots.map((shot,index)=>`<details class="studio-shot" ${index===0?'open':''}>
      <summary><span>${shotLabels[shot.kind]}</span><strong>${esc(shot.heading || shot.placement)}</strong></summary>
      <p class="hint">${esc(shot.placement)}</p><p>${esc(shot.purpose)}</p>
      <textarea rows="7" readonly aria-label="${esc((shot.heading || shot.placement)+'提示词')}">${esc(shot.prompt)}</textarea>
      ${shot.image ? `<p class="hint">${shot.inserted?'已固定插在正文对应位置':'已保存 · 待插入正文'}</p><img class="studio-result-image" src="${esc(shot.image)}" alt="${esc(shot.purpose)}"><a class="btn small" download href="${esc(shot.image)}">下载图片</a>` : ''}
      <div class="studio-prompt-actions">
      ${!dirty && shot.sceneType==='screenshot' ? `<label class="btn small">上传真实截图
        <input class="sr-only" type="file" data-studio-shot-upload="${esc(shot.id)}" accept="image/png,image/jpeg,image/webp" ${busy?'disabled':''}></label>`
        : !dirty ? button('ip-studio-generate-shot',shot.image?'重绘并替换':'生成并插入对应位置',{value:shot.id,classes:shot.image?'btn small':'btn primary small',attrs:busy?'disabled':''}) : ''}
      ${shot.image && !shot.inserted && !studio.demo ? button('ip-studio-insert-shot','插入正文',{value:shot.id,classes:'btn small',attrs:busy?'disabled':''}) : ''}
      ${button('ip-studio-copy-shot','复制这张提示词',{value:shot.id,glyph:'copy',classes:'text-btn'})}
      ${!dirty ? button('ip-studio-jump','定位到预览',{value:shot.id,classes:'text-btn'}) : ''}</div></details>`).join('')}</div>`;
}

export function ipProfileBody(studio) {
  const step = [1, 2, 3].includes(studio.creatorStep) ? studio.creatorStep : 1;
  const hasAvatar = Boolean(studio.ip.image || studio.ip.referencePhoto);
  const activeBoard = studio.boardDrafts?.[studio.boardStyle];
  const stepsMeta = [
    { num: 1, title: '01 · 角色形象', sub: '产物：IP 主头像', done: hasAvatar && Boolean(studio.ip.name?.trim()) },
    { num: 2, title: '02 · 品牌视觉', sub: '产物：数字资产全景卡', done: step > 2 || Boolean(studio.profileId) },
    { num: 3, title: '03 · 配图画板', sub: '产物：文章配图方案', done: Boolean(activeBoard?.board) },
  ];

  return `<nav class="ip-wizard-stepper" aria-label="个人 IP 三步流程">
    ${stepsMeta.map(item => {
      const current = step === item.num;
      return `<button type="button" class="ip-wizard-step ${current ? 'is-current' : ''} ${item.done && !current ? 'is-done' : ''}"
        data-action="ip-creator-step" data-value="${item.num}" ${current ? 'aria-current="step"' : ''} ${studio.busy ? 'disabled' : ''}>
        <span class="ip-wizard-step-title">${esc(item.title)}${item.done && !current ? ' ✓' : ''}</span>
        <small class="ip-wizard-step-sub">${esc(item.sub)}</small>
      </button>`;
    }).join('')}
  </nav>${step === 3 ? ipIllustrationEditorBody(studio) : ipCreatorDialogBody(studio)}`;
}

function ipIllustrationEditorBody(studio) {
  const { ip, busy, boardStyle: style, boardDirection, boardReference, boardDrafts } = studio;
  const board = boardDrafts[style];
  const preview = safeUrl(board?.board || '', true);
  const avatarSrc = safeUrl(ip.image || ip.referencePhoto || '', true);
  const hasAvatar = Boolean(avatarSrc);
  const legacy = preview && board.rules !== articleIllustrationRules;
  const boardMode = studio.boardMode || (board?.uploadedDirect ? 'upload' : (boardReference ? 'from-reference' : 'from-avatar'));
  const includeAvatar = studio.boardIncludeAvatar !== false;
  const baseUrl = (import.meta.env?.BASE_URL || '/').replace(/\/?$/, '/');

  const stylePickerHtml = `<div class="ip-style-cards ip-style-examples three-col" role="radiogroup" aria-label="正文配图画风">
    ${Object.entries(illustrationStyles).map(([id, item]) => {
      const exSrc = item.example ? `${baseUrl}ip-style-examples/${item.example}` : ipStyleExample(ip.portraitStyle);
      return `<label class="ip-style-card ${id === style ? 'on' : ''}">
        <input type="radio" name="board-style" class="sr-only" data-ip-illustration-style value="${id}" ${id === style ? 'checked' : ''} ${busy ? 'disabled' : ''}>
        ${renderExampleThumbHtml({ src: exSrc, label: item.label, tag: 'SCHEME' })}
        <strong>${esc(item.label)}</strong>
      </label>`;
    }).join('')}
  </div>`;

  let modeControlsHtml = '';
  if (boardMode === 'upload') {
    modeControlsHtml = `<div class="ip-mode-panel">
      <div class="ip-direct-upload-card">
        <div class="ip-direct-upload-copy">
          <strong>已有设计好的 IP 配图样张、角色设定表或画板？直接上传即可</strong>
          <p class="hint">直接上传后即作为本 IP 的标准配图方案保存，无需消耗点数调用生图模型；后续写文章配图会自动参考这张图的画风与角色。</p>
        </div>
        <div class="ip-direct-upload-actions">
          <label class="btn primary small ip-upload-label ${busy ? 'is-disabled' : ''}">
            ${icon('upload', 15)}<span>${preview ? '更换已上传的 IP 配图 / 画板' : '直接上传已有 IP 配图 / 画板'}</span>
            <input class="sr-only" type="file" data-studio-image="boardDirectUpload" accept="image/png,image/jpeg,image/webp" ${busy ? 'disabled' : ''}>
          </label>
        </div>
      </div>
      <div class="ip-creator-block">
        <div class="ip-step-subhead"><strong>选择配套的正文构图规则</strong></div>
        ${stylePickerHtml}
      </div>
      <label class="field">补充画风与配图使用说明（选填）
        <textarea rows="2" maxlength="280" data-ip-board-direction ${busy ? 'disabled' : ''} placeholder="例如：保持我上传图片里的粗墨线与纯白留白，重点用橙色标注…">${esc(boardDirection)}</textarea>
      </label>
    </div>`;
  } else if (boardMode === 'from-reference') {
    const canGenFromRef = !busy && Boolean(boardReference || hasAvatar);
    modeControlsHtml = `<div class="ip-mode-panel">
      <div class="ip-creator-block">
        <div class="ip-step-subhead"><strong>1. 上传你喜欢的画风 / 构图参考图</strong></div>
        <div class="ip-ref-upload-box">
          ${boardReference
            ? `<div class="ip-board-reference">
                <img src="${esc(safeUrl(boardReference, true))}" alt="已选画风参考图">
                <div class="ip-board-ref-meta">
                  <strong>已加载参考图</strong>
                  <small>AI 将学习这张图的笔触、质感与色调</small>
                  ${button('ip-board-remove-reference', '移除参考图', { classes: 'text-btn', attrs: busy ? 'disabled' : '' })}
                </div>
              </div>`
            : `<p class="hint">上传任意一张你喜欢的插画、信息图或漫画截图，作为专属配图风格参考。</p>`}
          <label class="btn small ip-upload-label ${busy ? 'is-disabled' : ''}">
            ${icon('upload', 14)}<span>${boardReference ? '更换画风参考图' : '选择画风参考图'}</span>
            <input class="sr-only" type="file" data-studio-image="boardReference" accept="image/png,image/jpeg,image/webp" ${busy ? 'disabled' : ''}>
          </label>
        </div>
        ${hasAvatar ? `<label class="ip-check-row">
          <input type="checkbox" data-action-check="ip-toggle-board-avatar" ${includeAvatar ? 'checked' : ''} ${busy ? 'disabled' : ''}>
          <span>同时结合第 1 步「${esc(ip.name || '当前 IP')}」的头像形象出镜（取消勾选则仅按参考图风格生成通用画板）</span>
        </label>` : ''}
      </div>

      <div class="ip-creator-block">
        <div class="ip-step-subhead"><strong>2. 选择基础版式骨架与自定义要求</strong></div>
        ${stylePickerHtml}
        <label class="field">自由定制要求（选填）
          <textarea rows="2" maxlength="280" data-ip-board-direction ${busy ? 'disabled' : ''} placeholder="例如：参考上传图的复古撞色与纸纹，主角换成我的 IP 角色…">${esc(boardDirection)}</textarea>
        </label>
        <div class="ip-ai-gen-bar">
          <button type="button" class="btn primary ${busy ? 'is-loading' : ''}" data-action="ip-illustration-generate" ${canGenFromRef ? '' : 'disabled'}>
            ${busy ? '<span class="ai-spinner sm" aria-hidden="true"></span>' : icon('spark', 16)}
            <span>${busy ? (studio.busyLabel || '正在生成配图画板…') : (preview ? '按参考图重新生成画板' : '基于参考图 AI 生成画板')}</span>
          </button>
        </div>
      </div>
    </div>`;
  } else {
    modeControlsHtml = `<div class="ip-mode-panel">
      <div class="ip-avatar-anchor-pill">
        ${avatarSrc ? `<img src="${esc(avatarSrc)}" alt="">` : ''}
        <div>
          <strong>基于「${esc(ip.name || '当前 IP')}」主头像形象生成</strong>
          <small>自动锁定第 1 步的角色五官与穿搭，一次生成五类公众号高频配图样板</small>
        </div>
      </div>
      <div class="ip-creator-block">
        <div class="ip-step-subhead"><strong>1. 选择正文配图画风</strong></div>
        ${stylePickerHtml}
      </div>
      <label class="field">2. 自由调整这套画法（选填）
        <textarea rows="2" maxlength="280" data-ip-board-direction ${busy ? 'disabled' : ''} placeholder="例如：减少颜色、放大中文短标签、增加大面积呼吸留白…">${esc(boardDirection)}</textarea>
      </label>
      <div class="ip-ai-gen-bar">
        <button type="button" class="btn primary ${busy ? 'is-loading' : ''}" data-action="ip-illustration-generate" ${busy || !hasAvatar ? 'disabled' : ''}>
          ${busy ? '<span class="ai-spinner sm" aria-hidden="true"></span>' : icon('spark', 16)}
          <span>${busy ? (studio.busyLabel || '正在生成配图画板…') : (preview ? '按要求重绘配图画板' : '基于头像 AI 生成配图画板')}</span>
        </button>
      </div>
    </div>`;
  }

  return `<div class="ip-creator-sheet">
    <div class="ip-wizard-grid">
      <div class="ip-wizard-controls">
        <div class="ip-creator-block">
          <div class="ip-step-label"><span>C</span><strong>选择角色 IP 配图画板方式（支持直传 / 头像生成 / 参考图生成）</strong></div>
          <div class="ip-source-tabs three-tabs" role="tablist" aria-label="配图画板创建方式">
            <button type="button" role="tab" aria-selected="${boardMode === 'upload'}" class="${boardMode === 'upload' ? 'on' : ''}" data-action="ip-board-mode" data-value="upload" ${busy ? 'disabled' : ''}>
              已有 IP 图直传
            </button>
            <button type="button" role="tab" aria-selected="${boardMode === 'from-avatar'}" class="${boardMode === 'from-avatar' ? 'on' : ''}" data-action="ip-board-mode" data-value="from-avatar" ${busy ? 'disabled' : ''}>
              基于头像生成
            </button>
            <button type="button" role="tab" aria-selected="${boardMode === 'from-reference'}" class="${boardMode === 'from-reference' ? 'on' : ''}" data-action="ip-board-mode" data-value="from-reference" ${busy ? 'disabled' : ''}>
              基于参考图生成
            </button>
          </div>
          ${modeControlsHtml}
        </div>
      </div>

      <aside class="ip-wizard-deliverable" aria-label="第 3 步产物预览">
        <div class="ip-deliverable-card">
          <div class="ip-deliverable-head">
            <span class="ip-deliverable-eyebrow">第 3 步产物 · 正文配图方案</span>
            <em class="ip-deliverable-status ${preview ? 'is-ready' : ''}">${preview ? (board?.uploadedDirect ? '✓ 已上传专属图' : '✓ 画板已就绪') : '默认跟随头像'}</em>
          </div>

          ${busy ? renderAiLoadingBanner(studio.busyLabel || '正在绘制五类场景配图画板…', '生图约需 20–40 秒，请稍候…') : ''}
          ${!busy && (studio.boardErrorDiag || studio.errorDiag) ? renderDiagnosticErrorCard(studio.boardErrorDiag || studio.errorDiag, { compact: true, action: '生成 IP 正文配图画板' }) : ''}

          <figure class="ip-illustration-board">
            ${preview
              ? `<img class="ip-illustration-preview" src="${esc(preview)}" alt="当前确认的正文配图画板">
                 <div class="ip-board-preview-bar">
                   <span class="hint">${board?.uploadedDirect ? '已使用你直接上传的 IP 配图样板' : (legacy ? '历史画板（重绘可升级五格新规）' : '五类正文配图统一画风对照')}</span>
                   ${button('ip-board-clear', '移除画板', { classes: 'text-btn', attrs: busy ? 'disabled' : '' })}
                 </div>`
              : `<div class="ip-board-empty-state">
                   ${icon('image', 30)}
                   <strong>暂未单独设置配图画板</strong>
                   <p class="hint">你可以直接上传已有的 IP 插画，或用左侧按钮 AI 生成一张五格对照画板；若直接点击右下角保存，文章配图将默认沿用你的 IP 头像画风。</p>
                 </div>`}
            <ol class="ip-board-patterns" aria-label="正文自动匹配的配图类型">
              ${(legacy ? illustrationBoardPatterns : articleIllustrationPatterns).map(({ id, label }) =>
                '<li>' + esc(label) + (id === 'screenshot' ? ' · 真实截图' : '') + '</li>').join('')}
            </ol>
          </figure>
          ${studio.boardMessage ? `<p class="hint" role="status" data-ip-board-status>${esc(studio.boardMessage)}</p>` : ''}
        </div>
      </aside>
    </div>

    <div class="ip-profile-actions">
      <p class="hint" data-studio-feedback role="status"></p>
      ${button('ip-creator-step', '上一步 · 品牌视觉', { value: '2', classes: 'btn', attrs: busy ? 'disabled' : '' })}
      ${button('ip-illustration-confirm', preview ? '保存画板并完成 IP' : '沿用头像画风并保存 IP', {
        glyph: 'check', classes: 'btn primary', attrs: busy ? 'disabled' : '',
      })}
    </div>
  </div>`;
}

export function ipStudioBody(studio) {
  const panels = [['dna','IP 设定',dnaTab],['placements','刊头与文末',placementTab],['prompts','配图方案',promptsTab]];
  const pending=studio.shots.filter(shot=>shot.image&&!shot.inserted).length;
  const content = panels.find(([id])=>id===studio.tab)[2](studio);
  return `<div class="ip-studio-layout ${studio.previewOpen ? 'is-preview-open' : ''}">
    <div class="studio-control surface"><div class="tabs lab-tabs">${panels.map(([id,label])=>
      button('ip-studio-tab',label,{value:id,classes:studio.tab===id?'on':'',attrs:'aria-pressed="'+(studio.tab===id)+'"'})).join('')}</div>
      <div class="studio-tab-content">${content}</div></div>
    <div class="studio-preview surface"><div class="lab-preview-heading">${icon('eye',16)}<strong>${studio.demo?'排版教程演示':'当前文章'}</strong>
    <span class="studio-preview-title" title="${esc(studio.title)}">${esc(studio.title)}</span></div><div id="studio-article" class="studio-article" role="region" aria-label="文章预览" tabindex="0"></div></div>
  </div><div class="dialog-actions studio-actions"><p class="hint studio-feedback" data-studio-feedback role="status"></p>
    ${button('ip-studio-preview',studio.previewOpen ? '收起预览' : '看文章预览',{classes:'btn studio-mobile-preview',glyph:'eye'})}
    ${button('ip-studio-save','保存到我的 IP',{classes:'btn',glyph:'plus'})}
    ${!studio.demo ? button('asset-library','本地配图库',{value:'studio',classes:'btn'}) : ''}
    ${studio.demo ? button('ip-demo-open','创建演示草稿',{classes:'btn primary',glyph:'arrow'}) :
      studio.flow
        ? button('ip-studio-continue',pending?'插入 '+pending+' 张图并设置文末':'下一步 · 设置文末',{classes:'btn primary',glyph:'arrow',attrs:studio.busy?'disabled':''})
        : button('ip-studio-apply',pending?'保存并插入 '+pending+' 张配图':'应用到当前稿',{classes:'btn primary',glyph:'check',attrs:studio.busy?'disabled':''})}
  </div>`;
}
