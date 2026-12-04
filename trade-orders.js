(() => {
  const A = window.APEX;
  A.renderOrders = account => {
    const target = A.el('orders-list'); if (!target) return;
    if (!A.state.session?.access_token) { target.textContent = 'Sign in to see orders.'; return; }
    const orders = account?.orders || [];
    target.innerHTML = orders.length ? orders.map(order => `<div class="order-row"><span>${order.symbol} · ${order.side.toUpperCase()} · <span class="num">${A.format(order.quantity)}</span> @ <span class="num">${A.format(order.limit_price)}</span> · ${order.status}</span>${order.status === 'open' ? `<button class="button danger" data-cancel="${order.id}">Cancel</button>` : ''}</div>`).join('') : '<p class="muted">No orders yet.</p>';
  };
  let tradeRenderSequence = 0;
  A.updateTradeMarket = async () => {
    const requestId = ++tradeRenderSequence;
    const symbol=A.state.selected.replace('/',''), market=A.state.markets.find(m=>m.symbol===symbol);
    A.el('trade-symbol').textContent=A.state.selected;
    A.el('trade-last').textContent=market?A.format(market.price,market.price<1?8:2):'—';
    if(market&&!A.el('order-price').value) A.el('order-price').value=market.price;
    const asksEl=A.el('asks'), bidsEl=A.el('bids'), externalEl=A.el('external-depth');
    const loadBook=async()=>{
      const requestedPair = A.state.selected;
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
    const base=symbol.replace(/USDT$/,''), interval=A.el('candle-interval').value;
    const cc=async()=>{
      const [period,aggregate]=interval==='1m'?['histominute',1]:interval==='5m'?['histominute',5]:interval==='1h'?['histohour',1]:interval==='4h'?['histohour',4]:['histoday',1];
      const r=await fetch(`https://min-api.cryptocompare.com/data/v2/${period}?fsym=${encodeURIComponent(base)}&tsym=USDT&limit=60&aggregate=${aggregate}`,{cache:'no-store',signal:AbortSignal.timeout(7000)});
      if(!r.ok) throw new Error('CryptoCompare candles HTTP '+r.status);
      const j=await r.json(); if(j.Response==='Error'||!Array.isArray(j.Data?.Data)) throw new Error(j.Message||'No candles');
      return j.Data.Data.map(x=>({o:+x.open,h:+x.high,l:+x.low,c:+x.close})).filter(x=>x.o>0&&x.h>0&&x.l>0&&x.c>0);
    };
    const binance=async()=>{
      const map={'1m':'1m','5m':'5m','1h':'1h','4h':'4h','1d':'1d'};
      const r=await fetch(`https://api.binance.com/api/v3/klines?symbol=${encodeURIComponent(symbol)}&interval=${map[interval]||'1h'}&limit=60`,{cache:'no-store',signal:AbortSignal.timeout(7000)});
      if(!r.ok) throw new Error('Binance candles HTTP '+r.status);
      const j=await r.json(); if(!Array.isArray(j)) throw new Error('No Binance candles');
      return j.map(x=>({o:+x[1],h:+x[2],l:+x[3],c:+x[4]})).filter(x=>x.o>0&&x.h>0&&x.l>0&&x.c>0);
    };
    try{
      let candles,provider='CryptoCompare';
      try{candles=await cc();if(!candles.length)throw new Error('CryptoCompare returned no candles');}catch{candles=await binance();provider='Binance public';}
      if (requestId !== tradeRenderSequence || A.state.selected.replace('/','') !== symbol) return;
      if(!candles.length) throw new Error('No verified candles returned');
      const low=Math.min(...candles.map(x=>x.l)),high=Math.max(...candles.map(x=>x.h)),span=high-low||1;
      const body=candles.map((x,i)=>{
        const px=12+i*(576/Math.max(1,candles.length-1)), y=v=>140-((v-low)/span)*124;
        const up=x.c>=x.o, color=up?'#18c995':'#f0647b', top=Math.min(y(x.o),y(x.c)),height=Math.max(2,Math.abs(y(x.o)-y(x.c)));
        return `<line x1="${px}" y1="${y(x.h)}" x2="${px}" y2="${y(x.l)}" stroke="${color}" stroke-width="1.4"/><rect x="${px-2.8}" y="${top}" width="5.6" height="${height}" rx="1" fill="${color}"/>`;
      }).join('');
      const grid=[34,66,98,130].map(y=>`<line x1="0" y1="${y}" x2="600" y2="${y}" stroke="rgba(130,160,195,.15)" stroke-width="1" stroke-dasharray="3 5"/>`).join('');
      A.el('trade-chart').innerHTML=`<svg viewBox="0 0 600 160" preserveAspectRatio="none" role="img" aria-label="Verified ${provider} candlestick chart">${grid}${body}</svg>`;
      A.el('trade-chart').setAttribute('data-provider',provider);
    }catch(error){
      if (requestId !== tradeRenderSequence || A.state.selected.replace('/','') !== symbol) return;
      A.el('trade-chart').textContent=document.documentElement.lang==='zh-CN'?'真实 K 线数据暂时无法连接；此处不会生成虚假 K 线。':'Verified candle data temporarily unavailable. No synthetic candles are shown.';
      console.warn('Candle providers unavailable',error);
    }
  };
  let orderSubmitting = false;
  const cancellingOrders = new Set();
  A.placeLimitOrder = async () => {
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
    A.el('place-order')?.addEventListener('click', A.placeLimitOrder); A.el('candle-interval')?.addEventListener('change', A.updateTradeMarket); A.el('refresh-account')?.addEventListener('click', () => A.loadAccount().catch(e => A.notify(e.message)));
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
