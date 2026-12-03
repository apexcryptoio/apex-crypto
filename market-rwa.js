(() => {
  const A = window.APEX;
  if (!A) return;

  const BASES = ['BTC','ETH','SOL','BNB','XRP','DOGE','ADA','AVAX','LINK','DOT','TON','TRX','LTC','BCH','SUI','NEAR','APT','UNI','ICP','ETC','FIL','ARB','OP','INJ','TIA','SEI','ATOM','AAVE','MKR','PEPE','SHIB','WIF','FET','RENDER','JUP','POL','XLM','HBAR','VET','ALGO'];
  const WATCH = {
    perpetual: ['BTCUSDT','ETHUSDT','SOLUSDT','BNBUSDT','XRPUSDT','DOGEUSDT','ADAUSDT','AVAXUSDT'],
    rwa: ['GOLDx','SILVERx','NVDAx','AAPLx','TSLAx','AMZNon','SPYon','QQQon'],
    favorites: []
  };
  const PALETTE = {
    BTC:['#f7931a','₿'], ETH:['#627eea','◆'], BNB:['#f3ba2f','◆'], SOL:['#14c8a8','≋'],
    XRP:['#3979ed','X'], TON:['#08a8e8','TON'], DOGE:['#c58a09','Ð'], ADA:['#3468d4','₳'],
    AVAX:['#e84142','▲'], LINK:['#2a5ada','⬡'], DOT:['#e6007a','●'], TRX:['#e84142','△'],
    LTC:['#345d9d','Ł'], BCH:['#8dc351','₿'], SUI:['#5daeff','◆'], NEAR:['#70c7ba','N'],
    APT:['#38bdf8','A'], UNI:['#ff007a','🦄'], SHIB:['#f18d32','S'], PEPE:['#39a95b','P']
  };
  const fmt = (value, digits = 2) => Number(value || 0).toLocaleString('en-US', {maximumFractionDigits: digits});
  const pairName = symbol => symbol.includes('/') ? symbol : symbol.endsWith('USDT') ? `${symbol.slice(0, -4)}/USDT` : symbol;
  const volumeLabel = value => {
    const n = Number(value || 0);
    if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
    if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
    if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
    return fmt(n, 0);
  };
  const badge = symbol => {
    const base = symbol.includes('/') ? symbol.split('/')[0] : symbol.replace(/USDT$/, '');
    const [color, icon] = PALETTE[base] || ['#59718f', base.slice(0, 1) || '?'];
    return `<span class="apex-market-coin" style="--coin:${color}">${icon}</span>`;
  };

  function installStyle() {
    if (document.getElementById('apex-market-restored-style')) return;
    const style = document.createElement('style');
    style.id = 'apex-market-restored-style';
    style.textContent = `
      [data-view="markets"]{max-width:1180px;margin:0 auto;padding:20px 16px 100px;color:#f5f7fc}
      [data-view="markets"] .page-heading{display:flex;align-items:center;justify-content:space-between;gap:14px;margin:4px 0 18px}
      [data-view="markets"] .page-heading h1{font-size:26px;margin:2px 0}
      [data-view="markets"] #market-search{width:100%;max-width:none;height:54px;padding:0 18px 0 50px;border:1px solid #1d3858;border-radius:14px;background:#111e35;color:#f5f7fc;font-size:16px;box-shadow:inset 0 1px 0 #192a45}
      [data-view="markets"] .market-search-wrap{position:relative;flex:1;max-width:620px}
      [data-view="markets"] .market-search-wrap:before{content:'⌕';position:absolute;left:17px;top:7px;color:#7386a3;font-size:32px;line-height:1}
      [data-view="markets"] .market-category-tabs{display:flex;gap:26px;overflow-x:auto;white-space:nowrap;margin:0 -16px 20px;padding:0 16px 9px;border-bottom:1px solid #182a43;scrollbar-width:none}
      [data-view="markets"] .market-category-tabs::-webkit-scrollbar{display:none}
      [data-view="markets"] .market-category-tabs .tab{position:relative;flex:none;border:0;border-bottom:3px solid transparent;border-radius:0;background:transparent;padding:9px 0 12px;color:#96a4ba;font-size:16px;font-weight:650}
      [data-view="markets"] .market-category-tabs .tab.active{color:#f7f9ff;border-color:#39b9f3;background:transparent}
      [data-view="markets"] .market-filter-row{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;padding:4px;margin:0 0 18px;border:1px solid #1c304b;border-radius:15px;background:#101a2d}
      [data-view="markets"] .market-filter-row button{min-height:44px;border:0;border-radius:11px;background:transparent;color:#9aa8bf;font-weight:700;font-size:14px;white-space:nowrap}
      [data-view="markets"] .market-filter-row button.active{background:#2865e8;color:#fff;box-shadow:0 4px 14px #1653ce44}
      [data-view="markets"] .panel:has(#market-list){padding:12px 14px;border:1px solid #1b304b;border-radius:18px;background:#101a2d}
      [data-view="markets"] #market-list tr{height:82px}
      [data-view="markets"] #market-list td{border-bottom:1px solid #1b304b;padding:12px 9px;color:#f4f6fc;font-size:15px}
      [data-view="markets"] #market-list tr:last-child td{border-bottom:0}
      [data-view="markets"] #market-list td:nth-child(2){font-weight:750;font-variant-numeric:tabular-nums}
      [data-view="markets"] .market-table-heading{display:grid;grid-template-columns:minmax(0,1fr) 155px 112px;gap:12px;align-items:center;padding:11px 9px 13px;border-bottom:1px solid #1b304b;color:#8291aa;font-size:12px}
      [data-view="markets"] .market-table-heading span:nth-child(n+2){text-align:right}
      [data-view="markets"] .market-asset{display:flex;align-items:center;gap:10px;min-width:0}
      [data-view="markets"] .apex-market-coin{width:39px;height:39px;flex:none;border-radius:50%;display:grid;place-items:center;background:var(--coin);color:#fff;font-size:15px;font-weight:850;box-shadow:0 3px 12px #0004}
      [data-view="markets"] .market-asset-copy{display:grid;gap:1px;min-width:0}
      [data-view="markets"] .market-asset-copy strong{font-size:15px;line-height:1.2;color:#f7f8fc}
      [data-view="markets"] .market-asset-copy small{color:#71819b;font-size:12px}
      [data-view="markets"] .market-change{display:inline-flex;justify-content:center;min-width:78px;padding:8px 10px;border-radius:10px;color:#041c18;background:#10b981;font-weight:850;font-variant-numeric:tabular-nums}
      [data-view="markets"] .market-change.down{color:#fff;background:#f43f5e}
      [data-view="markets"] .market-row{cursor:pointer}
      [data-view="markets"] .market-row:hover{background:#14223a}
      [data-view="markets"] .market-fav{border:0;background:transparent;color:#63748e;padding:4px;font-size:18px;cursor:pointer}
      [data-view="markets"] .market-fav.active{color:#f5bb48}
      [data-view="markets"] .market-static-note{padding:14px 9px;color:#74839a;font-size:12px;line-height:1.5}
      [data-view="markets"] .market-mobile-volume{display:none;color:#71819b;font-size:12px}
      @media(max-width:650px){[data-view="markets"]{padding:12px 14px 100px}[data-view="markets"] .page-heading{display:block;margin-bottom:15px}[data-view="markets"] .page-heading>div{margin-bottom:13px}[data-view="markets"] .page-heading h1{font-size:22px}[data-view="markets"] #market-search{height:50px;font-size:15px}[data-view="markets"] .market-category-tabs{gap:24px;margin-left:-14px;margin-right:-14px;padding-left:14px;padding-right:14px}[data-view="markets"] .market-category-tabs .tab{font-size:15px}[data-view="markets"] .market-filter-row button{font-size:12px;min-height:42px}[data-view="markets"] .panel:has(#market-list){padding:8px 10px;border-radius:16px}[data-view="markets"] .market-table-heading{grid-template-columns:minmax(0,1fr) 100px 84px;padding:9px 5px 11px;font-size:11px;gap:5px}[data-view="markets"] #market-list tr{height:74px}[data-view="markets"] #market-list td{padding:10px 5px;font-size:13px}[data-view="markets"] .apex-market-coin{width:35px;height:35px;font-size:13px}[data-view="markets"] .market-asset{gap:8px}[data-view="markets"] .market-asset-copy strong{font-size:13px}[data-view="markets"] .market-asset-copy small{font-size:11px}[data-view="markets"] .market-change{min-width:69px;padding:7px 5px;border-radius:9px;font-size:12px}}
      @media(max-width:380px){[data-view="markets"] .market-table-heading{grid-template-columns:minmax(0,1fr) 84px 76px}[data-view="markets"] .market-change{min-width:62px;font-size:11px}[data-view="markets"] .market-asset-copy strong{font-size:12px}}
      @media(max-width:650px){
        [data-view="markets"] .table-scroll{overflow-x:hidden}
        [data-view="markets"] .table-scroll table{width:100%;min-width:0;table-layout:fixed}
        [data-view="markets"] .table-scroll thead{display:none}
        [data-view="markets"] #market-list td:first-child{width:auto;min-width:0;overflow:hidden}
        [data-view="markets"] #market-list td:nth-child(2){width:clamp(78px,27vw,100px);white-space:nowrap;text-align:right}
        [data-view="markets"] #market-list td:nth-child(3){width:clamp(70px,24vw,88px);white-space:nowrap;text-align:right}
        [data-view="markets"] #market-list td:nth-child(4){display:none}
        [data-view="markets"] .market-table-heading{grid-template-columns:minmax(0,1fr) minmax(78px,27%) minmax(70px,24%);gap:4px}
        [data-view="markets"] .market-table-heading span:first-child{min-width:0;overflow:hidden}
        [data-view="markets"] .market-table-heading span:nth-child(2),[data-view="markets"] .market-table-heading span:nth-child(3){white-space:nowrap}
        [data-view="markets"] .market-asset{min-width:0;gap:7px}
        [data-view="markets"] .market-asset-copy{min-width:0;overflow:hidden}
        [data-view="markets"] .market-asset-copy strong{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
        [data-view="markets"] .market-change{min-width:0;padding:6px 4px;font-size:11px;white-space:nowrap}
        .market-home-panel .table-scroll{overflow:hidden}
        .market-home-panel table{width:100%;min-width:0;table-layout:fixed}
        .market-home-panel th:nth-child(1),.market-home-panel td:nth-child(1){width:42%;min-width:0}
        .market-home-panel th:nth-child(2),.market-home-panel td:nth-child(2){width:28%;white-space:nowrap}
        .market-home-panel th:nth-child(3),.market-home-panel td:nth-child(3){width:30%;white-space:nowrap}
        .market-home-panel th:nth-child(4),.market-home-panel td:nth-child(4){display:none}
        .market-home-panel td{padding-left:4px;padding-right:4px;font-size:12px}
        .market-home-panel .market-asset{min-width:0;gap:6px}
        .market-home-panel .market-change{min-width:0;padding:6px 4px;font-size:10px;white-space:nowrap}
      }
    `;
    document.head.appendChild(style);
  }

  function setupMarketMarkup() {
    const view = document.querySelector('[data-view="markets"]');
    const search = A.el('market-search');
    const list = A.el('market-list');
    if (!view || !search || !list) return false;
    installStyle();
    const heading = search.closest('.page-heading');
    if (heading && !heading.querySelector('.market-search-wrap')) {
      const wrap = document.createElement('label');
      wrap.className = 'market-search-wrap';
      wrap.appendChild(search);
      heading.appendChild(wrap);
    }
    const tabs = view.querySelector('.market-category-tabs');
    if (tabs) {
      const keep = ['spot','perpetual','rwa','favorites'];
      const labels = {spot:'Spot',perpetual:'Perpetual',rwa:'Tokenized stocks',favorites:'Favorites'};
      tabs.querySelectorAll('[data-market-type]').forEach(button => {
        const type = button.dataset.marketType;
        if (!keep.includes(type)) { button.hidden = true; return; }
        button.textContent = labels[type]; button.dataset.i18n = 'market_' + type;
      });
    }
    const panel = list.closest('.panel');
    if (panel && !panel.querySelector('.market-filter-row')) {
      const filters = document.createElement('div');
      filters.className = 'market-filter-row';
      filters.innerHTML = '<button type="button" class="active" data-market-filter="all" data-i18n="market_all">All Pairs</button><button type="button" data-market-filter="gainers" data-i18n="market_gainers">24h Gainers</button><button type="button" data-market-filter="volume" data-i18n="market_volume">24h Volume</button>';
      const table = panel.querySelector('.table-scroll');
      panel.insertBefore(filters, table);
      const tableHead = panel.querySelector('thead');
      if (tableHead) tableHead.innerHTML = '<tr><th>Pair / 24h Vol</th><th class="right">Last Price</th><th class="right">24h Chg%</th><th></th></tr>';
      if (!panel.querySelector('.market-table-heading')) {
        const header = document.createElement('div');
        header.className = 'market-table-heading';
        header.innerHTML = '<span>Pair / 24h Vol</span><span>Last Price</span><span data-i18n="market_24h_change">24h change</span>';
        table?.before(header);
      }
      const note = panel.querySelector('.fine-print');
      if (note) note.classList.add('market-static-note');
    }
    return true;
  }

  let marketFilter = '';
  let sortMode = 'all';
  let markets = [];
  let type = 'spot';
  let busy = false;
  const favorites = new Set(JSON.parse(localStorage.getItem('apex.market.favorites') || '[]'));

  function marketRow(market, isStatic = false) {
    const symbol = market.symbol;
    const base = symbol.includes('/') ? symbol.split('/')[0] : symbol.replace(/USDT$/, '');
    const unavailable = Boolean(isStatic || market.unavailable);
    const change = Number(market.change || 0);
    const price = unavailable ? '—' : fmt(market.price, market.price < 1 ? 6 : 2);
    const vol = unavailable ? (type === 'perpetual' ? 'Public quote feed not connected' : 'Awaiting exchange quote') :
      market.source === 'Kraken' ? 'Kraken xStocks · USD' : `Vol ${volumeLabel(market.volume)}`;
    const fav = favorites.has(symbol);
    const changeCell = unavailable ? '<span class="market-static-note">No verified quote</span>' :
      `<span class="market-change ${change < 0 ? 'down' : ''}">${change > 0 ? '+' : ''}${change.toFixed(2)}%</span>`;
    return `<tr data-symbol="${symbol}" class="market-row ${unavailable ? 'unavailable' : ''}"><td><div class="market-asset">${badge(symbol)}<span class="market-asset-copy"><strong>${pairName(symbol)}</strong><small>${vol}</small></span></div></td><td class="right num">${price}</td><td class="right">${changeCell}</td><td class="right"><button type="button" class="market-fav ${fav ? 'active' : ''}" data-favorite-toggle="${symbol}" aria-label="${fav ? 'Remove from' : 'Add to'} favorites">${fav ? '★' : '☆'}</button></td></tr>`;
  }

  function render() {
    const tbody = A.el('market-list');
    if (!tbody) return;
    const query = marketFilter.toLowerCase();
    let rows = [];
    if (type === 'spot') {
      rows = markets.filter(m => !query || pairName(m.symbol).toLowerCase().includes(query));
      if (sortMode === 'gainers') rows.sort((a,b) => b.change - a.change);
      else if (sortMode === 'volume') rows.sort((a,b) => b.volume - a.volume);
    } else if (type === 'favorites') {
      rows = markets.filter(m => favorites.has(m.symbol) && (!query || pairName(m.symbol).toLowerCase().includes(query)));
    } else if (type === 'perpetual') {
      rows = WATCH.perpetual.filter(s => s.toLowerCase().includes(query)).map(symbol => ({symbol, price:null, change:null, volume:null, unavailable:true}));
    } else if (type === 'rwa') {
      const rwa = A.state.rwaMarkets || [];
      rows = rwa.filter(m => !query || (m.symbol + ' ' + (m.name || '')).toLowerCase().includes(query));
      if (!rows.length && !rwa.length) rows = [{symbol:'xStocks',price:null,change:null,volume:null,unavailable:true}];
    }
    const count = viewCount(type === 'spot' ? rows.length : rows.length);
    const allButton = document.querySelector('[data-market-filter="all"]');
    if (allButton) allButton.textContent = `All Pairs (${markets.length || 100})`;
    const body = rows.length ? rows.map(m => marketRow(m, m.unavailable)).join('') : '<tr><td colspan="4" class="empty">No matching markets. Add pairs to Favorites with ☆.</td></tr>';
    tbody.innerHTML = body;
    const changeHeading = document.querySelector('[data-view="markets"] .market-table-heading span:nth-child(3)');
    if (changeHeading) changeHeading.textContent = type === 'rwa' ? (window.APEX_EXTRA_I18N?.[document.documentElement.lang]?.rwa_change || 'Since UTC open') : (window.APEX_EXTRA_I18N?.[document.documentElement.lang]?.market_24h_change || '24h change');
    const hot = A.el('hot-markets');
    if (hot && type === 'spot') hot.innerHTML = markets.slice(0,6).map(m => `<tr class="market-row" data-symbol="${m.symbol}"><td><div class="market-asset">${badge(m.symbol)}<strong>${pairName(m.symbol)}</strong></div></td><td class="right num">${fmt(m.price,m.price<1?6:2)}</td><td class="right"><span class="market-change ${m.change<0?'down':''}">${m.change>0?'+':''}${m.change.toFixed(2)}%</span></td><td class="right">${volumeLabel(m.volume)}</td></tr>`).join('');
  }
  function viewCount(value) { return value; }
  A.refreshMarketView = render;
  A.renderHomePulse = () => {
    const root = document.getElementById('home-market-pulse');
    if (!root) return;
    const items = [...markets].sort((a,b) => b.volume - a.volume).slice(0,6);
    if (!items.length) { root.textContent = document.documentElement.lang.startsWith('zh') ? '正在等待公开行情数据…' : 'Waiting for public market data…'; return; }
    root.innerHTML = items.map(m => '<div class="home-pulse-row"><span>' + pairName(m.symbol) + '</span><strong>

  async function loadMarkets() {
    if (busy) return;
    busy = true;
    const connection = A.el('connection');
    try {
      const response = await fetch('https://api.binance.com/api/v3/ticker/24hr', {cache:'no-store', signal:AbortSignal.timeout(10000)});
      if (!response.ok) throw new Error(`Market feed returned ${response.status}`);
      const tickers = await response.json();
      const preferred = new Map(BASES.map((base,index) => [`${base}USDT`, index]));
      const liquid = tickers.filter(t => t.symbol.endsWith('USDT') && Number(t.lastPrice) > 0 && Number(t.quoteVolume) > 100000)
        .sort((a,b) => (preferred.has(a.symbol) ? -100000 + preferred.get(a.symbol) : 0) - (preferred.has(b.symbol) ? -100000 + preferred.get(b.symbol) : 0) || Number(b.quoteVolume)-Number(a.quoteVolume))
        .slice(0,100)
        .map(t => ({symbol:t.symbol,price:Number(t.lastPrice),change:Number(t.priceChangePercent)||0,volume:Number(t.quoteVolume)||0}));
      markets = liquid;
      A.state.markets = markets;
      A.updatePortfolioValue?.();
      if (connection) { connection.textContent = 'Live · Binance'; connection.classList.add('live'); }
      render(); A.renderHomePulse?.();
      if (!markets.some(m => m.symbol === String(A.state.selected || '').replace('/',''))) A.state.selected = 'BTC/USDT';
      const current = markets.find(m => m.symbol === String(A.state.selected || '').replace('/',''));
      if (current && A.el('trade-last')) A.el('trade-last').textContent = A.format ? A.format(current.price,current.price<1?8:2) : fmt(current.price, current.price<1?8:2);
      if (document.querySelector('[data-view="trade"].active')) A.updateTradeMarket?.();
    } catch (error) {
      console.info('Market feed unavailable', error.message);
      if (connection) { connection.textContent = document.documentElement.lang === 'zh-CN' ? '行情源暂时中断 · 正在重试' : 'Market feed unavailable · retrying'; connection.classList.remove('live'); }
      if (!markets.length) {
        const message = document.documentElement.lang === 'zh-CN' ? '公开行情暂时无法连接，正在自动重试。' : 'Live market quotes are temporarily unavailable. Retrying automatically.';
        const list = A.el('market-list'); if (list) list.innerHTML = `<tr><td colspan="4" class="empty">${message}</td></tr>`;
        const hot = A.el('hot-markets'); if (hot) hot.innerHTML = `<tr><td colspan="4" class="empty">${message}</td></tr>`;
      }
    } finally { busy = false; }
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (!setupMarketMarkup()) return;
    const tabs = document.querySelectorAll('[data-market-type]');
    tabs.forEach(button => button.addEventListener('click', () => {
      const raw = button.dataset.marketType;
      if (!['spot','perpetual','rwa'].includes(raw)) return;
      type = raw;
      document.querySelectorAll('[data-market-type]').forEach(b => b.classList.toggle('active', b === button));
      render();
    }));
    const favTab = document.createElement('button');
    favTab.type = 'button'; favTab.className = 'tab'; favTab.dataset.marketType = 'favorites'; favTab.dataset.i18n = 'market_favorites'; favTab.textContent = 'Favorites';
    document.querySelector('.market-category-tabs')?.appendChild(favTab);
    favTab.addEventListener('click', () => { type = 'favorites'; document.querySelectorAll('[data-market-type]').forEach(b => b.classList.toggle('active', b === favTab)); render(); });
    A.el('market-search')?.addEventListener('input', event => { marketFilter = event.target.value.trim(); render(); });
    document.querySelectorAll('[data-market-filter]').forEach(button => button.addEventListener('click', () => {
      sortMode = button.dataset.marketFilter;
      document.querySelectorAll('[data-market-filter]').forEach(b => b.classList.toggle('active', b === button));
      render();
    }));
    A.el('market-list')?.addEventListener('click', event => {
      const favorite = event.target.closest('[data-favorite-toggle]');
      if (favorite) {
        event.stopPropagation();
        const symbol = favorite.dataset.favoriteToggle;
        if (favorites.has(symbol)) favorites.delete(symbol); else favorites.add(symbol);
        localStorage.setItem('apex.market.favorites', JSON.stringify([...favorites]));
        render(); return;
      }
      const row = event.target.closest('[data-symbol]');
      if (!row) return;
      if (type === 'rwa') { window.open('https://www.kraken.com/xstocks', '_blank', 'noopener'); return; }
      if (type === 'perpetual') return;
      A.state.selected = pairName(row.dataset.symbol);
      A.setTab?.('trade');
      history.replaceState(null, '', '#trade');
      A.updateTradeMarket?.();
    });
    A.el('hot-markets')?.addEventListener('click', event => {
      const row = event.target.closest('[data-symbol]'); if (!row) return;
      A.state.selected = pairName(row.dataset.symbol); A.setTab?.('trade'); history.replaceState(null,'','#trade'); A.updateTradeMarket?.();
    });
    loadMarkets();
    window.setInterval(loadMarkets, 30000);
  });
})();
 + fmt(m.price,m.price<1?6:2) + '</strong><span class="' + (m.change<0?'down':'up') + '">' + (m.change>0?'+':'') + m.change.toFixed(2) + '%</span></div>').join('') +
      '<p class="fine-print">Source: Binance public spot ticker · ' + new Date().toLocaleString() + '</p>';
  };

  async function loadMarkets() {
    if (busy) return;
    busy = true;
    const connection = A.el('connection');
    try {
      const response = await fetch('https://api.binance.com/api/v3/ticker/24hr', {cache:'no-store', signal:AbortSignal.timeout(10000)});
      if (!response.ok) throw new Error(`Market feed returned ${response.status}`);
      const tickers = await response.json();
      const preferred = new Map(BASES.map((base,index) => [`${base}USDT`, index]));
      const liquid = tickers.filter(t => t.symbol.endsWith('USDT') && Number(t.lastPrice) > 0 && Number(t.quoteVolume) > 100000)
        .sort((a,b) => (preferred.has(a.symbol) ? -100000 + preferred.get(a.symbol) : 0) - (preferred.has(b.symbol) ? -100000 + preferred.get(b.symbol) : 0) || Number(b.quoteVolume)-Number(a.quoteVolume))
        .slice(0,100)
        .map(t => ({symbol:t.symbol,price:Number(t.lastPrice),change:Number(t.priceChangePercent)||0,volume:Number(t.quoteVolume)||0}));
      markets = liquid;
      A.state.markets = markets;
      A.updatePortfolioValue?.();
      if (connection) { connection.textContent = 'Live · Binance'; connection.classList.add('live'); }
      render();
      if (!markets.some(m => m.symbol === String(A.state.selected || '').replace('/',''))) A.state.selected = 'BTC/USDT';
      const current = markets.find(m => m.symbol === String(A.state.selected || '').replace('/',''));
      if (current && A.el('trade-last')) A.el('trade-last').textContent = A.format ? A.format(current.price,current.price<1?8:2) : fmt(current.price, current.price<1?8:2);
      if (document.querySelector('[data-view="trade"].active')) A.updateTradeMarket?.();
    } catch (error) {
      console.info('Market feed unavailable', error.message);
      if (connection) { connection.textContent = document.documentElement.lang === 'zh-CN' ? '行情源暂时中断 · 正在重试' : 'Market feed unavailable · retrying'; connection.classList.remove('live'); }
      if (!markets.length) {
        const message = document.documentElement.lang === 'zh-CN' ? '公开行情暂时无法连接，正在自动重试。' : 'Live market quotes are temporarily unavailable. Retrying automatically.';
        const list = A.el('market-list'); if (list) list.innerHTML = `<tr><td colspan="4" class="empty">${message}</td></tr>`;
        const hot = A.el('hot-markets'); if (hot) hot.innerHTML = `<tr><td colspan="4" class="empty">${message}</td></tr>`;
      }
    } finally { busy = false; }
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (!setupMarketMarkup()) return;
    const tabs = document.querySelectorAll('[data-market-type]');
    tabs.forEach(button => button.addEventListener('click', () => {
      const raw = button.dataset.marketType;
      if (!['spot','perpetual','rwa'].includes(raw)) return;
      type = raw;
      document.querySelectorAll('[data-market-type]').forEach(b => b.classList.toggle('active', b === button));
      render();
    }));
    const favTab = document.createElement('button');
    favTab.type = 'button'; favTab.className = 'tab'; favTab.dataset.marketType = 'favorites'; favTab.textContent = 'Favorites';
    document.querySelector('.market-category-tabs')?.appendChild(favTab);
    favTab.addEventListener('click', () => { type = 'favorites'; document.querySelectorAll('[data-market-type]').forEach(b => b.classList.toggle('active', b === favTab)); render(); });
    A.el('market-search')?.addEventListener('input', event => { marketFilter = event.target.value.trim(); render(); });
    document.querySelectorAll('[data-market-filter]').forEach(button => button.addEventListener('click', () => {
      sortMode = button.dataset.marketFilter;
      document.querySelectorAll('[data-market-filter]').forEach(b => b.classList.toggle('active', b === button));
      render();
    }));
    A.el('market-list')?.addEventListener('click', event => {
      const favorite = event.target.closest('[data-favorite-toggle]');
      if (favorite) {
        event.stopPropagation();
        const symbol = favorite.dataset.favoriteToggle;
        if (favorites.has(symbol)) favorites.delete(symbol); else favorites.add(symbol);
        localStorage.setItem('apex.market.favorites', JSON.stringify([...favorites]));
        render(); return;
      }
      const row = event.target.closest('[data-symbol]');
      if (!row) return;
      if (type === 'rwa') { window.open('https://www.kraken.com/xstocks', '_blank', 'noopener'); return; }
      if (type === 'perpetual') return;
      A.state.selected = pairName(row.dataset.symbol);
      A.setTab?.('trade');
      history.replaceState(null, '', '#trade');
      A.updateTradeMarket?.();
    });
    A.el('hot-markets')?.addEventListener('click', event => {
      const row = event.target.closest('[data-symbol]'); if (!row) return;
      A.state.selected = pairName(row.dataset.symbol); A.setTab?.('trade'); history.replaceState(null,'','#trade'); A.updateTradeMarket?.();
    });
    loadMarkets();
    window.setInterval(loadMarkets, 30000);
  });
})();
