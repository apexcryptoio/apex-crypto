(() => {
  const A = window.APEX;
  if (!A) return;
  const translations = {
    en: {source:'Public quote source: Binance spot ticker',pending:'Market feed is updating; refer to the displayed quote timestamp.'},
    'zh-CN': {source:'公开行情来源：Binance 现货行情',pending:'行情数据源正在更新，请参考页面显示的报价时间。'},
    'zh-TW': {source:'公開行情來源：Binance 現貨行情',pending:'行情資料來源正在更新，請參考頁面顯示的報價時間。'},
    ja: {source:'公開市場データ：Binance 現物ティッカー',pending:'市場データを更新中です。画面の価格時刻をご確認ください。'},
    ko: {source:'공개 시세 출처: Binance 현물 시세',pending:'시장 데이터를 업데이트하고 있습니다. 화면의 시세 시간을 확인하세요.'},
    vi: {source:'Nguồn giá công khai: Binance Spot',pending:'Dữ liệu thị trường đang cập nhật; vui lòng xem thời điểm báo giá hiển thị.'},
    th: {source:'แหล่งราคาสาธารณะ: Binance Spot',pending:'กำลังอัปเดตข้อมูลตลาด โปรดดูเวลาของราคาที่แสดง'},
    id: {source:'Sumber harga publik: Binance Spot',pending:'Data pasar sedang diperbarui; lihat waktu kuotasi yang ditampilkan.'},
    es: {source:'Fuente de cotización pública: Binance Spot',pending:'Los datos del mercado se están actualizando; consulta la hora de la cotización.'},
    ru: {source:'Источник публичных котировок: Binance Spot',pending:'Рыночные данные обновляются; проверьте время отображаемой котировки.'},
    ar: {source:'مصدر الأسعار العامة: Binance Spot',pending:'يتم تحديث بيانات السوق؛ راجع وقت عرض السعر.'}
  };
  function label() {
    const lang = document.documentElement.lang || 'en';
    const t = translations[lang] || translations.en;
    const connection = A.el('connection');
    const connected = Boolean(connection?.classList.contains('live'));
    const stamp = new Date().toLocaleString(lang);
    const message = connected ? `${t.source} · ${stamp} · Public market data` : `${t.pending} · ${stamp}`;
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
