import { pageHeader } from './app-shell.js';
import { esc } from './document.js';
import { requestAI } from './format-ui.js';
import { button, icon } from './ui.js';
import { requestWechat } from './wechat-client.js';

const DEFAULT_STATIC_IP = '';

const ledgerKindLabels = {
  signup_bonus: '注册体验赠送',
  redeem: '兑换码充值',
  admin_grant: '运营后台调整',
  ai_format: 'AI 写稿 / 润色改稿',
  ai_plan: 'AI 规划配图 / 摘要',
  ai_image: 'AI 生图 / 封面 / IP',
  refund: '异常自动退回',
};

async function requestCreditsApi(workspaceId, path = '', data) {
  const headers = new Headers();
  if (workspaceId) headers.set('X-Paperroom-Workspace', workspaceId);
  if (data !== undefined) headers.set('Content-Type', 'application/json');
  const response = await fetch('/api/credits' + path, {
    cache: 'no-store',
    headers,
    ...(data === undefined ? {} : { method: 'POST', body: JSON.stringify(data) }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || '点数服务暂时不可用，请稍后重试。');
  return result;
}

/* ==========================================================================
   1. 点数与兑换页 (/credits · PC 独立页 & 手机账单明细子页)
   ========================================================================== */
export function renderCreditsPage(container, { workspaceId, account = {}, onAccountUpdated }) {
  container.innerHTML = `
    <section class="pc-page">
      ${pageHeader({
        eyebrow: '04 / 账号设置',
        title: '点数与兑换',
        intro: '线上版统一使用平台托管旗舰模型（密钥安全托管于服务端），按实际调用计点，兑换码永久有效、不设订阅。',
        backNav: 'me',
        backLabel: '返回我的',
        actions: account.isAdmin ? '<a class="btn small" href="/admin/">运营管理后台 →</a>' : '',
      })}

      <div class="pc-wallet-hero">
        <div class="pc-wallet-main">
          <span class="pc-wallet-tag">点数钱包 · 1 点 = ¥0.01</span>
          <strong class="pc-wallet-balance" data-page-balance>${typeof account.balance === 'number' ? `${account.balance} 点` : '读取中…'}</strong>
          <p class="pc-wallet-stats" data-page-stats>累计充值 ${account.totalRecharged ?? 0} 点 · 累计消耗 ${account.totalSpent ?? 0} 点</p>
        </div>
        <div class="pc-wallet-stamp" aria-hidden="true">免配 API KEY</div>
      </div>

      <div class="pc-two-col">
        <article class="wb-card pc-card">
          <div class="pc-card-head">
            <h2>使用兑换码充值</h2>
            <small>输入社群发放的兑换码，核销后即刻到账</small>
          </div>
          <form id="page-credits-redeem" class="pc-redeem-form">
            <div class="pc-redeem-row">
              <input name="code" placeholder="JH-XXXX-XXXX-XXXX" autocomplete="off" autocapitalize="characters" spellcheck="false" required>
              <button type="submit" class="btn primary">立即兑换</button>
            </div>
            <p class="pc-feedback" data-page-redeem-status role="status"></p>
          </form>
        </article>

        <article class="wb-card pc-card">
          <div class="pc-card-head">
            <h2>功能计点标准</h2>
            <small>排版、切模板与流程图绘制永久免费</small>
          </div>
          <div class="pc-price-grid">
            <div class="pc-price-item is-free"><span>原文智能排版 / 流程图</span><strong>0 点</strong></div>
            <div class="pc-price-item"><span>AI 规划配图位置 / 摘要</span><strong>2 点 / 次</strong></div>
            <div class="pc-price-item"><span>AI 选题写稿 / 润色改稿</span><strong>5 点 / 次</strong></div>
            <div class="pc-price-item"><span>AI 生成配图 / 封面 / IP</span><strong>55 点 / 张</strong></div>
          </div>
        </article>
      </div>

      <article class="wb-card pc-card">
        <div class="pc-card-head">
          <h2>最近消费与充值账单</h2>
          <button type="button" class="text-btn" data-page-refresh-ledger>刷新账本</button>
        </div>
        <div class="pc-ledger-list" data-page-ledger>
          <p class="hint">正在读取账单明细…</p>
        </div>
      </article>
    </section>
  `;

  const balanceEl = container.querySelector('[data-page-balance]');
  const statsEl = container.querySelector('[data-page-stats]');
  const ledgerEl = container.querySelector('[data-page-ledger]');
  const statusEl = container.querySelector('[data-page-redeem-status]');
  const form = container.querySelector('#page-credits-redeem');
  const refreshBtn = container.querySelector('[data-page-refresh-ledger]');

  function drawLedger(rows) {
    if (!rows?.length) {
      ledgerEl.innerHTML = '<div class="pc-empty-note">暂无充值或消费记录。在上方输入兑换码即可立即到账体验。</div>';
      return;
    }
    ledgerEl.innerHTML = rows.map(item => {
      const time = item.created_at ? new Date(item.created_at).toLocaleString('zh-CN', { hour12: false }) : '';
      const sign = item.delta > 0 ? '+' : '';
      const cls = item.delta > 0 ? 'pos' : 'neg';
      return `<div class="pc-ledger-row">
        <div class="pc-ledger-info">
          <strong>${esc(ledgerKindLabels[item.kind] || item.kind)}</strong>
          <span>${esc(item.description || '平台托管调用')}${time ? ' · ' + esc(time) : ''}</span>
        </div>
        <em class="pc-ledger-delta ${cls}">${sign}${item.delta} 点</em>
      </div>`;
    }).join('');
  }

  if (Array.isArray(account.ledger) && account.ledger.length) {
    drawLedger(account.ledger);
  }

  async function refresh() {
    if (!container.isConnected) return;
    try {
      const data = await requestCreditsApi(workspaceId);
      if (!container.isConnected) return;
      const w = data.wallet || {};
      const nextSummary = {
        balance: w.balance ?? 0,
        totalRecharged: w.total_recharged ?? 0,
        totalSpent: w.total_spent ?? 0,
        ledger: Array.isArray(data.ledger) ? data.ledger : [],
        ...(data.isAdmin ? { isAdmin: true } : {}),
      };
      balanceEl.textContent = `${nextSummary.balance} 点`;
      statsEl.textContent = `累计充值 ${nextSummary.totalRecharged} 点 · 累计消耗 ${nextSummary.totalSpent} 点`;
      drawLedger(nextSummary.ledger);
      onAccountUpdated?.(nextSummary);
    } catch (error) {
      if (!container.isConnected) return;
      statsEl.textContent = error.message;
    }
  }

  form.onsubmit = async event => {
    event.preventDefault();
    const input = form.elements.code;
    const submit = form.querySelector('[type=submit]');
    const code = input.value.trim();
    if (!code) return;
    submit.disabled = input.disabled = true;
    statusEl.dataset.error = 'false';
    statusEl.textContent = '正在核销兑换码…';
    try {
      const res = await requestCreditsApi(workspaceId, '/redeem', { code });
      input.value = '';
      statusEl.textContent = `✓ 兑换成功！到账 ${res.points} 点，当前可用 ${res.balance} 点。`;
      await refresh();
    } catch (error) {
      statusEl.dataset.error = 'true';
      statusEl.textContent = error.message;
    } finally {
      submit.disabled = input.disabled = false;
    }
  };

  refreshBtn.onclick = () => { void refresh(); };
  void refresh();
}

/* ==========================================================================
   2. 本地版 AI 模型配置页 (/models · 通用 OpenAI 兼容文本 + 图像 API)
   ========================================================================== */
export function renderModelsPage(container, { onUpdated }) {
  container.innerHTML = `
    <section class="pc-page">
      ${pageHeader({
        eyebrow: '04 / 账号设置',
        title: 'AI 模型配置',
        intro: '支持任意 OpenAI 兼容接口（OpenAI、DeepSeek、硅基流动、阿里云百炼、OpenRouter、NewAPI/OneAPI 或本机 Ollama）。文本与图像模型可独立配置，密钥仅保存在你当前本机服务端。',
        backNav: 'me',
        backLabel: '返回我的',
      })}

      <div class="pc-two-col">
        <article class="wb-card pc-card">
          <div class="pc-card-head">
            <h2>3 步连接你的 AI 模型</h2>
            <small>数据与密钥完全留在你的本机</small>
          </div>
          <ol class="pc-step-guide">
            <li><span>01</span><div><strong>一键选用常用服务商模板</strong><p>点击右侧快捷模板，自动填入 Base URL 与推荐模型名，也可自定义任意中转站或本地 Ollama。</p></div></li>
            <li><span>02</span><div><strong>文本与图像独立或复用</strong><p>若生图与写作共用同一家服务商，保持勾选「复用文本 API」；若用 DeepSeek 写稿 + 独立生图服务，取消勾选分别填写即可。</p></div></li>
            <li><span>03</span><div><strong>测试连通并本机保存</strong><p>可分别测试文本连接与图像连接，点击「保存配置」后立即生效。</p></div></li>
          </ol>
        </article>

        <article class="wb-card pc-card">
          <div class="pc-card-head">
            <h2>API 接口与模型参数</h2>
            <small data-inline-model-summary>正在读取本机连接状态…</small>
          </div>
          <div class="chips" data-inline-presets style="margin:0 0 12px"></div>
          <form id="page-model-form" class="pc-stack-form">
            <fieldset style="border:1px solid var(--paper-border,#e5dccf);border-radius:12px;padding:12px 14px;margin:0;display:grid;gap:10px">
              <legend style="padding:0 6px;font-size:13px;font-weight:700">1. 文本处理 API（/v1/chat/completions）</legend>
              <label class="field">Base URL
                <input name="textBaseUrl" type="url" autocomplete="off" spellcheck="false" placeholder="https://api.openai.com/v1" required>
              </label>
              <div class="pc-input-with-btn">
                <label class="field">API Key（本机 Ollama 可留空）
                  <input name="textApiKey" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="粘贴 sk- 开头的 API Key">
                </label>
                <button type="button" class="btn small" data-inline-paste="textApiKey">粘贴</button>
              </div>
              <label class="field">文本模型名称
                <input name="textModel" type="text" autocomplete="off" spellcheck="false" placeholder="如 gpt-4.1-mini / deepseek-chat / qwen-max" required>
              </label>
            </fieldset>

            <fieldset style="border:1px solid var(--paper-border,#e5dccf);border-radius:12px;padding:12px 14px;margin:0;display:grid;gap:10px">
              <legend style="padding:0 6px;font-size:13px;font-weight:700">2. 图像处理 API（/v1/images/generations）</legend>
              <label style="display:flex;align-items:center;gap:8px;font-size:13px;cursor:pointer">
                <input name="imageUseTextAuth" type="checkbox" checked style="width:auto;min-height:auto">
                <span>复用上方文本 API 的 Base URL 与 API Key</span>
              </label>
              <div data-inline-image-custom hidden style="display:grid;gap:10px">
                <label class="field">图像 Base URL
                  <input name="imageBaseUrl" type="url" autocomplete="off" spellcheck="false" placeholder="https://api.openai.com/v1">
                </label>
                <div class="pc-input-with-btn">
                  <label class="field">图像 API Key
                    <input name="imageApiKey" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="粘贴图像 API Key">
                  </label>
                  <button type="button" class="btn small" data-inline-paste="imageApiKey">粘贴</button>
                </div>
              </div>
              <label class="field">图像模型名称（留空则仅使用文本功能）
                <input name="imageModel" type="text" autocomplete="off" spellcheck="false" placeholder="如 gpt-image-1 / dall-e-3 / Kwai-Kolors/Kolors">
              </label>
            </fieldset>

            <p class="pc-feedback" data-inline-model-feedback role="status"></p>
            <div class="pc-form-actions">
              <button type="button" class="btn quiet" data-inline-model-clear hidden>清空本机配置</button>
              <button type="button" class="btn" data-inline-model-test disabled>测试文本连接</button>
              <button type="button" class="btn" data-inline-model-test-image disabled>测试图像连接</button>
              <button type="submit" class="btn primary" disabled>保存配置</button>
            </div>
          </form>
        </article>
      </div>
    </section>
  `;

  const form = container.querySelector('#page-model-form');
  const { textBaseUrl, textApiKey, textModel, imageUseTextAuth, imageBaseUrl, imageApiKey, imageModel } = form.elements;
  const customImageAuth = form.querySelector('[data-inline-image-custom]');
  const presetsWrap = container.querySelector('[data-inline-presets]');
  const summary = container.querySelector('[data-inline-model-summary]');
  const feedback = container.querySelector('[data-inline-model-feedback]');
  const save = form.querySelector('[type=submit]');
  const test = form.querySelector('[data-inline-model-test]');
  const testImage = form.querySelector('[data-inline-model-test-image]');
  const clear = form.querySelector('[data-inline-model-clear]');
  let current = null;
  let loading = true;
  let busy = false;

  function syncControls() {
    const disabled = busy || loading;
    [textBaseUrl, textApiKey, textModel, imageUseTextAuth, imageBaseUrl, imageApiKey, imageModel].forEach(el => {
      el.disabled = disabled;
    });
    customImageAuth.hidden = imageUseTextAuth.checked;
    save.disabled = disabled || !textBaseUrl.value.trim() || !textModel.value.trim();
    test.disabled = disabled || !textBaseUrl.value.trim() || !textModel.value.trim();
    const imgBaseOk = imageUseTextAuth.checked ? textBaseUrl.value.trim() : imageBaseUrl.value.trim();
    testImage.disabled = disabled || !imgBaseOk || !imageModel.value.trim();
    clear.hidden = !current?.saved;
    clear.disabled = disabled;
  }

  function display(data) {
    current = data;
    textBaseUrl.value = data.text?.baseUrl || '';
    textModel.value = data.text?.model || '';
    textApiKey.value = '';
    textApiKey.placeholder = data.text?.hasKey ? `已保存（${data.text.keyHint}），留空沿用` : '粘贴 API Key（本机模型可留空）';

    imageUseTextAuth.checked = data.image?.useTextAuth !== false;
    imageBaseUrl.value = data.image?.baseUrl || '';
    imageModel.value = data.image?.model || '';
    imageApiKey.value = '';
    imageApiKey.placeholder = data.image?.hasKey ? `已保存（${data.image.keyHint}），留空沿用` : '粘贴图像 API Key';

    const textState = data.textConfigured ? `文本已就绪（${data.text?.model}）` : '文本未配置';
    const imageState = data.imageConfigured ? `图像已就绪（${data.image?.model}）` : '图像未配置';
    summary.textContent = `${data.saved ? '已加载本机配置' : '使用环境变量默认配置'} · ${textState} · ${imageState}`;

    if (Array.isArray(data.presets)) {
      presetsWrap.innerHTML = data.presets.map(p =>
        `<button type="button" data-preset-id="${esc(p.id)}">${esc(p.label)}</button>`).join('');
      presetsWrap.querySelectorAll('[data-preset-id]').forEach(btn => {
        btn.onclick = () => {
          const preset = data.presets.find(p => p.id === btn.dataset.presetId);
          if (!preset) return;
          textBaseUrl.value = preset.textBaseUrl;
          textModel.value = preset.textModel;
          if (preset.imageBaseUrl && preset.imageModel) {
            imageUseTextAuth.checked = true;
            imageBaseUrl.value = preset.imageBaseUrl;
            imageModel.value = preset.imageModel;
          } else {
            imageUseTextAuth.checked = false;
          }
          feedback.dataset.error = 'false';
          feedback.textContent = `已填入「${preset.label}」模板，补充 API Key 后点击「保存配置」即可。`;
          syncControls();
        };
      });
    }
    syncControls();
  }

  function buildPayload(action) {
    return {
      action,
      text: {
        baseUrl: textBaseUrl.value.trim(),
        apiKey: textApiKey.value,
        model: textModel.value.trim(),
      },
      image: {
        useTextAuth: imageUseTextAuth.checked,
        baseUrl: imageBaseUrl.value.trim(),
        apiKey: imageApiKey.value,
        model: imageModel.value.trim(),
      },
    };
  }

  async function run(action) {
    if (busy || loading) return;
    busy = true;
    syncControls();
    feedback.dataset.error = 'false';
    feedback.textContent = action === 'reset' ? '正在清空本机配置…'
      : action === 'test' ? '正在测试文本 API 连通性…'
      : action === 'test-image' ? '正在测试图像 API 连通性（约需 5–15 秒）…'
      : '正在保存本机配置…';
    try {
      const data = await requestAI('model-settings', action === 'reset' ? { action: 'reset' } : buildPayload(action));
      if (action === 'test') {
        feedback.textContent = '✓ 文本 API 连接测试通过！';
      } else if (action === 'test-image') {
        feedback.textContent = '✓ 图像 API 连接测试通过！';
      } else {
        display(data);
        feedback.textContent = action === 'reset' ? '已清空本机保存的模型配置。' : '✓ 配置已保存到本机，立即生效！';
        onUpdated?.();
      }
    } catch (error) {
      feedback.dataset.error = 'true';
      feedback.textContent = error.message;
    } finally {
      busy = false;
      syncControls();
    }
  }

  form.querySelectorAll('[data-inline-paste]').forEach(btn => {
    btn.onclick = async () => {
      const target = form.elements[btn.dataset.inlinePaste];
      if (!target) return;
      try {
        const text = (await navigator.clipboard.readText()).trim();
        if (text) {
          target.value = text;
          syncControls();
          feedback.dataset.error = 'false';
          feedback.textContent = '已从剪贴板填入 API Key。';
        }
      } catch {
        target.type = 'text';
        target.focus();
        feedback.textContent = '已切换为可见输入，请直接粘贴。';
      }
    };
  });

  [textBaseUrl, textApiKey, textModel, imageUseTextAuth, imageBaseUrl, imageApiKey, imageModel].forEach(el => {
    el.addEventListener('input', syncControls);
    el.addEventListener('change', syncControls);
  });

  form.onsubmit = e => { e.preventDefault(); void run('save'); };
  test.onclick = () => { void run('test'); };
  testImage.onclick = () => { void run('test-image'); };
  clear.onclick = () => { void run('reset'); };

  fetch('/api/model-settings', { signal: AbortSignal.timeout(4500) })
    .then(async r => {
      const data = await r.json();
      if (!r.ok) throw new Error(data.error);
      if (container.isConnected) display(data);
    })
    .catch(() => {
      if (container.isConnected) summary.textContent = '暂时无法读取当前配置，你仍可直接填写并保存。';
    })
    .finally(() => {
      loading = false;
      if (container.isConnected) syncControls();
    });
}

/* ==========================================================================
   3. 公众号绑定页 (/wechat · PC 双栏独立配置页 & 手机子页)
   ========================================================================== */
export function renderWechatPage(container, { modelStatus = {}, onUpdated }) {
  container.innerHTML = `
    <section class="pc-page">
      ${pageHeader({
        eyebrow: '04 / 账号设置',
        title: '公众号绑定',
        intro: '绑定后可在「发布与推送」中一键上传全文高清配图、封面并直推微信公众号草稿箱，免去手动复制传图。',
        backNav: 'me',
        backLabel: '返回我的',
      })}

      <div class="pc-two-col">
        <article class="wb-card pc-card">
          <div class="pc-card-head">
            <h2>3 步完成微信公众平台配置</h2>
            <small>个人订阅号与认证服务号均支持草稿箱接口</small>
          </div>
          <ol class="pc-step-guide">
            <li>
              <span>01</span>
              <div>
                <strong>复制开发者 AppID 与 AppSecret</strong>
                <p>电脑登录 <a href="https://mp.weixin.qq.com" target="_blank" rel="noopener" class="pc-ext-link">微信公众平台 mp.weixin.qq.com ↗</a> → 左侧「设置与开发 → 开发接口管理（基本配置）」，启用并复制开发者密码。</p>
              </div>
            </li>
            <li>
              <span>02</span>
              <div>
                <strong>将当前机器的公网出口 IP 加入公众号白名单</strong>
                <p>在同一页面点击「IP 白名单 → 修改」，把运行本工作台的电脑或服务器公网出口 IP 添加进去并扫码确认（若不确定，可先保存并点右侧「测试公众号连接」，微信报错会直接返回当前出口 IP）：</p>
                <div class="pc-ip-ticket" data-wx-ip-box hidden>
                  <div>
                    <small>已配置的出口白名单 IP</small>
                    <code data-wx-page-ip></code>
                  </div>
                  <button type="button" class="btn small primary" data-wx-copy-ip>复制 IP</button>
                </div>
              </div>
            </li>
            <li>
              <span>03</span>
              <div>
                <strong>保存凭据并点「测试连接」</strong>
                <p>右侧填入 AppID 与 AppSecret（服务端加密存储），保存后点击测试确认连通。</p>
              </div>
            </li>
          </ol>
        </article>

        <article class="wb-card pc-card">
          <div class="pc-card-head">
            <h2>开发者凭据与连通自检</h2>
            <span class="pc-status-pill ${modelStatus.wechatConfigured ? 'ok' : ''}" data-wx-badge>
              ${modelStatus.wechatConfigured ? '● 已配置凭据' : '○ 尚未绑定'}
            </span>
          </div>

          <form id="page-wechat-form" class="pc-stack-form">
            <label class="field">公众号开发者 ID (AppID)
              <input name="appId" placeholder="wx 开头的 18 位 AppID" autocomplete="off" spellcheck="false" required>
            </label>
            <label class="field">公众号开发者密码 (AppSecret)
              <input name="appSecret" type="password" placeholder="32 位开发者密码（服务端加密保存）" autocomplete="new-password">
            </label>
            <p class="pc-feedback" data-wx-status role="status">正在读取公众号绑定状态…</p>
            <div class="pc-form-actions">
              <button type="button" class="btn quiet" data-wx-reset hidden>解绑并移除凭据</button>
              <button type="button" class="btn" data-wx-test disabled>测试公众号连接</button>
              <button type="submit" class="btn primary" disabled>保存密钥</button>
            </div>
          </form>
        </article>
      </div>
    </section>
  `;

  const form = container.querySelector('#page-wechat-form');
  const { appId, appSecret } = form.elements;
  const ipBox = container.querySelector('[data-wx-ip-box]');
  const ipEl = container.querySelector('[data-wx-page-ip]');
  const copyBtn = container.querySelector('[data-wx-copy-ip]');
  const badgeEl = container.querySelector('[data-wx-badge]');
  const statusEl = container.querySelector('[data-wx-status]');
  const saveBtn = form.querySelector('[type=submit]');
  const testBtn = form.querySelector('[data-wx-test]');
  const resetBtn = form.querySelector('[data-wx-reset]');
  let config = null;
  let currentIp = DEFAULT_STATIC_IP;

  copyBtn.onclick = async () => {
    if (!currentIp) return;
    try {
      await navigator.clipboard.writeText(currentIp);
      copyBtn.textContent = '✓ 已复制';
      setTimeout(() => { if (copyBtn.isConnected) copyBtn.textContent = '复制 IP'; }, 1800);
    } catch {
      statusEl.textContent = '请手动长按复制白名单 IP：' + currentIp;
    }
  };

  function display(data) {
    config = data;
    if (data.staticIp) {
      currentIp = data.staticIp;
      ipEl.textContent = currentIp;
      ipBox.hidden = false;
    } else {
      currentIp = '';
      ipBox.hidden = true;
    }
    appId.value = data.appId || '';
    appSecret.value = '';
    appSecret.placeholder = data.configured ? '已加密保存，留空沿用原密钥' : '填写 32 位公众号 AppSecret';
    badgeEl.className = 'pc-status-pill ' + (data.configured ? 'ok' : '');
    badgeEl.textContent = data.configured ? '● 已配置凭据' : '○ 尚未绑定';
    statusEl.dataset.error = 'false';
    statusEl.textContent = data.saved
      ? '已加密保存至服务端，可随时点击「测试公众号连接」验证白名单。'
      : data.configured
        ? '当前正在使用服务器环境预置凭据。'
        : '尚未填写公众号凭据，按左侧 3 步配置后即可直推草稿箱。';
  }

  async function run(task) {
    [appId, appSecret, saveBtn, resetBtn, testBtn].forEach(el => { el.disabled = true; });
    try {
      await task();
    } catch (error) {
      const msg = error.message || '请求未完成，请重试';
      statusEl.dataset.error = 'true';
      statusEl.textContent = /40164|白名单/i.test(msg)
        ? (currentIp
          ? `微信提示出口 IP 未在白名单：请确认已将 ${currentIp} 加入公众号 IP 白名单并保存，等待约 1 分钟后再试。`
          : `微信提示出口 IP 未在白名单：请将报错信息中的出口 IP 加入公众号 IP 白名单并保存，等待约 1 分钟后再试。（${msg}）`)
        : msg;
    } finally {
      if (!container.isConnected) return;
      appId.disabled = appSecret.disabled = resetBtn.disabled = false;
      saveBtn.disabled = !config;
      testBtn.disabled = !config?.configured;
      resetBtn.hidden = !config?.saved;
    }
  }

  async function saveConfig(payload) {
    const response = await requestWechat('settings', { data: payload });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || '保存失败');
    display(result);
    onUpdated?.();
  }

  form.onsubmit = e => {
    e.preventDefault();
    void run(() => saveConfig({ appId: appId.value.trim(), appSecret: appSecret.value.trim() }));
  };
  resetBtn.onclick = () => {
    if (!window.confirm('确定解绑并移除已保存的公众号凭据吗？')) return;
    void run(() => saveConfig({ action: 'reset' }));
  };
  testBtn.onclick = () => {
    void run(async () => {
      statusEl.dataset.error = 'false';
      statusEl.textContent = '正在向微信服务器校验 AppID/Secret 与出口 IP 白名单…';
      const response = await requestWechat('draft?check=1', { signal: AbortSignal.timeout(30000) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || '公众号连接测试未通过');
      statusEl.textContent = '✓ 连接测试全部通过！现在可一键推送文章至公众号草稿箱。';
    });
  };

  void run(async () => {
    const response = await requestWechat('settings', { signal: AbortSignal.timeout(10000) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || '读取配置失败');
    if (container.isConnected) display(data);
  });
}

/* ==========================================================================
   4. 账号与安全页 (/account-center · PC 独立页 & 手机安全子页)
   ========================================================================== */
export function renderAccountCenterPage(container, {
  isOnline,
  account = {},
  hasStorage = true,
  cloudMessage = '',
  cloudConflict = false,
  counts = {},
}) {
  container.innerHTML = `
    <section class="pc-page">
      ${pageHeader({
        eyebrow: '04 / 账号设置',
        title: '账号与安全',
        intro: '查看当前登录身份、云端多设备工作区同步状态，导出本机全量数据备份或管理登录密码。',
        backNav: 'me',
        backLabel: '返回我的',
      })}

      <div class="pc-two-col">
        <article class="wb-card pc-card">
          <div class="pc-card-head">
            <h2>登录身份与工作区同步</h2>
            <span class="pc-status-pill ${hasStorage && !cloudConflict ? 'ok' : 'warn'}">
              ${cloudConflict ? '● 云端冲突待处理' : hasStorage ? '● 状态正常' : '● 本机存储受限'}
            </span>
          </div>
          <div class="pc-kv-list">
            <div class="pc-kv-row">
              <span>当前账号</span>
              <strong>${isOnline ? esc(account.email || '已认证线上账号') : '本机离线工作区'}</strong>
            </div>
            <div class="pc-kv-row">
              <span>同步状态</span>
              <strong>${esc(isOnline ? (cloudMessage || '云端工作区已连接，跨设备自动同步草稿、选题与 IP') : '所有数据保存在当前浏览器 localStorage')}</strong>
            </div>
            <div class="pc-kv-row">
              <span>资产统计</span>
              <strong>${counts.drafts ?? 0} 篇草稿 · ${counts.topics ?? 0} 条选题 · ${counts.ips ?? 0} 个 IP · ${counts.columns ?? 0} 个栏目</strong>
            </div>
          </div>
          <div class="pc-form-actions">
            ${isOnline ? button('cloud-sync-now', '立即同步云端', { glyph: 'refresh', classes: 'btn' }) : ''}
            ${cloudConflict ? button('cloud-resolve-conflict', '下载本机副本并恢复云端', { classes: 'btn seal-btn' }) : ''}
            ${isOnline && account.isAdmin ? '<a class="btn accent" href="/admin/">进入运营管理后台 →</a>' : ''}
          </div>
        </article>

        <article class="wb-card pc-card">
          <div class="pc-card-head">
            <h2>离线备份与密码安全</h2>
            <small>随时可导出完整 JSON 备份到本地留档</small>
          </div>
          <div class="pc-action-rows">
            <div class="pc-action-item">
              <div>
                <strong>导出完整工作区备份 (.json)</strong>
                <p>打包当前全部文章草稿、选题库、自定义 IP 设定、栏目预设与自建模板。</p>
              </div>
              ${button('export-workspace-backup', '导出备份', { glyph: 'download', classes: 'btn small' })}
            </div>
            <div class="pc-action-item">
              <div>
                <strong>3 步新手功能指引</strong>
                <p>快速回顾「选题成文 → 自动画流程图 → 专属 IP 落位配图」完整流程。</p>
              </div>
              ${button('welcome-open', '打开指引', { glyph: 'spark', classes: 'btn small' })}
            </div>
            ${isOnline ? `
              <div class="pc-action-item">
                <div>
                  <strong>修改登录密码</strong>
                  <p>通过注册邮箱验证码验证后设置新的工作台登录密码。</p>
                </div>
                <a class="btn small" href="/account/?view=recover">去修改密码 →</a>
              </div>
              <div class="pc-action-item">
                <div>
                  <strong>退出当前账号</strong>
                  <p>清除当前浏览器登录会话并返回产品官网首页。</p>
                </div>
                ${button('account-logout', '退出登录', { classes: 'btn small' })}
              </div>
            ` : ''}
          </div>
        </article>
      </div>
    </section>
  `;
}

/* ==========================================================================
   5. 手机端「我的」四合一聚合仪表盘 (/me)
   ========================================================================== */
export function renderMobileMeHub(container, {
  isOnline,
  workspaceId,
  account = {},
  modelStatus = {},
  hasStorage = true,
  cloudMessage = '',
  cloudConflict = false,
  counts = {},
  onAccountUpdated,
}) {
  container.innerHTML = `
    <section class="pc-page me-dashboard">
      ${pageHeader({
        eyebrow: '个人中心',
        title: '我的工作台',
        intro: isOnline ? (account.email ? `已登录 · ${account.email}` : '线上托管工作区') : '本地离线工作区',
        actions: isOnline && account.isAdmin ? '<a class="btn small" href="/admin/">运营后台</a>' : '',
      })}

      ${isOnline ? `
        <div class="pc-wallet-hero me-wallet-card">
          <div class="pc-wallet-top">
            <div>
              <span class="pc-wallet-tag">可用点数 · 1 点 = ¥0.01</span>
              <strong class="pc-wallet-balance" data-me-balance>${typeof account.balance === 'number' ? `${account.balance} 点` : '读取中…'}</strong>
              <p class="pc-wallet-stats" data-me-stats>充值 ${account.totalRecharged ?? 0} 点 · 消耗 ${account.totalSpent ?? 0} 点</p>
            </div>
            <a class="btn small me-ledger-link" href="./credits" data-nav="credits">账单明细 →</a>
          </div>
          <form id="me-quick-redeem" class="me-quick-redeem">
            <input name="code" placeholder="输入兑换码充值，如 JH-XXXX..." autocomplete="off" autocapitalize="characters" spellcheck="false" required>
            <button type="submit" class="btn primary small">核销充值</button>
          </form>
          <p class="me-redeem-msg" data-me-redeem-msg role="status"></p>
        </div>
      ` : `
        <article class="wb-card pc-card">
          <div class="pc-card-head">
            <h2>本机 AI 模型状态</h2>
            <span class="pc-status-pill ${modelStatus.textConfigured ? 'ok' : ''}">
              ${modelStatus.textConfigured ? '● 已连接 AI 模型' : '○ 待连接 Key'}
            </span>
          </div>
          <p class="hint">配置任意 OpenAI 兼容文本与生图 API Key，即可解锁 AI 写稿与专属 IP 生图。</p>
          <div class="pc-form-actions">
            <a class="btn primary small" href="./models" data-nav="models">配置 AI 模型 →</a>
          </div>
        </article>
      `}

      <div class="me-section-block">
        <div class="me-section-title">
          <span class="wb-eyebrow">品牌资产与发布渠道</span>
        </div>
        <div class="me-asset-grid">
          <a class="wb-card me-asset-tile" href="./ip-plaza" data-nav="ips">
            <div class="me-tile-icon">${icon('user', 20)}</div>
            <strong>我的 IP</strong>
            <small>${counts.ips ? `已建 ${counts.ips} 个专属角色` : '30 秒创建资产卡'}</small>
          </a>
          <a class="wb-card me-asset-tile" href="./columns" data-nav="columns">
            <div class="me-tile-icon">${icon('bookmark', 20)}</div>
            <strong>风格与栏目</strong>
            <small>${counts.writingStyles || counts.columns ? `${counts.writingStyles || 0} 套文风 · ${counts.columns || 0} 个栏目` : '提炼文风与写作配方'}</small>
          </a>
          <a class="wb-card me-asset-tile" href="./templates" data-nav="templates">
            <div class="me-tile-icon">${icon('palette', 20)}</div>
            <strong>排版模板库</strong>
            <small>20+ 主题与自定义</small>
          </a>
          <a class="wb-card me-asset-tile" href="./wechat" data-nav="wechat">
            <div class="me-tile-icon ${modelStatus.wechatConfigured ? 'is-ok' : ''}">${icon('wechat', 20)}</div>
            <strong>公众号绑定</strong>
            <small class="${modelStatus.wechatConfigured ? 'ok-text' : ''}">${modelStatus.wechatConfigured ? '● 已连接草稿箱' : '绑定直推草稿箱'}</small>
          </a>
        </div>
      </div>

      <article class="wb-card pc-card">
        <div class="pc-card-head">
          <h2>同步、备份与安全</h2>
          <small>${esc(isOnline ? (cloudMessage || '云端已连接') : (hasStorage ? '本机已保存' : '本机空间受限'))}</small>
        </div>
        <div class="me-menu-list">
          ${isOnline ? `<button type="button" class="me-menu-item" data-action="cloud-sync-now">
            ${icon('refresh', 18)}<span>立即与云端同步工作区</span>${icon('arrow', 15)}
          </button>` : ''}
          ${cloudConflict ? `<button type="button" class="me-menu-item warn" data-action="cloud-resolve-conflict">
            ${icon('download', 18)}<span>处理云端冲突（备份本机并载入云端）</span>${icon('arrow', 15)}
          </button>` : ''}
          <button type="button" class="me-menu-item" data-action="export-workspace-backup">
            ${icon('download', 18)}<span>导出本机工作区备份 (.json)</span>${icon('arrow', 15)}
          </button>
          <button type="button" class="me-menu-item" data-action="welcome-open">
            ${icon('spark', 18)}<span>查看 3 步新手指引</span>${icon('arrow', 15)}
          </button>
          ${isOnline ? `
            <a class="me-menu-item" href="/account/?view=recover">
              ${icon('shield', 18)}<span>修改登录密码</span>${icon('arrow', 15)}
            </a>
            <a class="me-menu-item" href="/">
              ${icon('brand', 18)}<span>返回产品官网主页</span>${icon('arrow', 15)}
            </a>
            <button type="button" class="me-menu-item danger" data-action="account-logout">
              ${icon('close', 18)}<span>退出当前登录账号</span>
            </button>
          ` : ''}
        </div>
      </article>
    </section>
  `;

  if (!isOnline) return;
  const form = container.querySelector('#me-quick-redeem');
  const balanceEl = container.querySelector('[data-me-balance]');
  const statsEl = container.querySelector('[data-me-stats]');
  const msgEl = container.querySelector('[data-me-redeem-msg]');

  async function refreshWallet() {
    try {
      const data = await requestCreditsApi(workspaceId);
      if (!container.isConnected) return;
      const w = data.wallet || {};
      const next = {
        balance: w.balance ?? 0,
        totalRecharged: w.total_recharged ?? 0,
        totalSpent: w.total_spent ?? 0,
        ledger: Array.isArray(data.ledger) ? data.ledger : [],
      };
      balanceEl.textContent = `${next.balance} 点`;
      statsEl.textContent = `充值 ${next.totalRecharged} 点 · 消耗 ${next.totalSpent} 点`;
      onAccountUpdated?.(next);
    } catch {
      /* Silent fallback to cached summary on mobile hub. */
    }
  }

  form.onsubmit = async e => {
    e.preventDefault();
    const input = form.elements.code;
    const submit = form.querySelector('[type=submit]');
    const code = input.value.trim();
    if (!code) return;
    input.disabled = submit.disabled = true;
    msgEl.textContent = '正在核销…';
    try {
      const res = await requestCreditsApi(workspaceId, '/redeem', { code });
      input.value = '';
      msgEl.textContent = `✓ 到账 ${res.points} 点，当前可用 ${res.balance} 点`;
      await refreshWallet();
    } catch (error) {
      msgEl.textContent = error.message;
    } finally {
      input.disabled = submit.disabled = false;
    }
  };

  void refreshWallet();
}
