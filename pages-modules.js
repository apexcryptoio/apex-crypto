(() => {
  const A = window.APEX;
  const titles = { robot: 'AI trading bots', charity: 'Charity programs', referral: 'Referral program', launchpool: 'Launchpool', copy: 'Copy trading', vip: 'VIP benefits', profile: 'Personal center', admin: 'Administrator console', dex: 'DEX · Web3 wallet', agreement: 'User agreement' };
  const safePages = {
    robot: '<section class="panel"><h2>AI strategy tools</h2><p class="muted">Explore market research, strategy analysis and risk-control methods. Users retain control of order submission through the trading interface, while account assets remain managed through account services.</p><label>Strategy<select disabled><option>Spot grid</option><option>Trend-following</option></select></label><label>Investment amount<input disabled placeholder="Review model parameters and risk settings"></label><button class="button primary" disabled >View research</button></section>',
    charity: '<section class="panel"><h2>Community giving</h2><p>Review and independently verify each organization before donating. This page provides project information only. APEX does not collect donations through this interface; independently verify each recipient and fund destination.</p></section>',
    referral: '<section class="panel"><h2>Single-level referrals</h2><p>Referral tracking and rewards are not configured. This page does not represent an active commission program.</p></section>',
    launchpool: '<section class="panel"><h2>Launchpool</h2><p>There are no active campaigns. Never deposit assets to participate in an unverified offer.</p></section>',
    copy: '<section class="panel"><h2>Copy trading</h2><p>Copy-trading execution is unavailable. No trader performance or return is represented here.</p></section>',
    vip: '<section class="panel"><h2>Indicative VIP levels</h2><p class="muted">Fee tiers are informational and not applied to execution.</p><div class="orders-list">VIP 0 — Base tier · VIP 1–10 — Eligibility and fees require server-side configuration.</div></section>',
    profile: '<section class="panel"><h2>Personal center</h2><p id="profile-label" class="muted">Sign in to view your account.</p><button class="button" id="profile-auth">Sign in</button><button class="button danger" id="profile-signout">Sign out</button><p class="fine-print">Account access and balances are verified by the API.</p></section><section class="panel" data-admin-panel hidden><div class="panel-heading"><h2>Administrator · All pending requests</h2><button class="button quiet" data-admin-refresh type="button">Refresh</button></div><p class="fine-print" data-admin-status>Administrator role is required.</p><div class="orders-list" data-admin-requests></div></section>',
    admin: '<section class="panel"><h2>Admin console</h2><p id="admin-status" class="muted">Server admin role is required. User management and manual balance adjustments are not exposed by the current API.</p><div id="admin-requests"></div></section>',
    agreement: '<section class="panel"><h2>Terms and risk disclosure</h2><p>Digital assets are volatile and may result in total loss. Market data may be delayed or unavailable. This interface is not a bank, broker, custodian, or financial adviser. Do not submit funds unless the operator, custody arrangements, fees, and applicable legal obligations have been independently verified.</p></section>'
  };
  const accountCenterOpenPage = A.openPage;
  const accountCenterRoutes = new Set(['profile','tradfi','launchpool','deposit','withdraw','orders','history','security','kyc','proof','rwa','charity','certificates','referral','vip','copy','robot','earn','convert','transfer','ledger','help','terms','about']);
  A.pageStack = [];
  A.openPage = (key, content) => {
    if (accountCenterRoutes.has(key) && typeof accountCenterOpenPage === 'function') return accountCenterOpenPage(key, content);
    const panel = A.el('full-page'); A.pageStack.push({ key: panel.dataset.key || '', title: A.el('full-title').textContent, html: A.el('full-content').innerHTML });
    A.el('full-title').textContent = titles[key] || key; A.el('full-content').innerHTML = content || safePages[key] || '<section class="panel"><p>Page unavailable.</p></section>';
    if (key === 'profile') { const signed = Boolean(A.state.session?.access_token); const label = A.el('profile-label'); if (label) label.textContent = signed ? (A.state.account?.profile?.email || A.state.session?.user?.email || 'Account signed in') : 'Sign in to view your account.'; const signIn = A.el('profile-auth'); const signOut = A.el('profile-signout'); if (signIn) signIn.hidden = signed; if (signOut) signOut.hidden = !signed; }
    panel.dataset.key = key; panel.classList.add('open'); panel.setAttribute('aria-hidden', 'false'); document.body.classList.add('apex-full-page-open'); history.pushState({ apexFull: true, key }, '', `#page/${key}`);
    if (key === 'profile') { A.el('profile-auth')?.addEventListener('click', () => A.showAuth('login')); A.el('profile-signout')?.addEventListener('click', A.signOut); }
    A.onFullPage?.(key); A.renderAdmin?.(A.state.account);
  };
  A.backPage = () => {
    const panel = A.el('full-page'); if (A.pageStack.length) { const previous = A.pageStack.pop(); if (previous.key) { panel.dataset.key = previous.key; A.el('full-title').textContent = previous.title; A.el('full-content').innerHTML = previous.html; A.onFullPage?.(previous.key); return; } }
    panel.classList.remove('open'); panel.setAttribute('aria-hidden', 'true'); panel.dataset.key = ''; document.body.classList.remove('apex-full-page-open'); if (location.hash.startsWith('#page/')) history.replaceState(null, '', '#home');
  };
  A.setTab = name => { document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.dataset.view === name)); document.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('selected', b.dataset.tab === name)); if (name === 'trade') A.updateTradeMarket?.(); if (name === 'assets' && A.state.session?.access_token) A.loadAccount().catch(e => A.notify(e.message)); };
  const baseSetAuthMode = A.setAuthMode;
  A.setAuthMode = mode => {
    const normalized = ['register', 'reset'].includes(mode) ? mode : 'login';
    baseSetAuthMode?.(normalized);
    const registering = normalized === 'register';
    const resetting = normalized === 'reset';
    const zh = document.documentElement.lang === 'zh-CN';
    A.authMode = normalized;
    const title = A.el('auth-title');
    const submit = A.el('auth-submit');
    const passLabel = A.el('password-label');
    const passHint = A.el('password-hint');
    const password = A.el('auth-password');
    const codeRow = A.el('auth-code-row');
    const forgot = A.el('auth-forgot');
    const tabs = A.el('auth-tabs');
    const agreement = A.el('auth-agreement');
    if (title) title.textContent = zh ? (resetting ? '重置密码' : registering ? '创建账户' : '登录') : (resetting ? 'Reset password' : registering ? 'Create account' : 'Sign in');
    if (submit) submit.textContent = zh ? (resetting ? '重置密码' : registering ? '创建账户' : '登录') : (resetting ? 'Reset password' : registering ? 'Create account' : 'Sign in');
    if (passLabel) passLabel.textContent = zh ? (resetting ? '新密码' : '密码') : (resetting ? 'New password' : 'Password');
    if (passHint) { passHint.hidden = resetting; passHint.textContent = zh ? (registering || resetting ? '密码长度为 6–128 位。' : '请输入此账户当前使用的密码。') : (registering || resetting ? 'Use 6–128 characters for your password.' : 'Enter the password you already use for this account.'); }
    if (password) { password.autocomplete = registering || resetting ? 'new-password' : 'current-password'; password.minLength = registering || resetting ? 6 : 1; password.maxLength = 128; password.required = true; }
    if (codeRow) codeRow.hidden = !(registering || resetting);
    if (forgot) forgot.hidden = !(!registering && !resetting);
    if (tabs) tabs.hidden = resetting;
    if (agreement) agreement.hidden = !registering;
    const code = A.el('auth-code');
    if (code) { code.required = registering || resetting; code.inputMode = 'numeric'; code.maxLength = 8; code.pattern = '[0-9]{6,8}'; code.autocomplete = 'one-time-code'; code.setAttribute('aria-label', '6–8 digit email verification code'); if (!registering && !resetting) code.value = ''; }
    document.querySelectorAll('[data-auth-mode]').forEach(button => button.classList.toggle('active', button.dataset.authMode === normalized));
  };
  A.renderRequests = account => { const list = A.el('requests-list'); if (!list) return; const requests = [...(account?.deposits || []).map(x => ({ ...x, kind: 'Deposit' })), ...(account?.withdrawals || []).map(x => ({ ...x, kind: 'Withdrawal' }))]; const statusLabel = x => { if (x.status === 'pending') return '待审核'; if (x.status === 'approved') return x.kind === 'Withdrawal' ? '已批准，等待实际转账' : '已审核并入账'; if (x.status === 'paid') return '已完成'; if (x.status === 'rejected') return '已拒绝'; return x.status; }; const statusLabelEn = x => { if (x.status === 'pending') return 'Pending review'; if (x.status === 'approved') return x.kind === 'Withdrawal' ? 'Approved · awaiting payout' : 'Approved · credited'; if (x.status === 'paid') return 'Paid'; if (x.status === 'rejected') return 'Rejected'; return x.status; }; const zh = document.documentElement.lang.startsWith('zh'); list.innerHTML = requests.map(x => `<div class="order-row"><span>${x.kind} · ${x.asset} ${A.format(x.amount)} · ${zh ? statusLabel(x) : statusLabelEn(x)}</span><span class="fine-print">${new Date(x.created_at).toLocaleString()}</span></div>`).join('') || '<p class="muted">No requests.</p>'; };
  document.addEventListener('DOMContentLoaded', () => {
    // One delegated capture handler keeps navigation working for both initial
    // markup and buttons created later inside feature pages.
    document.addEventListener('click', event => {
      const tabButton = event.target.closest('[data-tab]');
      if (tabButton) {
        event.preventDefault();
        event.stopImmediatePropagation();
        A.setTab(tabButton.dataset.tab);
        history.replaceState(null, '', `#${tabButton.dataset.tab}`);
        return;
      }
      const jumpButton = event.target.closest('[data-tab-jump]');
      if (jumpButton) {
        const tab = jumpButton.dataset.tabJump;
        if (!document.querySelector(`[data-view="${tab}"]`)) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        A.setTab(tab);
        history.replaceState(null, '', `#${tab}`);
        return;
      }
      const homeButton = event.target.closest('[data-home-panel]');
      if (homeButton) {
        event.preventDefault();
        event.stopImmediatePropagation();
        document.querySelectorAll('[data-home-panel]').forEach(item => item.classList.toggle('active', item === homeButton));
        const panel = homeButton.dataset.homePanel;
        if (panel === 'overview') { A.setTab('home'); history.replaceState(null, '', '#home'); }
        else if (panel === 'markets') { A.setTab('markets'); history.replaceState(null, '', '#markets'); }
        else if (panel === 'rewards') A.openFeature?.('benefits');
        return;
      }
      const featureButton = event.target.closest('[data-open]');
      if (featureButton) {
        event.preventDefault();
        event.stopImmediatePropagation();
        A.openPage?.(featureButton.dataset.open);
      }
    }, true);
    document.querySelectorAll('[data-tab]').forEach(button => button.addEventListener('click', () => { A.setTab(button.dataset.tab); history.replaceState(null, '', `#${button.dataset.tab}`); }));
    document.querySelectorAll('[data-tab-jump]').forEach(button => button.addEventListener('click', () => { const tab = button.dataset.tabJump; if (!document.querySelector(`[data-view="${tab}"]`)) return; A.setTab(tab); history.replaceState(null, '', `#${tab}`); }));
    document.querySelectorAll('[data-home-panel]').forEach(button => button.addEventListener('click', () => {
      const panel = button.dataset.homePanel;
      document.querySelectorAll('[data-home-panel]').forEach(item => item.classList.toggle('active', item === button));
      if (panel === 'overview') { A.setTab('home'); history.replaceState(null, '', '#home'); }
      else if (panel === 'markets') { A.setTab('markets'); history.replaceState(null, '', '#markets'); }
      else if (panel === 'rewards') A.openFeature?.('benefits');
    }));
    document.querySelectorAll('[data-open]').forEach(button => button.addEventListener('click', () => { A.openPage?.(button.dataset.open); }));
    A.el('page-back')?.addEventListener('click', A.backPage);
    document.querySelectorAll('[data-auth-mode]').forEach(button => button.addEventListener('click', () => A.setAuthMode(button.dataset.authMode)));
    A.el('profile-auth')?.addEventListener('click', () => A.showAuth('login')); A.el('profile-signout')?.addEventListener('click', A.signOut);
    window.setInterval(() => { if (A.state.session?.access_token && document.querySelector('[data-view="assets"].active')) A.loadAccount().catch(error => A.notify(error.message)); }, 30000);
    A.el('deposit-request')?.addEventListener('click', async event => {
      const button = event.currentTarget;
      if (button.dataset.depositBusy === 'true') return;
      if (button.dataset.depositReady !== 'true') {
        A.notify('A verified deposit address is not configured for this network yet.');
        return;
      }
      button.dataset.depositBusy = 'true';
      button.disabled = true;
      try {
        const assetNode = A.el('deposit-asset');
        const networkNode = A.el('deposit-network');
        const amountNode = A.el('deposit-amount');
        if (!assetNode || !networkNode || !amountNode) {
          throw new Error('Deposit form is incomplete. Please reopen the Deposit page and try again.');
        }
        const payload = {
          asset: String(assetNode.value || '').trim().toUpperCase(),
          network: String(networkNode.value || '').trim(),
          amount: String(amountNode.value || '').trim()
        };
        if (!payload.asset || !payload.network || !payload.amount || !Number.isFinite(Number(payload.amount)) || Number(payload.amount) <= 0) {
          throw new Error('Enter a valid positive deposit amount and select an asset and network.');
        }
        const idempotencyKey = await A.idempotencyKey('deposit', payload);
        await A.api('/api/deposits', {
          method: 'POST',
          headers: { 'Idempotency-Key': idempotencyKey },
          body: JSON.stringify(payload)
        });
        A.clearIdempotencyKey('deposit');
        A.notify('Deposit submitted for review');
        amountNode.value = '';
        await A.loadAccount();
      } catch (e) {
        A.notify(e?.message || 'Deposit submission failed. Please try again.');
      } finally {
        button.dataset.depositBusy = 'false';
        button.disabled = button.dataset.depositReady !== 'true';
      }
    });
    window.addEventListener('popstate', () => { if (A.el('full-page').classList.contains('open')) A.backPage(); else { const tab = location.hash.slice(1); if (document.querySelector(`[data-view="${tab}"]`)) A.setTab(tab); } });
  });
})();
