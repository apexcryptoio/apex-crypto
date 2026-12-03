(() => {
  const A = window.APEX;
  if (!A) return;

  const supabaseUrl = A.SUPABASE_URL;
  const anonKey = A.SUPABASE_KEY;
  const adminEmail = 'apex2021690@gmail.com';
  const fees = { TRC20: 1, BEP20: 0.8, SOL: 1, ERC20: 5, BTC: 6 };
  const escape = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[ch]));
  const locale = () => document.documentElement.lang || 'en';
  const chinese = () => locale().startsWith('zh');
  const text = (en, zh) => chinese() ? zh : en;
  const token = () => A.state.session?.access_token;

  async function rest(path, options = {}) {
    if (!token()) throw new Error(text('Sign in to continue.', '请先登录。'));
    const response = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
      ...options,
      cache: 'no-store',
      headers: { apikey: anonKey, Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json', Prefer: 'return=representation', ...(options.headers || {}) }
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.message || body.msg || body.error_description || `Supabase request failed (${response.status})`);
    return body;
  }
  async function rpc(name, params) {
    if (!token()) throw new Error(text('Sign in to continue.', '请先登录。'));
    const response = await fetch(`${supabaseUrl}/rest/v1/rpc/${encodeURIComponent(name)}`, {
      method: 'POST', cache: 'no-store',
      headers: { apikey: anonKey, Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(params)
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.message || body.msg || body.error_description || `Supabase RPC failed (${response.status})`);
    return body;
  }

  async function loadAccountRow() {
    const uid = A.state.session?.user?.id;
    if (!uid) throw new Error(text('The signed-in session has no user ID.', '当前登录会话缺少用户 ID。'));
    let rows = await rest(`accounts?select=*&id=eq.${encodeURIComponent(uid)}&limit=1`);
    if (!rows.length) rows = await rest(`accounts?select=*&user_id=eq.${encodeURIComponent(uid)}&limit=1`);
    const row = rows[0] || null;
    if (!row) throw new Error(text('No account ledger row is visible for this user.', '当前用户没有可见的账户账本记录。'));
    A.state.account = { ...(A.state.account || {}), account: row };
    const rawBalance = row.available_balance ?? row.available ?? row.balance ?? row.usdt_balance;
    if (rawBalance !== undefined && rawBalance !== null) {
      const amount = Number(rawBalance);
      if (Number.isFinite(amount)) {
        const existing = (A.state.account.balances || []).filter(item => item.asset !== 'USDT');
        A.state.account.balances = [{ asset: 'USDT', available: String(amount), locked: String(row.locked_balance ?? row.locked ?? 0) }, ...existing];
        A.updatePortfolioValue?.();
        const display = `$${A.format(amount, 2)}`;
        for (const id of ['balance-home', 'balance-assets']) if (A.el(id)) A.el(id).textContent = display;
      }
    }
    return row;
  }

  async function submitDeposit(event) {
    const button = event.target.closest('#deposit-request');
    if (!button) return;
    event.preventDefault(); event.stopImmediatePropagation();
    if (!token()) return A.showAuth?.('login');
    const asset = A.el('deposit-asset')?.value.trim().toUpperCase();
    const network = A.el('deposit-network')?.value.trim().toUpperCase();
    const amount = A.el('deposit-amount')?.value.trim();
    const txHash = A.el('deposit-hash')?.value.trim() || A.el('deposit-tx-hash')?.value.trim();
    if (!asset || !network || !amount || !Number.isFinite(Number(amount)) || Number(amount) <= 0 || !txHash) {
      A.notify?.(text('Enter asset, network, a positive amount, and the on-chain transaction hash.', '请填写币种、网络、正数金额和链上交易哈希。'));
      return;
    }
    if (!/^(0x[a-f0-9]{64}|[a-f0-9]{64})$/i.test(txHash)) {
      A.notify?.(text('Enter a 32-byte transaction hash.', '请输入 32 字节交易哈希。'));
      return;
    }
    button.disabled = true;
    try {
      const userId = A.state.session.user.id;
      // tx_hash is protected by the database's unique constraint; the database
      // remains authoritative for duplicate and RLS checks.
      await rest('deposit_requests', { method: 'POST', body: JSON.stringify({ user_id: userId, asset, network, amount, tx_hash: txHash }) });
      A.notify?.(text('Deposit request submitted for administrator review. Do not send funds until an independently verified destination is shown.', '充值申请已提交审核。请勿在显示并核实收款地址前转账。'));
      if (A.el('deposit-amount')) A.el('deposit-amount').value = '';
      if (A.el('deposit-hash')) A.el('deposit-hash').value = '';
      if (A.el('deposit-tx-hash')) A.el('deposit-tx-hash').value = '';
      await loadDepositHistory();
    } catch (error) { A.notify?.(error.message); }
    finally { button.disabled = false; }
  }

  async function loadDepositHistory() {
    const target = A.el('requests-list');
    if (!target || !token()) return;
    try {
      const rows = await rest(`deposit_requests?select=*&user_id=eq.${encodeURIComponent(A.state.session.user.id)}&order=created_at.desc&limit=30`);
      target.innerHTML = rows.length ? rows.map(row => `<article class="order-row"><span>${escape(row.asset)} · ${escape(row.network)} · ${escape(row.amount)}</span><span class="badge">${escape(row.status || 'pending')}</span></article>`).join('') : `<p class="muted">${text('No deposit requests yet.', '暂无充值申请。')}</p>`;
    } catch (error) { target.textContent = error.message; }
  }

  function adminPanel() {
    const root = A.el('full-content');
    if (!root || !token() || String(A.state.session.user?.email || '').toLowerCase() !== adminEmail) return;
    let panel = root.querySelector('#supabase-deposit-admin');
    if (!panel) {
      panel = document.createElement('section');
      panel.id = 'supabase-deposit-admin';
      panel.className = 'panel';
      panel.style.cssText = 'padding:16px;margin:12px 0;border:1px solid #F59E0B';
      panel.innerHTML = `<div class="panel-heading"><div><p class="eyebrow">ADMIN REVIEW</p><h2>${text('Pending deposit requests', '待审核充值申请')}</h2></div><button type="button" class="button quiet" data-refresh-deposits>${text('Refresh', '刷新')}</button></div><div data-supabase-deposit-rows></div>`;
      root.prepend(panel);
    }
    refreshAdminDeposits(panel).catch(error => { const list = panel.querySelector('[data-supabase-deposit-rows]'); if (list) list.textContent = error.message; });
  }

  async function refreshAdminDeposits(panel = A.el('supabase-deposit-admin')) {
    if (!panel) return;
    const list = panel.querySelector('[data-supabase-deposit-rows]');
    if (!list) return;
    list.textContent = text('Loading review queue…', '正在加载审核列表…');
    const rows = await rest('deposit_requests?select=*&status=eq.pending&order=created_at.asc&limit=100');
    list.innerHTML = rows.length ? rows.map(row => `<article class="admin-deposit-row" style="padding:12px 0;border-bottom:1px solid #1E2D4A"><strong>${escape(row.asset)} ${escape(row.amount)} · ${escape(row.network)}</strong><p class="fine-print">${escape(row.user_id)} · ${escape(row.tx_hash)} · ${escape(row.created_at || '')}</p><div style="display:flex;gap:8px"><button type="button" class="button primary" data-admin-deposit-id="${escape(row.id)}" data-admin-approve="true">${text('Approve', '批准')}</button><button type="button" class="button" data-admin-deposit-id="${escape(row.id)}" data-admin-approve="false">${text('Reject', '拒绝')}</button></div></article>`).join('') : `<p class="muted">${text('No pending deposits.', '没有待处理的充值申请。')}</p>`;
  }

  async function reviewDeposit(event) {
    const refresh = event.target.closest('[data-refresh-deposits]');
    if (refresh) { event.preventDefault(); event.stopImmediatePropagation(); await refreshAdminDeposits(); return; }
    const button = event.target.closest('[data-admin-deposit-id]');
    if (!button) return;
    event.preventDefault(); event.stopImmediatePropagation();
    const approve = button.dataset.adminApprove === 'true';
    const id = button.dataset.adminDepositId;
    if (!window.confirm(approve ? text('Approve this verified deposit and apply the database ledger credit?', '确认批准该已核实充值并由数据库入账？') : text('Reject this deposit request?', '确认拒绝此充值申请？'))) return;
    button.disabled = true;
    try {
      await rpc('admin_review_deposit', { p_request_id: id, p_approve: approve });
      A.notify?.(approve ? text('Deposit approved.', '充值已批准。') : text('Deposit rejected.', '充值已拒绝。'));
      await refreshAdminDeposits();
      await loadAccountRow().catch(() => {});
      await A.loadAccount?.().catch(() => {});
    } catch (error) { A.notify?.(error.message); button.disabled = false; }
  }

  function renderAdminProfile() {
    if (A.el('full-page')?.classList.contains('open') && A.el('full-page').dataset.key === 'profile') adminPanel();
  }

  function install() {
    document.addEventListener('click', submitDeposit, true);
    document.addEventListener('click', reviewDeposit, true);
    const previous = A.onFullPage;
    A.onFullPage = key => { previous?.(key); if (key === 'profile') adminPanel(); };
    const previousRender = A.renderAdmin;
    A.renderAdmin = account => { previousRender?.(account); renderAdminProfile(); };
    A.el('account-button')?.addEventListener('click', () => setTimeout(renderAdminProfile, 0), true);
    A.el('deposit-address')?.replaceChildren(document.createTextNode(text('Address is assigned only after the receiving wallet and network are verified. Submit a transaction hash only for a transfer you have already made to a verified address.', '仅在收款钱包及网络核验后提供地址。只有已向核实地址转账后才提交交易哈希。')));
    const note = A.el('deposit-address-note');
    if (note) note.textContent = text('No deposit destination is published here. Never transfer funds to an address from an unverified source.', '此处不发布充值地址。请勿向未经核实的来源提供的地址转账。');
    const submit = A.el('deposit-request'); if (submit) submit.disabled = false;
    if (token()) loadAccountRow().catch(error => A.notify?.(error.message));
    loadDepositHistory().catch(() => {});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install, { once: true });
  else install();
})();
