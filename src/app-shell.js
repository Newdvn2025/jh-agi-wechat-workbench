import { esc } from './document.js';
import { button, icon } from './ui.js';

export const allViews = [
  // Group 01: 创作生产
  {
    id: 'topics',
    url: 'topics',
    label: '选题',
    desktopLabel: '选题灵感',
    group: '01 / 创作生产',
    groupKey: 'create',
    mobileTab: true,
    icon: 'bulb',
    intro: '随手记下一句想法或参考链接，绑定栏目后一键展开成稿。',
  },
  {
    id: 'ai',
    url: 'create',
    label: '创作',
    desktopLabel: 'AI 创作台',
    group: '01 / 创作生产',
    groupKey: 'create',
    mobileTab: true,
    icon: 'spark',
    intro: '粘入草稿或一句选题，AI 自动写稿、套模板、画流程图并落位专属 IP 配图。',
  },
  {
    id: 'quick',
    url: 'editor',
    label: '快速排版',
    desktopLabel: '快速排版',
    badge: 'MD',
    group: '01 / 创作生产',
    groupKey: 'create',
    desktopOnly: true,
    mobileParent: 'ai',
    icon: 'quick',
    intro: 'Markdown 源码与手机/电脑/长图双屏同步精修，与当前活动草稿实时互通。',
  },
  {
    id: 'free',
    url: 'component-editor',
    label: '自由排版',
    desktopLabel: '自由排版',
    badge: '组件',
    group: '01 / 创作生产',
    groupKey: 'create',
    desktopOnly: true,
    mobileParent: 'ai',
    icon: 'blocks',
    intro: '积木式自由组合标题、引言与图文卡片，把样式精确调到每一个独立组件。',
  },

  // Group 02: 稿件交付
  {
    id: 'articles',
    url: 'articles',
    label: '文章',
    desktopLabel: '我的文章',
    group: '02 / 稿件交付',
    groupKey: 'deliver',
    mobileTab: true,
    icon: 'folder',
    intro: '按全生命周期管理草稿，每篇文章的版式、流程图与已插配图均独立固定保存。',
  },
  {
    id: 'publish',
    url: 'publish',
    label: '发布与推送',
    desktopLabel: '发布与推送',
    group: '02 / 稿件交付',
    groupKey: 'deliver',
    desktopOnly: true,
    mobileParent: 'ai',
    icon: 'send',
    intro: 'AI 生成标题摘要与 2.25:1 品牌封面，1:1 核对推送正文后直推公众号草稿箱或导出长图。',
  },

  // Group 03: 品牌资产
  {
    id: 'ips',
    url: 'ip-plaza',
    label: '我的 IP',
    desktopLabel: '我的 IP',
    group: '03 / 品牌资产',
    groupKey: 'assets',
    desktopOnly: true,
    mobileParent: 'me',
    icon: 'user',
    intro: '传参考图或写人设描述，生成个人 IP 数字资产全景卡并联动公众号标准四色、名片与配图。',
  },
  {
    id: 'columns',
    url: 'columns',
    label: '风格与栏目',
    desktopLabel: '风格与栏目',
    group: '03 / 品牌资产',
    groupKey: 'assets',
    desktopOnly: true,
    mobileParent: 'me',
    icon: 'bookmark',
    intro: '提炼跨题材专属写作风格库，或将「写作风格 + 读者结构 + 排版主题 + 出镜 IP」打包成栏目配方。',
  },
  {
    id: 'templates',
    url: 'templates',
    label: '模板库',
    desktopLabel: '排版模板库',
    group: '03 / 品牌资产',
    groupKey: 'assets',
    desktopOnly: true,
    mobileParent: 'me',
    icon: 'palette',
    intro: '挑选 20+ 套公众号整篇主题与精致组件模板，或打开样式实验室自建专属主题。',
  },

  // Group 04: 账号设置 (PC 独立三项，手机端收敛进「我的」)
  {
    id: 'credits',
    url: 'credits',
    label: '点数与兑换',
    desktopLabel: '点数与兑换',
    group: '04 / 账号设置',
    groupKey: 'account',
    edition: 'online',
    desktopOnly: true,
    mobileParent: 'me',
    icon: 'coin',
    intro: '查看可用点数余额、核销社群兑换码，并查阅每一次 AI 创作与生图的账单明细。',
  },
  {
    id: 'models',
    url: 'models',
    label: '模型配置',
    desktopLabel: 'AI 模型配置',
    group: '04 / 账号设置',
    groupKey: 'account',
    edition: 'local',
    desktopOnly: true,
    mobileParent: 'me',
    icon: 'settings',
    intro: '配置任意 OpenAI 兼容文本与生图模型 API Key，开启本地版 AI 写稿与专属配图能力。',
  },
  {
    id: 'wechat',
    url: 'wechat',
    label: '公众号绑定',
    desktopLabel: '公众号绑定',
    group: '04 / 账号设置',
    groupKey: 'account',
    desktopOnly: true,
    mobileParent: 'me',
    icon: 'wechat',
    intro: '配置微信公众号开发者 AppID、AppSecret 与白名单 IP，开启一键直推草稿箱。',
  },
  {
    id: 'account-center',
    url: 'account-center',
    label: '账号与安全',
    desktopLabel: '账号与安全',
    group: '04 / 账号设置',
    groupKey: 'account',
    desktopOnly: true,
    mobileParent: 'me',
    icon: 'shield',
    intro: '管理当前登录账号、云端工作区同步状态、本机离线备份导出与密码安全。',
  },

  // Mobile Aggregated Hub
  {
    id: 'me',
    url: 'me',
    label: '我的',
    desktopLabel: '个人中心',
    group: '04 / 账号设置',
    groupKey: 'account',
    mobileTab: true,
    mobileOnly: true,
    icon: 'user',
    intro: '个人账号、点数钱包、品牌资产与公众号绑定聚合中心。',
  },
];

export function desktopNavGroups(isOnline) {
  const edition = isOnline ? 'online' : 'local';
  const items = allViews.filter(v => !v.mobileOnly && (!v.edition || v.edition === edition));
  const groups = new Map();
  for (const item of items) {
    if (!groups.has(item.group)) groups.set(item.group, []);
    groups.get(item.group).push(item);
  }
  return [...groups.entries()];
}

export function mobileTabViews() {
  return allViews.filter(v => v.mobileTab);
}

export function pageHeader({ eyebrow = '', title, intro = '', actions = '', backNav = '', backLabel = '返回我的' }) {
  return `<header class="wb-page-head">
    ${backNav ? `<a class="wb-mobile-back" href="./${esc(allViews.find(v => v.id === backNav)?.url || backNav)}" data-nav="${esc(backNav)}">← ${esc(backLabel)}</a>` : ''}
    <div class="wb-page-head-main">
      <div class="wb-page-title-block">
        ${eyebrow ? `<span class="wb-eyebrow">${esc(eyebrow)}</span>` : ''}
        <h1>${esc(title)}</h1>
        ${intro ? `<p>${esc(intro)}</p>` : ''}
      </div>
      ${actions ? `<div class="wb-page-actions">${actions}</div>` : ''}
    </div>
  </header>`;
}

const DRAFT_BOUND_VIEWS = new Set(['ai', 'quick', 'free', 'publish']);

export function ensureShell(appRoot, { isOnline }) {
  if (appRoot.dataset.shellMounted === 'true') return;
  const groups = desktopNavGroups(isOnline);
  const mobileTabs = mobileTabViews();

  appRoot.innerHTML = `
    <div class="wb-grain" aria-hidden="true"></div>
    <aside class="rail" id="app-rail">
      <a class="brand" href="./create" data-nav="ai" aria-label="赛博净弘自媒体工作台">
        <span class="brand-icon"><img src="/brand/jinghong-avatar.png" width="34" height="34" alt=""></span>
        <span class="brand-name">
          <strong>赛博净弘</strong>
          <small>自媒体纸墨工作台</small>
        </span>
      </a>

      <nav class="rail-desktop-nav" aria-label="工作台分类主导航">
        ${groups.map(([groupTitle, list]) => `
          <div class="rail-group">
            <span class="rail-group-label">${esc(groupTitle)}</span>
            <div class="rail-group-items">
              ${list.map(item => `
                <a href="./${esc(item.url)}" data-nav="${esc(item.id)}" data-rail-item="${esc(item.id)}">
                  ${icon(item.icon, 18)}
                  <span class="rail-item-text">${esc(item.desktopLabel)}</span>
                  ${item.badge ? `<em class="rail-item-badge">${esc(item.badge)}</em>` : ''}
                  ${item.id === 'credits' ? '<em class="rail-item-badge rail-points-badge" id="rail-points-badge" hidden></em>' : ''}
                  ${item.id === 'wechat' ? '<i class="rail-status-dot" id="rail-wechat-dot" title="公众号连接状态"></i>' : ''}
                </a>
              `).join('')}
            </div>
          </div>
        `).join('')}
      </nav>

      <nav class="rail-mobile-nav" aria-label="移动端底部主导航">
        ${mobileTabs.map(item => `
          <a href="./${esc(item.url)}" data-nav="${esc(item.id)}" data-mobile-tab="${esc(item.id)}">
            ${icon(item.icon, 20)}
            <span>${esc(item.label)}</span>
          </a>
        `).join('')}
      </nav>

      <div class="rail-foot">
        <a class="rail-account-card" id="rail-account-card" href="./${isOnline ? 'account-center' : 'models'}" data-nav="${isOnline ? 'account-center' : 'models'}">
          <span class="rail-sync-dot ok" id="rail-sync-dot" aria-hidden="true"></span>
          <div class="rail-account-meta">
            <strong id="rail-account-title">${isOnline ? '云端工作区' : '本地工作区'}</strong>
            <small id="rail-account-sub">${isOnline ? '正在连接账号…' : '草稿自动保存在本机'}</small>
          </div>
        </a>
      </div>
    </aside>

    <main class="main" id="app-main">
      <header class="topbar" id="app-topbar">
        <div class="crumb" id="topbar-crumb"></div>
        <div class="top-actions" id="topbar-actions"></div>
      </header>
      <div class="workspace" id="app-workspace">
        <div id="workspace-head-slot"></div>
        <div id="workspace-subtabs-slot"></div>
        <div id="workspace-content"></div>
      </div>
    </main>
  `;
  appRoot.dataset.shellMounted = 'true';
}

export function updateShell({
  view,
  draftTitle,
  openMobile,
  aiStep = 'write',
  isOnline,
  hasStorage = true,
  cloudMessage = '',
  cloudConflict = false,
  account = {},
  modelStatus = {},
  counts = {},
}) {
  const selected = allViews.find(item => item.id === view) || allViews[0];
  const editing = view === 'quick' || view === 'free';
  const isAi = view === 'ai';
  const immersive = isAi && (aiStep === 'preview' || aiStep === 'generating');
  const pcActiveId = view === 'me' ? 'account-center' : view;
  const mobileActiveId = selected.mobileParent || (selected.mobileTab ? selected.id : 'me');

  const rail = document.querySelector('#app-rail');
  const main = document.querySelector('#app-main');
  const topbar = document.querySelector('#app-topbar');
  if (!rail || !main || !topbar) return;

  rail.classList.toggle('mobile-hidden', immersive);
  topbar.classList.toggle('mobile-hidden', immersive);
  main.className = [
    'main',
    editing ? 'is-editor' : '',
    isAi ? 'is-ai' : '',
    view === 'publish' ? 'is-publish' : '',
    immersive ? 'is-immersive' : '',
  ].filter(Boolean).join(' ');

  // 1. Update Desktop & Mobile Nav Active States
  rail.querySelectorAll('[data-rail-item]').forEach(link => {
    if (link.dataset.railItem === pcActiveId) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  rail.querySelectorAll('[data-mobile-tab]').forEach(link => {
    if (link.dataset.mobileTab === mobileActiveId) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });

  // 2. Update Sidebar Live Badges (Points, WeChat status, Account Footer)
  const pointsBadge = document.querySelector('#rail-points-badge');
  if (pointsBadge) {
    if (isOnline && typeof account.balance === 'number') {
      pointsBadge.hidden = false;
      pointsBadge.textContent = `${account.balance}点`;
    } else {
      pointsBadge.hidden = true;
    }
  }
  const wxDot = document.querySelector('#rail-wechat-dot');
  if (wxDot) {
    wxDot.classList.toggle('ok', Boolean(modelStatus.wechatConfigured));
    wxDot.title = modelStatus.wechatConfigured ? '公众号已连接' : '公众号待配置';
  }
  const accTitle = document.querySelector('#rail-account-title');
  const accSub = document.querySelector('#rail-account-sub');
  const syncDot = document.querySelector('#rail-sync-dot');
  if (accTitle && accSub && syncDot) {
    const syncHealthy = hasStorage && !cloudConflict;
    syncDot.className = 'rail-sync-dot ' + (syncHealthy ? 'ok' : 'warn');
    if (isOnline) {
      accTitle.textContent = account.email ? account.email.split('@')[0] : '已登录账号';
      accSub.textContent = cloudConflict
        ? '云端版本冲突 · 点此处理'
        : (cloudMessage || (hasStorage ? '云端工作区已连接' : '本机缓存受限'));
    } else {
      accTitle.textContent = '本地离线工作区';
      accSub.textContent = hasStorage ? `已存 ${counts.drafts ?? 1} 篇草稿` : '本地存储空间不足';
    }
  }

  // 3. Update Topbar Breadcrumb & Active Draft Context Capsule
  const crumb = document.querySelector('#topbar-crumb');
  const isDraftBound = DRAFT_BOUND_VIEWS.has(view);
  crumb.innerHTML = `
    <span class="mobile-brand-mark">
      <img src="/brand/jinghong-avatar.png" width="28" height="28" alt="">
      <strong>赛博净弘工作台</strong>
    </span>
    <div class="desktop-crumb">
      <span class="crumb-group">${esc(selected.group || '工作台')}</span>
      <span class="crumb-sep" aria-hidden="true">/</span>
      <strong class="crumb-current">${icon(selected.icon, 16)}<span>${esc(selected.desktopLabel || selected.label)}</span></strong>
      ${isDraftBound ? `
        <div class="draft-context-pill" title="当前正在编辑的文章">
          <button type="button" class="draft-context-rename" data-action="rename" title="重命名当前草稿">
            <span class="draft-context-tag">当前稿件</span>
            <strong>${esc(draftTitle || '未命名文章')}</strong>
            ${icon('edit', 13)}
          </button>
          <button type="button" class="draft-context-switch" data-action="drafts" title="切换或新建草稿">
            <span>切换</span>${icon('down', 13)}
          </button>
        </div>
      ` : ''}
    </div>
  `;

  // 4. Update Topbar Contextual Actions & Sync Pill
  const actionsEl = document.querySelector('#topbar-actions');
  const syncLabel = !hasStorage
    ? '本地保存失败'
    : cloudConflict
      ? '云端冲突'
      : (isOnline && cloudMessage ? cloudMessage : '已保存');
  const syncHtml = `<div class="topbar-sync-wrap ${!hasStorage || cloudConflict ? 'is-warn' : ''}">
    <span class="saved" id="save-status"><i></i><span>${esc(syncLabel)}</span></span>
    ${isOnline ? button('cloud-sync-now', '', { glyph: 'refresh', classes: 'icon-btn sync-icon-btn', title: '立即与云端同步' }) : ''}
    ${cloudConflict ? button('cloud-resolve-conflict', '恢复云端', { classes: 'btn small seal-btn' }) : ''}
  </div>`;

  let viewActions = '';
  if (isAi) {
    viewActions =
      button('welcome-open', '指引', { classes: 'btn quiet small', title: '查看 3 步新手指引' }) +
      button('ai-new-article', '新建文章', { glyph: 'plus', classes: 'btn small pc-only-inline' }) +
      button('open-publish-view', '发布与封面', { glyph: 'send', classes: 'btn small pc-only-inline' }) +
      button('copy', '复制到公众号', { glyph: 'copy', classes: 'btn primary pc-only-inline' });
  } else if (editing) {
    viewActions =
      button('ip-studio-current', 'IP 与配图', { glyph: 'spark', classes: 'btn small article-ip-control', title: 'IP 与配图' }) +
      button('export', '导出', { glyph: 'download', classes: 'btn small export-control', title: '导出 HTML / MD / 长图' }) +
      button('open-publish-view', '去推送草稿箱', { glyph: 'send', classes: 'btn small pipeline-control', title: '发布与推送' }) +
      button('copy', '复制到公众号', { glyph: 'copy', classes: 'btn primary' });
  } else if (view === 'publish') {
    viewActions =
      button('export', '导出文件/长图', { glyph: 'download', classes: 'btn small' }) +
      button('copy', '一键复制富文本', { glyph: 'copy', classes: 'btn primary' });
  } else if (view === 'templates') {
    viewActions =
      button('open-style-lab', '组合元素样式', { glyph: 'settings', classes: 'btn small pc-only-inline' }) +
      button('save-template', '存当前为模板', { glyph: 'plus', classes: 'btn primary small' });
  } else if (view === 'articles') {
    viewActions = button('new-draft', '新建文章', { glyph: 'plus', classes: 'btn primary small pc-only-inline' });
  } else if (view === 'ips') {
    viewActions = button('ip-studio-new', '新建 IP', { glyph: 'plus', classes: 'btn primary small pc-only-inline' });
  } else if (view === 'columns') {
    viewActions =
      button('wstyle-edit', '提炼写作风格', { glyph: 'spark', classes: 'btn primary small pc-only-inline' }) +
      button('column-edit', '新建栏目', { glyph: 'plus', classes: 'btn small pc-only-inline' });
  } else if (isOnline && account.isAdmin) {
    viewActions = `<a class="btn small" href="/admin/">运营管理后台 →</a>`;
  }
  actionsEl.innerHTML = syncHtml + viewActions;

  // 5. Update Workspace Header Slot & Mobile Editor Sub-tabs Slot
  const headSlot = document.querySelector('#workspace-head-slot');
  const subtabsSlot = document.querySelector('#workspace-subtabs-slot');
  if (editing) {
    headSlot.innerHTML = pageHeader({
      eyebrow: selected.group,
      title: selected.desktopLabel,
      intro: selected.intro,
      backNav: 'ai',
      backLabel: '返回创作台',
    });
    const tabList = view === 'quick'
      ? [['edit', 'Markdown 源码'], ['preview', '实时预览'], ['style', '排版参数']]
      : [['edit', '组件素材'], ['preview', '文章画布'], ['style', '组件属性']];
    subtabsSlot.innerHTML = `<div class="mobile-tabs" aria-label="编辑视图">${tabList.map(([key, label]) =>
      button('mobile', label, {
        value: key,
        classes: openMobile === key ? 'on' : '',
        attrs: 'aria-pressed="' + (openMobile === key) + '"',
      })
    ).join('')}</div>`;
  } else if (view === 'templates') {
    headSlot.innerHTML = pageHeader({
      eyebrow: selected.group,
      title: selected.desktopLabel,
      intro: selected.intro,
      backNav: 'me',
      backLabel: '返回我的',
      actions: button('open-style-lab', '元素样式实验室', { glyph: 'settings', classes: 'btn' }) +
        button('save-template', '创建新模板', { glyph: 'plus', classes: 'btn primary' }),
    });
    subtabsSlot.innerHTML = '';
  } else {
    headSlot.innerHTML = '';
    subtabsSlot.innerHTML = '';
  }

  const content = document.querySelector('#workspace-content');
  if (content) {
    if (editing) content.dataset.mobile = openMobile;
    else delete content.dataset.mobile;
  }
}
