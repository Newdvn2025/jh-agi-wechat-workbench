const path = '/api/auth/email';
const turnstileSiteKey = '0x4AAAAAAGmMd0ZnOwiFIwII';
const cookieName = '__Host-paperroom-session';
const json = (body, status = 200, headers = {}) => Response.json(body, {
  status, headers: { 'Cache-Control': 'no-store', ...headers },
});
const cookie = (value, age) => `${cookieName}=${value}; Path=/; Max-Age=${age}; Secure; HttpOnly; SameSite=Lax`;

async function supabase(env, route, { body, token, method = body ? 'POST' : 'GET' } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    return await fetch(new URL('/auth/v1/' + route, env.SUPABASE_URL).href, {
    method,
    headers: {
      apikey: env.SUPABASE_PUBLISHABLE_KEY,
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    redirect: 'manual',
    signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

const sessionToken = request => (request.headers.get('Cookie') || '').split(';').map(part => part.trim())
  .find(part => part.startsWith(cookieName + '='))?.slice(cookieName.length + 1);

function signedIn(session) {
  if (!session.access_token || !session.user?.email) return json({ error: '登录未完成，请重试。' }, 502);
  const age = Math.max(1, Math.min(3600, Number(session.expires_in) || 3600));
  return json({ email: session.user.email }, 200, { 'Set-Cookie': cookie(session.access_token, age) });
}

async function emailAuth(request, env, url) {
  if (!env.SUPABASE_URL || !env.SUPABASE_PUBLISHABLE_KEY || env.EMAIL_AUTH_ENABLED !== '1') {
    return json({ error: '邮箱登录暂未开放。' }, 503);
  }
  const token = sessionToken(request);
  if (request.method === 'GET') {
    if (token) {
      const response = await supabase(env, 'user', { token });
      if (response.ok) {
        const user = await response.json();
        return json({ email: user.email, workspaceId: user.id, siteKey: turnstileSiteKey });
      }
      if (![401, 403].includes(response.status)) return json({ error: '暂时无法读取账号。' }, 502);
    }
    return json({ siteKey: turnstileSiteKey }, 200, token ? { 'Set-Cookie': cookie('', 0) } : {});
  }
  if (request.method !== 'POST') return json({ error: '请求方法不支持。' }, 405);
  if (request.headers.get('Origin') !== url.origin || !request.headers.get('Content-Type')?.startsWith('application/json')) {
    return json({ error: '请从工作台登录页操作。' }, 403);
  }
  const body = await request.text();
  if (body.length > 4096) return json({ error: '请求过长。' }, 413);
  let data;
  try { data = JSON.parse(body); } catch { return json({ error: '登录请求格式有误。' }, 400); }
  if (data?.action === 'logout') {
    if (token) {
      const response = await supabase(env, 'logout?scope=local', { token, method: 'POST' });
      if (!response.ok && ![401, 403].includes(response.status)) return json({ error: '暂时无法退出，请重试。' }, 502);
    }
    return json({}, 200, { 'Set-Cookie': cookie('', 0) });
  }
  const email = typeof data?.email === 'string' ? data.email.trim().toLowerCase() : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: '请填写有效邮箱。' }, 400);
  if (['send', 'password'].includes(data.action)) {
    if (typeof data.challenge !== 'string' || !data.challenge.trim() || data.challenge.length > 2048) return json({ error: '请完成人机验证。' }, 400);
    if (data.action === 'password') {
      if (typeof data.password !== 'string' || !data.password || new TextEncoder().encode(data.password).length > 72) return json({ error: '请检查密码。' }, 400);
      const response = await supabase(env, 'token?grant_type=password', {
        body: { email, password: data.password, gotrue_meta_security: { captcha_token: data.challenge } },
      });
      if (response.status === 429) return json({ error: '尝试过于频繁，请稍后再试。' }, 429);
      if (!response.ok) return json({ error: '邮箱或密码有误，或人机验证已失效。' }, 400);
      return signedIn(await response.json());
    }
    const ip = request.headers.get('CF-Connecting-IP');
    if (!ip || !env.OTP_SEND_LIMIT) return json({ error: '验证码发送暂不可用。' }, 503);
    const limit = await env.OTP_SEND_LIMIT.limit({ key: ip });
    const cooldown = () => json({ error: '发送过于频繁，请等待 60 秒再试。', retryAfter: 60 }, 429, { 'Retry-After': '60' });
    if (!limit.success) return cooldown();
    const response = await supabase(env, 'otp', {
      body: { email, create_user: data.purpose !== 'reset' && env.EMAIL_SIGNUP_OPEN === '1', gotrue_meta_security: { captcha_token: data.challenge } },
    });
    if (response.status === 429) return cooldown();
    if (!response.ok) return json({ error: '验证码未能发送，请稍后再试。' }, 400);
    return json({ sent: true, retryAfter: 60 });
  }
  if (!['verify', 'reset'].includes(data.action) || typeof data.token !== 'string' || !/^\d{6,10}$/.test(data.token)) {
    return json({ error: '请输入邮件中的完整数字验证码。' }, 400);
  }
  if (data.action === 'reset' && (typeof data.password !== 'string' || data.password.length < 8 || new TextEncoder().encode(data.password).length > 72)) {
    return json({ error: '新密码至少 8 个字符，且不能超过 72 字节。' }, 400);
  }
  const response = await supabase(env, 'verify', { body: { email, token: data.token, type: 'email' } });
  if (response.status === 429) return json({ error: '验证过于频繁，请稍后再试。' }, 429);
  if (!response.ok) return json({ error: '验证码无效或已过期。' }, 400);
  const session = await response.json();
  if (data.action === 'verify') return signedIn(session);
  if (!session.access_token) return json({ error: '邮箱验证失败，请重试。' }, 400);
  const updated = await supabase(env, 'user', { method: 'PUT', token: session.access_token, body: { password: data.password } });
  const revoked = await supabase(env, updated.ok ? 'logout?scope=global' : 'logout?scope=local', {
    method: 'POST', token: session.access_token,
  });
  if (!updated.ok) {
    const failure = await updated.json().catch(() => ({}));
    const messages = {
      same_password: '新密码和原密码相同。可以直接用原密码登录，或重新获取验证码后换一个新密码。',
      weak_password: '新密码未达到安全要求。请重新获取验证码，并使用更长、未在其他网站使用过的密码。',
    };
    const message = Object.hasOwn(messages, failure?.error_code) ? messages[failure.error_code]
      : '密码未能更新。此次验证码已使用，请重新获取验证码后重试。';
    return json({ error: message, code: 'password_reset_code_used' }, updated.status >= 500 ? 502 : 400);
  }
  if (!revoked.ok && ![401, 403].includes(revoked.status)) {
    return json({ error: '密码已更新，请重新登录。暂未能确认其他设备会话已退出。' }, 502, { 'Set-Cookie': cookie('', 0) });
  }
  return json({ updated: true }, 200, { 'Set-Cookie': cookie('', 0) });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname === path) return await emailAuth(request, env, url);
      if (url.pathname === '/account') return Response.redirect(new URL('/account/', url), 302);
      const publicPaths = ['/account/', '/account/index.html', '/account/account.js', '/brand/jinghong-avatar.png'];
      if (publicPaths.includes(url.pathname)) return env.ASSETS.fetch(request);
      const token = sessionToken(request);
      const identity = token ? await supabase(env, 'user', { token }) : null;
      if (identity && !identity.ok && ![401, 403].includes(identity.status)) {
        return json({ error: '暂时无法验证登录状态，请稍后再试。' }, 502);
      }
      if (!identity?.ok) {
        if (url.pathname.startsWith('/api/')) return json({ error: '请先登录。' }, 401);
        return new Response(null, { status: 302, headers: { Location: '/account/', 'Cache-Control': 'no-store' } });
      }
      if (url.pathname.startsWith('/api/')) return json({ error: '接口未开放。' }, 404);
      const asset = await env.ASSETS.fetch(request);
      const response = new Response(asset.body, asset);
      response.headers.set('Cache-Control', 'private, no-store');
      if (!response.headers.get('Content-Type')?.includes('text/html')) return response;
      const { id } = await identity.json();
      if (typeof id !== 'string' || !/^[a-f0-9-]{36}$/i.test(id)) {
        return json({ error: '暂时无法读取账号工作区。' }, 502);
      }
      return new HTMLRewriter().on('meta[name="paperroom-workspace"]', {
        element(meta) { meta.setAttribute('content', id); },
      }).transform(response);
    }
    catch (error) {
      console.error('Email authentication request failed', error instanceof Error ? error.name : 'UnknownError');
      return json({ error: '认证服务暂时不可用，请稍后重试。' }, 502);
    }
  },
};
