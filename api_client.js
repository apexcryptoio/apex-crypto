const APEX = window.APEX || (window.APEX = {});
APEX.API = 'https://apex-crypto-api-z1il.onrender.com';
APEX.SUPABASE_URL = 'https://kjymnlwddesbaoiywcaa.supabase.co';
APEX.SUPABASE_KEY = 'sb_publishable_tnoutlKGxPdnjH4RDZICJA_ayKHZqFs';
// The APEX session manager owns refresh/persistence; avoid a second rotating refresh-token loop.
APEX.supabaseClient = window.supabase?.createClient?.(APEX.SUPABASE_URL, APEX.SUPABASE_KEY, { auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false } });
window.apexSupabase = APEX.supabaseClient;
APEX.SESSION_KEY = 'apex.auth.session.v1';
// Auth sessions are tab-scoped. Persist only a one-way SHA-256 fingerprint and
// the idempotency key; never store withdrawal destinations or raw request payloads.
APEX.idempotencyKey = async (scope, payload) => {
  const storageKey = 'apex.idempotency.' + scope;
  const serialized = JSON.stringify(payload);
  let fingerprint;
  try {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(serialized));
    fingerprint = [...new Uint8Array(digest)].map(value => value.toString(16).padStart(2, '0')).join('');
  } catch {
    // If secure hashing is unavailable, do not persist any request details.
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = [...bytes].map(value => value.toString(16).padStart(2, '0')).join('');
    return hex.slice(0,8)+'-'+hex.slice(8,12)+'-'+hex.slice(12,16)+'-'+hex.slice(16,20)+'-'+hex.slice(20);
  }
  try {
    const prior = JSON.parse(localStorage.getItem(storageKey) || 'null');
    if (prior?.key && prior?.fingerprint === fingerprint) return prior.key;
    // Migrate an older record in-place, replacing its raw payload with the hash.
    if (prior?.key && prior?.fingerprint === serialized) {
      localStorage.setItem(storageKey, JSON.stringify({ fingerprint, key: prior.key }));
      return prior.key;
    }
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = [...bytes].map(value => value.toString(16).padStart(2, '0')).join('');
    const key = crypto.randomUUID ? crypto.randomUUID() : hex.slice(0,8)+'-'+hex.slice(8,12)+'-'+hex.slice(12,16)+'-'+hex.slice(16,20)+'-'+hex.slice(20);
    localStorage.setItem(storageKey, JSON.stringify({ fingerprint, key }));
    return key;
  } catch {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = [...bytes].map(value => value.toString(16).padStart(2, '0')).join('');
    return hex.slice(0,8)+'-'+hex.slice(8,12)+'-'+hex.slice(12,16)+'-'+hex.slice(16,20)+'-'+hex.slice(20);
  }
};
APEX.clearIdempotencyKey = scope => { try { localStorage.removeItem('apex.idempotency.' + scope); } catch {} };
// Upgrade any legacy raw idempotency fingerprints already stored by older builds.
(async () => {
  for (const scope of ['withdrawal', 'deposit']) {
    const storageKey = 'apex.idempotency.' + scope;
    try {
      const prior = JSON.parse(localStorage.getItem(storageKey) || 'null');
      if (!prior?.key || typeof prior.fingerprint !== 'string' || /^[0-9a-f]{64}$/i.test(prior.fingerprint)) continue;
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(prior.fingerprint));
      const fingerprint = [...new Uint8Array(digest)].map(value => value.toString(16).padStart(2, '0')).join('');
      localStorage.setItem(storageKey, JSON.stringify({ fingerprint, key: prior.key }));
    } catch {}
  }
})();
APEX.state = { session: null, account: null, paperAccount: null, selected: 'BTC/USDT', markets: [], marketType: 'spot' };
APEX.el = id => document.getElementById(id);
APEX.notify = message => { const toast = APEX.el('toast'); if (!toast) return; toast.textContent = message; toast.classList.add('visible'); setTimeout(() => toast.classList.remove('visible'), 2600); };
let presenceTimer = null;
let presenceInFlight = false;
APEX.pingPresence = async () => {
  if (!APEX.state.session?.access_token || presenceInFlight) return;
  presenceInFlight = true;
  try { await APEX.api('/api/activity/ping', { method: 'POST', body: '{}' }); } catch {} finally { presenceInFlight = false; }
};
APEX.setSession = session => {
  APEX.state.session = session || null;
  try { session ? sessionStorage.setItem(APEX.SESSION_KEY, JSON.stringify(session)) : sessionStorage.removeItem(APEX.SESSION_KEY); } catch {}
  if (presenceTimer) { clearInterval(presenceTimer); presenceTimer = null; }
  if (session?.access_token) {
    APEX.pingPresence();
    presenceTimer = window.setInterval(() => APEX.pingPresence(), 60000);
  }
  if (!session) { APEX.state.account = null; APEX.state.paperAccount = null; for (const id of ['balance-home', 'balance-assets']) { const node = APEX.el(id); if (node) node.textContent = '$0.00'; } for (const [id, copy] of [['balances-list','Sign in to view balances.'],['orders-list','Sign in to see orders.'],['requests-list','Sign in to view requests.']]) { const node = APEX.el(id); if (node) node.textContent = copy; } APEX.renderAdmin?.(null); APEX.renderOrders?.(null); APEX.updatePortfolioValue?.(); }
  APEX.renderAuth?.();
};
APEX.validEmail = email => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
APEX.authRequest = async (path, options = {}) => {
  const response = await fetch(`${APEX.SUPABASE_URL}${path}`, { ...options, headers: { apikey: APEX.SUPABASE_KEY, 'Content-Type': 'application/json', ...(options.headers || {}) }, cache: 'no-store' });
  const data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(data.msg || data.message || data.error_description || `Auth request failed (${response.status})`); return data;
};
APEX.backendAuth = async (action, payload) => {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(`${APEX.API}/api/auth/${action}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload), cache: 'no-store', signal: controller.signal
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `Authentication service failed (${response.status})`);
    return data;
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('The APEX authentication server timed out. Please try again.');
    if (error instanceof TypeError) throw new Error('Cannot reach the APEX authentication server. Check the connection or try again shortly.');
    throw error;
  } finally {
    window.clearTimeout(timeout);
  }
};
let refreshInFlight = null;
APEX.refreshSession = async () => {
  if (refreshInFlight) return refreshInFlight;
  const refreshToken = APEX.state.session?.refresh_token; if (!refreshToken) return false;
  refreshInFlight = (async () => {
    try {
      const next = await APEX.authRequest('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: JSON.stringify({ refresh_token: refreshToken }) });
      try { await authClient().auth.setSession(next); } catch {}
      APEX.setSession(next);
      return true;
    } catch {
      try { await authClient().auth.signOut({ scope: 'local' }); } catch {}
      APEX.setSession(null); APEX.showAuth?.('login'); return false;
    }
  })();
  try { return await refreshInFlight; } finally { refreshInFlight = null; }
};
APEX.api = async (path, options = {}, retried = false) => {
  const session = APEX.state.session;
  if (session?.expires_at && Date.now() >= (Number(session.expires_at) - 60) * 1000) await APEX.refreshSession();
  if (!APEX.state.session?.access_token) throw new Error('Please sign in first.');
  const response = await fetch(`${APEX.API}${path}`, { ...options, headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Bearer ${APEX.state.session.access_token}`, ...(options.headers || {}) }, cache: 'no-store' });
  const data = await response.json().catch(() => ({}));
  if (response.status === 401 && !retried && await APEX.refreshSession()) return APEX.api(path, options, true);
  if (!response.ok) { if (response.status === 401) { APEX.setSession(null); APEX.showAuth?.('login'); } throw new Error(data.error || `API request failed (${response.status})`); }
  return data;
};
APEX.showAuth = mode => { const dialog = APEX.el('auth-dialog'); if (dialog && !dialog.open) dialog.showModal(); if (mode) APEX.setAuthMode?.(mode); };
APEX.format = (value, max = 8) => { const n = Number(value); return Number.isFinite(n) ? n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: max }) : '0.00'; };
APEX.getAvatarUrl = async path => {
  if (!path || !APEX.state.session?.access_token) return '';
  try {
    const { data, error } = await authClient().storage.from('avatars').createSignedUrl(path, 3600);
    if (error) return '';
    return data?.signedUrl || '';
  } catch { return ''; }
};
APEX.renderAuth = () => {
  const session = APEX.state.session, signed = Boolean(session?.access_token);
  const button = APEX.el('account-button'); if (button) { const path = APEX.state.account?.profile?.avatar_path; const hasAvatar = Boolean(path && APEX.SUPABASE_URL); button.dataset.hasAvatar = hasAvatar ? 'true' : 'false'; if (hasAvatar) { const img = document.createElement('img'); img.alt = ''; button.dataset.avatarPath = path; button.replaceChildren(img); APEX.getAvatarUrl(path).then(url => { if (button.dataset.avatarPath === path && url) img.src = url; else if (button.dataset.avatarPath === path && !url) { button.textContent = signed ? String(session.user?.email || 'A').charAt(0).toUpperCase() : 'A'; } }); } else { delete button.dataset.avatarPath; button.textContent = signed ? String(session.user?.email || 'A').charAt(0).toUpperCase() : 'A'; } button.setAttribute('aria-label', document.documentElement.lang === 'zh-CN' ? '个人中心' : 'Account'); button.title = document.documentElement.lang === 'zh-CN' ? '个人中心' : 'Account'; }
  const label = APEX.el('account-label'); if (label) label.textContent = signed ? (session.user?.email || (document.documentElement.lang === 'zh-CN' ? '账户已验证' : 'Account verified by server')) : (document.documentElement.lang === 'zh-CN' ? '登录后查看账户信息' : 'Sign in to view your account');
  const orderButton = APEX.el('place-order'); if (orderButton) orderButton.textContent = document.documentElement.lang === 'zh-CN' ? (signed ? '提交限价委托' : '登录后下单') : (signed ? 'Place limit order' : 'Sign in to place order');
};
APEX.updatePortfolioValue = () => {
  const balances = APEX.state.account?.balances || [];
  let total = 0; const unpriced = [];
  for (const row of balances) {
    const asset = String(row.asset || '').toUpperCase(), amount = Number(row.available || 0);
    if (!Number.isFinite(amount) || amount <= 0) continue;
    if (asset === 'USDT') { total += amount; continue; }
    const quote = APEX.state.markets.find(item => item.symbol === asset + 'USDT');
    if (quote && Number(quote.price) > 0) total += amount * Number(quote.price);
    else unpriced.push(asset);
  }
  const display = unpriced.length
    ? (document.documentElement.lang === 'zh-CN' ? '估值不完整' : 'Valuation incomplete')
    : String.fromCharCode(36) + APEX.format(total, 2);
  for (const id of ['balance-home', 'balance-assets']) { const node = APEX.el(id); if (node) node.textContent = display; }
  const noteText = unpriced.length
    ? (document.documentElement.lang === 'zh-CN' ? '以下资产暂缺公开报价：' + [...new Set(unpriced)].join(', ') : 'No public quote for: ' + [...new Set(unpriced)].join(', '))
    : (document.documentElement.lang === 'zh-CN' ? '按可用资产及公开行情估算 · 不含冻结余额' : 'Estimated from available balances and public quotes · excludes reserved funds');
  for (const id of ['portfolio-valuation-note','portfolio-valuation-home-note']) { const note=APEX.el(id); if(note) note.textContent=noteText; }
};
APEX.loadPaperAccount = async () => {
  if (!APEX.state.session?.access_token) { APEX.state.paperAccount = null; return null; }
  const data = await APEX.api('/api/paper/account'); APEX.state.paperAccount = data; APEX.renderOrders?.(APEX.state.account); return data;
};
APEX.loadAccount = async () => {
  if (!APEX.state.session?.access_token) return null;
  const data = await APEX.api('/api/accounts/me'); APEX.state.account = data;
  try { await APEX.loadPaperAccount(); } catch (error) { APEX.state.paperAccount = { mode:'account', balances:Array.isArray(data.walletBalances)?data.walletBalances:[], orders:Array.isArray(data.orders)?data.orders:[], trades:[] }; console.warn('Paper account endpoint unavailable; using the authenticated account wallet snapshot', error.message); }
  APEX.updatePortfolioValue(); APEX.renderAccountCenter?.();
  const email = APEX.el('assets-account'); if (email) email.textContent = `${data.profile?.email || ''}${data.profile?.role === 'admin' ? ' · Admin' : ''}`;
  const list = APEX.el('balances-list'); if (list) list.innerHTML = (data.balances?.length ? data.balances.map(row => `<div class="order-row"><span>${row.asset}</span><strong class="num">${APEX.format(row.available)}</strong></div>`).join('') : '<p class="muted">No funded balances. Initial USDT balance: 0.00.</p>');
  APEX.renderOrders?.(data); APEX.renderRequests?.(data); APEX.renderAdmin?.(data); APEX.renderAuth(); return data;
};
APEX.signOut = async () => {
  const token = APEX.state.session?.access_token;
  try { if (token) await APEX.authRequest('/auth/v1/logout', { method: 'POST', headers: { Authorization: `Bearer ${token}` } }); } catch {}
  try { await authClient().auth.signOut({ scope: 'local' }); } catch {}
  APEX.setSession(null); APEX.state.account = null; APEX.showAuth('login'); APEX.notify('Signed out');
};
let authCodeTimer = null;
let authCodeSeconds = 0;
function authMessage(text) { const node = APEX.el('auth-message'); if (node) node.textContent = text; }
function authClient() {
  if (!window.apexSupabase?.auth) throw new Error('Secure authentication is temporarily unavailable. Please refresh and try again.');
  return window.apexSupabase;
}
function authModeUI(mode) {
  APEX.authMode = mode;
  const register = mode === 'register', reset = mode === 'reset', login = mode === 'login';
  const title = APEX.el('auth-title');
  if (title) title.textContent = reset ? 'Reset password' : register ? 'Create your account' : 'Sign in';
  const submit = APEX.el('auth-submit');
  if (submit) submit.textContent = reset ? 'Reset password' : register ? 'Create account' : 'Sign in';
  const passLabel = APEX.el('password-label');
  if (passLabel) passLabel.textContent = reset ? 'New password' : 'Password';
  const pass = APEX.el('auth-password');
  if (pass) { pass.autocomplete = login ? 'current-password' : 'new-password'; pass.minLength = login ? 0 : 6; pass.required = true; pass.hidden = false; pass.removeAttribute('maxlength'); }
  const hint = APEX.el('password-hint');
  if (hint) { hint.hidden = reset; hint.textContent = login ? 'Enter your account password.' : 'Choose a password with at least 6 characters.'; }
  const codeRow = APEX.el('auth-code-row'); if (codeRow) codeRow.hidden = !(register || reset);
  const forgot = APEX.el('auth-forgot'); if (forgot) forgot.hidden = !login;
  const tabs = APEX.el('auth-tabs'); if (tabs) tabs.hidden = reset;
  const agreement = APEX.el('auth-agreement'); if (agreement) agreement.hidden = !register;
  const code = APEX.el('auth-code'); if (code) { code.required = register || reset; code.value = ''; code.inputMode = 'numeric'; code.maxLength = 8; code.pattern = '[0-9]{6,8}'; code.autocomplete = 'one-time-code'; code.setAttribute('aria-label','6–8 digit email verification code'); }
  document.querySelectorAll('[data-auth-mode]').forEach(tab => tab.classList.toggle('active', tab.dataset.authMode === mode));
  if (authCodeTimer) { clearInterval(authCodeTimer); authCodeTimer = null; }
  authCodeSeconds = 0;
  const send = APEX.el('auth-send-code'); if (send) { send.disabled = false; send.textContent = 'Send verification code'; }
  authMessage('');
}
APEX.setAuthMode = authModeUI;
APEX.pendingSignupEmail = (() => { try { return sessionStorage.getItem('apex.pending.signup.email') || null; } catch { return null; } })();
APEX.sendAuthCode = async () => {
  const mode = APEX.authMode;
  if (!['register','reset'].includes(mode)) { authMessage('Select Create account or Forgot password to request a verification code.'); return; }
  const email = APEX.el('auth-email').value.trim().toLowerCase();
  if (!APEX.validEmail(email)) { authMessage('Enter a valid email address first.'); APEX.el('auth-email').focus(); return; }
  const button = APEX.el('auth-send-code'); if (button?.disabled) return;
  if (button) { button.disabled = true; button.textContent = 'Sending…'; }
  try {
    if (mode === 'register') {
      if (APEX.pendingSignupEmail === email) {
        await APEX.backendAuth('resend', { email });
      } else {
        const password = APEX.el('auth-password').value;
        if (typeof password !== 'string' || password.length < 6 || password.length > 128) throw new Error('Password must be 6–128 characters.');
        const result = await APEX.backendAuth('register', { email, password });
        if (result.session?.access_token) {
          APEX.setSession(result.session);
          await authClient().auth.setSession(result.session);
          APEX.el('auth-dialog').close();
          await APEX.loadAccount();
          APEX.notify('Account created and signed in');
          return;
        }
        APEX.pendingSignupEmail = email;
        try { sessionStorage.setItem('apex.pending.signup.email', email); } catch {}
      }
    } else {
      const { error } = await authClient().auth.resetPasswordForEmail(email, { redirectTo: 'https://apex-global-portal.apex-global.workers.dev/' });
      if (error) throw error;
    }
    authMessage('If this email can be registered, we’ll send a verification code. Check your inbox and spam folder.');
    authCodeSeconds = 60;
    const tick = () => {
      if (!button) return;
      button.textContent = authCodeSeconds > 0 ? `Resend in ${authCodeSeconds}s` : 'Send Code';
      button.disabled = authCodeSeconds > 0;
      if (authCodeSeconds <= 0 && authCodeTimer) { clearInterval(authCodeTimer); authCodeTimer = null; }
      authCodeSeconds--;
    };
    tick(); authCodeTimer = setInterval(tick, 1000);
  } catch (error) {
    if (button) { button.disabled = false; button.textContent = 'Send verification code'; }
    console.error('Verification email request failed:', error);
    authMessage(error.message || 'We couldn’t send the verification code. Please try again.');
  }
};
APEX.submitAuth = async () => {
  const email = APEX.el('auth-email').value.trim().toLowerCase();
  const password = APEX.el('auth-password').value;
  const code = APEX.el('auth-code')?.value.trim() || '';
  const mode = APEX.authMode || 'login';
  const registering = mode === 'register', resetting = mode === 'reset';
  if (!APEX.validEmail(email)) { authMessage('Enter a valid email address.'); return; }
  if (registering || resetting) {
    if (registering && (!/^\d{6,8}$/.test(code) || APEX.pendingSignupEmail !== email)) {
      await APEX.sendAuthCode();
      return;
    }
    if (!/^\d{6,8}$/.test(code)) { authMessage('Enter the 6–8 digit email verification code.'); return; }
    if (typeof password !== 'string' || password.length < 6 || password.length > 128) { authMessage('Password must be 6–128 characters.'); return; }
  } else if (!password || password.length > 128) {
    authMessage('Enter your password (maximum 128 characters).'); return;
  }
  const button = APEX.el('auth-submit');
  const originalButtonText = button.textContent;
  button.disabled = true;
  button.textContent = registering ? 'Verifying…' : resetting ? 'Resetting…' : 'Signing in…';
  authMessage(registering ? 'Verifying your email code…' : resetting ? 'Updating your password…' : 'Signing in securely…');
  try {
    let session;
    if (registering) {
      const result = await APEX.backendAuth('verify', { email, token: code });
      session = result.session;
      if (!session?.access_token) throw new Error('Email verification did not return a secure session. Please request a new code.');
      await authClient().auth.setSession(session);
      APEX.pendingSignupEmail = null;
      try { sessionStorage.removeItem('apex.pending.signup.email'); } catch {}
    } else if (resetting) {
      const supabase = authClient();
      const { data: verified, error: verifyError } = await supabase.auth.verifyOtp({ email, token: code, type: 'recovery' });
      if (verifyError) throw verifyError;
      if (!verified?.session) throw new Error('Verification succeeded but no secure session was returned. Please request a new code.');
      session = verified.session;
      APEX.setSession(session);
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      await supabase.auth.signOut();
      APEX.setSession(null);
      authModeUI('login');
      authMessage('Password reset successfully. Sign in with your new password.');
      return;
    } else {
      const result = await APEX.backendAuth('login', { email, password });
      session = result.session;
      if (!session?.access_token) throw new Error('Sign in did not return a secure session.');
      await authClient().auth.setSession(session);
    }
    APEX.setSession(session);
    APEX.el('auth-dialog').close();
    try {
      await APEX.loadAccount();
      APEX.notify(registering ? 'Account created and email verified' : 'Signed in successfully');
    } catch (accountError) {
      APEX.notify('Signed in. Account data service is temporarily unavailable.');
      console.error('Account data service unavailable:', accountError);
    }
  } catch (error) {
    authMessage(error.message || 'Authentication failed. Please try again.');
  } finally {
    button.disabled = false;
    button.textContent = originalButtonText;
  }
};
document.addEventListener('click', async event => {
  const codeButton = event.target?.closest?.('#auth-send-code');
  if (codeButton) {
    event.preventDefault();
    event.stopPropagation();
    if (codeButton.disabled) return;
    try { await APEX.sendAuthCode(); }
    catch (error) {
      console.error('Verification code button failed:', error);
      authMessage(error?.message || 'We couldn’t send the verification code. Please try again.');
    }
    return;
  }
  const modeButton = event.target?.closest?.('[data-auth-mode]');
  if (modeButton) {
    event.preventDefault();
    APEX.setAuthMode(modeButton.dataset.authMode);
  }
}, true);
window.addEventListener('DOMContentLoaded', async () => {
  try {
    // One-time migration from the previous persistent store, then erase it.
    const legacy = localStorage.getItem(APEX.SESSION_KEY);
    if (!sessionStorage.getItem(APEX.SESSION_KEY) && legacy) sessionStorage.setItem(APEX.SESSION_KEY, legacy);
    localStorage.removeItem(APEX.SESSION_KEY);
    const restoredSession = JSON.parse(sessionStorage.getItem(APEX.SESSION_KEY) || 'null');
    APEX.setSession(restoredSession);
  } catch { APEX.state.session = null; }
  APEX.renderAuth(); APEX.setAuthMode('login');
  APEX.el('auth-form')?.addEventListener('submit', async event => {
    event.preventDefault();
    try { await APEX.submitAuth(); }
    catch (error) { console.error('Authentication form failed:', error); authMessage(error?.message || 'We couldn’t complete that request. Please try again.'); }
  });
  APEX.el('auth-forgot')?.addEventListener('click', () => APEX.setAuthMode('reset'));
  APEX.el('auth-code')?.addEventListener('input', event => { event.target.value = event.target.value.replace(/\D/g, '').slice(0, 8); });
  APEX.el('account-button')?.addEventListener('click', () => APEX.state.session?.access_token ? APEX.openPage?.('profile') : APEX.showAuth('login'));
  try { if (APEX.state.session?.refresh_token) { if (APEX.state.session.expires_at && Date.now() >= (Number(APEX.state.session.expires_at) - 60) * 1000) await APEX.refreshSession(); if (APEX.state.session?.access_token) await APEX.loadAccount(); } }
  catch (error) { APEX.notify(`Account unavailable: ${error.message}`); }
});
