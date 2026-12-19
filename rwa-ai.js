(() => {
  'use strict';
  const A = window.APEX;
  if (!A || window.__APEX_RWA_AI_READY__) return;
  window.__APEX_RWA_AI_READY__ = true;
  const q = (selector) => document.querySelector(selector);
  const prefix = String.fromCharCode(36);
  function paint(attribute, key, quote, field) {
    const nodes = document.querySelectorAll('[' + attribute + '="' + key + '"]');
    nodes.forEach(node => {
      const value = Number(quote && quote[field]);
      if (field === 'price' || field === 'lastPrice') {
        node.textContent = Number.isFinite(value) && value > 0 ? prefix + value.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:value < 1 ? 6 : 2}) : '—';
      } else if (Number.isFinite(value)) {
        node.textContent = (value > 0 ? '+' : '') + value.toFixed(2) + '%';
        node.classList.remove('pending','up','down');
        node.classList.add(value < 0 ? 'down' : 'up');
      } else {
        node.textContent = document.documentElement.lang.startsWith('zh') ? '等待报价' : 'Quote pending';
        node.classList.remove('up','down'); node.classList.add('pending');
      }
    });
  }
  async function refresh() {
    const status = q('#rwa-quote-status');
    try {
      const pair = await Promise.all([
        fetch(A.API + '/api/market-data/equities',{cache:'no-store'}).then(r=>{if(!r.ok)throw new Error('Equity quotes unavailable');return r.json();}),
        fetch(A.API + '/api/market-data/macro',{cache:'no-store'}).then(r=>{if(!r.ok)throw new Error('Macro quotes unavailable');return r.json();})
      ]);
      const equities = new Map((pair[0].quotes || []).map(item => [item.symbol,item]));
      const macros = new Map((pair[1].quotes || []).map(item => [item.symbol,item]));
      ['NVDA','TSLA','AAPL','MSFT','SPY','QQQ'].forEach(key=>{const item=equities.get(key);paint('data-rwa-price',key,item,'price');paint('data-rwa-change',key,item,'changePercent');});
      ['XAUUSD','XAGUSD'].forEach(key=>{const item=macros.get(key);paint('data-rwa-price',key,item,'price');paint('data-rwa-change',key,item,'changePercent');});
      paint('data-pulse-price','NVDA',equities.get('NVDA'),'price');paint('data-pulse-change','NVDA',equities.get('NVDA'),'changePercent');
      paint('data-pulse-price','XAUUSD',macros.get('XAUUSD'),'price');paint('data-pulse-change','XAUUSD',macros.get('XAUUSD'),'changePercent');
      if(status)status.textContent=document.documentElement.lang.startsWith('zh')?'公开行情已更新':'Public quotes updated';
    } catch(error) { console.info('RWA quote update unavailable',error.message);if(status)status.textContent=document.documentElement.lang.startsWith('zh')?'行情暂不可用':'Quotes unavailable'; }
    const tokens=['RENDER','FET','TAO','NEAR','WLD'];
    const tokenRows=await Promise.all(tokens.map(async symbol=>{try{const response=await fetch('https://api.binance.com/api/v3/ticker/24hr?symbol='+symbol+'USDT',{cache:'no-store'});if(!response.ok)throw new Error('No public pair');return [symbol,await response.json()];}catch(_){return [symbol,null];}}));
    tokenRows.forEach(([symbol,item])=>{paint('data-ai-price',symbol,item?{price:item.lastPrice}:null,'price');paint('data-ai-change',symbol,item?{changePercent:item.priceChangePercent}:null,'changePercent');});
    try {const response=await fetch('https://api.binance.com/api/v3/ticker/24hr?symbol=BTCUSDT',{cache:'no-store'});if(response.ok){const item=await response.json();paint('data-pulse-price','BTCUSDT',{price:item.lastPrice},'price');paint('data-pulse-change','BTCUSDT',{changePercent:item.priceChangePercent},'changePercent');}}catch(error){console.info('BTC pulse update unavailable',error.message);}
  }
  function setLanguage() {
    const lang=document.documentElement.lang||'en';
    const zh=lang.startsWith('zh');
    const dict={
      'zh-CN':['市场行情','搜索交易代码，如 BTC / NVDA / XAU',['全部概览','RWA 现实资产','AI 智能与量化'],'以上为第三方公开市场参考数据，不代表 APEX 发行、托管或提供可交易证券。行情可能延迟，不构成投资建议。',['BTC/USDT · 比特币','XAU/USD · 黄金','NVDA · 英伟达']],
      'zh-TW':['市場行情','搜尋交易代碼，例如 BTC / NVDA / XAU',['全部概覽','RWA 現實資產','AI 智能與量化'],'以上為第三方公開市場參考資料，不代表 APEX 發行、託管或提供可交易證券。行情可能延遲，不構成投資建議。',['BTC/USDT · 比特幣','XAU/USD · 黃金','NVDA · 輝達']],
      ja:['マーケット概要','銘柄を検索（BTC / NVDA / XAU）',['すべて','RWA 実物資産','AI・クオンツ'],'第三者の公開市場参考データです。APEXが発行・保管・取引を提供する証券ではありません。価格は遅延する場合があり、投資助言ではありません。',['BTC/USDT · ビットコイン','XAU/USD · 金','NVDA · NVIDIA']],
      ko:['시장 개요','종목 검색 (BTC / NVDA / XAU)',['전체 개요','RWA 실물자산','AI·퀀트'],'제3자 공개 시장 참고 데이터입니다. APEX가 발행·수탁하거나 거래를 제공하는 증권이 아닙니다. 시세는 지연될 수 있으며 투자 조언이 아닙니다.',['BTC/USDT · 비트코인','XAU/USD · 금','NVDA · 엔비디아']],
      vi:['Tổng quan thị trường','Tìm mã, ví dụ BTC / NVDA / XAU',['Tổng quan','Tài sản RWA','AI & Định lượng'],'Dữ liệu tham khảo thị trường công khai từ bên thứ ba. Không đại diện cho chứng khoán do APEX phát hành, lưu ký hoặc cung cấp giao dịch. Giá có thể bị trễ và không phải lời khuyên đầu tư.',['BTC/USDT · Bitcoin','XAU/USD · Vàng','NVDA · NVIDIA']],
      th:['ภาพรวมตลาด','ค้นหาสัญลักษณ์ เช่น BTC / NVDA / XAU',['ภาพรวมทั้งหมด','สินทรัพย์ RWA','AI และควอนต์'],'ข้อมูลอ้างอิงตลาดสาธารณะจากบุคคลที่สาม ไม่ใช่หลักทรัพย์ที่ APEX ออกหรือให้บริการซื้อขาย ราคาอาจล่าช้าและไม่ใช่คำแนะนำการลงทุน',['BTC/USDT · Bitcoin','XAU/USD · ทองคำ','NVDA · NVIDIA']],
      id:['Ikhtisar pasar','Cari simbol, mis. BTC / NVDA / XAU',['Ikhtisar','Aset dunia nyata','AI & Kuantitatif'],'Data referensi pasar publik pihak ketiga. Bukan sekuritas yang diterbitkan, disimpan, atau ditawarkan untuk diperdagangkan oleh APEX. Harga dapat tertunda dan bukan nasihat investasi.',['BTC/USDT · Bitcoin','XAU/USD · Emas','NVDA · NVIDIA']],
      es:['Resumen del mercado','Buscar símbolo, p. ej. BTC / NVDA / XAU',['Resumen','Activos reales RWA','IA y cuantitativo'],'Datos públicos de mercado de terceros. No representan valores emitidos, custodiados ni negociables por APEX. Las cotizaciones pueden retrasarse y no son asesoramiento financiero.',['BTC/USDT · Bitcoin','XAU/USD · Oro','NVDA · NVIDIA']],
      ru:['Обзор рынка','Поиск символа, например BTC / NVDA / XAU',['Обзор','Реальные активы RWA','ИИ и квантовые стратегии'],'Публичные справочные данные третьих сторон. Это не ценные бумаги, выпущенные, хранимые или предлагаемые APEX для торговли. Котировки могут задерживаться и не являются рекомендацией.',['BTC/USDT · Bitcoin','XAU/USD · Золото','NVDA · NVIDIA']],
      ar:['نظرة عامة على السوق','ابحث عن رمز مثل BTC / NVDA / XAU',['نظرة عامة','أصول RWA الحقيقية','الذكاء الاصطناعي والكمي'],'بيانات مرجعية عامة للسوق من جهات خارجية. لا تمثل أوراقاً مالية أصدرتها أو تحفظها أو تتيح APEX تداولها. قد تتأخر الأسعار ولا تُعد نصيحة استثمارية',['BTC/USDT · Bitcoin','XAU/USD · الذهب','NVDA · NVIDIA']]
    };
    const t=dict[lang]||['Market overview','Search symbols, e.g. BTC / NVDA / XAU',['Overview','Real-world assets','AI & Quantitative'],'Third-party public market references only. They do not represent securities issued, custodied or offered for trading by APEX. Quotes may be delayed and are not investment advice.',['BTC/USDT · Bitcoin','XAU/USD · Gold','NVDA · NVIDIA']];
    const market=q('[data-view="markets"]');if(market){const h=market.querySelector('.page-heading h1');if(h)h.textContent=t[0];const input=market.querySelector('#market-search');if(input)input.placeholder=t[1];market.querySelectorAll('.market-pulse-card small').forEach((node,i)=>node.textContent=t[4][i]);}
    const rwa=q('[data-view="rwa"]');if(rwa){rwa.querySelectorAll('[data-rwa-section]').forEach((node,i)=>node.textContent=t[2][i]);rwa.querySelectorAll('[data-rwa-legal]').forEach(node=>node.textContent=t[3]);}
  }

  async function loadAiStockHistory(){
    const node=q('#ai-stock-application-history');if(!node)return;
    const zh=document.documentElement.lang.startsWith('zh');
    if(!A.state.session?.access_token){node.textContent=zh?'登录后查看申请记录与内部持仓。':'Sign in to view application history and internal positions.';return;}
    try{
      const results=await Promise.all([A.api('/api/ai/stock-applications'),A.api('/api/ai/stock-positions')]);
      const applications=results[0].applications||[],positions=results[1].positions||[];
      node.replaceChildren();
      if(positions.length){
        const heading=document.createElement('h3');heading.textContent=zh?'内部股票持仓':'Internal paper-equity positions';node.appendChild(heading);
        positions.forEach(item=>{
          const row=document.createElement('div');row.className='order-row';
          const label=document.createElement('span');label.textContent=String(item.symbol)+' · '+Number(item.quantity).toLocaleString(undefined,{maximumFractionDigits:8})+(zh?' 股':' shares');
          const note=document.createElement('small');note.textContent=(zh?'申请参考均价 
          row.append(label,note);node.appendChild(row);
        });
      }
      const heading=document.createElement('h3');heading.textContent=zh?'申请记录':'Application history';node.appendChild(heading);
      if(!applications.length){const empty=document.createElement('p');empty.className='muted';empty.textContent=zh?'暂无 AI 选股申请。':'No AI stock applications yet.';node.appendChild(empty);}
      applications.forEach(item=>{
        const row=document.createElement('div');row.className='order-row';
        const label=document.createElement('span');const status=zh?(item.status==='pending'?'待审核':item.status==='approved'?'已批准 · 内部持仓已更新':'已拒绝 · 余额已解冻'):(item.status==='pending'?'Pending review':item.status==='approved'?'Approved · internal ledger updated':'Rejected · reserved balance released');label.textContent=String(item.symbol)+' · '+Number(item.amount_usdt).toLocaleString()+' USDT · '+status;
        const note=document.createElement('small');note.textContent=new Date(item.created_at).toLocaleString();
        row.append(label,note);node.appendChild(row);
      });
    }catch(error){node.textContent=String(error.message||(zh?'申请记录暂不可用':'Application history is temporarily unavailable'));}
  }
  function bindTabs() {
    const root=q('[data-view="rwa"]');if(!root||root.dataset.rwaAiReady)return;root.dataset.rwaAiReady='1';
    root.addEventListener('click',event=>{const tab=event.target.closest('[data-rwa-section]');if(tab){const key=tab.dataset.rwaSection;root.querySelectorAll('[data-rwa-section]').forEach(node=>node.classList.toggle('active',node===tab));root.querySelectorAll('[data-rwa-panel]').forEach(node=>node.classList.toggle('active',node.dataset.rwaPanel===key));refresh();return;}});
    root.addEventListener('submit',async event=>{
      const form=event.target.closest('#ai-stock-application-form');if(!form)return;
      event.preventDefault();
      if(!A.state.session?.access_token){A.showAuth?.('login');return;}
      const button=form.querySelector('button[type="submit"]'),message=root.querySelector('#ai-stock-application-message');
      const values=Object.fromEntries(new FormData(form).entries());
      const requestId=window.crypto?.randomUUID?.()||('xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==='x'?r:(r&3|8)).toString(16);}));
      button.disabled=true;button.textContent='正在提交…';
      try{
        const result=await A.api('/api/ai/stock-applications',{method:'POST',body:JSON.stringify({symbol:values.symbol,strategy:values.strategy,amount:values.amount,clientRequestId:requestId})});
        message.textContent='申请已提交并进入管理员审核队列。冻结金额：'+values.amount+' USDT。参考价格：'+Number(result.reference?.price||0).toLocaleString(undefined,{maximumFractionDigits:4})+' USD。批准后仅更新 APEX 内部账本，不代表真实券商成交或证券托管。';
        A.notify?.('AI 选股申请已提交');
        form.reset();await loadAiStockHistory();
      }catch(error){message.textContent=error.message||'申请提交失败，请检查内部账本可用余额后重试。';A.notify?.(message.textContent);}
      finally{button.disabled=false;button.textContent='提交建仓申请';}
    });

  }
  A.rwaChartSymbol='NASDAQ:NVDA';
  A.mountTradingViewChart=(symbol,interval='60',targetId='rwa-tv-chart')=>{
    const target=q('#'+targetId);if(!target)return;
    const chartSymbol=String(symbol||'NASDAQ:NVDA');
    if(targetId==='rwa-tv-chart'||targetId==='rwa-tv-chart-secondary')A.rwaChartSymbol=chartSymbol;
    const params=new URLSearchParams({symbol:chartSymbol,interval:String(interval||'60'),theme:'dark',style:'1',locale:'en',toolbarbg:'#070D19',enable_publishing:'0',hide_top_toolbar:'0',hide_side_toolbar:'1',allow_symbol_change:'0',saveimage:'0',calendar:'0',details:'0',hotlist:'0',withdateranges:'1',hideideas:'1'});
    target.style.display='block';target.style.height='390px';target.style.padding='0';target.style.overflow='hidden';
    target.innerHTML='<iframe title="TradingView '+chartSymbol+' market chart" src="https://www.tradingview.com/widgetembed/?'+params.toString()+'" style="display:block;width:100%;height:100%;border:0" allowfullscreen loading="eager"></iframe>';
  };
  bindTabs();setLanguage();loadAiStockHistory();
  A.mountTradingViewChart('NASDAQ:NVDA','60','rwa-tv-chart');
  A.mountTradingViewChart('NASDAQ:NVDA','60','rwa-tv-chart-secondary');
  q('[data-view="rwa"] [data-tv-symbol="NASDAQ:NVDA"]')?.classList.add('active');
  const rwaPage=q('[data-view="rwa"]');
  if(rwaPage)new MutationObserver(()=>{if(rwaPage.classList.contains('active'))A.mountTradingViewChart(A.rwaChartSymbol||'NASDAQ:NVDA','60','rwa-tv-chart');}).observe(rwaPage,{attributes:true,attributeFilter:['class']});
  new MutationObserver(setLanguage).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  q('#language-switch')?.addEventListener('change',setLanguage);
  document.addEventListener('DOMContentLoaded',setLanguage,{once:true});
  refresh();window.setInterval(refresh,60000);
  function bindTabs() {
    const root=q('[data-view="rwa"]');if(!root||root.dataset.rwaAiReady)return;root.dataset.rwaAiReady='1';
    root.addEventListener('click',event=>{const tab=event.target.closest('[data-rwa-section]');if(tab){const key=tab.dataset.rwaSection;root.querySelectorAll('[data-rwa-section]').forEach(node=>node.classList.toggle('active',node===tab));root.querySelectorAll('[data-rwa-panel]').forEach(node=>node.classList.toggle('active',node.dataset.rwaPanel===key));refresh();return;}});
    root.addEventListener('submit',async event=>{
      const form=event.target.closest('#ai-stock-application-form');if(!form)return;
      event.preventDefault();
      if(!A.state.session?.access_token){A.showAuth?.('login');return;}
      const button=form.querySelector('button[type="submit"]'),message=root.querySelector('#ai-stock-application-message');
      const values=Object.fromEntries(new FormData(form).entries());
      const requestId=window.crypto?.randomUUID?.()||('xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==='x'?r:(r&3|8)).toString(16);}));
      button.disabled=true;button.textContent='正在提交…';
      try{
        const result=await A.api('/api/ai/stock-applications',{method:'POST',body:JSON.stringify({symbol:values.symbol,strategy:values.strategy,amount:values.amount,clientRequestId:requestId})});
        message.textContent='申请已提交并进入管理员审核队列。冻结金额：'+values.amount+' USDT。参考价格：'+Number(result.reference?.price||0).toLocaleString(undefined,{maximumFractionDigits:4})+' USD。批准后仅更新 APEX 内部账本，不代表真实券商成交或证券托管。';
        A.notify?.('AI 选股申请已提交');
        form.reset();await loadAiStockHistory();
      }catch(error){message.textContent=error.message||'申请提交失败，请检查内部账本可用余额后重试。';A.notify?.(message.textContent);}
      finally{button.disabled=false;button.textContent='提交建仓申请';}
    });

  }
  A.rwaChartSymbol='NASDAQ:NVDA';
  A.mountTradingViewChart=(symbol,interval='60',targetId='rwa-tv-chart')=>{
    const target=q('#'+targetId);if(!target)return;
    const chartSymbol=String(symbol||'NASDAQ:NVDA');
    if(targetId==='rwa-tv-chart'||targetId==='rwa-tv-chart-secondary')A.rwaChartSymbol=chartSymbol;
    const params=new URLSearchParams({symbol:chartSymbol,interval:String(interval||'60'),theme:'dark',style:'1',locale:'en',toolbarbg:'#070D19',enable_publishing:'0',hide_top_toolbar:'0',hide_side_toolbar:'1',allow_symbol_change:'0',saveimage:'0',calendar:'0',details:'0',hotlist:'0',withdateranges:'1',hideideas:'1'});
    target.style.display='block';target.style.height='390px';target.style.padding='0';target.style.overflow='hidden';
    target.innerHTML='<iframe title="TradingView '+chartSymbol+' market chart" src="https://www.tradingview.com/widgetembed/?'+params.toString()+'" style="display:block;width:100%;height:100%;border:0" allowfullscreen loading="eager"></iframe>';
  };
  bindTabs();setLanguage();loadAiStockHistory();
  A.mountTradingViewChart('NASDAQ:NVDA','60','rwa-tv-chart');
  A.mountTradingViewChart('NASDAQ:NVDA','60','rwa-tv-chart-secondary');
  q('[data-view="rwa"] [data-tv-symbol="NASDAQ:NVDA"]')?.classList.add('active');
  const rwaRoot=q('[data-view="rwa"]');
  if(rwaRoot)new MutationObserver(()=>{if(rwaRoot.classList.contains('active'))A.mountTradingViewChart(A.rwaChartSymbol||'NASDAQ:NVDA','60','rwa-tv-chart');}).observe(rwaRoot,{attributes:true,attributeFilter:['class']});
  new MutationObserver(setLanguage).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  q('#language-switch')?.addEventListener('change',setLanguage);
  document.addEventListener('DOMContentLoaded',setLanguage,{once:true});
  refresh();window.setInterval(refresh,60000);
})();:'Average reference price 
          row.append(label,note);node.appendChild(row);
        });
      }
      const heading=document.createElement('h3');heading.textContent='申请记录';node.appendChild(heading);
      if(!applications.length){const empty=document.createElement('p');empty.className='muted';empty.textContent='暂无 AI 选股申请。';node.appendChild(empty);}
      applications.forEach(item=>{
        const row=document.createElement('div');row.className='order-row';
        const label=document.createElement('span');label.textContent=String(item.symbol)+' · '+Number(item.amount_usdt).toLocaleString()+' USDT · '+(item.status==='pending'?'待审核':item.status==='approved'?'已批准 · 内部持仓已更新':'已拒绝 · 余额已解冻');
        const note=document.createElement('small');note.textContent=new Date(item.created_at).toLocaleString();
        row.append(label,note);node.appendChild(row);
      });
    }catch(error){node.textContent=String(error.message||'申请记录暂不可用');}
  }
  function bindTabs() {
    const root=q('[data-view="rwa"]');if(!root||root.dataset.rwaAiReady)return;root.dataset.rwaAiReady='1';
    root.addEventListener('click',event=>{const tab=event.target.closest('[data-rwa-section]');if(tab){const key=tab.dataset.rwaSection;root.querySelectorAll('[data-rwa-section]').forEach(node=>node.classList.toggle('active',node===tab));root.querySelectorAll('[data-rwa-panel]').forEach(node=>node.classList.toggle('active',node.dataset.rwaPanel===key));refresh();return;}});
    root.addEventListener('submit',async event=>{
      const form=event.target.closest('#ai-stock-application-form');if(!form)return;
      event.preventDefault();
      if(!A.state.session?.access_token){A.showAuth?.('login');return;}
      const button=form.querySelector('button[type="submit"]'),message=root.querySelector('#ai-stock-application-message');
      const values=Object.fromEntries(new FormData(form).entries());
      const requestId=window.crypto?.randomUUID?.()||('xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==='x'?r:(r&3|8)).toString(16);}));
      button.disabled=true;button.textContent='正在提交…';
      try{
        const result=await A.api('/api/ai/stock-applications',{method:'POST',body:JSON.stringify({symbol:values.symbol,strategy:values.strategy,amount:values.amount,clientRequestId:requestId})});
        message.textContent='申请已提交并进入管理员审核队列。冻结金额：'+values.amount+' USDT。参考价格：'+Number(result.reference?.price||0).toLocaleString(undefined,{maximumFractionDigits:4})+' USD。批准后仅更新 APEX 内部账本，不代表真实券商成交或证券托管。';
        A.notify?.('AI 选股申请已提交');
        form.reset();await loadAiStockHistory();
      }catch(error){message.textContent=error.message||'申请提交失败，请检查内部账本可用余额后重试。';A.notify?.(message.textContent);}
      finally{button.disabled=false;button.textContent='提交建仓申请';}
    });

  }
  A.rwaChartSymbol='NASDAQ:NVDA';
  A.mountTradingViewChart=(symbol,interval='60',targetId='rwa-tv-chart')=>{
    const target=q('#'+targetId);if(!target)return;
    const chartSymbol=String(symbol||'NASDAQ:NVDA');
    if(targetId==='rwa-tv-chart'||targetId==='rwa-tv-chart-secondary')A.rwaChartSymbol=chartSymbol;
    const params=new URLSearchParams({symbol:chartSymbol,interval:String(interval||'60'),theme:'dark',style:'1',locale:'en',toolbarbg:'#070D19',enable_publishing:'0',hide_top_toolbar:'0',hide_side_toolbar:'1',allow_symbol_change:'0',saveimage:'0',calendar:'0',details:'0',hotlist:'0',withdateranges:'1',hideideas:'1'});
    target.style.display='block';target.style.height='390px';target.style.padding='0';target.style.overflow='hidden';
    target.innerHTML='<iframe title="TradingView '+chartSymbol+' market chart" src="https://www.tradingview.com/widgetembed/?'+params.toString()+'" style="display:block;width:100%;height:100%;border:0" allowfullscreen loading="eager"></iframe>';
  };
  bindTabs();setLanguage();loadAiStockHistory();
  A.mountTradingViewChart('NASDAQ:NVDA','60','rwa-tv-chart');
  A.mountTradingViewChart('NASDAQ:NVDA','60','rwa-tv-chart-secondary');
  q('[data-view="rwa"] [data-tv-symbol="NASDAQ:NVDA"]')?.classList.add('active');
  const rwaPage=q('[data-view="rwa"]');
  if(rwaPage)new MutationObserver(()=>{if(rwaPage.classList.contains('active'))A.mountTradingViewChart(A.rwaChartSymbol||'NASDAQ:NVDA','60','rwa-tv-chart');}).observe(rwaPage,{attributes:true,attributeFilter:['class']});
  new MutationObserver(setLanguage).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  q('#language-switch')?.addEventListener('change',setLanguage);
  document.addEventListener('DOMContentLoaded',setLanguage,{once:true});
  refresh();window.setInterval(refresh,60000);
  function bindTabs() {
    const root=q('[data-view="rwa"]');if(!root||root.dataset.rwaAiReady)return;root.dataset.rwaAiReady='1';
    root.addEventListener('click',event=>{const tab=event.target.closest('[data-rwa-section]');if(tab){const key=tab.dataset.rwaSection;root.querySelectorAll('[data-rwa-section]').forEach(node=>node.classList.toggle('active',node===tab));root.querySelectorAll('[data-rwa-panel]').forEach(node=>node.classList.toggle('active',node.dataset.rwaPanel===key));refresh();return;}});
    root.addEventListener('submit',async event=>{
      const form=event.target.closest('#ai-stock-application-form');if(!form)return;
      event.preventDefault();
      if(!A.state.session?.access_token){A.showAuth?.('login');return;}
      const button=form.querySelector('button[type="submit"]'),message=root.querySelector('#ai-stock-application-message');
      const values=Object.fromEntries(new FormData(form).entries());
      const requestId=window.crypto?.randomUUID?.()||('xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==='x'?r:(r&3|8)).toString(16);}));
      button.disabled=true;button.textContent='正在提交…';
      try{
        const result=await A.api('/api/ai/stock-applications',{method:'POST',body:JSON.stringify({symbol:values.symbol,strategy:values.strategy,amount:values.amount,clientRequestId:requestId})});
        message.textContent='申请已提交并进入管理员审核队列。冻结金额：'+values.amount+' USDT。参考价格：'+Number(result.reference?.price||0).toLocaleString(undefined,{maximumFractionDigits:4})+' USD。批准后仅更新 APEX 内部账本，不代表真实券商成交或证券托管。';
        A.notify?.('AI 选股申请已提交');
        form.reset();await loadAiStockHistory();
      }catch(error){message.textContent=error.message||'申请提交失败，请检查内部账本可用余额后重试。';A.notify?.(message.textContent);}
      finally{button.disabled=false;button.textContent='提交建仓申请';}
    });

  }
  A.rwaChartSymbol='NASDAQ:NVDA';
  A.mountTradingViewChart=(symbol,interval='60',targetId='rwa-tv-chart')=>{
    const target=q('#'+targetId);if(!target)return;
    const chartSymbol=String(symbol||'NASDAQ:NVDA');
    if(targetId==='rwa-tv-chart'||targetId==='rwa-tv-chart-secondary')A.rwaChartSymbol=chartSymbol;
    const params=new URLSearchParams({symbol:chartSymbol,interval:String(interval||'60'),theme:'dark',style:'1',locale:'en',toolbarbg:'#070D19',enable_publishing:'0',hide_top_toolbar:'0',hide_side_toolbar:'1',allow_symbol_change:'0',saveimage:'0',calendar:'0',details:'0',hotlist:'0',withdateranges:'1',hideideas:'1'});
    target.style.display='block';target.style.height='390px';target.style.padding='0';target.style.overflow='hidden';
    target.innerHTML='<iframe title="TradingView '+chartSymbol+' market chart" src="https://www.tradingview.com/widgetembed/?'+params.toString()+'" style="display:block;width:100%;height:100%;border:0" allowfullscreen loading="eager"></iframe>';
  };
  bindTabs();setLanguage();loadAiStockHistory();
  A.mountTradingViewChart('NASDAQ:NVDA','60','rwa-tv-chart');
  A.mountTradingViewChart('NASDAQ:NVDA','60','rwa-tv-chart-secondary');
  q('[data-view="rwa"] [data-tv-symbol="NASDAQ:NVDA"]')?.classList.add('active');
  const rwaRoot=q('[data-view="rwa"]');
  if(rwaRoot)new MutationObserver(()=>{if(rwaRoot.classList.contains('active'))A.mountTradingViewChart(A.rwaChartSymbol||'NASDAQ:NVDA','60','rwa-tv-chart');}).observe(rwaRoot,{attributes:true,attributeFilter:['class']});
  new MutationObserver(setLanguage).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  q('#language-switch')?.addEventListener('change',setLanguage);
  document.addEventListener('DOMContentLoaded',setLanguage,{once:true});
  refresh();window.setInterval(refresh,60000);
})();)+Number(item.average_reference_price).toLocaleString(undefined,{maximumFractionDigits:4});
          row.append(label,note);node.appendChild(row);
        });
      }
      const heading=document.createElement('h3');heading.textContent='申请记录';node.appendChild(heading);
      if(!applications.length){const empty=document.createElement('p');empty.className='muted';empty.textContent='暂无 AI 选股申请。';node.appendChild(empty);}
      applications.forEach(item=>{
        const row=document.createElement('div');row.className='order-row';
        const label=document.createElement('span');label.textContent=String(item.symbol)+' · '+Number(item.amount_usdt).toLocaleString()+' USDT · '+(item.status==='pending'?'待审核':item.status==='approved'?'已批准 · 内部持仓已更新':'已拒绝 · 余额已解冻');
        const note=document.createElement('small');note.textContent=new Date(item.created_at).toLocaleString();
        row.append(label,note);node.appendChild(row);
      });
    }catch(error){node.textContent=String(error.message||'申请记录暂不可用');}
  }
  function bindTabs() {
    const root=q('[data-view="rwa"]');if(!root||root.dataset.rwaAiReady)return;root.dataset.rwaAiReady='1';
    root.addEventListener('click',event=>{const tab=event.target.closest('[data-rwa-section]');if(tab){const key=tab.dataset.rwaSection;root.querySelectorAll('[data-rwa-section]').forEach(node=>node.classList.toggle('active',node===tab));root.querySelectorAll('[data-rwa-panel]').forEach(node=>node.classList.toggle('active',node.dataset.rwaPanel===key));refresh();return;}});
    root.addEventListener('submit',async event=>{
      const form=event.target.closest('#ai-stock-application-form');if(!form)return;
      event.preventDefault();
      if(!A.state.session?.access_token){A.showAuth?.('login');return;}
      const button=form.querySelector('button[type="submit"]'),message=root.querySelector('#ai-stock-application-message');
      const values=Object.fromEntries(new FormData(form).entries());
      const requestId=window.crypto?.randomUUID?.()||('xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==='x'?r:(r&3|8)).toString(16);}));
      button.disabled=true;button.textContent='正在提交…';
      try{
        const result=await A.api('/api/ai/stock-applications',{method:'POST',body:JSON.stringify({symbol:values.symbol,strategy:values.strategy,amount:values.amount,clientRequestId:requestId})});
        message.textContent='申请已提交并进入管理员审核队列。冻结金额：'+values.amount+' USDT。参考价格：'+Number(result.reference?.price||0).toLocaleString(undefined,{maximumFractionDigits:4})+' USD。批准后仅更新 APEX 内部账本，不代表真实券商成交或证券托管。';
        A.notify?.('AI 选股申请已提交');
        form.reset();await loadAiStockHistory();
      }catch(error){message.textContent=error.message||'申请提交失败，请检查内部账本可用余额后重试。';A.notify?.(message.textContent);}
      finally{button.disabled=false;button.textContent='提交建仓申请';}
    });

  }
  A.rwaChartSymbol='NASDAQ:NVDA';
  A.mountTradingViewChart=(symbol,interval='60',targetId='rwa-tv-chart')=>{
    const target=q('#'+targetId);if(!target)return;
    const chartSymbol=String(symbol||'NASDAQ:NVDA');
    if(targetId==='rwa-tv-chart'||targetId==='rwa-tv-chart-secondary')A.rwaChartSymbol=chartSymbol;
    const params=new URLSearchParams({symbol:chartSymbol,interval:String(interval||'60'),theme:'dark',style:'1',locale:'en',toolbarbg:'#070D19',enable_publishing:'0',hide_top_toolbar:'0',hide_side_toolbar:'1',allow_symbol_change:'0',saveimage:'0',calendar:'0',details:'0',hotlist:'0',withdateranges:'1',hideideas:'1'});
    target.style.display='block';target.style.height='390px';target.style.padding='0';target.style.overflow='hidden';
    target.innerHTML='<iframe title="TradingView '+chartSymbol+' market chart" src="https://www.tradingview.com/widgetembed/?'+params.toString()+'" style="display:block;width:100%;height:100%;border:0" allowfullscreen loading="eager"></iframe>';
  };
  bindTabs();setLanguage();loadAiStockHistory();
  A.mountTradingViewChart('NASDAQ:NVDA','60','rwa-tv-chart');
  A.mountTradingViewChart('NASDAQ:NVDA','60','rwa-tv-chart-secondary');
  q('[data-view="rwa"] [data-tv-symbol="NASDAQ:NVDA"]')?.classList.add('active');
  const rwaPage=q('[data-view="rwa"]');
  if(rwaPage)new MutationObserver(()=>{if(rwaPage.classList.contains('active'))A.mountTradingViewChart(A.rwaChartSymbol||'NASDAQ:NVDA','60','rwa-tv-chart');}).observe(rwaPage,{attributes:true,attributeFilter:['class']});
  new MutationObserver(setLanguage).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  q('#language-switch')?.addEventListener('change',setLanguage);
  document.addEventListener('DOMContentLoaded',setLanguage,{once:true});
  refresh();window.setInterval(refresh,60000);
  function bindTabs() {
    const root=q('[data-view="rwa"]');if(!root||root.dataset.rwaAiReady)return;root.dataset.rwaAiReady='1';
    root.addEventListener('click',event=>{const tab=event.target.closest('[data-rwa-section]');if(tab){const key=tab.dataset.rwaSection;root.querySelectorAll('[data-rwa-section]').forEach(node=>node.classList.toggle('active',node===tab));root.querySelectorAll('[data-rwa-panel]').forEach(node=>node.classList.toggle('active',node.dataset.rwaPanel===key));refresh();return;}});
    root.addEventListener('submit',async event=>{
      const form=event.target.closest('#ai-stock-application-form');if(!form)return;
      event.preventDefault();
      if(!A.state.session?.access_token){A.showAuth?.('login');return;}
      const button=form.querySelector('button[type="submit"]'),message=root.querySelector('#ai-stock-application-message');
      const values=Object.fromEntries(new FormData(form).entries());
      const requestId=window.crypto?.randomUUID?.()||('xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==='x'?r:(r&3|8)).toString(16);}));
      button.disabled=true;button.textContent='正在提交…';
      try{
        const result=await A.api('/api/ai/stock-applications',{method:'POST',body:JSON.stringify({symbol:values.symbol,strategy:values.strategy,amount:values.amount,clientRequestId:requestId})});
        message.textContent='申请已提交并进入管理员审核队列。冻结金额：'+values.amount+' USDT。参考价格：'+Number(result.reference?.price||0).toLocaleString(undefined,{maximumFractionDigits:4})+' USD。批准后仅更新 APEX 内部账本，不代表真实券商成交或证券托管。';
        A.notify?.('AI 选股申请已提交');
        form.reset();await loadAiStockHistory();
      }catch(error){message.textContent=error.message||'申请提交失败，请检查内部账本可用余额后重试。';A.notify?.(message.textContent);}
      finally{button.disabled=false;button.textContent='提交建仓申请';}
    });

  }
  A.rwaChartSymbol='NASDAQ:NVDA';
  A.mountTradingViewChart=(symbol,interval='60',targetId='rwa-tv-chart')=>{
    const target=q('#'+targetId);if(!target)return;
    const chartSymbol=String(symbol||'NASDAQ:NVDA');
    if(targetId==='rwa-tv-chart'||targetId==='rwa-tv-chart-secondary')A.rwaChartSymbol=chartSymbol;
    const params=new URLSearchParams({symbol:chartSymbol,interval:String(interval||'60'),theme:'dark',style:'1',locale:'en',toolbarbg:'#070D19',enable_publishing:'0',hide_top_toolbar:'0',hide_side_toolbar:'1',allow_symbol_change:'0',saveimage:'0',calendar:'0',details:'0',hotlist:'0',withdateranges:'1',hideideas:'1'});
    target.style.display='block';target.style.height='390px';target.style.padding='0';target.style.overflow='hidden';
    target.innerHTML='<iframe title="TradingView '+chartSymbol+' market chart" src="https://www.tradingview.com/widgetembed/?'+params.toString()+'" style="display:block;width:100%;height:100%;border:0" allowfullscreen loading="eager"></iframe>';
  };
  bindTabs();setLanguage();loadAiStockHistory();
  A.mountTradingViewChart('NASDAQ:NVDA','60','rwa-tv-chart');
  A.mountTradingViewChart('NASDAQ:NVDA','60','rwa-tv-chart-secondary');
  q('[data-view="rwa"] [data-tv-symbol="NASDAQ:NVDA"]')?.classList.add('active');
  const rwaRoot=q('[data-view="rwa"]');
  if(rwaRoot)new MutationObserver(()=>{if(rwaRoot.classList.contains('active'))A.mountTradingViewChart(A.rwaChartSymbol||'NASDAQ:NVDA','60','rwa-tv-chart');}).observe(rwaRoot,{attributes:true,attributeFilter:['class']});
  new MutationObserver(setLanguage).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  q('#language-switch')?.addEventListener('change',setLanguage);
  document.addEventListener('DOMContentLoaded',setLanguage,{once:true});
  refresh();window.setInterval(refresh,60000);
})();