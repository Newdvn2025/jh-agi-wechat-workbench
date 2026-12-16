import './footer-settings.css';
import { renderAiLoadingBanner, renderDiagnosticErrorCard } from './ai-diagnostics.js';
import { colorsFor } from './appearance.js';
import { esc } from './document.js';
import { requestAI } from './format-ui.js';
import { ipFooter, ipFooters, isIpStarFooter, ipStarPosterSteps, ipStarSteps } from './ip-placements.js';
import { fitStudioImage } from './ip-studio.js';
import { paperSurface } from './paper.js';
import { generateStarPoster, starPosterDemo } from './ip-star-poster.js';

const choices = [
  ['none','不加文末'],
  ...ipFooters,
];
const descriptions = {
  none:'正文直接结束。',
  ipcard:'用账号角色和一句关注理由收尾。',
  starhero:'用醒目的品牌色和角色图带出星标引导。',
  stargrid:'把设置步骤排成并列的小卡片。',
  starposter:'用你的 IP 生成整张关注星标海报。',
  follow:'说清楚关注后能读到什么。',
  bio:'介绍作者是谁，以及长期写什么。',
  star:'用简短的步骤提醒读者设置星标。',
  note:'收束文章，留一句寄语或一个问题。',
  image:'用全宽配图结束文章，可加一句说明。',
};
const bodyLabels = {
  ipcard:'关注引导',
  follow:'关注引导',
  bio:'补充文案',
  note:'结尾文案',
  image:'图片说明',
};

export function openFooterSettings({
  showDialog,button,source='',style={},onApply,footerAssets=[],onStoreImage,draftId,
}) {
  const ip = style.ip || {};
  const selected = choices.some(([key])=>key===ip.footerLayout) ? ip.footerLayout : style.ending?.trim() ? 'note' : 'none';
  const copy = {...ip.footerCopy};
  copy[selected]={footerTitle:ip.footerTitle || '',cta:ip.cta || style.ending || ''};
  let image=ip.footerImage || '';
  let poster=ip.footerPoster || '';
  let busy=false;
  const assets=footerAssets.filter(asset=>typeof asset?.src==='string' && asset.src);
  const assetOptions=assets.map(({name},index)=>'<option value="'+index+'">'+esc(name || '文章配图')+'</option>').join('');
  showDialog('文章文末',`<form id="article-footer-form">
    <fieldset class="article-footer-presets">
      <legend>文末样式</legend>
      <div class="article-footer-gallery">${choices.map(([key,label])=>`<label class="article-footer-option">
        <input class="sr-only" type="radio" name="layout" value="${key}" ${key===selected?'checked':''}>
        <span class="article-footer-thumb" data-footer-thumbnail="${key}" aria-hidden="true"></span>
        <span class="article-footer-option-text">${esc(label)}</span>
      </label>`).join('')}</div>
    </fieldset>
    <div class="article-footer-layout">
      <div class="article-footer-edit">
        <p class="hint" data-footer-description></p>
        <div data-footer-fields>
          <label class="field">标题 <input name="title" maxlength="80" placeholder="留空则使用样式默认标题"></label>
          <label class="field"><span data-footer-body-label></span><textarea name="body" rows="4" maxlength="300"></textarea></label>
          <div data-footer-identity>
            <label class="field">作者或公众号名 <input name="author" maxlength="40" value="${esc(ip.footerAuthor ?? ip.name)}"></label>
            <label class="field">一句简介 <input name="bio" maxlength="120" value="${esc(ip.footerBio ?? ip.tagline ?? ip.bio)}"></label>
          </div>
          <div class="article-footer-art">
            <div class="article-footer-image-row">${assetOptions ? '<label class="field">从配图库选择<select name="asset"><option value="">选择配图</option>'+assetOptions+'</select></label>' : ''}
              <label class="field">上传图片 <input type="file" name="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif,image/bmp"></label>
            </div>
            <label class="field" data-footer-image-alt hidden>图片替代文字（选填） <input name="alt" maxlength="80" value="${esc(ip.footerImageAlt)}"></label>
            <button type="button" class="text-btn" data-footer-remove hidden>移除图片</button>
          </div>
        </div>
      </div>
      <section class="article-footer-preview" aria-labelledby="footer-preview-label">
        <h3 id="footer-preview-label">文末预览</h3><div data-footer-preview></div>
      </section>
    </div>
    <div role="status" data-footer-status></div>
    <div class="dialog-actions wrap">
      ${button('close','取消',{classes:'btn'})}
      <button type="button" class="btn" data-footer-ai>AI 推荐文案</button>
      <button type="button" class="btn" data-footer-generate-poster hidden>AI 生成整张星标海报</button>
      <button type="button" class="btn quiet" data-footer-remove-poster hidden>移除海报</button>
      <button type="submit" class="btn primary">应用到文章</button>
    </div>
  </form>`,'article-footer-dialog');

  const form=document.querySelector('#article-footer-form');
  const dialog=form.closest('dialog');
  const fields=form.elements;
  const status=form.querySelector('[data-footer-status]');
  const preview=form.querySelector('[data-footer-preview]');
  const ai=form.querySelector('[data-footer-ai]');
  const generatePoster=form.querySelector('[data-footer-generate-poster]');
  const removePoster=form.querySelector('[data-footer-remove-poster]');
  const remove=form.querySelector('[data-footer-remove]');
  const submit=form.querySelector('[type="submit"]');
  const isOpen=()=>form.isConnected && dialog.open;
  const colors=colorsFor(style);
  let lastLayout=selected;
  let lastThumbImage;
  const setFooterStatus = text => {
    status.innerHTML = text ? `<p class="hint">${esc(text)}</p>` : '';
  };
  Object.assign(preview.style,paperSurface(style.paperTexture,colors));
  fields.layout.value=selected;

  function collect() {
    return {
      ...ip,footerLayout:fields.layout.value,footerTitle:fields.title.value.trim(),cta:fields.body.value.trim(),
      footerAuthor:fields.author.value.trim(),footerBio:fields.bio.value.trim(),
      footerImage:image,footerImageAlt:image ? fields.alt.value.trim() : '',footerPoster:poster,
    };
  }

  function refresh() {
    const footer=collect();
    const layout=footer.footerLayout;
    const starLayout=isIpStarFooter(layout);
    const fullPoster=layout==='starposter';
    if (lastThumbImage!==image) {
      lastThumbImage=image;
      for (const thumbnail of form.querySelectorAll('[data-footer-thumbnail]')) {
        const preset=thumbnail.dataset.footerThumbnail;
        if (preset==='none') {
          thumbnail.textContent='正文结束';
          continue;
        }
        if (preset==='starposter') {
          const example=new Image();
          example.src=starPosterDemo;
          example.className='ip-star-poster-demo';
          example.alt='';
          thumbnail.replaceChildren(example);
          continue;
        }
        const sample=ipFooter({
          name:ip.name || '专栏名称',bio:ip.bio || '一句话介绍专栏',
          footerLayout:preset,
          footerImage:preset==='image' ? image || '/images/coast.jpg' : '',
        },ip.image,colors);
        if (sample) {
          sample.classList.add('article-footer-thumb-content');
          sample.style.marginTop='0';
          thumbnail.replaceChildren(sample);
        }
      }
    }
    form.querySelector('[data-footer-fields]').hidden=layout==='none';
    form.querySelector('[data-footer-identity]').hidden=layout==='image';
    form.querySelector('[data-footer-image-alt]').hidden=!image;
    form.querySelector('.article-footer-art').hidden=fullPoster;
    form.querySelector('[data-footer-description]').textContent=descriptions[layout];
    form.querySelector('[data-footer-body-label]').textContent=starLayout?'设置步骤（每行一步）':bodyLabels[layout] || '';
    remove.hidden=!image;
    ai.hidden=layout==='none' || starLayout;
    ai.disabled=busy || !source.trim();
    generatePoster.hidden=!fullPoster;
    generatePoster.disabled=busy || !(ip.image || ip.referencePhoto) || !(footer.footerAuthor || ip.name);
    generatePoster.textContent=poster?'重绘整张星标海报':'AI 生成整张星标海报';
    removePoster.hidden=!fullPoster || !poster;
    removePoster.disabled=busy;
    submit.disabled=busy;
    const rendered=ipFooter(footer,footer.image,colors);
    if (fullPoster && !poster) {
      const example=new Image();
      example.src=starPosterDemo;
      example.className='ip-star-poster-demo';
      example.alt='角色破框的关注星标海报示例';
      const caption=document.createElement('p');
      caption.className='hint';
      caption.textContent=ip.image || ip.referencePhoto ? '风格示例 · 生成后换成你的 IP 海报。' : '风格示例 · 请先为文章选用一个 IP。';
      preview.replaceChildren(example,caption);
    } else if (rendered) {
      rendered.style.marginTop='0';
      preview.replaceChildren(rendered);
    } else {
      const empty=document.createElement('p');
      empty.className='hint';
      empty.textContent=layout==='image' ? '选择或上传图片后，这里会显示文末。' : '这篇文章不添加文末。';
      preview.replaceChildren(empty);
    }
  }

  function fillCopy(layout) {
    fields.title.value=copy[layout]?.footerTitle || '';
    fields.body.value=copy[layout]?.cta || (layout==='starposter' ? ipStarPosterSteps : isIpStarFooter(layout) ? ipStarSteps : '');
  }

  form.querySelector('.article-footer-gallery').addEventListener('change',()=>{
    copy[lastLayout]={footerTitle:fields.title.value,cta:fields.body.value};
    lastLayout=fields.layout.value;
    fillCopy(lastLayout);
    setFooterStatus('');
    refresh();
  });
  for (const name of ['title','body','author','bio','alt']) fields[name].addEventListener('input',refresh);
  fields.asset?.addEventListener('change',()=>{
    const item=assets[Number(fields.asset.value)];
    if (!fields.asset.value || !item) return;
    image=item.src;
    fields.alt.value=item.name || '';
    setFooterStatus('已选择配图库中的图片。');
    refresh();
  });
  fields.file.addEventListener('change',async ()=>{
    const file=fields.file.files[0];
    if (!file || busy) return;
    busy=true;
    status.innerHTML=renderAiLoadingBanner('正在压缩并保存图片…','');
    refresh();
    try {
      const inline=await fitStudioImage(file);
      const name=file.name.replace(/\.[^.]+$/,'');
      const stored=onStoreImage ? await onStoreImage(inline,{name}) : inline;
      if (!isOpen()) return;
      image=stored;
      fields.alt.value=name;
      if (fields.asset) fields.asset.value='';
      setFooterStatus('✓ 图片已就绪。');
    } catch(error) {
      if (isOpen()) status.innerHTML=renderDiagnosticErrorCard(error,{compact:true,action:'上传文末图片'});
    } finally {
      busy=false;
      if (isOpen()) {
        fields.file.value='';
        refresh();
      }
    }
  });
  remove.addEventListener('click',()=>{
    image='';
    fields.alt.value='';
    if (fields.asset) fields.asset.value='';
    setFooterStatus('');
    refresh();
  });
  removePoster.addEventListener('click',()=>{
    poster='';
    setFooterStatus('');
    refresh();
  });
  generatePoster.addEventListener('click',async()=>{
    if (busy || fields.layout.value!=='starposter') return;
    busy=true;
    const footer=collect();
    const controls=[...form.querySelectorAll('input:not(:disabled),textarea:not(:disabled),select:not(:disabled)')];
    controls.forEach(control=>{control.disabled=true;});
    status.innerHTML=renderAiLoadingBanner('正在结合你的 IP 绘制关注星标海报…','预计需要 18–35 秒，请稍候…');
    refresh();
    try {
      const {image:generated,warning}=await generateStarPoster(footer,colors,{draftId,characterStyle:ip.style});
      if (!isOpen()) return;
      poster=generated;
      setFooterStatus(warning || '✓ 海报已生成，可以应用到文章。');
    } catch(error) {
      if (isOpen()) status.innerHTML=renderDiagnosticErrorCard(error,{compact:true,action:'AI 生成星标海报'});
    } finally {
      busy=false;
      if (isOpen()) {
        controls.forEach(control=>{control.disabled=false;});
        refresh();
      }
    }
  });
  ai.addEventListener('click',async ()=>{
    if (busy || !source.trim()) return;
    const {footerLayout,footerAuthor,footerBio}=collect();
    const originalTitle=fields.title.value;
    const originalBody=fields.body.value;
    busy=true;
    status.innerHTML=renderAiLoadingBanner('正在按文章内容推荐文末文案…','预计 5–12 秒…');
    refresh();
    try {
      const {footer}=await requestAI('format',{
        mode:'footer',source,context:{layout:footerLayout,author:footerAuthor,bio:footerBio},
      },{action:'AI 推荐文末文案'});
      if (!isOpen() || fields.layout.value!==footerLayout) return;
      if (!footer || (typeof footer.title!=='string' && typeof footer.body!=='string')) {
        throw new Error('模型没有返回可用的文末文案，请重试。');
      }
      if (fields.title.value===originalTitle && typeof footer.title==='string') fields.title.value=footer.title.slice(0,80);
      if (fields.body.value===originalBody && typeof footer.body==='string') fields.body.value=footer.body.slice(0,300);
      setFooterStatus('✓ 已填入推荐文案，可以修改后应用。');
    } catch(error) {
      if (isOpen()) status.innerHTML=renderDiagnosticErrorCard(error,{compact:true,action:'AI 推荐文末文案'});
    } finally {
      busy=false;
      if (isOpen()) refresh();
    }
  });
  form.addEventListener('submit',event=>{
    event.preventDefault();
    if (busy) return;
    const footer=collect();
    if (footer.footerLayout==='image' && !footer.footerImage) {
      setFooterStatus('请先选择或上传一张文末图片。');
      return;
    }
    copy[footer.footerLayout]={footerTitle:footer.footerTitle,cta:footer.cta};
    dialog.close();
    onApply({...style,ip:{...footer,footerCopy:copy}});
  });
  fillCopy(selected);
  refresh();
}
