(() => {
  const A = window.APEX;
  if (!A) return;

  const profileCopy = {
    en: {profile:'Personal center', uid:'UID', verified:'Account', verifiedValue:'Email account', vip:'VIP benefits', vipSub:'View membership levels and benefits', quick:'Quick access', common:'Common functions', about:'About APEX', version:'APEX DIGITAL', deposit:'Deposit', withdraw:'Withdraw', convert:'Convert', bots:'Trading bots', launchpool:'Launchpool', tradfi:'TradFi', referral:'Invite friends', earn:'Flexible earn', copy:'Copy trading', edit:'Edit shortcuts', c2c:'Buy crypto', futures:'Futures points', alpha:'Alpha', reserve:'Reserve information', security:'Security center', help:'Help center', orders:'Orders', history:'History', assets:'Assets', account:'Account settings', back:'‹ Back', go:'Open', unavailable:'This section is not available yet.'},
    'zh-CN': {profile:'个人中心', uid:'UID', verified:'账户', verifiedValue:'邮箱账户', vip:'解锁 VIP 权益', vipSub:'查看会员等级与权益', quick:'快捷入口', common:'常用功能', about:'关于 APEX', version:'APEX DIGITAL', deposit:'充值', withdraw:'提现', convert:'闪兑', bots:'交易机器人', launchpool:'Launchpool', tradfi:'TradFi', referral:'邀请好友', earn:'余币宝', copy:'跟单', edit:'编辑快捷入口', c2c:'购买加密货币', futures:'合约积分', alpha:'Alpha 积分', reserve:'储备金信息', security:'安全中心', help:'帮助中心', orders:'订单', history:'历史记录', assets:'资产', account:'账户设置', back:'‹ 返回', go:'进入', unavailable:'该页面暂不可用。'},
    'zh-TW': {profile:'個人中心', uid:'UID', verified:'帳戶', verifiedValue:'電子郵件帳戶', vip:'解鎖 VIP 權益', vipSub:'查看會員等級與權益', quick:'快捷入口', common:'常用功能', about:'關於 APEX', version:'APEX DIGITAL', deposit:'充值', withdraw:'提現', convert:'閃兌', bots:'交易機器人', launchpool:'Launchpool', tradfi:'TradFi', referral:'邀請好友', earn:'餘幣寶', copy:'跟單', edit:'編輯快捷入口', c2c:'購買加密貨幣', futures:'合約積分', alpha:'Alpha 積分', reserve:'儲備金資訊', security:'安全中心', help:'幫助中心', orders:'訂單', history:'歷史紀錄', assets:'資產', account:'帳戶設定', back:'‹ 返回', go:'進入', unavailable:'此頁面暫不可用。'}
  };
  const links = [
    ['deposit','↓','assets'],['withdraw','↑','assets'],['convert','⇄','trade'],['bots','▣','bots'],
    ['launchpool','✧','launchpool'],['tradfi','◈','tradfi'],['earn','◉','earn'],['referral','♧','referral'],
    ['copy','↗','copy'],['c2c','◇','c2c'],['futures','◌','futures'],['alpha','α','alpha']
  ];
  const subpages = {
    assets:['deposit','withdraw','convert','orders','history','account'],
    trade:['convert','orders','markets'],
    bots:['copy','earn','launchpool'],
    launchpool:['tradfi','alpha','vip'],
    tradfi:['markets','rwa','about'],
    earn:['assets','vip','history'],
    referral:['vip','help','account'],
    copy:['bots','orders','security'],
    c2c:['deposit','convert','help'],
    futures:['trade','orders','history'],
    alpha:['launchpool','tradfi','markets'],
    vip:['referral','earn','account'],
    security:['account','help','about'],
    reserve:['security','about','help'],
    help:['security','about','account'],
    account:['security','assets','history'],
    orders:['trade','assets','history'],
    history:['orders','assets','account'],
    markets:['trade','assets','history'],
    rwa:['tradfi','markets','about'],
    about:['reserve','security','help']
  };
  const icons = Object.fromEntries(links.map(([key,icon])=>[key,icon]));
  let stack = [];
  let currentView = 'home';
  let navigating = false;

  const t = key => {
    const lang = document.documentElement.lang;
    return (profileCopy[lang] || profileCopy.en)[key] || profileCopy.en[key] || key;
  };
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const page = () => A.el('full-page');
  const content = () => A.el('full-content');
  const titleNode = () => A.el('full-title');
  const user = () => A.state.session?.user || null;
  const accountName = () => A.state.account?.profile?.display_name || user()?.user_metadata?.display_name || user()?.email?.split('@')[0] || 'APEX Member';
  const uid = () => user()?.id || '—';
  const balance = () => {
    const node = A.el('balance-home');
    return node?.textContent?.trim() || '—';
  };

  function installStyles() {
    if (A.el('apex-profile-navigation-style')) return;
    const style = document.createElement('style');
    style.id = 'apex-profile-navigation-style';
    style.textContent = `
      #full-page{background:#07090a;color:#f5f5f5;z-index:30}
      #full-page .full-header{grid-template-columns:1fr 2fr 1fr;background:#090b0d;border-color:#1d2024;min-height:58px}
      #full-page .full-header strong{text-align:center}
      #full-page .full-header #page-back{justify-self:start;color:#67bdff;border-color:#234c70;background:#102338}
      #full-page .full-content{max-width:760px;margin:0 auto;padding:20px 20px max(36px,env(safe-area-inset-bottom));width:100%}
      .apex-account-profile{display:grid;gap:26px;padding-top:16px}
      .apex-profile-identity{display:grid;grid-template-columns:82px minmax(0,1fr) 24px;align-items:center;gap:16px;cursor:pointer;padding:8px 0}
      .apex-profile-avatar{height:82px;width:82px;border-radius:50%;display:grid;place-items:center;background:linear-gradient(145deg,#38a2ff,#0b5db7);border:2px solid #65c4ff;font-size:30px;font-weight:800;color:#fff}
      .apex-profile-name{font-size:22px;line-height:1.2;font-weight:750;overflow-wrap:anywhere}
      .apex-profile-uid{margin-top:7px;color:#9298a3;font-size:15px}
      .apex-profile-tags{display:flex;gap:8px;margin-top:8px;flex-wrap:wrap}
      .apex-profile-tag{display:inline-flex;padding:3px 8px;border-radius:5px;background:#063d2e;color:#11bd88;font-size:12px;font-weight:700}
      .apex-profile-chevron{font-size:30px;color:#999}
      .apex-vip-banner{min-height:126px;border:1px solid #59451e;border-radius:22px;padding:22px;background:linear-gradient(110deg,#35280e,#29251e);display:flex;align-items:center;justify-content:space-between;gap:14px;color:#f5d492;cursor:pointer}
      .apex-vip-banner strong{display:block;font-size:23px;margin-bottom:12px}.apex-vip-banner span{font-size:16px;color:#fff0d3}.apex-vip-banner .apex-vip-arrow{font-size:32px}
      .apex-profile-section{display:grid;gap:12px}.apex-profile-section h2{margin:0;font-size:21px}
      .apex-profile-section-heading{display:flex;align-items:center;justify-content:space-between;gap:10px}
      .apex-shortcut-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:15px 7px}
      .apex-shortcut{min-height:86px;display:grid;align-content:center;justify-items:center;gap:8px;padding:8px 4px;border:0;border-radius:10px;background:transparent;color:#f0f0f0;font:inherit;cursor:pointer;text-align:center}
      .apex-shortcut-icon{font-size:28px;line-height:1;color:#e5e8ed}.apex-shortcut-label{font-size:13px;line-height:1.2;overflow-wrap:anywhere}
      .apex-profile-footer{border-top:1px solid #292b2e;margin:4px -20px 0;padding:17px 20px;display:flex;justify-content:space-between;align-items:center;color:#ddd;cursor:pointer}
      .apex-profile-footer small{color:#85888e}.apex-nested-page{display:grid;gap:15px}.apex-nested-card{border:1px solid #202a39;border-radius:16px;background:#101827;padding:18px}.apex-nested-card h2{margin:0 0 8px}.apex-nested-card p{color:#aab4c3;line-height:1.6}.apex-nested-links{display:grid;gap:9px;margin-top:16px}.apex-nested-link{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;padding:14px 12px;border:1px solid #202a39;border-radius:11px;background:#0d1420;color:#e8edf5;text-align:left;font:inherit;cursor:pointer}.apex-nested-link span:last-child{color:#8692a4}
      @media(max-width:520px){#full-page .full-content{padding:18px 16px max(34px,env(safe-area-inset-bottom))}.apex-profile-identity{grid-template-columns:68px minmax(0,1fr) 18px;gap:13px}.apex-profile-avatar{width:68px;height:68px;font-size:25px}.apex-profile-name{font-size:18px}.apex-vip-banner{min-height:112px;padding:18px;border-radius:19px}.apex-vip-banner strong{font-size:20px}.apex-shortcut-grid{gap:10px 4px}.apex-shortcut{min-height:76px}.apex-shortcut-icon{font-size:25px}.apex-shortcut-label{font-size:12px}.apex-profile-footer{margin-left:-16px;margin-right:-16px;padding-left:16px;padding-right:16px}}
    `;
    document.head.appendChild(style);
  }

  function fullPageOpen() { return Boolean(page()?.classList.contains('open')); }
  function show(title, html, key, push = true) {
    const panel = page();
    if (!panel || !content()) return;
    if (push && fullPageOpen()) stack.push({key:panel.dataset.key || 'profile', title:titleNode()?.textContent || t('profile'), html:content().innerHTML});
    else if (!fullPageOpen()) {
      const active = document.querySelector('.view.active');
      currentView = active?.dataset.view || currentView || 'home';
      stack = [];
    }
    titleNode().textContent = title;
    content().innerHTML = html;
    panel.dataset.key = key;
    panel.classList.add('open');
    panel.setAttribute('aria-hidden','false');
    document.body.classList.add('apex-full-page-open');
    panel.scrollTop = 0;
    content().scrollTop = 0;
    A.onFullPage?.(key);
  }

  function profileMarkup() {
    const signed = Boolean(A.state.session?.access_token);
    const email = user()?.email || '';
    const initial = escape(String(accountName()).trim().charAt(0).toUpperCase() || 'A');
    const tiles = links.map(([key, icon, route]) => `<button type="button" class="apex-shortcut" data-profile-route="${route}" aria-label="${escape(t(key))}"><span class="apex-shortcut-icon" aria-hidden="true">${icon}</span><span class="apex-shortcut-label">${escape(t(key))}</span></button>`).join('');
    const common = ['c2c','futures','alpha','reserve','security','help','orders','history'].map(key => `<button type="button" class="apex-shortcut" data-profile-route="${key}"><span class="apex-shortcut-icon" aria-hidden="true">${icons[key] || '◇'}</span><span class="apex-shortcut-label">${escape(t(key))}</span></button>`).join('');
    return `<div class="apex-account-profile">
      <button type="button" class="apex-profile-identity" data-profile-route="account" aria-label="${escape(t('account'))}">
        <span class="apex-profile-avatar" aria-hidden="true">${initial}</span>
        <span><span class="apex-profile-name">${escape(accountName())}</span><span class="apex-profile-uid">${escape(t('uid'))}: ${escape(uid())}</span><span class="apex-profile-tags"><span class="apex-profile-tag">${escape(signed ? (email || t('verifiedValue')) : t('account'))}</span></span></span>
        <span class="apex-profile-chevron" aria-hidden="true">›</span>
      </button>
      <button type="button" class="apex-vip-banner" data-profile-route="vip"><span><strong>${escape(t('vip'))}</strong><span>${escape(t('vipSub'))}</span></span><span class="apex-vip-arrow" aria-hidden="true">›</span></button>
      <section class="apex-profile-section"><div class="apex-profile-section-heading"><h2>${escape(t('quick'))}</h2><button type="button" class="button quiet" data-profile-route="edit">${escape(t('edit'))}</button></div><div class="apex-shortcut-grid">${tiles}</div></section>
      <section class="apex-profile-section"><h2>${escape(t('common'))}</h2><div class="apex-shortcut-grid">${common}</div></section>
      <button type="button" class="apex-profile-footer" data-profile-route="about"><span>ⓘ &nbsp;${escape(t('about'))}</span><small>${escape(t('version'))} &nbsp; ›</small></button>
      <section class="apex-nested-card"><strong>${escape(t('assets'))}</strong><p>${escape(balance())}</p><button type="button" class="button quiet" data-profile-route="assets">${escape(t('assets'))} ›</button></section>
    </div>`;
  }

  function nestedMarkup(key) {
    const title = t(key);
    const children = subpages[key] || ['account','assets','help'];
    const linksHtml = children.map(child => `<button type="button" class="apex-nested-link" data-profile-route="${child}"><span>${escape(t(child))}</span><span>›</span></button>`).join('');
    const signed = Boolean(A.state.session?.access_token);
    const detail = key === 'account'
      ? `<p>${escape(accountName())}</p><p>${escape(t('uid'))}: ${escape(uid())}</p><p>${escape(user()?.email || t('account'))}</p>${signed ? '' : `<button type="button" class="button primary" data-profile-action="signin">${escape(document.documentElement.lang.startsWith('zh') ? '登录 / 注册' : 'Sign in / Create account')}</button>`}`
      : key === 'assets'
        ? `<p>${escape(balance())}</p><p>${escape(t('assets'))}</p>`
        : `<p>${escape(t('unavailable'))}</p>`;
    return `<div class="apex-nested-page"><section class="apex-nested-card"><h2>${escape(title)}</h2>${detail}</section><section class="apex-nested-card"><strong>${escape(title)}</strong><div class="apex-nested-links">${linksHtml}</div></section></div>`;
  }

  function route(key) {
    if (key === 'profile') { show(t('profile'), profileMarkup(), 'profile'); return; }
    if (key === 'edit') { show(t('edit'), `<section class="apex-nested-card"><h2>${escape(t('edit'))}</h2><p>${escape(t('quick'))}</p>${links.map(([item])=>`<div class="apex-nested-link"><span>${escape(t(item))}</span><span>✓</span></div>`).join('')}</section>`, 'edit'); return; }
    show(t(key), nestedMarkup(key), key);
  }

  function backManually() {
    if (!fullPageOpen()) return;
    const previous = stack.pop();
    if (previous) {
      titleNode().textContent = previous.title;
      content().innerHTML = previous.html;
      page().dataset.key = previous.key;
      page().scrollTop = 0;
      A.onFullPage?.(previous.key);
      return;
    }
    page().classList.remove('open');
    page().setAttribute('aria-hidden','true');
    page().dataset.key = '';
    document.body.classList.remove('apex-full-page-open');
    A.setTab?.(currentView || 'home');
  }

  document.addEventListener('DOMContentLoaded', () => {
    installStyles();

    // Replace the old account button handler so the avatar always opens the profile page.
    A.el('account-button')?.addEventListener('click', event => {
      event.preventDefault();
      event.stopImmediatePropagation();
      route('profile');
    }, true);

    // Use an in-page stack controlled only by the explicit back button.
    A.openPage = (key, html) => {
      if (key === 'profile') { route('profile'); return; }
      show(key, html || nestedMarkup(key), key);
    };
    A.backPage = backManually;
    A.pageStack = stack;

    A.el('page-back')?.addEventListener('click', event => {
      event.preventDefault();
      backManually();
    }, true);

    // Disable the old popstate-to-home behavior: navigation is controlled by the visible Back button.
    window.addEventListener('popstate', event => {
      if (fullPageOpen()) {
        event.stopImmediatePropagation();
        event.preventDefault();
      }
    }, true);

    document.addEventListener('click', event => {
      const routeButton = event.target.closest('[data-profile-route]');
      if (routeButton) {
        event.preventDefault();
        route(routeButton.dataset.profileRoute);
        return;
      }
      const action = event.target.closest('[data-profile-action="signin"]');
      if (action) A.showAuth?.('login');
    }, true);
  });
})();
