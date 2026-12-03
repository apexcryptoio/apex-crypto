(() => {
  const A = window.APEX;
  if (!A) return;
  const escape = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[ch]));
  const localized = (en, zh) => document.documentElement.lang.startsWith('zh') ? zh : en;

  function mountPaidForm() {
    const panel = document.querySelector('[data-admin-panel]');
    if (!panel || panel.hidden || panel.querySelector('#apex-mark-withdrawal-paid')) return;
    const section = document.createElement('section');
    section.className = 'panel';
    section.style.cssText = 'margin-top:14px;padding:14px';
    section.innerHTML = `<h3>${localized('Finalize an approved withdrawal', '完成已批准的提币')}</h3>
      <p class="fine-print">${localized('Only use after the transfer has actually been broadcast and independently verified on the stated network. This does not send funds.', '仅在转账已实际广播并在所选网络独立核实后使用。本操作不会发送资金。')}</p>
      <label>${localized('Withdrawal request ID', '提币申请 ID')}<input id="apex-paid-withdrawal-id" autocomplete="off" maxlength="64"></label>
      <label>${localized('Verified transaction hash', '已核实的交易哈希')}<input id="apex-paid-withdrawal-hash" autocomplete="off" maxlength="160"></label>
      <button id="apex-mark-withdrawal-paid" class="button primary" type="button">${localized('Mark as paid', '标记为已支付')}</button>`;
    panel.appendChild(section);
  }

  async function markPaid(event) {
    const button = event.target.closest('#apex-mark-withdrawal-paid');
    if (!button) return;
    event.preventDefault(); event.stopImmediatePropagation();
    const id = A.el('apex-paid-withdrawal-id')?.value.trim();
    const txHash = A.el('apex-paid-withdrawal-hash')?.value.trim();
    if (!id || !txHash || txHash.length < 8) { A.notify?.(localized('Enter the request ID and a verified transaction hash.', '请输入申请 ID 和已核实的交易哈希。')); return; }
    if (!window.confirm(localized('Confirm that this withdrawal was broadcast and the transaction hash was verified on the correct network. This only records the payout; it does not transfer funds.', '请确认该提币已广播，并已在正确网络核实交易哈希。此操作仅记录付款，不会转移资金。'))) return;
    button.disabled = true;
    try {
      await A.api('/api/admin/approve', { method: 'POST', body: JSON.stringify({ entityType: 'withdrawal', id, action: 'paid', txHash }) });
      A.notify?.(localized('Verified payout recorded.', '已记录核实后的付款。'));
      if (A.el('apex-paid-withdrawal-id')) A.el('apex-paid-withdrawal-id').value = '';
      if (A.el('apex-paid-withdrawal-hash')) A.el('apex-paid-withdrawal-hash').value = '';
      await A.loadAccount?.();
    } catch (error) {
      A.notify?.(error.message || localized('Could not update withdrawal.', '无法更新提币申请。'));
    } finally { button.disabled = false; }
  }

  const observer = new MutationObserver(mountPaidForm);
  const start = () => {
    const panel = document.querySelector('[data-admin-panel]');
    if (panel) observer.observe(panel, { attributes: true, attributeFilter: ['hidden'] });
    mountPaidForm();
    document.addEventListener('click', markPaid, true);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
  window.addEventListener('apex:admin-rendered', mountPaidForm);
})();
