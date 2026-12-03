(() => {
  const A = window.APEX;
  if (!A) return;

  const scripts = ['./account-center.js', './market-data-labels.js', './admin-review-tools.js'];
  for (const src of scripts) {
    if (document.querySelector(`script[data-apex-enhancement="${src}"]`)) continue;
    const script = document.createElement('script');
    script.src = src;
    script.dataset.apexEnhancement = src;
    script.async = false;
    document.head.appendChild(script);
  }

  function renderAddress() {
    const address = A.el('deposit-address'), qr = A.el('deposit-qr'), copy = A.el('copy-deposit-address'), submit = A.el('deposit-request');
    if (address) address.textContent = document.documentElement.lang === 'zh-CN' ? '充值地址暂不可用' : 'Deposit address unavailable';
    if (qr) { qr.removeAttribute('src'); qr.alt = 'Deposit QR code unavailable'; qr.hidden = true; }
    if (copy) copy.disabled = true;
    if (submit) submit.disabled = true;
    const note = A.el('deposit-address-note');
    if (note) note.textContent = document.documentElement.lang === 'zh-CN'
      ? '充值功能暂未开放。运营方必须先核实托管关系、地址归属及币种/网络匹配。请勿向未经核验的地址转账。'
      : 'Deposits are not enabled. The operator must verify custody, address ownership, and asset/network matching first. Do not send funds to an unverified address.';
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', renderAddress, { once: true });
  else renderAddress();
})();
