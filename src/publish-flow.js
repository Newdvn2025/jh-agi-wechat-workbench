import { imageDataUrl, listAssets, storeAsset } from './assets.js';
import { esc, readImage, resolveArticleDiagrams } from './document.js';
import { requestAI } from './format-ui.js';
import { prepareWechatArticle } from './wechat-article.js';
import { requestWechat } from './wechat-client.js';

export function openPublishDialog({showDialog,button,source,article,draft,onSave,onBack}) {
  const saved=draft.publication || {};
  showDialog('发布流水线 · 公众号草稿',`<div class="publish-flow">
    <div class="publish-form">
      <p class="hint" data-wechat-connection role="status">正在检查公众号连接…</p>
      <button type="button" class="text-btn" data-publish-check hidden>测试公众号连接</button>
      <label class="field">发布标题<input data-publish-title maxlength="32" value="${esc(saved.title || draft.title.slice(0,32))}"></label>
      <label class="field">作者（选填）<input data-publish-author maxlength="8" value="${esc(saved.author)}"></label>
      <label class="field">摘要<textarea data-publish-digest maxlength="120" rows="3">${esc(saved.digest)}</textarea></label>
      <label class="field">公众号封面<select data-publish-cover-choice><option value="">从本篇已保存的图片中选用</option></select></label>
      <div class="publish-cover"><img data-publish-cover alt="公众号封面" hidden></div>
      <div class="publish-inline"><label class="field">上传封面<input data-publish-upload type="file" accept="image/png,image/jpeg,image/webp"></label></div>
      <details><summary>封面生成提示词</summary>
        <label class="field">描述封面画面<textarea data-publish-prompt maxlength="1600" rows="4">${esc(saved.coverPrompt)}</textarea></label>
      </details>
      <div class="publish-inline">
        <button type="button" class="btn" data-publish-auto>AI 生成标题、摘要和封面</button>
        <button type="button" class="btn" data-publish-text>只生成文案</button>
        <button type="button" class="btn" data-publish-image>只生成封面</button>
      </div>
      <p class="hint" data-publish-status role="status"></p>
      <p class="hint" data-publish-receipt hidden></p>
    </div>
    <div class="publish-preview"><strong>将推送的正文</strong><div data-publish-preview></div></div>
    <div class="dialog-actions">${button('close','保存并关闭',{classes:'btn'})}
      <button type="button" class="btn" data-publish-back>返回文末</button>
      <button type="button" class="btn primary" data-publish-send disabled>推送到公众号草稿箱</button></div>
  </div>`,'publish-dialog');
  const root=document.querySelector('.publish-flow');
  const find=key=>root.querySelector('[data-publish-'+key+']');
  const title=find('title'), author=find('author'), digest=find('digest'), prompt=find('prompt');
  const file=find('upload'), picker=find('cover-choice'), cover=find('cover'), send=find('send'), status=find('status');
  const connection=root.querySelector('[data-wechat-connection]');
  const preview=prepareWechatArticle(article());
  find('preview').replaceChildren(preview);
  let busy=false;
  let configured=false;
  let coverSrc=saved.cover || '';
  let receipt=saved.receipt;
  let assets=[];

  function sync() {
    cover.hidden=!coverSrc;
    if (coverSrc) cover.src=coverSrc; else cover.removeAttribute('src');
    if (assets.some(asset=>asset.src===coverSrc)) picker.value=coverSrc;
    else picker.value='';
    const receiptLine=find('receipt');
    receiptLine.hidden=!receipt?.mediaId;
    receiptLine.textContent=receipt?.mediaId ? '上次草稿编号 '+receipt.mediaId : '';
    root.querySelectorAll('input, textarea, select, [data-publish-text], [data-publish-auto], [data-publish-image], [data-publish-back]')
      .forEach(element=>{element.disabled=busy;});
    send.disabled=busy || !configured || !coverSrc || !title.value.trim() || !digest.value.trim() || Boolean(receipt?.uncertain);
  }
  function snapshot() {
    return {title:title.value.trim(),author:author.value.trim(),digest:digest.value.trim().replace(/\s*\n\s*/g,' '),
      cover:coverSrc,coverPrompt:prompt.value.trim(),receipt};
  }
  function changes() {onSave(snapshot()); sync();}
  function loadOptions() {
    picker.replaceChildren(new Option('从本篇已保存的图片中选用',''),...assets.map(asset=>
      new Option((asset.kind==='cover'?'封面 · ':'')+(asset.name || '已保存图片'),asset.src)));
  }
  function receiptMessage() {
    if (receipt?.uncertain) return '上次推送结果不确定。请先查看公众号草稿箱；当前稿件已暂停重发。';
    if (!receipt?.mediaId) return '';
    if (!receipt.verified) return '已创建草稿，暂未完成读回核对。请打开公众号草稿箱检查。';
    return receipt.formatVerified ? '已推送到草稿箱，标题、摘要和正文样式已读回核对。' : '已推送到草稿箱。微信调整了正文 HTML，请到后台预览实际样式。';
  }
  status.textContent=receiptMessage();
  function acceptCover(src,asset) {
    coverSrc=src;
    if (asset) {assets=[asset,...assets.filter(item=>item.src!==src)];loadOptions();}
    changes();
  }
  async function run(task) {
    if (busy) return;
    busy=true;
    sync();
    try {await task();}
    catch(error) {status.textContent=error.message || '操作失败，请重试。';}
    finally {busy=false;sync();}
  }
  async function generateCopy() {
    status.textContent='正在生成发布标题、摘要与封面提示词…';
    const {publication}=await requestAI('format',{mode:'publication',source});
    title.value=publication.title;
    digest.value=publication.digest;
    prompt.value=publication.coverPrompt;
    changes();
  }
  async function generateCover() {
    if (!prompt.value.trim()) await generateCopy();
    const activeIp = draft.quickStyle?.ip;
    const ipColors = draft.quickStyle?.colors;
    const refSrc = activeIp?.image || activeIp?.referencePhoto || '';
    let references = [];
    if (refSrc) {
      try {
        references = [refSrc.startsWith('data:') ? refSrc : await imageDataUrl(refSrc, { mime:'image/jpeg', maxWidth:1200, maxBytes:2_000_000 })];
      } catch { references = []; }
    }
    const ipCoverRule = activeIp?.name
      ? `采用个人 IP「${activeIp.name}」品牌封面构图：${ipColors?.color ? '以品牌主色 ' + ipColors.color + ' 与强调色 ' + (ipColors.accent || '') + ' 构建简洁高级的背景色块，' : ''}参考图同一角色（画风：${activeIp.portraitStyle || '圆润 3D'}）位于画面右侧 1/3 处做出自信思考或指点重点的半身特写，左侧与居中安全区呈现核心主题意象，严禁绘制任何文字、水印或标志。`
      : '微信公众号文章宽幅封面，约 2.25:1。主体放在居中安全区，避免文字、商标和水印。';
    status.textContent=activeIp?.name ? `正在用「${activeIp.name}」生成品牌公众号封面…` : '正在生成封面。完成后会保存到本地配图库…';
    const {image,asset,warning}=await requestAI('images',{kind:'cover',draftId:draft.id,name:title.value,references,
      prompt:ipCoverRule+prompt.value});
    acceptCover(image,asset);
    status.textContent=warning || '封面已保存。可预览、替换或推送草稿。';
  }
  async function push() {
    if (send.disabled) return;
    await run(async()=>{
      status.textContent='正在准备文章和图片…';
      await resolveArticleDiagrams(preview);
      await new Promise(resolve=>requestAnimationFrame(resolve));
      const content=prepareWechatArticle(preview.cloneNode(true));
      await Promise.all([...content.querySelectorAll('img')].map(async image=>{
        const src=image.getAttribute('src');
        const url=new URL(src,location.href);
        if (url.protocol==='https:' && ['mmbiz.qpic.cn','mmbiz.qlogo.cn'].includes(url.hostname)) return;
        if (/^data:image\/(?:png|jpeg);base64,/i.test(src) && src.length*.75<1_000_000) return;
        image.src=await imageDataUrl(src,{mime:'image/png'});
      }));
      const coverData=await imageDataUrl(coverSrc,{mime:'image/jpeg',maxWidth:1350});
      status.textContent='正在上传图片并写入公众号草稿箱…';
      const meta=snapshot();
      const payload={title:meta.title,author:meta.author,digest:meta.digest,cover:coverData,html:content.outerHTML};
      let response;
      let data;
      try {
        response=await requestWechat('draft',{data:payload});
        data=await response.json();
      } catch {
        receipt={uncertain:true};
        changes();
        throw new Error(receiptMessage());
      }
      if (!response.ok) {
        if (data.uncertain) {receipt={uncertain:true};changes();}
        throw new Error(data.error || '公众号草稿创建失败。');
      }
      receipt=data;
      changes();
      status.textContent=receiptMessage();
    });
  }

  for (const field of [title,author,digest,prompt]) field.addEventListener('input',changes);
  picker.onchange=()=>{if (picker.value) acceptCover(picker.value);};
  file.onchange=()=>run(async()=>{
    if (!file.files[0]) return;
    const asset=await storeAsset(await imageDataUrl(await readImage(file.files[0]),{mime:'image/jpeg',maxWidth:1350}),
      {draftId:draft.id,kind:'cover',name:title.value});
    acceptCover(asset.src,asset);
    status.textContent='封面已上传并保存到本地配图库。';
  });
  find('text').onclick=()=>run(async()=>{await generateCopy();status.textContent='文案已生成，请检查标题和摘要。';});
  find('auto').onclick=()=>run(async()=>{await generateCopy();await generateCover();});
  find('image').onclick=()=>run(generateCover);
  find('back').onclick=onBack;
  find('check').onclick=()=>run(async()=>{
    const response=await requestWechat('draft?check=1',{signal:AbortSignal.timeout(30000)});
    const result=await response.json();
    if (!response.ok) throw new Error(result.error || '公众号连接失败。');
    status.textContent='公众号凭据与出口 IP 已通过连接测试。';
  });
  send.onclick=push;
  sync();
  listAssets({draftId:draft.id}).then(all=>{
    assets=[...new Map([...assets,...all.filter(asset=>['cover','article','footer','upload'].includes(asset.kind))]
      .map(asset=>[asset.src,asset])).values()];
    loadOptions();
    if (!coverSrc) {
      const selected=assets.find(asset=>asset.kind==='cover');
      if (selected) acceptCover(selected.src);
    }
    sync();
  }).catch(()=>{});
  requestWechat('draft',{signal:AbortSignal.timeout(10000)}).then(async response=>{
    const data=await response.json();
    if (!response.ok) throw new Error(data.error);
    configured=Boolean(data.configured);
    find('check').hidden=!configured;
    connection.textContent=configured?'公众号账号已配置。点击推送后会上传图片并写入草稿箱。':
      '公众号尚未连接。请在「设置 → 密钥设置」填写你的公众号 AppID 和 AppSecret。';
    sync();
  }).catch(()=>{connection.textContent='公众号推送接口暂时不可用。发布素材仍可保存。';});
}
