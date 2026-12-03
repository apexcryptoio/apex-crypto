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
    A.el('trade-symbol').textContent = A.state.selected; A.el('trade-last').textContent = market ? A.format(market.price, market.price < 1 ? 8 : 2) : '—';
    if (market && !A.el('order-price').value) A.el('order-price').value = market.price;
    try {
      const [depthRes, candlesRes] = await Promise.all([fetch(`https://api.binance.com/api/v3/depth?symbol=${encodeURIComponent(symbol)}&limit=10`), fetch(`https://api.binance.com/api/v3/klines?symbol=${encodeURIComponent(symbol)}&interval=${A.el('candle-interval').value}&limit=60`)]);
      if (!depthRes.ok || !candlesRes.ok) throw new Error('Market data unavailable');
      const [depth, candles] = await Promise.all([depthRes.json(), candlesRes.json()]);
      A.el('asks').innerHTML = depth.asks.slice().reverse().map(x => `<div class="book-row ask"><span>${A.format(x[0], 2)}</span><span class="num">${A.format(x[1], 5)}</span></div>`).join('');
      A.el('bids').innerHTML = depth.bids.map(x => `<div class="book-row bid"><span>${A.format(x[0], 2)}</span><span class="num">${A.format(x[1], 5)}</span></div>`).join('');
      const values = candles.map(c => Number(c[4])), min = Math.min(...values), span = Math.max(...values) - min || 1;
      const points = values.map((v, i) => `${i * (600 / (values.length - 1))},${140 - ((v - min) / span) * 120}`).join(' ');
      const closes = values.slice(-20), avg = closes.reduce((s, n) => s + n, 0) / closes.length;
      A.el('trade-chart').innerHTML = `<svg viewBox="0 0 600 160" preserveAspectRatio="none"><polyline points="${points}" fill="none" stroke="#1d6ff2" stroke-width="3" vector-effect="non-scaling-stroke"/><line x1="0" y1="${140 - ((avg - min) / span) * 120}" x2="600" y2="${140 - ((avg - min) / span) * 120}" stroke="#f5b942" stroke-dasharray="5 5"/></svg>`;
    } catch { A.el('asks').textContent = 'Unavailable'; A.el('bids').textContent = 'Unavailable'; A.el('trade-chart').textContent = 'Chart temporarily unavailable'; }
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
