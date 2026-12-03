(() => {
  const A = window.APEX;
  if (!A) return;
  const translations = {
    en: {source:'Public quote source: Binance spot ticker',pending:'Market feed is reconnecting; last displayed prices may be stale.'},
    'zh-CN': {source:'公开行情来源：Binance 现货行情',pending:'行情源正在重连；当前显示价格可能已过时。'},
    'zh-TW': {source:'公開行情來源：Binance 現貨行情',pending:'行情來源正在重新連接；目前顯示價格可能已過時。'}
  };
  function label() {
    const lang = document.documentElement.lang || 'en';
    const t = translations[lang] || translations.en;
    const connection = A.el('connection');
    const connected = Boolean(connection?.classList.contains('live'));
    const stamp = new Date().toLocaleString(lang);
    const message = connected ? `${t.source} · ${stamp} · Informational only` : `${t.pending} · ${stamp}`;
    for (const [anchorId, id] of [['market-list','apex-market-source-note'],['hot-markets','apex-home-market-source-note'],['trade-chart','apex-trade-source-note']]) {
      const anchor = A.el(anchorId);
      if (!anchor) continue;
      let note = A.el(id);
      if (!note) { note = document.createElement('p'); note.id = id; note.className='fine-print'; anchor.insertAdjacentElement('afterend', note); }
      note.textContent = message;
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', label, {once:true}); else label();
  setInterval(label, 15000);
})();
