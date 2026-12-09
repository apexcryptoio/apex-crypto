(() => {
  const A = window.APEX;
  if (!A) return;
  const defaults = ['USDT','BTC','ETH','BNB','USDC'];
  const copy = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const amount = value => A.format(Number(value || 0), 8);
  const tx = key => A.APEX_I18N?.t?.(key) || key;
  const priceFor = asset => {
    if (asset === 'USDT' || asset === 'USDC') return 1;
    const quote = A.state.markets?.find(item => String(item.symbol || '').toUpperCase() === asset + 'USDT');
    const price = Number(quote?.price);
    return Number.isFinite(price) && price > 0 ? price : null;
  };
  function balances(wallet = null) {
    const rows = (A.state.paperAccount?.balances || []).filter(row => !wallet || row.wallet === wallet);
    const map = new Map();
    for (const row of rows) {
      const asset = String(row.asset || '').toUpperCase();
      if (!asset) continue;
      const current = map.get(asset) || { asset, available: 0, locked: 0 };
      current.available += Number(row.available || 0);
      current.locked += Number(row.locked || 0);
      map.set(asset, current);
    }
    const symbols = [...new Set([...defaults, ...map.keys()])];
    return symbols.map(asset => {
      const row = map.get(asset) || {};
      const available = Number(row.available || 0), locked = Number(row.locked || 0);
      const price = priceFor(asset);
      return { asset, available, locked, total: available + locked, price, value: price == null ? null : (available + locked) * price };
    });
  }
  function renderHoldings() {
    const host = A.el('assets-holdings');
    const distribution = A.el('assets-distribution-list');
    const message = A.el('assets-account-message');
    if (!host || !distribution) return;
    const key = document.querySelector('[data-asset-account].active')?.dataset.assetAccount || 'overview';
    const names = {overview:[tx('overview'),tx('allBalances')],spot:[tx('spotTab'),tx('spotDescription')],futures:[tx('futuresTab'),tx('futuresDescription')],tradfi:[tx('tradfiTab'),tx('tradfiDescription')],earn:[tx('earnTab'),tx('earnDescription')]};
    A.el('assets-account-title').textContent = names[key][0];
    A.el('assets-account-description').textContent = names[key][1];
    const walletByTab = { spot: 'spot', futures: 'perpetual', earn: 'earn' };
    const wallet = walletByTab[key] || null;
    const hasBalanceView = key === 'overview' || Boolean(wallet);
    if (message) {
      message.hidden = hasBalanceView;
      message.textContent = hasBalanceView ? '' : names[key][1];
    }
    if (!hasBalanceView) {
      host.innerHTML = '<p class="muted">Market and product information is shown in this section.</p>';
      distribution.innerHTML = '<p class="muted">Account allocation is shown in the balance overview.</p>';
      return;
    }
    const rows = balances(wallet);
    host.innerHTML = rows.map(row => {
      const value = row.value == null ? tx('quoteUnavailable') : '$' + A.format(row.value,2);
      return '<article class="asset-holding-row"><span class="asset-token-mark">' + copy(row.asset.slice(0,1)) + '</span><span class="asset-holding-name"><b>' + copy(row.asset) + '</b><small>' + (row.price == null ? tx('quoteUnavailable') : tx('availableBalance') + ' ' + amount(row.available) + (row.locked ? ' · ' + tx('locked') + ' ' + amount(row.locked) : '')) + '</small></span><span class="asset-holding-value"><b>' + amount(row.total) + '</b><small>' + value + '</small></span></article>';
    }).join('');
    const priced = rows.filter(row => row.value != null && row.value > 0);
    const total = priced.reduce((sum,row) => sum + row.value,0);
    distribution.innerHTML = total > 0 ? priced.sort((a,b)=>b.value-a.value).map(row => {
      const pct = row.value / total * 100;
      return '<div class="asset-distribution-row"><div><b>' + copy(row.asset) + '</b><span>' + pct.toFixed(1) + '%</span></div><div class="asset-distribution-track"><i style="width:' + pct.toFixed(2) + '%"></i></div></div>';
    }).join('') : '<p class="muted">No funded assets.</p>';
    const activity = A.state.account?.orders?.length || A.state.account?.deposits?.length || A.state.account?.withdrawals?.length;
    const pnl = A.el('assets-today-pnl');
    if (pnl) pnl.textContent = activity ? '—' : '$0.00';
  }
  document.addEventListener('click', event => {
    const directRoute = event.target.closest('[data-asset-route]');
    if (directRoute) {
      const route = directRoute.dataset.assetRoute;
      if (['deposit','withdraw','transfer'].includes(route)) A.openPage?.(route);
      return;
    }
    const tab = event.target.closest('[data-asset-account]');
    if (tab) {
      document.querySelectorAll('[data-asset-account]').forEach(item => item.classList.toggle('active', item === tab));
      renderHoldings();
      return;
    }
    const action = event.target.closest('[data-asset-action]');
    if (!action) return;
    const route = action.dataset.assetAction;
    if (['deposit','withdraw','transfer','ledger'].includes(route)) A.openPage?.(route);
  });
  const previous = A.renderAccountCenter;
  A.renderAccountCenter = (...args) => { previous?.(...args); renderHoldings(); };
  A.renderAssetsPage = renderHoldings;
  document.addEventListener('DOMContentLoaded', renderHoldings);
  renderHoldings();

  let quoteTimer = null;
  async function syncWithdrawalQuote() {
    const feeNode = A.el('withdraw-fee'), payoutNode = A.el('withdraw-payout');
    const asset = A.el('withdraw-asset')?.value || 'USDT';
    const network = A.el('withdraw-network')?.value || 'TRC20';
    const gross = Number(A.el('withdraw-amount')?.value || 0);
    if (!feeNode || !payoutNode) return;
    if (!A.state.session?.access_token) { feeNode.textContent = 'Sign in required'; payoutNode.textContent = '—'; return; }
    try {
      const quote = await A.api('/api/withdrawals/quote', {method:'POST',body:JSON.stringify({asset,network})});
      const fee = Number(quote.feeAmount);
      feeNode.textContent = Number.isFinite(fee) ? A.format(fee,8)+' '+asset+' · USD '+A.format(quote.feeUsd,2) : 'Unavailable';
      payoutNode.textContent = gross > fee && Number.isFinite(fee) ? A.format(gross-fee,8)+' '+asset : '—';
    } catch {
      feeNode.textContent = 'Quote unavailable'; payoutNode.textContent = '—';
    }
  }
  document.addEventListener('input', event => {
    if (event.target.id !== 'withdraw-amount') return;
    clearTimeout(quoteTimer); quoteTimer = setTimeout(syncWithdrawalQuote, 350);
  });
  document.addEventListener('change', event => {
    if (['withdraw-asset','withdraw-network'].includes(event.target.id)) syncWithdrawalQuote();
  });
})();