import { esc, htmlToMarkdown } from './document.js';
import { localFormat } from './format-preserve.js';

export async function requestAI(path, data) {
  const response = await fetch('/api/'+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)});
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

const presetPrompts = [
  ['', '不调整直接排版'],
  ['保留原意，提炼吸引人的主标题、章节小标题，并加粗核心金句', '提炼标题与重点'],
  ['梳理文中的关键步骤，在合适位置插入一张清晰的 Mermaid 流程图', '加一张流程图'],
  ['围绕这个选题写一篇结构清晰的完整公众号文章，包含小标题、引用与总结', '按选题写长文'],
];

export async function openFormatDialog({showDialog,button,source,choices,onApply,onIllustrate}) {
  showDialog('AI 创作与排版',`<div class="author-flow">
    <ol class="author-steps"><li aria-current="step">1. 输入文案与指令</li><li>2. 确认排版回显</li><li>3. 选 IP 配图落位</li></ol>
    <div data-write>
      <div class="format-columns"><div>
        <label class="field">粘贴选题或文案<textarea rows="10" data-source placeholder="粘贴写好的文案，或直接写下选题想法…">${esc(source)}</textarea></label>
        <div class="format-instruction-wrap">
          <label class="field"><span>给 AI 一条指令（留空则不调整直接排版）</span>
            <textarea rows="3" data-direction placeholder="例如：润色开头并把步骤画成流程图（不填则保持原文直接转 Markdown）"></textarea>
          </label>
          <div class="chips format-preset-chips">${presetPrompts.map(([val, label]) =>
            `<button type="button" data-preset="${esc(val)}">${esc(label)}</button>`).join('')}</div>
        </div>
      </div><label class="field">生成的 Markdown 稿件（可微调）<textarea rows="14" data-result placeholder="点击下方按钮后，AI 会在这里生成 Markdown 结构化稿件…"></textarea></label></div>
      <div class="format-actions"><div>
        <button type="button" class="btn primary" data-ai disabled>AI 生成并转 Markdown</button>
        <button type="button" class="btn" data-local>直接本地整理</button>
      </div></div>
    </div>
    <div data-layout hidden><div class="format-actions"><label>排版主题 <select data-theme><option value="">沿用当前样式</option>${choices.map(item=>'<option value="'+esc(item.id)+'">'+esc(item.name)+'</option>').join('')}</select></label></div>
      <div class="author-preview" data-preview></div></div>
    <p class="format-message hint" role="status" data-status>正在检查模型连接…</p>
    <div class="dialog-actions" data-review-actions>${button('close','关闭',{classes:'btn'})}<button type="button" class="btn primary" data-confirm disabled>转化并预览排版</button></div>
    <div class="dialog-actions" data-layout-actions hidden>
      <button type="button" class="btn" data-back>返回修改</button><button type="button" class="btn" data-save>固定保存排版</button>
      <button type="button" class="btn primary" data-illustrate>保存排版并选 IP 配图</button>
    </div>
    </div>`,'format-dialog');
  const form = document.querySelector('#dialog');
  const root = form.querySelector('.author-flow');
  const get = key=>root.querySelector('[data-'+key+']');
  const input=get('source'), result=get('result'), direction=get('direction');
  const ai=get('ai'), local=get('local'), status=get('status'), confirm=get('confirm');
  let connected = false;
  let busy = false;
  let connectionNote = '';
  function controls() {
    ai.textContent = direction.value.trim() ? 'AI 按指令生成 Markdown' : 'AI 转 Markdown 排版';
    ai.disabled = busy || !connected;
    local.disabled = busy;
    input.readOnly = direction.readOnly = result.readOnly = busy;
    confirm.disabled = busy || !result.value.trim();
  }
  for (const chip of root.querySelectorAll('[data-preset]')) {
    chip.onclick = () => {
      direction.value = chip.dataset.preset;
      controls();
    };
  }
  input.oninput = controls;
  direction.oninput = controls;
  input.onpaste = event => {
    const html = event.clipboardData.getData('text/html');
    if (!/<(?:h[1-6]|blockquote|table|img|ul|ol|strong|b)\b/i.test(html)) return;
    const content = htmlToMarkdown(html);
    if (!content.trim()) return;
    event.preventDefault();
    input.setRangeText(content, input.selectionStart, input.selectionEnd, 'end');
    controls();
  };
  result.oninput = controls;
  const renderPreview = () => get('preview').replaceChildren(onApply(result.value, get('theme').value, false));
  function setStep(layout) {
    get('write').hidden = get('review-actions').hidden = layout;
    get('layout').hidden = get('layout-actions').hidden = !layout;
    root.querySelector('[aria-current]')?.removeAttribute('aria-current');
    root.querySelectorAll('.author-steps li')[Number(layout)].setAttribute('aria-current', 'step');
    status.textContent = layout ? '检查排版与流程图回显效果，确认后固定保存或继续配图。' : connectionNote;
    if (layout) renderPreview();
  }
  confirm.onclick = () => setStep(true);
  get('back').onclick = () => setStep(false);
  get('theme').onchange = renderPreview;
  get('save').onclick = () => onApply(result.value, get('theme').value, true);
  get('illustrate').onclick = () => { onApply(result.value, get('theme').value, true); onIllustrate(); };
  local.onclick = () => {
    if (!input.value.trim()) { status.textContent = '请先粘贴文案或填写选题。'; return; }
    result.value = localFormat(input.value);
    status.textContent = '已完成本地 Markdown 整理，可点击右下角预览排版。';
    controls();
  };
  ai.onclick = async () => {
    if (!input.value.trim()) { status.textContent = '请先填写选题或粘贴文案。'; return; }
    busy = true;
    controls();
    status.textContent = direction.value.trim() ? '正在按指令创作并生成 Markdown…' : '正在整理为 Markdown 格式…';
    try {
      const data = await requestAI('format', { source:input.value, direction:direction.value, mode:'smart' });
      result.value = data.markdown;
      status.textContent = 'Markdown 已生成，正在为你打开排版预览…';
      controls();
      setStep(true);
    } catch (error) {
      status.textContent = error.message;
    } finally {
      busy = false;
      controls();
    }
  };
  controls();
  try {
    const response = await fetch('/api/format', { signal:AbortSignal.timeout(3000) });
    const data = await response.json();
    connected = data.configured;
    connectionNote = connected ? '已连接文字模型 ' + data.model + '。留空指令将保持原文直接转 Markdown。' : '文字模型未配置 API Key，可先点「直接本地整理」或在右上角设置模型。';
  } catch {
    connectionNote = '文字模型连接不可用，可先点「直接本地整理」。';
  }
  if (status.textContent === '正在检查模型连接…') status.textContent = connectionNote;
  controls();
}
