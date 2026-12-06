(() => {
  const A = window.APEX;
  if (!A) return;

  const BASES = ['BTC','ETH','SOL','BNB','XRP','DOGE','ADA','AVAX','LINK','DOT','TON','TRX','LTC','BCH','SUI','NEAR','APT','UNI','ICP','ETC','FIL','ARB','OP','INJ','TIA','SEI','ATOM','AAVE','MKR','PEPE','SHIB','WIF','FET','RENDER','JUP','POL','XLM','HBAR','VET','ALGO'];
  const WATCH = { perpetual: [], rwa: [], favorites: [] };
  const FALLBACK_SPOT = BASES.map(base => ({symbol:base+'USDT',price:null,change:null,volume:null,fallback:true}));
  const FALLBACK_FUTURES = ['BTC','ETH','SOL','BNB','XRP','DOGE','ADA','AVAX','LINK','TRX'].map(base => ({symbol:base+'USDT',price:null,change:null,volume:null,fallback:true}));
  let perpetualMarkets = [...FALLBACK_FUTURES];
  const EQUITY_REFERENCES = [
    { ticker:'NVDA', name:'NVIDIA', exchange:'NASDAQ' }, { ticker:'TSLA', name:'Tesla', exchange:'NASDAQ' },
    { ticker:'AAPL', name:'Apple', exchange:'NASDAQ' }, { ticker:'MSFT', name:'Microsoft', exchange:'NASDAQ' },
    { ticker:'AMZN', name:'Amazon', exchange:'NASDAQ' }, { ticker:'GOOGL', name:'Alphabet', exchange:'NASDAQ' },
    { ticker:'META', name:'Meta Platforms', exchange:'NASDAQ' }, { ticker:'AMD', name:'Advanced Micro Devices', exchange:'NASDAQ' },
    { ticker:'TSM', name:'Taiwan Semiconductor', exchange:'NYSE' }, { ticker:'COIN', name:'Coinbase', exchange:'NASDAQ' },
    { ticker:'MSTR', name:'Strategy', exchange:'NASDAQ' }, { ticker:'SPY', name:'S&P 500 ETF', exchange:'AMEX' },
    { ticker:'QQQ', name:'Nasdaq-100 ETF', exchange:'NASDAQ' }, { ticker:'DIA', name:'Dow Jones ETF', exchange:'AMEX' },
    { ticker:'IWM', name:'Russell 2000 ETF', exchange:'AMEX' }
  ];
  const MACRO_REFERENCES = [
    { symbol:'XAUUSD', name:'Gold', category:'Metals', tradingview:'OANDA:XAUUSD' },
    { symbol:'XAGUSD', name:'Silver', category:'Metals', tradingview:'OANDA:XAGUSD' },
    { symbol:'USOIL', name:'WTI Crude Oil', category:'Energy', tradingview:'TVC:USOIL' },
    { symbol:'UKOIL', name:'Brent Crude Oil', category:'Energy', tradingview:'TVC:UKOIL' },
    { symbol:'EURUSD', name:'EUR / USD', category:'FX', tradingview:'FX:EURUSD' },
    { symbol:'GBPUSD', name:'GBP / USD', category:'FX', tradingview:'FX:GBPUSD' },
    { symbol:'USDJPY', name:'USD / JPY', category:'FX', tradingview:'FX:USDJPY' },
    { symbol:'USDCNH', name:'USD / CNH', category:'FX', tradingview:'FX:USDCNH' }
  ];
  let macroMarkets = MACRO_REFERENCES.map(item => ({...item, price:null, changePercent:null, currency:'USD', referenceTicker:true}));
  const TRADEABLE = new Set(['BTCUSDT','ETHUSDT','SOLUSDT','TONUSDT']);
  const RWA_REFERENCES = EQUITY_REFERENCES.map(item => ({ symbol:item.ticker, ticker:item.ticker, name:item.name, exchange:item.exchange }));
  let rwaMarkets = RWA_REFERENCES.map(item => ({ ...item, price: null, changePercent: null, currency: 'USD' }));
  const PALETTE = {
    BTC:['#f7931a','₿'], ETH:['#627eea','◆'], BNB:['#f3ba2f','◆'], SOL:['#14c8a8','≋'],
    XRP:['#3979ed','X'], TON:['#08a8e8','TON'], DOGE:['#c58a09','Ð'], ADA:['#3468d4','₳'],
    AVAX:['#e84142','▲'], LINK:['#2a5ada','⬡'], DOT:['#e6007a','●'], TRX:['#e84142','△'],
    LTC:['#345d9d','Ł'], BCH:['#8dc351','₿'], SUI:['#5daeff','◆'], NEAR:['#70c7ba','N'],
    APT:['#38bdf8','A'], UNI:['#ff007a','🦄'], SHIB:['#f18d32','S'], PEPE:['#39a95b','P']
  };
  const fmt = (value, digits = 2) => Number(value || 0).toLocaleString('en-US', {maximumFractionDigits: digits});
  const pairName = symbol => symbol.endsWith('USDT') ? `${symbol.slice(0, -4)}/USDT` : symbol;
  const volumeLabel = value => {
    const n = Number(value || 0);
    if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
    if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
    if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
    return fmt(n, 0);
  };
  const badge = symbol => {
    const base = symbol.replace(/USDT$/, '');
    const [color, icon] = PALETTE[base] || ['#59718f', base.slice(0, 1) || '?'];
    return `<span class="apex-market-coin" style="--coin:${color}">${icon}</span>`;
  };

  function installStyle() {
    if (document.getElementById('apex-market-restored-style')) return;
    const style = document.createElement('style');
    style.id = 'apex-market-restored-style';
    style.textContent = `
      [data-view="markets"]{max-width:1180px;margin:0 auto;padding:20px 16px 100px;color:#f5f7fc}
      [data-view="markets"] .page-heading{display:flex;align-items:center;justify-content:space-between;gap:18px;margin:4px 0 18px}
      [data-view="markets"] .page-heading>div{min-width:0;flex:1}
      [data-view="markets"] .page-heading h1{font-size:26px;margin:2px 0}
      [data-view="markets"] .market-search-wrap{position:relative;display:block;flex:0 1 420px;width:min(100%,420px);min-width:220px;margin-left:auto}
      [data-view="markets"] #market-search{display:block;width:100%;max-width:none;height:44px;padding:0 14px 0 40px;border:1px solid #1d3858;border-radius:10px;background:#111e35;color:#f5f7fc;font-size:14px;box-shadow:inset 0 1px 0 #192a45}
      [data-view="markets"] .market-search-wrap:before{content:'⌕';position:absolute;left:13px;top:7px;color:#7386a3;font-size:25px;line-height:1;pointer-events:none}
      [data-view="markets"] .market-category-tabs{display:inline-flex;align-items:center;gap:3px;max-width:100%;overflow-x:auto;white-space:nowrap;margin:0 0 16px;padding:3px;border:1px solid #263b58;border-radius:999px;background:#0b1729;scrollbar-width:none}
      [data-view="markets"] .market-category-tabs::-webkit-scrollbar{display:none}
      [data-view="markets"] .market-category-tabs .tab{position:relative;flex:none;min-height:35px;border:0;border-radius:999px;background:transparent;padding:0 13px;color:#96a4ba;font-size:13px;font-weight:650;line-height:1}
      [data-view="markets"] .market-category-tabs .tab.active{color:#fff;background:linear-gradient(135deg,#1769b8,#194d8d);box-shadow:0 2px 8px #020a1680}
      [data-view="markets"] .market-filter-row{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;padding:4px;margin:0 0 18px;border:1px solid #1c304b;border-radius:15px;background:#101a2d}
      [data-view="markets"] .market-filter-row button{min-height:44px;border:0;border-radius:11px;background:transparent;color:#9aa8bf;font-weight:700;font-size:14px;white-space:nowrap}
      [data-view="markets"] .market-filter-row button.active{background:#2865e8;color:#fff;box-shadow:0 4px 14px #1653ce44}
      [data-view="markets"] .panel:has(#market-list){padding:12px 14px;border:1px solid #1b304b;border-radius:18px;background:#101a2d}
      [data-view="markets"] #market-list tr{height:68px}
      [data-view="markets"] #market-list td{border-bottom:1px solid #1b304b;padding:12px 9px;color:#f4f6fc;font-size:15px}
      [data-view="markets"] #market-list tr:last-child td{border-bottom:0}
      [data-view="markets"] #market-list td:nth-child(2){font-weight:750;font-variant-numeric:tabular-nums}
      [data-view="markets"] .market-table-heading{display:grid;grid-template-columns:minmax(0,1fr) 155px 112px;gap:12px;align-items:center;padding:11px 9px 13px;border-bottom:1px solid #1b304b;color:#8291aa;font-size:12px}
      [data-view="markets"] .market-table-heading span:nth-child(n+2){text-align:right}
      [data-view="markets"] .market-asset{display:flex;align-items:center;gap:10px;min-width:0}
      [data-view="markets"] .apex-market-coin{width:20px;height:20px;flex:none;border-radius:50%;display:grid;place-items:center;background:var(--coin);color:#fff;font-size:10px;line-height:1;font-weight:750;box-shadow:none}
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
      [data-view="markets"] .market-filter-row{display:flex;gap:7px;overflow-x:auto;white-space:nowrap;scrollbar-width:none;padding:3px 0 12px;border:0;background:transparent}
      [data-view="markets"] .market-filter-row::-webkit-scrollbar{display:none}
      [data-view="markets"] .market-filter-row button{flex:none;min-height:32px;padding:0 12px;border:1px solid #263b58;border-radius:999px;background:#101c30;color:#9eacc2;font-size:12px}
      [data-view="markets"] .market-filter-row button.active{background:#173e69;border-color:#397fca;color:#fff}
      [data-view="markets"] .market-favorites-note{margin:8px 4px 12px;padding:10px 12px;border:1px solid #254364;border-radius:10px;background:#102139;color:#9fc9ef;font-size:12px;line-height:1.5}
      [data-view="markets"] #market-list td.market-empty-state{display:table-cell!important;width:auto!important;padding:30px 16px!important;text-align:center!important;white-space:normal!important;color:#aab8cc!important;line-height:1.6;border:1px dashed #29415f!important;border-radius:12px;background:#0c1728;font-size:13px}
      [data-view="markets"] .market-empty-state span{display:block;margin-bottom:8px;color:#58b8ee;font-size:22px}
      [data-view="markets"] .market-empty-state strong{display:block;max-width:340px;margin:0 auto;font-weight:550;color:#b8c5d8}
      [data-view="markets"] .market-mobile-volume{display:none;color:#71819b;font-size:12px}
      @media(max-width:650px){[data-view="markets"]{padding:12px 14px 100px}[data-view="markets"] .page-heading{display:flex;flex-direction:column;align-items:stretch;gap:10px;margin-bottom:15px}[data-view="markets"] .page-heading>div{margin:0}[data-view="markets"] .page-heading h1{font-size:22px}[data-view="markets"] .market-search-wrap{width:100%;max-width:none;min-width:0;margin:0}[data-view="markets"] #market-search{height:42px;font-size:14px}[data-view="markets"] .market-category-tabs{display:flex;width:max-content;max-width:100%;gap:2px;margin:0 0 14px;padding:3px}[data-view="markets"] .market-category-tabs .tab{min-height:34px;padding:0 10px;font-size:12px}[data-view="markets"] .market-filter-row button{font-size:12px;min-height:42px}[data-view="markets"] .panel:has(#market-list){padding:8px 10px;border-radius:16px}[data-view="markets"] .market-table-heading{grid-template-columns:minmax(0,1fr) 100px 84px;padding:9px 5px 11px;font-size:11px;gap:5px}[data-view="markets"] #market-list tr{height:62px}[data-view="markets"] #market-list td{padding:10px 5px;font-size:13px}[data-view="markets"] .apex-market-coin{width:19px;height:19px;font-size:9px}[data-view="markets"] .market-asset{gap:8px}[data-view="markets"] .market-asset-copy strong{font-size:13px}[data-view="markets"] .market-asset-copy small{font-size:11px}[data-view="markets"] .market-change{min-width:69px;padding:7px 5px;border-radius:9px;font-size:12px}}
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
    
      /* Keep last price and 24h change legible on narrow phones without clipping. */
      @media(max-width:650px){
        [data-view="markets"] #market-list td:nth-child(2),
        [data-view="markets"] #market-list td:nth-child(3){font-size:clamp(10px,3.15vw,12px);letter-spacing:-.025em;font-variant-numeric:tabular-nums;padding-left:2px;padding-right:2px;white-space:nowrap;overflow:visible}
        [data-view="markets"] .market-table-heading span:nth-child(2),
        [data-view="markets"] .market-table-heading span:nth-child(3){font-size:10px;letter-spacing:-.02em}
        [data-view="markets"] .market-change{font-size:clamp(10px,3vw,11px);padding:6px 3px;min-width:0;white-space:nowrap}
      }
      @media(max-width:360px){
        [data-view="markets"] .market-table-heading{grid-template-columns:minmax(0,1fr) minmax(76px,28%) minmax(68px,25%)}
        [data-view="markets"] #market-list td:nth-child(2){font-size:10px}
        [data-view="markets"] #market-list td:nth-child(3){font-size:10px}
      }

      /* Compact mobile market columns: preserve price and 24h change at 320px. */
      @media(max-width:650px){
        [data-view="markets"] .market-table-heading{grid-template-columns:minmax(0,1fr) 88px 76px;gap:3px;padding-left:4px;padding-right:4px}
        [data-view="markets"] .table-scroll{overflow-x:hidden}
        [data-view="markets"] .table-scroll table{width:100%;min-width:0;table-layout:fixed}
        [data-view="markets"] #market-list td:first-child{width:auto;min-width:0}
        [data-view="markets"] #market-list td:nth-child(2){width:25%;font-size:clamp(10px,3.1vw,12px);padding-left:2px;padding-right:2px;white-space:nowrap;text-align:right;font-variant-numeric:tabular-nums}
        [data-view="markets"] #market-list td:nth-child(3){width:23%;font-size:clamp(10px,3vw,11px);padding-left:2px;padding-right:2px;white-space:nowrap;text-align:right}
        [data-view="markets"] #market-list td:nth-child(4){display:none}
        [data-view="markets"] .market-asset{min-width:0;gap:6px}
        [data-view="markets"] .market-asset-copy{min-width:0;overflow:hidden}
        [data-view="markets"] .market-asset-copy strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
        [data-view="markets"] .market-change{min-width:0;padding:5px 2px;font-size:clamp(9px,2.8vw,11px);letter-spacing:-.03em;white-space:nowrap}
      }
      @media(max-width:380px){
        [data-view="markets"] .market-table-heading{grid-template-columns:minmax(0,1fr) 78px 68px;gap:2px}
        [data-view="markets"] #market-list td:nth-child(2),[data-view="markets"] #market-list td:nth-child(3){font-size:10px}
      }
    `;
    document.head.appendChild(style);
  }

  function setupReferenceCharts() {
    const marketView = document.querySelector('[data-view="markets"]');
    const tabs = marketView?.querySelector('.market-category-tabs');
    if (marketView && tabs && !A.el('markets-tv-chart')) {
      tabs.insertAdjacentHTML('afterend', `
        <section class="panel apex-reference-chart-panel">
          <div class="panel-heading"><div><h2>Interactive market chart</h2><p class="muted">Select any listed instrument to load its TradingView chart</p></div></div>
          <div class="apex-chart-picks" id="market-chart-picks">
            <button type="button" data-tv-symbol="BINANCE:BTCUSDT">BTC/USDT</button>
            <button type="button" data-tv-symbol="BINANCE:ETHUSDT">ETH/USDT</button>
            <button type="button" data-tv-symbol="BINANCE:SOLUSDT">SOL/USDT</button>
            <button type="button" data-tv-symbol="BINANCE:BNBUSDT">BNB/USDT</button>
            <button type="button" data-tv-symbol="BINANCE:XRPUSDT">XRP/USDT</button>
          </div>
          <div id="markets-tv-chart" class="chart" aria-label="TradingView market chart"><div class="chart-loading">Choose a market to load its chart.</div></div>
          <p class="fine-print chart-disclaimer">TradingView public market reference. Exchange data availability and delay depend on TradingView and the relevant market provider.</p>
        </section>
        <section class="panel apex-reference-chart-panel">
          <h2>Metals, energy & FX references</h2>
          <div class="apex-chart-picks" id="macro-chart-picks">
            <button type="button" data-tv-symbol="OANDA:XAUUSD">Gold · XAU/USD</button>
            <button type="button" data-tv-symbol="OANDA:XAGUSD">Silver · XAG/USD</button>
            <button type="button" data-tv-symbol="TVC:USOIL">WTI · USOIL</button>
            <button type="button" data-tv-symbol="TVC:UKOIL">Brent · UKOIL</button>
            <button type="button" data-tv-symbol="FX:EURUSD">EUR/USD</button>
            <button type="button" data-tv-symbol="FX:GBPUSD">GBP/USD</button>
            <button type="button" data-tv-symbol="FX:USDJPY">USD/JPY</button>
            <button type="button" data-tv-symbol="FX:USDCNH">USD/CNH</button>
          </div>
        </section>`);
    }
    const rwaView = document.querySelector('[data-view="rwa"]');
    const products = rwaView?.querySelector('.rwa-products');
    if (rwaView && products && !A.el('rwa-tv-chart')) {
      const picks = EQUITY_REFERENCES.map(item => `<button type="button" data-tv-symbol="${item.exchange}:${item.ticker}">${item.ticker}</button>`).join('');
      products.insertAdjacentHTML('afterend', `
        <section class="panel apex-reference-chart-panel">
          <div class="panel-heading"><div><h2>Global equities & index references</h2><p class="muted">15 public market instruments · chart only</p></div></div>
          <div class="apex-chart-picks" id="rwa-chart-picks">${picks}</div>
          <div id="rwa-tv-chart" class="chart" aria-label="TradingView equity reference chart"><div class="chart-loading">Choose a stock or index to load its chart.</div></div>
          <p class="fine-print chart-disclaimer">Informational public-market references only. These symbols are not APEX-issued securities, tokenized products, or APEX orderable instruments.</p>
        </section>`);
    }
    if (!document.getElementById('apex-reference-chart-style')) {
      const style=document.createElement('style');style.id='apex-reference-chart-style';
      style.textContent='.apex-reference-chart-panel{margin:14px 0;padding:14px}.apex-chart-picks{display:flex;flex-wrap:wrap;gap:7px;margin:10px 0 12px}.apex-chart-picks button{border:1px solid #29415f;border-radius:8px;background:#14233a;color:#dbe8f8;padding:8px 10px;font-size:12px}.apex-chart-picks button.active{border-color:#4b9bea;color:#fff;background:#17395d}.apex-reference-chart-panel .chart{height:390px}@media(max-width:600px){.apex-reference-chart-panel{padding:10px}.apex-reference-chart-panel .chart{height:340px}}';
      document.head.appendChild(style);
    }
  }


  function installRwaAiStyle() {
    if (document.getElementById('apex-rwa-ai-style')) return;
    const style = document.createElement('style');
    style.id = 'apex-rwa-ai-style';
    style.textContent = `
      [data-view="markets"]{padding-top:8px!important}
      [data-view="markets"] .page-heading{margin:0 0 8px!important;gap:10px}
      [data-view="markets"] .page-heading h1{font-size:23px}
      [data-view="markets"] .market-pulse{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:8px 0 10px}
      [data-view="markets"] .market-pulse-card{min-width:0;padding:10px 11px;border:1px solid #203753;border-radius:12px;background:linear-gradient(145deg,#12223a,#0e192b);cursor:pointer;text-align:left;color:#eaf1fc}
      [data-view="markets"] .market-pulse-card small{display:block;color:#8da1bc;font-size:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      [data-view="markets"] .market-pulse-card strong{display:block;margin:5px 0 3px;font-size:14px;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      [data-view="markets"] .market-pulse-card em{font-size:11px;font-style:normal;font-weight:750}
      [data-view="markets"] .market-pulse-card em.up,[data-view="rwa"] .rwa-asset-card em.up,[data-view="rwa"] .ai-token-card em.up{color:#10b981}
      [data-view="markets"] .market-pulse-card em.down,[data-view="rwa"] .rwa-asset-card em.down,[data-view="rwa"] .ai-token-card em.down{color:#fb7185}
      [data-view="markets"] .market-pulse-card em.pending,[data-view="rwa"] .rwa-asset-card em.pending,[data-view="rwa"] .ai-token-card em.pending{color:#8192aa}
      [data-view="markets"] .market-category-tabs{margin-top:0!important}
      [data-view="rwa"]{padding-top:14px}
      [data-view="rwa"] .rwa-ai-tabs{display:flex;gap:6px;overflow:auto;white-space:nowrap;padding:4px;margin:10px 0 14px;border:1px solid #243955;border-radius:13px;background:#0d192b;scrollbar-width:none}
      [data-view="rwa"] .rwa-ai-tabs button{flex:1;min-height:38px;padding:0 12px;border:0;border-radius:9px;background:transparent;color:#91a3bc;font-size:12px;font-weight:750}
      [data-view="rwa"] .rwa-ai-tabs button.active{background:#1d6ff2;color:#fff}
      [data-view="rwa"] .rwa-ai-panel{display:none}
      [data-view="rwa"] .rwa-ai-panel.active{display:block}
      [data-view="rwa"] .rwa-ai-section-head{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:8px 2px 12px}
      [data-view="rwa"] .rwa-ai-section-head h2{font-size:17px;margin:3px 0}
      [data-view="rwa"] .rwa-data-status{font-size:10px;color:#91a3bc;border:1px solid #2a405d;border-radius:20px;padding:5px 8px;white-space:nowrap}
      [data-view="rwa"] .rwa-asset-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
      [data-view="rwa"] .rwa-asset-card,[data-view="rwa"] .ai-token-card{min-width:0;padding:12px;border:1px solid #20344f;border-radius:13px;background:linear-gradient(145deg,#111f34,#0d1728)}
      [data-view="rwa"] .rwa-asset-card>div{display:flex;align-items:center;justify-content:space-between;gap:6px}
      [data-view="rwa"] .rwa-asset-card b,[data-view="rwa"] .ai-token-card b{font-size:13px;color:#f2f6fc}
      [data-view="rwa"] .rwa-asset-card span{font-size:10px;color:#879bb5;text-align:right}
      [data-view="rwa"] .rwa-asset-card strong,[data-view="rwa"] .ai-token-card strong{display:block;margin:11px 0 3px;font-size:17px;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
      [data-view="rwa"] .rwa-asset-card em,[data-view="rwa"] .ai-token-card em{display:block;min-height:16px;font-size:11px;font-style:normal;font-weight:750}
      [data-view="rwa"] .rwa-asset-card button,[data-view="rwa"] .ai-strategy-card button{width:100%;margin-top:10px;padding:8px 9px;border:1px solid #2d5f9b;border-radius:8px;background:#142f50;color:#cce4ff;font-size:11px;font-weight:750}
      [data-view="rwa"] .rwa-chart-wrap{margin-top:14px;padding:12px;border:1px solid #20344f;border-radius:13px;background:#0e192b}
      [data-view="rwa"] #rwa-tv-chart{height:340px}
      [data-view="rwa"] .ai-token-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
      [data-view="rwa"] .ai-token-card:last-child{grid-column:1/-1}
      [data-view="rwa"] .strategy-heading{margin-top:22px}
      [data-view="rwa"] .ai-strategy-grid{display:grid;grid-template-columns:1fr;gap:10px}
      [data-view="rwa"] .ai-strategy-card{padding:14px;border:1px solid #243954;border-radius:13px;background:linear-gradient(145deg,#14233a,#0d1728)}
      [data-view="rwa"] .ai-strategy-icon{display:grid;place-items:center;width:32px;height:32px;border-radius:9px;background:#173c68;color:#8cc8ff;font-size:18px}
      [data-view="rwa"] .ai-strategy-card h3{margin:10px 0 6px;font-size:14px;color:#f2f6fc}
      [data-view="rwa"] .ai-strategy-card p{margin:0 0 9px;color:#a7b7cc;font-size:12px;line-height:1.6}
      [data-view="rwa"] .ai-strategy-card small{display:block;color:#7f96b2;font-size:11px;line-height:1.55}
      [data-view="rwa"] .rwa-risk-note,[data-view="rwa"] .rwa-bottom-disclaimer{margin:13px 2px 4px;color:#778ba5;font-size:10px;line-height:1.55}
      [data-view="rwa"] .rwa-bottom-disclaimer{padding-top:10px;border-top:1px solid #1b2d44}
      @media(min-width:700px){[data-view="rwa"] .rwa-asset-grid{grid-template-columns:repeat(4,minmax(0,1fr))}[data-view="rwa"] .ai-token-grid{grid-template-columns:repeat(5,minmax(0,1fr))}[data-view="rwa"] .ai-token-card:last-child{grid-column:auto}[data-view="rwa"] .ai-strategy-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
      @media(max-width:420px){[data-view="markets"] .market-pulse{gap:5px}[data-view="markets"] .market-pulse-card{padding:9px 7px}[data-view="markets"] .market-pulse-card strong{font-size:12px}[data-view="markets"] .market-pulse-card small{font-size:9px}[data-view="rwa"] .rwa-asset-card{padding:10px}[data-view="rwa"] .rwa-asset-card strong{font-size:15px}}
    `;
    document.head.appendChild(style);
  }

  function pulseMarkup() {
    return '<div class="market-pulse" aria-label="Market Pulse">'
      + '<button type="button" class="market-pulse-card" data-tv-symbol="BINANCE:BTCUSDT"><small>BTC/USDT · Bitcoin</small><strong data-pulse-price="BTCUSDT">—</strong><em class="pending" data-pulse-change="BTCUSDT">等待报价</em></button>'
      + '<button type="button" class="market-pulse-card" data-tv-symbol="OANDA:XAUUSD"><small>XAU/USD · 黄金 Gold</small><strong data-pulse-price="XAUUSD">—</strong><em class="pending" data-pulse-change="XAUUSD">等待报价</em></button>'
      + '<button type="button" class="market-pulse-card" data-tv-symbol="NASDAQ:NVDA"><small>NVDA · 英伟达</small><strong data-pulse-price="NVDA">—</strong><em class="pending" data-pulse-change="NVDA">等待报价</em></button>'
      + '</div>';
  }

  const money = (value, currency) => Number(value) > 0
    ? (currency === 'USDT' ? '
    const view = document.querySelector('[data-view="markets"]');
    const search = A.el('market-search');
    const list = A.el('market-list');
    if (!view || !search || !list) return false;
    installStyle();
    installRwaAiStyle();
    setupRwaAiTabs();
    observeRwaAiLanguage();
    const heading = search.closest('.page-heading');
    if (heading && !heading.querySelector('.market-search-wrap')) {
      const wrap = document.createElement('label');
      wrap.className = 'market-search-wrap';
      wrap.appendChild(search);
      heading.appendChild(wrap);
    }
    if (!view.querySelector('.market-pulse')) heading.insertAdjacentHTML('afterend', pulseMarkup());
    const tabs = view.querySelector('.market-category-tabs');
    if (tabs) {
      const keep = ['spot','perpetual','rwa','macro','favorites'];
      const labels = {spot:'现货 Spot',perpetual:'永续合约 Perpetual',rwa:'股票 / RWA',macro:'金属 · 能源 · 外汇',favorites:'自选 Favorites'};
      tabs.querySelectorAll('[data-market-type]').forEach(button => {
        const type = button.dataset.marketType;
        if (!keep.includes(type)) { button.hidden = true; return; }
        button.textContent = labels[type] || type;
      });
    }
    const panel = list.closest('.panel');
    if (panel && !panel.querySelector('.market-filter-row')) {
      const filters = document.createElement('div');
      filters.className = 'market-filter-row';
      filters.innerHTML = '<button type="button" class="active" data-market-filter="all">全部</button><button type="button" data-market-filter="majors">主流币</button><button type="button" data-market-filter="gainers">热门涨幅</button><button type="button" data-market-filter="ai">AI 算力</button><button type="button" data-market-filter="meme">Meme</button><button type="button" data-market-filter="tradfi">美股 &amp; 黄金</button>';
      const table = panel.querySelector('.table-scroll');
      panel.insertBefore(filters, table);
      const tableHead = panel.querySelector('thead');
      if (tableHead) tableHead.innerHTML = '<tr><th>Pair / 24h Vol</th><th class="right">Last Price</th><th class="right">24h Chg%</th><th></th></tr>';
      if (!panel.querySelector('.market-table-heading')) {
        const header = document.createElement('div');
        header.className = 'market-table-heading';
        header.innerHTML = '<span>Pair / 24h Vol</span><span>Last Price</span><span>24h Chg%</span>';
        table?.before(header);
      }
      const note = panel.querySelector('.fine-print');
      if (note) note.classList.add('market-static-note');
    }
    setupReferenceCharts();
    const listPanel = list.closest('.panel');
    if (listPanel) view.querySelectorAll('.apex-reference-chart-panel').forEach(chartPanel => listPanel.after(chartPanel));
    return true;
  }

  let marketFilter = '';
  let sortMode = 'all';
  let markets = [...FALLBACK_SPOT];
  let type = 'spot';
  let busy = false;
  const DEFAULT_FAVORITES = ['BTCUSDT','ETHUSDT','SOLUSDT','BNBUSDT','XAUUSD','NVDA','TSLA','AAPL'];
  let savedFavorites = null;
  try { savedFavorites = localStorage.getItem('apex.market.favorites'); } catch {}
  let parsedFavorites = DEFAULT_FAVORITES;
  if (savedFavorites !== null) {
    try { const parsed = JSON.parse(savedFavorites); if (Array.isArray(parsed)) parsedFavorites = parsed.filter(value => typeof value === 'string'); } catch { parsedFavorites = DEFAULT_FAVORITES; }
  }
  const favorites = new Set(parsedFavorites);
  let favoritesAreDefault = savedFavorites === null;

  function marketRow(market, isStatic = false) {
    const symbol = market.symbol;
    const base = symbol.replace(/USDT$/, '');
    const rawChange = market.changePercent ?? market.change;
    const hasChange = rawChange !== null && rawChange !== undefined && Number.isFinite(Number(rawChange));
    const change = hasChange ? Number(rawChange) : 0;
    const hasReferenceQuote = Boolean(market.referenceTicker && Number(market.price) > 0);
    const hasPrice = Number.isFinite(Number(market.price)) && Number(market.price) > 0;
    const price = hasPrice ? fmt(market.price, Number(market.price) < 1 ? 6 : 2) : '—';
    const vol = isStatic
      ? `Vol ${volumeLabel(market.volume)} · ${market.name || base} · ${market.currency || 'USD'} reference`
      : `Vol ${volumeLabel(market.volume)} · ${type === 'perpetual' ? 'Public futures reference · no execution' : (TRADEABLE.has(symbol) ? 'Spot order entry' : 'Quote only')}`;
    const fav = favorites.has(symbol);
    const changeCell = hasChange
      ? `<span class="market-change ${change < 0 ? 'down' : ''}">${change > 0 ? '+' : ''}${change.toFixed(2)}%</span>`
      : '<span class="market-static-note">Quote pending</span>';
    return `<tr data-symbol="${symbol}" class="market-row"><td><div class="market-asset">${badge(symbol)}<span class="market-asset-copy"><strong>${pairName(symbol)}</strong><small>${vol}</small></span></div></td><td class="right">${price}</td><td class="right">${changeCell}</td><td class="right"><button type="button" class="market-fav ${fav ? 'active' : ''}" data-favorite-toggle="${symbol}" aria-label="${fav ? 'Remove from' : 'Add to'} favorites">${fav ? '★' : '☆'}</button></td></tr>`;
  }

  function render() {
    const tbody = A.el('market-list');
    if (!tbody) return;
    const query = marketFilter.toLowerCase();
    let rows = [];
    if (type === 'spot') {
      rows = markets.filter(m => !query || pairName(m.symbol).toLowerCase().includes(query));
      const baseOf = item => item.symbol.replace(/USDT$/,'');
      if (sortMode === 'majors') rows = rows.filter(m => ['BTC','ETH','BNB','SOL','XRP','ADA','DOGE','TRX','AVAX','LINK'].includes(baseOf(m)));
      else if (sortMode === 'gainers') rows = rows.filter(m => m.change !== null && m.change !== undefined).sort((a,b) => b.change - a.change);
      else if (sortMode === 'ai') rows = rows.filter(m => ['FET','RENDER','TAO','NEAR','ICP','FIL','GRT','ARKM'].includes(baseOf(m)));
      else if (sortMode === 'meme') rows = rows.filter(m => ['DOGE','PEPE','SHIB','WIF','BONK','FLOKI'].includes(baseOf(m)));
      else if (sortMode === 'tradfi') rows = [...rwaMarkets,...macroMarkets.filter(m => ['XAUUSD','XAGUSD'].includes(m.symbol))];
      else if (sortMode === 'volume') rows.sort((a,b) => (b.volume||0) - (a.volume||0));
    } else if (type === 'favorites') {
      rows = [...markets, ...perpetualMarkets, ...rwaMarkets, ...macroMarkets.filter(item => ['XAUUSD','XAGUSD'].includes(item.symbol))].filter((m,index,all) => favorites.has(m.symbol) && all.findIndex(x => x.symbol === m.symbol) === index && (!query || [pairName(m.symbol),m.name,m.ticker].some(value => String(value || '').toLowerCase().includes(query))));
    } else if (type === 'perpetual') {
      rows = perpetualMarkets.filter(m => !query || pairName(m.symbol).toLowerCase().includes(query));
      if (sortMode === 'gainers') rows.sort((a,b) => b.change - a.change);
      else if (sortMode === 'volume') rows.sort((a,b) => b.volume - a.volume);
    } else if (type === 'rwa') {
      rows = [...rwaMarkets, ...macroMarkets.filter(item => ['XAUUSD','XAGUSD'].includes(item.symbol))].filter(item => [item.symbol, item.ticker, item.name].some(value => String(value).toLowerCase().includes(query)));
    } else {
      rows = macroMarkets.filter(item => [item.symbol, item.name, item.category].some(value => String(value).toLowerCase().includes(query)));
    }
    const count = viewCount(type === 'spot' ? rows.length : rows.length);
    document.querySelectorAll('[data-market-filter]').forEach(button => button.classList.toggle('active', button.dataset.marketFilter === sortMode));
    let favoritesNote = document.getElementById('market-favorites-note');
    if (type === 'favorites') {
      if (!favoritesNote) A.el('market-list')?.closest('.panel')?.querySelector('.table-scroll')?.insertAdjacentHTML('beforebegin','<p id="market-favorites-note" class="market-favorites-note">★ 当前为默认热门自选，点击星标可自定义收藏</p>');
      favoritesNote = document.getElementById('market-favorites-note');
      if (favoritesNote) favoritesNote.textContent = favoritesAreDefault ? '★ 当前为默认热门自选，点击星标可自定义收藏' : '★ Your selected favorites · tap ☆ on any market to add it';
    } else favoritesNote?.remove();
    const emptyMessage = type === 'favorites'
      ? 'Your Favorites list is empty. Tap ☆ beside any market to add it here.'
      : type === 'rwa' || type === 'macro'
        ? 'Public reference quotes are temporarily unavailable. Please try again shortly.'
        : type === 'perpetual'
          ? 'Public futures quotes are temporarily unavailable. Futures order execution is not connected.'
          : 'No matching spot markets. Check the symbol or clear your search.';
    const body = rows.length ? rows.map(m => marketRow(m, type === 'rwa' || type === 'macro' || (type === 'favorites' && (rwaMarkets.some(item => item.symbol === m.symbol) || macroMarkets.some(item => item.symbol === m.symbol))))).join('') : '<tr><td colspan="4" class="empty market-empty-state"><span>—</span><strong>' + emptyMessage + '</strong></td></tr>';
    tbody.innerHTML = body;
    const hot = A.el('hot-markets');
    if (hot && type === 'spot') hot.innerHTML = markets.slice(0,6).map(m => {
      const hasPrice = Number.isFinite(Number(m.price)) && Number(m.price) > 0;
      const hasChange = m.change !== null && m.change !== undefined && Number.isFinite(Number(m.change));
      const change = hasChange ? Number(m.change) : 0;
      return `<tr class="market-row" data-symbol="${m.symbol}"><td><div class="market-asset">${badge(m.symbol)}<strong>${pairName(m.symbol)}</strong></div></td><td class="right num">${hasPrice ? fmt(m.price,Number(m.price)<1?6:2) : '—'}</td><td class="right">${hasChange ? `<span class="market-change ${change<0?'down':''}">${change>0?'+':''}${change.toFixed(2)}%</span>` : '<span class="market-static-note">Quote pending</span>'}</td><td class="right">${volumeLabel(m.volume)}</td></tr>`;
    }).join('');
  }
  function viewCount(value) { return value; }

  // Primary low-latency public ticker streams; REST polling remains as a fallback.
  let spotSocket = null;
  let futuresSocket = null;
  let spotReconnect = 0;
  let futuresReconnect = 0;
  function startTickerSocket(kind) {
    const isFutures = kind === 'futures';
    const current = isFutures ? futuresSocket : spotSocket;
    if (current && (current.readyState === WebSocket.OPEN || current.readyState === WebSocket.CONNECTING)) return;
    const endpoint = isFutures
      ? 'wss://fstream.binance.com/ws/!ticker@arr'
      : 'wss://stream.binance.com:9443/ws/!ticker@arr';
    let socket;
    try { socket = new WebSocket(endpoint); } catch { return; }
    if (isFutures) futuresSocket = socket; else spotSocket = socket;
    socket.onmessage = event => {
      let tickers;
      try { tickers = JSON.parse(event.data); } catch { return; }
      if (!Array.isArray(tickers)) return;
      const rows = tickers.filter(t => typeof t.s === 'string' && t.s.endsWith('USDT') && Number(t.c) > 0 && Number(t.q) > 100000)
        .map(t => ({ symbol:t.s, price:Number(t.c), change:Number(t.P)||0, volume:Number(t.q)||0 }));
      if (isFutures) {
        perpetualMarkets = rows.sort((a,b) => b.volume-a.volume).slice(0,150)
          .map(item => ({...item, source:'Binance USD-M public futures WebSocket ticker'}));
        A.state.futuresMarkets = perpetualMarkets;
      } else {
        const preferred = new Map(BASES.map((base,index) => [base+'USDT',index]));
        markets = rows.sort((a,b) => (preferred.has(a.symbol) ? -100000+preferred.get(a.symbol) : 0) - (preferred.has(b.symbol) ? -100000+preferred.get(b.symbol) : 0) || b.volume-a.volume).slice(0,100);
        A.state.markets = markets;
        A.updatePortfolioValue?.();
        const connection = A.el('connection');
        if (connection) { connection.textContent = 'Live · Binance WebSocket'; connection.classList.add('live'); }
        const current = markets.find(m => m.symbol === String(A.state.selected || '').replace('/',''));
        if (current && A.el('trade-last')) A.el('trade-last').textContent = A.format ? A.format(current.price,current.price<1?8:2) : fmt(current.price,current.price<1?8:2);
        if (document.querySelector('[data-view="trade"].active')) A.updateTradeMarket?.();
      }
      if ((isFutures && type === 'perpetual') || (!isFutures && type !== 'perpetual' && type !== 'rwa')) render();
    };
    socket.onclose = () => {
      if (isFutures) { if (futuresSocket === socket) futuresSocket = null; futuresReconnect = window.setTimeout(() => startTickerSocket('futures'),5000); }
      else { if (spotSocket === socket) spotSocket = null; spotReconnect = window.setTimeout(() => startTickerSocket('spot'),5000); }
    };
    socket.onerror = () => { try { socket.close(); } catch {} };
  }

  async function loadFuturesMarkets() {
    try {
      const response = await fetch('https://fapi.binance.com/fapi/v1/ticker/24hr', { cache:'no-store', signal:AbortSignal.timeout(10000) });
      if (!response.ok) throw new Error(`Futures feed returned ${response.status}`);
      const tickers = await response.json();
      perpetualMarkets = tickers
        .filter(t => t.symbol.endsWith('USDT') && Number(t.lastPrice) > 0 && Number(t.quoteVolume) > 100000)
        .sort((a,b) => Number(b.quoteVolume) - Number(a.quoteVolume))
        .slice(0,100)
        .map(t => ({ symbol:t.symbol, price:Number(t.lastPrice), change:Number(t.priceChangePercent)||0, volume:Number(t.quoteVolume)||0, source:'Binance USD-M public futures ticker' }));
      A.state.futuresMarkets = perpetualMarkets;
      if (type === 'perpetual') render();
    } catch (error) {
      console.info('Futures public feed unavailable', error.message);
      if (type === 'perpetual' && !perpetualMarkets.length) render();
    }
  }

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

  async function loadRwaMarkets() {
    try {
      const response = await fetch(`${A.API}/api/market-data/equities`, { cache: 'no-store', signal: AbortSignal.timeout(10000) });
      if (!response.ok) throw new Error(`Equity quote feed returned ${response.status}`);
      const data = await response.json();
      const quotes = new Map((data.quotes || []).map(item => [item.symbol, item]));
      rwaMarkets = RWA_REFERENCES.map(reference => {
        const quote = quotes.get(reference.ticker) || {};
        return { ...reference, ...quote, symbol: reference.symbol, referenceTicker: reference.ticker };
      });
      const cardMarkup = rwaMarkets.map(item => {
        const price = Number(item.price) > 0 ? `$${fmt(item.price, 2)} ${item.currency || 'USD'}` : 'Quote temporarily unavailable';
        const change = item.changePercent !== null && item.changePercent !== undefined && Number.isFinite(Number(item.changePercent))
          ? ` · ${Number(item.changePercent) > 0 ? '+' : ''}${Number(item.changePercent).toFixed(2)}%`
          : '';
        return `<article><b>${item.symbol}</b><span>${item.name} · ${item.ticker} · Public equity reference</span><strong>${price}${change}</strong><small>Yahoo Finance · Indicative, may be delayed · Not an APEX-issued or tradable token</small></article>`;
      }).join('');
      document.querySelectorAll('.rwa-products').forEach(cards => { cards.innerHTML = cardMarkup; });
      if (type === 'rwa') render();
    } catch (error) {
      console.info('RWA reference quotes unavailable', error.message);
      rwaMarkets = RWA_REFERENCES.map(item => ({ ...item, price:null, changePercent:null, volume:null, currency:'USD', referenceTicker:item.ticker }));
      if (type === 'rwa') render();
    }
  }

  async function loadMacroMarkets() {
    try {
      const response = await fetch(`${A.API}/api/market-data/macro`, { cache:'no-store', signal:AbortSignal.timeout(10000) });
      if (!response.ok) throw new Error(`Macro quote feed returned ${response.status}`);
      const data = await response.json();
      const quotes = new Map((data.quotes || []).map(item => [item.symbol, item]));
      macroMarkets = MACRO_REFERENCES.map(reference => ({
        ...reference, ...(quotes.get(reference.symbol) || {}), referenceTicker:true
      }));
      if (type === 'macro') render();
    } catch (error) {
      console.info('Macro reference quotes unavailable', error.message);
      if (type === 'macro' && !macroMarkets.some(item => Number(item.price) > 0)) render();
    }
  }
  A.refreshMacroMarkets = loadMacroMarkets;

  A.refreshRwaMarkets = loadRwaMarkets;

  function initMarkets() {
    if (window.__APEX_MARKETS_INITIALIZED__) return;
    if (!setupMarketMarkup()) return;
    window.__APEX_MARKETS_INITIALIZED__ = true;
    render(); // Synchronous local fallback render; no network request is awaited.
    const tabs = document.querySelectorAll('[data-market-type]');
    const activateMarketTab = button => {
      const raw = button.dataset.marketType;
      if (!['spot','perpetual','rwa','macro','favorites'].includes(raw)) return;
      type = raw;
      document.querySelectorAll('[data-market-type]').forEach(b => b.classList.toggle('active', b === button));
      render();
    };
    tabs.forEach(button => button.addEventListener('click', () => activateMarketTab(button)));
    let favTab = document.querySelector('[data-market-type="favorites"]');
    if (!favTab) {
      favTab = document.createElement('button');
      favTab.type = 'button'; favTab.className = 'tab'; favTab.dataset.marketType = 'favorites';
      document.querySelector('.market-category-tabs')?.appendChild(favTab);
    }
    favTab.textContent = '自选 Favorites';
    favTab.addEventListener('click', () => activateMarketTab(favTab));
    A.el('market-search')?.addEventListener('input', event => { marketFilter = event.target.value.trim(); render(); });
    document.querySelectorAll('[data-market-filter]').forEach(button => button.addEventListener('click', () => {
      sortMode = button.dataset.marketFilter;
      document.querySelectorAll('[data-market-filter]').forEach(b => b.classList.toggle('active', b === button));
      render();
    }));
    function openMarketDetail(symbol) {
      const spot = markets.find(item => item.symbol === symbol);
      const perpetual = perpetualMarkets.find(item => item.symbol === symbol);
      const rwa = rwaMarkets.find(item => item.symbol === symbol);
      const item = spot || perpetual || rwa || macroMarkets.find(m => m.symbol === symbol) || { symbol };
      const isRwa = Boolean(rwa);
      const macro = macroMarkets.find(item => item.symbol === symbol);
      const isMacro = Boolean(macro);
      const isPerpetual = type === 'perpetual';
      const canTrade = type === 'spot' && TRADEABLE.has(symbol);
      const label = isRwa || isMacro ? (item.name || item.ticker || symbol) : pairName(symbol);
      const priceValue = Number(item.price);
      const price = priceValue > 0
        ? (isRwa || isMacro ? fmt(priceValue, priceValue < 1 ? 6 : 2) + ' ' + (item.currency || 'USD') : fmt(priceValue, priceValue < 1 ? 8 : 2) + ' USDT')
        : 'Not available';
      const changeValue = Number(item.changePercent ?? item.change);
      const change = Number.isFinite(changeValue) ? (changeValue > 0 ? '+' : '') + changeValue.toFixed(2) + '%' : '—';
      const source = isRwa ? 'Public equity reference · indicative and may be delayed'
        : isMacro ? 'Metals, energy or FX public reference · indicative and may be delayed'
        : isPerpetual ? 'Binance USD-M perpetual public market data · no APEX derivatives execution'
        : canTrade ? 'Public spot quote · order entry available'
        : 'Public spot quote · this pair is currently quote-only';
      const action = canTrade
        ? '<button type="button" class="button primary full" data-market-open-trade="' + symbol + '">Open spot trading</button>'
        : '<button type="button" class="button quiet full" disabled>Reference only · no order execution</button>';
      const tvSymbol = isRwa ? item.exchange + ':' + item.ticker : isMacro ? item.tradingview : 'BINANCE:' + symbol + (isPerpetual ? '.P' : '');
      A.openPage('Market details', '<section class="page-intro"><p class="eyebrow">MARKET DETAILS</p><h2>' + label + '</h2><p class="muted">' + source + '</p></section><section class="panel"><div class="panel-heading"><h2>Latest reference price</h2><strong class="num">' + price + '</strong></div><div class="metric-grid"><article class="metric-card"><small>24h change</small><strong>' + change + '</strong></article><article class="metric-card"><small>Market</small><strong>' + (isRwa ? 'Equity reference' : isMacro ? item.category : isPerpetual ? 'Perpetual' : 'Spot') + '</strong></article></div><div id="market-detail-tv-chart" class="chart" aria-label="TradingView market reference chart"></div><p class="fine-print">' + (isRwa ? 'This symbol is an informational reference only. It does not represent an issued, authorized, backed or tradable APEX security.' : isMacro ? 'This is a public market reference. Prices may be delayed and do not constitute an APEX order or execution quote.' : isPerpetual ? 'Live public derivatives data only. No APEX futures order, leverage, liquidation or derivative position can be opened here.' : canTrade ? 'Review the selected pair and order details before submitting. Orders are handled only by the currently connected APEX order service.' : 'This pair has market information only. APEX order execution is not enabled for this symbol.') + '</p>' + action + '</section>');
      if (A.mountTradingViewChart) A.mountTradingViewChart(tvSymbol, '60', 'market-detail-tv-chart');
    }
    function handleMarketRow(row) {
      const symbol = row?.dataset.symbol;
      if (!symbol) return;
      if (type === 'spot' && TRADEABLE.has(symbol)) {
        A.state.selected = pairName(symbol);
        A.setTab?.('trade');
        history.replaceState(null, '', '#trade');
        A.updateTradeMarket?.();
        return;
      }
      openMarketDetail(symbol);
    }
    A.el('market-list')?.addEventListener('click', event => {
      const favorite = event.target.closest('[data-favorite-toggle]');
      if (favorite) {
        event.stopPropagation();
        const symbol = favorite.dataset.favoriteToggle;
        if (favorites.has(symbol)) favorites.delete(symbol); else favorites.add(symbol);
        favoritesAreDefault = false;
        localStorage.setItem('apex.market.favorites', JSON.stringify([...favorites]));
        render();
        return;
      }
      handleMarketRow(event.target.closest('[data-symbol]'));
    });
    A.el('hot-markets')?.addEventListener('click', event => {
      handleMarketRow(event.target.closest('[data-symbol]'));
    });
    document.addEventListener('click', event => {
      const action = event.target.closest('[data-market-open-trade]');
      if (!action) return;
      event.preventDefault();
      const symbol = action.dataset.marketOpenTrade;
      if (!TRADEABLE.has(symbol)) return;
      A.backPage?.();
      A.state.selected = pairName(symbol);
      A.setTab?.('trade');
      history.replaceState(null, '', '#trade');
      A.updateTradeMarket?.();
    }, true);
    refreshRwaAiQuotes();
    window.setInterval(refreshRwaAiQuotes, 60000);
    syncRwaAiLanguage();
    loadMarkets();
    loadFuturesMarkets();
    loadRwaMarkets();
    loadMacroMarkets();
    startTickerSocket('spot');
    startTickerSocket('futures');
    window.setInterval(loadMarkets, 30000);
    window.setInterval(loadFuturesMarkets, 30000);
    window.setInterval(loadRwaMarkets, 60000);
    window.setInterval(loadMacroMarkets, 60000);
    document.addEventListener('click', event => {
      const pick=event.target.closest('[data-tv-symbol]');
      if (!pick) return;
      const symbol=pick.dataset.tvSymbol;
      const targetId=pick.closest('#rwa-chart-picks,[data-view="rwa"]') ? 'rwa-tv-chart' : 'markets-tv-chart';
      document.querySelectorAll('.apex-chart-picks button').forEach(button=>button.classList.toggle('active',button===pick));
      if (A.mountTradingViewChart) {
        A.mountTradingViewChart(symbol,'60',targetId);
        const tradeSelect=A.el('trade-chart-symbol');
        if (tradeSelect && !Array.from(tradeSelect.options).some(option=>option.value===symbol)) {
          const option=document.createElement('option');option.value=symbol;option.textContent=symbol+' · Public reference';tradeSelect.add(option);
        }
        if (tradeSelect) tradeSelect.value=symbol;
        A.chartSymbol=symbol;
        A.mountTradingViewChart(symbol,'60','trade-chart');
      }
    });
    document.addEventListener('click', event => {
      const row=event.target.closest('#market-list tr[data-symbol]');
      if (!row || event.target.closest('[data-favorite-toggle]')) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const symbol=row.dataset.symbol;
      const equity=rwaMarkets.find(item=>item.symbol===symbol);
      const macro=macroMarkets.find(item=>item.symbol===symbol);
      const tvSymbol=equity ? equity.exchange+':'+equity.ticker : macro ? macro.tradingview : 'BINANCE:'+symbol+(type==='perpetual'?'.P':'');
      document.querySelectorAll('#market-chart-picks button').forEach(button=>button.classList.toggle('active',button.dataset.tvSymbol===tvSymbol));
      if (A.mountTradingViewChart) {
        A.mountTradingViewChart(tvSymbol,'60','markets-tv-chart');
        const tradeSelect=A.el('trade-chart-symbol');
        if (tradeSelect && !Array.from(tradeSelect.options).some(option=>option.value===tvSymbol)) {
          const option=document.createElement('option');option.value=tvSymbol;option.textContent=tvSymbol+' · Public reference';tradeSelect.add(option);
        }
        if (tradeSelect) tradeSelect.value=tvSymbol;
        A.chartSymbol=tvSymbol;
        A.mountTradingViewChart(tvSymbol,'60','trade-chart');
      }
    }, true);
  }
  // Deferred scripts run after parsing, so paint local fallback data immediately.
  try { initMarkets(); } catch (error) { console.error('APEX Markets initialization failed', error); }
  document.addEventListener('DOMContentLoaded', () => { try { initMarkets(); } catch (error) { console.error('APEX Markets initialization failed', error); } });
})();
 : '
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
      const keep = ['spot','perpetual','rwa','macro','favorites'];
      const labels = {spot:'现货 Spot',perpetual:'永续合约 Perpetual',rwa:'股票 / RWA',macro:'金属 · 能源 · 外汇',favorites:'自选 Favorites'};
      tabs.querySelectorAll('[data-market-type]').forEach(button => {
        const type = button.dataset.marketType;
        if (!keep.includes(type)) { button.hidden = true; return; }
        button.textContent = labels[type] || type;
      });
    }
    const panel = list.closest('.panel');
    if (panel && !panel.querySelector('.market-filter-row')) {
      const filters = document.createElement('div');
      filters.className = 'market-filter-row';
      filters.innerHTML = '<button type="button" class="active" data-market-filter="all">全部</button><button type="button" data-market-filter="majors">主流币</button><button type="button" data-market-filter="gainers">热门涨幅</button><button type="button" data-market-filter="ai">AI 算力</button><button type="button" data-market-filter="meme">Meme</button><button type="button" data-market-filter="tradfi">美股 &amp; 黄金</button>';
      const table = panel.querySelector('.table-scroll');
      panel.insertBefore(filters, table);
      const tableHead = panel.querySelector('thead');
      if (tableHead) tableHead.innerHTML = '<tr><th>Pair / 24h Vol</th><th class="right">Last Price</th><th class="right">24h Chg%</th><th></th></tr>';
      if (!panel.querySelector('.market-table-heading')) {
        const header = document.createElement('div');
        header.className = 'market-table-heading';
        header.innerHTML = '<span>Pair / 24h Vol</span><span>Last Price</span><span>24h Chg%</span>';
        table?.before(header);
      }
      const note = panel.querySelector('.fine-print');
      if (note) note.classList.add('market-static-note');
    }
    setupReferenceCharts();
    const listPanel = list.closest('.panel');
    if (listPanel) view.querySelectorAll('.apex-reference-chart-panel').forEach(chartPanel => listPanel.after(chartPanel));
    return true;
  }

  let marketFilter = '';
  let sortMode = 'all';
  let markets = [...FALLBACK_SPOT];
  let type = 'spot';
  let busy = false;
  const DEFAULT_FAVORITES = ['BTCUSDT','ETHUSDT','SOLUSDT','BNBUSDT','XAUUSD','NVDA','TSLA','AAPL'];
  let savedFavorites = null;
  try { savedFavorites = localStorage.getItem('apex.market.favorites'); } catch {}
  let parsedFavorites = DEFAULT_FAVORITES;
  if (savedFavorites !== null) {
    try { const parsed = JSON.parse(savedFavorites); if (Array.isArray(parsed)) parsedFavorites = parsed.filter(value => typeof value === 'string'); } catch { parsedFavorites = DEFAULT_FAVORITES; }
  }
  const favorites = new Set(parsedFavorites);
  let favoritesAreDefault = savedFavorites === null;

  function marketRow(market, isStatic = false) {
    const symbol = market.symbol;
    const base = symbol.replace(/USDT$/, '');
    const rawChange = market.changePercent ?? market.change;
    const hasChange = rawChange !== null && rawChange !== undefined && Number.isFinite(Number(rawChange));
    const change = hasChange ? Number(rawChange) : 0;
    const hasReferenceQuote = Boolean(market.referenceTicker && Number(market.price) > 0);
    const hasPrice = Number.isFinite(Number(market.price)) && Number(market.price) > 0;
    const price = hasPrice ? fmt(market.price, Number(market.price) < 1 ? 6 : 2) : '—';
    const vol = isStatic
      ? `Vol ${volumeLabel(market.volume)} · ${market.name || base} · ${market.currency || 'USD'} reference`
      : `Vol ${volumeLabel(market.volume)} · ${type === 'perpetual' ? 'Public futures reference · no execution' : (TRADEABLE.has(symbol) ? 'Spot order entry' : 'Quote only')}`;
    const fav = favorites.has(symbol);
    const changeCell = hasChange
      ? `<span class="market-change ${change < 0 ? 'down' : ''}">${change > 0 ? '+' : ''}${change.toFixed(2)}%</span>`
      : '<span class="market-static-note">Quote pending</span>';
    return `<tr data-symbol="${symbol}" class="market-row"><td><div class="market-asset">${badge(symbol)}<span class="market-asset-copy"><strong>${pairName(symbol)}</strong><small>${vol}</small></span></div></td><td class="right">${price}</td><td class="right">${changeCell}</td><td class="right"><button type="button" class="market-fav ${fav ? 'active' : ''}" data-favorite-toggle="${symbol}" aria-label="${fav ? 'Remove from' : 'Add to'} favorites">${fav ? '★' : '☆'}</button></td></tr>`;
  }

  function render() {
    const tbody = A.el('market-list');
    if (!tbody) return;
    const query = marketFilter.toLowerCase();
    let rows = [];
    if (type === 'spot') {
      rows = markets.filter(m => !query || pairName(m.symbol).toLowerCase().includes(query));
      const baseOf = item => item.symbol.replace(/USDT$/,'');
      if (sortMode === 'majors') rows = rows.filter(m => ['BTC','ETH','BNB','SOL','XRP','ADA','DOGE','TRX','AVAX','LINK'].includes(baseOf(m)));
      else if (sortMode === 'gainers') rows = rows.filter(m => m.change !== null && m.change !== undefined).sort((a,b) => b.change - a.change);
      else if (sortMode === 'ai') rows = rows.filter(m => ['FET','RENDER','TAO','NEAR','ICP','FIL','GRT','ARKM'].includes(baseOf(m)));
      else if (sortMode === 'meme') rows = rows.filter(m => ['DOGE','PEPE','SHIB','WIF','BONK','FLOKI'].includes(baseOf(m)));
      else if (sortMode === 'tradfi') rows = [...rwaMarkets,...macroMarkets.filter(m => ['XAUUSD','XAGUSD'].includes(m.symbol))];
      else if (sortMode === 'volume') rows.sort((a,b) => (b.volume||0) - (a.volume||0));
    } else if (type === 'favorites') {
      rows = [...markets, ...perpetualMarkets, ...rwaMarkets, ...macroMarkets.filter(item => ['XAUUSD','XAGUSD'].includes(item.symbol))].filter((m,index,all) => favorites.has(m.symbol) && all.findIndex(x => x.symbol === m.symbol) === index && (!query || [pairName(m.symbol),m.name,m.ticker].some(value => String(value || '').toLowerCase().includes(query))));
    } else if (type === 'perpetual') {
      rows = perpetualMarkets.filter(m => !query || pairName(m.symbol).toLowerCase().includes(query));
      if (sortMode === 'gainers') rows.sort((a,b) => b.change - a.change);
      else if (sortMode === 'volume') rows.sort((a,b) => b.volume - a.volume);
    } else if (type === 'rwa') {
      rows = [...rwaMarkets, ...macroMarkets.filter(item => ['XAUUSD','XAGUSD'].includes(item.symbol))].filter(item => [item.symbol, item.ticker, item.name].some(value => String(value).toLowerCase().includes(query)));
    } else {
      rows = macroMarkets.filter(item => [item.symbol, item.name, item.category].some(value => String(value).toLowerCase().includes(query)));
    }
    const count = viewCount(type === 'spot' ? rows.length : rows.length);
    document.querySelectorAll('[data-market-filter]').forEach(button => button.classList.toggle('active', button.dataset.marketFilter === sortMode));
    let favoritesNote = document.getElementById('market-favorites-note');
    if (type === 'favorites') {
      if (!favoritesNote) A.el('market-list')?.closest('.panel')?.querySelector('.table-scroll')?.insertAdjacentHTML('beforebegin','<p id="market-favorites-note" class="market-favorites-note">★ 当前为默认热门自选，点击星标可自定义收藏</p>');
      favoritesNote = document.getElementById('market-favorites-note');
      if (favoritesNote) favoritesNote.textContent = favoritesAreDefault ? '★ 当前为默认热门自选，点击星标可自定义收藏' : '★ Your selected favorites · tap ☆ on any market to add it';
    } else favoritesNote?.remove();
    const emptyMessage = type === 'favorites'
      ? 'Your Favorites list is empty. Tap ☆ beside any market to add it here.'
      : type === 'rwa' || type === 'macro'
        ? 'Public reference quotes are temporarily unavailable. Please try again shortly.'
        : type === 'perpetual'
          ? 'Public futures quotes are temporarily unavailable. Futures order execution is not connected.'
          : 'No matching spot markets. Check the symbol or clear your search.';
    const body = rows.length ? rows.map(m => marketRow(m, type === 'rwa' || type === 'macro' || (type === 'favorites' && (rwaMarkets.some(item => item.symbol === m.symbol) || macroMarkets.some(item => item.symbol === m.symbol))))).join('') : '<tr><td colspan="4" class="empty market-empty-state"><span>—</span><strong>' + emptyMessage + '</strong></td></tr>';
    tbody.innerHTML = body;
    const hot = A.el('hot-markets');
    if (hot && type === 'spot') hot.innerHTML = markets.slice(0,6).map(m => {
      const hasPrice = Number.isFinite(Number(m.price)) && Number(m.price) > 0;
      const hasChange = m.change !== null && m.change !== undefined && Number.isFinite(Number(m.change));
      const change = hasChange ? Number(m.change) : 0;
      return `<tr class="market-row" data-symbol="${m.symbol}"><td><div class="market-asset">${badge(m.symbol)}<strong>${pairName(m.symbol)}</strong></div></td><td class="right num">${hasPrice ? fmt(m.price,Number(m.price)<1?6:2) : '—'}</td><td class="right">${hasChange ? `<span class="market-change ${change<0?'down':''}">${change>0?'+':''}${change.toFixed(2)}%</span>` : '<span class="market-static-note">Quote pending</span>'}</td><td class="right">${volumeLabel(m.volume)}</td></tr>`;
    }).join('');
  }
  function viewCount(value) { return value; }

  // Primary low-latency public ticker streams; REST polling remains as a fallback.
  let spotSocket = null;
  let futuresSocket = null;
  let spotReconnect = 0;
  let futuresReconnect = 0;
  function startTickerSocket(kind) {
    const isFutures = kind === 'futures';
    const current = isFutures ? futuresSocket : spotSocket;
    if (current && (current.readyState === WebSocket.OPEN || current.readyState === WebSocket.CONNECTING)) return;
    const endpoint = isFutures
      ? 'wss://fstream.binance.com/ws/!ticker@arr'
      : 'wss://stream.binance.com:9443/ws/!ticker@arr';
    let socket;
    try { socket = new WebSocket(endpoint); } catch { return; }
    if (isFutures) futuresSocket = socket; else spotSocket = socket;
    socket.onmessage = event => {
      let tickers;
      try { tickers = JSON.parse(event.data); } catch { return; }
      if (!Array.isArray(tickers)) return;
      const rows = tickers.filter(t => typeof t.s === 'string' && t.s.endsWith('USDT') && Number(t.c) > 0 && Number(t.q) > 100000)
        .map(t => ({ symbol:t.s, price:Number(t.c), change:Number(t.P)||0, volume:Number(t.q)||0 }));
      if (isFutures) {
        perpetualMarkets = rows.sort((a,b) => b.volume-a.volume).slice(0,150)
          .map(item => ({...item, source:'Binance USD-M public futures WebSocket ticker'}));
        A.state.futuresMarkets = perpetualMarkets;
      } else {
        const preferred = new Map(BASES.map((base,index) => [base+'USDT',index]));
        markets = rows.sort((a,b) => (preferred.has(a.symbol) ? -100000+preferred.get(a.symbol) : 0) - (preferred.has(b.symbol) ? -100000+preferred.get(b.symbol) : 0) || b.volume-a.volume).slice(0,100);
        A.state.markets = markets;
        A.updatePortfolioValue?.();
        const connection = A.el('connection');
        if (connection) { connection.textContent = 'Live · Binance WebSocket'; connection.classList.add('live'); }
        const current = markets.find(m => m.symbol === String(A.state.selected || '').replace('/',''));
        if (current && A.el('trade-last')) A.el('trade-last').textContent = A.format ? A.format(current.price,current.price<1?8:2) : fmt(current.price,current.price<1?8:2);
        if (document.querySelector('[data-view="trade"].active')) A.updateTradeMarket?.();
      }
      if ((isFutures && type === 'perpetual') || (!isFutures && type !== 'perpetual' && type !== 'rwa')) render();
    };
    socket.onclose = () => {
      if (isFutures) { if (futuresSocket === socket) futuresSocket = null; futuresReconnect = window.setTimeout(() => startTickerSocket('futures'),5000); }
      else { if (spotSocket === socket) spotSocket = null; spotReconnect = window.setTimeout(() => startTickerSocket('spot'),5000); }
    };
    socket.onerror = () => { try { socket.close(); } catch {} };
  }

  async function loadFuturesMarkets() {
    try {
      const response = await fetch('https://fapi.binance.com/fapi/v1/ticker/24hr', { cache:'no-store', signal:AbortSignal.timeout(10000) });
      if (!response.ok) throw new Error(`Futures feed returned ${response.status}`);
      const tickers = await response.json();
      perpetualMarkets = tickers
        .filter(t => t.symbol.endsWith('USDT') && Number(t.lastPrice) > 0 && Number(t.quoteVolume) > 100000)
        .sort((a,b) => Number(b.quoteVolume) - Number(a.quoteVolume))
        .slice(0,100)
        .map(t => ({ symbol:t.symbol, price:Number(t.lastPrice), change:Number(t.priceChangePercent)||0, volume:Number(t.quoteVolume)||0, source:'Binance USD-M public futures ticker' }));
      A.state.futuresMarkets = perpetualMarkets;
      if (type === 'perpetual') render();
    } catch (error) {
      console.info('Futures public feed unavailable', error.message);
      if (type === 'perpetual' && !perpetualMarkets.length) render();
    }
  }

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

  async function loadRwaMarkets() {
    try {
      const response = await fetch(`${A.API}/api/market-data/equities`, { cache: 'no-store', signal: AbortSignal.timeout(10000) });
      if (!response.ok) throw new Error(`Equity quote feed returned ${response.status}`);
      const data = await response.json();
      const quotes = new Map((data.quotes || []).map(item => [item.symbol, item]));
      rwaMarkets = RWA_REFERENCES.map(reference => {
        const quote = quotes.get(reference.ticker) || {};
        return { ...reference, ...quote, symbol: reference.symbol, referenceTicker: reference.ticker };
      });
      const cardMarkup = rwaMarkets.map(item => {
        const price = Number(item.price) > 0 ? `$${fmt(item.price, 2)} ${item.currency || 'USD'}` : 'Quote temporarily unavailable';
        const change = item.changePercent !== null && item.changePercent !== undefined && Number.isFinite(Number(item.changePercent))
          ? ` · ${Number(item.changePercent) > 0 ? '+' : ''}${Number(item.changePercent).toFixed(2)}%`
          : '';
        return `<article><b>${item.symbol}</b><span>${item.name} · ${item.ticker} · Public equity reference</span><strong>${price}${change}</strong><small>Yahoo Finance · Indicative, may be delayed · Not an APEX-issued or tradable token</small></article>`;
      }).join('');
      document.querySelectorAll('.rwa-products').forEach(cards => { cards.innerHTML = cardMarkup; });
      if (type === 'rwa') render();
    } catch (error) {
      console.info('RWA reference quotes unavailable', error.message);
      rwaMarkets = RWA_REFERENCES.map(item => ({ ...item, price:null, changePercent:null, volume:null, currency:'USD', referenceTicker:item.ticker }));
      if (type === 'rwa') render();
    }
  }

  async function loadMacroMarkets() {
    try {
      const response = await fetch(`${A.API}/api/market-data/macro`, { cache:'no-store', signal:AbortSignal.timeout(10000) });
      if (!response.ok) throw new Error(`Macro quote feed returned ${response.status}`);
      const data = await response.json();
      const quotes = new Map((data.quotes || []).map(item => [item.symbol, item]));
      macroMarkets = MACRO_REFERENCES.map(reference => ({
        ...reference, ...(quotes.get(reference.symbol) || {}), referenceTicker:true
      }));
      if (type === 'macro') render();
    } catch (error) {
      console.info('Macro reference quotes unavailable', error.message);
      if (type === 'macro' && !macroMarkets.some(item => Number(item.price) > 0)) render();
    }
  }
  A.refreshMacroMarkets = loadMacroMarkets;

  A.refreshRwaMarkets = loadRwaMarkets;

  function initMarkets() {
    if (window.__APEX_MARKETS_INITIALIZED__) return;
    if (!setupMarketMarkup()) return;
    window.__APEX_MARKETS_INITIALIZED__ = true;
    render(); // Synchronous local fallback render; no network request is awaited.
    const tabs = document.querySelectorAll('[data-market-type]');
    const activateMarketTab = button => {
      const raw = button.dataset.marketType;
      if (!['spot','perpetual','rwa','macro','favorites'].includes(raw)) return;
      type = raw;
      document.querySelectorAll('[data-market-type]').forEach(b => b.classList.toggle('active', b === button));
      render();
    };
    tabs.forEach(button => button.addEventListener('click', () => activateMarketTab(button)));
    let favTab = document.querySelector('[data-market-type="favorites"]');
    if (!favTab) {
      favTab = document.createElement('button');
      favTab.type = 'button'; favTab.className = 'tab'; favTab.dataset.marketType = 'favorites';
      document.querySelector('.market-category-tabs')?.appendChild(favTab);
    }
    favTab.textContent = '自选 Favorites';
    favTab.addEventListener('click', () => activateMarketTab(favTab));
    A.el('market-search')?.addEventListener('input', event => { marketFilter = event.target.value.trim(); render(); });
    document.querySelectorAll('[data-market-filter]').forEach(button => button.addEventListener('click', () => {
      sortMode = button.dataset.marketFilter;
      document.querySelectorAll('[data-market-filter]').forEach(b => b.classList.toggle('active', b === button));
      render();
    }));
    function openMarketDetail(symbol) {
      const spot = markets.find(item => item.symbol === symbol);
      const perpetual = perpetualMarkets.find(item => item.symbol === symbol);
      const rwa = rwaMarkets.find(item => item.symbol === symbol);
      const item = spot || perpetual || rwa || macroMarkets.find(m => m.symbol === symbol) || { symbol };
      const isRwa = Boolean(rwa);
      const macro = macroMarkets.find(item => item.symbol === symbol);
      const isMacro = Boolean(macro);
      const isPerpetual = type === 'perpetual';
      const canTrade = type === 'spot' && TRADEABLE.has(symbol);
      const label = isRwa || isMacro ? (item.name || item.ticker || symbol) : pairName(symbol);
      const priceValue = Number(item.price);
      const price = priceValue > 0
        ? (isRwa || isMacro ? fmt(priceValue, priceValue < 1 ? 6 : 2) + ' ' + (item.currency || 'USD') : fmt(priceValue, priceValue < 1 ? 8 : 2) + ' USDT')
        : 'Not available';
      const changeValue = Number(item.changePercent ?? item.change);
      const change = Number.isFinite(changeValue) ? (changeValue > 0 ? '+' : '') + changeValue.toFixed(2) + '%' : '—';
      const source = isRwa ? 'Public equity reference · indicative and may be delayed'
        : isMacro ? 'Metals, energy or FX public reference · indicative and may be delayed'
        : isPerpetual ? 'Binance USD-M perpetual public market data · no APEX derivatives execution'
        : canTrade ? 'Public spot quote · order entry available'
        : 'Public spot quote · this pair is currently quote-only';
      const action = canTrade
        ? '<button type="button" class="button primary full" data-market-open-trade="' + symbol + '">Open spot trading</button>'
        : '<button type="button" class="button quiet full" disabled>Reference only · no order execution</button>';
      const tvSymbol = isRwa ? item.exchange + ':' + item.ticker : isMacro ? item.tradingview : 'BINANCE:' + symbol + (isPerpetual ? '.P' : '');
      A.openPage('Market details', '<section class="page-intro"><p class="eyebrow">MARKET DETAILS</p><h2>' + label + '</h2><p class="muted">' + source + '</p></section><section class="panel"><div class="panel-heading"><h2>Latest reference price</h2><strong class="num">' + price + '</strong></div><div class="metric-grid"><article class="metric-card"><small>24h change</small><strong>' + change + '</strong></article><article class="metric-card"><small>Market</small><strong>' + (isRwa ? 'Equity reference' : isMacro ? item.category : isPerpetual ? 'Perpetual' : 'Spot') + '</strong></article></div><div id="market-detail-tv-chart" class="chart" aria-label="TradingView market reference chart"></div><p class="fine-print">' + (isRwa ? 'This symbol is an informational reference only. It does not represent an issued, authorized, backed or tradable APEX security.' : isMacro ? 'This is a public market reference. Prices may be delayed and do not constitute an APEX order or execution quote.' : isPerpetual ? 'Live public derivatives data only. No APEX futures order, leverage, liquidation or derivative position can be opened here.' : canTrade ? 'Review the selected pair and order details before submitting. Orders are handled only by the currently connected APEX order service.' : 'This pair has market information only. APEX order execution is not enabled for this symbol.') + '</p>' + action + '</section>');
      if (A.mountTradingViewChart) A.mountTradingViewChart(tvSymbol, '60', 'market-detail-tv-chart');
    }
    function handleMarketRow(row) {
      const symbol = row?.dataset.symbol;
      if (!symbol) return;
      if (type === 'spot' && TRADEABLE.has(symbol)) {
        A.state.selected = pairName(symbol);
        A.setTab?.('trade');
        history.replaceState(null, '', '#trade');
        A.updateTradeMarket?.();
        return;
      }
      openMarketDetail(symbol);
    }
    A.el('market-list')?.addEventListener('click', event => {
      const favorite = event.target.closest('[data-favorite-toggle]');
      if (favorite) {
        event.stopPropagation();
        const symbol = favorite.dataset.favoriteToggle;
        if (favorites.has(symbol)) favorites.delete(symbol); else favorites.add(symbol);
        favoritesAreDefault = false;
        localStorage.setItem('apex.market.favorites', JSON.stringify([...favorites]));
        render();
        return;
      }
      handleMarketRow(event.target.closest('[data-symbol]'));
    });
    A.el('hot-markets')?.addEventListener('click', event => {
      handleMarketRow(event.target.closest('[data-symbol]'));
    });
    document.addEventListener('click', event => {
      const action = event.target.closest('[data-market-open-trade]');
      if (!action) return;
      event.preventDefault();
      const symbol = action.dataset.marketOpenTrade;
      if (!TRADEABLE.has(symbol)) return;
      A.backPage?.();
      A.state.selected = pairName(symbol);
      A.setTab?.('trade');
      history.replaceState(null, '', '#trade');
      A.updateTradeMarket?.();
    }, true);
    loadMarkets();
    loadFuturesMarkets();
    loadRwaMarkets();
    loadMacroMarkets();
    startTickerSocket('spot');
    startTickerSocket('futures');
    window.setInterval(loadMarkets, 30000);
    window.setInterval(loadFuturesMarkets, 30000);
    window.setInterval(loadRwaMarkets, 60000);
    window.setInterval(loadMacroMarkets, 60000);
    document.addEventListener('click', event => {
      const pick=event.target.closest('[data-tv-symbol]');
      if (!pick) return;
      const symbol=pick.dataset.tvSymbol;
      const targetId=pick.closest('#rwa-chart-picks') ? 'rwa-tv-chart' : 'markets-tv-chart';
      document.querySelectorAll('.apex-chart-picks button').forEach(button=>button.classList.toggle('active',button===pick));
      if (A.mountTradingViewChart) {
        A.mountTradingViewChart(symbol,'60',targetId);
        const tradeSelect=A.el('trade-chart-symbol');
        if (tradeSelect && !Array.from(tradeSelect.options).some(option=>option.value===symbol)) {
          const option=document.createElement('option');option.value=symbol;option.textContent=symbol+' · Public reference';tradeSelect.add(option);
        }
        if (tradeSelect) tradeSelect.value=symbol;
        A.chartSymbol=symbol;
        A.mountTradingViewChart(symbol,'60','trade-chart');
      }
    });
    document.addEventListener('click', event => {
      const row=event.target.closest('#market-list tr[data-symbol]');
      if (!row || event.target.closest('[data-favorite-toggle]')) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const symbol=row.dataset.symbol;
      const equity=rwaMarkets.find(item=>item.symbol===symbol);
      const macro=macroMarkets.find(item=>item.symbol===symbol);
      const tvSymbol=equity ? equity.exchange+':'+equity.ticker : macro ? macro.tradingview : 'BINANCE:'+symbol+(type==='perpetual'?'.P':'');
      document.querySelectorAll('#market-chart-picks button').forEach(button=>button.classList.toggle('active',button.dataset.tvSymbol===tvSymbol));
      if (A.mountTradingViewChart) {
        A.mountTradingViewChart(tvSymbol,'60','markets-tv-chart');
        const tradeSelect=A.el('trade-chart-symbol');
        if (tradeSelect && !Array.from(tradeSelect.options).some(option=>option.value===tvSymbol)) {
          const option=document.createElement('option');option.value=tvSymbol;option.textContent=tvSymbol+' · Public reference';tradeSelect.add(option);
        }
        if (tradeSelect) tradeSelect.value=tvSymbol;
        A.chartSymbol=tvSymbol;
        A.mountTradingViewChart(tvSymbol,'60','trade-chart');
      }
    }, true);
  }
  // Deferred scripts run after parsing, so paint local fallback data immediately.
  try { initMarkets(); } catch (error) { console.error('APEX Markets initialization failed', error); }
  document.addEventListener('DOMContentLoaded', () => { try { initMarkets(); } catch (error) { console.error('APEX Markets initialization failed', error); } });
})();
) + Number(value).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:Number(value)<1?6:2})
    : '—';
  function setQuote(root, selector, key, quote, currency) {
    root.querySelectorAll(selector.slice(0,-1) + '="' + key + '"]').forEach(node => {
      const isPrice = selector.includes('price');
      const value = isPrice ? Number(quote?.price) : Number(quote?.changePercent ?? quote?.change);
      if (isPrice) node.textContent = Number.isFinite(value) && value > 0 ? money(value,currency) : '—';
      else if (Number.isFinite(value)) {
        node.textContent = (value > 0 ? '+' : '') + value.toFixed(2) + '%';
        node.classList.remove('pending','up','down');
        node.classList.add(value < 0 ? 'down' : 'up');
      } else {
        node.textContent = document.documentElement.lang.startsWith('zh') ? '等待报价' : 'Quote pending';
        node.classList.remove('up','down'); node.classList.add('pending');
      }
    });
  }
  async function refreshRwaAiQuotes() {
    const view = document.querySelector('[data-view="rwa"]');
    if (!view) return;
    const status = view.querySelector('#rwa-quote-status');
    const lang = document.documentElement.lang || 'en';
    const pending = lang.startsWith('zh') ? '等待报价' : 'Quote pending';
    const update = (key, quote, currency) => {
      setQuote(view,'[data-rwa-price]',key,quote,currency);
      setQuote(view,'[data-rwa-change]',key,quote,currency);
    };
    try {
      const [equityResponse, macroResponse] = await Promise.all([
        fetch(A.API + '/api/market-data/equities',{cache:'no-store',signal:AbortSignal.timeout(10000)}),
        fetch(A.API + '/api/market-data/macro',{cache:'no-store',signal:AbortSignal.timeout(10000)})
      ]);
      if (!equityResponse.ok || !macroResponse.ok) throw new Error('Reference quote service unavailable');
      const [equityData,macroData] = await Promise.all([equityResponse.json(),macroResponse.json()]);
      const equities = new Map((equityData.quotes||[]).map(q=>[q.symbol,q]));
      const macros = new Map((macroData.quotes||[]).map(q=>[q.symbol,q]));
      ['NVDA','TSLA','AAPL','MSFT','SPY','QQQ'].forEach(key=>update(key,equities.get(key),'USD'));
      ['XAUUSD','XAGUSD'].forEach(key=>update(key,macros.get(key),'USD'));
      if (status) status.textContent = lang.startsWith('zh') ? '公开行情已更新' : 'Public quotes updated';
      ['NVDA','XAUUSD'].forEach(key=>{
        const q = key==='NVDA'?equities.get(key):macros.get(key);
        setQuote(document.querySelector('[data-view="markets"]'),'[data-pulse-price]',key,q,'USD');
        setQuote(document.querySelector('[data-view="markets"]'),'[data-pulse-change]',key,q,'USD');
      });
    } catch (error) {
      if (status) status.textContent = lang.startsWith('zh') ? '行情暂不可用' : 'Quotes unavailable';
      console.info('RWA and macro quote refresh unavailable',error.message);
    }
    try {
      const response = await fetch('https://api.binance.com/api/v3/ticker/24hr?symbols=%5B%22RENDERUSDT%22%2C%22FETUSDT%22%2C%22TAOUSDT%22%2C%22NEARUSDT%22%2C%22WLDUSDT%22%5D',{cache:'no-store',signal:AbortSignal.timeout(10000)});
      if (!response.ok) throw new Error('AI token feed unavailable');
      const rows = await response.json();
      const map = new Map(rows.map(q=>[q.symbol,q]));
      ['RENDER','FET','TAO','NEAR','WLD'].forEach(key=>{
        const q=map.get(key+'USDT');
        setQuote(view,'[data-ai-price]',key,q?{price:q.lastPrice}:null,'USDT');
        setQuote(view,'[data-ai-change]',key,q?{changePercent:q.priceChangePercent}:null,'USDT');
      });
    } catch(error) {
      console.info('AI token quote refresh unavailable',error.message);
      ['RENDER','FET','TAO','NEAR','WLD'].forEach(key=>{
        setQuote(view,'[data-ai-price]',key,null,'USDT');
        setQuote(view,'[data-ai-change]',key,null,'USDT');
      });
    }
    try {
      const response=await fetch('https://api.binance.com/api/v3/ticker/24hr?symbol=BTCUSDT',{cache:'no-store',signal:AbortSignal.timeout(8000)});
      if(response.ok){const q=await response.json();setQuote(document.querySelector('[data-view="markets"]'),'[data-pulse-price]','BTCUSDT',{price:q.lastPrice},'USDT');setQuote(document.querySelector('[data-view="markets"]'),'[data-pulse-change]','BTCUSDT',{changePercent:q.priceChangePercent},'USDT');}
    }catch(error){console.info('BTC pulse quote unavailable',error.message);}
  }
  function syncRwaAiLanguage() {
    const lang = document.documentElement.lang || 'en';
    const zh = lang.startsWith('zh');
    const copy = {
      en:{market:'Market overview',search:'Search symbols, e.g. BTC / NVDA / XAU',tabs:['Overview','Real-world assets','AI & Quantitative'],legal:'Third-party public market references only. They do not represent securities issued, custodied or offered for trading by APEX. Quotes may be delayed and are not investment advice.',pending:'Quote pending',pulse:['BTC/USDT · Bitcoin','XAU/USD · Gold','NVDA · NVIDIA'],status:'Connecting quotes'},
      'zh-CN':{market:'市场行情',search:'搜索交易代码，如 BTC / NVDA / XAU',tabs:['全部概览','RWA 现实资产','AI 智能与量化'],legal:'以上为第三方公开市场参考数据，不代表 APEX 发行、托管或提供可交易证券。行情可能延迟，不构成投资建议。',pending:'等待报价',pulse:['BTC/USDT · 比特币','XAU/USD · 黄金','NVDA · 英伟达'],status:'行情连接中'},
      'zh-TW':{market:'市場行情',search:'搜尋交易代碼，例如 BTC / NVDA / XAU',tabs:['全部概覽','RWA 現實資產','AI 智能與量化'],legal:'以上為第三方公開市場參考資料，不代表 APEX 發行、託管或提供可交易證券。行情可能延遲，不構成投資建議。',pending:'等待報價',pulse:['BTC/USDT · 比特幣','XAU/USD · 黃金','NVDA · 輝達'],status:'行情連線中'},
      ja:{market:'マーケット概要',search:'銘柄を検索（BTC / NVDA / XAU）',tabs:['すべて','RWA 実物資産','AI・クオンツ'],legal:'第三者の公開市場参考データです。APEXが発行・保管・取引を提供する証券ではありません。価格は遅延する場合があり、投資助言ではありません。',pending:'価格待機中',pulse:['BTC/USDT · ビットコイン','XAU/USD · 金','NVDA · NVIDIA'],status:'相場に接続中'},
      ko:{market:'시장 개요',search:'종목 검색 (BTC / NVDA / XAU)',tabs:['전체 개요','RWA 실물자산','AI·퀀트'],legal:'제3자 공개 시장 참고 데이터입니다. APEX가 발행·수탁하거나 거래를 제공하는 증권이 아닙니다. 시세는 지연될 수 있으며 투자 조언이 아닙니다.',pending:'시세 대기 중',pulse:['BTC/USDT · 비트코인','XAU/USD · 금','NVDA · 엔비디아'],status:'시세 연결 중'},
      vi:{market:'Tổng quan thị trường',search:'Tìm mã, ví dụ BTC / NVDA / XAU',tabs:['Tổng quan','Tài sản RWA','AI & Định lượng'],legal:'Dữ liệu tham khảo thị trường công khai từ bên thứ ba. Không đại diện cho chứng khoán do APEX phát hành, lưu ký hoặc cung cấp giao dịch. Giá có thể bị trễ và không phải lời khuyên đầu tư.',pending:'Đang chờ báo giá',pulse:['BTC/USDT · Bitcoin','XAU/USD · Vàng','NVDA · NVIDIA'],status:'Đang kết nối báo giá'},
      th:{market:'ภาพรวมตลาด',search:'ค้นหาสัญลักษณ์ เช่น BTC / NVDA / XAU',tabs:['ภาพรวมทั้งหมด','สินทรัพย์ RWA','AI และควอนต์'],legal:'ข้อมูลอ้างอิงตลาดสาธารณะจากบุคคลที่สาม ไม่ใช่หลักทรัพย์ที่ APEX ออก อารักขา หรือเปิดให้ซื้อขาย ราคาอาจล่าช้าและไม่ใช่คำแนะนำการลงทุน',pending:'รอราคา',pulse:['BTC/USDT · Bitcoin','XAU/USD · ทองคำ','NVDA · NVIDIA'],status:'กำลังเชื่อมต่อราคา'},
      id:{market:'Ikhtisar pasar',search:'Cari simbol, mis. BTC / NVDA / XAU',tabs:['Ikhtisar','Aset dunia nyata','AI & Kuantitatif'],legal:'Data referensi pasar publik pihak ketiga. Bukan sekuritas yang diterbitkan, disimpan, atau ditawarkan untuk diperdagangkan oleh APEX. Harga dapat tertunda dan bukan nasihat investasi.',pending:'Menunggu kuotasi',pulse:['BTC/USDT · Bitcoin','XAU/USD · Emas','NVDA · NVIDIA'],status:'Menghubungkan kuotasi'},
      es:{market:'Resumen del mercado',search:'Buscar símbolo, p. ej. BTC / NVDA / XAU',tabs:['Resumen','Activos reales RWA','IA y cuantitativo'],legal:'Datos de referencia de mercado públicos de terceros. No representan valores emitidos, custodiados ni negociables por APEX. Las cotizaciones pueden retrasarse y no son asesoramiento financiero.',pending:'Cotización pendiente',pulse:['BTC/USDT · Bitcoin','XAU/USD · Oro','NVDA · NVIDIA'],status:'Conectando cotizaciones'},
      ru:{market:'Обзор рынка',search:'Поиск символа, например BTC / NVDA / XAU',tabs:['Обзор','Реальные активы RWA','ИИ и квантовые стратегии'],legal:'Публичные справочные рыночные данные третьих сторон. Это не ценные бумаги, выпущенные, хранимые или предлагаемые APEX для торговли. Котировки могут задерживаться и не являются инвестиционной рекомендацией.',pending:'Ожидание котировки',pulse:['BTC/USDT · Bitcoin','XAU/USD · Золото','NVDA · NVIDIA'],status:'Подключение котировок'},
      ar:{market:'نظرة عامة على السوق',search:'ابحث عن رمز مثل BTC / NVDA / XAU',tabs:['نظرة عامة','أصول RWA الحقيقية','الذكاء الاصطناعي والكمي'],legal:'بيانات مرجعية عامة للسوق من جهات خارجية. لا تمثل أوراقاً مالية أصدرتها أو تحفظها أو تتيح APEX تداولها. قد تتأخر الأسعار ولا تُعد نصيحة استثمارية.',pending:'بانتظار السعر',pulse:['BTC/USDT · Bitcoin','XAU/USD · الذهب','NVDA · NVIDIA'],status:'جارٍ الاتصال بالأسعار'}
    };
    const t=copy[lang]||copy.en;
    const view=document.querySelector('[data-view="rwa"]');
    if(view){
      view.querySelectorAll('[data-rwa-section]').forEach((button,i)=>button.textContent=t.tabs[i]);
      view.querySelectorAll('[data-rwa-legal]').forEach(node=>node.textContent=t.legal);
      const status=view.querySelector('#rwa-quote-status');if(status&&(status.textContent==='行情连接中'||status.textContent==='Connecting quotes'))status.textContent=t.status;
    }
    const market=document.querySelector('[data-view="markets"]');
    if(market){
      const h=market.querySelector('.page-heading h1');if(h)h.textContent=t.market;
      const search=market.querySelector('#market-search');if(search)search.placeholder=t.search;
      const pulse=market.querySelector('.market-pulse');if(pulse)pulse.querySelectorAll('small').forEach((node,i)=>node.textContent=t.pulse[i]);
    }
  }
  function setupRwaAiTabs() {
    const root=document.querySelector('[data-view="rwa"]');if(!root||root.dataset.rwaAiReady)return;
    root.dataset.rwaAiReady='1';
    root.addEventListener('click',event=>{
      const tab=event.target.closest('[data-rwa-section]');
      if(tab){const key=tab.dataset.rwaSection;root.querySelectorAll('[data-rwa-section]').forEach(b=>b.classList.toggle('active',b===tab));root.querySelectorAll('[data-rwa-panel]').forEach(p=>p.classList.toggle('active',p.dataset.rwaPanel===key));if(key!=='ai')refreshRwaAiQuotes();return;}
      const strategy=event.target.closest('[data-ai-strategy]');
      if(strategy){A.openFeature?.('robot');return;}
    });
  }
  function observeRwaAiLanguage() {
    if(window.__APEX_RWA_LANG_OBSERVER__)return;
    window.__APEX_RWA_LANG_OBSERVER__=new MutationObserver(syncRwaAiLanguage);
    window.__APEX_RWA_LANG_OBSERVER__.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
    document.querySelector('#language-switch')?.addEventListener('change',syncRwaAiLanguage);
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
      const keep = ['spot','perpetual','rwa','macro','favorites'];
      const labels = {spot:'现货 Spot',perpetual:'永续合约 Perpetual',rwa:'股票 / RWA',macro:'金属 · 能源 · 外汇',favorites:'自选 Favorites'};
      tabs.querySelectorAll('[data-market-type]').forEach(button => {
        const type = button.dataset.marketType;
        if (!keep.includes(type)) { button.hidden = true; return; }
        button.textContent = labels[type] || type;
      });
    }
    const panel = list.closest('.panel');
    if (panel && !panel.querySelector('.market-filter-row')) {
      const filters = document.createElement('div');
      filters.className = 'market-filter-row';
      filters.innerHTML = '<button type="button" class="active" data-market-filter="all">全部</button><button type="button" data-market-filter="majors">主流币</button><button type="button" data-market-filter="gainers">热门涨幅</button><button type="button" data-market-filter="ai">AI 算力</button><button type="button" data-market-filter="meme">Meme</button><button type="button" data-market-filter="tradfi">美股 &amp; 黄金</button>';
      const table = panel.querySelector('.table-scroll');
      panel.insertBefore(filters, table);
      const tableHead = panel.querySelector('thead');
      if (tableHead) tableHead.innerHTML = '<tr><th>Pair / 24h Vol</th><th class="right">Last Price</th><th class="right">24h Chg%</th><th></th></tr>';
      if (!panel.querySelector('.market-table-heading')) {
        const header = document.createElement('div');
        header.className = 'market-table-heading';
        header.innerHTML = '<span>Pair / 24h Vol</span><span>Last Price</span><span>24h Chg%</span>';
        table?.before(header);
      }
      const note = panel.querySelector('.fine-print');
      if (note) note.classList.add('market-static-note');
    }
    setupReferenceCharts();
    const listPanel = list.closest('.panel');
    if (listPanel) view.querySelectorAll('.apex-reference-chart-panel').forEach(chartPanel => listPanel.after(chartPanel));
    return true;
  }

  let marketFilter = '';
  let sortMode = 'all';
  let markets = [...FALLBACK_SPOT];
  let type = 'spot';
  let busy = false;
  const DEFAULT_FAVORITES = ['BTCUSDT','ETHUSDT','SOLUSDT','BNBUSDT','XAUUSD','NVDA','TSLA','AAPL'];
  let savedFavorites = null;
  try { savedFavorites = localStorage.getItem('apex.market.favorites'); } catch {}
  let parsedFavorites = DEFAULT_FAVORITES;
  if (savedFavorites !== null) {
    try { const parsed = JSON.parse(savedFavorites); if (Array.isArray(parsed)) parsedFavorites = parsed.filter(value => typeof value === 'string'); } catch { parsedFavorites = DEFAULT_FAVORITES; }
  }
  const favorites = new Set(parsedFavorites);
  let favoritesAreDefault = savedFavorites === null;

  function marketRow(market, isStatic = false) {
    const symbol = market.symbol;
    const base = symbol.replace(/USDT$/, '');
    const rawChange = market.changePercent ?? market.change;
    const hasChange = rawChange !== null && rawChange !== undefined && Number.isFinite(Number(rawChange));
    const change = hasChange ? Number(rawChange) : 0;
    const hasReferenceQuote = Boolean(market.referenceTicker && Number(market.price) > 0);
    const hasPrice = Number.isFinite(Number(market.price)) && Number(market.price) > 0;
    const price = hasPrice ? fmt(market.price, Number(market.price) < 1 ? 6 : 2) : '—';
    const vol = isStatic
      ? `Vol ${volumeLabel(market.volume)} · ${market.name || base} · ${market.currency || 'USD'} reference`
      : `Vol ${volumeLabel(market.volume)} · ${type === 'perpetual' ? 'Public futures reference · no execution' : (TRADEABLE.has(symbol) ? 'Spot order entry' : 'Quote only')}`;
    const fav = favorites.has(symbol);
    const changeCell = hasChange
      ? `<span class="market-change ${change < 0 ? 'down' : ''}">${change > 0 ? '+' : ''}${change.toFixed(2)}%</span>`
      : '<span class="market-static-note">Quote pending</span>';
    return `<tr data-symbol="${symbol}" class="market-row"><td><div class="market-asset">${badge(symbol)}<span class="market-asset-copy"><strong>${pairName(symbol)}</strong><small>${vol}</small></span></div></td><td class="right">${price}</td><td class="right">${changeCell}</td><td class="right"><button type="button" class="market-fav ${fav ? 'active' : ''}" data-favorite-toggle="${symbol}" aria-label="${fav ? 'Remove from' : 'Add to'} favorites">${fav ? '★' : '☆'}</button></td></tr>`;
  }

  function render() {
    const tbody = A.el('market-list');
    if (!tbody) return;
    const query = marketFilter.toLowerCase();
    let rows = [];
    if (type === 'spot') {
      rows = markets.filter(m => !query || pairName(m.symbol).toLowerCase().includes(query));
      const baseOf = item => item.symbol.replace(/USDT$/,'');
      if (sortMode === 'majors') rows = rows.filter(m => ['BTC','ETH','BNB','SOL','XRP','ADA','DOGE','TRX','AVAX','LINK'].includes(baseOf(m)));
      else if (sortMode === 'gainers') rows = rows.filter(m => m.change !== null && m.change !== undefined).sort((a,b) => b.change - a.change);
      else if (sortMode === 'ai') rows = rows.filter(m => ['FET','RENDER','TAO','NEAR','ICP','FIL','GRT','ARKM'].includes(baseOf(m)));
      else if (sortMode === 'meme') rows = rows.filter(m => ['DOGE','PEPE','SHIB','WIF','BONK','FLOKI'].includes(baseOf(m)));
      else if (sortMode === 'tradfi') rows = [...rwaMarkets,...macroMarkets.filter(m => ['XAUUSD','XAGUSD'].includes(m.symbol))];
      else if (sortMode === 'volume') rows.sort((a,b) => (b.volume||0) - (a.volume||0));
    } else if (type === 'favorites') {
      rows = [...markets, ...perpetualMarkets, ...rwaMarkets, ...macroMarkets.filter(item => ['XAUUSD','XAGUSD'].includes(item.symbol))].filter((m,index,all) => favorites.has(m.symbol) && all.findIndex(x => x.symbol === m.symbol) === index && (!query || [pairName(m.symbol),m.name,m.ticker].some(value => String(value || '').toLowerCase().includes(query))));
    } else if (type === 'perpetual') {
      rows = perpetualMarkets.filter(m => !query || pairName(m.symbol).toLowerCase().includes(query));
      if (sortMode === 'gainers') rows.sort((a,b) => b.change - a.change);
      else if (sortMode === 'volume') rows.sort((a,b) => b.volume - a.volume);
    } else if (type === 'rwa') {
      rows = [...rwaMarkets, ...macroMarkets.filter(item => ['XAUUSD','XAGUSD'].includes(item.symbol))].filter(item => [item.symbol, item.ticker, item.name].some(value => String(value).toLowerCase().includes(query)));
    } else {
      rows = macroMarkets.filter(item => [item.symbol, item.name, item.category].some(value => String(value).toLowerCase().includes(query)));
    }
    const count = viewCount(type === 'spot' ? rows.length : rows.length);
    document.querySelectorAll('[data-market-filter]').forEach(button => button.classList.toggle('active', button.dataset.marketFilter === sortMode));
    let favoritesNote = document.getElementById('market-favorites-note');
    if (type === 'favorites') {
      if (!favoritesNote) A.el('market-list')?.closest('.panel')?.querySelector('.table-scroll')?.insertAdjacentHTML('beforebegin','<p id="market-favorites-note" class="market-favorites-note">★ 当前为默认热门自选，点击星标可自定义收藏</p>');
      favoritesNote = document.getElementById('market-favorites-note');
      if (favoritesNote) favoritesNote.textContent = favoritesAreDefault ? '★ 当前为默认热门自选，点击星标可自定义收藏' : '★ Your selected favorites · tap ☆ on any market to add it';
    } else favoritesNote?.remove();
    const emptyMessage = type === 'favorites'
      ? 'Your Favorites list is empty. Tap ☆ beside any market to add it here.'
      : type === 'rwa' || type === 'macro'
        ? 'Public reference quotes are temporarily unavailable. Please try again shortly.'
        : type === 'perpetual'
          ? 'Public futures quotes are temporarily unavailable. Futures order execution is not connected.'
          : 'No matching spot markets. Check the symbol or clear your search.';
    const body = rows.length ? rows.map(m => marketRow(m, type === 'rwa' || type === 'macro' || (type === 'favorites' && (rwaMarkets.some(item => item.symbol === m.symbol) || macroMarkets.some(item => item.symbol === m.symbol))))).join('') : '<tr><td colspan="4" class="empty market-empty-state"><span>—</span><strong>' + emptyMessage + '</strong></td></tr>';
    tbody.innerHTML = body;
    const hot = A.el('hot-markets');
    if (hot && type === 'spot') hot.innerHTML = markets.slice(0,6).map(m => {
      const hasPrice = Number.isFinite(Number(m.price)) && Number(m.price) > 0;
      const hasChange = m.change !== null && m.change !== undefined && Number.isFinite(Number(m.change));
      const change = hasChange ? Number(m.change) : 0;
      return `<tr class="market-row" data-symbol="${m.symbol}"><td><div class="market-asset">${badge(m.symbol)}<strong>${pairName(m.symbol)}</strong></div></td><td class="right num">${hasPrice ? fmt(m.price,Number(m.price)<1?6:2) : '—'}</td><td class="right">${hasChange ? `<span class="market-change ${change<0?'down':''}">${change>0?'+':''}${change.toFixed(2)}%</span>` : '<span class="market-static-note">Quote pending</span>'}</td><td class="right">${volumeLabel(m.volume)}</td></tr>`;
    }).join('');
  }
  function viewCount(value) { return value; }

  // Primary low-latency public ticker streams; REST polling remains as a fallback.
  let spotSocket = null;
  let futuresSocket = null;
  let spotReconnect = 0;
  let futuresReconnect = 0;
  function startTickerSocket(kind) {
    const isFutures = kind === 'futures';
    const current = isFutures ? futuresSocket : spotSocket;
    if (current && (current.readyState === WebSocket.OPEN || current.readyState === WebSocket.CONNECTING)) return;
    const endpoint = isFutures
      ? 'wss://fstream.binance.com/ws/!ticker@arr'
      : 'wss://stream.binance.com:9443/ws/!ticker@arr';
    let socket;
    try { socket = new WebSocket(endpoint); } catch { return; }
    if (isFutures) futuresSocket = socket; else spotSocket = socket;
    socket.onmessage = event => {
      let tickers;
      try { tickers = JSON.parse(event.data); } catch { return; }
      if (!Array.isArray(tickers)) return;
      const rows = tickers.filter(t => typeof t.s === 'string' && t.s.endsWith('USDT') && Number(t.c) > 0 && Number(t.q) > 100000)
        .map(t => ({ symbol:t.s, price:Number(t.c), change:Number(t.P)||0, volume:Number(t.q)||0 }));
      if (isFutures) {
        perpetualMarkets = rows.sort((a,b) => b.volume-a.volume).slice(0,150)
          .map(item => ({...item, source:'Binance USD-M public futures WebSocket ticker'}));
        A.state.futuresMarkets = perpetualMarkets;
      } else {
        const preferred = new Map(BASES.map((base,index) => [base+'USDT',index]));
        markets = rows.sort((a,b) => (preferred.has(a.symbol) ? -100000+preferred.get(a.symbol) : 0) - (preferred.has(b.symbol) ? -100000+preferred.get(b.symbol) : 0) || b.volume-a.volume).slice(0,100);
        A.state.markets = markets;
        A.updatePortfolioValue?.();
        const connection = A.el('connection');
        if (connection) { connection.textContent = 'Live · Binance WebSocket'; connection.classList.add('live'); }
        const current = markets.find(m => m.symbol === String(A.state.selected || '').replace('/',''));
        if (current && A.el('trade-last')) A.el('trade-last').textContent = A.format ? A.format(current.price,current.price<1?8:2) : fmt(current.price,current.price<1?8:2);
        if (document.querySelector('[data-view="trade"].active')) A.updateTradeMarket?.();
      }
      if ((isFutures && type === 'perpetual') || (!isFutures && type !== 'perpetual' && type !== 'rwa')) render();
    };
    socket.onclose = () => {
      if (isFutures) { if (futuresSocket === socket) futuresSocket = null; futuresReconnect = window.setTimeout(() => startTickerSocket('futures'),5000); }
      else { if (spotSocket === socket) spotSocket = null; spotReconnect = window.setTimeout(() => startTickerSocket('spot'),5000); }
    };
    socket.onerror = () => { try { socket.close(); } catch {} };
  }

  async function loadFuturesMarkets() {
    try {
      const response = await fetch('https://fapi.binance.com/fapi/v1/ticker/24hr', { cache:'no-store', signal:AbortSignal.timeout(10000) });
      if (!response.ok) throw new Error(`Futures feed returned ${response.status}`);
      const tickers = await response.json();
      perpetualMarkets = tickers
        .filter(t => t.symbol.endsWith('USDT') && Number(t.lastPrice) > 0 && Number(t.quoteVolume) > 100000)
        .sort((a,b) => Number(b.quoteVolume) - Number(a.quoteVolume))
        .slice(0,100)
        .map(t => ({ symbol:t.symbol, price:Number(t.lastPrice), change:Number(t.priceChangePercent)||0, volume:Number(t.quoteVolume)||0, source:'Binance USD-M public futures ticker' }));
      A.state.futuresMarkets = perpetualMarkets;
      if (type === 'perpetual') render();
    } catch (error) {
      console.info('Futures public feed unavailable', error.message);
      if (type === 'perpetual' && !perpetualMarkets.length) render();
    }
  }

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

  async function loadRwaMarkets() {
    try {
      const response = await fetch(`${A.API}/api/market-data/equities`, { cache: 'no-store', signal: AbortSignal.timeout(10000) });
      if (!response.ok) throw new Error(`Equity quote feed returned ${response.status}`);
      const data = await response.json();
      const quotes = new Map((data.quotes || []).map(item => [item.symbol, item]));
      rwaMarkets = RWA_REFERENCES.map(reference => {
        const quote = quotes.get(reference.ticker) || {};
        return { ...reference, ...quote, symbol: reference.symbol, referenceTicker: reference.ticker };
      });
      const cardMarkup = rwaMarkets.map(item => {
        const price = Number(item.price) > 0 ? `$${fmt(item.price, 2)} ${item.currency || 'USD'}` : 'Quote temporarily unavailable';
        const change = item.changePercent !== null && item.changePercent !== undefined && Number.isFinite(Number(item.changePercent))
          ? ` · ${Number(item.changePercent) > 0 ? '+' : ''}${Number(item.changePercent).toFixed(2)}%`
          : '';
        return `<article><b>${item.symbol}</b><span>${item.name} · ${item.ticker} · Public equity reference</span><strong>${price}${change}</strong><small>Yahoo Finance · Indicative, may be delayed · Not an APEX-issued or tradable token</small></article>`;
      }).join('');
      document.querySelectorAll('.rwa-products').forEach(cards => { cards.innerHTML = cardMarkup; });
      if (type === 'rwa') render();
    } catch (error) {
      console.info('RWA reference quotes unavailable', error.message);
      rwaMarkets = RWA_REFERENCES.map(item => ({ ...item, price:null, changePercent:null, volume:null, currency:'USD', referenceTicker:item.ticker }));
      if (type === 'rwa') render();
    }
  }

  async function loadMacroMarkets() {
    try {
      const response = await fetch(`${A.API}/api/market-data/macro`, { cache:'no-store', signal:AbortSignal.timeout(10000) });
      if (!response.ok) throw new Error(`Macro quote feed returned ${response.status}`);
      const data = await response.json();
      const quotes = new Map((data.quotes || []).map(item => [item.symbol, item]));
      macroMarkets = MACRO_REFERENCES.map(reference => ({
        ...reference, ...(quotes.get(reference.symbol) || {}), referenceTicker:true
      }));
      if (type === 'macro') render();
    } catch (error) {
      console.info('Macro reference quotes unavailable', error.message);
      if (type === 'macro' && !macroMarkets.some(item => Number(item.price) > 0)) render();
    }
  }
  A.refreshMacroMarkets = loadMacroMarkets;

  A.refreshRwaMarkets = loadRwaMarkets;

  function initMarkets() {
    if (window.__APEX_MARKETS_INITIALIZED__) return;
    if (!setupMarketMarkup()) return;
    window.__APEX_MARKETS_INITIALIZED__ = true;
    render(); // Synchronous local fallback render; no network request is awaited.
    const tabs = document.querySelectorAll('[data-market-type]');
    const activateMarketTab = button => {
      const raw = button.dataset.marketType;
      if (!['spot','perpetual','rwa','macro','favorites'].includes(raw)) return;
      type = raw;
      document.querySelectorAll('[data-market-type]').forEach(b => b.classList.toggle('active', b === button));
      render();
    };
    tabs.forEach(button => button.addEventListener('click', () => activateMarketTab(button)));
    let favTab = document.querySelector('[data-market-type="favorites"]');
    if (!favTab) {
      favTab = document.createElement('button');
      favTab.type = 'button'; favTab.className = 'tab'; favTab.dataset.marketType = 'favorites';
      document.querySelector('.market-category-tabs')?.appendChild(favTab);
    }
    favTab.textContent = '自选 Favorites';
    favTab.addEventListener('click', () => activateMarketTab(favTab));
    A.el('market-search')?.addEventListener('input', event => { marketFilter = event.target.value.trim(); render(); });
    document.querySelectorAll('[data-market-filter]').forEach(button => button.addEventListener('click', () => {
      sortMode = button.dataset.marketFilter;
      document.querySelectorAll('[data-market-filter]').forEach(b => b.classList.toggle('active', b === button));
      render();
    }));
    function openMarketDetail(symbol) {
      const spot = markets.find(item => item.symbol === symbol);
      const perpetual = perpetualMarkets.find(item => item.symbol === symbol);
      const rwa = rwaMarkets.find(item => item.symbol === symbol);
      const item = spot || perpetual || rwa || macroMarkets.find(m => m.symbol === symbol) || { symbol };
      const isRwa = Boolean(rwa);
      const macro = macroMarkets.find(item => item.symbol === symbol);
      const isMacro = Boolean(macro);
      const isPerpetual = type === 'perpetual';
      const canTrade = type === 'spot' && TRADEABLE.has(symbol);
      const label = isRwa || isMacro ? (item.name || item.ticker || symbol) : pairName(symbol);
      const priceValue = Number(item.price);
      const price = priceValue > 0
        ? (isRwa || isMacro ? fmt(priceValue, priceValue < 1 ? 6 : 2) + ' ' + (item.currency || 'USD') : fmt(priceValue, priceValue < 1 ? 8 : 2) + ' USDT')
        : 'Not available';
      const changeValue = Number(item.changePercent ?? item.change);
      const change = Number.isFinite(changeValue) ? (changeValue > 0 ? '+' : '') + changeValue.toFixed(2) + '%' : '—';
      const source = isRwa ? 'Public equity reference · indicative and may be delayed'
        : isMacro ? 'Metals, energy or FX public reference · indicative and may be delayed'
        : isPerpetual ? 'Binance USD-M perpetual public market data · no APEX derivatives execution'
        : canTrade ? 'Public spot quote · order entry available'
        : 'Public spot quote · this pair is currently quote-only';
      const action = canTrade
        ? '<button type="button" class="button primary full" data-market-open-trade="' + symbol + '">Open spot trading</button>'
        : '<button type="button" class="button quiet full" disabled>Reference only · no order execution</button>';
      const tvSymbol = isRwa ? item.exchange + ':' + item.ticker : isMacro ? item.tradingview : 'BINANCE:' + symbol + (isPerpetual ? '.P' : '');
      A.openPage('Market details', '<section class="page-intro"><p class="eyebrow">MARKET DETAILS</p><h2>' + label + '</h2><p class="muted">' + source + '</p></section><section class="panel"><div class="panel-heading"><h2>Latest reference price</h2><strong class="num">' + price + '</strong></div><div class="metric-grid"><article class="metric-card"><small>24h change</small><strong>' + change + '</strong></article><article class="metric-card"><small>Market</small><strong>' + (isRwa ? 'Equity reference' : isMacro ? item.category : isPerpetual ? 'Perpetual' : 'Spot') + '</strong></article></div><div id="market-detail-tv-chart" class="chart" aria-label="TradingView market reference chart"></div><p class="fine-print">' + (isRwa ? 'This symbol is an informational reference only. It does not represent an issued, authorized, backed or tradable APEX security.' : isMacro ? 'This is a public market reference. Prices may be delayed and do not constitute an APEX order or execution quote.' : isPerpetual ? 'Live public derivatives data only. No APEX futures order, leverage, liquidation or derivative position can be opened here.' : canTrade ? 'Review the selected pair and order details before submitting. Orders are handled only by the currently connected APEX order service.' : 'This pair has market information only. APEX order execution is not enabled for this symbol.') + '</p>' + action + '</section>');
      if (A.mountTradingViewChart) A.mountTradingViewChart(tvSymbol, '60', 'market-detail-tv-chart');
    }
    function handleMarketRow(row) {
      const symbol = row?.dataset.symbol;
      if (!symbol) return;
      if (type === 'spot' && TRADEABLE.has(symbol)) {
        A.state.selected = pairName(symbol);
        A.setTab?.('trade');
        history.replaceState(null, '', '#trade');
        A.updateTradeMarket?.();
        return;
      }
      openMarketDetail(symbol);
    }
    A.el('market-list')?.addEventListener('click', event => {
      const favorite = event.target.closest('[data-favorite-toggle]');
      if (favorite) {
        event.stopPropagation();
        const symbol = favorite.dataset.favoriteToggle;
        if (favorites.has(symbol)) favorites.delete(symbol); else favorites.add(symbol);
        favoritesAreDefault = false;
        localStorage.setItem('apex.market.favorites', JSON.stringify([...favorites]));
        render();
        return;
      }
      handleMarketRow(event.target.closest('[data-symbol]'));
    });
    A.el('hot-markets')?.addEventListener('click', event => {
      handleMarketRow(event.target.closest('[data-symbol]'));
    });
    document.addEventListener('click', event => {
      const action = event.target.closest('[data-market-open-trade]');
      if (!action) return;
      event.preventDefault();
      const symbol = action.dataset.marketOpenTrade;
      if (!TRADEABLE.has(symbol)) return;
      A.backPage?.();
      A.state.selected = pairName(symbol);
      A.setTab?.('trade');
      history.replaceState(null, '', '#trade');
      A.updateTradeMarket?.();
    }, true);
    loadMarkets();
    loadFuturesMarkets();
    loadRwaMarkets();
    loadMacroMarkets();
    startTickerSocket('spot');
    startTickerSocket('futures');
    window.setInterval(loadMarkets, 30000);
    window.setInterval(loadFuturesMarkets, 30000);
    window.setInterval(loadRwaMarkets, 60000);
    window.setInterval(loadMacroMarkets, 60000);
    document.addEventListener('click', event => {
      const pick=event.target.closest('[data-tv-symbol]');
      if (!pick) return;
      const symbol=pick.dataset.tvSymbol;
      const targetId=pick.closest('#rwa-chart-picks') ? 'rwa-tv-chart' : 'markets-tv-chart';
      document.querySelectorAll('.apex-chart-picks button').forEach(button=>button.classList.toggle('active',button===pick));
      if (A.mountTradingViewChart) {
        A.mountTradingViewChart(symbol,'60',targetId);
        const tradeSelect=A.el('trade-chart-symbol');
        if (tradeSelect && !Array.from(tradeSelect.options).some(option=>option.value===symbol)) {
          const option=document.createElement('option');option.value=symbol;option.textContent=symbol+' · Public reference';tradeSelect.add(option);
        }
        if (tradeSelect) tradeSelect.value=symbol;
        A.chartSymbol=symbol;
        A.mountTradingViewChart(symbol,'60','trade-chart');
      }
    });
    document.addEventListener('click', event => {
      const row=event.target.closest('#market-list tr[data-symbol]');
      if (!row || event.target.closest('[data-favorite-toggle]')) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const symbol=row.dataset.symbol;
      const equity=rwaMarkets.find(item=>item.symbol===symbol);
      const macro=macroMarkets.find(item=>item.symbol===symbol);
      const tvSymbol=equity ? equity.exchange+':'+equity.ticker : macro ? macro.tradingview : 'BINANCE:'+symbol+(type==='perpetual'?'.P':'');
      document.querySelectorAll('#market-chart-picks button').forEach(button=>button.classList.toggle('active',button.dataset.tvSymbol===tvSymbol));
      if (A.mountTradingViewChart) {
        A.mountTradingViewChart(tvSymbol,'60','markets-tv-chart');
        const tradeSelect=A.el('trade-chart-symbol');
        if (tradeSelect && !Array.from(tradeSelect.options).some(option=>option.value===tvSymbol)) {
          const option=document.createElement('option');option.value=tvSymbol;option.textContent=tvSymbol+' · Public reference';tradeSelect.add(option);
        }
        if (tradeSelect) tradeSelect.value=tvSymbol;
        A.chartSymbol=tvSymbol;
        A.mountTradingViewChart(tvSymbol,'60','trade-chart');
      }
    }, true);
  }
  // Deferred scripts run after parsing, so paint local fallback data immediately.
  try { initMarkets(); } catch (error) { console.error('APEX Markets initialization failed', error); }
  document.addEventListener('DOMContentLoaded', () => { try { initMarkets(); } catch (error) { console.error('APEX Markets initialization failed', error); } });
})();
