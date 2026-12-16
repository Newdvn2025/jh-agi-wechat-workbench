import { normalizeAiError, renderAiLoadingBanner, renderDiagnosticErrorCard } from './ai-diagnostics.js';
import { esc, htmlToMarkdown } from './document.js';
import { localFormat } from './format-preserve.js';
import { REVISE_DIMENSIONS, buildWritingStyleDirective } from './writing-styles.js';

export async function requestAI(path, data, { action = '' } = {}) {
  const endpoint = '/api/' + path;
  const workspace = document.querySelector('meta[name="paperroom-workspace"]')?.content;
  const headers = { 'content-type': 'application/json', ...(workspace ? { 'X-Paperroom-Workspace': workspace } : {}) };
  const bodyStr = JSON.stringify(data ?? {});
  const payloadKB = Math.max(1, Math.round(bodyStr.length / 1024));
  const mode = data?.mode || data?.kind || '';
  const timeoutMs = path.endsWith('images') ? 115000 : 95000;

  let response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: bodyStr,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (networkErr) {
    const diag = normalizeAiError(networkErr, { endpoint, mode, action, payloadKB });
    const wrapped = new Error(diag.message);
    wrapped.code = diag.code;
    wrapped.diag = diag;
    throw wrapped;
  }

  const rawText = await response.text().catch(() => '');
  let result = {};
  if (rawText) {
    try {
      result = JSON.parse(rawText);
    } catch {
      result = { detail: rawText.replace(/\s+/g, ' ').trim().slice(0, 220) };
    }
  }

  if (!response.ok) {
    const err = new Error(result.error || `AI 服务请求失败（HTTP ${response.status}），请稍后重试。`);
    err.status = response.status;
    err.code = result.code || `http_${response.status}`;
    err.requestId = result.requestId || response.headers.get('cf-ray') || '';
    err.upstreamStatus = result.upstreamStatus ?? null;
    err.upstreamRequestId = result.upstreamRequestId || '';
    err.endpoint = result.endpoint || endpoint;
    err.model = result.model || '';
    err.mode = result.mode || mode;
    err.detail = result.detail || '';
    err.refunded = Boolean(result.refunded);
    err.timestamp = result.timestamp || new Date().toISOString();
    err.payloadKB = payloadKB;
    err.diag = normalizeAiError(err, { endpoint, mode, action, payloadKB });
    throw err;
  }
  return result;
}

export async function requestAIStream(path, data, { action = '', onDelta, signal } = {}) {
  const endpoint = '/api/' + path;
  const workspace = document.querySelector('meta[name="paperroom-workspace"]')?.content;
  const headers = {
    'content-type': 'application/json',
    accept: 'text/event-stream, application/json',
    ...(workspace ? { 'X-Paperroom-Workspace': workspace } : {}),
  };
  const payload = { ...(data ?? {}), stream: true };
  const bodyStr = JSON.stringify(payload);
  const payloadKB = Math.max(1, Math.round(bodyStr.length / 1024));
  const mode = payload.mode || payload.kind || '';
  const timeoutMs = path.endsWith('images') ? 115000 : 120000;
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const combinedSignal = signal
    ? (typeof AbortSignal.any === 'function' ? AbortSignal.any([signal, timeoutSignal]) : signal)
    : timeoutSignal;

  function buildError(result, status = null, cfRay = '') {
    const err = new Error(result.error || (status ? `AI 服务请求失败（HTTP ${status}），请稍后重试。` : 'AI 流式生成失败，请稍后重试。'));
    err.status = result.status ?? status;
    err.code = result.code || (status ? `http_${status}` : 'stream_error');
    err.requestId = result.requestId || cfRay || '';
    err.upstreamStatus = result.upstreamStatus ?? null;
    err.upstreamRequestId = result.upstreamRequestId || '';
    err.endpoint = result.endpoint || endpoint;
    err.model = result.model || '';
    err.mode = result.mode || mode;
    err.detail = result.detail || '';
    err.refunded = Boolean(result.refunded);
    err.timestamp = result.timestamp || new Date().toISOString();
    err.payloadKB = payloadKB;
    err.diag = normalizeAiError(err, { endpoint, mode, action, payloadKB });
    return err;
  }

  let response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: bodyStr,
      signal: combinedSignal,
    });
  } catch (networkErr) {
    if (signal?.aborted) {
      const cancelErr = new Error('已取消生成');
      cancelErr.name = 'AbortError';
      cancelErr.aborted = true;
      throw cancelErr;
    }
    const diag = normalizeAiError(networkErr, { endpoint, mode, action, payloadKB });
    const wrapped = new Error(diag.message);
    wrapped.code = diag.code;
    wrapped.diag = diag;
    throw wrapped;
  }

  const cfRay = response.headers.get('cf-ray') || '';
  const contentType = (response.headers.get('content-type') || '').toLowerCase();

  if (!response.ok) {
    const rawText = await response.text().catch(() => '');
    let result = {};
    if (rawText) {
      try { result = JSON.parse(rawText); }
      catch { result = { detail: rawText.replace(/\s+/g, ' ').trim().slice(0, 220) }; }
    }
    throw buildError(result, response.status, cfRay);
  }

  if (!contentType.includes('text/event-stream') || !response.body) {
    const rawText = await response.text().catch(() => '');
    if (!rawText) return {};
    try { return JSON.parse(rawText); }
    catch { throw buildError({ error: '服务端返回格式异常', detail: rawText.slice(0, 220) }, response.status, cfRay); }
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let eventName = '';
  let accumulated = '';
  let doneResult = null;

  const processLine = rawLine => {
    const line = rawLine.replace(/\r$/, '');
    if (!line) {
      eventName = '';
      return;
    }
    if (line.startsWith(':')) return;
    if (line.startsWith('event:')) {
      eventName = line.slice(6).trim();
      return;
    }
    if (!line.startsWith('data:')) return;
    const payloadStr = line.slice(5).trim();
    if (!payloadStr || payloadStr === '[DONE]') return;
    let parsed;
    try {
      parsed = JSON.parse(payloadStr);
    } catch {
      return;
    }
    const kind = parsed.type || eventName;
    if (kind === 'error' || parsed.error) {
      throw buildError(parsed, parsed.status ?? response.status, cfRay);
    }
    if (kind === 'done' || parsed.done === true) {
      doneResult = parsed.result && typeof parsed.result === 'object' ? parsed.result : parsed;
      return;
    }
    if (typeof parsed.delta === 'string') {
      if (parsed.delta) {
        accumulated += parsed.delta;
        onDelta?.(parsed.delta, accumulated);
      }
      return;
    }
    if (typeof parsed.markdown === 'string') {
      doneResult = parsed;
    }
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) processLine(line);
    }
    buffer += decoder.decode();
    if (buffer) {
      for (const line of buffer.split('\n')) processLine(line);
    }
  } catch (streamErr) {
    if (signal?.aborted) {
      const cancelErr = new Error('已取消生成');
      cancelErr.name = 'AbortError';
      cancelErr.aborted = true;
      throw cancelErr;
    }
    if (streamErr?.diag) throw streamErr;
    const diag = normalizeAiError(streamErr, { endpoint, mode, action, payloadKB });
    const wrapped = new Error(diag.message);
    wrapped.code = diag.code;
    wrapped.diag = diag;
    throw wrapped;
  } finally {
    reader.releaseLock();
  }

  return doneResult ?? { markdown: accumulated };
}

const presetPrompts = [
  ['', '不调整直接排版'],
  ['保留原意，提炼吸引人的主标题、章节小标题，并加粗核心金句', '提炼标题与重点'],
  ['梳理文中的关键步骤，在合适位置插入一张清晰的 Mermaid 流程图', '加一张流程图'],
  ['围绕这个选题写一篇结构清晰的完整公众号文章，包含小标题、引用与总结', '按选题写长文'],
];

export async function openFormatDialog({showDialog,button,source,choices,writingStyles=[],initialStyleId='',onApply,onIllustrate}) {
  const quickPresets = [
    ['', '不调整直接排版'],
    ...REVISE_DIMENSIONS.flatMap(cat => cat.items.slice(0, 1)).map(item => [item.prompt, item.title]),
  ];
  showDialog('AI 创作与排版',`<div class="author-flow">
    <ol class="author-steps"><li aria-current="step">1. 输入文案与风格指令</li><li>2. 确认排版回显</li><li>3. 选 IP 配图落位</li></ol>
    <div data-write>
      <div class="format-columns"><div>
        <label class="field">粘贴选题或文案<textarea rows="9" data-source placeholder="粘贴写好的文案，或直接写下选题想法…">${esc(source)}</textarea></label>
        <div class="format-instruction-wrap">
          ${writingStyles.length ? `<label class="field">引入我的写作风格
            <select data-wstyle-pick>
              <option value="">默认标准文风（不套特定风格）</option>
              ${writingStyles.map(ws => `<option value="${esc(ws.id)}" ${ws.id === initialStyleId ? 'selected' : ''}>✦ ${esc(ws.name)}${ws.tagline ? ' · ' + esc(ws.tagline) : ''}</option>`).join('')}
            </select>
          </label>` : ''}
          <label class="field"><span>给 AI 一条指令（留空则按所选风格或原文直接排版）</span>
            <textarea rows="3" data-direction placeholder="例如：重写开头前三句并把步骤画成流程图（点下方标签可快捷组合）"></textarea>
          </label>
          <div class="chips format-preset-chips">${quickPresets.map(([val, label]) =>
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
    <div class="format-message" role="status" data-status><p class="hint">正在检查模型连接…</p></div>
    <div class="dialog-actions" data-review-actions>${button('close','关闭',{classes:'btn'})}<button type="button" class="btn primary" data-confirm disabled>转化并预览排版</button></div>
    <div class="dialog-actions" data-layout-actions hidden>
      <button type="button" class="btn" data-back>返回修改</button><button type="button" class="btn" data-save>固定保存排版</button>
      <button type="button" class="btn primary" data-illustrate>保存排版并选 IP 配图</button>
    </div>
    </div>`,'format-dialog');
  const form = document.querySelector('#dialog');
  const root = form.querySelector('.author-flow');
  const get = key=>root.querySelector('[data-'+key+']');
  const input=get('source'), result=get('result'), direction=get('direction'), wstylePick=get('wstyle-pick');
  const ai=get('ai'), local=get('local'), status=get('status'), confirm=get('confirm');
  const setStatusText = text => { status.innerHTML = `<p class="hint">${esc(text)}</p>`; };
  let connected = false;
  let busy = false;
  let connectionNote = '';
  function selectedStyleObj() {
    return wstylePick ? writingStyles.find(s => s.id === wstylePick.value) : null;
  }
  function controls() {
    const chosenWs = selectedStyleObj();
    const label = direction.value.trim() || chosenWs
      ? (chosenWs ? `按「${chosenWs.name}」风格生成 Markdown` : 'AI 按指令生成 Markdown')
      : 'AI 转 Markdown 排版';
    ai.textContent = busy ? '模型生成中…' : label;
    ai.classList.toggle('is-loading', busy);
    ai.disabled = busy || !connected;
    local.disabled = busy;
    if (wstylePick) wstylePick.disabled = busy;
    input.readOnly = direction.readOnly = result.readOnly = busy;
    confirm.disabled = busy || !result.value.trim();
  }
  if (wstylePick) wstylePick.onchange = controls;
  for (const chip of root.querySelectorAll('[data-preset]')) {
    chip.onclick = () => {
      const preset = chip.dataset.preset;
      if (!preset) direction.value = '';
      else if (!direction.value.includes(preset)) {
        direction.value = [direction.value.trim(), preset].filter(Boolean).join('；');
      }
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
    setStatusText(layout ? '检查排版与流程图回显效果，确认后固定保存或继续配图。' : connectionNote);
    if (layout) renderPreview();
  }
  confirm.onclick = () => setStep(true);
  get('back').onclick = () => setStep(false);
  get('theme').onchange = renderPreview;
  get('save').onclick = () => onApply(result.value, get('theme').value, true);
  get('illustrate').onclick = () => { onApply(result.value, get('theme').value, true); onIllustrate(); };
  local.onclick = () => {
    if (!input.value.trim()) { setStatusText('请先粘贴文案或填写选题。'); return; }
    result.value = localFormat(input.value);
    setStatusText('已完成本地 Markdown 整理，可点击右下角预览排版。');
    controls();
  };
  ai.onclick = async () => {
    if (!input.value.trim()) { setStatusText('请先填写选题或粘贴文案。'); return; }
    busy = true;
    controls();
    const chosenWs = selectedStyleObj();
    const fullDirection = [
      chosenWs ? buildWritingStyleDirective(chosenWs) : '',
      direction.value.trim(),
    ].filter(Boolean).join('\n\n');
    status.innerHTML = renderAiLoadingBanner(
      fullDirection ? '正在按所选风格与指令创作生成 Markdown…' : '正在调用模型整理为 Markdown 格式…',
      '通常需要 10–25 秒，生成后自动打开排版预览',
    );
    try {
      const data = await requestAI('format', { source:input.value, direction:fullDirection, mode:'smart' }, { action:'AI 模式创作与排版' });
      result.value = data.markdown;
      setStatusText('Markdown 已生成，正在为你打开排版预览…');
      controls();
      setStep(true);
    } catch (error) {
      status.innerHTML = renderDiagnosticErrorCard(error, { action:'AI 模式创作与排版' });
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
  if (status.textContent.trim() === '正在检查模型连接…') setStatusText(connectionNote);
  controls();
}
