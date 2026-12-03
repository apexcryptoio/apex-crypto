/* APEX API bridge: real Supabase Auth sessions and server-backed account data. */
const API_BASE_URL = window.APEX_API_URL || 'https://apex-crypto-api-z1ll.onrender.com';
const SUPABASE_URL = 'https://kjymnlwddesbaoiywcaa.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_tnoutlKGxPdnjH4RDZICJA_ayKHZqFs';

(() => {
  'use strict';

  const SESSION_KEY = 'apex.auth.session.v1';
  const LEGACY_STATE_KEY = 'APEX_SINGLE_V1';
  let session = null;
  let accountSnapshot = null;
  let refreshing = null;

  const toast = message => typeof window.msg === 'function' ? window.msg(String(message)) : console.info(message);
  const byId = id => document.getElementById(id);
  const setText = (id, value) => { const el = byId(id); if (el) el.textContent = value; };
  const showAuth = (tab = 'login') => {
    byId('auth-gate')?.classList.remove('hide');
    if (typeof window.switchAuthTab === 'function') window.switchAuthTab(tab);
  };
  const saveSession = value => {
    session = value?.access_token ? value : null;
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else localStorage.removeItem(SESSION_KEY);
  };
  const validEmail = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
  const escapeHtml = value => String(value || '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);

  function zeroGuestState() {
    accountSnapshot = null;
    if (typeof ST !== 'undefined') {
      ST.logged = false; ST.email = ''; ST.name = ''; ST.usdt = 0; ST.earn = 0; ST.bots = 0; ST.dca = 0;
      ST.apiBalances = []; ST.holdings = { USDT: '0' }; ST.ords = []; ST.histOrds = []; ST.pendingTx = [];
      if (ST.w3?.bal && typeof ST.w3.bal === 'object') Object.keys(ST.w3.bal).forEach(asset => { ST.w3.bal[asset] = 0; });
    }
    setText('home-bal', '$0.00'); setText('ptot', '$0.00'); setText('psp', '0.00');
    setText('av', '0.00 USDT'); setText('wu', '0.00'); setText('wb', '0.00'); setText('oc', '0');
  }
  function clearSession({ showLogin = true } = {}) {
    saveSession(null);
    zeroGuestState();
    if (showLogin) showAuth('login');
  }

  async function refreshSession() {
    if (!session?.refresh_token) return false;
    if (refreshing) return refreshing;
    refreshing = (async () => {
      try {
        const response = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
          method: 'POST', headers: { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh_token: session.refresh_token }), cache: 'no-store'
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok || !payload.access_token) { clearSession(); return false; }
        saveSession(payload);
        return true;
      } catch (error) {
        console.warn('Could not refresh the sign-in session.', error);
        // Keep the refresh token for a later retry during a temporary network outage.
        return false;
      } finally { refreshing = null; }
    })();
    return refreshing;
  }

  async function api(path, { method = 'GET', body, auth = true, retry = true } = {}) {
    if (auth && session?.expires_at && Date.now() >= (Number(session.expires_at) - 60) * 1000) await refreshSession();
    const headers = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (auth) {
      if (!session?.access_token) { showAuth('login'); throw new Error('Please sign in to continue.'); }
      headers.Authorization = `Bearer ${session.access_token}`;
    }
    let response;
    try {
      response = await fetch(`${API_BASE_URL}${path}`, { method, headers, ...(body !== undefined ? { body: JSON.stringify(body) } : {}), cache: 'no-store' });
    } catch (error) { throw new Error(`Could not reach the API: ${error.message}`); }
    if (response.status === 401 && auth && retry && await refreshSession()) return api(path, { method, body, auth, retry: false });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 401 && auth) clearSession();
      throw new Error(payload?.error || `API request failed (${response.status})`);
    }
    return payload;
  }

  function format(value, digits = 8) {
    const number = Number(value || 0);
    return Number.isFinite(number) ? number.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: digits }) : '0.00';
  }
  function uiOrder(order) {
    return { ...order, p: order.symbol, s: String(order.side || '').toUpperCase(), pr: Number(order.limit_price), a: Number(order.quantity), filled: Number(order.filled_quantity || 0), tm: order.created_at ? new Date(order.created_at).toLocaleString() : '' };
  }
  function renderAccount(snapshot) {
    accountSnapshot = snapshot;
    const profile = snapshot?.profile || {};
    const balances = Array.isArray(snapshot?.balances) ? snapshot.balances : [];
    const orders = Array.isArray(snapshot?.orders) ? snapshot.orders : [];
    const deposits = Array.isArray(snapshot?.deposits) ? snapshot.deposits : [];
    const withdrawals = Array.isArray(snapshot?.withdrawals) ? snapshot.withdrawals : [];
    const usdt = balances.find(row => row.asset === 'USDT') || { available: '0' };
    if (typeof ST !== 'undefined') {
      ST.logged = true; ST.email = profile.email || ''; ST.name = profile.display_name || profile.email || '';
      ST.apiBalances = balances; ST.usdt = usdt.available;
      ST.holdings = Object.fromEntries(balances.map(row => [row.asset, row.available]));
      if (!Object.hasOwn(ST.holdings, 'USDT')) ST.holdings.USDT = '0';
      ST.ords = orders.filter(row => row.status === 'open').map(uiOrder);
      ST.histOrds = orders.filter(row => row.status !== 'open').map(uiOrder);
      ST.pendingTx = [
        ...deposits.filter(row => row.status === 'pending').map(row => ({ id: row.id, entityType: 'deposit', kind: 'DEPOSIT', coin: row.asset, net: row.network, amt: row.amount, user: profile.email, tm: row.created_at })),
        ...withdrawals.filter(row => row.status === 'pending').map(row => ({ id: row.id, entityType: 'withdrawal', kind: 'WITHDRAWAL', coin: row.asset, net: row.network, amt: row.amount, user: profile.email, tm: row.created_at }))
      ];
    }
    setText('home-bal', `$${format(usdt.available, 2)}`); setText('ptot', `$${format(usdt.available, 2)}`);
    setText('psp', format(usdt.available, 2)); setText('av', `${format(usdt.available)} USDT`);
    setText('wu', format(usdt.available)); setText('wb', format(balances.find(row => row.asset === 'BTC')?.available || 0));
    setText('oc', String(orders.filter(row => row.status === 'open').length));
    const avatar = byId('top-avatar');
    if (avatar) avatar.textContent = (profile.display_name || profile.email || '?').trim().charAt(0).toUpperCase();
    byId('auth-gate')?.classList.add('hide');
  }
  async function refreshAccount({ quiet = false } = {}) {
    const snapshot = await api('/api/accounts/me');
    renderAccount(snapshot);
    if (!quiet && typeof window.showOrd === 'function') window.showOrd('open');
    return snapshot;
  }
  function takeSession(payload) {
    const candidate = payload?.session || payload;
    if (!candidate?.access_token || !candidate?.refresh_token) throw new Error('Authentication did not return a refreshable session. Check Supabase Auth settings.');
    saveSession(candidate);
  }

  window.doLogin = async function doLogin() {
    const email = byId('l-email')?.value?.trim(), password = byId('l-pw')?.value;
    if (!validEmail(email) || !password) return toast('Enter a valid email and password.');
    try {
      const result = await api('/api/auth/login', { method: 'POST', auth: false, body: { email, password } });
      takeSession(result); await refreshAccount({ quiet: true }); toast('Signed in.');
    } catch (error) { toast(error.message); }
  };
  window.doRegister = async function doRegister() {
    const email = byId('r-email')?.value?.trim(), password = byId('r-pw')?.value;
    if (!validEmail(email)) return toast('Enter a valid email address.');
    if (!password || password.length < 10) return toast('Use a password of at least 10 characters.');
    try {
      const result = await api('/api/auth/register', { method: 'POST', auth: false, body: { email: email.toLowerCase(), password } });
      if (result.session?.access_token || result.access_token) {
        takeSession(result); await refreshAccount({ quiet: true }); toast('Account created and signed in.');
      } else {
        if (byId('l-email')) byId('l-email').value = email;
        if (typeof window.switchAuthTab === 'function') window.switchAuthTab('login');
        toast('Account created. Confirm your email, then sign in.');
      }
    } catch (error) { toast(error.message); }
  };
  window.apexLogout = async function apexLogout() {
    const token = session?.access_token;
    try { if (token) await fetch(`${SUPABASE_URL}/auth/v1/logout`, { method: 'POST', headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` } }); }
    catch (error) { console.warn('Remote sign-out could not be reached; local session will still be cleared.', error); }
    clearSession();
    if (typeof window.exitAllDrawers === 'function') window.exitAllDrawers();
    toast('Signed out.');
  };
  window.sync = async function sync() {
    if (!session?.access_token) { zeroGuestState(); return null; }
    try { return await refreshAccount(); } catch (error) { toast(error.message); return null; }
  };
  window.apexApiClient = Object.freeze({ request: api, refreshAccount, getAccessToken: () => session?.access_token || '', getAccountSnapshot: () => accountSnapshot, signOut: window.apexLogout });

  window.order = async function order() {
    const price = byId('ip')?.value?.trim(), quantity = byId('ia')?.value?.trim();
    if (!price || !quantity || Number(price) <= 0 || Number(quantity) <= 0) return toast('Enter a valid price and amount.');
    if (typeof cur === 'undefined' || !cur?.s) return toast('Select a market first.');
    try {
      const symbol = cur.s.includes('/') ? cur.s : `${cur.s}/USDT`;
      const result = await api('/api/orders', { method: 'POST', body: { symbol, side: typeof side !== 'undefined' ? side : 'buy', quantity, limitPrice: price } });
      if (byId('ia')) byId('ia').value = '';
      await refreshAccount({ quiet: true }); if (typeof window.showOrd === 'function') window.showOrd(result.order?.status === 'filled' ? 'hist' : 'open');
      toast('Order submitted to server.');
    } catch (error) { toast(error.message); }
  };
  window.cancelOrdExec = async function cancelOrdExec(id) {
    try { await api(`/api/orders/${encodeURIComponent(id)}`, { method: 'DELETE' }); await refreshAccount({ quiet: true }); if (typeof window.showOrd === 'function') window.showOrd('open'); toast('Order cancelled.'); }
    catch (error) { toast(error.message); }
  };
  window.subTxExec = async function subTxExec(kind, coin, network) {
    const asset = String(coin || '').toUpperCase(), input = byId(kind === 'DEPOSIT' ? 'dep-amt' : 'wda'), amount = input?.value?.trim();
    if (!amount || !/^\d+(?:\.\d{1,18})?$/.test(amount) || Number(amount) <= 0) return toast('Enter a valid positive amount.');
    try {
      let result;
      if (kind === 'DEPOSIT') {
        const txHash = window.prompt('Enter the transaction hash for the transfer you already made:');
        if (!txHash || txHash.trim().length < 8) return toast('A valid transaction hash is required.');
        result = await api('/api/deposits', { method: 'POST', body: { asset, network, amount, txHash: txHash.trim() } });
      } else {
        const destination = byId('wd-addr')?.value?.trim();
        if (!destination) return toast('Enter the destination address.');
        result = await api('/api/withdrawals', { method: 'POST', body: { asset, network, amount, destination } });
      }
      await refreshAccount({ quiet: true });
      const box = byId('net-box'); if (box) box.insertAdjacentHTML('beforeend', `<div class="card">${escapeHtml(result.message || 'Request submitted for review.')}</div>`);
      toast(kind === 'DEPOSIT' ? 'Deposit submitted for verification.' : 'Withdrawal request submitted for review.');
    } catch (error) { toast(error.message); }
  };
  window.approveTx = async function approveTx(target, approved, entityType) {
    const item = target && typeof target === 'object' ? target : (typeof ST !== 'undefined' && Array.isArray(ST.pendingTx) ? ST.pendingTx[Number(target)] : null);
    const id = item?.id || (typeof target === 'string' ? target : ''), type = entityType || item?.entityType;
    if (!id || !['deposit', 'withdrawal'].includes(type)) return toast('Approval needs a server request ID and entityType.');
    try { await api('/api/admin/approve', { method: 'POST', body: { entityType: type, id, action: approved ? 'approve' : 'reject' } }); await refreshAccount({ quiet: true }); toast('Review completed.'); }
    catch (error) { toast(error.message); }
  };

  const navIcons = {
    'n-home':'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/><path d="M9 21v-7h6v7"/></svg>',
    'n-markets':'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19V5M4 19h17M7 15l4-5 3 2 5-7"/></svg>',
    'n-trade':'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h15l-3-3M20 17H5l3 3"/></svg>',
    'n-rwa':'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 9 10-9 10L3 12zM12 7l4.5 5-4.5 5-4.5-5z"/></svg>',
    'n-assets':'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h10M7 12h10M7 16h6"/></svg>'
  };
  function initializeMarkets() {
    for (const [id, markup] of Object.entries(navIcons)) {
      const icon = byId(id)?.querySelector('span');
      if (icon) { icon.innerHTML = markup; icon.classList.add('nav-icon'); }
    }
    if (!byId('apex-nav-icon-style')) {
      const style = document.createElement('style'); style.id = 'apex-nav-icon-style';
      style.textContent = '.nbtn .nav-icon{display:flex;align-items:center;justify-content:center;margin-bottom:2px}.nbtn .nav-icon svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}';
      document.head.appendChild(style);
    }
    // Remove the old single-user demo credentials and any locally cached demo balance/state.
    if (byId('l-email')) byId('l-email').value = '';
    if (byId('l-pw')) byId('l-pw').value = '';
    if (byId('r-pw')) { byId('r-pw').minLength = 10; byId('r-pw').placeholder = 'At least 10 characters'; }
    try { localStorage.removeItem(LEGACY_STATE_KEY); } catch {}
    if (typeof window.renderM === 'function') window.renderM();
    injectSignOutButton();
  }
  function injectSignOutButton() {
    const body = byId('dbody');
    if (!body || !session?.access_token || body.querySelector('[data-apex-signout]')) return;
    const button = document.createElement('button'); button.type = 'button'; button.dataset.apexSignout = 'true';
    button.className = 'card'; button.style.cssText = 'width:100%;padding:12px;color:#fb7185;font-weight:700;cursor:pointer';
    button.textContent = 'Sign Out'; button.addEventListener('click', window.apexLogout);
    body.appendChild(button);
  }
  const drawerObserver = new MutationObserver(injectSignOutButton);
  if (byId('dbody')) drawerObserver.observe(byId('dbody'), { childList: true, subtree: true });

  async function refreshPublicMarkets() {
    try {
      const response = await fetch('https://api.binance.com/api/v3/ticker/24hr', { cache: 'no-store' });
      if (!response.ok) throw new Error(`Market feed returned ${response.status}`);
      const tickers = await response.json();
      const bySymbol = new Map(tickers.map(ticker => [ticker.symbol, ticker]));
      if (typeof COINS !== 'undefined') for (const coin of COINS) {
        if (coin.cat === 'RWA' || coin.cat === 'FUT') continue;
        const ticker = bySymbol.get(`${String(coin.s).replace('/', '').toUpperCase()}USDT`);
        if (!ticker) continue;
        const price = Number(ticker.lastPrice), change = Number(ticker.priceChangePercent);
        if (Number.isFinite(price)) coin.pr = price;
        if (Number.isFinite(change)) coin.chg = change;
      }
    } catch (error) { console.warn('Live market feed unavailable; showing local market data.', error); }
    if (typeof window.renderM === 'function') window.renderM();
    if (typeof window.ob === 'function') window.ob();
    if (typeof window.drawKline === 'function') window.drawKline();
  }
  window.liveTick = refreshPublicMarkets;

  async function initializeAuth() {
    initializeMarkets();
    byId('auth-gate')?.classList.remove('hide');
    zeroGuestState();
    try { session = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch { session = null; }
    if (!session?.access_token || !session?.refresh_token) { clearSession(); return; }
    if (session.expires_at && Date.now() >= (Number(session.expires_at) - 60) * 1000 && !await refreshSession()) return;
    try { await refreshAccount({ quiet: true }); }
    catch (error) {
      // A network outage should not destroy a potentially valid refresh token.
      if (/Could not reach the API/.test(error.message)) { showAuth('login'); toast('Cannot verify your account while the API is unavailable. Please retry.'); }
      else clearSession();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initializeAuth, { once: true });
  else initializeAuth();
  window.addEventListener('load', refreshPublicMarkets, { once: true });
  setInterval(refreshPublicMarkets, 15000);
})();
