(() => {
  const A = window.APEX;
  const pairs = ['BTCUSDT','ETHUSDT','BNBUSDT','SOLUSDT','XRPUSDT','DOGEUSDT','ADAUSDT','AVAXUSDT','LINKUSDT','DOTUSDT','TONUSDT','TRXUSDT','LTCUSDT','BCHUSDT','SUIUSDT','NEARUSDT','APTUSDT','UNIUSDT','ATOMUSDT','ETCUSDT'];
  A.perpetualWatch = ['BTCUSDT','ETHUSDT','BNBUSDT','SOLUSDT','XRPUSDT','DOGEUSDT','ADAUSDT','AVAXUSDT','LINKUSDT','TONUSDT'];
  A.rwaWatch = ['NVDAx','TSLAx','AAPLx','MSFTx','AMZNx','GOOGLx','METAx','COINx','GLDx','SPYx'];
  A.marketType = 'spot'; A.marketFilter = '';
  const symbolName = symbol => symbol.endsWith('USDT') ? `${symbol.slice(0, -4)}/USDT` : symbol;
  const row = market => `<tr data-symbol="${market.symbol}" class="market-row"><td><strong>${symbolName(market.symbol)}</strong></td><td class="right num">${A.format(market.price, market.price < 1 ? 8 : 2)}</td><td class="right num ${market.change >= 0 ? 'up' : 'down'}">${market.change >= 0 ? '+' : ''}${market.change.toFixed(2)}%</td><td class="right num">${Number(market.volume) > 0 ? A.format(market.volume, 0) : '—'}</td></tr>`;
  A.renderMarkets = () => {
    const spot = A.el('market-list'), hot = A.el('hot-markets'); if (!spot) return;
    if (A.marketType !== 'spot') {
      spot.innerHTML = (A.marketType === 'perpetual' ? A.perpetualWatch : A.rwaWatch).filter(s => s.toLowerCase().includes(A.marketFilter.toLowerCase())).map(s => `<tr><td>${s}</td><td colspan="3" class="right muted">Watchlist only · no execution feed</td></tr>`).join(''); return;
    }
    const filtered = A.state.markets.filter(m => symbolName(m.symbol).toLowerCase().includes(A.marketFilter.toLowerCase()));
    spot.innerHTML = filtered.length ? filtered.map(row).join('') : '<tr><td colspan="4" class="empty">No markets available</td></tr>';
    if (hot) hot.innerHTML = A.state.markets.slice(0, 6).map(row).join('');
  };
  A.loadMarkets = async () => {
    const connection = A.el('connection');
    try {
      const symbols = [...new Set(pairs.map(pair => pair.replace(/USDT$/, '')))].join(',');
      const response = await fetch(`https://min-api.cryptocompare.com/data/pricemultifull?fsyms=${encodeURIComponent(symbols)}&tsyms=USDT`, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw new Error(`CryptoCompare returned ${response.status}`);
      const payload = await response.json();
      if (payload.Response === 'Error' || !payload.RAW) throw new Error(payload.Message || 'Market data unavailable');
      A.state.markets = pairs.map(pair => {
        const base = pair.replace(/USDT$/, ''), quote = payload.RAW[base]?.USDT;
        if (!quote || !Number.isFinite(Number(quote.PRICE))) return null;
        return { symbol: pair, price: Number(quote.PRICE), change: Number(quote.CHANGEPCT24HOUR || 0), volume: Number(quote.VOLUME24HOURTO || 0) };
      }).filter(Boolean);
      if (!A.state.markets.length) throw new Error('No current USDT market quotes were returned');
      connection.textContent = 'Live · CryptoCompare'; connection.classList.add('live'); A.renderMarkets();
      if (!A.state.markets.some(m => m.symbol === A.state.selected.replace('/', ''))) A.state.selected = 'BTC/USDT';
      A.updateTradeMarket?.();
    } catch (primaryError) {
      // Use a second independent public provider; never generate or randomize prices.
      try {
        const ids = { BTC:'bitcoin', ETH:'ethereum', BNB:'binancecoin', SOL:'solana', XRP:'ripple', DOGE:'dogecoin', ADA:'cardano', AVAX:'avalanche-2', LINK:'chainlink', DOT:'polkadot', TON:'the-open-network', TRX:'tron', LTC:'litecoin', BCH:'bitcoin-cash', SUI:'sui', NEAR:'near', APT:'aptos', UNI:'uniswap', ATOM:'cosmos', ETC:'ethereum-classic' };
        const requested = [...new Set(pairs.map(pair => pair.replace(/USDT$/, '')))].filter(base => ids[base]);
        const response = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${requested.map(x => ids[x]).join(',')}&vs_currencies=usdt&include_24hr_change=true`, { cache: 'no-store' });
        if (!response.ok) throw new Error(`Backup market feed returned ${response.status}`);
        const backup = await response.json();
        A.state.markets = pairs.map(pair => {
          const base = pair.replace(/USDT$/, ''), quote = backup[ids[base]];
          if (!quote || !Number.isFinite(Number(quote.usdt))) return null;
          return { symbol: pair, price: Number(quote.usdt), change: Number(quote.usdt_24h_change || 0), volume: null };
        }).filter(Boolean);
        if (!A.state.markets.length) throw new Error('Backup provider returned no current quotes');
        connection.textContent = 'Backup live feed · CoinGecko'; connection.classList.add('live');
        A.renderMarkets();
        if (!A.state.markets.some(m => m.symbol === A.state.selected.replace('/', ''))) A.state.selected = 'BTC/USDT';
        A.updateTradeMarket?.();
      } catch (backupError) {
        connection.textContent = 'Market feed unavailable'; connection.classList.remove('live');
        A.state.markets = []; A.renderMarkets();
        if (A.el('hot-markets')) A.el('hot-markets').innerHTML = '<tr><td colspan="3" class="empty">Live market data unavailable</td></tr>';
        if (A.el('market-list')) A.el('market-list').innerHTML = '<tr><td colspan="4" class="empty">Live market data unavailable</td></tr>';
        if (A.el('trade-last')) A.el('trade-last').textContent = '—';
        if (A.el('trade-chart')) A.el('trade-chart').textContent = 'Live chart unavailable';
        console.warn('Both public market feeds unavailable', primaryError, backupError);
      }
    }
  };
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-market-type]').forEach(button => button.addEventListener('click', () => { A.marketType = button.dataset.marketType; document.querySelectorAll('[data-market-type]').forEach(b => b.classList.toggle('active', b === button)); A.renderMarkets(); }));
    A.el('market-search')?.addEventListener('input', e => { A.marketFilter = e.target.value; A.renderMarkets(); });
    A.el('market-list')?.addEventListener('click', e => { const tr = e.target.closest('[data-symbol]'); if (!tr) return; A.state.selected = symbolName(tr.dataset.symbol); A.updateTradeMarket?.(); location.hash = '#trade'; });
    A.loadMarkets(); setInterval(A.loadMarkets, 30000);
  });
})();
