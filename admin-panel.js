(() => {
  const A = window.APEX;
  const allowedEmails = new Set(['admin@apexdigital.us', 'apexcryptoio@gmail.com', 'apex2021690@gmail.com']);
  const escapeHtml = value => { const node = document.createElement('span'); node.textContent = String(value ?? ''); return node.innerHTML; };
  let loading = false;
  async function refreshPendingRequests() {
    const targets = Array.from(document.querySelectorAll('[data-admin-requests]'));
    if (!targets.length || loading) return;
    loading = true;
    targets.forEach(target => { target.textContent = 'Loading pending deposit and withdrawal requests…'; });
    try {
      const result = await A.api('/api/admin/requests/pending');
      const requests = Array.isArray(result.requests) ? result.requests : [];
      const html = requests.length ? requests.map(item => {
        const type = item.request_type === 'withdrawal' ? 'Withdrawal' : 'Deposit';
        const isWithdrawal = item.request_type === 'withdrawal';
        const detail = isWithdrawal
          ? '<span>Destination: <code>' + escapeHtml(item.destination) + '</code></span>'
          : '<span>Transaction hash: <code>' + escapeHtml(item.tx_hash) + '</code></span>';
        const buttons = isWithdrawal
          ? '<button class="button primary" type="button" data-review-request="' + escapeHtml(item.id) + '" data-review-type="withdrawal" data-review-action="approve">Approve withdrawal</button><button class="button danger" type="button" data-review-request="' + escapeHtml(item.id) + '" data-review-type="withdrawal" data-review-action="reject">Reject &amp; refund</button>'
          : '<button class="button primary" type="button" data-review-request="' + escapeHtml(item.id) + '" data-review-type="deposit" data-review-action="approve">Approve &amp; credit balance</button><button class="button danger" type="button" data-review-request="' + escapeHtml(item.id) + '" data-review-type="deposit" data-review-action="reject">Reject</button>';
        return '<article class="admin-deposit-row"><div class="admin-deposit-details"><strong>' + type + ' · ' + escapeHtml(item.asset) + ' ' + escapeHtml(item.amount) + ' · ' + escapeHtml(item.network) + '</strong><span>' + escapeHtml(item.email || item.user_id) + '</span>' + detail + '<span class="fine-print">' + (item.created_at ? new Date(item.created_at).toLocaleString() : '') + '</span></div><div class="admin-deposit-actions">' + buttons + '</div></article>';
      }).join('') : '<p class="muted">No pending deposit or withdrawal requests.</p>';
      targets.forEach(target => { target.innerHTML = html; });
    } catch (error) {
      targets.forEach(target => { target.textContent = 'Could not load admin requests: ' + error.message; });
    } finally { loading = false; }
  }
  A.renderAdmin = account => {
    const email = String(account?.profile?.email || '').toLowerCase();
    const allowed = account?.profile?.role === 'admin' && allowedEmails.has(email);
    document.querySelectorAll('[data-admin-panel]').forEach(panel => { panel.hidden = !allowed; });
    document.querySelectorAll('[data-admin-status]').forEach(status => {
      status.textContent = allowed ? 'Administrator role confirmed for ' + email + '. Verify deposits on-chain before crediting; withdrawal approval does not broadcast funds.' : 'Administrator access requires a server-assigned admin role.';
    });
    if (allowed) refreshPendingRequests();
  };
  document.addEventListener('DOMContentLoaded', () => {
    document.addEventListener('click', async event => {
      const refresh = event.target.closest('[data-admin-refresh]');
      if (refresh) { await refreshPendingRequests(); return; }
      const button = event.target.closest('[data-review-request]');
      if (!button) return;
      const id = button.dataset.reviewRequest;
      const type = button.dataset.reviewType;
      const action = button.dataset.reviewAction;
      const prompt = type === 'deposit'
        ? 'Have you independently verified the deposit transaction, asset, amount, destination and network on-chain? Approval immediately credits the customer balance.'
        : action === 'approve'
          ? 'Approve this withdrawal request? This marks it approved but does not broadcast an on-chain transfer.'
          : 'Reject this withdrawal and release the reserved funds back to the customer?';
      if (!window.confirm(prompt)) return;
      button.disabled = true;
      try {
        await A.api('/api/admin/approve', { method: 'POST', body: JSON.stringify({ entityType: type, id, action }) });
        A.notify(type === 'deposit' ? (action === 'approve' ? 'Deposit approved and balance credited.' : 'Deposit rejected.') : (action === 'approve' ? 'Withdrawal approved; awaiting payout.' : 'Withdrawal rejected and funds released.'));
        await A.loadAccount();
        await refreshPendingRequests();
      } catch (error) { A.notify(error.message); button.disabled = false; }
    });
  });
})();