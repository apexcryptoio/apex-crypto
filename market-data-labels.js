(() => {
  const A = window.APEX;
  if (!A) return;
  const lang = () => document.documentElement.lang || 'en';
  const chinese = () => lang().startsWith('zh');
  const formatTime = date => new Intl.DateTimeFormat(lang(), { dateStyle: 'medium', timeStyle: 'medium' }).format(date);
  let lastUpdated = null;

  function ensureLabel(anchor, id, text) {
    if (!anchor?.parentNode) return null;
    let node = document.getElementById(id);
    if (!node) {
      node = document.createElement('p');
      node.id = id;
      node.className = 'fine-print';
      node.style.cssText = 'margin:6px 0;color:#9bb2cf;font-size:12px';
      anchor.insertAdjacentElement('afterend', node);
    }
    node.textContent = text;
    return node;
  }

  function refreshLabels() {
    const connection = A.el('connection');
    const live = Boolean(connection?.classList.contains('live'));
    const source = live ? 'Binance public spot ticker' : (chinese() ? '公开行情源暂不可用' : 'Public market feed unavailable');
    const stamp = lastUpdated ? formatTime(lastUpdated) : (chinese() ? '等待首次报价' : 'Waiting for first quote');
    const text = chinese() ? `行情来源：${source} · 最近更新：${stamp}。公开行情仅供参考。` : `Source: ${source} · Last updated: ${stamp}. Public data is informational only.`;
    const marketTable = A.el('market-list');
    if (marketTable) ensureLabel(marketTable.closest('.panel'), 'apex-market-source-note', text);
    const tradeChart = A.el('trade-chart');
    if (tradeChart) ensureLabel(tradeChart, 'apex-trade-source-note', chinese()
      ? `K 线数据来源由图表属性标识；报价源：${source} · 最近报价：${stamp}。`
      : `Candle provider is identified on the chart; quote source: ${source} · Last quote: ${stamp}.`);
    const homeTable = A.el('hot-markets');
    if (homeTable) ensureLabel(homeTable.closest('.panel'), 'apex-home-market-source-note', text);
  }

  function observe() {
    const connection = A.el('connection');
    if (connection) new MutationObserver(refreshLabels).observe(connection, { childList: true, attributes: true, characterData: true });
    const marketList = A.el('market-list');
    if (marketList) new MutationObserver(() => { lastUpdated = new Date(); refreshLabels(); }).observe(marketList, { childList: true });
    const hot = A.el('hot-markets');
    if (hot) new MutationObserver(() => { if (!lastUpdated) lastUpdated = new Date(); refreshLabels(); }).observe(hot, { childList: true });
    refreshLabels();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', observe, { once: true });
  else observe();
})();
