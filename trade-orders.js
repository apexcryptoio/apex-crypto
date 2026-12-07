(() => {
  const A = window.APEX;
  A.renderOrders = account => {
    const target = A.el('orders-list'); if (!target) return;
    if (!A.state.session?.access_token) { target.textContent = 'Sign in to see orders.'; return; }
    const orders = account?.orders || [];
    target.innerHTML = orders.length ? orders.map(order => `<div class="order-row"><span>${order.symbol} · ${order.side.toUpperCase()} · <span class="num">${A.format(order.quantity)}</span> @ <span class="num">${A.format(order.limit_price)}</span> · ${order.status}</span>${order.status === 'open' ? `<button class="button danger" data-cancel="${order.id}">Cancel</button>` : ''}</div>`).join('') : '<p class="muted">No orders yet.</p>';
  };
  let tvChartSignature = '';
  let tvChartSequence = 0;
  A.mountTradingViewChart = (symbol, interval = '60', targetId = 'trade-chart') => {
    const target = A.el(targetId);
    if (!target) return;
    const rawSymbol = String(symbol || 'BINANCE:BTCUSDT').trim().toUpperCase();
    const safeSymbol = /^[A-Z0-9][A-Z0-9._:-]{0,39}$/.test(rawSymbol) ? rawSymbol : 'BINANCE:BTCUSDT';
    const safeInterval = ['1','5','15','60','240','D'].includes(String(interval)) ? String(interval) : '60';
    const signature = targetId + '|' + safeSymbol + '|' + safeInterval;
    if (signature === tvChartSignature && target.querySelector('.tradingview-widget-container')) return;
    tvChartSignature = signature;
    const sequence = ++tvChartSequence;
    target.replaceChildren();

    const wrapper = document.createElement('div');
    wrapper.className = 'tradingview-widget-container';
    wrapper.style.width = '100%';
    wrapper.style.height = '100%';

    const widget = document.createElement('div');
    widget.className = 'tradingview-widget-container__widget';
    widget.style.width = '100%';
    widget.style.height = 'calc(100% - 24px)';
    widget.textContent = 'Loading live TradingView chart…';

    const credit = document.createElement('div');
    credit.className = 'tradingview-widget-copyright';
    const creditLink = document.createElement('a');
    creditLink.href = 'https://www.tradingview.com/';
    creditLink.target = '_blank';
    creditLink.rel = 'noopener nofollow';
    creditLink.textContent = 'TradingView';
    const creditText = document.createElement('span');
    creditText.textContent = ' Advanced Chart';
    credit.append(creditLink, creditText);

    const script = document.createElement('script');
    script.type = 'text/javascript';
    script.async = true;
    script.src = 'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';
    script.textContent = JSON.stringify({
      autosize: true,
      symbol: safeSymbol,
      interval: safeInterval,
      timezone: 'Etc/UTC',
      theme: 'dark',
      style: '1',
      locale: 'en',
      allow_symbol_change: true,
      calendar: false,
      details: false,
      hide_side_toolbar: false,
      hide_top_toolbar: false,
      hide_legend: false,
      hide_volume: false,
      hotlist: false,
      save_image: false,
      withdateranges: true,
      studies: ['STD;SMA'],
      backgroundColor: '#0a1422',
      gridColor: 'rgba(130,160,195,0.12)',
      support_host: 'https://www.tradingview.com'
    });
    script.onerror = () => {
      if (sequence !== tvChartSequence) return;
      tvChartSignature = '';
      widget.textContent = 'TradingView chart could not load. Check your connection and try again.';
    };

    wrapper.append(widget, credit, script);
    target.appendChild(wrapper);
  };

  A.updateTradeMarket = async () => {
    const currentPair=A.state.selected;
    const symbol=currentPair.replace('/','');
    const market=A.state.markets.find(m=>m.symbol===symbol);
    const reference=A.marketReference?.symbol===currentPair?A.marketReference:null;
    const referencePrice=Number(reference?.price);
    const currentPrice=Number.isFinite(referencePrice)&&referencePrice>0?referencePrice:Number(market?.price);
    const orderable=reference?Boolean(reference.tradeable):Boolean(market);
    A.el('trade-symbol').textContent=reference
      ? (reference.label+' · '+(orderable?'APEX spot order pair':'Public reference · order entry unavailable'))
      : 'APEX order pair · '+currentPair;
    A.el('trade-last').textContent=Number.isFinite(currentPrice)&&currentPrice>0?A.format(currentPrice,currentPrice<1?8:2):'—';
    const orderPrice=A.el('order-price');
    if(orderPrice&&Number.isFinite(currentPrice)&&currentPrice>0)orderPrice.value=String(currentPrice);
    [A.el('order-side'),A.el('order-price'),A.el('order-quantity')].forEach(control=>{if(control)control.disabled=!orderable;});
    const placeButton=A.el('place-order');
    if(placeButton){placeButton.disabled=!orderable;placeButton.textContent=orderable?(A.state.session?.access_token?'Place limit order':'Sign in to place order'):'Order entry unavailable';}
    const tradeFormNote=document.querySelector('[data-view="trade"] .trade-layout .panel:last-child .fine-print');
    if(tradeFormNote&&reference&&!orderable)tradeFormNote.textContent='This is a public market reference. APEX order execution is not enabled for this instrument.';
    else if(tradeFormNote&&orderable)tradeFormNote.textContent='Only limit orders are supported. Orders match against other customer orders recorded by this platform; no external liquidity provider or futures execution is connected.';
    const asksEl=A.el('asks'), bidsEl=A.el('bids'), externalEl=A.el('external-depth');
    const loadBook=async()=>{
      const requestedPair = A.state.selected;
      if(!orderable){asksEl.textContent='APEX customer order book is available only for supported spot pairs.';bidsEl.textContent='APEX customer order book is available only for supported spot pairs.';return;}
      if(!A.state.session?.access_token){asksEl.textContent='Sign in to view APEX customer asks.';bidsEl.textContent='Sign in to view APEX customer bids.';return;}
      try{
        const result=await A.api('/api/markets/'+encodeURIComponent(A.state.selected)+'/orderbook');
        if (requestedPair !== A.state.selected) return;
        const book=result.orderbook||{};
        const rows=(levels,side)=>Array.isArray(levels)&&levels.length?levels.map(level=>'<button type="button" class="order-row book-level" data-book-price="'+Number(level.price)+'" data-book-side="'+side+'"><span class="num">'+A.format(level.price,8)+'</span><span class="num">'+A.format(level.quantity,8)+'</span></button>').join(''):'<p class="muted">No open customer orders.</p>';
        asksEl.innerHTML=rows(book.asks,'sell');bidsEl.innerHTML=rows(book.bids,'buy');
      }catch(error){if(requestedPair !== A.state.selected)return;asksEl.textContent='APEX customer asks are temporarily unavailable.';bidsEl.textContent='APEX customer bids are temporarily unavailable.';}
    };
    const loadExternalDepth=async()=>{
      if(!externalEl)return;
      if(!orderable){externalEl.textContent='Public depth is unavailable for this reference instrument.';return;}
      const requestedPair = A.state.selected;
      const pair=String(requestedPair||'').replace('/','');
      if(!/^[A-Z0-9]{5,20}$/.test(pair)){externalEl.textContent='External depth is unavailable for this symbol.';return;}
      try{
        const response=await fetch('https://api.binance.com/api/v3/depth?symbol='+encodeURIComponent(pair)+'&limit=8',{cache:'no-store',signal:AbortSignal.timeout(7000)});
        if(!response.ok)throw new Error('Public depth HTTP '+response.status);
        const book=await response.json();
        if (requestedPair !== A.state.selected) return;
        if (!Array.isArray(book.asks) || !Array.isArray(book.bids)) throw new Error('Invalid public depth payload');
        const side=(levels)=>Array.isArray(levels)&&levels.length?levels.slice(0,8).map(level=>'<div class="order-row"><span class="num">'+A.format(Number(level[0]),8)+'</span><span class="num">'+A.format(Number(level[1]),8)+'</span></div>').join(''):'<p class="muted">No public levels returned.</p>';
        externalEl.innerHTML='<div class="book-grid"><div><h4>Asks · Binance</h4>'+side(book.asks)+'</div><div><h4>Bids · Binance</h4>'+side(book.bids)+'</div></div>';
        externalEl.dataset.source='Binance public market data';
      }catch(error){if(requestedPair !== A.state.selected)return;externalEl.textContent='Public reference depth is temporarily unavailable. APEX customer orders remain separate.';}
    };
    loadBook();
    loadExternalDepth();

    const selectedPair = A.state.selected;
    if (A._chartOrderPair !== selectedPair) {
      A._chartOrderPair = selectedPair;
      A.chartSymbol = reference?.tvSymbol || ('BINANCE:' + symbol);
      const symbolSelect = A.el('trade-chart-symbol');
      if (symbolSelect && !Array.from(symbolSelect.options).some(option => option.value === A.chartSymbol)) {
        const option = document.createElement('option');
        option.value = A.chartSymbol;
        option.textContent = selectedPair + ' · Binance';
        symbolSelect.add(option, 0);
      }
      if (symbolSelect) symbolSelect.value = A.chartSymbol;
    }
    A.mountTradingViewChart(A.chartSymbol || ('BINANCE:' + symbol), '60');
  };
  let orderSubmitting = false;
  const cancellingOrders = new Set();
  A.placeLimitOrder = async () => {
    const reference=A.marketReference?.symbol===A.state.selected?A.marketReference:null;
    if(reference&&!reference.tradeable){A.notify('Order entry is unavailable for this public reference instrument.');return;}
    if (!A.state.session?.access_token) { A.showAuth('login'); return; }
    if (orderSubmitting) return;
    const quantityInput = A.el('order-quantity'), priceInput = A.el('order-price');
    const sideInput = A.el('order-side'), submitButton = A.el('place-order');
    if (!quantityInput || !priceInput || !sideInput || !submitButton) return;
    const quantity = quantityInput.value.trim(), price = priceInput.value.trim(), side = sideInput.value;
    if (!quantity || !price || !Number.isFinite(Number(quantity)) || !Number.isFinite(Number(price)) || Number(quantity) <= 0 || Number(price) <= 0 || !['buy','sell'].includes(side)) {
      A.notify('Enter a valid side, positive price and quantity'); return;
    }
    orderSubmitting = true;
    const originalText = submitButton.textContent;
    submitButton.disabled = true;
    submitButton.setAttribute('aria-busy', 'true');
    submitButton.textContent = 'Submitting…';
    try {
      const result = await A.api('/api/orders', { method: 'POST', body: JSON.stringify({ symbol: A.state.selected, side, quantity, limitPrice: price }) });
      const order = result?.order;
      if (order?.status === 'filled') A.notify('Order fully filled against an APEX customer order.');
      else if (Number(order?.filled_quantity) > 0) A.notify('Order partially filled; remaining quantity is open.');
      else A.notify('Limit order accepted and is open.');
      quantityInput.value = '';
      try { await A.loadAccount(); await A.updateTradeMarket(); }
      catch (refreshError) { A.notify('Order was accepted, but account refresh failed. Please refresh your orders.'); }
    } catch (error) { A.notify(error.message || 'Order submission failed'); }
    finally {
      orderSubmitting = false;
      submitButton.disabled = false;
      submitButton.removeAttribute('aria-busy');
      submitButton.textContent = originalText;
    }
  };
  A.cancelOrder = async id => {
    const orderId = String(id || '');
    if (!orderId || cancellingOrders.has(orderId)) return;
    cancellingOrders.add(orderId);
    const button = Array.from(document.querySelectorAll('[data-cancel]')).find(item => item.dataset.cancel === orderId);
    if (button) { button.disabled = true; button.setAttribute('aria-busy', 'true'); }
    try {
      const result = await A.api(`/api/orders/${encodeURIComponent(orderId)}`, { method: 'DELETE' });
      A.notify(result?.order?.status === 'cancelled' ? 'Order cancelled; remaining reserved balance released.' : 'Cancellation request completed.');
      try { await A.loadAccount(); await A.updateTradeMarket(); }
      catch (refreshError) {
        A.notify('Cancellation was accepted, but the screen could not refresh. Please refresh your orders.');
        if (button?.isConnected) { button.disabled = false; button.removeAttribute('aria-busy'); }
      }
    } catch (error) {
      A.notify(error.message || 'Order cancellation failed');
      if (button?.isConnected) { button.disabled = false; button.removeAttribute('aria-busy'); }
    } finally { cancellingOrders.delete(orderId); }
  };
  document.addEventListener('DOMContentLoaded', () => {
    A.el('place-order')?.addEventListener('click', A.placeLimitOrder);
    A.el('trade-chart-symbol')?.addEventListener('change', event => {
      A.chartSymbol = event.currentTarget.value;
      A.mountTradingViewChart(A.chartSymbol, '60');
    });
    A.el('refresh-account')?.addEventListener('click', () => A.loadAccount().catch(e => A.notify(e.message)));
    document.querySelector('.book-grid')?.addEventListener('click', event => {
      const level = event.target.closest('[data-book-price]');
      if (!level) return;
      const price = Number(level.dataset.bookPrice);
      if (!Number.isFinite(price) || price <= 0) return;
      A.el('order-price').value = String(price);
      A.el('order-side').value = level.dataset.bookSide === 'buy' ? 'buy' : 'sell';
      A.notify('Order price and side filled from the order book.');
    });
    A.el('orders-list')?.addEventListener('click', e => { const button = e.target.closest('[data-cancel]'); if (button) A.cancelOrder(button.dataset.cancel); });
  });
})();
