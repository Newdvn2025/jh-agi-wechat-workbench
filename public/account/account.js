const form = document.querySelector('form');
const nav = document.querySelector('nav');
const email = form.elements.email;
const token = form.elements.token;
const password = form.elements.password;
const confirmation = form.elements.confirmation;
const submit = document.querySelector('#submit');
const status = document.querySelector('#status');
const heading = document.querySelector('#heading');
const account = document.querySelector('#account');
const challenge = document.querySelector('#challenge');
const forgot = document.querySelector('#forgot');
const back = document.querySelector('#back');
const restart = document.querySelector('#restart');
let widget;
let verifiedChallenge = '';
let mode = 'otp';
let codeSent = false;
let busy = false;
let signedInEmail = '';
const cooldowns = new Map();
const cooldownKey = () => 'paperroom:otp:' + email.value.trim().toLowerCase();

function secondsLeft() {
  const key = cooldownKey();
  let end = cooldowns.get(key) || 0;
  try { end = Math.max(end, Number(sessionStorage.getItem(key)) || 0); } catch {}
  return Math.max(0, Math.ceil((end - Date.now()) / 1000));
}

function startCooldown(seconds) {
  const key = cooldownKey();
  const end = Date.now() + seconds * 1000;
  cooldowns.set(key, end);
  try { sessionStorage.setItem(key, String(end)); } catch {}
}

function updateSendControls() {
  const wait = mode === 'password' ? 0 : secondsLeft();
  submit.disabled = busy || (!codeSent && wait > 0);
  restart.disabled = busy;
  restart.textContent = wait ? `${wait} 秒后可重发 · 可更换邮箱` : '重新发送或更换邮箱';
  if (mode !== 'password' && !codeSent) submit.textContent = wait ? `${wait} 秒后可发送` : '发送验证码';
}

setInterval(updateSendControls, 1000);
email.addEventListener('input', updateSendControls);

async function request(body) {
  const response = await fetch('/api/auth/email', body ? {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  } : {});
  if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('邮箱登录暂未开放。');
  const data = await response.json();
  if (!response.ok) {
    if (body?.action === 'send' && response.status === 429) startCooldown(data.retryAfter || 60);
    const error = new Error(data.error);
    error.code = data.code;
    throw error;
  }
  return data;
}

function field(id, input, visible) {
  document.querySelector(id).hidden = !visible;
  input.disabled = !visible;
  input.required = visible;
}

function resetChallenge() {
  verifiedChallenge = '';
  if (widget !== undefined) window.turnstile.reset(widget);
}

function render() {
  const reset = mode === 'reset';
  nav.hidden = reset;
  back.hidden = !reset;
  forgot.hidden = reset || codeSent;
  restart.hidden = !codeSent;
  heading.textContent = reset ? '验证邮箱并设置新密码' : '登录工作台';
  email.readOnly = codeSent || (reset && Boolean(signedInEmail));
  challenge.hidden = codeSent;
  field('#code', token, codeSent);
  field('#password', password, mode === 'password' || (reset && codeSent));
  field('#confirmation', confirmation, reset && codeSent);
  password.autocomplete = reset ? 'new-password' : 'current-password';
  password.minLength = reset ? 8 : 1;
  document.querySelector('#password-label').textContent = reset ? '新密码' : '密码';
  submit.textContent = mode === 'password' ? '登录' : codeSent ? (reset ? '保存新密码' : '验证并登录') : '发送验证码';
  updateSendControls();
  for (const button of nav.querySelectorAll('[data-mode]')) button.setAttribute('aria-pressed', button.dataset.mode === mode);
}

function enter(next) {
  mode = next;
  codeSent = false;
  form.hidden = false;
  account.hidden = true;
  token.value = password.value = confirmation.value = '';
  status.textContent = '';
  render();
  resetChallenge();
}

function showAccount(address) {
  signedInEmail = address;
  form.hidden = nav.hidden = true;
  account.hidden = false;
  heading.textContent = '我的账号';
  status.textContent = '已登录 ' + address;
}

nav.addEventListener('click', event => {
  const next = event.target.closest('[data-mode]')?.dataset.mode;
  if (!busy && next && next !== mode) enter(next);
});
forgot.onclick = () => { if (!busy) enter('reset'); };
back.onclick = () => { if (!busy) signedInEmail ? showAccount(signedInEmail) : enter('otp'); };
restart.onclick = () => { if (!busy) enter(mode); };
document.querySelector('#change').onclick = () => {
  email.value = signedInEmail;
  enter('reset');
};

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (busy || (!codeSent && mode !== 'password' && secondsLeft())) return;
  busy = submit.disabled = true;
  const reset = mode === 'reset';
  try {
    if (!codeSent && !verifiedChallenge) throw new Error('请先完成人机验证。');
    if (mode === 'password') {
      const data = await request({ action: 'password', email: email.value, password: password.value, challenge: verifiedChallenge });
      showAccount(data.email);
    } else if (!codeSent) {
      const data = await request({ action: 'send', email: email.value, purpose: reset ? 'reset' : 'login', challenge: verifiedChallenge });
      startCooldown(data.retryAfter || 60);
      codeSent = true;
      render();
      status.textContent = '验证码已发送，请查收邮件。';
      token.focus();
    } else if (reset) {
      if (password.value !== confirmation.value) throw new Error('两次输入的密码不一致。');
      await request({ action: 'reset', email: email.value, token: token.value, password: password.value });
      signedInEmail = '';
      enter('password');
      status.textContent = '新密码已保存，请用新密码登录。';
    } else {
      const data = await request({ action: 'verify', email: email.value, token: token.value });
      showAccount(data.email);
    }
  } catch (error) {
    if (error.code === 'password_reset_code_used') enter('reset');
    status.textContent = error.message;
  } finally {
    if (!codeSent) resetChallenge();
    busy = false;
    updateSendControls();
  }
});

document.querySelector('#logout').onclick = async event => {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    await request({ action: 'logout' });
    location.replace('/account/');
  } catch (error) {
    status.textContent = error.message;
    button.disabled = false;
  }
};

try {
  const data = await request();
  if (data.email) showAccount(data.email);
  else enter('otp');
  window.paperroomTurnstileReady = () => {
    widget = window.turnstile.render('#challenge', {
      sitekey: data.siteKey,
      action: 'email_login',
      callback: value => { verifiedChallenge = value; },
      'expired-callback': () => { verifiedChallenge = ''; },
    });
  };
  const script = document.createElement('script');
  script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=paperroomTurnstileReady';
  script.async = true;
  script.onerror = () => { status.textContent = '无法加载人机验证，请稍后重试。'; };
  document.head.append(script);
} catch (error) {
  status.textContent = error.message;
}
