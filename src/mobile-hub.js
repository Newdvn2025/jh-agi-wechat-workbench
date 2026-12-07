import { colorsFor } from './appearance.js';
import { esc, safeUrl } from './document.js';
import { button, icon } from './ui.js';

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

export function readinessCard(modelStatus, expanded = false) {
  const aiReady = modelStatus.textConfigured && modelStatus.imageConfigured;
  const wechatReady = Boolean(modelStatus.wechatConfigured);
  if (!expanded) {
    return `<div class="ready-compact-card">
      <div class="ready-compact-tags">
        <span><i class="status-dot ok"></i>排版与流程图</span>
        <span><i class="status-dot ${modelStatus.textConfigured ? 'ok' : ''}"></i>AI 写稿${modelStatus.textConfigured ? '' : ' · 待连'}</span>
        <span><i class="status-dot ${modelStatus.imageConfigured ? 'ok' : ''}"></i>IP 配图${modelStatus.imageConfigured ? '' : ' · 待连'}</span>
      </div>
      ${aiReady
        ? `<button type="button" class="text-btn" data-action="toggle-readiness">详情</button>`
        : `<button type="button" class="ready-connect-link" data-action="toggle-readiness">准备说明 →</button>`}
    </div>`;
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
        <div><strong>AI 润色改稿 / 一句选题写全文</strong><small>${modelStatus.textConfigured ? '已连接 ' + esc(modelStatus.textModel || '文字模型') : '需要填写百炼 API Key（只需一次）'}</small></div>
        ${modelStatus.textConfigured
          ? '<span class="ready-state ok">已连接</span>'
          : button('model-settings', '去连接', { classes:'btn small' })}
      </div>
      <div class="readiness-item">
        <i class="status-dot ${modelStatus.imageConfigured ? 'ok' : ''}"></i>
        <div><strong>AI 个人 IP 与章节自动配图</strong><small>${modelStatus.imageConfigured ? '生图模型已就绪，配完自动落位' : '与写作共用同一把百炼 Key'}</small></div>
        ${modelStatus.imageConfigured
          ? '<span class="ready-state ok">已连接</span>'
          : button('model-settings', '去连接', { classes:'btn small' })}
      </div>
      <div class="readiness-item">
        <i class="status-dot ${wechatReady ? 'ok' : ''}"></i>
        <div><strong>直接推送到公众号草稿箱</strong><small>${wechatReady ? '已连接公众号凭据' : '可选；不连接也可一键复制到公众号粘贴'}</small></div>
        ${wechatReady
          ? '<span class="ready-state ok">已连接</span>'
          : button('wechat-settings', '可选配置', { classes:'text-btn' })}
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

export function articlesPage(drafts, activeId, allTemplates, filter) {
  const cards = drafts.filter(d=>filter==='all' || articleStage(d)===filter).map(d => {
    const stage = articleStage(d);
    const style = d.mode === 'free' ? d.freeStyle : d.quickStyle;
    const colors = colorsFor(style);
    const themeName = allTemplates.find(t => t.id === style.theme)?.name || '自定义风格';
    const shots = d.illustrationPlan?.shots || [];
    const placed = shots.filter(s => s.image && (d.markdown.includes(s.image) || d.blocks.some(b => b.markdown.includes(s.image)))).length;
    const ipName = d.illustrationPlan?.ipName || style.ip?.name || '';
    const chars = d.markdown.replace(/!\[[^\]]*\]\([^)]+\)/g, '').replace(/\s/g, '').length;
    const isCurrent = d.id === activeId;
    return `<article class="article-card ${isCurrent ? 'is-current' : ''}">
      <div class="article-card-bar" style="background:linear-gradient(90deg, ${colors.color} 0%, ${colors.accent} 100%)"></div>
      <div class="article-card-body" data-action-card="open-draft" data-value="${esc(d.id)}">
        <div class="article-card-top">
          <h3>${esc(d.title)}</h3>
          <span class="ip-badge">${articleStages[stage]}</span>
        </div>
        <p class="article-card-excerpt">${esc(plainExcerpt(d.markdown))}</p>
        <div class="article-card-meta">
          <span><i class="ai-dot" style="background:${colors.color}"></i>${esc(themeName)}</span>
          <span>${chars} 字</span>
          ${ipName ? `<span>IP · ${esc(ipName)}</span>` : ''}
          ${placed ? `<span class="placed-tag">已固定 ${placed} 张配图</span>` : ''}
        </div>
      </div>
      <div class="article-card-foot">
        ${button('open-draft', stage==='writing' ? '继续写' : '查看文章', { value:d.id, classes:isCurrent ? 'btn primary small' : 'btn small' })}
        ${stage==='writing' && (d.markdown.trim() || d.blocks.some(block=>block.markdown.trim())) ? button('article-ready','设为待推送',{value:d.id,classes:'btn small'}) : ''}
        ${stage==='ready' ? button('article-push','去推送',{value:d.id,classes:'btn small'}) : ''}
        ${stage==='pushed' ? button('article-mark-published','标记已发布',{value:d.id,classes:'btn small'}) : ''}
        ${stage==='published' && safeUrl(d.publishedUrl || '') ? `<a class="btn small" href="${esc(safeUrl(d.publishedUrl))}" target="_blank" rel="noopener noreferrer">查看原文</a>` : ''}
        ${button('delete-draft', '删除', { value:d.id, classes:'text-btn' })}
      </div>
    </article>`;
  }).join('');

  return `<div class="articles-hub hub-page">
    ${backToMe()}
    <div class="hub-head"><h1>我的文章</h1>${button('new-draft','新建文章',{glyph:'plus',classes:'btn primary'})}</div>
    <div class="hub-tabs" aria-label="文章状态">
      ${Object.entries({all:'全部',...articleStages}).map(([id,label])=>button('article-filter',label,
        {value:id,classes:filter===id?'on':'',attrs:'aria-pressed="'+(filter===id)+'"'})).join('')}
    </div>
    <div class="articles-grid">${cards || '<p class="hint">这个状态还没有文章。</p>'}</div>
  </div>`;
}

export function backToMe() {
  return '<a class="text-btn hub-back" href="./me" data-nav="me">← 返回我的</a>';
}

export function myPage() {
  const entries=[['articles','articles','folder','我的文章'],['columns','columns','layers','栏目预设'],['ips','ip-plaza','user','我的 IP']];
  return `<section class="hub-page my-hub">
    <div class="hub-head"><h1>我的</h1></div>
    <div class="my-menu">
      ${entries.map(([id,url,glyph,label])=>`<a class="my-menu-row" href="./${url}" data-nav="${id}">${icon(glyph,20)}<strong>${label}</strong>${icon('arrow',16)}</a>`).join('')}
      ${button('model-settings','设置',{glyph:'settings',classes:'my-menu-row'})}
    </div>
    <a class="text-btn hub-back" href="./templates" data-nav="templates">排版模板库</a>
  </section>`;
}

export function ipHubPage({ profiles, example, activeIpId = '' }) {
  function roleCard(profile) {
    const src = safeUrl(profile.image || '', true);
    const styleBadge = profile.dna?.portraitStyle || '专属角色';
    const hasViews = Boolean(profile.dna?.views);
    const selected = activeIpId === profile.id;
    return `<article class="ip-role-card ${selected ? 'is-selected' : ''}">
      <div class="ip-role-visual" style="background:${profile.colors?.pale || '#f3efe9'}">
        ${src ? `<img src="${esc(src)}" alt="${esc(profile.name)}">` : `<span class="ip-role-letter">${esc(profile.name.slice(0, 1))}</span>`}
        <span class="ip-role-style">${esc(styleBadge)}${hasViews ? ' · 三视图' : ''}</span>
      </div>
      <div class="ip-role-body">
        <h3>${esc(profile.name)}</h3>
        <p>${esc(profile.note || profile.dna?.appearance || '已保存的个人角色形象')}</p>
        <div class="ip-role-actions">
          ${button('ip-use-for-article', selected ? '当前使用中' : '用于配图', { value:profile.id, classes:'btn primary small', glyph:'spark' })}
          ${button('ip-studio-open', '查看详情', { value:profile.id, classes:'btn small' })}
        </div>
      </div>
    </article>`;
  }

  return `<div class="me-hub hub-page">
    ${backToMe()}
    <div class="hub-head">
      <div>
        <h1>我的 IP</h1>
        <p>管理用在文章配图里的角色形象。</p>
      </div>
      ${button('ip-studio-new', '新建 IP', { glyph:'plus', classes:'btn primary' })}
    </div>

    <section class="hub-section" aria-labelledby="personal-ip-heading">
      <div class="hub-section-head">
        <h2 id="personal-ip-heading">我的专属 IP（${profiles.length}）</h2>
        <small>可建多个角色，配图时一键切换</small>
      </div>
      ${profiles.length ? `<div class="ip-role-grid">
        ${profiles.map(roleCard).join('')}
        <button type="button" class="ip-role-add" data-action="ip-studio-new">
          <span>${icon('plus', 22)}</span>
          <strong>创建新 IP 角色</strong>
          <small>真人或虚拟角色</small>
        </button>
      </div>` : `<div class="ip-empty-hero">
        <div class="ip-empty-art"><div class="character-art" style="--char-x:0%;--char-y:0%;--char-bg:#e9bc59"></div></div>
        <h3>创建真人或虚拟 IP</h3>
        <p>真人 IP 上传清晰照片，虚拟 IP 描述角色或提供形象参考。选定主形象后，可生成三视图和场景样张，以后写文章时直接选用。</p>
        <div class="ip-empty-btns">
          ${button('ip-studio-new', '创建我的第一个 IP', { glyph:'plus', classes:'btn primary' })}
          ${button('ip-demo', '先看官方示例效果', { value:example.id, classes:'btn' })}
        </div>
      </div>`}
    </section>

    ${profiles.length ? `<section class="hub-section">
      <div class="hub-section-head"><h2>官方参考 Demo</h2><small>了解 IP 如何与文章段落联动</small></div>
      <div class="ip-demo-banner">
        <div class="ip-demo-thumb"><div class="character-art" style="--char-x:0%;--char-y:0%;--char-bg:#e9bc59"></div></div>
        <div class="ip-demo-info">
          <strong>${esc(example.name)}</strong>
          <p>${esc(example.note)}</p>
        </div>
        ${button('ip-demo', '查看示例', { value:example.id, classes:'btn small' })}
      </div>
    </section>` : ''}

  </div>`;
}
