/*
 * APEX browser-to-API bridge.
 * Public market screens remain browsable; balance-changing actions require a server session.
 */
const API_BASE_URL = window.APEX_API_URL || 'https://apex-crypto-api-z1ll.onrender.com';

(() => {
  'use strict';

  // Credentials are memory-only; a fresh sign-in is required after reload.
  let accessToken = '';
  let accountSnapshot = null;

  function toast(message) {
    if (typeof window.msg === 'function') window.msg(String(message));
    else console.info(message);
  }

  function showAuth(tab = 'login') {
    const gate = document.getElementById('auth-gate');
    if (gate) gate.classList.remove('hide');
    if (typeof window.switchAuthTab === 'function') window.switchAuthTab(tab);
  }

  function setText(id, value) {
    const element = document.getElementById(id);
    if (element) element.textContent = value;
  }

  function clearSession({ prompt = false } = {}) {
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
      if (ST.w3?.bal && typeof ST.w3.bal === 'object') {
        for (const asset of Object.keys(ST.w3.bal)) ST.w3.bal[asset] = 0;
      }
    }
    // Guest views must never display the old local/demo balance as spendable funds.
    setText('home-bal', '$0.00');
    setText('ptot', '$0.00');
    setText('psp', '0.00');
    setText('av', '0.00 USDT');
    setText('wu', '0.00');
    setText('wb', '0.00');
    setText('oc', '0');
    const gate = document.getElementById('auth-gate');
    if (gate) gate.classList.add('hide');
    if (prompt) showAuth('login');
  }

  async function api(path, { method = 'GET', body, auth = true } = {}) {
    const headers = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (auth) {
      if (!accessToken) {
        showAuth('login');
        throw new Error('Please sign in to continue. Browse mode is available without signing in.');
      }
      headers.Authorization = `Bearer ${accessToken}`;
    }
    let response;
    try {
      response = await fetch(`${API_BASE_URL}${path}`, {
        method,
        headers,
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
        cache: 'no-store'
      });
    } catch (error) {
      throw new Error(`Could not reach the API at ${API_BASE_URL}: ${error.message}`);
    }
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 401 && auth) clearSession({ prompt: true });
      throw new Error(typeof payload.error === 'string' ? payload.error : `API request failed (${response.status})`);
    }
    return payload;
  }

  function fmt(value, digits = 4) {
    const n = Number(value || 0);
    return Number.isFinite(n) ? n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: digits }) : '0.00';
  }

  function toUiOrder(order) {
    return {
      ...order,
      p: order.symbol,
      s: String(order.side || '').toUpperCase(),
      pr: Number(order.limit_price),
      a: Number(order.quantity),
      filled: Number(order.filled_quantity || 0),
      tm: order.created_at ? new Date(order.created_at).toLocaleString() : ''
    };
  }

  function renderAccount(snapshot) {
    accountSnapshot = snapshot;
    const profile = snapshot.profile || {};
    const balances = Array.isArray(snapshot.balances) ? snapshot.balances : [];
    const orders = Array.isArray(snapshot.orders) ? snapshot.orders : [];
    const deposits = Array.isArray(snapshot.deposits) ? snapshot.deposits : [];
    const withdrawals = Array.isArray(snapshot.withdrawals) ? snapshot.withdrawals : [];
    const usdt = balances.find(row => row.asset === 'USDT') || { available: '0', locked: '0' };
    if (typeof ST !== 'undefined') {
      ST.logged = true;
      ST.email = profile.email || ST.email || '';
      ST.name = profile.display_name || ST.name || ST.email;
      ST.apiBalances = balances;
      ST.usdt = usdt.available;
      ST.holdings = Object.fromEntries(balances.map(row => [row.asset, row.available]));
      ST.ords = orders.filter(row => row.status === 'open').map(toUiOrder);
      ST.histOrds = orders.filter(row => row.status !== 'open').map(toUiOrder);
      ST.pendingTx = [
        ...deposits.filter(row => row.status === 'pending').map(row => ({ id: row.id, entityType: 'deposit', kind: 'DEPOSIT', coin: row.asset, net: row.network, amt: row.amount, user: profile.email || '', tm: row.created_at })),
        ...withdrawals.filter(row => row.status === 'pending').map(row => ({ id: row.id, entityType: 'withdrawal', kind: 'WITHDRAWAL', coin: row.asset, net: row.network, amt: row.amount, user: profile.email || '', tm: row.created_at }))
      ];
    }
    setText('home-bal', `$${fmt(usdt.available, 2)}`);
    setText('ptot', `$${fmt(usdt.available, 2)}`);
    setText('psp', fmt(usdt.available, 2));
    setText('av', `${fmt(usdt.available, 8)} USDT`);
    setText('wu', fmt(usdt.available, 8));
    setText('wb', fmt(balances.find(row => row.asset === 'BTC')?.available || 0, 8));
    setText('oc', String(orders.filter(row => row.status === 'open').length));
    document.getElementById('auth-gate')?.classList.add('hide');
  }

  async function refreshAccount({ quiet = false } = {}) {
    const result = await api('/api/accounts/me');
    renderAccount(result);
    if (!quiet && typeof window.showOrd === 'function') window.showOrd('open');
    return result;
  }

  function takeToken(payload) {
    const token = payload?.session?.access_token || payload?.access_token || '';
    if (!token) throw new Error('No session token returned. Check your email confirmation, then sign in.');
    accessToken = token;
  }

  window.doLogin = async function doLogin() {
    const email = document.getElementById('l-email')?.value?.trim();
    const password = document.getElementById('l-pw')?.value;
    if (!email || !password) return toast('Enter your email and password.');
    try {
      const result = await api('/api/auth/login', { method: 'POST', auth: false, body: { email, password } });
      takeToken(result);
      await refreshAccount({ quiet: true });
      toast('Signed in. Account data loaded from the server.');
    } catch (error) { toast(error.message); }
  };

  window.doRegister = async function doRegister() {
    const email = document.getElementById('r-email')?.value?.trim();
    const password = document.getElementById('r-pw')?.value;
    if (!email || !password) return toast('Enter your email and password.');
    if (password.length < 10) return toast('Use a password of at least 10 characters.');
    try {
      const result = await api('/api/auth/register', { method: 'POST', auth: false, body: { email, password } });
      if (result.session?.access_token || result.access_token) {
        takeToken(result);
        await refreshAccount({ quiet: true });
        toast('Account created and signed in.');
      } else {
        toast('Account created. Check your email to confirm, then sign in.');
      }
    } catch (error) { toast(error.message); }
  };

  window.sync = async function sync() {
    if (!accessToken) return null;
    try { return await refreshAccount(); }
    catch (error) { toast(error.message); return null; }
  };

  window.order = async function order() {
    const price = document.getElementById('ip')?.value?.trim();
    const quantity = document.getElementById('ia')?.value?.trim();
    if (!price || !quantity || Number(price) <= 0 || Number(quantity) <= 0) return toast('Enter a valid price and amount.');
    if (typeof cur === 'undefined' || !cur?.s) return toast('Select a market first.');
    const symbol = cur.s.includes('/') ? cur.s : `${cur.s}/USDT`;
    try {
      const result = await api('/api/orders', { method: 'POST', body: { symbol, side: window.side || (typeof side !== 'undefined' ? side : 'buy'), quantity, limitPrice: price } });
      const input = document.getElementById('ia');
      if (input) input.value = '';
      await refreshAccount({ quiet: true });
      if (typeof window.showOrd === 'function') window.showOrd(result.order?.status === 'filled' ? 'hist' : 'open');
      toast(result.order?.status === 'filled' ? 'Order matched by the server.' : 'Limit order submitted to the server.');
    } catch (error) { toast(error.message); }
  };

  window.cancelOrdExec = async function cancelOrdExec(orderId) {
    if (!orderId) return toast('Missing order ID.');
    try {
      await api(`/api/orders/${encodeURIComponent(orderId)}`, { method: 'DELETE' });
      await refreshAccount({ quiet: true });
      if (typeof window.showOrd === 'function') window.showOrd('open');
      if (typeof window.closeSub === 'function') window.closeSub();
      toast('Cancellation processed by the server.');
    } catch (error) { toast(error.message); }
  };

  window.subTxExec = async function subTxExec(kind, coin, network) {
    const asset = String(coin || '').toUpperCase();
    const amountInput = document.getElementById(kind === 'DEPOSIT' ? 'dep-amt' : 'wda');
    const amount = amountInput?.value?.trim();
    if (!amount || !/^\d+(?:\.\d{1,18})?$/.test(amount) || Number(amount) <= 0) return toast('Enter a valid positive amount.');
    try {
      if (kind === 'DEPOSIT') {
        const txHash = window.prompt('Enter the transaction hash for the transfer you already made:');
        if (!txHash || txHash.trim().length < 8) return toast('A valid transaction hash is required.');
        const result = await api('/api/deposits', { method: 'POST', body: { asset, network, amount, txHash: txHash.trim() } });
        await refreshAccount({ quiet: true });
        const box = document.getElementById('net-box');
        if (box) box.insertAdjacentHTML('beforeend', `<div class="card">${escapeHtml(result.message || 'Deposit submitted for review.')}</div>`);
        toast('Deposit submitted for verification.');
      } else if (kind === 'WITHDRAW') {
        const destination = document.getElementById('wd-addr')?.value?.trim();
        if (!destination) return toast('Enter the destination address.');
        const result = await api('/api/withdrawals', { method: 'POST', body: { asset, network, amount, destination } });
        await refreshAccount({ quiet: true });
        const box = document.getElementById('net-box');
        if (box) box.insertAdjacentHTML('beforeend', `<div class="card">${escapeHtml(result.message || 'Withdrawal request submitted for review.')}</div>`);
        toast('Withdrawal request submitted for server-side review.');
      } else toast('Unsupported transaction type.');
    } catch (error) { toast(error.message); }
  };

  function escapeHtml(value) {
    return String(value || '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  }

  window.approveTx = async function approveTx(target, approved, entityType) {
    let item = null;
    if (target && typeof target === 'object') item = target;
    else if (typeof ST !== 'undefined' && Array.isArray(ST.pendingTx)) item = ST.pendingTx[Number(target)];
    const id = item?.id || (typeof target === 'string' ? target : '');
    const type = entityType || item?.entityType;
    if (!id || !['deposit', 'withdrawal'].includes(type)) return toast('Approval needs a server request ID and entityType.');
    try {
      const result = await api('/api/admin/approve', { method: 'POST', body: { entityType: type, id, action: approved ? 'approve' : 'reject' } });
      await refreshAccount({ quiet: true });
      if (typeof window.openSub === 'function') window.openSub('Admin Audit Console', 'admin');
      toast(`Server review complete: ${result.result?.status || (approved ? 'approved' : 'rejected')}.`);
    } catch (error) { toast(error.message); }
  };

  window.apexApiClient = Object.freeze({
    request: api,
    refreshAccount,
    getAccessToken: () => accessToken,
    setAccessToken: token => { accessToken = String(token || ''); },
    getAccountSnapshot: () => accountSnapshot
  });

  // The avatar is the explicit entry to auth; opening the site itself is always guest browse mode.
  document.getElementById('top-avatar')?.addEventListener('click', event => {
    if (!accessToken) {
      event.stopImmediatePropagation();
      showAuth('login');
    }
  }, true);
  clearSession();
})();
