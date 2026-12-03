(() => {
  const A = window.APEX;
  const pairs = ['BTCUSDT','ETHUSDT','BNBUSDT','SOLUSDT','XRPUSDT','DOGEUSDT','ADAUSDT','AVAXUSDT','LINKUSDT','DOTUSDT','TONUSDT','TRXUSDT','LTCUSDT','BCHUSDT','SUIUSDT','NEARUSDT','APTUSDT','UNIUSDT','ATOMUSDT','ETCUSDT','FILUSDT','ICPUSDT','HBARUSDT','VETUSDT','XLMUSDT','XMRUSDT','AAVEUSDT','MKRUSDT','CRVUSDT','OPUSDT','ARBUSDT','INJUSDT','TIAUSDT','SEIUSDT','IMXUSDT','GRTUSDT','RUNEUSDT','FTMUSDT','ALGOUSDT','EGLDUSDT','FLOWUSDT','MANAUSDT','SANDUSDT','AXSUSDT','GALAUSDT','APEUSDT','CHZUSDT','ENSUSDT','LDOUSDT','SNXUSDT','COMPUSDT','1INCHUSDT','DYDXUSDT','JUPUSDT','WIFUSDT','BONKUSDT','PEPEUSDT','SHIBUSDT','FLOKIUSDT','ORDIUSDT','STXUSDT','KASUSDT','PYTHUSDT','JTOUSDT','WLDUSDT','ARKMUSDT','FETUSDT','RNDRUSDT','TAOUSDT','QNTUSDT','ZECUSDT','DASHUSDT','NEOUSDT','IOTAUSDT','ZILUSDT','KAVAUSDT','MINAUSDT','ROSEUSDT','CELOUSDT','ONEUSDT','ONTUSDT','QTUMUSDT','ANKRUSDT','BATUSDT','ZRXUSDT','YFIUSDT','UMAUSDT','MASKUSDT','BANDUSDT','LRCUSDT','ENSUSDT','GASUSDT','SUSHIUSDT','BLURUSDT','MEMEUSDT','ARKUSDT','DYMUSDT','STRKUSDT','JASMYUSDT','POLUSDT'];
  A.perpetualWatch = pairs.slice(0,100);
  A.rwaWatch = ['GOLDx','SILVERx','NVDAx','AAPLx','TSLAx','AMZNon','SPYon','QQQon'];
  A.aiWatch=['NVDAx','MSFTx','GOOGLx','METAx','AMZNx','PLTRx','AMDx','AVGOx']; A.etfWatch=['SPYon','QQQon','IWMx','DIAx','GLDx','TLTx']; A.leveragedWatch=['BTC3L','BTC3S','ETH3L','ETH3S','SOL3L','SOL3S'];
  A.marketType = 'spot'; A.marketFilter = '';
  const symbolName = symbol => symbol.endsWith('USDT') ? `${symbol.slice(0, -4)}/USDT` : symbol;
  const badge = symbol => { const base=symbol.replace(/USDT$/,''); const palette={BTC:['#f7931a','₿'],ETH:['#627eea','◆'],BNB:['#f3ba2f','◆'],SOL:['#8b5cf6','≋'],XRP:['#64748b','✕'],DOGE:['#c2a633','Ð'],ADA:['#2563eb','A'],AVAX:['#e84142','▲'],LINK:['#2a5ada','⬡']}; const item=palette[base]||['#2877a9',base.slice(0,1)]; return `<span class="coin-badge" style="--coin-color:${item[0]}">${item[1]}</span>`; };
  const row = market => `<tr data-symbol="${market.symbol}" class="market-row"><td><div class="market-asset">${badge(market.symbol)}<strong>${symbolName(market.symbol)}</strong></div></td><td class="right num">${A.format(market.price, market.price < 1 ? 8 : 2)}</td><td class="right num ${market.change >= 0 ? 'up' : 'down'}">${market.change >= 0 ? '+' : ''}${market.change.toFixed(2)}%</td><td class="right num">${Number(market.volume) > 0 ? A.format(market.volume, 0) : '—'}</td></tr>`;
  A.renderMarkets = () => {
    const spot = A.el('market-list'), hot = A.el('hot-markets'); if (!spot) return;
    document.querySelectorAll('[data-market-type]').forEach(b=>b.classList.toggle('active',b.dataset.marketType===A.marketType));
    if (A.marketType !== 'spot') {
      const list=A.marketType==='perpetual'?A.perpetualWatch:A.marketType==='rwa'?A.rwaWatch:A.marketType==='ai'?A.aiWatch:A.marketType==='etf'?A.etfWatch:A.leveragedWatch;
      spot.innerHTML = list.filter(s => s.toLowerCase().includes(A.marketFilter.toLowerCase())).map(s => `<tr><td><div class="market-asset"><span class="coin-badge">${s.slice(0,1)}</span><strong>${s}</strong></div></td><td colspan="3" class="right muted">${A.marketType==='perpetual'?'Watchlist · no futures execution':A.marketType==='leveraged'?'Reference product · verify issuer and leverage': 'Reference market · public quotes subject to source availability'}</td></tr>`).join(''); return;
    }
    const filtered = A.state.markets.filter(m => symbolName(m.symbol).toLowerCase().includes(A.marketFilter.toLowerCase()));
    spot.innerHTML = filtered.length ? filtered.map(row).join('') : '<tr><td colspan="4" class="empty">No markets available</td></tr>';
    if (hot) hot.innerHTML = A.state.markets.slice(0, 6).map(row).join('');
  };
  A.loadMarkets = async () => {
    const connection = A.el('connection');
    const ids = { BTC:'bitcoin', ETH:'ethereum', BNB:'binancecoin', SOL:'solana', XRP:'ripple', DOGE:'dogecoin', ADA:'cardano', AVAX:'avalanche-2', LINK:'chainlink', DOT:'polkadot', TON:'the-open-network', TRX:'tron', LTC:'litecoin', BCH:'bitcoin-cash', SUI:'sui', NEAR:'near', APT:'aptos', UNI:'uniswap', ATOM:'cosmos', ETC:'ethereum-classic' };
    const merged = new Map();
    const sources = [];
    const merge = rows => rows.filter(Boolean).forEach(row => {
      if (Number.isFinite(row.price) && row.price > 0) merged.set(row.symbol, { ...merged.get(row.symbol), ...row });
    });
    const finish = () => {
      A.state.markets = pairs.map(pair => merged.get(pair)).filter(Boolean);
      A.updatePortfolioValue?.();
      if (!A.state.markets.length) throw new Error('No verified market quotes returned');
      const complete = A.state.markets.length === pairs.length;
      connection.textContent = document.documentElement.lang === 'zh-CN'
        ? (complete ? '实时行情 · ' : `行情部分更新 ${A.state.markets.length}/${pairs.length} · `) + sources.join(' + ')
        : (complete ? 'Live · ' : `Partial quotes ${A.state.markets.length}/${pairs.length} · `) + sources.join(' + ');
      connection.classList.add('live');
      A.renderMarkets();
      if (!A.state.markets.some(m => m.symbol === A.state.selected.replace('/', ''))) A.state.selected = 'BTC/USDT';
      const current = A.state.markets.find(m => m.symbol === A.state.selected.replace('/',''));
      if (current && A.el('trade-last')) A.el('trade-last').textContent = A.format(current.price,current.price<1?8:2);
      if (document.querySelector('[data-view="trade"].active')) A.updateTradeMarket?.();
    };
    try {
      const symbols = [...new Set(pairs.map(pair => pair.replace(/USDT$/, '')))].join(',');
      const response = await fetch(`https://min-api.cryptocompare.com/data/pricemultifull?fsyms=${encodeURIComponent(symbols)}&tsyms=USDT`, { cache:'no-store', signal:AbortSignal.timeout(7000) });
      if (!response.ok) throw new Error('CryptoCompare HTTP '+response.status);
      const payload = await response.json();
      if (payload.Response === 'Error' || !payload.RAW) throw new Error(payload.Message || 'CryptoCompare unavailable');
      merge(pairs.map(pair => {
        const base=pair.replace(/USDT$/,''), q=payload.RAW[base]?.USDT;
        return q && Number(q.PRICE)>0 ? {symbol:pair,price:Number(q.PRICE),change:Number(q.CHANGEPCT24HOUR||0),volume:Number(q.VOLUME24HOURTO||0)} : null;
      }));
      if (merged.size) sources.push('CryptoCompare');
    } catch (error) { console.info('CryptoCompare quote fallback',error.message); }
    if (merged.size < pairs.length) {
      try {
        const requested=[...new Set(pairs.map(p=>p.replace(/USDT$/,'')))].filter(base=>ids[base]);
        const response=await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${requested.map(x=>ids[x]).join(',')}&vs_currencies=usd&include_24hr_change=true`,{cache:'no-store',signal:AbortSignal.timeout(7000)});
        if(!response.ok) throw new Error('CoinGecko HTTP '+response.status);
        const data=await response.json();
        const before=merged.size;
        merge(pairs.map(pair=>{const base=pair.replace(/USDT$/,''),q=data[ids[base]];return q&&Number(q.usd)>0?{symbol:pair,price:Number(q.usd),change:Number(q.usd_24h_change||0),volume:null}:null;}));
        if(merged.size>before) sources.push('CoinGecko');
      } catch (error) { console.info('CoinGecko quote fallback',error.message); }
    }
    if (merged.size < pairs.length) {
      try {
        const symbols=encodeURIComponent(JSON.stringify(pairs.filter(pair=>!merged.has(pair))));
        const response=await fetch(`https://api.binance.com/api/v3/ticker/24hr?symbols=${symbols}`,{cache:'no-store',signal:AbortSignal.timeout(7000)});
        if(!response.ok) throw new Error('Binance HTTP '+response.status);
        const data=await response.json();
        const before=merged.size;
        merge(data.map(q=>({symbol:q.symbol,price:Number(q.lastPrice),change:Number(q.priceChangePercent||0),volume:Number(q.quoteVolume||0)})));
        if(merged.size>before) sources.push('Binance');
      } catch (error) { console.info('Binance quote fallback',error.message); }
    }
    if (merged.size) { finish(); return; }
    connection.textContent=document.documentElement.lang==='zh-CN'?'行情源暂时中断 · 正在自动重试':'Market feed interrupted · retrying';
    connection.classList.remove('live');
    A.state.markets=[]; A.renderMarkets();
    const offline=document.documentElement.lang==='zh-CN'?'公开行情源暂时无法连接，系统将自动重试。请勿依据缺失数据进行交易。':'Public market feeds are temporarily unavailable. Retrying automatically.';
    if(A.el('hot-markets')) A.el('hot-markets').innerHTML=`<tr><td colspan="4" class="empty">${offline}</td></tr>`;
    if(A.el('market-list')) A.el('market-list').innerHTML=`<tr><td colspan="4" class="empty">${offline}</td></tr>`;
    if(A.el('trade-last')) A.el('trade-last').textContent='—';
    if(A.el('trade-chart')) A.el('trade-chart').textContent=document.documentElement.lang==='zh-CN'?'真实 K 线数据暂时无法连接；此处不会生成虚假 K 线。':'Waiting for verified candle data; synthetic candles are not displayed.';
  };
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-market-type]').forEach(button => button.addEventListener('click', () => { A.marketType = button.dataset.marketType; document.querySelectorAll('[data-market-type]').forEach(b => b.classList.toggle('active', b === button)); A.renderMarkets(); }));
    A.el('market-search')?.addEventListener('input', e => { A.marketFilter = e.target.value; A.renderMarkets(); });
    const openMarketTrade = e => { const tr=e.target.closest('[data-symbol]'); if(!tr)return; A.state.selected=symbolName(tr.dataset.symbol); A.setTab('trade'); history.replaceState(null,'','#trade'); A.updateTradeMarket?.(); };
    A.el('market-list')?.addEventListener('click',openMarketTrade);
    A.el('hot-markets')?.addEventListener('click',openMarketTrade);
    A.loadMarkets(); setInterval(A.loadMarkets, 30000);
  });
})();
