const APEX = window.APEX || (window.APEX = {});
APEX.API = window.APEX_API_URL || 'https://apex-crypto-api-z1il.onrender.com';
APEX.SUPABASE_URL = 'https://kjymnlwddesbaoiywcaa.supabase.co';
APEX.SUPABASE_KEY = 'sb_publishable_tnoutlKGxPdnjH4RDZICJA_ayKHZqFs';
APEX.SESSION_KEY = 'apex.auth.session.v1';
APEX.state = { session: null, account: null, selected: 'BTC/USDT', markets: [], marketType: 'spot' };
APEX.el = id => document.getElementById(id);
APEX.notify = message => { const toast = APEX.el('toast'); if (!toast) return; toast.textContent = message; toast.classList.add('visible'); setTimeout(() => toast.classList.remove('visible'), 2600); };
APEX.setSession = session => { APEX.state.session = session || null; try { session ? localStorage.setItem(APEX.SESSION_KEY, JSON.stringify(session)) : localStorage.removeItem(APEX.SESSION_KEY); } catch {} if (!session) { APEX.state.account = null; for (const id of ['balance-home', 'balance-assets']) { const node = APEX.el(id); if (node) node.textContent = '$0.00'; } for (const [id, copy] of [['balances-list','Sign in to view balances.'],['orders-list','Sign in to see orders.'],['requests-list','Sign in to view requests.']]) { const node = APEX.el(id); if (node) node.textContent = copy; } APEX.renderAdmin?.(null); } APEX.renderAuth?.(); };
APEX.validEmail = email => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
APEX.authRequest = async (path, options = {}) => {
  const response = await fetch(`${APEX.SUPABASE_URL}${path}`, { ...options, headers: { apikey: APEX.SUPABASE_KEY, 'Content-Type': 'application/json', ...(options.headers || {}) }, cache: 'no-store' });
  const data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(data.msg || data.message || data.error_description || `Auth request failed (${response.status})`); return data;
};
APEX.refreshSession = async () => {
  const refreshToken = APEX.state.session?.refresh_token; if (!refreshToken) return false;
  try { APEX.setSession(await APEX.authRequest('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: JSON.stringify({ refresh_token: refreshToken }) })); return true; }
  catch { APEX.setSession(null); APEX.showAuth?.('login'); return false; }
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
APEX.renderAuth = () => {
  const session = APEX.state.session, signed = Boolean(session?.access_token);
  const button = APEX.el('account-button'); if (button) { button.textContent = signed ? String(session.user?.email || 'A').charAt(0).toUpperCase() : 'A'; button.setAttribute('aria-label', document.documentElement.lang === 'zh-CN' ? '个人中心' : 'Account'); button.title = document.documentElement.lang === 'zh-CN' ? '个人中心' : 'Account'; }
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
    : '
  if (!APEX.state.session?.access_token) return null;
  const data = await APEX.api('/api/accounts/me'); APEX.state.account = data;
  APEX.updatePortfolioValue();
  const email = APEX.el('assets-account'); if (email) email.textContent = `${data.profile?.email || ''}${data.profile?.role === 'admin' ? ' · Admin' : ''}`;
  const list = APEX.el('balances-list'); if (list) list.innerHTML = (data.balances?.length ? data.balances.map(row => `<div class="order-row"><span>${row.asset}</span><strong class="num">${APEX.format(row.available)}</strong></div>`).join('') : '<p class="muted">No funded balances. Initial USDT balance: 0.00.</p>');
  APEX.renderOrders?.(data); APEX.renderRequests?.(data); APEX.renderAdmin?.(data); APEX.renderAuth(); return data;
};
APEX.signOut = async () => { const token = APEX.state.session?.access_token; try { if (token) await APEX.authRequest('/auth/v1/logout', { method: 'POST', headers: { Authorization: `Bearer ${token}` } }); } catch {} APEX.setSession(null); APEX.state.account = null; APEX.showAuth('login'); APEX.notify('Signed out'); };
APEX.submitAuth = async () => {
  const email = APEX.el('auth-email').value.trim().toLowerCase(), password = APEX.el('auth-password').value, message = APEX.el('auth-message');
  const registering = APEX.authMode === 'register';
  if (!APEX.validEmail(email)) { message.textContent = 'Enter a valid email address.'; return; }
  if (!password || password.length > 128 || (registering && password.length < 10)) {
    message.textContent = registering
      ? 'Registration password must be 10–128 characters.'
      : 'Enter your existing password (maximum 128 characters).';
    return;
  }
  const button = APEX.el('auth-submit'); button.disabled = true;
  try {
    // Authenticate directly with Supabase so a sleeping/misconfigured Render API
    // cannot block account creation or sign-in.
    const path = registering ? '/auth/v1/signup' : '/auth/v1/token?grant_type=password';
    const body = registering
      ? { email, password, data: { terms_accepted_at: new Date().toISOString(), terms_version: '2026-12-03' } }
      : { email, password };
    const data = await APEX.authRequest(path, { method: 'POST', body: JSON.stringify(body) });
    const session = data.session || data;
    if (registering && (!session.access_token || !session.refresh_token)) {
      message.textContent = 'Account created. Verify your email, then sign in.';
      APEX.setAuthMode('login');
      return;
    }
    if (!session.access_token || !session.refresh_token) throw new Error('Supabase did not return a persistent session.');
    APEX.setSession(session);
    APEX.el('auth-dialog').close();
    try {
      await APEX.loadAccount();
      APEX.notify(registering ? 'Account created and signed in' : 'Signed in successfully');
    } catch (accountError) {
      APEX.notify('Signed in. Account data service is temporarily unavailable.');
      console.error('Account data service unavailable:', accountError);
    }
  } catch (error) {
    message.textContent = error.message || 'Authentication failed. Please try again.';
  } finally {
    button.disabled = false;
  }
};
window.addEventListener('DOMContentLoaded', async () => {
  try { APEX.state.session = JSON.parse(localStorage.getItem(APEX.SESSION_KEY) || 'null'); } catch { APEX.state.session = null; }
  APEX.renderAuth(); APEX.el('auth-submit')?.addEventListener('click', APEX.submitAuth);
  APEX.el('account-button')?.addEventListener('click', () => APEX.state.session?.access_token ? APEX.openPage?.('profile') : APEX.showAuth('login'));
  try { if (APEX.state.session?.refresh_token) { if (APEX.state.session.expires_at && Date.now() >= (Number(APEX.state.session.expires_at) - 60) * 1000) await APEX.refreshSession(); if (APEX.state.session?.access_token) await APEX.loadAccount(); } }
  catch (error) { APEX.notify(`Account unavailable: ${error.message}`); }
});
 + APEX.format(total, 2);
  for (const id of ['balance-home','balance-assets']) { const node=APEX.el(id); if(node) node.textContent=display; }
  const note=APEX.el('portfolio-valuation-note');
  if(note) note.textContent=unpriced.length
    ? (document.documentElement.lang === 'zh-CN' ? '以下资产暂缺公开报价：' + [...new Set(unpriced)].join(', ') : 'No public quote for: ' + [...new Set(unpriced)].join(', '))
    : (document.documentElement.lang === 'zh-CN' ? '按可用余额及公开行情估算 · 不含冻结余额' : 'Estimated from available balances and public quotes · excludes reserved funds');
};
APEX.loadAccount = async () => {
  if (!APEX.state.session?.access_token) return null;
  const data = await APEX.api('/api/accounts/me'); APEX.state.account = data;
  const balance = data.balances?.find(row => row.asset === 'USDT')?.available ?? '0';
  for (const id of ['balance-home', 'balance-assets']) { const node = APEX.el(id); if (node) node.textContent = `$${APEX.format(balance, 2)}`; }
  const email = APEX.el('assets-account'); if (email) email.textContent = `${data.profile?.email || ''}${data.profile?.role === 'admin' ? ' · Admin' : ''}`;
  const list = APEX.el('balances-list'); if (list) list.innerHTML = (data.balances?.length ? data.balances.map(row => `<div class="order-row"><span>${row.asset}</span><strong class="num">${APEX.format(row.available)}</strong></div>`).join('') : '<p class="muted">No funded balances. Initial USDT balance: 0.00.</p>');
  APEX.renderOrders?.(data); APEX.renderRequests?.(data); APEX.renderAdmin?.(data); APEX.renderAuth(); return data;
};
APEX.signOut = async () => { const token = APEX.state.session?.access_token; try { if (token) await APEX.authRequest('/auth/v1/logout', { method: 'POST', headers: { Authorization: `Bearer ${token}` } }); } catch {} APEX.setSession(null); APEX.state.account = null; APEX.showAuth('login'); APEX.notify('Signed out'); };
APEX.submitAuth = async () => {
  const email = APEX.el('auth-email').value.trim().toLowerCase(), password = APEX.el('auth-password').value, message = APEX.el('auth-message');
  const registering = APEX.authMode === 'register';
  if (!APEX.validEmail(email)) { message.textContent = 'Enter a valid email address.'; return; }
  if (!password || password.length > 128 || (registering && password.length < 10)) {
    message.textContent = registering
      ? 'Registration password must be 10–128 characters.'
      : 'Enter your existing password (maximum 128 characters).';
    return;
  }
  const button = APEX.el('auth-submit'); button.disabled = true;
  try {
    // Authenticate directly with Supabase so a sleeping/misconfigured Render API
    // cannot block account creation or sign-in.
    const path = registering ? '/auth/v1/signup' : '/auth/v1/token?grant_type=password';
    const body = registering
      ? { email, password, data: { terms_accepted_at: new Date().toISOString(), terms_version: '2026-12-03' } }
      : { email, password };
    const data = await APEX.authRequest(path, { method: 'POST', body: JSON.stringify(body) });
    const session = data.session || data;
    if (registering && (!session.access_token || !session.refresh_token)) {
      message.textContent = 'Account created. Verify your email, then sign in.';
      APEX.setAuthMode('login');
      return;
    }
    if (!session.access_token || !session.refresh_token) throw new Error('Supabase did not return a persistent session.');
    APEX.setSession(session);
    APEX.el('auth-dialog').close();
    try {
      await APEX.loadAccount();
      APEX.notify(registering ? 'Account created and signed in' : 'Signed in successfully');
    } catch (accountError) {
      APEX.notify('Signed in. Account data service is temporarily unavailable.');
      console.error('Account data service unavailable:', accountError);
    }
  } catch (error) {
    message.textContent = error.message || 'Authentication failed. Please try again.';
  } finally {
    button.disabled = false;
  }
};
window.addEventListener('DOMContentLoaded', async () => {
  try { APEX.state.session = JSON.parse(localStorage.getItem(APEX.SESSION_KEY) || 'null'); } catch { APEX.state.session = null; }
  APEX.renderAuth(); APEX.el('auth-submit')?.addEventListener('click', APEX.submitAuth);
  APEX.el('account-button')?.addEventListener('click', () => APEX.state.session?.access_token ? APEX.openPage?.('profile') : APEX.showAuth('login'));
  try { if (APEX.state.session?.refresh_token) { if (APEX.state.session.expires_at && Date.now() >= (Number(APEX.state.session.expires_at) - 60) * 1000) await APEX.refreshSession(); if (APEX.state.session?.access_token) await APEX.loadAccount(); } }
  catch (error) { APEX.notify(`Account unavailable: ${error.message}`); }
});
