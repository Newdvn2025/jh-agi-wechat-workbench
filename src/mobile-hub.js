import { colorsFor } from './appearance.js';
import { pageHeader } from './app-shell.js';
import { esc, safeUrl } from './document.js';
import { renderIpPanoramaHtml } from './ip-card.js';
import { confirmedIllustrationScheme } from './ip-illustration-scheme.js';
import { button, empty, icon } from './ui.js';

const onboardingSlides = [
  {
    step: '01 / 03',
    title: '一个想法，或者一个选题，\n一键变成公众号文章',
    desc: '写下你想聊的内容，由 AI 展开成文，自动排好标题、引用和段落。',
    visual: `<div class="ob-visual ob-compare">
      <div class="ob-before"><small>选题</small><p>新人做公众号最容易踩的 3 个坑</p></div>
      <div class="ob-arrow" aria-hidden="true">→</div>
      <div class="ob-after"><small>转化后 · 文章成稿</small><h4>新人做号避坑指南</h4><span class="ob-h2">01 · 先把标题写短</span><p>一段只讲一件事，留出呼吸感。</p><blockquote>好排版是让读者忘了排版。</blockquote></div>
    </div>`,
  },
  {
    step: '02 / 03',
    title: '文字里的步骤与逻辑，\n自动画成清晰流程图',
    desc: '无论是「选题 → 写稿 → 发布」还是复杂分支，都会自动绘成适配手机屏幕的高清流程图，复制到公众号不走样。',
    visual: `<div class="ob-visual ob-flow">
      <div class="ob-flow-node"><span>1</span>粘入文案或一句选题</div>
      <div class="ob-flow-line">↓</div>
      <div class="ob-flow-node"><span>2</span>选择「直接排版」或「AI 润色」</div>
      <div class="ob-flow-line">↓</div>
      <div class="ob-flow-node accent"><span>3</span>自动生成成稿与流程图</div>
    </div>`,
  },
  {
    step: '03 / 03',
    title: '用你自己的专属 IP 配图，\n自动落进对应段落',
    desc: '创建真人或虚拟 IP，选定主形象后，开篇、章节和文末的配图都可以沿用同一个角色。',
    visual: `<div class="ob-visual ob-ip">
      <div class="ob-ip-badge"><div class="character-art" style="--char-x:0%;--char-y:0%;--char-bg:#e9bc59"></div><div><strong>你的专属 IP 形象</strong><small>可创建多个不同栏目人设</small></div></div>
      <div class="ob-ip-slots">
        <span>✓ 开篇导语后自动落位</span>
        <span>✓ 重点章节段后自动落位</span>
        <span>✓ 排版与配图随文章固定保存</span>
      </div>
    </div>`,
  },
];

export function welcomeModalBody(slideIndex = 0) {
  const idx = Math.max(0, Math.min(onboardingSlides.length - 1, slideIndex));
  const slide = onboardingSlides[idx];
  const isLast = idx === onboardingSlides.length - 1;
  return `<div class="ob-sheet" data-ob-index="${idx}">
    <div class="ob-top">
      <span class="ob-step">${slide.step}</span>
      <button type="button" class="text-btn" data-action="welcome-dismiss">跳过</button>
    </div>
    ${slide.visual}
    <div class="ob-copy">
      <h2>${esc(slide.title).replace('\n', '<br>')}</h2>
      <p>${esc(slide.desc)}</p>
    </div>
    <div class="ob-dots" role="tablist" aria-label="引导页码">
      ${onboardingSlides.map((_, i) => `<button type="button" role="tab" aria-label="第 ${i + 1} 页" aria-selected="${i === idx}" class="${i === idx ? 'on' : ''}" data-action="welcome-slide" data-value="${i}"></button>`).join('')}
    </div>
    <div class="ob-actions">
      ${isLast
        ? `<button type="button" class="btn primary ob-main-btn" data-action="welcome-try-sample">${icon('spark', 17)}<span>用示例体验完整效果（10秒）</span></button>
           <button type="button" class="btn quiet ob-sub-btn" data-action="welcome-dismiss">直接开始写我的文章</button>`
        : `<button type="button" class="btn primary ob-main-btn" data-action="welcome-slide" data-value="${idx + 1}"><span>下一页</span>${icon('arrow', 16)}</button>
           <button type="button" class="btn quiet ob-sub-btn" data-action="welcome-try-sample">直接拿示例试一下</button>`}
    </div>
  </div>`;
}

export function readinessCard(modelStatus, expanded = false, { isOnline = false, balance = null } = {}) {
  const aiReady = isOnline ? true : (modelStatus.textConfigured && modelStatus.imageConfigured);
  const wechatReady = Boolean(modelStatus.wechatConfigured);
  const textByok = Boolean(modelStatus.textByok);
  const imageByok = Boolean(modelStatus.imageByok);
  const anyByok = textByok || imageByok;
  const pointsText = isOnline && typeof balance === 'number' ? ` · ${balance}点` : '';
  const onlineAiCompactLabel = textByok && imageByok
    ? '自有 API Key · 免扣点'
    : textByok
      ? `文本自有 Key · 生图扣点${pointsText}`
      : imageByok
        ? `生图自有 Key · 文本扣点${pointsText}`
        : `托管 AI 创作${pointsText}`;

  if (!expanded) {
    return `<div class="ready-compact-card">
      <div class="ready-compact-tags">
        <span><i class="status-dot ok"></i>排版与流程图</span>
        <span><i class="status-dot ${aiReady ? 'ok' : ''}"></i>${isOnline ? onlineAiCompactLabel : `AI 写稿与配图${aiReady ? '' : ' · 待连'}`}</span>
        <span><i class="status-dot ${wechatReady ? 'ok' : ''}"></i>公众号草稿箱${wechatReady ? ' · 已连' : ' · 可选'}</span>
      </div>
      ${isOnline
        ? anyByok
          ? `<a class="ready-connect-link" href="./models" data-nav="models">自有 Key / 点数 →</a>`
          : `<a class="ready-connect-link" href="./credits" data-nav="credits">${typeof balance === 'number' && balance < 10 ? '去充值 →' : '点数与渠道 →'}</a>`
        : aiReady
          ? `<button type="button" class="text-btn" data-action="toggle-readiness">详情</button>`
          : `<button type="button" class="ready-connect-link" data-action="toggle-readiness">准备说明 →</button>`}
    </div>`;
  }

  if (isOnline) {
    const balanceLabel = typeof balance === 'number' ? balance : '—';
    const onlineAiDetail = textByok && imageByok
      ? '文本与生图均已启用自有 API Key，调用免扣平台点数'
      : textByok
        ? `文本走自有 API Key（免扣点）；生图走平台预置模型（当前可用 ${balanceLabel} 点 · 55 点/张）`
        : imageByok
          ? `生图走自有 API Key（免扣点）；文本走平台预置模型（当前可用 ${balanceLabel} 点 · 5 点/次）`
          : `当前走平台预置模型，可用 ${balanceLabel} 点（写稿 5 点/次 · 生图 55 点/张）；也可配置自有 Key 免扣点`;
    return `<section class="readiness-card" aria-label="工作区能力状态">
      <div class="readiness-head">
        <div>
          <strong>线上托管工作区 · 能力状态</strong>
          <p>排版与流程图永久免费；支持自有 API Key（免扣点）与平台预置模型点数双模式切换。</p>
        </div>
        <button type="button" class="text-btn" data-action="toggle-readiness">收起</button>
      </div>
      <div class="readiness-list">
        <div class="readiness-item">
          <i class="status-dot ok"></i>
          <div><strong>智能排版与流程图绘制</strong><small>粘入文字即可自动识别标题、引用与流程图（0 点免费）</small></div>
          <span class="ready-state ok">免费可用</span>
        </div>
        <div class="readiness-item">
          <i class="status-dot ok"></i>
          <div><strong>${anyByok ? '自有 API Key / 托管 AI 创作' : '托管 AI 写稿 / 润色 / 专属 IP 配图'}</strong><small>${onlineAiDetail}</small></div>
          ${anyByok
            ? '<a class="btn small" href="./models" data-nav="models">管理自有 Key</a>'
            : '<a class="btn small" href="./credits" data-nav="credits">兑换点数</a>'}
        </div>
        <div class="readiness-item">
          <i class="status-dot ${wechatReady ? 'ok' : ''}"></i>
          <div><strong>直推微信公众号草稿箱</strong><small>${wechatReady ? '已连接公众号开发者凭据' : '可选绑定；未绑定也可一键复制富文本粘贴'}</small></div>
          <a class="btn small" href="./wechat" data-nav="wechat">${wechatReady ? '连接设置' : '去绑定'}</a>
        </div>
      </div>
    </section>`;
  }

  return `<section class="readiness-card" aria-label="使用前准备检查">
    <div class="readiness-head">
      <div>
        <strong>开始前 · 能力准备清单</strong>
        <p>不配置也能直接排版；连上模型即可解锁 AI 写稿与专属配图。</p>
      </div>
      <button type="button" class="text-btn" data-action="toggle-readiness">收起</button>
    </div>
    <div class="readiness-list">
      <div class="readiness-item">
        <i class="status-dot ok"></i>
        <div><strong>智能排版与流程图绘制</strong><small>粘入文字即可自动识别标题、引用与流程图</small></div>
        <span class="ready-state ok">随时可用</span>
      </div>
      <div class="readiness-item">
        <i class="status-dot ${modelStatus.textConfigured ? 'ok' : ''}"></i>
        <div><strong>AI 润色改稿 / 一句选题写全文</strong><small>${modelStatus.textConfigured ? '已连接 ' + esc(modelStatus.textModel || '文字模型') : '需要配置 AI 模型 API Key（支持 DeepSeek / 火山 / 阿里云 / 腾讯云 / Gemini）'}</small></div>
        ${modelStatus.textConfigured
          ? '<span class="ready-state ok">已连接</span>'
          : '<a class="btn small" href="./models" data-nav="models">去连接</a>'}
      </div>
      <div class="readiness-item">
        <i class="status-dot ${modelStatus.imageConfigured ? 'ok' : ''}"></i>
        <div><strong>AI 个人 IP 与章节自动配图</strong><small>${modelStatus.imageConfigured ? '生图模型已就绪，配完自动落位' : '配置生图模型 API Key 后即可一键生成并自动落位'}</small></div>
        ${modelStatus.imageConfigured
          ? '<span class="ready-state ok">已连接</span>'
          : '<a class="btn small" href="./models" data-nav="models">去连接</a>'}
      </div>
      <div class="readiness-item">
        <i class="status-dot ${wechatReady ? 'ok' : ''}"></i>
        <div><strong>直接推送到公众号草稿箱</strong><small>${wechatReady ? '已连接公众号凭据' : '可选；不连接也可一键复制到公众号粘贴'}</small></div>
        <a class="text-btn" href="./wechat" data-nav="wechat">${wechatReady ? '已连接' : '可选配置'}</a>
      </div>
    </div>
  </section>`;
}

function plainExcerpt(markdown) {
  return String(markdown || '')
    .replace(/^#+\s+.+$/gm, '')
    .replace(/```[\s\S]*?```/g, ' [流程图] ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/[#>*`~_\-\[\]()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 68) || '暂无正文内容';
}

export const articleStages = {
  writing:'写作中', ready:'待推送', pushed:'已推送', published:'已发布',
};

export function articleStage(draft) {
  if (draft.publishedAt) return 'published';
  if (draft.publication?.receipt?.mediaId && !draft.publication.receipt.uncertain) return 'pushed';
  return draft.readyAt || draft.flowStep==='publish' ? 'ready' : 'writing';
}

export function renderArticlesResults(drafts, activeId, allTemplates, filter = 'all', { query = '', sort = 'recent', justPushedId = '' } = {}) {
  const q = query.trim().toLowerCase();
  const visible = drafts
    .filter(d => filter === 'all' || articleStage(d) === filter)
    .filter(d => !q || `${d.title} ${d.markdown || ''}`.toLowerCase().includes(q))
    .slice()
    .sort((a, b) => {
      if (justPushedId) {
        if (a.id === justPushedId) return -1;
        if (b.id === justPushedId) return 1;
      }
      if (sort === 'words') {
        const lenA = a.markdown.replace(/!\[[^\]]*\]\([^)]+\)/g, '').replace(/\s/g, '').length;
        const lenB = b.markdown.replace(/!\[[^\]]*\]\([^)]+\)/g, '').replace(/\s/g, '').length;
        return lenB - lenA;
      }
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });

  const cards = visible.map(d => {
    const stage = articleStage(d);
    const style = d.mode === 'free' ? d.freeStyle : d.quickStyle;
    const colors = colorsFor(style);
    const themeName = allTemplates.find(t => t.id === style.theme)?.name || '自定义风格';
    const shots = d.illustrationPlan?.shots || [];
    const placed = shots.filter(s => s.image && (d.markdown.includes(s.image) || d.blocks.some(b => b.markdown.includes(s.image)))).length;
    const ipName = d.illustrationPlan?.ipName || style.ip?.name || '';
    const chars = d.markdown.replace(/!\[[^\]]*\]\([^)]+\)/g, '').replace(/\s/g, '').length;
    const isCurrent = d.id === activeId;
    const isJustPushed = Boolean(justPushedId && d.id === justPushedId);
    const pushedTime = d.lastPushedAt ? new Date(d.lastPushedAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) : '';
    return `<article class="article-card ${isCurrent ? 'is-current' : ''} ${isJustPushed ? 'is-just-pushed' : ''}">
      <div class="article-card-bar" style="background:linear-gradient(90deg, ${colors.color} 0%, ${colors.accent} 100%)"></div>
      <div class="article-card-body" data-action-card="open-draft" data-value="${esc(d.id)}">
        <div class="article-card-top">
          <h3>${esc(d.title)}${isJustPushed ? ' <small class="pushed-fresh-pill">✓ 刚刚推送成功</small>' : (isCurrent ? ' <small class="current-pill">当前活动</small>' : '')}</h3>
          <span class="ip-badge stage-${stage}">${articleStages[stage]}</span>
        </div>
        <p class="article-card-excerpt">${esc(plainExcerpt(d.markdown))}</p>
        <div class="article-card-meta">
          <span><i class="ai-dot" style="background:${colors.color}"></i>${esc(themeName)}</span>
          <span>${chars} 字</span>
          ${ipName ? `<span>IP · ${esc(ipName)}</span>` : ''}
          ${placed ? `<span class="placed-tag">已嵌 ${placed} 图</span>` : ''}
          ${stage === 'pushed' && pushedTime ? `<span>草稿箱已就绪 · ${esc(pushedTime)}</span>` : ''}
        </div>
      </div>
      <div class="article-card-foot">
        <div class="article-card-main-btns">
          ${button('open-draft', stage === 'writing' ? '继续写稿' : '打开编辑', { value: d.id, classes: isCurrent ? 'btn primary small' : 'btn small' })}
          ${stage === 'writing' && (d.markdown.trim() || d.blocks.some(block => block.markdown.trim())) ? button('article-ready', '设为待推送', { value: d.id, classes: 'btn small' }) : ''}
          ${stage === 'ready' ? button('article-push', '去推送草稿箱', { value: d.id, glyph: 'send', classes: 'btn primary small' }) : ''}
          ${stage === 'pushed' ? button('article-mark-published', '标记已发布', { value: d.id, classes: isJustPushed ? 'btn primary small' : 'btn small' }) : ''}
          ${stage === 'published' && safeUrl(d.publishedUrl || '') ? `<a class="btn small" href="${esc(safeUrl(d.publishedUrl))}" target="_blank" rel="noopener noreferrer">查看原文 ↗</a>` : ''}
        </div>
        ${button('delete-draft', '', { glyph: 'trash', value: d.id, classes: 'icon-btn', title: '删除「' + d.title + '」' })}
      </div>
    </article>`;
  }).join('');

  return cards
    ? `<div class="articles-grid">${cards}</div>`
    : empty(
        q ? '没有匹配的文章' : '这个状态下还没有文章',
        q ? '试试更短的关键词，或切换到「全部」状态查看。' : '点击右上角「新建文章」或从选题灵感一键展开写稿。',
        button('new-draft', '新建第一篇文章', { glyph: 'plus', classes: 'btn primary small' })
      );
}

export function articlesPage(drafts, activeId, allTemplates, filter = 'all', { query = '', sort = 'recent', justPushedId = '' } = {}) {
  const stageCounts = { all: drafts.length, writing: 0, ready: 0, pushed: 0, published: 0 };
  for (const d of drafts) {
    const st = articleStage(d);
    if (stageCounts[st] !== undefined) stageCounts[st] += 1;
  }
  const justPushedDraft = justPushedId ? drafts.find(d => d.id === justPushedId) : null;

  return `<div class="articles-hub hub-page">
    ${pageHeader({
      eyebrow: '02 / 稿件交付',
      title: '我的文章',
      intro: '按全生命周期管理草稿，每篇文章的排版主题、流程图与已固定配图均独立保存。',
      actions: button('new-draft', '新建文章', { glyph: 'plus', classes: 'btn primary' }),
    })}

    ${justPushedDraft ? `<div class="pushed-success-banner" role="status">
      <div class="pushed-success-copy">
        <strong>✓ 《${esc(justPushedDraft.title)}》已成功推送至微信公众号草稿箱！</strong>
        <small>你可以前往微信公众平台后台预览并群发，发布后可在下方卡片点击「标记已发布」。</small>
      </div>
      <button type="button" class="text-btn" data-action="dismiss-pushed-banner">知道了</button>
    </div>` : ''}

    <div class="wb-filter-toolbar">
      <div class="hub-tabs" aria-label="文章状态">
        ${Object.entries({ all: '全部', ...articleStages }).map(([id, label]) =>
          button('article-filter', `${label} (${stageCounts[id] ?? 0})`, {
            value: id,
            classes: filter === id ? 'on' : '',
            attrs: 'aria-pressed="' + (filter === id) + '"',
          })
        ).join('')}
      </div>
      <div class="wb-toolbar-right">
        <label class="search wb-toolbar-search">
          ${icon('search', 16)}
          <input type="search" data-filter="article" value="${esc(query)}" placeholder="搜索标题或正文…" aria-label="搜索文章">
        </label>
        <select data-filter="article-sort" aria-label="文章排序">
          <option value="recent" ${sort === 'recent' ? 'selected' : ''}>按最近修改</option>
          <option value="words" ${sort === 'words' ? 'selected' : ''}>按字数最多</option>
        </select>
      </div>
    </div>

    <div id="articles-results">${renderArticlesResults(drafts, activeId, allTemplates, filter, { query, sort, justPushedId })}</div>
  </div>`;
}

export function columnsPage({ columns = [], templates = [], customIps = [], activeColumnId = '' }) {
  const cards = columns.map(col => {
    const tpl = templates.find(t => t.id === col.themeId);
    const ip = customIps.find(i => i.id === col.ipId);
    const ipAvatar = ip ? safeUrl(ip.image || '', true) : '';
    const isApplied = activeColumnId && activeColumnId === col.id;
    return `<article class="wb-card column-recipe-card ${isApplied ? 'is-current' : ''}">
      <div class="column-card-head">
        <div>
          <h3>${esc(col.name)}</h3>
          ${col.audience ? `<p class="column-audience">读者：${esc(col.audience)}</p>` : '<p class="column-audience muted">未限定目标读者</p>'}
        </div>
        <div class="topic-card-tools">
          ${button('column-edit', '', { glyph: 'edit', value: col.id, classes: 'icon-btn', title: '编辑栏目：' + col.name })}
          ${button('column-delete', '', { glyph: 'trash', value: col.id, classes: 'icon-btn', title: '删除栏目：' + col.name })}
        </div>
      </div>

      ${col.structure ? `<div class="column-structure-box"><small>写作结构要求</small><p>${esc(col.structure)}</p></div>` : ''}

      <div class="column-bindings">
        <span class="column-bind-chip">
          ${icon('palette', 13)}
          <span>版式：${esc(tpl ? tpl.name : '沿用当前')}</span>
        </span>
        <span class="column-bind-chip">
          ${ipAvatar ? `<img src="${esc(ipAvatar)}" alt="">` : icon('user', 13)}
          <span>IP：${esc(ip ? ip.name : '不绑定固定角色')}</span>
        </span>
      </div>

      ${col.ending ? `<p class="column-ending-preview">文末引导：「${esc(col.ending)}」</p>` : ''}

      <div class="column-card-foot">
        ${button('column-start-draft', '用此栏目写新文章', { value: col.id, glyph: 'spark', classes: 'btn primary small' })}
        ${button('column-apply-current', isApplied ? '已套用当前稿' : '套用到当前稿', { value: col.id, classes: 'btn small' })}
      </div>
    </article>`;
  }).join('');

  return `<section class="hub-page columns-hub">
    ${pageHeader({
      eyebrow: '03 / 品牌资产',
      title: '栏目预设',
      intro: '为固定系列专栏保存一套「读者定位 + 写作结构 + 排版模板 + 默认 IP + 文末引导」，写新稿时一键套用。',
      backNav: 'me',
      backLabel: '返回我的',
      actions: button('column-edit', '新建栏目配方', { glyph: 'plus', classes: 'btn primary' }),
    })}

    ${cards
      ? `<div class="columns-grid">${cards}</div>`
      : empty(
          '还没有创建栏目预设',
          '比如建立「AI 工具实测」「每周复盘手记」等固定栏目，写稿时无需每次重复挑模板和选 IP。',
          button('column-edit', '创建第一个栏目预设', { glyph: 'plus', classes: 'btn primary small' })
        )}
  </section>`;
}

export function ipHubPage({ profiles, example, activeIpId = '' }) {
  function showcaseCard(profile) {
    const selected = activeIpId === profile.id;
    const scheme = confirmedIllustrationScheme(profile);
    return `<article class="ip-showcase-card ${selected ? 'is-selected' : ''}">
      ${renderIpPanoramaHtml(profile)}
      <div class="ip-showcase-actions">
        ${button('ip-use-for-article', selected ? '当前文章使用中 · 去配图' : '套用到当前文章', { value: profile.id, classes: 'btn primary small ip-use-main-btn', glyph: 'spark' })}
        <div class="ip-showcase-sub-actions">
          ${button('ip-illustration-open', scheme?.board ? '配图画板 ✓' : '配图画板', { value: profile.id, classes: 'btn small', glyph: 'image' })}
          ${button('ip-studio-open', '编辑 / 换色', { value: profile.id, classes: 'btn small', glyph: 'edit' })}
          ${button('ip-export-card', '存资产卡', { value: profile.id, classes: 'btn small', glyph: 'download' })}
        </div>
      </div>
    </article>`;
  }

  return `<div class="me-hub hub-page">
    ${pageHeader({
      eyebrow: '03 / 品牌资产',
      title: '我的 IP',
      intro: '传一张图或写一句角色描述，选画风、定标准色卡，自动生成个人 IP 数字资产全景卡并联动公众号全套排版与配图。',
      backNav: 'me',
      backLabel: '返回我的',
      actions: button('ip-studio-new', '新建 IP', { glyph: 'plus', classes: 'btn primary' }),
    })}

    <section class="hub-section" aria-labelledby="personal-ip-heading">
      <div class="hub-section-head">
        <h2 id="personal-ip-heading">我的专属 IP 资产卡（${profiles.length}）</h2>
        <small>套用到当前文章时会自动带入品牌标准四色、开篇/文末名片与已确认的配图方案。</small>
      </div>
      ${profiles.length ? `<div class="ip-showcase-list">
        ${profiles.map(showcaseCard).join('')}
      </div>` : `<div class="ip-empty-hero wb-card">
        <div class="ip-empty-art"><div class="character-art" style="--char-x:0%;--char-y:0%;--char-bg:#e9bc59"></div></div>
        <h3>30 秒生成你的个人 IP 数字资产全景卡</h3>
        <p>用参考图或文字建立角色，保存资产卡后为它设置文章画风和配图样图。</p>
        <div class="ip-empty-btns">
          ${button('ip-studio-new', '创建我的第一个 IP', { glyph: 'plus', classes: 'btn primary' })}
          ${button('ip-demo', '先看官方示例效果', { value: example.id, classes: 'btn' })}
        </div>
      </div>`}
    </section>

    ${profiles.length ? `<section class="hub-section">
      <div class="hub-section-head"><h2>官方参考 Demo</h2><small>了解 IP 如何与文章章节配图固定联动</small></div>
      <div class="ip-demo-banner wb-card">
        <div class="ip-demo-thumb"><div class="character-art" style="--char-x:0%;--char-y:0%;--char-bg:#e9bc59"></div></div>
        <div class="ip-demo-info">
          <strong>${esc(example.name)}</strong>
          <p>${esc(example.note)}</p>
        </div>
        ${button('ip-demo', '查看示例', { value: example.id, classes: 'btn small' })}
      </div>
    </section>` : ''}
  </div>`;
}
