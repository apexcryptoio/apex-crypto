(() => {
  const A = window.APEX;
  A.renderOrders = account => {
    const target = A.el('orders-list'); if (!target) return;
    if (!A.state.session?.access_token) { target.textContent = 'Sign in to see orders.'; return; }
    const orders = account?.orders || [];
    target.innerHTML = orders.length ? orders.map(order => `<div class="order-row"><span>${order.symbol} · ${order.side.toUpperCase()} · <span class="num">${A.format(order.quantity)}</span> @ <span class="num">${A.format(order.limit_price)}</span> · ${order.status}</span>${order.status === 'open' ? `<button class="button danger" data-cancel="${order.id}">Cancel</button>` : ''}</div>`).join('') : '<p class="muted">No orders yet.</p>';
  };
  A.updateTradeMarket = async () => {
    const symbol = A.state.selected.replace('/', ''), market = A.state.markets.find(m => m.symbol === symbol);
    A.el('trade-symbol').textContent = A.state.selected;
    A.el('trade-last').textContent = market ? A.format(market.price, market.price < 1 ? 8 : 2) : '—';
    if (market && !A.el('order-price').value) A.el('order-price').value = market.price;
    A.el('asks').textContent = 'Order book feed is not connected.';
    A.el('bids').textContent = 'No external execution venue is connected.';
    try {
      const base = symbol.replace(/USDT$/, ''), interval = A.el('candle-interval').value;
      const [period, aggregate] = interval === '1m' ? ['histominute',1] :
        interval === '5m' ? ['histominute',5] :
        interval === '1h' ? ['histohour',1] :
        interval === '4h' ? ['histohour',4] : ['histoday',1];
      const url = `https://min-api.cryptocompare.com/data/v2/${period}?fsym=${encodeURIComponent(base)}&tsym=USDT&limit=60&aggregate=${aggregate}`;
      const response = await fetch(url, { cache: 'no-store' });
      if (!response.ok) throw new Error(`CryptoCompare returned ${response.status}`);
      const payload = await response.json();
      if (payload.Response === 'Error' || !Array.isArray(payload.Data?.Data)) throw new Error(payload.Message || 'Candle data unavailable');
      const values = payload.Data.Data.map(c => Number(c.close)).filter(v => Number.isFinite(v) && v > 0);
      if (!values.length) throw new Error('No candle data returned');
      const min = Math.min(...values), span = Math.max(...values) - min || 1;
      const points = values.map((v, i) => `${i * (600 / Math.max(1, values.length - 1))},${140 - ((v - min) / span) * 120}`).join(' ');
      A.el('trade-chart').innerHTML = `<svg viewBox="0 0 600 160" preserveAspectRatio="none" role="img" aria-label="CryptoCompare closing-price candles"><polyline points="${points}" fill="none" stroke="#38bdf8" stroke-width="3" vector-effect="non-scaling-stroke"/></svg>`;
    } catch (error) {
      A.el('trade-chart').textContent = 'Live chart temporarily unavailable.';
      console.warn('CryptoCompare candle feed unavailable', error);
    }
  };
  A.placeLimitOrder = async () => {
    if (!A.state.session?.access_token) { A.showAuth('login'); return; }
    const quantity = A.el('order-quantity').value.trim(), price = A.el('order-price').value.trim();
    if (!quantity || !price || Number(quantity) <= 0 || Number(price) <= 0) { A.notify('Enter positive price and quantity'); return; }
    try { await A.api('/api/orders', { method: 'POST', body: JSON.stringify({ symbol: A.state.selected, side: A.el('order-side').value, quantity, limitPrice: price }) }); A.notify('Limit order submitted'); A.el('order-quantity').value = ''; await A.loadAccount(); }
    catch (error) { A.notify(error.message); }
  };
  A.cancelOrder = async id => { try { await A.api(`/api/orders/${encodeURIComponent(id)}`, { method: 'DELETE' }); A.notify('Order cancelled'); await A.loadAccount(); } catch (error) { A.notify(error.message); } };
  document.addEventListener('DOMContentLoaded', () => {
    A.el('place-order')?.addEventListener('click', A.placeLimitOrder); A.el('candle-interval')?.addEventListener('change', A.updateTradeMarket); A.el('refresh-account')?.addEventListener('click', () => A.loadAccount().catch(e => A.notify(e.message)));
    A.el('orders-list')?.addEventListener('click', e => { const button = e.target.closest('[data-cancel]'); if (button) A.cancelOrder(button.dataset.cancel); });
  });
})();
