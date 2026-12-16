import { renderAiLoadingBanner, renderDiagnosticErrorCard } from './ai-diagnostics.js';
import { pageHeader } from './app-shell.js';
import { imageDataUrl, listAssets, storeAsset } from './assets.js';
import { esc, readImage, resolveArticleDiagrams } from './document.js';
import { requestAI } from './format-ui.js';
import { button, icon } from './ui.js';
import { prepareWechatArticle } from './wechat-article.js';
import { requestWechat } from './wechat-client.js';
import { wechatDarkFrame } from './wechat-preview.js';

function publishWorkbenchHtml({ draft, saved, inPage = false }) {
  return `
    <div class="publish-workbench ${inPage ? 'is-page' : 'is-sheet'}" data-publish-tab="form">
      <div class="publish-mobile-tabs" role="tablist" aria-label="发布步骤切换">
        <button type="button" class="on" data-publish-switch="form" aria-selected="true">1. 标题摘要与封面</button>
        <button type="button" data-publish-switch="preview" aria-selected="false">2. 推送正文核对</button>
      </div>

      <div class="publish-columns">
        <section class="publish-form-pane wb-card">
          <div class="publish-conn-bar" data-wechat-conn-box>
            <div class="publish-conn-copy">
              <strong data-wechat-conn-title>正在检查公众号连接…</strong>
              <span data-wechat-connection role="status">读取开发者凭据状态中</span>
            </div>
            <div class="publish-conn-actions">
              <button type="button" class="btn small" data-publish-check hidden>测试连接</button>
              <a class="btn small" href="./wechat" data-nav="wechat" data-publish-bind-link>配置公众号 →</a>
            </div>
          </div>

          <div class="publish-ai-assist">
            <div>
              <strong>AI 智能补齐发布物料</strong>
              <small>按正文提炼吸引点击的标题、120 字摘要，并结合当前专属 IP 生成 2.35:1 品牌封面</small>
            </div>
            <div class="publish-ai-btns">
              <button type="button" class="btn primary small" data-publish-auto>${icon('spark', 15)}<span>一键生成标题、摘要与封面</span></button>
              <button type="button" class="btn small" data-publish-text>只生成文案</button>
              <button type="button" class="btn small" data-publish-image>只生成封面</button>
            </div>
          </div>

          <div class="publish-fields-grid">
            <label class="field">
              <span class="publish-field-label">发布标题 <em data-count-title>0 / 32</em></span>
              <input data-publish-title maxlength="32" placeholder="输入公众号文章标题（32 字以内）" value="${esc(saved.title || draft.title.slice(0, 32))}">
            </label>
            <label class="field">
              <span class="publish-field-label">作者（选填） <em data-count-author>0 / 8</em></span>
              <input data-publish-author maxlength="8" placeholder="公众号作者署名" value="${esc(saved.author || '')}">
            </label>
          </div>

          <label class="field">
            <span class="publish-field-label">文章摘要 <em data-count-digest>0 / 120</em></span>
            <textarea data-publish-digest maxlength="120" rows="3" placeholder="展示在公众号转发卡片与列表摘要中…">${esc(saved.digest || '')}</textarea>
          </label>

          <div class="publish-cover-studio">
            <div class="publish-cover-head">
              <strong>公众号宽幅封面 (2.35 : 1)</strong>
              <div class="publish-cover-tools">
                <select data-publish-cover-choice aria-label="从本文图库选择封面"><option value="">从本篇已存图片选用</option></select>
                <label class="btn small publish-upload-btn">
                  ${icon('upload', 14)}<span>本地传图</span>
                  <input data-publish-upload type="file" class="sr-only" accept="image/png,image/jpeg,image/webp">
                </label>
              </div>
            </div>
            <div class="publish-cover-stage">
              <img data-publish-cover alt="公众号封面预览" hidden>
              <div class="publish-cover-placeholder" data-publish-cover-empty>
                ${icon('image', 24)}
                <span>尚未设置封面 · 点击上方「一键生成」或上传本地图片</span>
              </div>
            </div>
            <details class="publish-prompt-details">
              <summary>查看或自定义封面画面提示词</summary>
              <label class="field">封面生成描述
                <textarea data-publish-prompt maxlength="1600" rows="3" placeholder="描述封面核心意象，生图时会自动融合当前专属 IP 与品牌主色…">${esc(saved.coverPrompt || '')}</textarea>
              </label>
            </details>
          </div>

          <div class="pc-feedback" data-publish-status role="status"></div>
          <div class="publish-unlock-bar" data-publish-unlock-bar hidden>
            <button type="button" class="btn small" data-publish-unlock>我已核对草稿箱，解除锁定并重试</button>
          </div>
          <p class="hint" data-publish-receipt hidden></p>

          <div class="publish-delivery-bar">
            <button type="button" class="btn primary publish-push-cta" data-publish-send disabled>
              ${icon('send', 17)}<span>直推微信公众号草稿箱</span>
            </button>
            <div class="publish-secondary-exports">
              ${button('copy', '复制富文本粘贴', { glyph: 'copy', classes: 'btn' })}
              ${button('png', '导出高清长图', { glyph: 'image', classes: 'btn' })}
              ${inPage ? button('export', '导出 HTML / MD', { glyph: 'download', classes: 'btn' }) : button('close', '保存并关闭', { classes: 'btn' })}
            </div>
          </div>
        </section>

        <section class="publish-preview-pane wb-card">
          <div class="publish-preview-head">
            <div>
              <strong>推送正文 1:1 实景核对</strong>
              <small>已按微信公众平台规范完成内联样式转换</small>
            </div>
            <div class="segmented" role="group" aria-label="预览明暗模式">
              <button type="button" class="on" data-publish-theme="light" title="浅色默认阅读">浅色</button>
              <button type="button" data-publish-theme="dark" title="微信深色模式模拟">深色</button>
            </div>
          </div>
          <div class="publish-preview-viewport" data-publish-preview></div>
        </section>
      </div>
    </div>
  `;
}

async function bindPublishController(root, { source, article, draft, writingStyleDirective = '', onSave, onClose, onPushed }) {
  const find = key => root.querySelector('[data-publish-' + key + ']');
  const title = find('title');
  const author = find('author');
  const digest = find('digest');
  const prompt = find('prompt');
  const file = find('upload');
  const picker = find('cover-choice');
  const cover = find('cover');
  const coverEmpty = find('cover-empty');
  const send = find('send');
  const status = find('status');
  const unlockBar = find('unlock-bar');
  const unlockBtn = find('unlock');
  const connTitle = root.querySelector('[data-wechat-conn-title]');
  const connection = root.querySelector('[data-wechat-connection]');
  const connBox = root.querySelector('[data-wechat-conn-box]');
  const previewContainer = find('preview');
  const workbench = root.querySelector('.publish-workbench');

  const saved = draft.publication || {};
  let previewMode = 'light';
  let lightPreviewNode = prepareWechatArticle(article());
  previewContainer.replaceChildren(lightPreviewNode);

  let busy = false;
  let configured = false;
  let coverSrc = saved.cover || '';
  let receipt = saved.receipt;
  let assets = [];

  // Mobile Tab Switching
  root.querySelectorAll('[data-publish-switch]').forEach(tabBtn => {
    tabBtn.onclick = () => {
      const target = tabBtn.dataset.publishSwitch;
      workbench.dataset.publishTab = target;
      root.querySelectorAll('[data-publish-switch]').forEach(btn => {
        const active = btn.dataset.publishSwitch === target;
        btn.classList.toggle('on', active);
        btn.setAttribute('aria-selected', String(active));
      });
    };
  });

  // Light / Dark WeChat Preview Toggle
  root.querySelectorAll('[data-publish-theme]').forEach(themeBtn => {
    themeBtn.onclick = async () => {
      const next = themeBtn.dataset.publishTheme;
      if (next === previewMode) return;
      previewMode = next;
      root.querySelectorAll('[data-publish-theme]').forEach(b => b.classList.toggle('on', b.dataset.publishTheme === next));
      if (next === 'dark') {
        const fresh = article();
        await resolveArticleDiagrams(fresh);
        if (previewContainer.isConnected && previewMode === 'dark') {
          previewContainer.replaceChildren(wechatDarkFrame(fresh));
        }
      } else {
        lightPreviewNode = prepareWechatArticle(article());
        previewContainer.replaceChildren(lightPreviewNode);
      }
    };
  });

  // Navigate link inside dialog should close dialog cleanly
  const bindLink = find('bind-link');
  if (bindLink && onClose) {
    bindLink.addEventListener('click', () => onClose());
  }

  function updateCounters() {
    const ct = root.querySelector('[data-count-title]');
    const ca = root.querySelector('[data-count-author]');
    const cd = root.querySelector('[data-count-digest]');
    if (ct) ct.textContent = `${title.value.length} / 32`;
    if (ca) ca.textContent = `${author.value.length} / 8`;
    if (cd) cd.textContent = `${digest.value.length} / 120`;
  }

  function sync() {
    updateCounters();
    cover.hidden = !coverSrc;
    if (coverEmpty) coverEmpty.hidden = Boolean(coverSrc);
    if (coverSrc) cover.src = coverSrc;
    else cover.removeAttribute('src');
    if (assets.some(asset => asset.src === coverSrc)) picker.value = coverSrc;
    else picker.value = '';
    const receiptLine = find('receipt');
    receiptLine.hidden = !receipt?.mediaId;
    receiptLine.textContent = receipt?.mediaId ? '最近草稿 MediaID：' + receipt.mediaId : '';
    if (unlockBar) unlockBar.hidden = !receipt?.uncertain;
    if (unlockBtn) unlockBtn.disabled = busy;
    root.querySelectorAll('input, textarea, select, [data-publish-text], [data-publish-auto], [data-publish-image]')
      .forEach(el => { el.disabled = busy; });
    send.disabled = busy || !configured || !coverSrc || !title.value.trim() || !digest.value.trim() || Boolean(receipt?.uncertain);
  }

  function snapshot() {
    return {
      title: title.value.trim(),
      author: author.value.trim(),
      digest: digest.value.trim().replace(/\s*\n\s*/g, ' '),
      cover: coverSrc,
      coverPrompt: prompt.value.trim(),
      receipt,
    };
  }

  function changes() {
    onSave(snapshot());
    sync();
  }

  function loadOptions() {
    picker.replaceChildren(
      new Option('从本篇已存图片选用', ''),
      ...assets.map(asset => new Option((asset.kind === 'cover' ? '封面 · ' : '') + (asset.name || '已保存图片'), asset.src))
    );
  }

  function receiptMessage() {
    if (receipt?.uncertain) return '上次推送结果不确定，请先登录微信公众平台核对草稿箱；当前稿件已暂停重发以防重复。';
    if (!receipt?.mediaId) return '';
    if (!receipt.verified) return '✓ 已创建公众号草稿（暂未完成读回核对），请打开微信公众号后台草稿箱检查。';
    return receipt.formatVerified
      ? '✓ 已成功推送至公众号草稿箱！标题、摘要与正文样式均已读回核对无误。'
      : '✓ 已推送到公众号草稿箱。微信对部分标签做了规范化调整，建议在后台预览确认。';
  }

  status.textContent = receiptMessage();

  function setStatus(message, { loading = false, sub = '' } = {}) {
    status.dataset.error = 'false';
    if (loading) {
      status.innerHTML = renderAiLoadingBanner(message, sub);
    } else {
      status.textContent = message || '';
    }
  }

  function acceptCover(src, asset) {
    coverSrc = src;
    if (asset) {
      assets = [asset, ...assets.filter(item => item.src !== src)];
      loadOptions();
    }
    changes();
  }

  async function run(task, actionLabel = '发布台物料生成') {
    if (busy) return;
    busy = true;
    status.dataset.error = 'false';
    sync();
    try {
      await task();
    } catch (error) {
      status.dataset.error = 'true';
      status.innerHTML = renderDiagnosticErrorCard(error, { compact: true, action: actionLabel });
    } finally {
      if (root.isConnected) {
        busy = false;
        sync();
      }
    }
  }

  async function generateCopy() {
    setStatus('正在调用文字模型提炼发布标题、摘要与封面构图提示词…', {
      loading: true,
      sub: '通常需要 6–15 秒，请稍候…',
    });
    const styleHint = String(writingStyleDirective || '').trim().slice(0, 600);
    const { publication } = await requestAI('format', {
      mode: 'publication',
      source,
      ...(styleHint ? { direction: styleHint } : {}),
    }, { action: '提炼发布标题与摘要' });
    title.value = publication.title;
    digest.value = publication.digest;
    prompt.value = publication.coverPrompt;
    changes();
  }

  async function generateCover() {
    if (!prompt.value.trim()) await generateCopy();
    const activeStyle = draft[draft.mode === 'free' ? 'freeStyle' : 'quickStyle'] || draft.quickStyle;
    const activeIp = activeStyle?.ip;
    const ipColors = activeStyle?.colors;
    const refSrc = activeIp?.image || activeIp?.referencePhoto || '';
    let references = [];
    if (refSrc) {
      try {
        references = [refSrc.startsWith('data:') ? refSrc : await imageDataUrl(refSrc, { mime: 'image/jpeg', maxWidth: 1024, maxBytes: 850_000 })];
      } catch {
        references = [];
      }
    }
    const ipCoverRule = activeIp?.name
      ? `采用个人 IP「${activeIp.name}」品牌封面构图：${ipColors?.color ? '以品牌主色 ' + ipColors.color + ' 与强调色 ' + (ipColors.accent || '') + ' 构建简洁高级的背景色块，' : ''}参考图同一角色（画风：${activeIp.portraitStyle || '圆润 3D'}）位于画面右侧 1/3 处做出自信思考或指点重点的半身特写，左侧与居中安全区呈现核心主题意象，严禁绘制任何文字、水印或标志。`
      : '微信公众号文章宽幅封面，约 2.35:1。主体放在居中安全区，避免文字、商标和水印。';
    setStatus(
      activeIp?.name ? `正在用专属 IP「${activeIp.name}」绘制 2.35:1 品牌公众号封面…` : '正在绘制 2.35:1 宽幅封面…',
      { loading: true, sub: '生图模型绘制约需 15–35 秒，请勿关闭页面…' },
    );
    const { image, asset, warning } = await requestAI('images', {
      kind: 'cover',
      draftId: draft.id,
      name: title.value,
      references,
      prompt: ipCoverRule + prompt.value,
    }, { action: '生成公众号宽幅封面' });
    acceptCover(image, asset);
    setStatus(warning || '✓ 封面已生成并保存！可随时替换或直接推送草稿箱。');
  }

  async function push() {
    if (send.disabled) return;
    await run(async () => {
      setStatus('正在准备正文样式与高清配图…', { loading: true, sub: '正在打包正文内嵌图片与矢量流程图' });
      const freshArticle = prepareWechatArticle(article());
      await resolveArticleDiagrams(freshArticle);
      await new Promise(resolve => requestAnimationFrame(resolve));
      const content = prepareWechatArticle(freshArticle.cloneNode(true));
      await Promise.all([...content.querySelectorAll('img')].map(async image => {
        const src = image.getAttribute('src');
        const url = new URL(src, location.href);
        if (url.protocol === 'https:' && ['mmbiz.qpic.cn', 'mmbiz.qlogo.cn'].includes(url.hostname)) return;
        if (/^data:image\/(?:png|jpeg);base64,/i.test(src) && src.length * 0.75 < 1_000_000) return;
        image.src = await imageDataUrl(src, { mime: 'image/png' });
      }));
      await Promise.allSettled([...content.querySelectorAll('img')].map(image => image.decode()));
      prepareWechatArticle(content);
      const coverData = await imageDataUrl(coverSrc, { mime: 'image/jpeg', maxWidth: 1350 });
      setStatus('正在上传图片至微信素材库并写入公众号草稿箱…', { loading: true, sub: '请等待微信公众平台接口确认' });
      const meta = snapshot();
      const payload = { title: meta.title, author: meta.author, digest: meta.digest, cover: coverData, html: content.outerHTML };
      let response;
      let data;
      try {
        response = await requestWechat('draft', { data: payload });
        data = await response.json();
      } catch {
        receipt = { uncertain: true };
        changes();
        throw new Error(receiptMessage());
      }
      if (!response.ok) {
        if (data.uncertain) {
          receipt = { uncertain: true };
          changes();
        }
        throw new Error(data.error || '公众号草稿创建失败。');
      }
      receipt = data;
      changes();
      setStatus(receiptMessage());
      if (onPushed) {
        onClose?.();
        onPushed(data);
      }
    }, '推送微信公众号草稿箱');
  }

  for (const input of [title, author, digest, prompt]) {
    input.addEventListener('input', changes);
  }
  picker.onchange = () => { if (picker.value) acceptCover(picker.value); };
  file.onchange = () => run(async () => {
    if (!file.files[0]) return;
    setStatus('正在压缩并上传本地封面…', { loading: true });
    const asset = await storeAsset(
      await imageDataUrl(await readImage(file.files[0]), { mime: 'image/jpeg', maxWidth: 1350 }),
      { draftId: draft.id, kind: 'cover', name: title.value }
    );
    acceptCover(asset.src, asset);
    setStatus('✓ 本地封面已上传并选入当前稿件。');
  }, '上传本地公众号封面');
  find('text').onclick = () => run(async () => {
    await generateCopy();
    setStatus('✓ 标题与摘要已生成，请检查确认。');
  }, '生成发布标题与摘要');
  find('auto').onclick = () => run(async () => {
    await generateCopy();
    await generateCover();
  }, '一键生成标题摘要与封面');
  find('image').onclick = () => run(generateCover, '只生成公众号封面');
  find('check').onclick = () => run(async () => {
    setStatus('正在测试公众号连接与白名单 IP…', { loading: true });
    const response = await requestWechat('draft?check=1', { signal: AbortSignal.timeout(30000) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || '公众号连接失败。');
    setStatus('✓ 公众号凭据与白名单出口 IP 已通过连通测试！');
  }, '测试公众号连通性');
  if (unlockBtn) {
    unlockBtn.onclick = () => {
      if (busy) return;
      if (receipt?.uncertain) {
        receipt = undefined;
        changes();
        setStatus('✓ 已解除锁定，可重新点击下方按钮推送至公众号草稿箱。');
      }
    };
  }
  send.onclick = push;
  sync();

  listAssets({ draftId: draft.id }).then(all => {
    if (!root.isConnected) return;
    assets = [...new Map(
      [...assets, ...all.filter(a => ['cover', 'article', 'footer', 'upload'].includes(a.kind))].map(a => [a.src, a])
    ).values()];
    loadOptions();
    if (!coverSrc) {
      const existingCover = assets.find(a => a.kind === 'cover');
      if (existingCover) acceptCover(existingCover.src);
    }
    sync();
  }).catch(() => {});

  requestWechat('draft', { signal: AbortSignal.timeout(10000) }).then(async response => {
    if (!root.isConnected) return;
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    configured = Boolean(data.configured);
    find('check').hidden = !configured;
    connBox.classList.toggle('is-ok', configured);
    connTitle.textContent = configured ? '● 公众号草稿箱已连接' : '○ 公众号尚未绑定';
    connection.textContent = configured
      ? '补齐标题、摘要与封面后，即可一键上传配图并推送至草稿箱。'
      : '未绑定也可在下方复制富文本粘贴；绑定 AppID 与白名单 IP 后支持一键直推。';
    if (bindLink) bindLink.textContent = configured ? '连接设置' : '去绑定 →';
    sync();
  }).catch(() => {
    if (!root.isConnected) return;
    connTitle.textContent = '○ 公众号推送服务暂不可达';
    connection.textContent = '仍可正常生成发布物料、复制富文本或导出高清长图。';
  });
}

/* PC 端独立一级页面渲染 (/publish) */
export function renderPublishPage(container, { source, article, draft, writingStyleDirective = '', onSave, onPushed }) {
  const hasText = Boolean(source.trim());
  container.innerHTML = `
    <section class="pc-page publish-page-wrap">
      ${pageHeader({
        eyebrow: '02 / 稿件交付',
        title: '发布与推送',
        intro: `当前交付稿件：《${draft.title || '未命名文章'}》 · 支持直推微信公众号草稿箱、一键复制带样式富文本或导出高清长图。`,
        backNav: 'ai',
        backLabel: '返回创作台',
      })}
      ${hasText
        ? `<div id="publish-page-mount">${publishWorkbenchHtml({ draft, saved: draft.publication || {}, inPage: true })}</div>`
        : `<div class="wb-card pc-card publish-empty-card">
            <h3>当前文章还没有正文内容</h3>
            <p class="hint">请先在「AI 创作台」写稿或从「我的文章」选择一篇已有草稿，再来生成封面并推送草稿箱。</p>
            <div class="pc-form-actions" style="justify-content:flex-start">
              <a class="btn primary" href="./create" data-nav="ai">${icon('spark', 16)}<span>去 AI 创作台写稿</span></a>
              <a class="btn" href="./articles" data-nav="articles">从我的文章挑选</a>
            </div>
          </div>`}
    </section>
  `;
  if (!hasText) return;
  const mount = container.querySelector('#publish-page-mount');
  void bindPublishController(mount, { source, article, draft, writingStyleDirective, onSave, onPushed });
}

/* 弹窗 / 手机端高屏 Bottom Sheet 发布器 (兼容既有 openPublishDialog 调用) */
export function openPublishDialog({ showDialog, source, article, draft, writingStyleDirective = '', onSave, onPushed }) {
  showDialog(
    '发布与推送 · 公众号草稿箱',
    publishWorkbenchHtml({ draft, saved: draft.publication || {}, inPage: false }),
    'publish-dialog'
  );
  const dialogEl = document.querySelector('#dialog');
  void bindPublishController(dialogEl, {
    source,
    article,
    draft,
    writingStyleDirective,
    onSave,
    onPushed,
    onClose: () => { if (dialogEl?.open) dialogEl.close(); },
  });
}
