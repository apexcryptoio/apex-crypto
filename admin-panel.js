(() => {
  const A = window.APEX;
  const allowedEmails = new Set(['admin@apexdigital.us', 'apexcryptoio@gmail.com']);
  const escapeHtml = value => { const node = document.createElement('span'); node.textContent = String(value ?? ''); return node.innerHTML; };
  let loading = false;
  async function refreshPendingDeposits() {
    const target = A.el('admin-requests'); if (!target || loading) return;
    loading = true; target.textContent = 'Loading pending deposits…';
    try {
      const result = await A.api('/api/admin/deposits/pending');
      const deposits = Array.isArray(result.deposits) ? result.deposits : [];
      target.innerHTML = deposits.length ? deposits.map(item => `
        <article class="admin-deposit-row">
          <div class="admin-deposit-details">
            <strong>${escapeHtml(item.asset)} · ${escapeHtml(item.amount)} · ${escapeHtml(item.network)}</strong>
            <span>${escapeHtml(item.email || item.user_id)}</span>
            <code>${escapeHtml(item.tx_hash)}</code>
            <span class="fine-print">${item.created_at ? new Date(item.created_at).toLocaleString() : ''}</span>
          </div>
          <div class="admin-deposit-actions">
            <button class="button primary" type="button" data-review-deposit="${escapeHtml(item.id)}" data-review-action="approve">Confirm received</button>
            <button class="button danger" type="button" data-review-deposit="${escapeHtml(item.id)}" data-review-action="reject">Reject</button>
          </div>
        </article>`).join('') : '<p class="muted">No pending deposit requests.</p>';
    } catch (error) {
      target.textContent = `Could not load admin queue: ${error.message}`;
    } finally { loading = false; }
  }
  A.renderAdmin = account => {
    const panel = A.el('admin-panel'); if (!panel) return;
    const email = String(account?.profile?.email || '').toLowerCase();
    const allowed = account?.profile?.role === 'admin' && allowedEmails.has(email);
    panel.hidden = !allowed;
    const status = A.el('admin-status');
    if (status) status.textContent = allowed ? `Administrator role confirmed for ${email}. Verify each transaction on the correct blockchain and destination before approving.` : 'Administrator access requires a server-assigned admin role.';
    if (allowed) refreshPendingDeposits();
  };
  document.addEventListener('DOMContentLoaded', () => {
    A.el('admin-refresh')?.addEventListener('click', refreshPendingDeposits);
    A.el('admin-requests')?.addEventListener('click', async event => {
      const button = event.target.closest('[data-review-deposit]'); if (!button) return;
      const id = button.dataset.reviewDeposit, action = button.dataset.reviewAction;
      if (action === 'approve' && !window.confirm('Have you independently verified this transaction hash, amount, asset, destination address and network on the blockchain explorer? Only approve after all details match.')) return;
      if (action === 'reject' && !window.confirm('Reject this deposit request? No account balance will be credited.')) return;
      button.disabled = true;
      try {
        await A.api('/api/admin/approve', { method: 'POST', body: JSON.stringify({ entityType: 'deposit', id, action }) });
        A.notify(action === 'approve' ? 'Deposit approved and ledger credited.' : 'Deposit rejected.');
        await A.loadAccount();
      } catch (error) { A.notify(error.message); button.disabled = false; }
    });
  });
})();