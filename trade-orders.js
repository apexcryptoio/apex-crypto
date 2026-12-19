(() => {
  const A=window.APEX;if(!A)return;
  const tr=(en,cn)=>A.APEX_I18N?.translateText?.(en,cn)||en;
  const TRADEABLE=new Set(["BTCUSDT","ETHUSDT","SOLUSDT","TONUSDT","BNBUSDT","XRPUSDT","DOGEUSDT","ADAUSDT","AVAXUSDT","LINKUSDT","DOTUSDT","LTCUSDT","BCHUSDT","TRXUSDT","SUIUSDT","NEARUSDT","APTUSDT","UNIUSDT","ICPUSDT","ETCUSDT","FILUSDT","ARBUSDT","OPUSDT","INJUSDT","TIAUSDT","SEIUSDT","ATOMUSDT","AAVEUSDT","MKRUSDT","PEPEUSDT","SHIBUSDT","WIFUSDT","FETUSDT","RENDERUSDT","JUPUSDT","POLUSDT","XLMUSDT","HBARUSDT","VETUSDT","ALGOUSDT","TAOUSDT","GRTUSDT","ARKMUSDT","BONKUSDT","FLOKIUSDT"]);
  const INTERVALS={'1h':'1h','4h':'4h','1d':'1d','1w':'1w'};
  let activeSide='buy',inputMode='quantity',chartLoading=false,chartRequest=0,depthSequence=0,orderSubmitting=false,lastDepthPair='',lastDepthAt=0,lastApexKey='',lastMiniChartKey='',lastPricePair='';
  const cancellingOrders=new Set(),el=id=>A.el(id);
  const ORDER_MODE_I18N={
    en:['By quantity','By USDT amount','Order amount','Estimated quantity: '],
    'zh-CN':['按数量','按金额','委托金额','预计数量：'],
    'zh-TW':['按數量','按 USDT 金額','下單金額','預計數量：'],
    ja:['数量指定','USDT金額指定','注文金額','予想数量：'],
    ko:['수량 기준','USDT 금액 기준','주문 금액','예상 수량: '],
    vi:['Theo số lượng','Theo số tiền USDT','Số tiền đặt lệnh','Số lượng ước tính: '],
    th:['ตามจำนวน','ตามมูลค่า USDT','มูลค่าคำสั่งซื้อ','จำนวนโดยประมาณ: '],
    id:['Berdasarkan jumlah','Berdasarkan nilai USDT','Nilai pesanan','Estimasi jumlah: '],
    es:['Por cantidad','Por importe en USDT','Importe de la orden','Cantidad estimada: '],
    ru:['По количеству','По сумме в USDT','Сумма ордера','Расчётное количество: '],
    ar:['حسب الكمية','حسب مبلغ USDT','مبلغ الطلب','الكمية التقديرية: ']
  };
  const orderModeCopy=()=>ORDER_MODE_I18N[document.documentElement.lang]||ORDER_MODE_I18N.en;
  function updateOrderModeLabels(){
    const copy=orderModeCopy();
    if(el('trade-input-mode-quantity'))el('trade-input-mode-quantity').textContent=copy[0];
    if(el('trade-input-mode-quote'))el('trade-input-mode-quote').textContent=copy[1];
    if(el('trade-quote-amount-title'))el('trade-quote-amount-title').textContent=copy[2];
  }
  const fmt=(value,digits)=>{const n=Number(value);return Number.isFinite(n)?n.toLocaleString('en-US',{minimumFractionDigits:0,maximumFractionDigits:digits??4}):'—';};
  const pairParts=()=>String(A.state.selected||'BTC/USDT').split('/');
  const pairBase=()=>pairParts()[0]||'BTC',pairQuote=()=>pairParts()[1]||'USDT',pairRaw=()=>pairParts().join('');
  const selectedReference=()=>A.marketReference?.symbol===A.state.selected?A.marketReference:null;
  const selectedMarket=()=>(A.state.markets||[]).find(item=>item.symbol===pairRaw());
  const canOrder=()=>{const ref=selectedReference();return pairQuote()==='USDT'&&TRADEABLE.has(pairRaw())&&(!ref||Boolean(ref.tradeable));};
  const balanceFor=asset=>{const rows=Array.isArray(A.state.paperAccount?.balances)?A.state.paperAccount.balances:(Array.isArray(A.state.paperAccount?.walletBalances)?A.state.paperAccount.walletBalances:(A.state.account?.walletBalances||[]));const row=rows.find(item=>item.wallet==='spot'&&String(item.asset||'').toUpperCase()===String(asset).toUpperCase());return Number(row?.available||0);};
  A.renderOrders=account=>{
    const target=el('orders-list');if(!target)return;
    const paper=A.state.paperAccount,orders=paper?.orders||[],open=orders.filter(order=>String(order.status).toLowerCase()==='pending'),history=orders.filter(order=>String(order.status).toLowerCase()!=='pending');
    if(el('trade-open-count'))el('trade-open-count').textContent=String(open.length);
    const statusText=(en,zh)=>A.APEX_I18N?.translateText?.(en)||zh;
    const escape=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
    const row=order=>{
      const status=String(order.status||'').toLowerCase();
      const label=status==='filled'?statusText('Processed','已处理'):status==='cancelled'?statusText('Cancelled','已取消'):status==='rejected'?statusText('Rejected','已拒绝'):statusText('Pending review','待审核');
      const side=order.side==='buy'?statusText('Buy','买入'):statusText('Sell','卖出');
      const kind=order.order_type==='market'?statusText('Market order','市价单'):statusText('Limit order','限价单');
      const price=order.execution_price||order.limit_price||0;
      const created=order.created_at?new Date(order.created_at).toLocaleString():'';
      const cancel=status==='pending'&&order.review_status==='pending'
        ?'<button type="button" class="button quiet trade-order-cancel" data-cancel="'+escape(order.id)+'">'+statusText('Cancel order','撤销委托')+'</button>':'';
      const close=status==='filled'&&order.side==='buy'&&Number(order.filled_quantity||0)>0
        ?'<button type="button" class="button quiet trade-position-close" data-close-position="'+escape(order.id)+'">'+statusText('Sell holding','卖出持仓')+'</button>':'';
      return '<article class="trade-order-row"><div class="trade-order-main"><strong>'+escape(order.symbol)+' · '+side+'</strong><small>'+fmt(order.quantity,8)+' @ '+fmt(price,8)+' · '+kind+' · '+label+'</small><small>'+statusText('Order ID','订单编号')+': '+escape(order.id||'—')+(created?' · '+escape(created):'')+'</small></div><div class="trade-order-actions">'+cancel+close+'</div></article>';
    };
    target.innerHTML=A.state.session?.access_token?(open.length?open.map(row).join(''):'<p class="muted">暂无当前委托。</p>'):'<p class="muted">登录后查看账户委托。</p>';
    const historyTarget=el('trade-history-list');if(historyTarget)historyTarget.innerHTML=A.state.session?.access_token?(history.length?history.map(row).join(''):'<p class="muted">暂无历史订单。</p>'):'<p class="muted">登录后查看账户审核记录。</p>';
    renderAssets(paper);
  };
  function renderAssets(account){
    const target=el('trade-assets-list');if(!target)return;
    const rows=(account?.balances||[]).filter(item=>item.wallet==='spot');
    target.innerHTML=A.state.session?.access_token?(rows.length?rows.map(item=>'<div class="trade-asset-row"><strong>'+String(item.asset||'')+'</strong><span>可用资产 '+fmt(item.available,2)+'</span><span>冻结 '+fmt(item.locked||0,2)+'</span><span>现货账户</span></div>').join(''):'<p class="muted">暂无资产记录。</p>'):'<p class="muted">登录后查看资产。</p>';
  }
  function setLowerTab(tab){
    document.querySelectorAll('[data-trade-lower-tab]').forEach(button=>button.classList.toggle('active',button.dataset.tradeLowerTab===tab));
    [['orders-list','open'],['trade-assets-list','assets'],['trade-history-list','history']].forEach(([id,key])=>{if(el(id))el(id).hidden=key!==tab;});
  }
  function updateAvailable(){
    const asset=activeSide==='buy'?pairQuote():pairBase(),node=el('trade-available');
    if(node)node.textContent=fmt(balanceFor(asset),2)+' '+asset;
  }
  function updateSubmitLabel(){
    const button=el('place-order');if(!button)return;
    button.textContent=(A.state.session?.access_token?'':tr('Sign in to ','登录后'))+(activeSide==='buy'?tr('Buy ','买入 '):tr('Sell ','卖出 '))+pairBase();
    button.disabled=!canOrder();
    document.querySelectorAll('[data-trade-side]').forEach(item=>item.disabled=!canOrder());
  }
  function applyPercent(percent){
    const pct=Math.max(0,Math.min(100,Number(percent)||0)),slider=el('trade-balance-range');
    if(slider)slider.value=String(pct);
    if(el('trade-percent-value'))el('trade-percent-value').textContent=pct+'%';
    document.querySelectorAll('[data-order-percent]').forEach(button=>button.classList.toggle('active',Number(button.dataset.orderPercent)===pct));
    const price=Number((el('trade-order-type')?.value==='market'?'':el('order-price')?.value)||selectedMarket()?.price||selectedReference()?.price||0);
    const asset=activeSide==='buy'?pairQuote():pairBase(),available=balanceFor(asset);
    const quantity=activeSide==='buy'?(price>0?available*pct/100/price:0):available*pct/100;
    const input=el('order-quantity');if(input&&Number.isFinite(quantity))input.value=quantity>0?String(Number(quantity.toFixed(8))):'';
    if(inputMode==='quote'){const amount=quantity*price;if(el('order-quote-amount'))el('order-quote-amount').value=amount>0?String(Number(amount.toFixed(2))):'';}
    updateAmountEstimate(price);
  }
  function updateAmountEstimate(referencePrice){
    const price=Number((el('trade-order-type')?.value==='limit'?el('order-price')?.value:referencePrice)||referencePrice||0);
    const amount=Number(el('order-quote-amount')?.value||0);
    const node=el('trade-amount-estimate');if(!node)return;
    node.hidden=inputMode!=='quote';
    node.textContent=price>0&&amount>0?orderModeCopy()[3]+fmt(amount/price,8)+' '+pairBase():(document.documentElement.lang.startsWith('zh')?tr('Enter a USDT amount and confirm a valid reference price.','请输入 USDT 金额并确认有效参考价格。'):'Enter a USDT amount and confirm a valid reference price.');
  }
  function setInputMode(mode){
    const next=mode==='quote'?'quote':'quantity';
    const price=Number((el('trade-order-type')?.value==='limit'?el('order-price')?.value:selectedReference()?.price??selectedMarket()?.price)||0);
    if(next!==inputMode&&price>0){
      if(next==='quote'&&el('order-quote-amount'))el('order-quote-amount').value=String(Number((Number(el('order-quantity')?.value||0)*price).toFixed(2)));
      if(next==='quantity'&&el('order-quantity'))el('order-quantity').value=String(Number((Number(el('order-quote-amount')?.value||0)/price).toFixed(8)));
    }
    inputMode=next;
    document.querySelectorAll('[data-order-input-mode]').forEach(button=>button.classList.toggle('active',button.dataset.orderInputMode===inputMode));
    if(el('trade-quantity-field'))el('trade-quantity-field').hidden=inputMode==='quote';
    if(el('trade-quote-amount-field'))el('trade-quote-amount-field').hidden=inputMode!=='quote';
    updateOrderModeLabels();updateAmountEstimate(price);
  }
  function setSide(side){
    activeSide=side==='sell'?'sell':'buy';
    document.querySelectorAll('[data-trade-side]').forEach(button=>button.classList.toggle('active',button.dataset.tradeSide===activeSide));
    const submit=el('place-order');if(submit){submit.classList.toggle('buy',activeSide==='buy');submit.classList.toggle('sell',activeSide==='sell');}
    if(el('trade-quantity-unit'))el('trade-quantity-unit').textContent=pairBase();
    if(el('trade-book-quantity-unit'))el('trade-book-quantity-unit').textContent=tr('Quantity (','数量 (')+pairBase()+')';
    updateAvailable();applyPercent(Number(el('trade-balance-range')?.value||0));updateSubmitLabel();
  }
  function updatePairSelect(){
    const select=el('trade-pair-select');if(!select)return;
    const current=A.state.selected||'BTC/USDT';
    if(!Array.from(select.options).some(option=>option.value===current)){
      const option=document.createElement('option');option.value=current;option.textContent=current+' · '+tr('Market reference','行情参考');select.add(option);
    }
    select.value=current;
  }
  function priceText(price){const value=Number(price);if(!Number.isFinite(value)||value<=0)return '—';return fmt(value,value<0.0001?10:value<0.01?8:value<1?6:value<100?4:2);}
  function renderDepthRows(levels,side){
    if(!Array.isArray(levels)||!levels.length)return '<p class="trade-depth-empty">暂无公开盘口数据</p>';
    const rows=levels.slice(0,7),cumulative=rows.map((_,i)=>rows.slice(0,i+1).reduce((sum,item)=>sum+Number(item[1]||0),0)),max=Math.max(...cumulative,0.00000001);
    return rows.map((level,index)=>{
      const price=Number(level[0]),qty=Number(level[1]),width=Math.max(2,cumulative[index]/max*100);
      return '<button type="button" class="trade-depth-row '+side+'" data-book-price="'+price+'" data-book-side="'+(side==='ask'?'sell':'buy')+'"><i style="--depth-width:'+width+'%"></i><span class="trade-depth-price">'+priceText(price)+'</span><span class="trade-depth-qty">'+fmt(qty,6)+'</span></button>';
    }).join('');
  }
  function updateRatio(asks,bids){
    const sum=items=>items.slice(0,7).reduce((total,item)=>total+Number(item[1]||0),0),a=sum(asks||[]),b=sum(bids||[]),total=a+b,buy=total>0?Math.round(b/total*100):null,sell=buy===null?null:100-buy;
    if(el('trade-buy-ratio'))el('trade-buy-ratio').textContent=buy===null?'B —':'B '+buy+'%';
    if(el('trade-sell-ratio'))el('trade-sell-ratio').textContent=sell===null?'— S':sell+'% S';
    if(el('trade-ratio-buy'))el('trade-ratio-buy').style.width=(buy===null?50:buy)+'%';
  }
  async function loadDepth(){
    const seq=++depthSequence,pair=pairRaw(),asks=el('asks'),bids=el('bids');if(!asks||!bids)return;
    const market=selectedMarket(),reference=selectedReference(),price=Number(reference?.price??market?.price);
    const showUnavailable=()=>{if(seq!==depthSequence)return;asks.textContent=tr('Public order book unavailable','公开盘口暂不可用');bids.textContent=tr('Public order book unavailable','公开盘口暂不可用');updateRatio([],[]);if(el('trade-depth-source'))el('trade-depth-source').textContent=tr('Waiting for public order book data','等待真实公开盘口数据');};
    if(!/^[A-Z0-9]{5,20}$/.test(pair)||!pair.endsWith('USDT')){showUnavailable();return;}
    if(el('trade-depth-source'))el('trade-depth-source').textContent=tr('Live public order book','实时市场盘口');
    asks.textContent=tr('Loading…','加载中…');bids.textContent=tr('Loading…','加载中…');
    try{const response=await fetch('https://api.binance.com/api/v3/depth?symbol='+encodeURIComponent(pair)+'&limit=20',{cache:'no-store'});if(!response.ok)throw new Error('Public depth unavailable');const book=await response.json();if(seq!==depthSequence)return;if(!Array.isArray(book.asks)||!Array.isArray(book.bids)||!book.asks.length||!book.bids.length)throw new Error('Invalid public depth');asks.innerHTML=renderDepthRows(book.asks.slice(0,7).reverse(),'ask');bids.innerHTML=renderDepthRows(book.bids.slice(0,7),'bid');updateRatio(book.asks,book.bids);}
    catch(error){showUnavailable();}
  }
  async function loadApexBook(){
    const ask=el('apex-asks'),bid=el('apex-bids'),pair=A.state.selected;if(!ask||!bid)return;
    if(!A.state.session?.access_token){ask.textContent=tr('Sign in to view','登录后查看');bid.textContent=tr('Sign in to view','登录后查看');return;}
    if(!canOrder()){ask.textContent=tr('This instrument is not supported for APEX orders.','该品种暂不支持 APEX 下单');bid.textContent=tr('This instrument is not supported for APEX orders.','该品种暂不支持 APEX 下单');return;}
    try{
      const result=await A.api('/api/markets/'+encodeURIComponent(pair)+'/orderbook');if(pair!==A.state.selected)return;
      const book=result.orderbook||{},render=levels=>Array.isArray(levels)&&levels.length?levels.slice(0,3).map(level=>'<button type="button" class="trade-apex-level" data-book-price="'+Number(level.price)+'">'+priceText(level.price)+' · '+fmt(level.quantity,6)+'</button>').join(''):'<small>暂无挂单</small>';
      ask.innerHTML=render(book.asks);bid.innerHTML=render(book.bids);
    }catch(error){if(pair!==A.state.selected)return;ask.textContent=tr('Temporarily unavailable','暂时无法读取');bid.textContent=tr('Temporarily unavailable','暂时无法读取');}
  }
  function movingAverage(data,period){
    return data.map((item,index)=>{if(index+1<period)return null;let total=0;for(let i=index-period+1;i<=index;i++)total+=Number(data[i][4]);return total/period;});
  }
  function svgPath(values,xFor,yFor){
    const points=[];values.forEach((value,index)=>{if(value!==null&&Number.isFinite(value))points.push((points.length?'L':'M')+xFor(index).toFixed(2)+' '+yFor(value).toFixed(2));});return points.join(' ');
  }
  async function loadMiniChart(interval){
    const request=++chartRequest,target=el('trade-mini-chart');if(!target)return;
    const pair=pairRaw();lastMiniChartKey=pair+'|'+interval;
    if(!/^[A-Z0-9]{5,20}$/.test(pair)||!pair.endsWith('USDT')){target.textContent=tr('Candlestick data for this reference instrument is updating. Refresh shortly.','该参考品种的 K 线数据正在更新，请稍后刷新。');return;}
    chartLoading=true;target.textContent=tr('Loading public candlestick data…','正在读取公开 K 线…');
    try{
      const response=await fetch('https://api.binance.com/api/v3/klines?symbol='+encodeURIComponent(pair)+'&interval='+encodeURIComponent(INTERVALS[interval]||'1h')+'&limit=100',{cache:'no-store'});
      if(!response.ok)throw new Error('Kline source unavailable');
      const raw=await response.json();if(request!==chartRequest)return;
      if(!Array.isArray(raw)||raw.length<30)throw new Error('Not enough candle data');
      const data=raw.map(row=>[Number(row[0]),Number(row[1]),Number(row[2]),Number(row[3]),Number(row[4])]);
      const low=Math.min(...data.map(row=>row[3])),high=Math.max(...data.map(row=>row[2])),range=Math.max(high-low,high*0.0001),left=12,right=590,top=12,bottom=174,width=right-left;
      const x=index=>left+(index/(data.length-1))*width,y=value=>bottom-((value-low)/range)*(bottom-top),bodyWidth=Math.max(2,width/data.length*0.56);
      let candles='';
      data.forEach((row,index)=>{
        const up=row[4]>=row[1],color=up?'#10b981':'#f43f5e',cx=x(index),yo=y(Math.max(row[1],row[4])),yc=y(Math.min(row[1],row[4]));
        candles+='<line x1="'+cx.toFixed(2)+'" y1="'+y(row[2]).toFixed(2)+'" x2="'+cx.toFixed(2)+'" y2="'+y(row[3]).toFixed(2)+'" stroke="'+color+'" stroke-width="1"/>';
        candles+='<rect x="'+(cx-bodyWidth/2).toFixed(2)+'" y="'+yo.toFixed(2)+'" width="'+bodyWidth.toFixed(2)+'" height="'+Math.max(1,yc-yo).toFixed(2)+'" fill="'+color+'" rx="0.5"/>';
      });
      const grid='<path d="M12 52H590 M12 92H590 M12 132H590" stroke="rgba(140,165,195,.14)" stroke-width="1"/>';
      target.innerHTML='<svg viewBox="0 0 600 190" preserveAspectRatio="none" aria-label="K线与 MA5 MA10 MA30">'+grid+candles+
        '<path d="'+svgPath(movingAverage(data,5),x,y)+'" fill="none" stroke="#f5c451" stroke-width="1.5"/>'+
        '<path d="'+svgPath(movingAverage(data,10),x,y)+'" fill="none" stroke="#5db8ff" stroke-width="1.5"/>'+
        '<path d="'+svgPath(movingAverage(data,30),x,y)+'" fill="none" stroke="#c39bff" stroke-width="1.5"/></svg>';
    }catch(error){if(request===chartRequest)target.textContent=tr('Public candlestick data is updating. Refresh shortly.','公开 K 线数据正在更新，请稍后刷新。');}
    finally{if(request===chartRequest)chartLoading=false;}
  }
  function updatePriceLabels(price,change){
    if(el('trade-last'))el('trade-last').textContent=price>0?fmt(price,price<1?8:2):'—';
    if(el('trade-last-usd'))el('trade-last-usd').textContent=price>0?'≈ $'+fmt(price,price<1?8:2):'≈ $—';
    const node=el('trade-pair-change');if(node){const value=Number(change);node.textContent=Number.isFinite(value)?(value>0?'+':'')+value.toFixed(2)+'%':'—';node.classList.toggle('up',Number.isFinite(value)&&value>=0);node.classList.toggle('down',Number.isFinite(value)&&value<0);}
  }
  A.updateTradeMarket=async()=>{
    const market=selectedMarket(),reference=selectedReference(),rawPrice=Number(reference?.price??market?.price),price=Number.isFinite(rawPrice)&&rawPrice>0?rawPrice:0,change=reference?.changePercent??market?.change;
    updatePairSelect();updatePriceLabels(price,change);
    if(el('trade-quantity-unit'))el('trade-quantity-unit').textContent=pairBase();
    if(el('trade-book-quantity-unit'))el('trade-book-quantity-unit').textContent=tr('Quantity (','数量 (')+pairBase()+')';
    const orderable=canOrder();
    [el('order-price'),el('order-quantity'),el('trade-order-type')].forEach(control=>{if(control)control.disabled=!orderable;});
    if(el('order-price')&&price>0&&lastPricePair!==A.state.selected){el('order-price').value=String(price);lastPricePair=A.state.selected;}
    const orderType=el('trade-order-type')?.value||'limit',priceField=el('trade-price-field'),priceInput=el('order-price');if(priceField)priceField.hidden=orderType==='market';if(priceInput)priceInput.disabled=!orderable||orderType==='market';
    const quantityField=el('trade-quantity-field'),amountField=el('trade-quote-amount-field'),amountInput=el('order-quote-amount');
    if(quantityField)quantityField.hidden=inputMode==='quote';if(amountField)amountField.hidden=inputMode!=='quote';
    if(amountInput)amountInput.disabled=!orderable;
    updateOrderModeLabels();updateAmountEstimate(price);
    if(el('trade-order-note'))el('trade-order-note').textContent=orderable?(A.APEX_I18N?.translateText?.('Orders are reviewed and recorded in the platform account; they are not executed on an external exchange.','订单由平台账户审核并记账，非外部交易所成交。')||'Orders are reviewed and recorded in the platform account; they are not executed on an external exchange.'):tr('This spot order is not supported for the selected pair.','当前交易对暂不支持该现货委托。');
    updateAvailable();updateSubmitLabel();
    const pairKey=A.state.selected||'';
    if(pairKey!==lastDepthPair||Date.now()-lastDepthAt>2500){lastDepthPair=pairKey;lastDepthAt=Date.now();loadDepth();}
    const apexKey=pairKey+'|'+Boolean(A.state.session?.access_token);
    if(apexKey!==lastApexKey){lastApexKey=apexKey;loadApexBook();}
    if(el('trade-mini-chart-wrap')&&!el('trade-mini-chart-wrap').hidden){
      const interval=document.querySelector('[data-chart-interval].active')?.dataset.chartInterval||'1h';
      const chartKey=pairKey+'|'+interval;
      if(chartKey!==lastMiniChartKey){lastMiniChartKey=chartKey;loadMiniChart(interval);}
    }
  };
  A.placeLimitOrder=async()=>{
    if(!canOrder()){A.notify(tr('Select a supported spot pair on the trading page.','请选择交易页面支持的现货交易对。'));return;}
    if(!A.state.session?.access_token){A.showAuth('login');return;}
    if(orderSubmitting)return;
    const quantityInput=el('order-quantity'),amountInput=el('order-quote-amount'),priceInput=el('order-price'),submit=el('place-order'),orderType=el('trade-order-type')?.value||'limit',price=priceInput?.value.trim();
    const referencePrice=Number(orderType==='limit'?price:(selectedReference()?.price??selectedMarket()?.price??0));
    const entered=inputMode==='quote'?amountInput?.value.trim():quantityInput?.value.trim();
    if(!entered||!Number.isFinite(Number(entered))||Number(entered)<=0){A.notify(inputMode==='quote'?tr('Enter a valid USDT amount.','请输入有效的 USDT 金额。'):tr('Enter a valid order quantity.','请输入有效的买卖数量。'));return;}
    if(orderType==='limit'&&(!price||!Number.isFinite(Number(price))||Number(price)<=0)){A.notify(tr('Enter a valid limit price.','请输入有效的限价。'));return;}
    if(inputMode==='quote'&&(!Number.isFinite(referencePrice)||referencePrice<=0)){A.notify(tr('The reference price is unavailable. Refresh the market data and try again.','当前参考价格不可用，请刷新行情后重试。'));return;}
    const quantity=inputMode==='quote'?String(Number((Number(entered)/referencePrice).toFixed(8))):String(entered);
    if(!Number.isFinite(Number(quantity))||Number(quantity)<=0){A.notify(tr('The converted asset quantity is invalid.','USDT 金额换算后的币种数量无效。'));return;}
    orderSubmitting=true;const original=submit?.textContent||tr('Submit order','提交订单');if(submit){submit.disabled=true;submit.textContent=tr('Submitting…','提交中…');submit.setAttribute('aria-busy','true');}
    const currentQuote=Number(selectedReference()?.price??selectedMarket()?.price??priceInput?.value??0);
    const payload={symbol:A.state.selected,side:activeSide,orderType,quantity,price:currentQuote,quote_price:currentQuote};
    if(orderType==='limit'){payload.limitPrice=price;payload.price=Number(price);payload.quote_price=Number(price);}
    try{
      const key=await A.idempotencyKey('paper-order',payload);
      const result=await A.api('/api/paper/orders',{method:'POST',headers:{'Idempotency-Key':key},body:JSON.stringify(payload)});
      A.clearIdempotencyKey('paper-order');
      const order=result?.order,fill=Number(order?.execution_price||0);
      A.notify((A.APEX_I18N?.translateText?.('Order submitted; awaiting account processing.','订单已提交，等待账户处理。')||'Order submitted; awaiting account processing.')+(fill>0?' · '+tr('Reference price ','参考价格 ')+fmt(fill,8):''));
      if(quantityInput)quantityInput.value='';if(amountInput)amountInput.value='';if(el('trade-balance-range'))el('trade-balance-range').value='0';
      await A.loadAccount();lastApexKey='';lastDepthAt=0;await A.updateTradeMarket();
    }catch(error){A.notify(error.message||tr('Order submission failed','订单提交失败'));}
    finally{orderSubmitting=false;if(submit){submit.removeAttribute('aria-busy');updateSubmitLabel();if(submit.textContent===tr('Submitting…','提交中…'))submit.textContent=original;}}
  };
  A.cancelOrder=async id=>{
    const orderId=String(id||'');if(!orderId||cancellingOrders.has(orderId))return;cancellingOrders.add(orderId);
    const button=Array.from(document.querySelectorAll('[data-cancel]')).find(item=>item.dataset.cancel===orderId);
    if(button){button.disabled=true;button.setAttribute('aria-busy','true');}
    try{const result=await A.api('/api/paper/orders/'+encodeURIComponent(orderId),{method:'DELETE'});A.notify(result?.order?.status==='cancelled'?tr('Order cancelled; remaining locked balance released.','委托已撤销，剩余冻结余额已释放。'):tr('Cancellation request processed.','撤单请求已处理。'));await A.loadAccount();lastApexKey='';lastDepthAt=0;await A.updateTradeMarket();}
    catch(error){A.notify(error.message||tr('Order cancellation failed','撤单失败'));if(button?.isConnected){button.disabled=false;button.removeAttribute('aria-busy');}}
    finally{cancellingOrders.delete(orderId);}
  };
  document.addEventListener('DOMContentLoaded',()=>{
    el('place-order')?.addEventListener('click',A.placeLimitOrder);
    document.querySelectorAll('[data-order-input-mode]').forEach(button=>button.addEventListener('click',()=>setInputMode(button.dataset.orderInputMode)));
    el('order-quote-amount')?.addEventListener('input',()=>updateAmountEstimate(Number(selectedReference()?.price??selectedMarket()?.price??0)));
    el('trade-order-type')?.addEventListener('change',()=>{const price=Number(selectedMarket()?.price||0);if(el('trade-order-type').value==='limit'&&price>0&&el('order-price')&&!el('order-price').value)el('order-price').value=String(price);A.updateTradeMarket?.();applyPercent(Number(el('trade-balance-range')?.value||0));});
    el('trade-pair-select')?.addEventListener('change',event=>{A.state.selected=event.currentTarget.value;if(A.marketReference?.symbol!==A.state.selected)A.marketReference=null;A._chartOrderPair=null;if(el('order-price'))el('order-price').value='';A.updateTradeMarket();});
    document.querySelectorAll('[data-trade-side]').forEach(button=>button.addEventListener('click',()=>setSide(button.dataset.tradeSide)));
    document.querySelectorAll('[data-order-percent]').forEach(button=>button.addEventListener('click',()=>applyPercent(Number(button.dataset.orderPercent))));
    el('trade-balance-range')?.addEventListener('input',event=>applyPercent(Number(event.currentTarget.value)));
    el('order-price')?.addEventListener('input',()=>{const pct=Number(el('trade-balance-range')?.value||0);if(pct)applyPercent(pct);else updateAmountEstimate(Number(el('order-price')?.value||selectedMarket()?.price||0));});
    el('trade-chart-toggle')?.addEventListener('click',()=>{const wrap=el('trade-mini-chart-wrap'),button=el('trade-chart-toggle');if(!wrap||!button)return;wrap.hidden=!wrap.hidden;button.setAttribute('aria-expanded',String(!wrap.hidden));button.setAttribute('aria-label',wrap.hidden?tr('Expand mini chart','展开迷你K线图'):tr('Collapse mini chart','收起迷你K线图'));button.classList.toggle('active',!wrap.hidden);if(!wrap.hidden)loadMiniChart(document.querySelector('[data-chart-interval].active')?.dataset.chartInterval||'1h');});
    document.querySelectorAll('[data-chart-interval]').forEach(button=>button.addEventListener('click',()=>{document.querySelectorAll('[data-chart-interval]').forEach(item=>item.classList.toggle('active',item===button));loadMiniChart(button.dataset.chartInterval);}));
    document.querySelectorAll('[data-trade-lower-tab]').forEach(button=>button.addEventListener('click',()=>setLowerTab(button.dataset.tradeLowerTab)));
    ['asks','bids','apex-asks','apex-bids'].forEach(id=>el(id)?.addEventListener('click',event=>{const level=event.target.closest('[data-book-price]');if(!level)return;const price=Number(level.dataset.bookPrice);if(!Number.isFinite(price)||price<=0)return;if(el('order-price'))el('order-price').value=String(price);if(level.dataset.bookSide)setSide(level.dataset.bookSide);}));
    el('orders-list')?.addEventListener('click',event=>{const button=event.target.closest('[data-cancel]');if(button)A.cancelOrder(button.dataset.cancel);});
    el('trade-history-list')?.addEventListener('click',event=>{
      const cancel=event.target.closest('[data-cancel]');if(cancel){A.cancelOrder(cancel.dataset.cancel);return;}
      const close=event.target.closest('[data-close-position]');if(!close)return;
      const order=(A.state.paperAccount?.orders||[]).find(item=>String(item.id)===String(close.dataset.closePosition));
      if(!order||order.status!=='filled'||order.side!=='buy')return;
      const [base]=String(order.symbol||'').split('/');
      const available=balanceFor(base),quantity=Math.min(Number(order.filled_quantity||order.quantity||0),available);
      if(!(quantity>0)){A.notify(tr('No available spot balance for this asset.','该资产当前没有可用现货余额。'));return;}
      A.state.selected=order.symbol;A.marketReference=null;lastPricePair='';
      updatePairSelect();setInputMode('quantity');setSide('sell');
      if(el('trade-balance-range'))el('trade-balance-range').value='0';
      if(el('trade-percent-value'))el('trade-percent-value').textContent='0%';
      document.querySelectorAll('[data-order-percent]').forEach(item=>item.classList.toggle('active',Number(item.dataset.orderPercent)===0));
      if(el('order-quantity'))el('order-quantity').value=String(Number(quantity.toFixed(8)));
      A.updateTradeMarket?.();updateAvailable();updateSubmitLabel();
      A.notify(tr('Available position quantity filled in. Review the price before submitting the sell order.','已填入当前可用持仓数量，请核对价格后提交卖出委托。'));
    });
    el('trade-book-precision')?.addEventListener('change',()=>{loadDepth();});
    el('refresh-account')?.addEventListener('click',()=>A.loadAccount().catch(error=>A.notify(error.message)));
    A.renderOrders(A.state.account);A.updateTradeMarket?.();
  });
})();