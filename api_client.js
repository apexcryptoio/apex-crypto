/* APEX API bridge and public market UI enhancements. */
const API_BASE_URL = window.APEX_API_URL || 'https://apex-crypto-api-z1ll.onrender.com';

(() => {
  'use strict';
  let accessToken = '';
  let accountSnapshot = null;

  const toast = message => typeof window.msg === 'function' ? window.msg(String(message)) : console.info(message);
  const setText = (id, value) => { const el = document.getElementById(id); if (el) el.textContent = value; };
  const showAuth = (tab = 'login') => {
    document.getElementById('auth-gate')?.classList.remove('hide');
    if (typeof window.switchAuthTab === 'function') window.switchAuthTab(tab);
  };
  const escapeHtml = value => String(value || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  function clearGuestView() {
    accessToken = '';
    accountSnapshot = null;
    if (typeof ST !== 'undefined') {
      ST.logged = false;
      ST.usdt = 0;
      ST.earn = 0;
      ST.bots = 0;
      ST.dca = 0;
      ST.holdings = { USDT: '0' };
      ST.apiBalances = [];
      ST.ords = [];
      ST.histOrds = [];
      ST.pendingTx = [];
      if (ST.w3?.bal && typeof ST.w3.bal === 'object') Object.keys(ST.w3.bal).forEach(asset => { ST.w3.bal[asset] = 0; });
    }
    setText('home-bal', '$0.00'); setText('ptot', '$0.00'); setText('psp', '0.00');
    setText('av', '0.00 USDT'); setText('wu', '0.00'); setText('wb', '0.00'); setText('oc', '0');
    document.getElementById('auth-gate')?.classList.add('hide');
  }

  async function api(path, { method = 'GET', body, auth = true } = {}) {
    const headers = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (auth) {
      if (!accessToken) { showAuth('login'); throw new Error('Please sign in to continue. Browse mode is available without signing in.'); }
      headers.Authorization = `Bearer ${accessToken}`;
    }
    let response;
    try {
      response = await fetch(`${API_BASE_URL}${path}`, { method, headers, ...(body !== undefined ? { body: JSON.stringify(body) } : {}), cache: 'no-store' });
    } catch (error) { throw new Error(`Could not reach the API at ${API_BASE_URL}: ${error.message}`); }
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 401 && auth) { clearGuestView(); showAuth('login'); }
      throw new Error(payload?.error || `API request failed (${response.status})`);
    }
    return payload;
  }

  function format(value, digits = 4) {
    const n = Number(value || 0);
    return Number.isFinite(n) ? n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: digits }) : '0.00';
  }
  function uiOrder(order) {
    return { ...order, p: order.symbol, s: String(order.side || '').toUpperCase(), pr: Number(order.limit_price), a: Number(order.quantity), filled: Number(order.filled_quantity || 0), tm: order.created_at ? new Date(order.created_at).toLocaleString() : '' };
  }
  function renderAccount(snapshot) {
    accountSnapshot = snapshot;
    const profile = snapshot.profile || {};
    const balances = Array.isArray(snapshot.balances) ? snapshot.balances : [];
    const orders = Array.isArray(snapshot.orders) ? snapshot.orders : [];
    const deposits = Array.isArray(snapshot.deposits) ? snapshot.deposits : [];
    const withdrawals = Array.isArray(snapshot.withdrawals) ? snapshot.withdrawals : [];
    const usdt = balances.find(row => row.asset === 'USDT') || { available: '0' };
    if (typeof ST !== 'undefined') {
      ST.logged = true; ST.email = profile.email || ST.email || ''; ST.name = profile.display_name || ST.name || ST.email;
      ST.apiBalances = balances; ST.usdt = usdt.available;
      ST.holdings = Object.fromEntries(balances.map(row => [row.asset, row.available]));
      ST.ords = orders.filter(row => row.status === 'open').map(uiOrder);
      ST.histOrds = orders.filter(row => row.status !== 'open').map(uiOrder);
      ST.pendingTx = [
        ...deposits.filter(row => row.status === 'pending').map(row => ({ id: row.id, entityType: 'deposit', kind: 'DEPOSIT', coin: row.asset, net: row.network, amt: row.amount, user: profile.email || '', tm: row.created_at })),
        ...withdrawals.filter(row => row.status === 'pending').map(row => ({ id: row.id, entityType: 'withdrawal', kind: 'WITHDRAWAL', coin: row.asset, net: row.network, amt: row.amount, user: profile.email || '', tm: row.created_at }))
      ];
    }
    setText('home-bal', `$${format(usdt.available, 2)}`); setText('ptot', `$${format(usdt.available, 2)}`);
    setText('psp', format(usdt.available, 2)); setText('av', `${format(usdt.available, 8)} USDT`);
    setText('wu', format(usdt.available, 8)); setText('wb', format(balances.find(row => row.asset === 'BTC')?.available || 0, 8));
    setText('oc', String(orders.filter(row => row.status === 'open').length));
    document.getElementById('auth-gate')?.classList.add('hide');
  }
  const refreshAccount = async ({ quiet = false } = {}) => {
    const snapshot = await api('/api/accounts/me'); renderAccount(snapshot);
    if (!quiet && typeof window.showOrd === 'function') window.showOrd('open');
    return snapshot;
  };
  function takeToken(payload) {
    accessToken = payload?.session?.access_token || payload?.access_token || '';
    if (!accessToken) throw new Error('No session token returned. Check email confirmation, then sign in.');
  }

  window.doLogin = async function doLogin() {
    const email = document.getElementById('l-email')?.value?.trim(), password = document.getElementById('l-pw')?.value;
    if (!email || !password) return toast('Enter your email and password.');
    try { takeToken(await api('/api/auth/login', { method: 'POST', auth: false, body: { email, password } })); await refreshAccount({ quiet: true }); toast('Signed in.'); }
    catch (error) { toast(error.message); }
  };
  window.doRegister = async function doRegister() {
    const email = document.getElementById('r-email')?.value?.trim(), password = document.getElementById('r-pw')?.value;
    if (!email || !password) return toast('Enter your email and password.');
    if (password.length < 10) return toast('Use a password of at least 10 characters.');
    try {
      const result = await api('/api/auth/register', { method: 'POST', auth: false, body: { email, password } });
      if (result.session?.access_token || result.access_token) { takeToken(result); await refreshAccount({ quiet: true }); toast('Account created and signed in.'); }
      else toast('Account created. Check your email to confirm, then sign in.');
    } catch (error) { toast(error.message); }
  };
  window.sync = async function sync() { if (!accessToken) return null; try { return await refreshAccount(); } catch (error) { toast(error.message); return null; } };
  window.order = async function order() {
    const price = document.getElementById('ip')?.value?.trim(), quantity = document.getElementById('ia')?.value?.trim();
    if (!price || !quantity || Number(price) <= 0 || Number(quantity) <= 0) return toast('Enter a valid price and amount.');
    if (typeof cur === 'undefined' || !cur?.s) return toast('Select a market first.');
    try {
      const symbol = cur.s.includes('/') ? cur.s : `${cur.s}/USDT`;
      const result = await api('/api/orders', { method: 'POST', body: { symbol, side: typeof side !== 'undefined' ? side : 'buy', quantity, limitPrice: price } });
      const input = document.getElementById('ia'); if (input) input.value = '';
      await refreshAccount({ quiet: true }); if (typeof window.showOrd === 'function') window.showOrd(result.order?.status === 'filled' ? 'hist' : 'open');
      toast('Order submitted to server.');
    } catch (error) { toast(error.message); }
  };
  window.cancelOrdExec = async function cancelOrdExec(id) {
    try { await api(`/api/orders/${encodeURIComponent(id)}`, { method: 'DELETE' }); await refreshAccount({ quiet: true }); if (typeof window.showOrd === 'function') window.showOrd('open'); toast('Order cancelled.'); }
    catch (error) { toast(error.message); }
  };
  window.subTxExec = async function subTxExec(kind, coin, network) {
    const asset = String(coin || '').toUpperCase(), input = document.getElementById(kind === 'DEPOSIT' ? 'dep-amt' : 'wda'), amount = input?.value?.trim();
    if (!amount || !/^\d+(?:\.\d{1,18})?$/.test(amount) || Number(amount) <= 0) return toast('Enter a valid positive amount.');
    try {
      let result;
      if (kind === 'DEPOSIT') {
        const txHash = window.prompt('Enter the transaction hash for the transfer you already made:');
        if (!txHash || txHash.trim().length < 8) return toast('A valid transaction hash is required.');
        result = await api('/api/deposits', { method: 'POST', body: { asset, network, amount, txHash: txHash.trim() } });
      } else {
        const destination = document.getElementById('wd-addr')?.value?.trim();
        if (!destination) return toast('Enter the destination address.');
        result = await api('/api/withdrawals', { method: 'POST', body: { asset, network, amount, destination } });
      }
      await refreshAccount({ quiet: true });
      const box = document.getElementById('net-box'); if (box) box.insertAdjacentHTML('beforeend', `<div class="card">${escapeHtml(result.message || 'Request submitted for review.')}</div>`);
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
  window.apexApiClient = Object.freeze({ request: api, refreshAccount, getAccessToken: () => accessToken, setAccessToken: token => { accessToken = String(token || ''); }, getAccountSnapshot: () => accountSnapshot });

  // Public live market data: render static listings immediately, then refresh supported crypto prices.
  async function refreshPublicMarkets() {
    try {
      const response = await fetch('https://api.binance.com/api/v3/ticker/24hr', { cache: 'no-store' });
      if (!response.ok) throw new Error(`Market feed returned ${response.status}`);
      const tickers = await response.json();
      const bySymbol = new Map(tickers.map(t => [t.symbol, t]));
      if (typeof COINS !== 'undefined') for (const coin of COINS) {
        if (coin.cat === 'RWA' || coin.cat === 'FUT') continue;
        const ticker = bySymbol.get(`${String(coin.s).replace('/', '').toUpperCase()}USDT`);
        if (!ticker) continue;
        const price = Number(ticker.lastPrice), change = Number(ticker.priceChangePercent);
        if (Number.isFinite(price)) coin.pr = price;
        if (Number.isFinite(change)) coin.chg = change;
      }
    } catch (error) { console.warn('Live market feed unavailable; showing available local market data.', error); }
    if (typeof window.renderM === 'function') window.renderM();
    if (typeof window.ob === 'function') window.ob();
    if (typeof window.drawKline === 'function') window.drawKline();
  }
  window.liveTick = refreshPublicMarkets;

  const navIcons = {
    'n-home': '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/><path d="M9 21v-7h6v7"/></svg>',
    'n-markets': '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19V5M4 19h17"/><path d="m7 15 4-5 3 2 5-7"/><circle cx="7" cy="15" r="1"/><circle cx="11" cy="10" r="1"/><circle cx="14" cy="12" r="1"/><circle cx="19" cy="5" r="1"/></svg>',
    'n-trade': '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h15l-3-3M20 17H5l3 3"/><path d="M19 7 16 10M5 17l3-3"/></svg>',
    'n-rwa': '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 9 10-9 10L3 12z"/><path d="m12 7 4.5 5-4.5 5-4.5-5z"/><circle cx="12" cy="12" r="1"/></svg>',
    'n-assets': '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h10M7 12h10M7 16h6"/><circle cx="18" cy="16" r="1"/></svg>'
  };
  function installNavIcons() {
    for (const [id, markup] of Object.entries(navIcons)) {
      const button = document.getElementById(id), icon = button?.querySelector('span');
      if (icon) { icon.innerHTML = markup; icon.classList.add('nav-icon'); }
    }
    if (!document.getElementById('apex-nav-icon-style')) {
      const style = document.createElement('style'); style.id = 'apex-nav-icon-style';
      style.textContent = '.nbtn .nav-icon{display:flex;align-items:center;justify-content:center;margin-bottom:2px}.nbtn .nav-icon svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;filter:drop-shadow(0 0 3px rgba(56,189,248,.22))}.nbtn.on .nav-icon svg{filter:drop-shadow(0 0 5px rgba(56,189,248,.55))}';
      document.head.appendChild(style);
    }
  }

  document.getElementById('top-avatar')?.addEventListener('click', event => {
    if (!accessToken) { event.stopImmediatePropagation(); showAuth('login'); }
  }, true);
  clearGuestView();
  const initializeMarkets = () => {
    installNavIcons();
    if (typeof window.renderM === 'function') window.renderM();
    refreshPublicMarkets();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initializeMarkets, { once: true });
  else initializeMarkets();
  window.addEventListener('load', initializeMarkets, { once: true });
  setInterval(refreshPublicMarkets, 15000);
})();
