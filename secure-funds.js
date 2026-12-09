(() => {
  const A = window.APEX;
  const feeUsdByNetwork = { TRC20: 1, BEP20: 0.8, SOL: 1, ERC20: 5, BTC: 6 };
  function safeText(value) { const node = document.createElement('span'); node.textContent = String(value ?? ''); return node.innerHTML; }
  async function renderCharity() {
    const content = A.el('full-content');
    if (!A.state.session?.access_token) { content.innerHTML = '<section class="panel"><h2>Sign in required</h2><p>Authenticate to view projects and make a donation from your account balance.</p><button class="button primary" id="charity-auth">Sign in</button></section>'; A.el('charity-auth').onclick = () => A.showAuth('login'); return; }
    content.innerHTML = '<section class="panel"><h2>Community charity</h2><p class="fine-print">Donations are deducted from your available USDT account balance. Review the recipient and fund-flow information; an account record alone does not confirm an on-chain transfer or receipt by an external charity.</p><div id="charity-projects">Loading projects…</div></section><section id="donation-certificate"></section>';
    try {
      const result = await A.api('/api/charity/projects');
      A.el('charity-projects').innerHTML = (result.projects || []).map(project => `<article class="panel"><h3>${safeText(project.name)}</h3><p>${safeText(project.description)}</p><p>Pool total: <strong class="num">${A.format(project.pool_total)} USDT</strong></p><label>Donation amount (USDT)<input type="number" min="0.00000001" step="any" id="donation-${project.id}"></label><button class="button primary" data-donate="${project.id}">Donate</button></article>`).join('') || '<p>No active projects.</p>';
    } catch (error) { A.el('charity-projects').textContent = error.message; }
  }
  async function donate(projectId) {
    const input = document.getElementById(`donation-${projectId}`), amount = input?.value.trim();
    if (!amount || !Number.isFinite(Number(amount)) || Number(amount) <= 0) return A.notify('Enter a positive donation amount');
    const password = window.prompt('Re-enter your account password to confirm this donation. Password is verified by Supabase Auth and is not stored.');
    if (!password) return;
    try {
      const result = await A.api('/api/charity/donate', { method: 'POST', body: JSON.stringify({ projectId, amount, password }) });
      const d = result.donation;
      A.el('donation-certificate').innerHTML = `<section class="panel"><p class="eyebrow">E-DONATION CERTIFICATE</p><h2>Thank you for your contribution</h2><p>Certificate: <strong>${safeText(d.certificate_no)}</strong></p><p>Donation: <strong>${A.format(d.amount)} USDT</strong></p><p>Project pool total: ${A.format(d.pool_total)} USDT</p><p class="fine-print">Platform ledger receipt only; it is not a tax receipt or proof of transfer to an external charity.</p></section>`;
      await A.loadAccount(); await renderCharity(); A.notify('Donation recorded');
    } catch (error) { A.notify(error.message); }
  }
  async function submitSecureWithdrawal(event) {
    event.preventDefault(); event.stopImmediatePropagation();
    const button = event.currentTarget;
    if (button?.dataset.busy === 'true') return;
    if (button) { button.dataset.busy = 'true'; button.disabled = true; }
    try {
      if (!A.state.session?.access_token) { A.showAuth('login'); return; }
      const asset = A.el('withdraw-asset').value.trim().toUpperCase();
      const network = A.el('withdraw-network').value.trim().toUpperCase();
      const amount = A.el('withdraw-amount').value.trim();
      const destination = A.el('withdraw-destination').value.trim();
      if (!amount || Number(amount) <= 0 || !destination) { A.notify('Enter a valid amount and destination'); return; }
      const password = window.prompt('Enter your account password to authorize this withdrawal. Password is verified by Supabase Auth and is not stored.');
      if (!password) return;
      const quote = await A.api('/api/withdrawals/quote', { method: 'POST', body: JSON.stringify({ asset, network }) });
      const fee = Number(quote.feeAmount), gross = Number(amount);
      if (gross <= fee) { A.notify(`Amount must exceed estimated network fee ${quote.feeAmount} ${asset} (USD ${quote.feeUsd})`); return; }
      const requestPayload = { asset, network, amount, destination };
      const idempotencyKey = await A.idempotencyKey('withdrawal', requestPayload);
      const result = await A.api('/api/withdrawals', { method: 'POST', headers: { 'Idempotency-Key': idempotencyKey }, body: JSON.stringify({ ...requestPayload, password }) });
      A.clearIdempotencyKey('withdrawal');
      A.notify(`Withdrawal submitted. Estimated fee ${result.fee.amount} ${asset} (USD ${result.fee.usd}); net payout ${result.payoutAmount} ${asset}.`);
      await A.loadAccount();
    } catch (error) { A.notify(error.message); }
    finally { if (button) { button.dataset.busy = 'false'; button.disabled = false; } }
  }
  document.addEventListener('DOMContentLoaded', () => {
    const previous = A.onFullPage;
    A.onFullPage = key => { previous?.(key); if (key === 'charity') renderCharity(); };
    document.addEventListener('click', async event => {
      const button = event.target.closest('[data-donate]');
      if (!button || button.disabled) return;
      event.preventDefault();
      button.disabled = true;
      try { await donate(button.dataset.donate); }
      finally { button.disabled = false; }
    });
    A.el('withdraw-request')?.addEventListener('click', submitSecureWithdrawal, true);
    // Replace unvalidated free-text network entry with the enumerated fee schedule.
    const network = A.el('withdraw-network');
    if (network && network.tagName === 'INPUT') {
      const select = document.createElement('select'); select.id = network.id;
      for (const [value, fee] of Object.entries(feeUsdByNetwork)) { const option = document.createElement('option'); option.value = value; option.textContent = `${value} · network fee ~ $${fee.toFixed(2)}`; select.appendChild(option); }
      network.replaceWith(select);
    }
  });
})();
