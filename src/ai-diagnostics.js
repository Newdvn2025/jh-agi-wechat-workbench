import { esc } from './document.js';

function formatLocalTime(iso) {
  try {
    const d = iso ? new Date(iso) : new Date();
    const pad = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  } catch {
    return iso || new Date().toISOString();
  }
}

export function buildDiagnosticReport(diag) {
  const statusParts = [
    diag.status ? `HTTP ${diag.status}` : '',
    diag.upstreamStatus ? `上游 HTTP ${diag.upstreamStatus}` : '',
    diag.code || '',
  ].filter(Boolean).join(' / ') || 'CLIENT_ERROR';

  const lines = [
    '【赛博净弘工作台 · 模型调用报错诊断单】',
    `时间：${formatLocalTime(diag.timestamp)}`,
    diag.action ? `操作：${diag.action}` : '',
    diag.endpoint ? `接口：${diag.endpoint}${diag.mode ? ` (${diag.mode})` : ''}` : '',
    `状态：${statusParts}`,
    diag.model ? `模型：${diag.model}` : '',
    diag.requestId ? `请求单号：${diag.requestId}` : '',
    diag.upstreamRequestId ? `上游单号：${diag.upstreamRequestId}` : '',
    diag.payloadKB ? `请求体积：约 ${diag.payloadKB} KB` : '',
    diag.refunded ? '点数状态：已自动退回本次预扣点数' : '',
    `提示信息：${diag.message || '未知错误'}`,
    diag.rawMessage && diag.rawMessage !== diag.message ? `原始异常：${diag.rawMessage}` : '',
    diag.detail ? `技术详情：${diag.detail}` : '',
    typeof window !== 'undefined' ? `当前页面：${window.location.pathname}` : '',
  ].filter(Boolean);
  return lines.join('\n');
}

export function normalizeAiError(error, context = {}) {
  if (error?.diag && !context.action) return error.diag;
  const base = error?.diag || {};
  const rawMessage = String(base.rawMessage || error?.message || error || '未知错误').trim();
  const isFetchFailed = /failed to fetch|networkerror|load failed|network request failed/i.test(rawMessage);
  const isTimeout = error?.name === 'TimeoutError' || error?.name === 'AbortError' ||
    /timed?\s*out|aborted|signal timed out/i.test(rawMessage);

  let code = base.code || error?.code || '';
  let message = base.message || rawMessage;

  if (isFetchFailed && !code) {
    code = 'network_fetch_failed';
    const kb = context.payloadKB || base.payloadKB || error?.payloadKB || 0;
    const sizeHint = kb > 2500 ? `（当前请求体积约 ${kb} KB，建议压缩或更换较小的参考图）` : '';
    message = `网络请求中断或连接超时（Failed to fetch）${sizeHint}。请检查网络稳定性后重试；若持续出现，请复制下方报错信息发给客服。`;
  } else if (isTimeout && !code) {
    code = 'client_request_timeout';
    message = '模型生成响应超时，连接已自动断开。请稍后重试或缩短单次输入内容。';
  } else if (!code) {
    code = error?.status ? `http_${error.status}` : 'client_error';
  }

  const diag = {
    message,
    rawMessage,
    code,
    status: base.status ?? error?.status ?? null,
    upstreamStatus: base.upstreamStatus ?? error?.upstreamStatus ?? null,
    requestId: base.requestId || error?.requestId || '',
    upstreamRequestId: base.upstreamRequestId || error?.upstreamRequestId || '',
    endpoint: context.endpoint || base.endpoint || error?.endpoint || '',
    model: base.model || error?.model || '',
    mode: context.mode || base.mode || error?.mode || '',
    action: context.action || base.action || '',
    detail: base.detail || error?.detail || (isFetchFailed || isTimeout ? rawMessage : ''),
    payloadKB: context.payloadKB || base.payloadKB || error?.payloadKB || 0,
    refunded: Boolean(base.refunded ?? error?.refunded),
    timestamp: base.timestamp || error?.timestamp || new Date().toISOString(),
  };
  diag.reportText = buildDiagnosticReport(diag);
  return diag;
}

export function renderAiLoadingBanner(title, sub = '正在请求云端模型生成结果，请稍候…') {
  return `<div class="ai-loading-banner" role="status" aria-live="polite">
    <span class="ai-spinner" aria-hidden="true"></span>
    <div class="ai-loading-copy">
      <strong>${esc(title || '模型正在生成中…')}</strong>
      ${sub ? `<small>${esc(sub)}</small>` : ''}
    </div>
  </div>`;
}

export function renderDiagnosticErrorCard(errorOrDiag, { compact = false, action = '' } = {}) {
  if (!errorOrDiag) return '';
  const diag = errorOrDiag.reportText
    ? errorOrDiag
    : normalizeAiError(errorOrDiag instanceof Error ? errorOrDiag : new Error(String(errorOrDiag)), { action });

  const metaChips = [
    diag.status ? `HTTP ${diag.status}` : '',
    diag.upstreamStatus ? `上游 ${diag.upstreamStatus}` : '',
    diag.code ? diag.code : '',
    diag.requestId ? `单号 ${diag.requestId.slice(0, 8)}` : '',
  ].filter(Boolean);

  const codeLower = String(diag.code || '').toLowerCase();
  const msgText = `${diag.message || ''} ${diag.rawMessage || ''}`;
  const isInsufficientCredits =
    diag.status === 402 ||
    codeLower === 'insufficient_credits' ||
    /点数不足|余额不足/i.test(msgText);
  const isAuthOrByokError =
    !isInsufficientCredits && (
      diag.status === 401 ||
      diag.status === 403 ||
      diag.status === 422 ||
      diag.upstreamStatus === 401 ||
      diag.upstreamStatus === 403 ||
      /byok|api[_ -]?key|auth|unauthor|invalid_api_key|decrypt/i.test(`${codeLower} ${msgText}`)
    );

  const recoveryActions = isInsufficientCredits
    ? `<a class="btn small primary" href="./credits" data-nav="credits">去兑换点数</a>
      <a class="btn small" href="./models" data-nav="models">配自有 API Key（免扣点）</a>`
    : isAuthOrByokError
      ? `<a class="btn small primary" href="./models" data-nav="models">检查 API Key 配置</a>`
      : '';

  return `<div class="ai-diag-card ${compact ? 'is-compact' : ''}" role="alert">
    <div class="ai-diag-main">
      <div class="ai-diag-title-row">
        <span class="ai-diag-badge">调用异常</span>
        <strong class="ai-diag-msg">${esc(diag.message)}</strong>
      </div>
      ${metaChips.length ? `<div class="ai-diag-meta">${metaChips.map(chip => `<code>${esc(chip)}</code>`).join('')}</div>` : ''}
      <details class="ai-diag-details">
        <summary>查看完整报错详情</summary>
        <pre>${esc(diag.reportText)}</pre>
      </details>
    </div>
    <div class="ai-diag-actions">
      ${recoveryActions}
      <button type="button" class="btn small ai-copy-diag-btn" data-copy-diag="${esc(diag.reportText)}">
        复制报错信息发给客服
      </button>
    </div>
  </div>`;
}

async function copyPlainText(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch { /* Fall back to textarea copy */ }
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  ta.style.pointerEvents = 'none';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  ta.remove();
  return ok;
}

let installed = false;
export function installDiagnosticCopyHandler(onNotify) {
  if (installed || typeof document === 'undefined') return;
  installed = true;
  document.addEventListener('click', async event => {
    const btn = event.target?.closest?.('[data-copy-diag]');
    if (!btn) return;
    event.preventDefault();
    event.stopPropagation();
    const text = btn.getAttribute('data-copy-diag') || '';
    if (!text) return;
    const copied = await copyPlainText(text);
    const original = btn.dataset.origLabel || btn.textContent;
    btn.dataset.origLabel = original;
    if (copied) {
      btn.textContent = '✓ 已复制，可直接粘贴给客服';
      btn.classList.add('is-copied');
      onNotify?.('已复制完整报错诊断信息，可直接发给客服排查');
      setTimeout(() => {
        if (btn.isConnected) {
          btn.textContent = original;
          btn.classList.remove('is-copied');
        }
      }, 2800);
    } else {
      const details = btn.closest('.ai-diag-card')?.querySelector('.ai-diag-details');
      if (details) details.open = true;
      onNotify?.('请展开详情并长按复制报错文本');
    }
  });
}
