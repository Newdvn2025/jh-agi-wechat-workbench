import { readableOn } from './appearance.js';
import { esc, safeUrl } from './document.js';
import { ipFooter, ipFooters, ipHeader, ipHeaders, ipWithFooterLayout } from './ip-placements.js';
import { starPosterDemo } from './ip-star-poster.js';
import { button, icon } from './ui.js';

export const IP_STYLES = [
  {
    id: '圆润 3D',
    label: '圆润 3D',
    example: 'rounded-3d.webp',
    background: '有柔和光影的低饱和浅色影棚背景',
    styleDna: '圆润 3D · 哑光 · 柔光',
    desc: '立体亲切、科技与质感兼具',
    avatarPrompt: '圆润 3D 潮玩质感人物半身像，柔和影棚布光，哑光细腻肤质与服装肌理，表情自信亲和，正面微侧自然姿态，画面无任何文字、标题或水印。',
    scenePrompt: '圆润 3D 哑光柔光编辑插画，主体立体干净，柔和阴影，浅暖白干净背景，局部道具点缀品牌主色与强调色。',
  },
  {
    id: '温暖编辑手绘',
    label: '温暖编辑手绘',
    example: 'editorial-ink.webp',
    background: '有轻微纸纹的暖浅色刊物背景，点缀一处色块',
    styleDna: '墨线手绘 · 杂志感 · 留白',
    desc: '清爽书卷气，深度长文首选',
    avatarPrompt: '现代杂志编辑手绘风格人物半身像，流畅干净的深墨色线条，温和肤色与简洁穿搭，表情自然微笑，无任何文字或水印。',
    scenePrompt: '现代杂志编辑手绘插画，干净墨线结合局部品牌色块，构图克制，保留大面积呼吸留白。',
  },
  {
    id: '轻盈线描水彩',
    label: '轻盈线描水彩',
    example: 'line-watercolor.webp',
    background: '淡彩晕染背景，保留轻微纸纹和留白',
    styleDna: '松散线描 · 薄水彩 · 通透',
    desc: '松弛治愈，适合随笔与人文',
    avatarPrompt: '松散灵动的钢笔线描加薄透水彩人物半身像，笔触轻盈自然，无任何文字或水印。',
    scenePrompt: '松散钢笔线描与通透淡彩水彩小剧场插画，色彩轻盈温和。',
  },
  {
    id: '复古扁平小剧场',
    label: '复古扁平小剧场',
    example: 'retro-flat.webp',
    background: '低饱和的复古撞色色块背景，几何构图简洁',
    styleDna: '几何扁平 · 鲜明色块 · 剧场',
    desc: '辨识度强，适合方法论拆解',
    avatarPrompt: '复古彩色几何扁平插画人物半身像，造型概括利落，鲜明色块对比与细腻纸纹，无文字或水印。',
    scenePrompt: '复古彩色扁平小剧场插画，几何造型利落，品牌主色与强调色鲜明对比，叙事动作清晰。',
  },
];

export const BRAND_PALETTES = [
  {
    id: 'agi-indigo',
    name: '极客靛紫',
    match: /ai|智能|科技|代码|编程|产品|效率|工具|数码|变现|一人公司|skill|agent/i,
    colors: { color:'#311d92', accent:'#b6ea2e', paper:'#fdfaf4', pale:'#f2eefb', ink:'#1f1b2e' },
  },
  {
    id: 'pine-gold',
    name: '松烟鎏金',
    match: /职场|商业|管理|咨询|成长|复盘|创业|运营|副业|方法/i,
    colors: { color:'#1f4e3f', accent:'#e3b33c', paper:'#fcfbf7', pale:'#edf3ef', ink:'#1e2b26' },
  },
  {
    id: 'clay-amber',
    name: '暖陶琥珀',
    match: /读书|写作|故事|历史|人文|教育|老师|知识|阅读/i,
    colors: { color:'#9b4431', accent:'#e6a154', paper:'#fffaf4', pale:'#faece5', ink:'#362621' },
  },
  {
    id: 'cobalt-coral',
    name: '深海珊瑚',
    match: /设计|出海|营销|媒体|资讯|趋势|观察|互联网/i,
    colors: { color:'#23458c', accent:'#f2855e', paper:'#fbfcff', pale:'#ebf0fb', ink:'#212b3f' },
  },
  {
    id: 'plum-peach',
    name: '暮紫柔桃',
    match: /心理|情感|生活|美学|女性|疗愈|随笔|日常/i,
    colors: { color:'#5d3d7e', accent:'#f2a4a4', paper:'#fffbfe', pale:'#f3ecf8', ink:'#32273c' },
  },
  {
    id: 'ink-lime',
    name: '曜石青柠',
    match: /评论|财经|投资|极简|专栏/i,
    colors: { color:'#24272c', accent:'#b2e647', paper:'#fafaf8', pale:'#eff1ec', ink:'#1d2024' },
  },
];

export function styleMetaFor(styleId) {
  return IP_STYLES.find(item => item.id === styleId) || IP_STYLES[0];
}

const avatarBackgrounds = [
  ['auto','按画风搭配',''],
  ['solid','柔和纯色','使用与角色有明度差的柔和单色背景，优先参考品牌主色'],
  ['gradient','轻柔渐变','使用两个相邻色的细腻渐变背景'],
  ['scene','简约场景','用一两个与角色定位有关的元素表现环境，弱化场景细节'],
  ['white','纯白','使用干净的纯白背景'],
];

export function avatarBackgroundPrompt(ip, colors) {
  const description=typeof ip.avatarBackgroundDetail==='string' ? ip.avatarBackgroundDetail.trim().slice(0,180) : '';
  const preset=avatarBackgrounds.find(([id])=>id===ip.avatarBackground);
  const background=description || preset?.[2] || styleMetaFor(ip.portraitStyle).background;
  const brandColor=!description && (!preset || ['auto','solid'].includes(preset[0])) && /^#[0-9a-f]{6}$/i.test(colors?.color || '')
    ? '，可以用品牌主色 '+colors.color+' 的浅色变体' : '';
  return '背景要求：'+background+brandColor+'。保持主体与背景有清晰反差，为头像圆形裁切留足空间。';
}

export function avatarReferenceOptions({ip,avatarReferenceUpload}) {
  return [
    {id:'photo',label:'最初上传的形象图',src:ip.referencePhoto},
    {id:'current',label:'当前 IP 头像',src:ip.image!==ip.referencePhoto ? ip.image : ''},
    {id:'upload',label:'另选的头像参考图',src:avatarReferenceUpload},
  ].filter(option=>option.src);
}

export function selectedAvatarReference(studio) {
  const options=avatarReferenceOptions(studio);
  return studio.avatarReferenceChoice==='text' ? '' :
    (options.find(option=>option.id===studio.avatarReferenceChoice) || options[0])?.src || '';
}

export const ipStyleExample = styleId => import.meta.env.BASE_URL + 'ip-style-examples/' + styleMetaFor(styleId).example;

export function renderIpPlacementOptions(studio, type='header') {
  const {ip,busy}=studio;
  const colors=studio.articleStyle?.colors || BRAND_PALETTES[0].colors;
  const src=safeUrl(ip.image || ip.referencePhoto,true);
  const preview={...ip,name:ip.name || '你的 IP 名称',bio:ip.bio || '这里会显示你的账号简介',header:true};
  const group=(type,title,choices,preferred,render)=>{
    const field=type+'Layout';
    const current=ip[field] || 'ipcard';
    const options=preferred.map(id=>choices.find(([key])=>key===id)).filter(Boolean);
    const custom=choices.find(([id])=>id===current && !preferred.includes(id));
    if (custom) options.push(custom);
    return `<section class="ip-placement-options">
      <h3>${title}</h3>
      <div class="ip-placement-grid" role="group" aria-label="${title}">
        ${options.map(([id,label])=>{
          const layout=type==='header' ? {...preview,headerLayout:id} : ipWithFooterLayout(preview,id);
          const node=render(layout,src,colors);
          if (node) node.style.margin='0';
          return `<button type="button" class="ip-placement-choice" aria-pressed="${id===current}" data-action="ip-placement-pick"
            data-value="${type}:${esc(id)}" ${busy?'disabled':''}>
            <strong>${esc(label)}</strong>
            <div class="ip-placement-mini" aria-hidden="true">${id==='starposter' ? `<img class="ip-star-poster-demo" src="${esc(starPosterDemo)}" alt="">` : node?.outerHTML || ''}</div>
          </button>`;
        }).join('')}
      </div>
    </section>`;
  };
  return type==='footer'
    ? group('footer','文末收尾',ipFooters,['starposter','starhero','stargrid','ipcard'],ipFooter)
    : group('header','开篇名片',ipHeaders,['ipcard','byline','portrait'],ipHeader);
}

export function buildIpPaletteChoices({ bio = '', name = '', extractedIdeas = [] } = {}) {
  const haystack = `${name} ${bio}`;
  const matched = BRAND_PALETTES.find(p => p.match.test(haystack)) || BRAND_PALETTES[0];
  const orderedPresets = [matched, ...BRAND_PALETTES.filter(p => p.id !== matched.id)];
  const fromPhoto = (extractedIdeas || []).slice(0, 1).map((idea, idx) => ({
    id: 'photo-' + idx,
    name: '照片取色',
    colors: idea.colors,
  }));
  const list = [...fromPhoto, ...orderedPresets].slice(0, 5);
  return list.map((item, index) => ({
    ...item,
    recommended: index === 0,
  }));
}

export function derivePersonalDna(ip = {}) {
  if (ip.personalDna?.trim()) return ip.personalDna.trim();
  const raw = String(ip.appearance || ip.anchors || '').trim();
  if (raw) {
    const parts = raw.split(/[，,、。；;·\s/]+/).map(s => s.trim()).filter(s => s.length >= 2 && s.length <= 10);
    if (parts.length >= 2) return parts.slice(0, 3).join(' · ');
    return raw.slice(0, 22);
  }
  return ip.sourceMode === 'virtual' ? '原创虚拟形象 · 固定比例 · 高辨识' : '真人五官锁定 · 标志穿搭 · 自然微笑';
}

export function splitBioLines(bio = '') {
  const clean = String(bio || '').trim();
  if (!clean) return { headline:'持续分享有价值的干货内容', sub:'个人公众号专属 IP' };
  const parts = clean.split(/[｜|/\n]+/).map(s => s.trim()).filter(Boolean);
  if (parts.length >= 2) return { headline:parts[0], sub:parts.slice(1).join(' · ') };
  const clauses = clean.split(/[，,。；;]/).map(s => s.trim()).filter(Boolean);
  if (clauses.length >= 2) return { headline:clauses.slice(0, 2).join(' · '), sub:clauses.slice(2).join(' · ') || '公众号原创作者' };
  return { headline:clean, sub:'公众号原创专栏' };
}

function sameColors(a, b) {
  return Boolean(a && b && a.color?.toLowerCase() === b.color?.toLowerCase() && a.accent?.toLowerCase() === b.accent?.toLowerCase());
}

// Renders the pure visual「个人 IP 数字资产全景卡」(both for My IP cards, Creator live preview, and 2x PNG Poster export).
export function renderIpPanoramaHtml(profile, { paletteChoices = [], showPalettePicker = false } = {}) {
  const dna = profile.dna || profile;
  const name = (profile.name || dna.name || '我的 IP').trim() || '我的 IP';
  const bio = (dna.bio || profile.note || '').trim();
  const { headline, sub } = splitBioLines(bio);
  const styleMeta = styleMetaFor(dna.portraitStyle);
  const personalDna = derivePersonalDna(dna);
  const colors = profile.colors || BRAND_PALETTES[0].colors;
  const onPrimary = readableOn(colors.color);
  const onAccent = readableOn(colors.accent);
  const imgSrc = safeUrl(profile.image || dna.image || dna.referencePhoto || '', true);

  const avatarVisual = imgSrc
    ? `<img src="${esc(imgSrc)}" alt="${esc(name)}">`
    : `<div class="ip-pano-placeholder" style="color:${onPrimary}"><span>${esc(name.slice(0, 1))}</span><small>待生成形象</small></div>`;

  const miniThumb = imgSrc
    ? `<img src="${esc(imgSrc)}" alt="">`
    : `<span style="background:${colors.color};color:${onPrimary}">${esc(name.slice(0, 1))}</span>`;

  return `<div class="ip-panorama" data-ip-panorama="${esc(profile.id || 'preview')}" style="--ip-primary:${colors.color};--ip-accent:${colors.accent};--ip-paper:${colors.paper};--ip-pale:${colors.pale};--ip-ink:${colors.ink};--ip-on-primary:${onPrimary};--ip-on-accent:${onAccent}">
    <div class="ip-pano-hero">
      <div class="ip-pano-hero-copy">
        <div class="ip-pano-brand-title">
          <h3>${esc(name)}</h3>
          <i class="ip-pano-arc" aria-hidden="true"></i>
        </div>
        <span class="ip-pano-subtitle">个人 IP 数字资产全景</span>
        <div class="ip-pano-slogan">
          <strong>${esc(headline)}</strong>
        </div>
        <small class="ip-pano-role">${esc(sub)}</small>
      </div>
      <div class="ip-pano-portrait">
        ${avatarVisual}
      </div>
    </div>

    <div class="ip-pano-body">
      <div class="ip-pano-dna-grid">
        <div class="ip-pano-dna-cell">
          <span class="ip-skew-tag">Personal DNA</span>
          <strong>${esc(personalDna)}</strong>
        </div>
        <div class="ip-pano-dna-cell">
          <span class="ip-skew-tag">Style DNA</span>
          <strong>${esc(styleMeta.styleDna)}</strong>
        </div>
        <div class="ip-pano-dna-cell swatch-cell">
          <span class="ip-skew-tag">品牌配色</span>
          <div class="ip-pano-swatches" aria-label="品牌标准四色">
            <i style="background:${colors.color}" title="品牌主色 ${colors.color}"></i>
            <i style="background:${colors.accent}" title="品牌强调色 ${colors.accent}"></i>
            <i style="background:${colors.paper}" title="纸面底色 ${colors.paper}"></i>
            <i style="background:${colors.pale}" title="辅助浅底 ${colors.pale}"></i>
          </div>
        </div>
      </div>

      ${showPalettePicker && paletteChoices.length ? `<div class="ip-palette-switcher" aria-label="切换标准色卡">
        ${paletteChoices.map((choice, idx) => {
          const active = sameColors(colors, choice.colors);
          return `<button type="button" class="ip-scheme-pill ${active ? 'on' : ''}" data-action="ip-pick-scheme" data-value="${idx}">
            <i style="background:${choice.colors.color}"></i><i style="background:${choice.colors.accent}"></i>
            <span>${esc(choice.name)}</span>
            ${choice.recommended ? '<em class="rec-dot">推荐</em>' : ''}
          </button>`;
        }).join('')}
      </div>` : ''}

      <div class="ip-pano-section">
        <div class="ip-pano-sec-head">
          <span class="ip-skew-tag">角色与公众号场景</span>
          <small>选定 IP 后，配色、名片与正文插图全套联动</small>
        </div>
        <div class="ip-scene-trio">
          <div class="ip-scene-box">
            <div class="ip-scene-preview theater">
              <div class="scene-avatar-chip">${miniThumb}</div>
              <div class="scene-prop-card"><i></i><i></i><b style="background:${colors.accent}"></b></div>
            </div>
            <span class="scene-pill" style="background:${colors.accent};color:${onAccent}">实操小剧场</span>
            <small>步骤/案例段：角色亲自演示</small>
          </div>
          <div class="ip-scene-box">
            <div class="ip-scene-preview presenter">
              <div class="scene-chart-bars">
                <b style="width:82%;background:${colors.color}"></b>
                <b style="width:48%;background:${colors.accent}"></b>
              </div>
              <div class="scene-avatar-chip corner">${miniThumb}</div>
            </div>
            <span class="scene-pill" style="background:${colors.accent};color:${onAccent}">干货指点图</span>
            <small>对比/总结段：角色在侧指重点</small>
          </div>
          <div class="ip-scene-box">
            <div class="ip-scene-preview cover-card" style="background:${colors.color};color:${onPrimary}">
              <div class="scene-cover-copy"><b>封面标题</b><i style="background:${colors.accent}"></i></div>
              <div class="scene-avatar-chip">${miniThumb}</div>
            </div>
            <span class="scene-pill" style="background:${colors.accent};color:${onAccent}">公众号封面</span>
            <small>2.35:1 推送封面品牌统一</small>
          </div>
        </div>
      </div>

      <div class="ip-pano-fixtures">
        <div class="ip-fixture-chip">
          <small>开篇名片（自动挂载）</small>
          <div class="fixture-mini-banner">
            <div class="scene-avatar-chip tiny">${miniThumb}</div>
            <div><strong>${esc(name)}</strong><span>${esc(headline.slice(0, 16))}</span></div>
          </div>
        </div>
        <div class="ip-fixture-chip">
          <small>文末收尾（自动挂载）</small>
          <div class="fixture-mini-follow" style="background:${colors.color};color:${onPrimary}">
            <span>关注 ${esc(name)}</span>
            <i style="background:${colors.accent}"></i>
          </div>
        </div>
      </div>
    </div>
  </div>`;
}

// 4-Input Clean IP Creator Dialog Body
export function ipCreatorDialogBody(studio) {
  const { ip, busy, profileId } = studio;
  const sourceMode = ip.sourceMode || (!ip.referencePhoto && ip.appearance && profileId ? 'virtual' : 'photo');
  const currentStyle = ip.portraitStyle || IP_STYLES[0].id;
  const paletteChoices = studio.brandChoices || buildIpPaletteChoices({
    name: ip.name, bio: ip.bio, extractedIdeas: studio.paletteIdeas,
  });
  const activeColors = studio.articleStyle?.colors || paletteChoices[0].colors;
  const references=avatarReferenceOptions(studio);
  const reference=selectedAvatarReference(studio);
  const referenceChoice=studio.avatarReferenceChoice==='text' ? 'text' :
    (references.find(option=>option.id===studio.avatarReferenceChoice) || references[0])?.id || 'text';
  const canGenerateAvatar = !busy && Boolean(reference || ip.appearance?.trim());

  return `<div class="ip-creator-sheet">
    <div class="ip-creator-form">
      <div class="ip-creator-block">
        <div class="ip-step-label"><span>1</span><strong>角色形象来源</strong></div>
        <div class="ip-source-tabs" role="tablist">
          <button type="button" role="tab" class="${sourceMode === 'photo' ? 'on' : ''}" data-action="ip-source-mode" data-value="photo">上传照片 / 参考图</button>
          <button type="button" role="tab" class="${sourceMode === 'virtual' ? 'on' : ''}" data-action="ip-source-mode" data-value="virtual">虚拟角色（文字描述）</button>
        </div>

        ${sourceMode === 'photo' ? `<div class="ip-photo-row">
          <div class="ip-photo-thumb">
            ${ip.image || ip.referencePhoto ? `<img src="${esc(safeUrl(ip.image || ip.referencePhoto, true))}" alt="角色形象">` : `<span>${icon('user', 26)}</span>`}
          </div>
          <div class="ip-photo-controls">
            <label class="btn small ip-upload-label">
              ${icon('upload', 14)}<span>${ip.referencePhoto ? '更换参考图' : '选择本人照片或角色图'}</span>
              <input class="sr-only" type="file" data-studio-image="referencePhoto" accept="image/png,image/jpeg,image/webp,image/gif,image/avif,image/bmp">
            </label>
            <input type="text" class="ip-inline-note" data-studio-field="appearance" maxlength="120" value="${esc(ip.appearance || '')}" placeholder="可选补充辨识特征：如 短发、细银框眼镜">
          </div>
        </div>` : `<div class="ip-virtual-box">
          <textarea rows="2" data-studio-field="appearance" maxlength="200" placeholder="描述你想要的虚拟形象：例如「戴细银框眼镜、穿深灰T恤的短发产品经理」或「背绿色邮差包的小黄鸭」">${esc(ip.appearance || '')}</textarea>
          <div class="ip-virtual-ref">
            <label class="text-btn ip-upload-label">${icon('upload', 13)}<span>${ip.referencePhoto ? '已附参考图（点击更换）' : '也可以附一张参考图（选填）'}</span>
              <input class="sr-only" type="file" data-studio-image="referencePhoto" accept="image/png,image/jpeg,image/webp">
            </label>
          </div>
        </div>`}
      </div>

      <div class="ip-creator-block">
        <div class="ip-step-label"><span>2</span><strong>选择固定画风</strong></div>
        <div class="ip-style-cards ip-style-examples" role="radiogroup" aria-label="选择画风">
          ${IP_STYLES.map(item => {
            const on = currentStyle === item.id;
            return `<label class="ip-style-card ${on ? 'on' : ''}">
              <input type="radio" class="sr-only" name="portrait-style" data-studio-field="portraitStyle" value="${esc(item.id)}" ${on ? 'checked' : ''}>
              <img src="${esc(ipStyleExample(item.id))}" alt="" width="360" height="360">
              <strong>${esc(item.label)}</strong>
              <small>${esc(item.desc)}</small>
            </label>`;
          }).join('')}
        </div>
      </div>

      <div class="ip-creator-block">
        <div class="ip-step-label"><span>3</span><strong>名称与主做方向（简介）</strong></div>
        <div class="ip-name-bio-grid">
          <label class="field">IP 名称
            <input type="text" data-studio-field="name" maxlength="32" value="${esc(ip.name || '')}" placeholder="例如：净弘AGI">
          </label>
          <label class="field">主做方向 / 简介（会印在你的 IP 卡与公众号名片上）
            <input type="text" data-studio-field="bio" maxlength="80" value="${esc(ip.bio || '')}" placeholder="例如：教你如何用好 AI 变现 ｜ 10 年产品经理">
          </label>
        </div>
      </div>

      <div class="ip-creator-block">
        <div class="ip-step-label">
          <span>4</span><strong>生成形象与选择标准色卡</strong>
        </div>
        <div class="ip-avatar-reference-picker">
          <label class="field">本次头像参考
            <select data-avatar-reference-choice ${busy?'disabled':''}>
              ${[...references,{id:'text',label:'按文字描述生成'}].map(({id,label})=>
                `<option value="${id}" ${referenceChoice===id?'selected':''}>${label}</option>`).join('')}
            </select>
          </label>
          ${reference?`<img src="${esc(safeUrl(reference,true))}" alt="本次选中的头像参考图">`:''}
          <label class="btn small ip-upload-label">${icon('upload',14)}<span>选择参考图</span>
            <input class="sr-only" type="file" data-studio-image="avatarReferenceUpload" accept="image/png,image/jpeg,image/webp" ${busy?'disabled':''}>
          </label>
        </div>
        <label class="field">生成要求（选填）
          <textarea rows="2" data-studio-field="avatarDirection" maxlength="240" ${busy?'disabled':''}
            placeholder="例如：保留银框眼镜，穿深蓝上衣，正面自然微笑">${esc(ip.avatarDirection || '')}</textarea>
        </label>
        <div class="ip-name-bio-grid">
          <label class="field">头像背景
            <select data-studio-field="avatarBackground" ${busy?'disabled':''}>
              ${avatarBackgrounds.map(([id,label])=>`<option value="${id}" ${(ip.avatarBackground || 'auto')===id?'selected':''}>${label}</option>`).join('')}
            </select>
          </label>
          <label class="field">自定义背景（选填）
            <input type="text" data-studio-field="avatarBackgroundDetail" maxlength="180" ${busy?'disabled':''}
              value="${esc(ip.avatarBackgroundDetail || '')}" placeholder="例如：淡紫渐变，右后方有一盏台灯">
          </label>
        </div>
        <p class="hint">参考图用来保留人物特征。填了自定义描述就按描述生成，留空则使用所选背景。</p>
        <div>
          ${button('ip-studio-generate-asset', ip.image ? '重绘 IP 头像' : 'AI 生成 IP 头像', {
            value:'avatar', glyph:'spark', classes:'btn accent small ip-gen-avatar-btn', attrs:canGenerateAvatar ? '' : 'disabled',
          })}
        </div>
        <div id="ip-live-card-mount">
          ${renderIpPanoramaHtml(
            { id:profileId || 'preview', name:ip.name || '你的 IP 名称', image:ip.image || ip.referencePhoto, colors:activeColors, dna:ip },
            { paletteChoices, showPalettePicker:true }
          )}
        </div>
      </div>
      <details class="ip-creator-block ip-placements-picker" ${studio.placementPickerOpen?'open':''}>
        <summary>选择开篇名片</summary>
        <div data-ip-placement-options>${renderIpPlacementOptions(studio)}</div>
      </details>
    </div>

    <div class="ip-profile-actions">
      <p class="hint" data-studio-feedback role="status"></p>
      ${profileId ? button('ip-delete', '删除', { value:profileId, classes:'btn quiet', glyph:'trash' }) : ''}
      ${button('close', '取消', { classes:'btn' })}
      ${button('ip-creator-board', '下一步 · 配图画板', {
        glyph:'arrow', classes:'btn primary', attrs:busy ? 'disabled' : '',
      })}
    </div>
  </div>`;
}

// Rasterizes a rendered .ip-panorama DOM card into a high-res 2x PNG Blob for user download!
export async function exportIpPanoramaPng(cardElement) {
  const clone = cardElement.cloneNode(true);
  clone.querySelector('.ip-palette-switcher')?.remove();
  // Inline any local /api/assets or ./images into data URLs so SVG foreignObject renders cleanly
  await Promise.all([...clone.querySelectorAll('img')].map(async img => {
    const src = img.getAttribute('src') || '';
    if (!src || src.startsWith('data:')) return;
    const response = await fetch(new URL(src, location.href));
    const blob = await response.blob();
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('图片读取失败'));
      reader.readAsDataURL(blob);
    });
    img.setAttribute('src', dataUrl);
  }));

  const host = document.createElement('div');
  host.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml');
  // Copy computed styles inline onto every node inside host so standalone SVG renders identically
  Object.assign(host.style, { width:'440px', position:'fixed', left:'-10000px', top:'0', padding:'0', margin:'0' });
  host.append(clone);
  document.body.append(host);

  const inlineComputed = node => {
    const cs = getComputedStyle(node);
    const props = [
      'display','position','top','right','bottom','left','width','height','min-width','min-height','max-width','max-height',
      'margin','padding','border','border-radius','background','background-color','background-image','color',
      'font-family','font-size','font-weight','font-style','line-height','letter-spacing','text-align',
      'box-sizing','overflow','object-fit','box-shadow','gap','grid-template-columns','align-items','justify-content',
      'flex','flex-direction','flex-wrap','transform','opacity','white-space',
    ];
    node.style.cssText = props.map(p => `${p}:${cs.getPropertyValue(p)}`).join(';');
    for (const child of node.children) inlineComputed(child);
  };

  let height;
  let serialized;
  try {
    await Promise.all([...clone.querySelectorAll('img')].map(img => img.decode().catch(() => {})));
    inlineComputed(clone);
    height = Math.ceil(clone.getBoundingClientRect().height);
    host.style.position = 'static';
    serialized = new XMLSerializer().serializeToString(host);
  } finally {
    host.remove();
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="440" height="${height}"><foreignObject width="100%" height="100%">${serialized}</foreignObject></svg>`;
  const image = new Image();
  image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = 880;
  canvas.height = height * 2;
  const ctx = canvas.getContext('2d');
  ctx.scale(2, 2);
  ctx.drawImage(image, 0, 0);
  return new Promise((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('导出资产卡失败')), 'image/png'));
}
