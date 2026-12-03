(() => {
  const A = window.APEX;
  if (!A) return;

  const routes = [
    ['assets', 'Assets', '资产'], ['deposit', 'Deposit', '充币'], ['withdraw', 'Withdraw', '提币'],
    ['markets', 'Markets', '市场'], ['trade', 'Trade', '交易'], ['rwa', 'RWA information', 'RWA 信息'],
    ['security', 'Security', '安全'], ['help', 'Help & support', '帮助与支持']
  ];
  const escape = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[ch]));
  const isChinese = () => document.documentElement.lang === 'zh-CN' || document.documentElement.lang === 'zh-TW';
  const label = (en, zh) => isChinese() ? zh : en;

  function showProfile() {
    const signedIn = Boolean(A.state.session?.access_token);
    const email = A.state.account?.profile?.email || A.state.session?.user?.email || '';
    const name = A.state.account?.profile?.display_name || email.split('@')[0] || label('Guest', '访客');
    const links = routes.map(([key, en, zh]) => `<button type="button" class="button quiet" data-center-route="${key}">${label(en, zh)}</button>`).join('');
    const html = `<section class="panel apex-account-center" style="display:grid;gap:14px;padding:18px">
      <div><p class="eyebrow">${label('ACCOUNT', '账户')}</p><h2 style="margin:4px 0">${label('Personal center', '个人中心')}</h2>
      <p class="muted">${escape(name)}${email ? ` · ${escape(email)}` : ''}</p>
      <p class="fine-print">${signedIn ? label('Account information is loaded from the authenticated service.', '账户信息来自已认证服务。') : label('Sign in to view your account and requests.', '登录后查看账户与申请记录。')}</p></div>
      ${signedIn ? '' : `<button type="button" class="button primary" data-center-signin>${label('Sign in', '登录')}</button>`}
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px">${links}</div>
      <p class="fine-print">${label('Deposits and withdrawals remain subject to server-side review. Never treat reference prices as an offer or guaranteed execution.', '充提申请仍须由服务器端审核。参考行情不代表报价或保证成交。')}</p>
    </section>`;
    A.openPage?.('profile', html);
  }

  function handleClick(event) {
    const accountButton = event.target.closest('#account-button');
    if (accountButton) {
      event.preventDefault(); event.stopImmediatePropagation();
      showProfile(); return;
    }
    const signIn = event.target.closest('[data-center-signin]');
    if (signIn) { event.preventDefault(); event.stopImmediatePropagation(); A.showAuth?.('login'); return; }
    const route = event.target.closest('[data-center-route]');
    if (!route) return;
    event.preventDefault(); event.stopImmediatePropagation();
    const key = route.dataset.centerRoute;
    if (key === 'deposit' || key === 'withdraw' || ['assets','markets','trade','rwa'].includes(key)) {
      const tab = key === 'deposit' || key === 'withdraw' ? 'assets' : key;
      A.setTab?.(tab);
      const panel = A.el('full-page');
      if (panel) { panel.classList.remove('open'); panel.setAttribute('aria-hidden', 'true'); document.body.classList.remove('apex-full-page-open'); }
      if (key === 'deposit') A.el('deposit-amount')?.focus();
      if (key === 'withdraw') A.el('withdraw-amount')?.focus();
      return;
    }
    const title = routes.find(item => item[0] === key);
    if (title) A.openPage?.(key, `<section class="panel" style="padding:18px"><h2>${label(title[1], title[2])}</h2><p class="muted">${key === 'security' ? label('Authentication is handled by the account provider. Use a unique password and protect your email account.', '身份验证由账户服务商处理。请使用独立密码并保护邮箱账户。') : label('Use the available account service and official support channel for verified information.', '请通过可用账户服务和官方支持渠道获取已核实的信息。')}</p><button class="button quiet" type="button" data-center-back>${label('Back to personal center', '返回个人中心')}</button></section>`);
  }

  document.addEventListener('click', event => {
    if (event.target.closest('[data-center-back]')) {
      event.preventDefault(); event.stopImmediatePropagation(); showProfile();
    }
  }, true);
  document.addEventListener('click', handleClick, true);
})();
