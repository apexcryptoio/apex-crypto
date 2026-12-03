(() => {
  const A = window.APEX;
  if (!A) return;

  const ASSETS = [
    ['TSLAx','Tesla'], ['QQQx','Invesco QQQ ETF'], ['SPYx','SPDR S&P 500 ETF'],
    ['NVDAx','NVIDIA'], ['CRCLx','Circle'], ['AAPLx','Apple'],
    ['HOODx','Robinhood'], ['MSTRx','Strategy'], ['GLDx','Gold'], ['GOOGLx','Alphabet']
  ];
  const EXCHANGE_URL = 'https://www.kraken.com/xstocks';
  const fmt = value => Number(value).toLocaleString('en-US', {
    minimumFractionDigits: 2, maximumFractionDigits: Number(value) < 1 ? 6 : 2
  });
  const fallback = () => ASSETS.map(([symbol,name]) => ({
    symbol: symbol + '/USD', base: symbol, name, price: null, change: null,
    volume: null, source: 'Kraken', unavailable: true
  }));

  function renderRows(rows) {
    const body = document.getElementById('rwa-market-list');
    if (body) {
      body.innerHTML = rows.map(row => {
        const price = Number.isFinite(row.price) ? '$' + fmt(row.price) : '—';
        const change = Number.isFinite(row.change)
          ? '<span class="market-change ' + (row.change < 0 ? 'down' : '') + '">' +
            (row.change > 0 ? '+' : '') + row.change.toFixed(2) + '%</span>'
          : '<span class="market-static-note">Quote unavailable</span>';
        return '<tr><td><div class="market-asset"><span class="apex-market-coin rwa-coin">' +
          row.base.slice(0,2) + '</span><span class="market-asset-copy"><strong>' +
          row.base + '</strong><small>' + row.name + ' · xStocks</small></span></div></td>' +
          '<td class="right num">' + price + '</td><td class="right">' + change +
          '</td></tr>';
      }).join('');
    }
    const note = document.getElementById('rwa-market-source');
    if (note) {
      note.textContent = rows.some(row => Number.isFinite(row.price))
        ? 'Source: Kraken public ticker · Updated ' + new Date().toLocaleString() +
          ' · Quotes are informational. APEX does not execute xStocks orders.'
        : 'Kraken public ticker has not returned these xStocks pairs. Prices are not estimated or fabricated. Check venue availability and regional restrictions.';
    }
  }

  async function load() {
    try {
      const pairsResponse = await fetch('https://api.kraken.com/0/public/AssetPairs', {
        cache: 'no-store', signal: AbortSignal.timeout(12000)
      });
      if (!pairsResponse.ok) throw new Error('Kraken pair directory returned ' + pairsResponse.status);
      const pairPayload = await pairsResponse.json();
      if (pairPayload.error?.length) throw new Error(pairPayload.error.join(', '));
      const wanted = new Set(ASSETS.map(([symbol]) => symbol));
      const pairs = Object.entries(pairPayload.result || {}).filter(([, pair]) => {
        const name = String(pair.wsname || '');
        const [base, quote] = name.split('/');
        return wanted.has(base) && ['USD','USDT'].includes(quote) && pair.status !== 'cancel_only';
      });
      const found = new Map(pairs.map(([key,pair]) => [pair.wsname.split('/')[0], {key,pair}]));
      const rows = fallback();
      if (pairs.length) {
        const query = pairs.map(([key]) => encodeURIComponent(key)).join(',');
        const tickerResponse = await fetch('https://api.kraken.com/0/public/Ticker?pair=' + query, {
          cache: 'no-store', signal: AbortSignal.timeout(12000)
        });
        if (!tickerResponse.ok) throw new Error('Kraken ticker returned ' + tickerResponse.status);
        const tickerPayload = await tickerResponse.json();
        if (tickerPayload.error?.length) throw new Error(tickerPayload.error.join(', '));
        const tickerMap = tickerPayload.result || {};
        for (const row of rows) {
          const match = found.get(row.base);
          if (!match) continue;
          const ticker = tickerMap[match.key] || Object.values(tickerMap).find(item =>
            item.wsname === match.pair.wsname || item.altname === match.pair.altname
          );
          const price = Number(ticker?.c?.[0]);
          const open = Number(ticker?.o);
          if (Number.isFinite(price) && price > 0) {
            row.price = price;
            row.change = Number.isFinite(open) && open > 0 ? (price / open - 1) * 100 : null;
            row.volume = Number(ticker?.v?.[1] || 0);
            row.symbol = match.pair.wsname;
            row.unavailable = false;
          }
        }
      }
      A.state.rwaMarkets = rows;
      renderRows(rows);
      A.refreshMarketView?.();
    } catch (error) {
      console.warn('xStocks public quote feed unavailable:', error.message);
      const rows = fallback();
      A.state.rwaMarkets = rows;
      renderRows(rows);
      A.refreshMarketView?.();
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    load();
    window.setInterval(load, 60000);
  }, { once: true });
})();