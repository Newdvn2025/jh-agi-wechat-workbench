import { esc } from './document.js';
import { openModelSettings } from './model-settings.js';
import { requestWechat } from './wechat-client.js';

const DEFAULT_STATIC_IP = '';

function workspaceId() {
  return document.querySelector('meta[name="paperroom-workspace"]')?.content || '';
}

function isOnlineEdition() {
  return Boolean(workspaceId());
}

async function requestCredits(path = '', data) {
  const headers = new Headers();
  const ws = workspaceId();
  if (ws) headers.set('X-Paperroom-Workspace', ws);
  if (data !== undefined) headers.set('Content-Type', 'application/json');
  const response = await fetch('/api/credits' + path, {
    cache: 'no-store',
    headers,
    ...(data === undefined ? {} : { method: 'POST', body: JSON.stringify(data) }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || '点数服务暂时不可用。');
  return result;
}

const ledgerKindLabels = {
  signup_bonus: '注册体验',
  redeem: '兑换码充值',
  admin_grant: '后台调整',
  ai_format: 'AI 排版/改稿',
  ai_plan: 'AI 规划/摘要',
  ai_image: 'AI 生图',
  refund: '异常退回',
};

function renderCreditsTab(render) {
  render('', `<div class="credits-panel">
    <div class="credits-balance-card">
      <div>
        <span class="credits-label">当前可用点数（1 点 = ¥0.01）</span>
        <strong class="credits-value" data-credits-balance>—</strong>
        <p class="hint" data-credits-stats>正在读取账本…</p>
      </div>
      <a class="btn quiet" href="/admin/" data-credits-admin hidden>进入管理后台</a>
    </div>

    <div class="credits-pricing">
      <span><strong>AI 排版 / 改稿</strong> · 5 点/次</span>
      <span><strong>规划配图 / 摘要</strong> · 2 点/次</span>
      <span><strong>生成配图 / 封面 / IP</strong> · 55 点/张</span>
    </div>

    <p class="hint">线上版统一使用平台托管 AI 模型（密钥存于服务端，保障安全与稳定），无需自行配置 API Key。</p>

    <form id="credits-redeem-form" class="credits-redeem-form">
      <label class="field">使用兑换码充值
        <div class="credits-redeem-row">
          <input name="code" placeholder="输入兑换码，如 JH-XXXX-XXXX-XXXX" autocomplete="off" autocapitalize="characters" required>
          <button type="submit" class="btn primary">立即兑换</button>
        </div>
      </label>
      <p class="hint" data-credits-status role="status"></p>
    </form>

    <div class="credits-ledger-wrap">
      <div class="credits-ledger-head"><strong>最近消费与充值明细</strong></div>
      <div class="credits-ledger" data-credits-ledger><p class="hint">正在加载明细…</p></div>
    </div>
  </div>`, 'model-settings-dialog');

  const balanceEl = document.querySelector('[data-credits-balance]');
  const statsEl = document.querySelector('[data-credits-stats]');
  const adminEl = document.querySelector('[data-credits-admin]');
  const statusEl = document.querySelector('[data-credits-status]');
  const ledgerEl = document.querySelector('[data-credits-ledger]');
  const form = document.querySelector('#credits-redeem-form');

  async function refresh() {
    try {
      const data = await requestCredits();
      const w = data.wallet || {};
      balanceEl.textContent = `${w.balance ?? 0} 点`;
      statsEl.textContent = `累计充值 ${w.total_recharged ?? 0} 点 · 累计消耗 ${w.total_spent ?? 0} 点`;
      adminEl.hidden = !data.isAdmin;
      const rows = Array.isArray(data.ledger) ? data.ledger : [];
      if (!rows.length) {
        ledgerEl.innerHTML = '<p class="hint">暂无消费或充值记录。输入上方兑换码即可立刻到账。</p>';
      } else {
        ledgerEl.innerHTML = rows.map(item => {
          const time = item.created_at ? new Date(item.created_at).toLocaleString('zh-CN', { hour12: false }) : '';
          const sign = item.delta > 0 ? '+' : '';
          const cls = item.delta > 0 ? 'pos' : 'neg';
          return `<div class="credits-ledger-item">
            <div>
              <strong>${esc(ledgerKindLabels[item.kind] || item.kind)}</strong>
              <span>${esc(item.description || '')} · ${esc(time)}</span>
            </div>
            <em class="${cls}">${sign}${item.delta} 点</em>
          </div>`;
        }).join('');
      }
    } catch (error) {
      statsEl.textContent = error.message;
      ledgerEl.innerHTML = '';
    }
  }

  form.onsubmit = async event => {
    event.preventDefault();
    const input = form.elements.code;
    const submit = form.querySelector('[type=submit]');
    const code = input.value.trim();
    if (!code) return;
    submit.disabled = input.disabled = true;
    statusEl.textContent = '正在核销兑换码…';
    try {
      const res = await requestCredits('/redeem', { code });
      input.value = '';
      statusEl.textContent = `兑换成功！已到账 ${res.points} 点，当前余额 ${res.balance} 点。`;
      await refresh();
    } catch (error) {
      statusEl.textContent = error.message;
    } finally {
      submit.disabled = input.disabled = false;
    }
  };

  void refresh();
}

export function openSettings({ showDialog, button }, requestedTab) {
  const online = isOnlineEdition();
  const tab = requestedTab === 'keys' ? 'keys'
    : online ? 'credits'
    : (requestedTab === 'credits' ? 'model' : (requestedTab || 'model'));

  const tabItems = online
    ? [['credits', '点数与兑换'], ['keys', '公众号草稿箱']]
    : [['model', '模型设置'], ['keys', '公众号草稿箱']];

  const tabs = '<nav class="tabs lab-tabs settings-tabs" aria-label="设置分类">' +
    tabItems.map(([id, label]) =>
      '<button type="button" data-settings-tab="' + id + '" aria-pressed="' + (id === tab) + '" class="' + (id === tab ? 'on' : '') + '">' + label + '</button>').join('') + '</nav>';

  function render(_title, body, style) {
    showDialog('设置', tabs + body, style);
    document.querySelectorAll('[data-settings-tab]').forEach(item => {
      item.onclick = () => openSettings({ showDialog, button }, item.dataset.settingsTab);
    });
  }

  if (tab === 'credits') return renderCreditsTab(render);
  if (tab === 'model') return openModelSettings({ showDialog: render, button });

  render('', `<form id="wechat-settings-form">
    <div class="wechat-guide">
      <strong>3 步绑定公众号草稿箱</strong>
      <ol>
        <li>登录 <a href="https://developers.weixin.qq.com/" target="_blank" rel="noopener">微信开发者平台（developers.weixin.qq.com）</a>，选择你的公众号进入开发配置，复制 <b>开发者 ID（AppID）</b> 和 <b>开发者密码（AppSecret）</b>（IP 白名单也在该网站内配置）。</li>
        <li>在同一页面找到 <b>IP 白名单</b>，点击修改并将运行本工作台的机器公网出口 IP 加入白名单（若不确定，保存后点「测试公众号连接」，微信会提示当前出口 IP）：
          <div class="wechat-ip-row" data-wechat-ip-row hidden>
            <code data-wechat-static-ip></code>
            <button type="button" class="btn quiet" data-copy-static-ip>复制 IP</button>
          </div>
        </li>
        <li>在下方填入 AppID 与 AppSecret，先点「保存密钥」，再点「测试公众号连接」确认连通。</li>
      </ol>
    </div>
    <label class="field">公众号 AppID<input name="appId" placeholder="wx 开头的 18 位开发者 ID" autocomplete="off" required></label>
    <label class="field">公众号 AppSecret<input name="appSecret" type="password" placeholder="32 位开发者密码（服务端加密保存）" autocomplete="new-password"></label>
    <p class="hint" data-key-status role="status">正在读取设置…</p>
    <div class="dialog-actions"><button type="button" class="btn quiet" data-key-reset hidden>移除已保存凭据</button>
    <button type="button" class="btn" data-key-test disabled>测试公众号连接</button>
    <button type="submit" class="btn primary" disabled>保存密钥</button></div>
    </form>`, 'model-settings-dialog');

  const form = document.querySelector('#wechat-settings-form');
  const { appId, appSecret } = form.elements;
  const status = form.querySelector('[data-key-status]');
  const staticIpRow = form.querySelector('[data-wechat-ip-row]');
  const staticIpEl = form.querySelector('[data-wechat-static-ip]');
  const copyIpBtn = form.querySelector('[data-copy-static-ip]');
  const save = form.querySelector('[type=submit]');
  const reset = form.querySelector('[data-key-reset]');
  const test = form.querySelector('[data-key-test]');
  let config;
  let currentStaticIp = DEFAULT_STATIC_IP;

  copyIpBtn.onclick = async () => {
    if (!currentStaticIp) return;
    try {
      await navigator.clipboard.writeText(currentStaticIp);
      copyIpBtn.textContent = '已复制';
      setTimeout(() => { copyIpBtn.textContent = '复制 IP'; }, 1800);
    } catch {
      status.textContent = '请手动复制白名单 IP：' + currentStaticIp;
    }
  };

  function display(data) {
    config = data;
    if (data.staticIp) {
      currentStaticIp = data.staticIp;
      staticIpEl.textContent = currentStaticIp;
      staticIpRow.hidden = false;
    } else {
      currentStaticIp = '';
      staticIpRow.hidden = true;
    }
    appId.value = data.appId || '';
    appSecret.value = '';
    appSecret.placeholder = data.configured ? '已加密保存，留空沿用原密钥' : '填写公众号 AppSecret';
    status.textContent = data.saved
      ? (data.encrypted ? '已加密保存到当前服务端，可点击「测试公众号连接」验证。' : '已保存到当前服务端，可点击「测试公众号连接」验证。')
      : data.configured ? '正在使用服务器环境配置。' : '尚未配置公众号凭据，请按上方 3 步完成配置。';
  }

  async function run(action) {
    [appId, appSecret, save, reset, test].forEach(input => { input.disabled = true; });
    try { await action(); }
    catch (error) {
      const msg = error.message || '操作失败';
      status.textContent = /40164|白名单/i.test(msg)
        ? (currentStaticIp
          ? `微信提示 IP 不在白名单中：请确认已将 ${currentStaticIp} 加入公众号 IP 白名单并保存，等待约 1 分钟后重试。`
          : `微信提示 IP 不在白名单中：请将报错中的出口 IP 加入公众号 IP 白名单并保存，等待约 1 分钟后重试。（${msg}）`)
        : msg;
    } finally {
      appId.disabled = appSecret.disabled = reset.disabled = false;
      save.disabled = !config;
      test.disabled = !config?.configured;
      reset.hidden = !config?.saved;
    }
  }

  form.onsubmit = event => {
    event.preventDefault();
    const values = { appId: appId.value, appSecret: appSecret.value };
    run(() => saveSettings(values));
  };
  reset.onclick = () => run(() => saveSettings({ action: 'reset' }));

  async function saveSettings(data) {
    const response = await requestWechat('settings', { data });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);
    display(result);
  }

  test.onclick = () => run(async () => {
    status.textContent = '正在测试已保存的公众号连接（校验 AppID/Secret 与 IP 白名单）…';
    const response = await requestWechat('draft?check=1', { signal: AbortSignal.timeout(30000) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    status.textContent = '✅ 公众号连接测试通过！现在可以在发布页一键推送到草稿箱。';
  });

  run(async () => {
    const response = await requestWechat('settings', { signal: AbortSignal.timeout(10000) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    display(data);
  });
}
