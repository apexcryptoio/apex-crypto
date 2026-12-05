const API = window.APEX_API_URL || 'https://apex-crypto-api-z1il.onrender.com';
const SUPABASE_URL = 'https://kjymnlwddesbaoiywcaa.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_tnoutlKGxPdnjH4RDZICJA_ayKHZqFs';
const SESSION_KEY = 'apex.auth.session.v1';
const el = id => document.getElementById(id);
const state = { session: null, mode: 'login', category: 'spot', markets: [], selected: 'BTC/USDT', timer: null };
const stablePairs = ['BTC/USDT','ETH/USDT','SOL/USDT','BNB/USDT','XRP/USDT','DOGE/USDT','ADA/USDT','AVAX/USDT','LINK/USDT','DOT/USDT','TON/USDT','LTC/USDT','BCH/USDT','TRX/USDT','SUI/USDT'];
const perps = ['BTC/USDT Perpetual','ETH/USDT Perpetual','SOL/USDT Perpetual','BNB/USDT Perpetual','XRP/USDT Perpetual'];
const equities = ['NVDAx','TSLAx','AAPLx','MSFTx','AMZNx','GOOGLx','METAx','COINx','GLDx'];
function status(message, error = false) { const box = el('status'); box.textContent = message; box.classList.toggle('error', error); }
function formatPrice(n) { return Number(n).toLocaleString('en-US', { maximumFractionDigits: Number(n) < 1 ? 8 : 4 }); }
function setSession(session) { state.session = session || null; if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session)); else localStorage.removeItem(SESSION_KEY); renderAuthState(); }
function renderAuthState() {
  const signedIn = Boolean(state.session?.access_token);
  el('account-button').textContent = signedIn ? 'Sign out' : 'Sign in';
  el('submit-order').textContent = signedIn ? 'Place limit order' : 'Sign in to place order';
  el('account-email').textContent = signedIn ? (state.session.user?.email || 'Signed in') : 'Sign in to view your account';
  if (!signedIn) { el('balance').textContent = '0.00'; el('open-orders').innerHTML = '<p class="muted">Sign in to load orders.</p>'; el('requests').innerHTML = '<p class="muted">Sign in to load requests.</p>'; }
}
async function authFetch(path, options = {}) {
  const headers = { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json', ...(options.headers || {}) };
  const response = await fetch(`${SUPABASE_URL}${path}`, { ...options, headers, cache: 'no-store' });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.msg || body.message || body.error_description || body.error || `Auth failed (${response.status})`);
  return body;
}
async function refreshSession() {
  const token = state.session?.refresh_token;
  if (!token) return false;
  try { const next = await authFetch('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: JSON.stringify({ refresh_token: token }) }); setSession(next); return true; }
  catch (error) { setSession(null); status(`Your session expired. Please sign in again. ${error.message}`, true); return false; }
}
async function api(path, options = {}, retried = false) {
  if (state.session?.expires_at && Date.now() >= (Number(state.session.expires_at) - 60) * 1000) await refreshSession();
  if (!state.session?.access_token) throw new Error('Please sign in first.');
  const response = await fetch(`${API}${path}`, { ...options, headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Bearer ${state.session.access_token}`, ...(options.headers || {}) }, cache: 'no-store' });
  const body = await response.json().catch(() => ({}));
  if (response.status === 401 && !retried && await refreshSession()) return api(path, options, true);
  if (!response.ok) { if (response.status === 401) { setSession(null); el('auth-dialog').showModal(); } throw new Error(body.error || `Request failed (${response.status})`); }
  return body;
}
async function submitAuth() {
  const email = el('auth-email').value.trim().toLowerCase(), password = el('auth-password').value;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { el('auth-message').textContent = 'Enter a valid email address.'; return; }
  if (!password || password.length > 128 || (state.mode === 'register' && password.length < 6)) { el('auth-message').textContent = state.mode === 'register' ? 'Password must be 6–128 characters.' : 'Enter your password (maximum 128 characters).'; return; }
  const button = el('auth-submit'); button.disabled = true;
  try {
    if (state.mode === 'register') {
      const result = await fetch(`${API}/api/auth/register`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
      const data = await result.json().catch(() => ({})); if (!result.ok) throw new Error(data.error || 'Registration failed.');
      if (data.session?.access_token || data.access_token) setSession(data.session || data);
      else { state.mode = 'login'; el('auth-password').setAttribute('autocomplete','current-password'); el('auth-title').textContent = 'Sign in'; el('auth-message').textContent = 'Account created. Confirm your email, then sign in.'; return; }
    } else {
      const result = await fetch(`${API}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
      const data = await result.json().catch(() => ({})); if (!result.ok) throw new Error(data.error || 'Sign in failed.'); setSession(data.session || data);
    }
    el('auth-dialog').close(); await loadAccount();
  } catch (error) { el('auth-message').textContent = error.message; }
  finally { button.disabled = false; }
}
async function signOut() {
  try { if (state.session?.access_token) await authFetch('/auth/v1/logout', { method: 'POST', headers: { Authorization: `Bearer ${state.session.access_token}` } }); } catch (_) {}
  setSession(null); status('Signed out. Public market data remains available.');
}
function renderMarkets() {
  const query = el('market-search').value.trim().toUpperCase();
  const rows = state.category === 'spot' ? state.markets.filter(m => !query || m.symbol.includes(query)) : (state.category === 'perpetual' ? perps : equities).filter(symbol => !query || symbol.includes(query)).map(symbol => ({ symbol, unavailable: true }));
  el('market-count').textContent = state.category === 'spot' ? String(rows.length) : 'Watchlist';
  el('markets').innerHTML = rows.length ? rows.map(m => m.unavailable
    ? `<tr class="market-row unavailable"><td>${m.symbol}</td><td class="right muted" colspan="2">Feed not connected</td></tr>`
    : `<tr class="market-row ${m.symbol === state.selected.replace('/','') ? 'chosen' : ''}" data-symbol="${m.symbol}"><td><strong>${m.symbol.replace(/USDT$/, '/USDT')}</strong></td><td class="right">${formatPrice(m.price)}</td><td class="right ${m.change >= 0 ? 'positive' : 'negative'}">${m.change >= 0 ? '+' : ''}${Number(m.change).toFixed(2)}%</td></tr>`).join('') : '<tr><td colspan="3" class="empty">No matching markets.</td></tr>';
}
async function loadMarkets() {
  try {
    const response = await fetch('https://api.binance.com/api/v3/ticker/24hr', { cache: 'no-store' });
    if (!response.ok) throw new Error(`Market feed returned ${response.status}`);
    const tickers = await response.json();
    const map = new Map(tickers.map(t => [t.symbol, t]));
    state.markets = stablePairs.map(pair => { const ticker = map.get(pair.replace('/','')); return ticker ? { symbol: ticker.symbol, price: Number(ticker.lastPrice), change: Number(ticker.priceChangePercent) } : null; }).filter(Boolean);
    // Include liquid USDT pairs beyond the curated major list, capped to keep mobile rendering fast.
    const majors = new Set(stablePairs.map(pair => pair.replace('/','')));
    state.markets.push(...tickers.filter(t => t.symbol.endsWith('USDT') && !majors.has(t.symbol) && Number(t.quoteVolume) > 10_000_000).slice(0, 85).map(t => ({ symbol: t.symbol, price: Number(t.lastPrice), change: Number(t.priceChangePercent) })));
    renderMarkets(); el('connection').textContent = 'Live · Binance'; el('connection').classList.add('live');
    if (!state.markets.some(m => m.symbol === state.selected.replace('/',''))) state.selected = state.markets[0]?.symbol.replace(/USDT$/, '/USDT') || 'BTC/USDT';
    await loadSelectedMarket();
  } catch (error) { el('connection').textContent = 'Market feed unavailable'; el('connection').classList.remove('live'); status(`Could not load live market data: ${error.message}`, true); }
}
function svgChart(points) {
  if (!points.length) return '<div class="chart-empty">Chart data unavailable</div>';
  const min = Math.min(...points), max = Math.max(...points), span = max - min || 1;
  const coords = points.map((p, i) => `${(i / (points.length - 1)) * 600},${150 - ((p - min) / span) * 130}`).join(' ');
  return `<svg viewBox="0 0 600 160" preserveAspectRatio="none" role="img" aria-label="Price chart"><defs><linearGradient id="fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#38bdf8" stop-opacity=".28"/><stop offset="1" stop-color="#38bdf8" stop-opacity="0"/></linearGradient></defs><polygon points="0,160 ${coords} 600,160" fill="url(#fill)"/><polyline points="${coords}" fill="none" stroke="#38bdf8" stroke-width="3" vector-effect="non-scaling-stroke"/></svg>`;
}
async function loadSelectedMarket() {
  const symbol = state.selected.replace('/','').toUpperCase();
  el('selected-symbol').textContent = state.selected;
  const ticker = state.markets.find(m => m.symbol === symbol);
  el('selected-price').textContent = ticker ? formatPrice(ticker.price) : '—';
  el('selected-change').textContent = ticker ? `${ticker.change >= 0 ? '+' : ''}${ticker.change.toFixed(2)}% 24h` : '—';
  if (!ticker) return;
  try {
    // Public Binance endpoints are the live market-data source; the APEX API
    // does not expose /depth or /klines routes.
    const [depthResponse, candleResponse] = await Promise.all([
      fetch(`https://api.binance.com/api/v3/depth?symbol=${encodeURIComponent(symbol)}&limit=8`, { cache: 'no-store' }),
      fetch(`https://api.binance.com/api/v3/klines?symbol=${encodeURIComponent(symbol)}&interval=1h&limit=48`, { cache: 'no-store' })
    ]);
    if (!depthResponse.ok || !candleResponse.ok) throw new Error('Binance market depth or candle feed is unavailable.');
    const [depth, candles] = await Promise.all([depthResponse.json(), candleResponse.json()]);
    el('asks').innerHTML = (depth.asks || []).slice().reverse().map(([price, amount]) => `<div class="book-row ask"><span>${formatPrice(price)}</span><span>${Number(amount).toFixed(4)}</span></div>`).join('') || '<span class="muted">No asks</span>';
    el('bids').innerHTML = (depth.bids || []).map(([price, amount]) => `<div class="book-row bid"><span>${formatPrice(price)}</span><span>${Number(amount).toFixed(4)}</span></div>`).join('') || '<span class="muted">No bids</span>';
    el('chart').innerHTML = svgChart(candles.map(row => Number(row[4]))); el('chart-source').textContent = 'Binance · 1h · 48 candles';
    const priceInput = el('order-price'); if (!priceInput.value) priceInput.value = ticker.price;
  } catch (error) { el('chart').innerHTML = '<div class="chart-empty">Chart/depth unavailable</div>'; el('chart-source').textContent = 'Unavailable'; el('asks').textContent = 'Unavailable'; el('bids').textContent = 'Unavailable'; }
}
async function loadAccount() {
  if (!state.session?.access_token) return;
  try {
    const account = await api('/api/accounts/me');
    const balance = account.balances?.find(row => row.asset === 'USDT')?.available ?? '0';
    el('balance').textContent = Number(balance).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    el('account-email').textContent = `${account.profile?.email || ''}${account.profile?.role === 'admin' ? ' · Admin' : ''}`;
    el('open-orders').innerHTML = (account.orders || []).filter(order => order.status === 'open').map(order => `<div class="order-row"><span>${order.symbol} · ${order.side.toUpperCase()} · ${order.quantity} @ ${order.limit_price}</span><button class="button button-danger" data-cancel="${order.id}">Cancel</button></div>`).join('') || '<p class="muted">No open orders.</p>';
    el('requests').innerHTML = [...(account.deposits || []).map(x => ({ ...x, kind: 'Deposit' })), ...(account.withdrawals || []).map(x => ({ ...x, kind: 'Withdrawal' }))].map(x => `<div class="order-row"><span>${x.kind} · ${x.asset} ${x.amount}</span><span class="badge">${x.status}</span></div>`).join('') || '<p class="muted">No requests.</p>';
    status('Account synchronized. New accounts start with 0.00 USDT; balances come from the server ledger.');
  } catch (error) { status(`Account could not be loaded: ${error.message}`, true); }
}
async function placeOrder() {
  if (!state.session?.access_token) { el('auth-dialog').showModal(); return; }
  const side = el('order-side').value, quantity = el('order-quantity').value.trim(), price = el('order-price').value.trim();
  if (!quantity || !price || Number(quantity) <= 0 || Number(price) <= 0) { status('Enter a positive quantity and limit price.', true); return; }
  try { await api('/api/orders', { method: 'POST', body: JSON.stringify({ symbol: state.selected, side, quantity, limitPrice: price }) }); status('Limit order submitted.'); el('order-quantity').value = ''; await loadAccount(); }
  catch (error) { status(error.message, true); }
}
async function cancelOrder(id) { try { await api(`/api/orders/${encodeURIComponent(id)}`, { method: 'DELETE' }); status('Order cancelled.'); await loadAccount(); } catch (error) { status(error.message, true); } }
function bindEvents() {
  el('account-button').addEventListener('click', () => state.session?.access_token ? signOut() : (el('auth-dialog').showModal(), el('auth-message').textContent = ''));
  el('auth-submit').addEventListener('click', submitAuth);
  el('auth-password').addEventListener('keydown', event => { if (event.key === 'Enter') submitAuth(); });
  el('submit-order').addEventListener('click', placeOrder);
  el('refresh-markets').addEventListener('click', loadMarkets);
  el('market-search').addEventListener('input', renderMarkets);
  document.querySelectorAll('[data-category]').forEach(button => button.addEventListener('click', () => { state.category = button.dataset.category; document.querySelectorAll('[data-category]').forEach(tab => tab.classList.toggle('active', tab === button)); renderMarkets(); }));
  document.querySelectorAll('[data-auth-mode]').forEach(button => button.addEventListener('click', () => {
    state.mode = button.dataset.authMode; document.querySelectorAll('[data-auth-mode]').forEach(tab => tab.classList.toggle('active', tab === button));
    el('auth-title').textContent = state.mode === 'login' ? 'Sign in' : 'Create account'; el('auth-submit').textContent = state.mode === 'login' ? 'Sign in' : 'Create account';
    el('auth-password').setAttribute('autocomplete', state.mode === 'login' ? 'current-password' : 'new-password'); el('auth-message').textContent = '';
  }));
  el('markets').addEventListener('click', event => { const row = event.target.closest('[data-symbol]'); if (!row) return; state.selected = row.dataset.symbol.replace(/USDT$/, '/USDT'); renderMarkets(); loadSelectedMarket(); });
  el('open-orders').addEventListener('click', event => { const button = event.target.closest('[data-cancel]'); if (button) cancelOrder(button.dataset.cancel); });
}
async function boot() {
  bindEvents(); renderAuthState();
  try { state.session = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch { state.session = null; }
  if (!state.session?.access_token || !state.session?.refresh_token) setSession(null);
  else {
    renderAuthState();
    if (state.session.expires_at && Date.now() >= (Number(state.session.expires_at) - 60) * 1000) await refreshSession();
    await loadAccount();
  }
  await loadMarkets();
  state.timer = window.setInterval(async () => { await loadMarkets(); }, 15000);
}
boot();
