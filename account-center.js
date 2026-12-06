(() => {
  const A = window.APEX;
  if (!A) return;
  const routes = [
    ['kyc','Identity verification','身份认证'],['security','Security center','安全中心'],['addressbook','Address book','地址簿管理'],
    ['ledger','Account ledger','资金流水'],['orders','My orders','我的订单'],['api','API key information','API 密钥说明'],
    ['vip','VIP fee schedule','VIP 费率表'],['referral','Referral program','邀请返佣'],['rewards','Rewards center','奖励中心'],
    ['launchpool','Launchpool information','Launchpool 资讯'],['earn','Flexible earn','活期产品介绍'],['robot','AI strategies & copy trading','AI 策略与跟单展示'],
    ['charity','Charity projects','公益捐赠项目'],['notifications','Notifications','消息通知'],['preferences','Preferences','偏好设置'],
    ['language','Language settings','语言设置'],['help','Help center','帮助中心'],['about','About APEX','关于 APEX'],
    ['terms','Risk disclosure & user agreement','风控与用户协议'],['support','Customer support','客服入口'],['signout','Sign out','退出登录']
  ];
  const escapes = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[ch]));
  const zh = () => document.documentElement.lang.startsWith('zh');
  const l = (en, cn) => A.APEX_I18N?.translateText?.(en, cn) || (zh() ? cn : en);
  const routesByKey = new Map(routes.map(row => [row[0], row]));
  routesByKey.set('tradfi', ['tradfi','TradFi / RWA','TradFi / RWA']);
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
    if (key === 'addressbook') body = `<p>${l('Saved withdrawal addresses are not connected to a customer address-book service yet. Do not store seed phrases or private keys here.','当前尚未接入客户地址簿服务。请勿在此保存助记词或私钥。')}</p><p class="fine-print">${l('Address book status: Not connected','地址簿状态：尚未接入')}</p>`;
    if (key === 'api') body = `<p>${l('API key creation, permissions, rotation and revocation are not enabled in this customer interface. Never share API secrets with support.','当前客户界面尚未开放 API 密钥创建、权限、轮换或撤销功能。请勿向客服分享 API 密钥。')}</p><p class="fine-print">API key management · Not enabled</p>`;
    if (key === 'rewards') body = `<p>${l('Only rewards confirmed by the authenticated account service are displayed. No sample, promotional or estimated reward balance is shown here.','仅显示经过账户服务确认的奖励。此处不会显示样例、促销或估算奖励余额。')}</p><p class="fine-print">${l('Confirmed reward records','已确认奖励记录')}: ${(A.state.account?.rewards || []).length}</p>`;
    if (key === 'notifications') body = `<p>${l('Account notices and security alerts will appear here when the notification service is connected. This page does not create sample alerts.','通知服务接通后，账户公告和安全提醒会显示在这里。本页面不会生成虚假通知。')}</p><p class="fine-print">${l('Notification service: Not connected','通知服务：尚未接入')}</p>`;
    if (key === 'preferences') body = `<p>${l('Language is saved on this device. Other account preferences are not saved until a preferences service is connected.','语言设置保存在当前设备。其他账户偏好需等待偏好设置服务接通后才能保存。')}</p><p class="fine-print">${l('Saved preferences: Language only','已保存偏好：仅语言')}</p>`;
    if (key === 'language') body = `<p>${l('Choose one of the 11 interface languages supported by the main site.','选择主站支持的 11 种界面语言。')}</p><label>${l('Interface language','界面语言')}<select id="apex-center-language" aria-label="Interface language"></select></label>`;
    if (key === 'support') body = `<p>${l('Contact APEX support through the linked Telegram account. Support will never ask for your password, one-time code, recovery phrase or private key.','通过关联的 Telegram 账户联系 APEX 客服。客服不会索要密码、一次性验证码、助记词或私钥。')}</p><p><a href="https://t.me/Apex11Carter" target="_blank" rel="noopener noreferrer">@Apex11Carter · Open Telegram</a></p>`;
    if (key === 'security') body = `<p>${l('Sign-in is authenticated by Supabase Auth. Use a unique password. Multi-factor authentication and device management are not yet connected.', '登录由 Supabase Auth 验证。请使用独立密码。多重验证和设备管理尚未接入。')}</p>`;
    if (key === 'kyc') body = `<p>${l('Identity verification is not connected to a licensed KYC provider. Do not upload identity documents through this page.', '身份认证尚未接入合规 KYC 服务商，请勿通过此页面上传身份证件。')}</p>`;
    if (key === 'convert') body = `<p>${l('Conversion information and supported routes. An exchange will only be submitted after a verified quote and execution service are available.','兑换信息与支持路线。只有在报价和执行服务经过验证后，才会提交兑换。')}</p>`;
    if (key === 'transfer') body = `
      <section class="panel apex-transfer-form">
        <div class="apex-transfer-route">
          <label>${l('From','从')}<select id="transfer-from"><option value="spot">Spot account · 现货账户</option><option value="perpetual">Perpetual account · 合约账户</option><option value="earn">Earn account · 理财账户</option></select></label>
          <button type="button" class="button quiet apex-transfer-swap" id="transfer-swap" aria-label="Swap transfer direction">⇅</button>
          <label>${l('To','到')}<select id="transfer-to"><option value="perpetual">Perpetual account · 合约账户</option><option value="spot">Spot account · 现货账户</option><option value="earn">Earn account · 理财账户</option></select></label>
        </div>
        <label>${l('Asset','币种')}<select id="transfer-asset">${[...new Set(balances.map(row => String(row.asset || '').toUpperCase()))].filter(Boolean).sort().map(asset => `<option value="${escapes(asset)}">${escapes(asset)}</option>`).join('') || '<option value="USDT">USDT</option>'}</select></label>
        <label>${l('Amount','划转数量')}<div class="apex-transfer-amount"><input id="transfer-amount" type="number" min="0" step="any" inputmode="decimal" placeholder="0.00"><button type="button" class="button quiet" id="transfer-max">Max</button></div></label>
        <p class="fine-print" id="transfer-available">${l('Available balance','可用余额')}: —</p>
        <button type="button" class="button primary full" id="transfer-submit" disabled>${l('Confirm transfer','确认划转')}</button>
        <p class="fine-print apex-transfer-notice">${l('Transfers are not enabled yet: the current balance ledger has no Spot / Perpetual / Earn sub-account fields or atomic transfer service. This form will not move or change customer funds.','划转功能尚未启用：当前余额账本没有 Spot / Perpetual / Earn 子账户字段，也没有原子化划转服务。本表单不会移动或修改客户资金。')}</p>
      </section>`;
    if (key === 'referral') body = `<p>${l('Referral overview. Referral attribution and commission credits are shown only after they are recorded by the account service.','邀请计划概览。只有账户服务实际记录后，才会显示邀请归属和佣金入账。')}</p><p class="fine-print">${l('No referral code or commission is currently recorded for this account.','当前账户暂无已记录的邀请码或佣金。')}</p>`;
    if (key === 'proof') body = `<p>${l('Reserve data must be independently verifiable. This page does not claim an audit or a 100% reserve ratio.', '储备数据必须能够独立核验。本页面不宣称已审计或储备率为 100%。')}</p>`;
    if (key === 'tradfi') body = `<p>${l('TradFi market references and tokenized-equity information. Reference symbols do not represent issued, custodied or redeemable shares.','TradFi 市场参考与代币化股票信息。参考代码不代表已发行、托管或可赎回的股票。')}</p><ul><li>NVDAon · NVDA reference</li><li>TSLAon · TSLA reference</li><li>AMZNon · AMZN reference</li><li>SPYon · SPY reference</li><li>QQQon · QQQ reference</li></ul><p class="fine-print">${l('No TradFi account balance or security ownership is recorded here.','此处不记录 TradFi 账户余额或证券所有权。')}</p>`;
    if (key === 'launchpool') body = `<p>${l('Launchpool product information. Participation terms, token issuer, custody, eligibility and reward calculations must be published and verified before launch.','Launchpool 产品信息。上线前必须公布并核实参与条款、代币发行方、托管、资格条件及奖励计算方式。')}</p><p class="fine-print">${l('No subscription or reward balance is currently recorded for this account.','当前账户没有已记录的申购或奖励余额。')}</p>`;
    if (key === 'rwa') body = `<p>${l('RWA symbols are informational references, not proof of issuance, ownership, redemption, or tradability.', 'RWA 代码仅作信息参考，不代表发行、所有权、赎回或可交易性。')}</p>`;
    if (key === 'help') body = `<p>${l('Browse account guidance for login, email verification, deposits, withdrawals, security and market references. Never share passwords, one-time codes, recovery phrases or private keys.','查看登录、邮箱验证、充值、提现、安全和行情参考说明。请勿分享密码、一次性验证码、助记词或私钥。')}</p><p class="fine-print">${l('Use the separate Customer support page for direct assistance.','如需直接协助，请使用独立的客服入口页面。')}</p>`;
    if (key === 'about') body = '<p><strong>APEX Digital</strong></p><p>Public market reference data, TradingView chart access and customer account tools.</p><p>Customer support · <a href="https://t.me/Apex11Carter" target="_blank" rel="noopener noreferrer">@Apex11Carter</a></p><p class="fine-print">Public market references are separate from APEX order execution. This page does not claim a regulatory license, custody status or securities issuance.</p>';
    if (key === 'terms') body = `<h3>${l('User Service Agreement & Risk Disclosure','用户服务协议与风险披露')}</h3><p>${l('Use APEX Digital lawfully, provide accurate account details and protect your credentials. Access may be restricted for security, legal or operational reasons.','请合法使用 APEX Digital，提供准确账户资料并保护登录凭据。出于安全、法律或运营原因，访问可能受到限制。')}</p><h4>${l('Market risk','市场风险')}</h4><p>${l('Digital assets and tokenized products are volatile and may result in partial or total loss. Quotes may be delayed or indicative. Strategy examples and past performance do not predict future results.','数字资产及代币化产品波动剧烈，可能导致部分或全部损失。行情可能延迟或仅供参考。策略示例及过往表现不代表未来结果。')}</p><h4>${l('Deposits and withdrawals','充值与提现')}</h4><p>${l('Deposits are credited only after independent transaction verification. A withdrawal request is not proof of on-chain payout. Fees, supported networks and processing times may change.','充值仅在独立核验交易后入账。提现申请不代表已完成链上付款。费用、支持网络和处理时间可能变化。')}</p><h4>${l('Products and third parties','产品与第三方')}</h4><p>${l('RWA reference symbols do not establish issuance, ownership or redemption rights. Earn, Launchpool, copy trading and charitable receipts require separate verified terms.','RWA 参考代码不构成发行、所有权或赎回权证明。理财、Launchpool、跟单及慈善凭证均须有单独核实条款。')}</p><h4>${l('No advice or guarantee','不构成建议或保证')}</h4><p>${l('Content is informational, not investment, legal or tax advice. No profit, liquidity, uninterrupted access or regulatory status is guaranteed.','页面内容仅供信息参考，不构成投资、法律或税务建议。不保证收益、流动性、持续访问或监管身份。')}</p><p class="fine-print">APEX Digital · @Apex11Carter</p>`;
    if (key === 'signout') body = `<p>${l('Sign out of this authenticated session on this device.','退出此设备上的当前登录会话。')}</p><button type="button" class="button danger full" data-center-signout>${l('Confirm sign out','确认退出登录')}</button>`;
    if (key === 'account') body = `<p>${escapes(A.state.session?.user?.email || '')}</p><p>UID: <code data-account-uid>${escapes(uid)}</code> <button class="button quiet" type="button" data-copy-account-uid>${l('Copy UID','复制 UID')}</button></p><p>${l('Verified account','已验证账户')}</p>`;
    if (key === 'assets') body = `<p>${l('Available USDT balance','USDT 可用余额')}: ${Number.isFinite(usdtAvailable) ? usdtAvailable.toFixed(2) : '0.00'}</p>`;
    if (key === 'vip') body = `
      <section class="apex-vip-current"><div><small>${l('CURRENT MEMBERSHIP','当前会员等级')}</small><strong>VIP 0</strong><span>${l('Base membership tier','基础会员等级')}</span></div><span class="apex-vip-current-mark">◇ APEX VIP</span></section>
      <section class="panel apex-vip-schedule">
        <h3>${l('VIP 0–VIP 5 fee schedule','VIP 0–VIP 5 阶梯费率')}</h3>
        <p class="fine-print">${l('Fee percentages, 24-hour withdrawal limits and upgrade thresholds have not been published or configured by the operator. Values are deliberately shown as pending, not estimated. This schedule is not applied to order execution.','运营方尚未公布或配置手续费比例、24 小时提现额度及升级门槛。此处明确显示为待配置，不使用估算数值；本费率表不会应用于实际订单。')}</p>
        <div class="table-scroll apex-vip-table-wrap"><table class="apex-fee-table"><thead><tr><th>Tier</th><th>${l('Spot maker','现货挂单')}</th><th>${l('Spot taker','现货吃单')}</th><th>${l('Perpetual','合约费率')}</th><th>${l('24h withdrawal','24H 提现额度')}</th><th>${l('Upgrade condition','升级条件')}</th></tr></thead><tbody>
          ${Array.from({length:6},(_,i)=>`<tr class="${i===0?'current':''}"><td><strong>VIP ${i}</strong>${i===0?' · Current':''}</td><td>—</td><td>—</td><td>—</td><td>${l('Not set','未配置')}</td><td>${i===0?l('Base tier','基础等级'):l('Not published','未公布')}</td></tr>`).join('')}
        </tbody></table></div>
        <p class="fine-print">${l('Ask support for the currently approved fee schedule before placing an order.','下单前请向客服确认当前正式批准的费率表。')}</p>
      </section>`;
    if (key === 'copy') body = `<p>${l('Strategy research profiles · simulation only. No live trader performance, customer allocation or returns are represented.','策略研究档案 · 仅模拟展示。不代表真实交易员业绩、客户跟单或收益。')}</p>${[['A','Momentum Research','Trend following · High volatility'],['B','Balanced Allocation','Multi-asset · Medium risk'],['C','Quant Range Model','Mean reversion · High risk'],['D','Macro Rotation','Macro signals · Medium-high risk']].map(x=>`<article class="order-row"><span><b>Strategy ${x[0]} · ${x[1]}</b><br><small>${x[2]}</small></span><span class="fine-print">Simulation</span></article>`).join('')}`;
    if (key === 'earn') body = `<p>${l('Flexible earn product information. Rates, custody, lock-up, redemption conditions and principal risk must be published and independently reviewed before any product is offered.','活期理财产品信息。任何产品上线前，必须公布并独立核实利率、托管、锁定期、赎回条件及本金风险。')}</p><p class="fine-print">${l('No earn subscription or yield accrual is currently recorded in your account.','当前账户没有已记录的理财申购或收益计提。')}</p>`;
    if (key === 'robot') body = `<p>${l('AI strategy research and copy-trading information, including strategy descriptions, risk limits and monitoring concepts. This page does not connect to live signal providers, copy customer positions or place automated orders.','AI 策略研究与跟单交易介绍，包括策略说明、风险限制和监控概念。本页面未连接实时信号提供方，不会复制客户仓位或自动下单。')}</p><p class="fine-print">${l('Strategy execution: Not connected','策略执行：尚未接入')}</p>`;
    if (key === 'charity') body = `<p>${l('Donation project details and public totals should be displayed only after reconciliation with verified recipient records. No donation amount or certificate is created by this page.','公益项目详情和公开总额应在与已核实收款记录对账后发布。本页面不会创建捐赠金额或证书。')}</p><p class="fine-print">${l('Donation project data: Awaiting verified publication','公益项目数据：等待核实后发布')}</p>`;
    if (key === 'certificates') body = `<p>${l('Donation certificates appear after a donation is recorded by the account ledger.', '捐赠由账户账本记录后才会生成电子证书。')}</p>`;
    if (key === 'orders') {
      const rows = A.state.account?.orders || [];
      body = rows.length ? rows.map(order => `<article class="order-row"><span><strong>${escapes(order.side.toUpperCase())} · ${escapes(order.symbol)}</strong><br><small>${escapes(order.status)} · ${escapes(A.format(order.filled_quantity || 0))}/${escapes(A.format(order.quantity || 0))} filled</small><br><small>Limit ${escapes(A.format(order.limit_price || 0))}</small></span>${order.status === 'open' ? `<button class="button quiet" type="button" data-cancel-account-order="${escapes(order.id)}">Cancel</button>` : ''}</article>`).join('') : `<p class="muted">${l('No orders recorded yet.','暂无订单记录。')}</p>`;
    }
    if (key === 'ledger') {
      const records = [
        ...(A.state.account?.deposits || []).map(x => ({...x, kind:'Deposit'})),
        ...(A.state.account?.withdrawals || []).map(x => ({...x, kind:'Withdrawal'})),
        ...(A.state.account?.orders || []).map(x => ({...x, kind:'Order'}))
      ].sort((x,y)=>new Date(y.created_at || 0)-new Date(x.created_at || 0));
      body = records.length ? records.map(x => `<article class="order-row"><span><b>${escapes(x.kind)} · ${escapes(x.asset || x.symbol || '')}</b><br><small>${escapes(x.status || x.side || 'Recorded')} · ${escapes(A.format(x.amount ?? x.quantity ?? 0))}</small></span><small class="fine-print">${x.created_at ? escapes(new Date(x.created_at).toLocaleString()) : ''}</small></article>`).join('') : `<p class="muted">${l('No ledger entries are recorded for this account yet.','此账户目前没有已记录的账本条目。')}</p>`;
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
    const avatarView = '<span>' + escapes(String(name).charAt(0).toUpperCase() || 'A') + '</span>';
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
      <section class="apex-menu-section"><h3>${l('All 21 Account Services','全部 21 项账户服务')}</h3><div class="apex-services">${grid}</div></section>
      <section class="apex-menu-section"><label>${l('Language','语言')}<select id="apex-center-language" aria-label="Language"></select></label><p class="fine-print">${l('APEX Digital · v2.6.0','APEX Digital · v2.6.0')} · <a href="https://t.me/Apex11Carter" target="_blank" rel="noopener noreferrer">@Apex11Carter</a></p></section>
    </div>`;
  }

  async function loadProfileAvatar(root) {
    const path = A.state.account?.profile?.avatar_path;
    const button = root?.querySelector('#apex-avatar-upload');
    if (!path || !button || !A.getAvatarUrl) return;
    const url = await A.getAvatarUrl(path);
    if (!url || !button.isConnected || A.state.account?.profile?.avatar_path !== path) return;
    const img = document.createElement('img'); img.src = url; img.alt = 'Profile photo';
    const edit = button.querySelector('.apex-avatar-edit');
    button.replaceChildren(img);
    if (edit) button.appendChild(edit);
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
    loadProfileAvatar(root);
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
    // Restore moved forms before taking the page-stack snapshot, so snapshots never clone form IDs.
    restoreAssetTool();
    if (page()?.classList.contains('open')) A.pageStack?.push?.({ key: page().dataset.key || 'profile', title: A.el('full-title')?.textContent || 'Personal center', html: root.innerHTML });
    else A.pageStack = [];
    const route = routesByKey.get(key);
    A.el('full-title').textContent = key === 'profile' ? l('Personal center','个人中心') : l(route?.[1] || key, route?.[2] || key);
    root.innerHTML = key === 'profile' ? profile() : submenu(key);
    mountAssetTool(key);
    page().dataset.key = key; page().classList.add('open'); page().setAttribute('aria-hidden','false'); document.body.classList.add('apex-full-page-open');
    syncLanguage();
    if (key === 'transfer') {
      const names = { spot:l('Spot account','现货账户'), perpetual:l('Perpetual account','合约账户'), earn:l('Earn account','理财账户') };
      ['transfer-from','transfer-to'].forEach(id => {
        const select = A.el(id);
        select?.querySelectorAll('option').forEach(option => { option.textContent = names[option.value] || option.value; });
      });
      const asset = A.el('transfer-asset')?.value || 'USDT';
      const balance = (A.state.account?.balances || []).find(row => String(row.asset || '').toUpperCase() === asset);
      const available = A.el('transfer-available');
      if (available) available.textContent = l('Available balance','可用余额') + ': ' + Number(balance?.available || 0).toLocaleString(undefined,{maximumFractionDigits:8}) + ' ' + asset;
    }
    A.onFullPage?.(key);
    if (key === 'profile') { ensureProfileAfterAdmin(); loadProfileAvatar(root); A.renderAdmin?.(A.state.account); }
  }

  const langs = [['en','English'],['zh-CN','简体中文'],['zh-TW','繁體中文'],['ja','日本語'],['ko','한국어'],['vi','Tiếng Việt'],['th','ไทย'],['id','Bahasa Indonesia'],['es','Español'],['ru','Русский'],['ar','العربية']];
  function syncLanguage() {
    const select = A.el('apex-center-language'); if (!select) return;
    select.innerHTML = langs.map(([code,name]) => `<option value="${code}">${name}</option>`).join('');
    const saved = localStorage.getItem('apex.ui.language') || 'en';
    select.value = langs.some(([code]) => code === saved) ? saved : 'en';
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
      const signedUrl = await A.getAvatarUrl?.(path);
      if (holder && signedUrl) { holder.innerHTML = '<img src="' + escapes(signedUrl) + '" alt="Profile photo"><span class="apex-avatar-edit">✎</span>'; }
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
    loadProfileAvatar(root);
  }
  document.addEventListener('click', event => {
    const avatarButton = event.target.closest('#apex-avatar-upload');
    if (avatarButton) { event.preventDefault(); A.el('apex-avatar-file')?.click(); return; }
    const feature = event.target.closest('[data-open]');
    if (feature) { event.preventDefault(); event.stopImmediatePropagation(); show(feature.dataset.open); return; }
    const accountButton = event.target.closest('#account-button');
    if (accountButton) { event.preventDefault(); event.stopImmediatePropagation(); show('profile'); return; }
    if (event.target.closest('#profile-auth')) { event.preventDefault(); event.stopImmediatePropagation(); A.showAuth?.('login'); return; }
    if (event.target.closest('#profile-signout') || event.target.closest('[data-center-signout]')) { event.preventDefault(); event.stopImmediatePropagation(); A.signOut?.(); return; }
    const authAction = event.target.closest('[data-center-auth]');
    if (authAction) { event.preventDefault(); event.stopImmediatePropagation(); A.showAuth?.(authAction.dataset.centerAuth); return; }
    const route = event.target.closest('[data-center-route]');
    if (route) { event.preventDefault(); event.stopImmediatePropagation(); show(route.dataset.centerRoute); return; }
    if (event.target.closest('#transfer-swap')) {
      const from = A.el('transfer-from'), to = A.el('transfer-to');
      if (from && to) { const current = from.value; from.value = to.value; to.value = current; }
      return;
    }
    if (event.target.closest('#transfer-max')) {
      const asset = A.el('transfer-asset')?.value || 'USDT';
      const row = (A.state.account?.balances || []).find(item => String(item.asset || '').toUpperCase() === asset);
      const amount = A.el('transfer-amount');
      if (amount) amount.value = Math.max(0, Number(row?.available || 0)).toString();
      return;
    }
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
    if (event.target.id === 'transfer-asset') {
      const asset = event.target.value || 'USDT';
      const balance = (A.state.account?.balances || []).find(row => String(row.asset || '').toUpperCase() === asset);
      const available = A.el('transfer-available');
      if (available) available.textContent = l('Available balance','可用余额') + ': ' + Number(balance?.available || 0).toLocaleString(undefined,{maximumFractionDigits:8}) + ' ' + asset;
      return;
    }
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
        mountAssetTool(previous.key);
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
