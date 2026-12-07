import { esc } from './document.js';
import { ipFooters, ipHeaders } from './ip-placements.js';
import { button, icon } from './ui.js';

const shotLabels = { opening:'开篇', chapter:'章节', ending:'文末' };
const imageStyles = ['跟随 IP 风格','手绘解释图','编辑插画','纸雕拼贴','复古双色印刷','柔和 3D'];
const input = (label, key, value, { lines = 0, placeholder = '', limit = 120 } = {}) => {
  const attrs = `data-studio-field="${key}" maxlength="${limit}" placeholder="${esc(placeholder)}"`;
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
    ${input(ip.footerLayout==='star'?'星标步骤（每行一步）':'文末引导文案','cta',ip.cta,{lines:3,limit:220,placeholder:ip.footerLayout==='star'?'写下读者需要做的操作，一行写一步。':'说清楚为什么关注，或者写一句给读者的话。'})}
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
    <label class="field">这组配图的画风<select data-studio-visual-style>${imageStyles.map(name=>
      `<option ${visualStyle===name?'selected':''}>${name}</option>`).join('')}</select></label>
    </fieldset>
    <div class="studio-prompt-actions">${button('ip-studio-regenerate','生成配图方案',{glyph:'spark',classes:'btn primary small',attrs:busy?'disabled':''})}
    ${shots.length ? button('ip-studio-copy','复制全部',{glyph:'copy',classes:'btn small'})+button('ip-studio-download','下载清单',{glyph:'download',classes:'btn small'}) : ''}</div>
    <p class="hint studio-status" data-studio-status role="status">${dirty ? '设定或画风已调整，重新生成可更新提示词。' : shots.length ? `共 ${shots.length} 张配图，可以在预览中定位。` : '先挑需要配图的位置，再根据当前稿生成。'}</p>
    <div class="studio-shots">${shots.map((shot,index)=>`<details class="studio-shot" ${index===0?'open':''}>
      <summary><span>${shotLabels[shot.kind]}</span><strong>${esc(shot.heading || shot.placement)}</strong></summary>
      <p class="hint">${esc(shot.placement)}</p><p>${esc(shot.purpose)}</p>
      <textarea rows="7" readonly aria-label="${esc((shot.heading || shot.placement)+'提示词')}">${esc(shot.prompt)}</textarea>
      ${shot.image ? `<p class="hint">${shot.inserted?'已固定插在正文对应位置':'已保存 · 待插入正文'}</p><img class="studio-result-image" src="${esc(shot.image)}" alt="${esc(shot.purpose)}"><a class="btn small" download href="${esc(shot.image)}">下载图片</a>` : ''}
      <div class="studio-prompt-actions">
      ${!dirty ? button('ip-studio-generate-shot',shot.image?'重绘并替换':'生成并插入对应位置',{value:shot.id,classes:shot.image?'btn small':'btn primary small',attrs:busy?'disabled':''}) : ''}
      ${shot.image && !shot.inserted && !studio.demo ? button('ip-studio-insert-shot','插入正文',{value:shot.id,classes:'btn small',attrs:busy?'disabled':''}) : ''}
      ${button('ip-studio-copy-shot','复制这张提示词',{value:shot.id,glyph:'copy',classes:'text-btn'})}
      ${!dirty ? button('ip-studio-jump','定位到预览',{value:shot.id,classes:'text-btn'}) : ''}</div></details>`).join('')}</div>`;
}

const portraitStyles = [
  ['编辑手绘', '编辑手绘', '墨线留白 · 知识干货首选'],
  ['柔和 3D', '柔和 3D', '温润立体 · 亲切有温度'],
  ['纸雕拼贴', '纸雕拼贴', '肌理层次 · 文艺杂志感'],
  ['复古双色印刷', '复古双色印刷', '鲜明利落 · 观点评论风'],
  ['像素插画', '像素插画', '复古极客 · 科技数码风'],
];

// Standalone 3-step guided IP builder used from「我的」and when the illustration drawer needs a new character.
export function ipProfileBody(studio, advanced = false) {
  const {ip, busy, designPrompt, profileId, candidates} = studio;
  const real = ip.type === 'real';
  const subjectReady = real ? ip.referencePhoto || ip.image : ip.referencePhoto || ip.appearance?.trim();
  const currentStyle = ip.portraitStyle || '编辑手绘';
  return `<div class="ip-profile-editor"><fieldset class="ip-profile-fields" ${busy?'disabled':''}>
    <section class="ip-profile-basics">
      <div class="ip-step-label"><span>1</span><strong>告诉我们这是怎样的 IP</strong></div>
      ${selection('IP 类型','type',ip.type,[['real','真人 IP'],['virtual','虚拟 IP']])}
      ${input('IP 名称','name',ip.name,{limit:40,placeholder:'例如：阿青老师 / 河湾小鸭'})}
      ${input('IP 定位与用途','role',ip.role,{limit:100,placeholder:'例如：讲公众号写作，主要用于开篇和章节配图'})}
      ${input(real ? '希望保留的外观（选填）' : '角色形象', 'appearance',ip.appearance,{lines:2,limit:280,placeholder:real ? '例如：短发、圆框眼镜、米色风衣' : '例如：一只戴红围巾、背帆布包的黄色小鸭'})}
      <div class="ip-reference-grid">
        <div>
          ${file(real ? (ip.image ? '更换真人参考照（选填）' : '清晰真人参考照') : '角色形象参考（选填）','referencePhoto',ip.referencePhoto)}
          ${ip.referencePhoto ? `<img src="${esc(ip.referencePhoto)}" alt="形象参考预览">` : ''}
          <p class="hint">${real ? '选择一张五官清楚的照片。' : '提供角色的轮廓、比例和辨识特征。也可以只写描述。'}</p>
        </div>
        <div>
          ${file('画风参考（选填）','styleReference',ip.styleReference)}
          ${ip.styleReference ? `<img src="${esc(ip.styleReference)}" alt="画风参考预览">` : ''}
          <p class="hint">参考色彩、材质和画法。</p>
        </div>
      </div>
    </section>
    <section class="ip-profile-art">
      <div class="ip-step-label"><span>2</span><strong>生成候选，选定主形象</strong></div>
      <div class="ip-style-cards" role="radiogroup" aria-label="画风选择">
        ${portraitStyles.map(([id, label, desc]) => {
          const on = currentStyle === id;
          return `<label class="ip-style-card ${on ? 'on' : ''}">
            <input type="radio" class="sr-only" name="portrait-style" data-studio-field="portraitStyle" value="${esc(id)}" ${on ? 'checked' : ''}>
            <strong>${esc(label)}</strong><small>${esc(desc)}</small>
          </label>`;
        }).join('')}
      </div>
      <div class="studio-prompt-actions">
        ${button('ip-studio-generate-asset',candidates.length ? '再生成一个方案' : '生成形象方案',{value:'avatar',glyph:'spark',classes:'btn small',attrs:!busy && subjectReady?'':'disabled'})}
      </div>
      <div class="ip-candidate-grid">
        ${[...new Set([ip.image,...candidates].filter(Boolean))].map((src,index)=>`<button type="button" class="ip-candidate ${ip.image===src?'on':''}" data-action="ip-studio-pick-avatar" data-value="${esc(src)}" aria-pressed="${ip.image===src}" ${busy?'disabled':''}>
          <img src="${esc(src)}" alt="形象方案 ${index+1}"><span>${ip.image===src?'已选为主形象':'选为主形象'}</span>
        </button>`).join('')}
      </div>
      <div class="ip-step-label"><span>3</span><strong>查看三视图与配图样张</strong></div>
      <p class="hint">保存后，「我的 IP」会保留角色设定、选定的主形象，以及已生成的三视图和样张。文章配图会使用主形象、三视图和角色设定。</p>
      <div class="studio-prompt-actions">
        ${button('ip-studio-generate-asset',ip.views ? '重新生成三视图' : '生成全身三视图',{value:'views',classes:'btn small',attrs:busy||!ip.image?'disabled':''})}
        ${button('ip-studio-generate-asset',ip.samples?.length ? '再生成一张样张' : '生成场景样张',{value:'sample',classes:'btn small',attrs:busy||!ip.image?'disabled':''})}
      </div>
      ${ip.views ? `<img class="studio-result-image" src="${esc(ip.views)}" alt="角色正面、侧面与背面设定图">` : ''}
      ${ip.samples?.length ? `<div class="ip-candidate-grid">${ip.samples.map((src,index)=>`<img class="studio-result-image" src="${esc(src)}" alt="场景样张 ${index+1}">`).join('')}</div>` : ''}
    </section>
    <details class="ip-profile-more" ${advanced ? 'open' : ''}>
      <summary>进阶锚点设定（可选）</summary>
      ${input('栏目一句话介绍','bio',ip.bio,{limit:100,placeholder:'例如：每周拆解一篇公众号写作实战'})}
      ${input('必须保留的元素','anchors',ip.anchors,{limit:200,placeholder:'例如：圆框眼镜、帆布包'})}
      ${input('画风细节补充','style',ip.style,{limit:160,placeholder:'例如：细线条，保留大面积留白'})}
      ${input('可以变化的部分','variation',ip.variation,{limit:160,placeholder:'例如：姿势、动作和场景随文章变化'})}
      ${input('避免出现的改动','avoid',ip.avoid,{limit:160,placeholder:'例如：不加帽子，不出现其他角色'})}
      <div class="studio-prompt-actions">${button('ip-studio-design-prompt','生成设定图提示词',{glyph:'spark',classes:'btn small'})}
      ${designPrompt ? button('ip-studio-copy-design','复制',{glyph:'copy',classes:'btn small'}) : ''}</div>
      ${designPrompt ? `<label class="field">角色设定图提示词<textarea rows="6" data-studio-design-prompt readonly>${esc(designPrompt)}</textarea></label>` : ''}
    </details>
    </fieldset>
    <div class="ip-profile-actions">
      <p class="hint" data-studio-feedback role="status"></p>
      ${profileId ? button('ip-delete','删除',{value:profileId,classes:'btn quiet',glyph:'trash'}) : ''}
      ${button('close','取消',{classes:'btn'})}
      ${button('ip-studio-save',studio.returnToArticle || studio.returnToAi ? '保存并用于配图' : '保存我的 IP',{glyph:'check',classes:'btn primary',attrs:busy?'disabled':''})}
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
