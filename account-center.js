(() => {
  const A = window.APEX;
  if (!A) return;
  const routes = [
    ['deposit','Deposit','充币'],['withdraw','Withdraw','提币'],['orders','Orders','订单'],['history','History','历史记录'],
    ['security','Security','安全中心'],['kyc','Identity','身份认证'],['proof','Proof of Reserves','储备证明'],['rwa','RWA Transparency','RWA 透明度'],
    ['charity','Charity Giving','慈善捐赠'],['certificates','Certificates','电子证书'],['referral','Invite Friends','邀请好友'],['vip','VIP Benefits','VIP 权益'],
    ['copy','Copy Trading','跟单交易'],['robot','AI Trading Bots','AI 量化机器人'],['earn','Flexible Earn','灵活理财'],['convert','Convert','兑换'],
    ['transfer','Transfer','划转'],['ledger','Ledger','账本'],['help','Dedicated Support','专属客服'],['terms','User Agreement','用户协议'],['about','About APEX Digital','关于 APEX Digital']
  ];
  const escapes = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[ch]));
  const zh = () => document.documentElement.lang.startsWith('zh');
  const l = (en, cn) => zh() ? cn : en;
  const routesByKey = new Map(routes.map(row => [row[0], row]));
  const page = () => A.el('full-page');
  const content = () => A.el('full-content');

  function submenu(key) {
    const route = routesByKey.get(key) || [key, key, key];
    const account = A.state.account?.profile || {};
    const balances = A.state.account?.balances || [];
    const usdtAvailable = Number(balances.find(row => String(row.asset).toUpperCase() === 'USDT')?.available || 0);
    const uid = A.state.account?.profile?.public_uid || '—';
    if (key === 'profile') return profile();
    let body = `<p>${l('Use the available account tools and verified service information on this page.', '请使用此页面提供的账户工具和已核实服务信息。')}</p>`;
    if (key === 'security') body = `<p>${l('Sign-in is authenticated by Supabase Auth. Use a unique password. Multi-factor authentication and device management are not yet connected.', '登录由 Supabase Auth 验证。请使用独立密码。多重验证和设备管理尚未接入。')}</p>`;
    if (key === 'kyc') body = `<p>${l('Identity verification is not connected to a licensed KYC provider. Do not upload identity documents through this page.', '身份认证尚未接入合规 KYC 服务商，请勿通过此页面上传身份证件。')}</p>`;
    if (key === 'convert') body = `<p>${l('Asset conversion is not activated. No conversion quote or balance change will be submitted from this page.', '资产兑换功能尚未启用，此页面不会提交兑换报价或改变余额。')}</p>`;
    if (key === 'transfer') body = `<p>${l('Internal account transfers are not activated. No transfer can be submitted from this page.', '账户内部划转尚未启用，此页面无法提交划转。')}</p>`;
    if (key === 'referral') body = `<p>${l('The referral program is not activated. Referral codes and commissions are not being issued.', '邀请返佣计划尚未启用，目前不会生成邀请码或佣金。')}</p>`;
    if (key === 'proof') body = `<p>${l('Reserve data must be independently verifiable. This page does not claim an audit or a 100% reserve ratio.', '储备数据必须能够独立核验。本页面不宣称已审计或储备率为 100%。')}</p>`;
    if (key === 'rwa') body = `<p>${l('RWA symbols are informational references, not proof of issuance, ownership, redemption, or tradability.', 'RWA 代码仅作信息参考，不代表发行、所有权、赎回或可交易性。')}</p>`;
    if (key === 'help') body = `<p>${l('Dedicated support', '专属客服')} · <a href="https://t.me/Apex11Carter" target="_blank" rel="noopener noreferrer">@Apex11Carter</a></p>`;
    if (key === 'about') body = '<p>APEX Digital · v2.6.0</p>';
    if (key === 'terms') body = `<p>${l('Digital assets carry substantial risk, including loss of principal. Public quotes may be delayed and do not guarantee execution.', '数字资产具有重大风险，可能损失本金。公开行情可能延迟且不保证成交。')}</p>`;
    if (key === 'account') body = `<p>${escapes(A.state.session?.user?.email || '')}</p><p>UID: <code data-account-uid>${escapes(uid)}</code> <button class="button quiet" type="button" data-copy-account-uid>${l('Copy UID','复制 UID')}</button></p><p>${l('Verified account','已验证账户')}</p>`;
    if (key === 'assets') body = `<p>${l('Available USDT balance','USDT 可用余额')}: ${Number.isFinite(usdtAvailable) ? usdtAvailable.toFixed(2) : '0.00'}</p>`;
    if (key === 'vip') body = `<p>${l('The VIP program is not activated. No fee discounts or membership benefits are currently applied.', 'VIP 计划尚未启用，目前没有生效的手续费折扣或会员权益。')}</p>`;
    if (key === 'copy') body = `<p>${l('Copy allocations require a supported execution and risk-management service. Review strategy disclosures before making any allocation.', '跟单配置需要受支持的执行和风险管理服务。配置前请阅读策略风险披露。')}</p>`;
    if (key === 'robot') body = `<p>${l('Bot controls are not connected to a live execution service. No strategy is running and no returns are represented.', '机器人尚未连接实时执行服务。当前没有运行策略，也不代表任何收益。')}</p>`;
    if (key === 'charity') body = `<p>${l('Donations must be confirmed by an authenticated server-side ledger and a verified recipient.', '捐赠必须由经过身份验证的服务器端账本和已核实收款方确认。')}</p>`;
    if (key === 'certificates') body = `<p>${l('Donation certificates appear after a donation is recorded by the account ledger.', '捐赠由账户账本记录后才会生成电子证书。')}</p>`;
    if (key === 'orders') {
      const rows = A.state.account?.orders || [];
      body = rows.length ? rows.map(order => `<article class="order-row"><span><strong>${escapes(order.side.toUpperCase())} · ${escapes(order.symbol)}</strong><br><small>${escapes(order.status)} · ${escapes(A.format(order.filled_quantity || 0))}/${escapes(A.format(order.quantity || 0))} filled</small><br><small>Limit ${escapes(A.format(order.limit_price || 0))}</small></span>${order.status === 'open' ? `<button class="button quiet" type="button" data-cancel-account-order="${escapes(order.id)}">Cancel</button>` : ''}</article>`).join('') : `<p class="muted">${l('No orders recorded yet.','暂无订单记录。')}</p>`;
    }
    if (key === 'history') {
      const records = [
        ...(A.state.account?.deposits || []).map(item => ({...item, kind:'Deposit'})),
        ...(A.state.account?.withdrawals || []).map(item => ({...item, kind:'Withdrawal'}))
      ].sort((a,b) => new Date(b.created_at) - new Date(a.created_at));
      body = records.length ? records.map(item => `<article class="order-row"><span><strong>${item.kind} · ${escapes(item.asset)} ${escapes(A.format(item.amount))}</strong><br><small>${escapes(item.network)} · ${escapes(item.status)}</small></span><small>${escapes(new Date(item.created_at).toLocaleString())}</small></article>`).join('') : `<p class="muted">${l('No deposit or withdrawal history yet.','暂无充提记录。')}</p>`;
    }
    if (key === 'ledger') {
      const rows = A.state.account?.ledger || [];
      body = rows.length ? rows.map(item => `<article class="order-row"><span><strong>${escapes(item.asset)} · ${escapes(item.reference_type.replace(/_/g,' '))}</strong><br><small>Available ${Number(item.available_delta) >= 0 ? '+' : ''}${escapes(A.format(item.available_delta))} · Locked ${Number(item.locked_delta) >= 0 ? '+' : ''}${escapes(A.format(item.locked_delta))}</small></span><small>${escapes(new Date(item.created_at).toLocaleString())}</small></article>`).join('') : `<p class="muted">${l('No ledger entries yet.','暂无账本记录。')}</p>`;
    }
    if (key === 'certificates') {
      const rows = A.state.account?.donations || [];
      body = rows.length ? rows.map(item => `<article class="order-row"><span><strong>${escapes(item.certificate_no)}</strong><br><small>${escapes(A.format(item.amount))} USDT · ${escapes(item.project_id)}</small></span><small>${escapes(new Date(item.created_at).toLocaleString())}</small></article>`).join('') : `<p class="muted">${l('No donation certificates yet.','暂无捐赠证书。')}</p>`;
    }
    if (key === 'deposit' || key === 'withdraw') {
      A.setTab?.('assets');
      const panelId = key === 'deposit' ? 'asset-deposit-panel' : 'asset-withdraw-panel';
      const panel = A.el(panelId);
      body = panel
        ? `<div class="asset-tool-page" data-asset-tool-slot></div>`
        : `<p>${l('This account form is temporarily unavailable.', '账户表单暂时不可用。')}</p>`;
    }
    return `<section class="panel" style="padding:16px"><p class="eyebrow">APEX DIGITAL</p><h2>${l(route[1],route[2])}</h2>${body}</section>`;
  }

  function profile() {
    const session = A.state.session;
    const account = A.state.account?.profile || {};
    const balances = A.state.account?.balances || [];
    const email = session?.user?.email || '';
    const name = account.display_name || email.split('@')[0] || l('Guest','访客');
    const uid = A.state.account?.profile?.public_uid || '—';
    const avatarPath = A.state.account?.profile?.avatar_path || '';
    const avatarUrl = avatarPath ? A.SUPABASE_URL + '/storage/v1/object/public/avatars/' + avatarPath.split('/').map(encodeURIComponent).join('/') + '?v=' + Date.now() : '';
    const avatarView = avatarUrl ? '<img src="' + escapes(avatarUrl) + '" alt="Profile photo">' : '<span>' + escapes(String(name).charAt(0).toUpperCase() || 'A') + '</span>';
    const authActions = session?.access_token ? '' : `<div class="apex-profile-auth-actions"><button type="button" class="button primary" data-center-auth="login">${l('Sign in','登录')}</button><button type="button" class="button quiet" data-center-auth="register">${l('Create account','注册')}</button></div>`;
    const bal = Number(balances.find(row => String(row.asset).toUpperCase() === 'USDT')?.available || 0);
    const quickIcons = {
      deposit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5"/><path d="M4 17v3h16v-3"/></svg>',
      withdraw: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21V9m-5 5 5-5 5 5"/><path d="M4 7V4h16v3"/></svg>',
      orders: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>',
      history: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/><path d="M4 5v4h4"/></svg>',
      security: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 19 6v5c0 4.7-2.8 8-7 10-4.2-2-7-5.3-7-10V6z"/><path d="m8.5 12 2.2 2.2 4.8-5"/></svg>',
      kyc: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6 16c.8-1.5 1.8-2 3-2s2.2.5 3 2m3-5h3m-3 3h3"/></svg>',
      proof: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 19 6v5c0 4.7-2.8 8-7 10-4.2-2-7-5.3-7-10V6z"/><path d="M8 14v-2m4 2V9m4 5v-4"/></svg>',
      rwa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 20h18M5 20V9l7-5 7 5v11"/><path d="M9 20v-6h6v6M8 10h.01M16 10h.01"/></svg>'
    };
    const fallbackMenuIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M8 12h8M12 8v8"/></svg>';
    const grid = routes.map(([key,en,cn]) => `<button type="button" class="apex-profile-entry" data-center-route="${key}"><span class="apex-menu-card-icon">${quickIcons[key] || fallbackMenuIcon}</span><b class="apex-menu-card-label">${l(en,cn)}</b><span class="apex-menu-card-arrow" aria-hidden="true">›</span></button>`).join('');
    return `<div class="apex-profile-layout">
      <section class="apex-identity-card"><div class="apex-avatar-wrap"><button type="button" class="apex-identity-avatar" id="apex-avatar-upload" aria-label="Change profile photo">${avatarView}<span class="apex-avatar-edit">✎</span></button><input id="apex-avatar-file" type="file" accept="image/jpeg,image/png,image/webp" hidden></div><div><p class="eyebrow">${l('PERSONAL CENTER','个人中心')}</p><h2>${escapes(name)}</h2><p>${escapes(email || l('Sign in to view account','登录查看账户'))}</p><small data-profile-uid>UID ${escapes(uid)} · ${l('Account ID','账户编号')}</small></div><button type="button" class="button quiet" data-copy-account-uid>${l('Copy UID','复制 UID')}</button></section>
      ${authActions}
      <button type="button" class="apex-vip-card" data-open="vip"><span><b>${l('VIP 0','VIP 0')}</b><small>${l('Current membership tier','当前会员等级')}</small></span><strong>${l('VIP BENEFITS','VIP 权益')} →</strong></button>
      <section class="apex-account-stats"><article><small>${l('Available USDT','USDT 可用')}</small><strong class="num">$${Number.isFinite(bal) ? bal.toFixed(2) : '0.00'}</strong></article><article><small>${l('Orders','订单')}</small><strong class="num">${A.state.account?.orders?.length || 0}</strong></article><article><small>${l('Deposits','充币')}</small><strong class="num">${A.state.account?.deposits?.length || 0}</strong></article><article><small>${l('Withdrawals','提币')}</small><strong class="num">${A.state.account?.withdrawals?.length || 0}</strong></article></section>
      <section class="panel" data-admin-panel hidden><div class="panel-heading"><h3>ADMIN REVIEW</h3><button class="button quiet" data-admin-refresh type="button">${l('Refresh','刷新')}</button></div><p class="fine-print" data-admin-status>${l('Administrator role is required.','需要管理员权限。')}</p><div data-admin-requests></div></section>
      <section class="apex-menu-section"><h3>${l('All 21 Account Services','全部 21 项账户服务')}</h3><div class="apex-services">${grid}</div></section>
      <section class="apex-menu-section"><label>${l('Language','语言')}<select id="apex-center-language" aria-label="Language"></select></label><p class="fine-print">${l('APEX Digital · v2.6.0','APEX Digital · v2.6.0')} · <a href="https://t.me/Apex11Carter" target="_blank" rel="noopener noreferrer">@Apex11Carter</a></p></section>
    </div>`;
  }

  function ensureProfileAfterAdmin() {
    const root = content();
    if (!root || page()?.dataset.key !== 'profile' || root.querySelector('.apex-profile-layout')) return;
    const holder = document.createElement('div');
    holder.className = 'apex-profile-layout-host';
    holder.innerHTML = profile();
    const admin = root.querySelector('#supabase-deposit-admin');
    if (admin) admin.insertAdjacentElement('afterend', holder);
    else root.appendChild(holder);
  }

  function mountAssetTool(key) {
    if (key !== 'deposit' && key !== 'withdraw') return;
    const panel = A.el(key === 'deposit' ? 'asset-deposit-panel' : 'asset-withdraw-panel');
    const slot = content()?.querySelector('[data-asset-tool-slot]');
    if (panel && slot) slot.appendChild(panel);
  }

  function restoreAssetTool() {
    const root = content();
    const host = A.el('asset-tools-store');
    if (!root || !host) return;
    for (const id of ['asset-deposit-panel','asset-withdraw-panel']) {
      const panel = root.querySelector('#' + id);
      if (panel) host.appendChild(panel);
    }
  }

  function show(key) {
    const root = content();
    if (!root) return;
    if (page()?.classList.contains('open')) A.pageStack?.push?.({ key: page().dataset.key || 'profile', title: A.el('full-title')?.textContent || 'Personal center', html: root.innerHTML });
    else A.pageStack = [];
    const route = routesByKey.get(key);
    A.el('full-title').textContent = key === 'profile' ? l('Personal center','个人中心') : l(route?.[1] || key, route?.[2] || key);
    root.innerHTML = key === 'profile' ? profile() : submenu(key);
    mountAssetTool(key);
    page().dataset.key = key; page().classList.add('open'); page().setAttribute('aria-hidden','false'); document.body.classList.add('apex-full-page-open');
    syncLanguage();
    A.onFullPage?.(key);
    if (key === 'profile') { ensureProfileAfterAdmin(); A.renderAdmin?.(A.state.account); }
  }

  const langs = [['en','English'],['zh-CN','简体中文'],['zh-TW','繁體中文'],['ja','日本語'],['ko','한국어'],['vi','Tiếng Việt'],['th','ไทย'],['id','Bahasa Indonesia'],['es','Español'],['ru','Русский'],['ar','العربية']];
  function syncLanguage() {
    const select = A.el('apex-center-language'); if (!select) return;
    select.innerHTML = langs.map(([code,name]) => `<option value="${code}">${name}</option>`).join('');
    select.value = localStorage.getItem('apex.ui.language') || 'en';
  }

  function installStyle() {
    if (A.el('apex-profile-style')) return;
    const style = document.createElement('style'); style.id='apex-profile-style';
    style.textContent = `.apex-profile-layout{display:grid;gap:14px}.apex-identity-card{display:grid;grid-template-columns:52px 1fr auto;align-items:center;gap:12px;padding:16px;border:1px solid #1E2D4A;border-radius:16px;background:#0F182A}.apex-identity-card h2{margin:2px 0}.apex-identity-card p{margin:3px 0;color:#aab8ce}.apex-identity-card small,.apex-identity-card .eyebrow{color:#8ea2be}.apex-avatar-wrap{position:relative;width:48px;height:48px}.apex-identity-avatar{position:relative;overflow:hidden;width:48px;height:48px;padding:0;display:grid;place-items:center;border-radius:50%;background:#142038;border:1px solid #1D6FF2;color:#fff;font-size:20px;font-weight:800;cursor:pointer}.apex-identity-avatar img{width:100%;height:100%;object-fit:cover}.apex-avatar-edit{position:absolute;right:-1px;bottom:-1px;width:18px;height:18px;border-radius:50%;background:#1D6FF2;color:#fff;font-size:12px;line-height:18px}.apex-vip-card{width:100%;display:flex;align-items:center;justify-content:space-between;padding:18px;border:1px solid #F59E0B66;border-radius:16px;background:linear-gradient(110deg,#35280f,#161a23);color:#f8d889;text-align:left;cursor:pointer}.apex-vip-card span{display:grid;gap:4px}.apex-vip-card small{color:#d1bb84}.apex-account-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}.apex-account-stats article{display:grid;gap:4px;padding:11px 8px;background:#142038;border:1px solid #1E2D4A;border-radius:12px}.apex-account-stats small{color:#91a5c1;font-size:11px}.apex-account-stats strong{font-variant-numeric:tabular-nums}.apex-menu-section{padding:14px;border:1px solid #1E2D4A;border-radius:15px;background:#0F182A}.apex-menu-section h3{margin:0 0 12px}.apex-quick-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}.apex-quick-card{min-height:84px;display:grid;align-content:center;justify-items:center;gap:7px;border:1px solid #1E2D4A;border-radius:12px;background:#142038;color:#edf3ff}.apex-quick-card b{font-size:11px;text-align:center}.apex-line-icon{width:38px;height:38px;display:grid;place-items:center;border-radius:11px;background:linear-gradient(145deg,#172b43,#101c2d);border:1px solid #2b4058;color:#8fc4ef}.apex-line-icon svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.65;stroke-linecap:round;stroke-linejoin:round}.apex-quick-card{min-height:92px;padding:10px 5px;transition:border-color .18s ease,background .18s ease}.apex-quick-card:active{background:#192b40}.apex-quick-card b{font-size:11px;font-weight:600;line-height:1.25}.apex-services{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-auto-rows:1fr;gap:8px}.apex-profile-entry{width:100%;cursor:pointer}.apex-profile-entry{min-width:0;min-height:86px;display:grid;grid-template-rows:32px auto 12px;align-items:center;justify-items:center;gap:5px;padding:9px 5px;border:1px solid #1E2D4A;border-radius:12px;background:#142038;color:#edf3ff;text-align:center;overflow-wrap:anywhere}.apex-menu-card-icon{width:32px;height:32px;display:grid;place-items:center;border:1px solid #2b4058;border-radius:9px;background:#101d30;color:#8fc4ef}.apex-menu-card-icon svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.65;stroke-linecap:round;stroke-linejoin:round}.apex-menu-card-label{font-size:10px;line-height:1.2;font-weight:650}.apex-menu-card-arrow{font-size:12px;line-height:12px;color:#7e95b3}.apex-profile-entry:hover,.apex-quick-card:hover{border-color:#1D6FF2}.apex-menu-section select{margin-top:5px}@media(max-width:420px){.apex-account-stats{grid-template-columns:repeat(2,1fr)}.apex-identity-card{grid-template-columns:48px 1fr}.apex-identity-card>[data-copy-account-uid]{grid-column:1/-1}.apex-services{grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.apex-profile-entry{min-height:82px;padding:8px 3px}.apex-menu-card-label{font-size:9px}}`;
    document.head.appendChild(style);
  }

  async function uploadAvatar(file) {
    const session = A.state.session;
    if (!session?.access_token || !session.user?.id) return A.showAuth?.('login');
    const formats = { 'image/jpeg':'jpg', 'image/png':'png', 'image/webp':'webp' };
    if (!file || !formats[file.type]) return A.notify?.(l('Choose a JPG, PNG or WebP image.','请选择 JPG、PNG 或 WebP 图片。'));
    if (file.size > 3 * 1024 * 1024) return A.notify?.(l('Image must be 3 MB or smaller.','图片不能超过 3 MB。'));
    const path = session.user.id + '/avatar.' + formats[file.type];
    const url = A.SUPABASE_URL + '/storage/v1/object/avatars/' + path.split('/').map(encodeURIComponent).join('/');
    const input = A.el('apex-avatar-file');
    if (input) input.disabled = true;
    try {
      const upload = await fetch(url, { method:'POST', headers:{ apikey:A.SUPABASE_KEY, Authorization:'Bearer ' + session.access_token, 'Content-Type':file.type, 'x-upsert':'true' }, body:file });
      if (!upload.ok) { const error = await upload.json().catch(()=>({})); throw new Error(error.message || error.error || 'Upload failed (' + upload.status + ')'); }
      await A.api('/api/profile/avatar', { method:'PATCH', body:JSON.stringify({ avatar_path:path }) });
      A.state.account = A.state.account || {};
      A.state.account.profile = A.state.account.profile || {};
      A.state.account.profile.avatar_path = path;
      A.renderAuth?.();
      const holder = content()?.querySelector('#apex-avatar-upload');
      if (holder) holder.innerHTML = '<img src="' + escapes(A.SUPABASE_URL + '/storage/v1/object/public/avatars/' + path.split('/').map(encodeURIComponent).join('/') + '?v=' + Date.now()) + '" alt="Profile photo"><span class="apex-avatar-edit">✎</span>';
      A.notify?.(l('Profile photo updated.','头像已更新。'));
    } catch (error) { A.notify?.(error.message || l('Avatar upload failed.','头像上传失败。')); }
    finally { if (input) { input.disabled = false; input.value = ''; } }
  }
  function refreshProfileData() {
    const root = content();
    if (!root || page()?.dataset.key !== 'profile') return;
    const uid = A.state.account?.profile?.public_uid || '—';
    const label = root.querySelector('[data-profile-uid]');
    const emailVerified = Boolean(A.state.session?.user?.email_confirmed_at);
    if (label) label.textContent = 'UID ' + uid + ' · ' + (emailVerified ? l('Email verified','邮箱已验证') : l('Account ID','账户编号'));
    const path = A.state.account?.profile?.avatar_path;
    const avatar = root.querySelector('#apex-avatar-upload');
    if (path && avatar && !avatar.querySelector('img')) {
      const url = A.SUPABASE_URL + '/storage/v1/object/public/avatars/' + String(path).split('/').map(encodeURIComponent).join('/') + '?v=' + Date.now();
      avatar.innerHTML = '<img src="' + escapes(url) + '" alt="Profile photo"><span class="apex-avatar-edit">✎</span>';
    }
  }
  document.addEventListener('click', event => {
    const avatarButton = event.target.closest('#apex-avatar-upload');
    if (avatarButton) { event.preventDefault(); A.el('apex-avatar-file')?.click(); return; }
    const feature = event.target.closest('[data-open]');
    if (feature) { event.preventDefault(); event.stopImmediatePropagation(); show(feature.dataset.open); return; }
    const accountButton = event.target.closest('#account-button');
    if (accountButton) { event.preventDefault(); event.stopImmediatePropagation(); show('profile'); return; }
    if (event.target.closest('#profile-auth')) { event.preventDefault(); event.stopImmediatePropagation(); A.showAuth?.('login'); return; }
    if (event.target.closest('#profile-signout')) { event.preventDefault(); event.stopImmediatePropagation(); A.signOut?.(); return; }
    const authAction = event.target.closest('[data-center-auth]');
    if (authAction) { event.preventDefault(); event.stopImmediatePropagation(); A.showAuth?.(authAction.dataset.centerAuth); return; }
    const route = event.target.closest('[data-center-route]');
    if (route) { event.preventDefault(); event.stopImmediatePropagation(); show(route.dataset.centerRoute); return; }
    const cancelOrder = event.target.closest('[data-cancel-account-order]');
    if (cancelOrder) { event.preventDefault(); A.cancelOrder?.(cancelOrder.dataset.cancelAccountOrder); return; }
    if (event.target.closest('[data-center-assets]')) { event.preventDefault(); A.setTab?.('assets'); page().classList.remove('open'); page().setAttribute('aria-hidden','true'); document.body.classList.remove('apex-full-page-open'); }
    if (event.target.closest('[data-copy-account-uid]')) {
      event.preventDefault();
      const uid = A.state.account?.profile?.public_uid;
      if (uid && navigator.clipboard?.writeText) navigator.clipboard.writeText(uid).then(() => A.notify?.(l('UID copied','UID 已复制'))).catch(() => A.notify?.(uid));
      else if (uid) A.notify?.(uid);
    }
  }, true);
  document.addEventListener('change', event => {
    if (event.target.id === 'apex-avatar-file') { const file = event.target.files?.[0]; if (file) uploadAvatar(file); return; }
    if (event.target.id === 'language-switch') {
      const selected = event.target.value || 'en';
      localStorage.setItem('apex.ui.language', selected);
      A.APEX_I18N?.apply?.(selected);
      if (page()?.classList.contains('open')) show(page().dataset.key || 'profile');
      return;
    }
    if (event.target.id !== 'apex-center-language') return;
    const selected = event.target.value || 'en';
    localStorage.setItem('apex.ui.language', selected);
    const topSelect = A.el('language-switch');
    if (topSelect) topSelect.value = selected;
    A.APEX_I18N?.apply?.(selected);
    const key = page()?.dataset.key || 'profile';
    show(key);
  });
  const back = A.el('page-back');
  back?.addEventListener('click', event => {
    if (!page()?.classList.contains('open')) return;
    event.preventDefault(); event.stopImmediatePropagation();
    const closePage = () => {
      restoreAssetTool();
      page().classList.remove('open');
      page().setAttribute('aria-hidden','true');
      page().dataset.key = '';
      document.body.classList.remove('apex-full-page-open');
      const activeTab = document.querySelector('.view.active')?.dataset.view || 'home';
      if (location.hash.startsWith('#page/')) history.replaceState({ apexTab: activeTab }, '', '#' + activeTab);
    };
    if (A.pageStack?.length) {
      const previous = A.pageStack.pop();
      if (previous.key) {
        A.el('full-title').textContent = previous.title;
        content().innerHTML = previous.html;
        page().dataset.key = previous.key;
        page().classList.add('open');
        page().setAttribute('aria-hidden','false');
        document.body.classList.add('apex-full-page-open');
        syncLanguage();
        A.onFullPage?.(previous.key);
      } else {
        content().innerHTML = previous.html || '';
        closePage();
      }
    } else {
      closePage();
    }
  }, true);
  A.openPage = (key, html) => { if (key === 'profile') return show('profile'); if (html) { show(key); content().innerHTML = html; } else show(key); };
  A.renderAccountCenter = refreshProfileData;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', installStyle, { once: true }); else installStyle();
})();
