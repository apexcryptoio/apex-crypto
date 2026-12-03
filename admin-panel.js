(() => {
  const A = window.APEX;
  A.renderAdmin = account => {
    const status = A.el('admin-status'); if (!status) return;
    const allowed = ['admin@apexdigital.us', 'apexcryptoio@gmail.com'].includes(String(account?.profile?.email || '').toLowerCase()) && account?.profile?.role === 'admin';
    status.textContent = allowed ? 'Admin role confirmed by the server. Current API supports approval RPCs only; user listing and balance adjustment are unavailable.' : 'Admin access requires a server-assigned admin role. Email address alone does not grant privileges.';
    const target = A.el('admin-requests'); if (!target) return;
    const pending = account?.deposits?.filter(x => x.status === 'pending').map(x => ({ ...x, entityType: 'deposit' })) || [];
    const withdrawals = account?.withdrawals?.filter(x => x.status === 'pending').map(x => ({ ...x, entityType: 'withdrawal' })) || [];
    target.innerHTML = allowed ? [...pending, ...withdrawals].map(x => `<div class="order-row">${x.entityType} · ${x.asset} ${A.format(x.amount)} · ${x.status}</div>`).join('') || '<p class="muted">No pending requests in the signed-in account snapshot.</p>' : '';
  };
})();
