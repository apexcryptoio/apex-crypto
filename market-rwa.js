(() => {
  const A = window.APEX;
  if (!A) return;

  const BASES = ['BTC','ETH','SOL','BNB','XRP','DOGE','ADA','AVAX','LINK','DOT','TON','TRX','LTC','BCH','SUI','NEAR','APT','UNI','ICP','ETC','FIL','ARB','OP','INJ','TIA','SEI','ATOM','AAVE','MKR','PEPE','SHIB','WIF','FET','RENDER','JUP','POL','XLM','HBAR','VET','ALGO','TAO','GRT','ARKM','BONK','FLOKI'];
  const WATCH = { perpetual: [], rwa: [], favorites: [] };
  const FALLBACK_SPOT = BASES.map(base => ({symbol:base+'USDT',price:null,change:null,volume:null,fallback:true}));
  const FALLBACK_FUTURES = ['BTC','ETH','SOL','BNB','XRP','DOGE','ADA','AVAX','LINK','TRX'].map(base => ({symbol:base+'USDT',price:null,change:null,volume:null,fallback:true}));
  let perpetualMarkets = [...FALLBACK_FUTURES];
  const EQUITY_REFERENCES = [
    { ticker:"AAPL", name:"Apple", exchange:"NASDAQ" },
    { ticker:"MSFT", name:"Microsoft", exchange:"NASDAQ" },
    { ticker:"NVDA", name:"NVIDIA", exchange:"NASDAQ" },
    { ticker:"AMZN", name:"Amazon", exchange:"NASDAQ" },
    { ticker:"GOOGL", name:"Alphabet Class A", exchange:"NASDAQ" },
    { ticker:"GOOG", name:"Alphabet Class C", exchange:"NASDAQ" },
    { ticker:"META", name:"Meta Platforms", exchange:"NASDAQ" },
    { ticker:"AVGO", name:"Broadcom", exchange:"NASDAQ" },
    { ticker:"TSLA", name:"Tesla", exchange:"NASDAQ" },
    { ticker:"BRK-B", name:"Berkshire Hathaway B", exchange:"NYSE" },
    { ticker:"LLY", name:"Eli Lilly", exchange:"NYSE" },
    { ticker:"WMT", name:"Walmart", exchange:"NYSE" },
    { ticker:"JPM", name:"JPMorgan Chase", exchange:"NYSE" },
    { ticker:"V", name:"Visa", exchange:"NYSE" },
    { ticker:"MA", name:"Mastercard", exchange:"NYSE" },
    { ticker:"ORCL", name:"Oracle", exchange:"NYSE" },
    { ticker:"XOM", name:"Exxon Mobil", exchange:"NYSE" },
    { ticker:"COST", name:"Costco", exchange:"NASDAQ" },
    { ticker:"JNJ", name:"Johnson & Johnson", exchange:"NYSE" },
    { ticker:"HD", name:"Home Depot", exchange:"NYSE" },
    { ticker:"PG", name:"Procter & Gamble", exchange:"NYSE" },
    { ticker:"NFLX", name:"Netflix", exchange:"NASDAQ" },
    { ticker:"ABBV", name:"AbbVie", exchange:"NYSE" },
    { ticker:"BAC", name:"Bank of America", exchange:"NYSE" },
    { ticker:"KO", name:"Coca-Cola", exchange:"NYSE" },
    { ticker:"CRM", name:"Salesforce", exchange:"NYSE" },
    { ticker:"CVX", name:"Chevron", exchange:"NYSE" },
    { ticker:"TMUS", name:"T-Mobile US", exchange:"NASDAQ" },
    { ticker:"WFC", name:"Wells Fargo", exchange:"NYSE" },
    { ticker:"CSCO", name:"Cisco", exchange:"NASDAQ" },
    { ticker:"IBM", name:"IBM", exchange:"NYSE" },
    { ticker:"ACN", name:"Accenture", exchange:"NYSE" },
    { ticker:"MRK", name:"Merck", exchange:"NYSE" },
    { ticker:"PM", name:"Philip Morris International", exchange:"NYSE" },
    { ticker:"ABT", name:"Abbott Laboratories", exchange:"NYSE" },
    { ticker:"LIN", name:"Linde", exchange:"NASDAQ" },
    { ticker:"MCD", name:"McDonald's", exchange:"NYSE" },
    { ticker:"GE", name:"GE Aerospace", exchange:"NYSE" },
    { ticker:"TMO", name:"Thermo Fisher Scientific", exchange:"NYSE" },
    { ticker:"DIS", name:"Walt Disney", exchange:"NYSE" },
    { ticker:"ADBE", name:"Adobe", exchange:"NASDAQ" },
    { ticker:"QCOM", name:"Qualcomm", exchange:"NASDAQ" },
    { ticker:"CAT", name:"Caterpillar", exchange:"NYSE" },
    { ticker:"AXP", name:"American Express", exchange:"NYSE" },
    { ticker:"DHR", name:"Danaher", exchange:"NYSE" },
    { ticker:"VZ", name:"Verizon", exchange:"NYSE" },
    { ticker:"INTU", name:"Intuit", exchange:"NASDAQ" },
    { ticker:"TXN", name:"Texas Instruments", exchange:"NASDAQ" },
    { ticker:"AMGN", name:"Amgen", exchange:"NASDAQ" },
    { ticker:"NEE", name:"NextEra Energy", exchange:"NYSE" },
    { ticker:"AMAT", name:"Applied Materials", exchange:"NASDAQ" },
    { ticker:"PFE", name:"Pfizer", exchange:"NYSE" },
    { ticker:"UBER", name:"Uber Technologies", exchange:"NYSE" },
    { ticker:"NOW", name:"ServiceNow", exchange:"NYSE" },
    { ticker:"ISRG", name:"Intuitive Surgical", exchange:"NASDAQ" },
    { ticker:"LOW", name:"Lowe's", exchange:"NYSE" },
    { ticker:"UNH", name:"UnitedHealth Group", exchange:"NYSE" },
    { ticker:"SPGI", name:"S&P Global", exchange:"NYSE" },
    { ticker:"RTX", name:"RTX Corporation", exchange:"NYSE" },
    { ticker:"GS", name:"Goldman Sachs", exchange:"NYSE" },
    { ticker:"BKNG", name:"Booking Holdings", exchange:"NASDAQ" },
    { ticker:"HON", name:"Honeywell", exchange:"NASDAQ" },
    { ticker:"ETN", name:"Eaton", exchange:"NYSE" },
    { ticker:"PANW", name:"Palo Alto Networks", exchange:"NASDAQ" },
    { ticker:"PLTR", name:"Palantir Technologies", exchange:"NASDAQ" },
    { ticker:"ANET", name:"Arista Networks", exchange:"NYSE" },
    { ticker:"MU", name:"Micron Technology", exchange:"NASDAQ" },
    { ticker:"SYK", name:"Stryker", exchange:"NYSE" },
    { ticker:"C", name:"Citigroup", exchange:"NYSE" },
    { ticker:"T", name:"AT&T", exchange:"NYSE" },
    { ticker:"DE", name:"Deere & Company", exchange:"NYSE" },
    { ticker:"BSX", name:"Boston Scientific", exchange:"NYSE" },
    { ticker:"ADI", name:"Analog Devices", exchange:"NASDAQ" },
    { ticker:"MDT", name:"Medtronic", exchange:"NYSE" },
    { ticker:"GILD", name:"Gilead Sciences", exchange:"NASDAQ" },
    { ticker:"COP", name:"ConocoPhillips", exchange:"NYSE" },
    { ticker:"LRCX", name:"Lam Research", exchange:"NASDAQ" },
    { ticker:"VRTX", name:"Vertex Pharmaceuticals", exchange:"NASDAQ" },
    { ticker:"MMC", name:"Marsh McLennan", exchange:"NYSE" },
    { ticker:"KLAC", name:"KLA Corporation", exchange:"NASDAQ" },
    { ticker:"CB", name:"Chubb", exchange:"NYSE" },
    { ticker:"MO", name:"Altria Group", exchange:"NYSE" },
    { ticker:"DUK", name:"Duke Energy", exchange:"NYSE" },
    { ticker:"SO", name:"Southern Company", exchange:"NYSE" },
    { ticker:"CME", name:"CME Group", exchange:"NASDAQ" },
    { ticker:"ICE", name:"Intercontinental Exchange", exchange:"NYSE" },
    { ticker:"NKE", name:"Nike", exchange:"NYSE" },
    { ticker:"SNPS", name:"Synopsys", exchange:"NASDAQ" },
    { ticker:"CDNS", name:"Cadence Design Systems", exchange:"NASDAQ" },
    { ticker:"SHOP", name:"Shopify", exchange:"NASDAQ" },
    { ticker:"COIN", name:"Coinbase", exchange:"NASDAQ" },
    { ticker:"MSTR", name:"Strategy", exchange:"NASDAQ" },
    { ticker:"TSM", name:"Taiwan Semiconductor ADR", exchange:"NYSE" },
    { ticker:"BABA", name:"Alibaba ADR", exchange:"NYSE" },
    { ticker:"NVO", name:"Novo Nordisk ADR", exchange:"NYSE" },
    { ticker:"AMD", name:"Advanced Micro Devices", exchange:"NASDAQ" },
    { ticker:"ARM", name:"Arm Holdings ADR", exchange:"NASDAQ" },
    { ticker:"CRWD", name:"CrowdStrike", exchange:"NASDAQ" },
    { ticker:"SMCI", name:"Super Micro Computer", exchange:"NASDAQ" },
    { ticker:"SBUX", name:"Starbucks", exchange:"NASDAQ" }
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
  const TRADEABLE = new Set(["BTCUSDT","ETHUSDT","SOLUSDT","TONUSDT","BNBUSDT","XRPUSDT","DOGEUSDT","ADAUSDT","AVAXUSDT","LINKUSDT","DOTUSDT","LTCUSDT","BCHUSDT","TRXUSDT","SUIUSDT","NEARUSDT","APTUSDT","UNIUSDT","ICPUSDT","ETCUSDT","FILUSDT","ARBUSDT","OPUSDT","INJUSDT","TIAUSDT","SEIUSDT","ATOMUSDT","AAVEUSDT","MKRUSDT","PEPEUSDT","SHIBUSDT","WIFUSDT","FETUSDT","RENDERUSDT","JUPUSDT","POLUSDT","XLMUSDT","HBARUSDT","VETUSDT","ALGOUSDT","TAOUSDT","GRTUSDT","ARKMUSDT","BONKUSDT","FLOKIUSDT"]);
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
    return `<span class="apex-market-coin notranslate" translate="no" style="--coin:${color}">${icon}</span>`;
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
      [data-view="markets"] .market-change.pulse-up{animation:apex-change-up .72s ease-out}
      [data-view="markets"] .market-change.pulse-down{animation:apex-change-down .72s ease-out}
      @keyframes apex-change-up{0%{transform:scale(1)}35%{transform:scale(1.09);box-shadow:0 0 0 5px #10b98135}100%{transform:scale(1);box-shadow:0 0 0 0 #10b98100}}
      @keyframes apex-change-down{0%{transform:scale(1)}35%{transform:scale(1.09);box-shadow:0 0 0 5px #f43f5e35}100%{transform:scale(1);box-shadow:0 0 0 0 #f43f5e00}}
      @media(prefers-reduced-motion:reduce){[data-view="markets"] .market-change.pulse-up,[data-view="markets"] .market-change.pulse-down{animation:none}}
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
          <p class="fine-print chart-disclaimer">Public market reference data for research. Product issuance, custody, ownership and transaction terms are defined in the relevant verified product documents.</p>
        </section>`);
    }
    if (!document.getElementById('apex-reference-chart-style')) {
      const style=document.createElement('style');style.id='apex-reference-chart-style';
      style.textContent='.apex-reference-chart-panel{margin:14px 0;padding:14px}.apex-chart-picks{display:flex;flex-wrap:wrap;gap:7px;margin:10px 0 12px}.apex-chart-picks button{border:1px solid #29415f;border-radius:8px;background:#14233a;color:#dbe8f8;padding:8px 10px;font-size:12px}.apex-chart-picks button.active{border-color:#4b9bea;color:#fff;background:#17395d}.apex-reference-chart-panel .chart{height:390px}@media(max-width:600px){.apex-reference-chart-panel{padding:10px}.apex-reference-chart-panel .chart{height:340px}}';
      document.head.appendChild(style);
    }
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
      const tr=(en,cn)=>A.APEX_I18N?.translateText?.(en,cn)||en;
      const labels = {spot:tr('Spot','现货'),perpetual:tr('Perpetuals','永续合约'),rwa:tr('US Stocks · 100','美股 · 100'),macro:tr('Metals · Energy · FX','金属 · 能源 · 外汇'),favorites:tr('Favorites','自选')};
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
      const tr=(en,cn)=>A.APEX_I18N?.translateText?.(en,cn)||en;
      filters.innerHTML = `<button type="button" class="active" data-market-filter="all">${tr('All','全部')}</button><button type="button" data-market-filter="majors">${tr('Major assets','主流币')}</button><button type="button" data-market-filter="gainers">${tr('Top gainers','热门涨幅')}</button><button type="button" data-market-filter="ai">${tr('AI','人工智能')}</button><button type="button" data-market-filter="meme">Meme</button><button type="button" data-market-filter="tradfi">${tr('US stocks & Gold','美股 & 黄金')}</button>`;
      const table = panel.querySelector('.table-scroll');
      panel.insertBefore(filters, table);
      const tableHead = panel.querySelector('thead');
      if (tableHead) { const tr=(en,cn)=>A.APEX_I18N?.translateText?.(en,cn)||en; tableHead.innerHTML = `<tr><th>${tr('Pair / 24H volume','交易对 / 24H 成交额')}</th><th class="right">${tr('Last price','最新价格')}</th><th class="right">${tr('24H change','24H 涨跌')}</th><th></th></tr>`; }
      if (!panel.querySelector('.market-table-heading')) {
        const header = document.createElement('div');
        header.className = 'market-table-heading';
        const tr=(en,cn)=>A.APEX_I18N?.translateText?.(en,cn)||en;
        header.innerHTML = `<span>${tr('Pair / 24H volume','交易对 / 24H 成交额')}</span><span>${tr('Last price','最新价格')}</span><span>${tr('24H change','24H 涨跌')}</span>`;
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

  const lastChangeValues = new Map();
  function changeMotionClass(symbol, value) {
    const previous = lastChangeValues.get(symbol);
    lastChangeValues.set(symbol, value);
    if (previous === undefined || !Number.isFinite(previous) || Math.abs(value - previous) < 0.0001) return '';
    return value > previous ? ' pulse-up' : ' pulse-down';
  }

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
      ? `24H volume ${volumeLabel(market.volume)} · ${market.name || base} · ${market.currency || 'USD'} reference`
      : `24H volume ${volumeLabel(market.volume)} · ${type === 'perpetual' ? 'Public futures market reference · research data' : (TRADEABLE.has(symbol) ? A.APEX_I18N?.translateText?.('Spot trading · live market data', '现货交易 · 实时行情') || 'Spot trading · live market data' : 'Public market reference')}`;
    const fav = favorites.has(symbol);
    const changeCell = hasChange
      ? `<span class="market-change ${change < 0 ? 'down' : change > 0 ? 'up' : ''}${changeMotionClass(symbol, change)}" aria-label="24-hour change ${change.toFixed(2)} percent">${change > 0 ? '+' : change < 0 ? '−' : ''}${Math.abs(change).toFixed(2)}%</span>`
      : `<span class="market-static-note">${A.APEX_I18N?.translateText?.('Quote pending','行情待更新') || 'Quote pending'}</span>`;
    return `<tr data-symbol="${symbol}" class="market-row"><td><div class="market-asset">${badge(symbol)}<span class="market-asset-copy"><strong class="notranslate" translate="no">${pairName(symbol)}</strong><small>${vol}</small></span></div></td><td class="right">${price}</td><td class="right"><span class="notranslate" translate="no">${changeCell}</span></td><td class="right"><button type="button" class="market-fav ${fav ? 'active' : ''}" data-favorite-toggle="${symbol}" aria-label="${fav ? 'Remove from' : 'Add to'} favorites">${fav ? '★' : '☆'}</button></td></tr>`;
  }

  function render() {
    const tbody = A.el('market-list');
    if (!tbody) return;
    const query = marketFilter.toLowerCase();
    let rows = [];
    if (type === 'spot') {
      rows = markets.filter(m => !query || pairName(m.symbol).toLowerCase().includes(query));
      const baseOf = item => item.symbol.replace(/USDT$/,'');
      const bySymbol = new Map([...FALLBACK_SPOT,...markets].map(item => [item.symbol,item]));
      const categoryRows = symbols => symbols.map(base => bySymbol.get(base+'USDT') || {symbol:base+'USDT',price:null,change:null,volume:0});
      if (sortMode === 'majors') rows = categoryRows(['BTC','ETH','BNB','SOL','XRP','ADA','DOGE','TRX','AVAX','LINK']);
      else if (sortMode === 'gainers') { const changeOf=m=>m.changePercent??m.change; const gainers=[...markets].filter(m=>changeOf(m)!==null&&changeOf(m)!==undefined&&Number.isFinite(Number(changeOf(m)))); rows=gainers.length?gainers.sort((a,b)=>Number(changeOf(b))-Number(changeOf(a))):[...FALLBACK_SPOT]; }
      else if (sortMode === 'ai') rows = categoryRows(['FET','RENDER','TAO','NEAR','ICP','FIL','GRT','ARKM']);
      else if (sortMode === 'meme') rows = categoryRows(['DOGE','PEPE','SHIB','WIF','BONK','FLOKI']);
      else if (sortMode === 'tradfi') rows = [...rwaMarkets];
      else if (sortMode === 'volume') rows.sort((a,b) => (b.volume||0) - (a.volume||0));
    } else if (type === 'favorites') {
      rows = [...markets, ...perpetualMarkets, ...rwaMarkets, ...macroMarkets.filter(item => ['XAUUSD','XAGUSD'].includes(item.symbol))].filter((m,index,all) => favorites.has(m.symbol) && all.findIndex(x => x.symbol === m.symbol) === index && (!query || [pairName(m.symbol),m.name,m.ticker].some(value => String(value || '').toLowerCase().includes(query))));
    } else if (type === 'perpetual') {
      rows = perpetualMarkets.filter(m => !query || pairName(m.symbol).toLowerCase().includes(query));
      if (sortMode === 'gainers') rows.sort((a,b) => b.change - a.change);
      else if (sortMode === 'volume') rows.sort((a,b) => b.volume - a.volume);
    } else if (type === 'rwa') {
      rows = [...rwaMarkets].filter(item => [item.symbol, item.ticker, item.name].some(value => String(value).toLowerCase().includes(query)));
    } else {
      rows = macroMarkets.filter(item => [item.symbol, item.name, item.category].some(value => String(value).toLowerCase().includes(query)));
    }
    const count = viewCount(type === 'spot' ? rows.length : rows.length);
    document.querySelectorAll('[data-market-filter]').forEach(button => button.classList.toggle('active', button.dataset.marketFilter === sortMode));
    let favoritesNote = document.getElementById('market-favorites-note');
    if (type === 'favorites') {
      if (!favoritesNote) A.el('market-list')?.closest('.panel')?.querySelector('.table-scroll')?.insertAdjacentHTML('beforebegin','<p id="market-favorites-note" class="market-favorites-note">★ Default popular favorites · tap the star to customize</p>');
      favoritesNote = document.getElementById('market-favorites-note');
      if (favoritesNote) favoritesNote.textContent = favoritesAreDefault ? '★ Default popular favorites · tap the star to customize' : '★ Your selected favorites · tap ☆ on any market to add it';
    } else favoritesNote?.remove();
    const emptyMessage = type === 'favorites'
      ? 'Your Favorites list is empty. Tap ☆ beside any market to add it here.'
      : type === 'rwa' || type === 'macro'
        ? 'Public market reference data is updating. Refresh the market list shortly.'
        : type === 'perpetual'
          ? 'Public derivatives market data is updating. Review the supported instruments in the trade interface.'
          : 'No matching spot markets. Check the symbol or clear your search.';
    const body = rows.length ? rows.map(m => marketRow(m, type === 'rwa' || type === 'macro' || (type === 'favorites' && (rwaMarkets.some(item => item.symbol === m.symbol) || macroMarkets.some(item => item.symbol === m.symbol))))).join('') : '<tr><td colspan="4" class="empty market-empty-state"><span>—</span><strong>' + emptyMessage + '</strong></td></tr>';
    tbody.innerHTML = body;
    const hot = A.el('hot-markets');
    if (hot && type === 'spot') hot.innerHTML = markets.slice(0,6).map(m => {
      const hasPrice = Number.isFinite(Number(m.price)) && Number(m.price) > 0;
      const hasChange = m.change !== null && m.change !== undefined && Number.isFinite(Number(m.change));
      const change = hasChange ? Number(m.change) : 0;
      return `<tr class="market-row" data-symbol="${m.symbol}"><td><div class="market-asset">${badge(m.symbol)}<strong class="notranslate" translate="no">${pairName(m.symbol)}</strong></div></td><td class="right num">${hasPrice ? fmt(m.price,Number(m.price)<1?6:2) : '—'}</td><td class="right">${hasChange ? `<span class="market-change ${change<0?'down':change>0?'up':''}${changeMotionClass(m.symbol, change)}" aria-label="24-hour change ${change.toFixed(2)} percent">${change>0?'+':change<0?'−':''}${Math.abs(change).toFixed(2)}%</span>` : '<span class="market-static-note">Quote pending</span>'}</td><td class="right">${volumeLabel(m.volume)}</td></tr>`;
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
        const previous = new Map(markets.map(item => [item.symbol,item]));
        markets = rows.map(item => {
          const prior = previous.get(item.symbol);
          return {...item, change:Number.isFinite(Number(item.change)) && item.change!==0 ? item.change : (prior?.change ?? null)};
        }).sort((a,b) => (preferred.has(a.symbol) ? -100000+preferred.get(a.symbol) : 0) - (preferred.has(b.symbol) ? -100000+preferred.get(b.symbol) : 0) || b.volume-a.volume).slice(0,100);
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
      const endpoints = [
        'https://api.binance.com/api/v3/ticker/24hr',
        'https://data-api.binance.vision/api/v3/ticker/24hr',
        'https://api1.binance.com/api/v3/ticker/24hr',
        'https://api2.binance.com/api/v3/ticker/24hr'
      ];
      let tickers = null, source = '';
      let lastError = null;
      for (const endpoint of endpoints) {
        try {
          const response = await fetch(endpoint, {cache:'no-store', signal:AbortSignal.timeout(9000)});
          if (!response.ok) throw new Error(`Market feed returned ${response.status}`);
          const payload = await response.json();
          if (!Array.isArray(payload) || !payload.length) throw new Error('Market feed returned no ticker data');
          tickers = payload; source = endpoint.includes('data-api') ? 'Binance market-data mirror' : 'Binance';
          break;
        } catch (error) { lastError = error; }
      }
      if (!tickers) throw lastError || new Error('All public market feeds are unavailable');
      const preferred = new Map(BASES.map((base,index) => [`${base}USDT`, index]));
      const liquid = tickers.filter(t => t.symbol?.endsWith('USDT') && Number(t.lastPrice) > 0 && Number(t.quoteVolume) > 100000)
        .sort((a,b) => (preferred.has(a.symbol) ? -100000 + preferred.get(a.symbol) : 0) - (preferred.has(b.symbol) ? -100000 + preferred.get(b.symbol) : 0) || Number(b.quoteVolume)-Number(a.quoteVolume))
        .slice(0,100)
        .map(t => {
          const pct = Number(t.priceChangePercent);
          return {symbol:t.symbol,price:Number(t.lastPrice),change:Number.isFinite(pct)?pct:null,volume:Number(t.quoteVolume)||0};
        });
      if (!liquid.length) throw new Error('No eligible spot market tickers were returned');
      markets = liquid;
      A.state.markets = markets;
      A.updatePortfolioValue?.();
      if (connection) { connection.textContent = `Live · ${source}`; connection.classList.add('live'); }
      render();
      if (!markets.some(m => m.symbol === String(A.state.selected || '').replace('/',''))) A.state.selected = 'BTC/USDT';
      const current = markets.find(m => m.symbol === String(A.state.selected || '').replace('/',''));
      if (current && A.el('trade-last')) A.el('trade-last').textContent = A.format ? A.format(current.price,current.price<1?8:2) : fmt(current.price, current.price<1?8:2);
      if (document.querySelector('[data-view="trade"].active')) A.updateTradeMarket?.();
    } catch (error) {
      console.info('Market feed unavailable', error.message);
      if (connection) { connection.textContent = document.documentElement.lang === 'zh-CN' ? '行情源暂时中断 · 正在重试' : 'Market feed unavailable · retrying'; connection.classList.remove('live'); }
      if (!markets.length) {
        const message = document.documentElement.lang === 'zh-CN' ? '公开行情数据正在更新，系统将自动刷新。' : 'Public market data is updating. Automatic refresh is active.';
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
        const price = Number(item.price) > 0 ? `$${fmt(item.price, 2)} ${item.currency || 'USD'}` : 'Waiting for quote update';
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
      type = raw; sortMode = 'all'; marketFilter = ''; if (A.el('market-search')) A.el('market-search').value = '';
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
      sortMode = button.dataset.marketFilter; marketFilter = ''; if (A.el('market-search')) A.el('market-search').value = '';
      document.querySelectorAll('[data-market-filter]').forEach(b => b.classList.toggle('active', b === button));
      render();
    }));
    function goToTrade(symbol, tvSymbol, label, item, tradeable) {
      const pair = symbol === 'XAUUSD' ? 'XAU/USD' : symbol === 'XAGUSD' ? 'XAG/USD' : pairName(symbol);
      A.state.selected = pair;
      A.marketReference = { symbol:pair, label:label || pair, price:Number(item?.price), tradeable:Boolean(tradeable), tvSymbol };
      A.chartSymbol = tvSymbol;
      A._chartOrderPair = pair;
      const select = A.el('trade-chart-symbol');
      if (select && !Array.from(select.options).some(option => option.value === tvSymbol)) {
        const option = document.createElement('option');
        option.value = tvSymbol;
        option.textContent = (label || pair) + ' · Public reference';
        select.add(option, 0);
      }
      if (select) select.value = tvSymbol;
      history.replaceState(null, '', '#trade');
      A.setTab?.('trade');
    }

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
        : isPerpetual ? 'Binance USD-M perpetual public market reference · market research'
        : canTrade ? 'Public spot quote · account order request available'
        : 'Public spot quote · market reference';
      const action = canTrade
        ? '<button type="button" class="button primary full" data-market-open-trade="' + symbol + '">Open APEX internal order ticket</button>'
        : '<button type="button" class="button quiet full" disabled>Market reference</button>';
      const tvSymbol = isRwa ? item.exchange + ':' + item.ticker : isMacro ? item.tradingview : 'BINANCE:' + symbol + (isPerpetual ? '.P' : '');
      A.openPage('Market details', '<section class="page-intro"><p class="eyebrow">MARKET DETAILS</p><h2>' + label + '</h2><p class="muted">' + source + '</p></section><section class="panel"><div class="panel-heading"><h2>Latest reference price</h2><strong class="num">' + price + '</strong></div><div class="metric-grid"><article class="metric-card"><small>24h change</small><strong>' + change + '</strong></article><article class="metric-card"><small>Market</small><strong>' + (isRwa ? 'Equity reference' : isMacro ? item.category : isPerpetual ? 'Perpetual' : 'Spot') + '</strong></article></div><div id="market-detail-tv-chart" class="chart" aria-label="TradingView market reference chart"></div><p class="fine-print">' + (isRwa ? 'RWA market references provide market context. Issuance, authorization, backing, custody and tradability follow the relevant verified product documentation.' : isMacro ? 'Public market reference data may be delayed; APEX order prices are confirmed through the platform order review process.' : isPerpetual ? 'Public derivatives data supports market research. APEX order support is limited to the instruments displayed as available in the trade interface.' : canTrade ? 'Orders use public reference quotes; account balance changes are recorded after the platform review process.' : 'This market is provided for reference and research. Orderable instruments are listed in the APEX trade interface.') + '</p>' + action + '</section>');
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
      if (pick.classList.contains('market-pulse-card')) {
        event.preventDefault();
        event.stopImmediatePropagation();
        const map = {
          'BINANCE:BTCUSDT': { symbol:'BTCUSDT', label:'BTC/USDT', item:markets.find(x=>x.symbol==='BTCUSDT'), tradeable:true },
          'OANDA:XAUUSD': { symbol:'XAUUSD', label:'XAU/USD · Gold', item:macroMarkets.find(x=>x.symbol==='XAUUSD'), tradeable:false },
          'NASDAQ:NVDA': { symbol:'NVDA', label:'NVDA · NVIDIA', item:rwaMarkets.find(x=>x.symbol==='NVDA'), tradeable:false }
        };
        const selected = map[symbol];
        if (selected) goToTrade(selected.symbol, symbol, selected.label, selected.item, selected.tradeable);
        return;
      }
      const targetId=pick.closest('[data-rwa-panel="rwa"]') ? 'rwa-tv-chart-secondary' : pick.closest('#rwa-chart-picks,[data-view="rwa"]') ? 'rwa-tv-chart' : 'markets-tv-chart';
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
      const spot=markets.find(item=>item.symbol===symbol);
      const perpetual=perpetualMarkets.find(item=>item.symbol===symbol);
      const isPerpetual=type==='perpetual' || (!spot && Boolean(perpetual));
      const item=spot || perpetual || equity || macro;
      const tvSymbol=equity ? equity.exchange+':'+equity.ticker : macro ? macro.tradingview : 'BINANCE:'+symbol+(isPerpetual?'.P':'');
      const label=equity ? (equity.ticker+' · '+equity.name) : macro ? (symbol==='XAUUSD'?'XAU/USD · Gold':symbol==='XAGUSD'?'XAG/USD · Silver':macro.name) : pairName(symbol);
      const canTrade=Boolean(spot && TRADEABLE.has(symbol) && !isPerpetual);
      goToTrade(symbol,tvSymbol,label,item,canTrade);
    }, true);
  }
  // Deferred scripts run after parsing, so paint local fallback data immediately.
  try { initMarkets(); } catch (error) { console.error('APEX Markets initialization failed', error); }
  document.addEventListener('DOMContentLoaded', () => { try { initMarkets(); } catch (error) { console.error('APEX Markets initialization failed', error); } });
})();
