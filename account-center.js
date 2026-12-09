(() => {
  const A = window.APEX;
  if (!A) return;
  const routes = [
    ['kyc','Identity verification','身份认证'],['security','Security center','安全中心'],['addressbook','Address book','地址簿管理'],
    ['ledger','Account ledger','资金流水'],['orders','My orders','我的订单'],
    ['vip','VIP fee schedule','VIP 费率表'],['referral','Referral program','邀请返佣'],['rewards','Rewards center','奖励中心'],
    ['launchpool','Launchpool information','Launchpool 资讯'],['earn','Flexible earn','活期产品介绍'],['robot','AI strategies & copy trading','AI 策略与跟单展示'],
    ['charity','Charity projects','公益捐赠项目'],['notifications','Notifications','消息通知'],['preferences','Preferences','偏好设置'],
    ['language','Language settings','语言设置'],['help','Help center','帮助中心'],['about','About APEX','关于 APEX'],
    ['terms','Risk disclosure & user agreement','风控与用户协议'],['support','Customer support','客服入口'],['signout','Sign out','退出登录']
  ];
  const escapes = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[ch]));
  const zh = () => document.documentElement.lang.startsWith('zh');
  const l = (en, cn) => { const translated = A.APEX_I18N?.translateText?.(en); return translated && translated !== en ? translated : (zh() ? cn : en); };
  const routesByKey = new Map(routes.map(row => [row[0], row]));
  routesByKey.set('tradfi', ['tradfi','TradFi / RWA','TradFi / RWA']);
  routesByKey.set('transfer', ['transfer','资金划转','资金划转']);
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
    if (key === 'notifications') body = `
      <div id="ac-live-announcements" class="ac-live-announcements"></div>
      <div class="ac-hero"><span class="ac-kicker">APEX BULLETIN</span><h3>${l('Platform updates & account guidance','平台公告与账户指南')}</h3><p>${l('A curated information center for product updates, market coverage and account security.','集中查看产品信息、市场覆盖与账户安全指南。')}</p></div>
      <div class="ac-filter" role="tablist" aria-label="Notice categories"><button class="active" data-notice-filter="all" type="button">${l('All','全部')}</button><button data-notice-filter="platform" type="button">${l('Platform','平台')}</button><button data-notice-filter="markets" type="button">${l('Markets','市场')}</button><button data-notice-filter="security" type="button">${l('Security','安全')}</button></div>
      <div class="ac-notice-tools"><span id="ac-notice-count">${l('4 information cards','4 条信息')}</span><button class="button quiet" type="button" data-notices-read-all>${l('Mark all read','全部标为已读')}</button></div>
      <div class="ac-notice-list">
        <article class="ac-notice" data-notice-category="platform" data-notice-id="welcome"><span class="ac-tag blue">${l('Welcome','欢迎')}</span><h4>${l('Welcome to APEX Digital','欢迎使用 APEX Digital')}</h4><p>${l('Explore public market references, account tools and product information from one place. Review each product’s terms before taking action.','在一个平台查看公开行情、账户工具与产品信息。采取操作前请先阅读各产品条款。')}</p><small>${l('Platform guide','平台指南')}</small><button type="button" class="ac-read" data-notice-read="welcome">${l('Mark read','标记已读')}</button></article>
        <article class="ac-notice" data-notice-category="security" data-notice-id="security"><span class="ac-tag green">${l('Security','安全')}</span><h4>${l('Protect your sign-in','保护账户登录安全')}</h4><p>${l('Use a unique password, verify the website address and never share passwords, one-time codes or recovery phrases with anyone.','使用独立密码，核对网站地址，切勿向任何人透露密码、一次性验证码或助记词。')}</p><small>${l('Security guidance','安全指南')}</small><button type="button" class="ac-read" data-notice-read="security">${l('Mark read','标记已读')}</button></article>
        <article class="ac-notice" data-notice-category="markets" data-notice-id="markets"><span class="ac-tag violet">${l('Market coverage','市场覆盖')}</span><h4>${l('Expanded market reference coverage','市场参考品种说明')}</h4><p>${l('Browse selected US equities, ETFs, precious metals and digital assets with external chart references. Quotes may be delayed and are not APEX execution prices.','可查看精选美股、ETF、贵金属及数字资产的外部图表参考。行情可能延迟，不代表 APEX 成交价格。')}</p><small>${l('Market information','市场信息')}</small><button type="button" class="ac-read" data-notice-read="markets">${l('Mark read','标记已读')}</button></article>
        <article class="ac-notice" data-notice-category="security" data-notice-id="login"><span class="ac-tag green">${l('Account safety','账户安全')}</span><h4>${l('Review your account activity regularly','定期检查账户活动')}</h4><p>${l('Check your account profile and transaction history after signing in. Contact support through the official channel if something looks unfamiliar.','登录后请定期检查账户资料和交易记录。如发现异常，请通过官方客服渠道联系支持人员。')}</p><small>${l('Account guidance','账户指南')}</small><button type="button" class="ac-read" data-notice-read="login">${l('Mark read','标记已读')}</button></article>
      </div>`;
    if (key === 'kyc') body = \`
      <div class="ac-hero"><span class="ac-kicker">IDENTITY VERIFICATION</span><h3>\${l('KYC identity verification','KYC 实名认证')}</h3><p>\${l('Submit your legal identity details and supporting document images for restricted administrator review.','提交真实身份资料及证件照片，资料仅供授权审核人员查看。')}</p></div>
      <section class="panel ac-form"><form id="ac-kyc-form" enctype="multipart/form-data">
        <label>\${l('Full legal name','法定姓名')}<input name="legalName" required minlength="2" maxlength="120" autocomplete="name"></label>
        <div class="ac-form-grid"><label>\${l('Date of birth','出生日期')}<input name="dateOfBirth" type="date" required></label><label>\${l('Country code (2 letters)','国家代码（两位字母）')}<input name="countryCode" required maxlength="2" pattern="[A-Za-z]{2}" placeholder="US"></label></div>
        <div class="ac-form-grid"><label>\${l('Document type','证件类型')}<select name="documentType" required><option value="passport">\${l('Passport','护照')}</option><option value="national_id">\${l('National ID','身份证')}</option><option value="drivers_license">\${l('Driver license','驾驶证')}</option></select></label><label>\${l('Document number · last 4 only','证件号码 · 仅填写末 4 位')}<input name="documentLast4" required maxlength="8" pattern="[A-Za-z0-9]{2,8}" autocomplete="off"></label></div>
        <label>\${l('Document front image (JPG, PNG, WebP or PDF)','证件正面（JPG、PNG、WebP 或 PDF）')}<input name="frontDocument" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" required></label>
        <label>\${l('Document back image (if applicable)','证件背面（如适用）')}<input name="backDocument" type="file" accept="image/jpeg,image/png,image/webp,application/pdf"></label>
        <button class="button primary full" type="submit">\${l('Submit KYC for review','提交实名认证审核')}</button><p class="fine-print">\${l('Only the last few document-number characters are stored in the profile record. Uploaded files are held in a private storage bucket. Do not upload unrelated documents.','账户资料仅保存证件号码末几位；证件文件存放在私有存储空间。请勿上传无关资料。')}</p>
      </form></section><section class="panel"><h3>\${l('Submission status','审核状态')}</h3><div id="ac-kyc-status"><p class="muted">\${l('Sign in to view KYC status.','登录后查看认证状态。')}</p></div></section>\`;
    if (key === 'addressbook') body = `
      <div class="ac-hero"><span class="ac-kicker">WITHDRAWAL TOOLS</span><h3>${l('Saved address book','常用地址簿')}</h3><p>${l('Keep frequently used destination details organized on this device. Always verify the address and network before submitting a withdrawal.','在此设备整理常用收款地址。提交提现前务必核对地址与网络。')}</p></div>
      <section class="panel ac-form"><div class="ac-form-grid"><label>${l('Asset','币种')}<select id="ac-address-asset"><option>USDT</option><option>USDC</option><option>BTC</option><option>ETH</option><option>BNB</option></select></label><label>${l('Network','网络')}<select id="ac-address-network"><option>TRC20</option><option>ERC20</option><option>BEP20</option><option>Bitcoin</option><option>Ethereum</option><option>Solana</option></select></label></div><label>${l('Wallet address','钱包地址')}<input id="ac-address-value" maxlength="200" autocomplete="off" placeholder="Paste a public wallet address"></label><label>${l('Label / note','备注标签')}<input id="ac-address-label" maxlength="40" placeholder="e.g. Personal wallet"></label><button type="button" class="button primary full" data-address-save>${l('Save address','保存地址')}</button><p class="fine-print">${l('These entries are saved in this browser only. They are address-book notes, not an on-chain whitelist or withdrawal authorization.','地址条目仅保存在当前浏览器中，属于地址备忘，不是链上白名单或提现授权。')}</p></section>
      <section class="panel"><div class="panel-heading"><h3>${l('Saved destinations','已保存地址')}</h3><span class="ac-count" id="ac-address-count">0</span></div><div id="ac-address-list" class="ac-address-list"><p class="muted">${l('No saved addresses yet.','暂无已保存地址。')}</p></div></section>`;
    if (key === 'api') body = `
      <div class="ac-hero"><span class="ac-kicker">DEVELOPER ACCESS</span><h3>${l('API integration center','API 接入中心')}</h3><p>${l('Review the current public market-data interfaces and security requirements for future institutional integrations.','查看当前公开行情接口及后续机构接入的安全规范。')}</p></div>
      <section class="panel"><h3>${l('Public market data','公开行情数据')}</h3><div class="ac-api-row"><code>GET /api/market-data/equities</code><span class="ac-tag green">${l('Public read','公开只读')}</span></div><div class="ac-api-row"><code>GET /api/market-data/macro</code><span class="ac-tag green">${l('Public read','公开只读')}</span></div><div class="ac-api-row"><code>GET /health</code><span class="ac-tag blue">${l('Service status','服务状态')}</span></div><p class="fine-print">${l('Authenticated order and account routes are not a public trading API. No API secret is created or displayed on this page.','需认证的订单和账户路由并非公开交易 API。本页面不会创建或显示 API 密钥。')}</p></section>
      <section class="panel"><h3>${l('Institutional security checklist','机构接入安全规范')}</h3><ul class="ac-bullets"><li>${l('Use HTTPS and store secrets in a server-side secret manager.','使用 HTTPS，并将密钥保存在服务端密钥管理系统。')}</li><li>${l('Apply least-privilege permissions and separate read-only credentials.','遵循最小权限原则，并单独使用只读凭据。')}</li><li>${l('Restrict access by fixed IP addresses where supported.','在支持的情况下使用固定 IP 地址限制访问。')}</li><li>${l('Rotate credentials and monitor access logs.','定期轮换凭据并监控访问日志。')}</li></ul><a class="button primary full ac-link-button" href="https://t.me/Apex11Carter" target="_blank" rel="noopener noreferrer">${l('Request integration information','联系接入支持')}</a></section>`;
    if (key === 'security') {
      const email = A.state.session?.user?.email || '';
      const verified = Boolean(A.state.session?.user?.email_confirmed_at);
      body = `
        <div class="ac-hero"><span class="ac-kicker">ACCOUNT PROTECTION</span><h3>${l('Security overview','安全概览')}</h3><p>${l('Review the account details confirmed by your current sign-in session and strengthen your credentials.','查看当前登录会话已确认的账户信息，并加强登录凭据保护。')}</p></div>
        <section class="panel ac-security-summary"><div><span class="ac-tag ${verified?'green':'amber'}">${verified?l('Email verified','邮箱已验证'):l('Email verification pending','邮箱待验证')}</span><h3>${l('Registered email','注册邮箱')}</h3><strong>${escapes(email || l('Sign in to view','登录后查看'))}</strong></div><span class="ac-security-icon">◇</span></section>
        <section class="panel"><h3>${l('Security checklist','安全检查清单')}</h3><div class="ac-check-row"><span>${l('Email binding','邮箱绑定')}</span><b class="${email?'up':'muted'}">${email?l('Present','已绑定'):l('Not available','暂不可查看')}</b></div><div class="ac-check-row"><span>${l('Email verification','邮箱验证')}</span><b class="${verified?'up':'muted'}">${verified?l('Verified','已验证'):l('Review required','需要检查')}</b></div><div class="ac-check-row"><span>${l('Password hygiene','密码安全')}</span><b>${l('Use a unique password','建议使用独立密码')}</b></div><div class="ac-check-row"><span>${l('Anti-phishing phrase','防钓鱼码')}</span><b>${l('Email template support required','需邮件模板支持')}</b></div></section>
        <section class="panel"><h3>${l('Account actions','账户操作')}</h3><button type="button" class="button primary full" data-security-reset>${l('Change password','修改密码')}</button><p class="fine-print">${l('Password changes use the verified email recovery flow. A security score is not displayed unless all relevant controls can be verified.','修改密码将使用已验证邮箱的恢复流程。只有在相关安全控制均可核验时才会显示安全评分。')}</p></section>`;
    }
    if (key === 'referral') {
      const referralCode = String(A.state.account?.profile?.public_uid || '').replace(/[^a-z0-9]/gi,'').slice(-8).toUpperCase();
      const shareCode = referralCode ? 'APX' + referralCode : '';
      const shareUrl = shareCode ? location.origin + '/?ref=' + encodeURIComponent(shareCode) : '';
      body = `
        <div class="ac-hero"><span class="ac-kicker">PARTNER HUB</span><h3>${l('Invite & partner overview','邀请与合作伙伴中心')}</h3><p>${l('Share APEX market resources with your network. Referral attribution and rewards require an active server-side program.','与好友分享 APEX 市场资源。邀请归属和奖励需由服务端正式计划支持。')}</p></div>
        <section class="panel"><h3>${l('Your share code','您的分享码')}</h3><div class="ac-copy-field"><strong id="ac-ref-code">${escapes(shareCode || l('Sign in to view your account code','登录后查看账户代码'))}</strong><button class="button" type="button" data-copy-value="ref-code">${l('Copy','复制')}</button></div><h3>${l('Personal share link','专属分享链接')}</h3><div class="ac-copy-field"><span id="ac-ref-link">${escapes(shareUrl || l('Sign in to create a share link','登录后生成分享链接'))}</span><button class="button" type="button" data-copy-value="ref-link">${l('Copy','复制')}</button></div><p class="fine-print">${l('The link is a share-link preview. Referral tracking and commission rates are not activated by this page.','此链接为分享链接预览；本页面不会启用邀请追踪或佣金比例。')}</p></section>
        <section class="panel"><h3>${l('Partner journey','合作伙伴三步流程')}</h3><div class="ac-steps"><article><b>01</b><strong>${l('Share','分享')}</strong><p>${l('Send your personal link to a friend.','将专属链接发送给好友。')}</p></article><article><b>02</b><strong>${l('Explore','了解')}</strong><p>${l('They review platform information and account terms.','好友了解平台信息与账户条款。')}</p></article><article><b>03</b><strong>${l('Verify','核验')}</strong><p>${l('Any future rewards are recorded only under published program rules.','未来奖励仅按已公布的计划规则记录。')}</p></article></div></section>`;
    }
    if (key === 'earn' || key === 'launchpool') body = `
      <div class="ac-hero"><span class="ac-kicker">EARN & RESEARCH</span><h3>${key==='earn'?l('Flexible asset product overview','活期资产产品概览'):l('Launchpool discovery','Launchpool 新项目探索')}</h3><p>${l('Review asset characteristics, liquidity considerations and product terms before considering any yield product.','考虑任何收益产品前，请先了解资产特性、流动性因素与产品条款。')}</p></div>
      ${key==='earn'?'<div class="ac-product-grid">'+[['USDT','Stablecoin','Flexible access · rate disclosed in formal terms'],['USDC','Stablecoin','Flexible access · issuer and custody terms apply'],['BTC','Digital asset','Variable asset value · market volatility'],['ETH','Digital asset','Variable asset value · network and market risk']].map((x,i)=>'<article class="ac-product-card"><div class="ac-product-top"><b>'+x[0]+'</b><span class="ac-tag blue">'+(i<2?'Stablecoin':'Digital asset')+'</span></div><h4>'+x[1]+'</h4><p>'+x[2]+'</p><div class="ac-product-meta"><span>APY</span><strong>—</strong><small>Published offer terms</small></div><div class="ac-product-meta"><span>Minimum</span><strong>—</strong><small>To be stated in offer</small></div></article>').join('')+'</div>':'<div class="ac-product-grid"><article class="ac-product-card"><div class="ac-product-top"><b>Launchpool</b><span class="ac-tag violet">Research</span></div><h4>New token staking pools</h4><p>Review token issuer, eligibility, lock-up, custody and reward calculation before any campaign is announced.</p><div class="ac-product-meta"><span>Participation</span><strong>—</strong><small>Official campaign terms</small></div></article><article class="ac-product-card"><div class="ac-product-top"><b>Risk review</b><span class="ac-tag amber">Due diligence</span></div><h4>Campaign checklist</h4><p>Issuer verification, smart-contract review, asset custody and distribution schedule.</p></article></div>'}
      <section class="panel"><p class="fine-print">${l('Product rates, minimums, custody arrangements and subscription terms are displayed only after formal publication and verification. No yield is implied by this overview.','产品利率、起投金额、托管安排及申购条款仅在正式公布并核验后显示。本概览不代表任何收益承诺。')}</p></section>`;
    if (key === 'robot' || key === 'copy') body = `
      <div class="ac-hero"><span class="ac-kicker">QUANT RESEARCH LAB</span><h3>${l('Strategy research center','量化策略研究中心')}</h3><p>${l('Explore model logic, indicative configuration ranges and risk controls. Research profiles do not represent live execution or verified performance.','了解模型逻辑、示意参数范围与风险控制。研究档案不代表实盘执行或经核实的业绩。')}</p></div>
      <div class="ac-strategy-grid">
        <article class="ac-strategy-card"><span class="ac-tag blue">GRID · SPOT</span><h4>${l('BTC / ETH balanced grid','BTC / ETH 网格稳健策略')}</h4><p>${l('Divides a defined price range into intervals and places staggered limit orders. Performs poorly in persistent one-way markets or outside the configured range.','将设定价格区间划分为多个网格并分层挂单；持续单边行情或价格突破区间时可能表现不佳。')}</p><div class="ac-param"><span>Illustrative range</span><b>±5–12%</b></div><div class="ac-param"><span>Risk focus</span><b>Range break · inventory</b></div><button type="button" class="button full" data-open-trade-pair="BTCUSDT">${l('Open BTC market','打开 BTC 市场')}</button></article>
        <article class="ac-strategy-card"><span class="ac-tag violet">MOMENTUM</span><h4>${l('Trend momentum hedge','趋势动量对冲策略')}</h4><p>${l('Uses trend filters and volatility-adjusted exposure to reduce directional concentration. Whipsaw and basis risk remain.','通过趋势过滤与波动率调整敞口，降低单方向集中度；仍存在反复震荡与基差风险。')}</p><div class="ac-param"><span>Illustrative lookback</span><b>20–60 bars</b></div><div class="ac-param"><span>Risk focus</span><b>Whipsaw · basis</b></div><button type="button" class="button full" data-open-trade-pair="ETHUSDT">${l('Open ETH market','打开 ETH 市场')}</button></article>
        <article class="ac-strategy-card"><span class="ac-tag green">VOLATILITY</span><h4>${l('AI volatility arbitrage model','AI 波动率套利模型')}</h4><p>${l('Compares realized and implied volatility signals and monitors spread convergence. Model error, liquidity and execution costs can erase theoretical edges.','比较已实现与隐含波动率信号并监测价差收敛；模型误差、流动性和执行成本可能抵消理论优势。')}</p><div class="ac-param"><span>Illustrative window</span><b>14–30 days</b></div><div class="ac-param"><span>Risk focus</span><b>Model · liquidity</b></div><button type="button" class="button full" data-open-trade-pair="BTCUSDT">${l('Open market panel','打开行情面板')}</button></article>
      </div><section class="panel"><h3>${l('Research methodology','研究方法')}</h3><p>${l('Backtest results, annualized returns, drawdowns and live track records are shown only when reproducible datasets and independently reviewable calculations are available. The parameter ranges above are illustrative, not historical results.','只有在具备可复现数据集和可独立复核的计算时，才会展示回测、年化收益、回撤和实盘记录。以上参数范围仅为示意，并非历史成绩。')}</p></section>`;
    if (false && key === 'addressbook') body = `<p>${l('Saved withdrawal addresses are not connected to a customer address-book service yet. Do not store seed phrases or private keys here.','当前尚未接入客户地址簿服务。请勿在此保存助记词或私钥。')}</p><p class="fine-print">${l('Address book status: Not connected','地址簿状态：尚未接入')}</p>`;
    if (false && key === 'api') body = `<p>${l('API key creation, permissions, rotation and revocation are not enabled in this customer interface. Never share API secrets with support.','当前客户界面尚未开放 API 密钥创建、权限、轮换或撤销功能。请勿向客服分享 API 密钥。')}</p><p class="fine-print">API key management · Not enabled</p>`;
    if (key === 'rewards') body = `<p>${l('Only rewards confirmed by the authenticated account service are displayed. No sample, promotional or estimated reward balance is shown here.','仅显示经过账户服务确认的奖励。此处不会显示样例、促销或估算奖励余额。')}</p><p class="fine-print">${l('Confirmed reward records','已确认奖励记录')}: ${(A.state.account?.rewards || []).length}</p>`;
    if (false && key === 'notifications') body = `<p>${l('Account notices and security alerts will appear here when the notification service is connected. This page does not create sample alerts.','通知服务接通后，账户公告和安全提醒会显示在这里。本页面不会生成虚假通知。')}</p><p class="fine-print">${l('Notification service: Not connected','通知服务：尚未接入')}</p>`;
    if (key === 'preferences') body = `<p>${l('Language is saved on this device. Other account preferences are not saved until a preferences service is connected.','语言设置保存在当前设备。其他账户偏好需等待偏好设置服务接通后才能保存。')}</p><p class="fine-print">${l('Saved preferences: Language only','已保存偏好：仅语言')}</p>`;
    if (key === 'language') body = `<p>${l('Choose one of the 11 interface languages supported by the main site.','选择主站支持的 11 种界面语言。')}</p><label>${l('Interface language','界面语言')}<select id="apex-center-language" aria-label="Interface language"></select></label>`;
    if (key === 'support') body = `<p>${l('Contact APEX support through the linked Telegram account. Support will never ask for your password, one-time code, recovery phrase or private key.','通过关联的 Telegram 账户联系 APEX 客服。客服不会索要密码、一次性验证码、助记词或私钥。')}</p><p><a href="https://t.me/Apex11Carter" target="_blank" rel="noopener noreferrer">@Apex11Carter · Open Telegram</a></p>`;
    if (false && key === 'security') body = `<p>${l('Sign-in is authenticated by Supabase Auth. Use a unique password. Multi-factor authentication and device management are not yet connected.', '登录由 Supabase Auth 验证。请使用独立密码。多重验证和设备管理尚未接入。')}</p>`;
    if (key === 'kyc') body = `<p>${l('Identity verification is not connected to a licensed KYC provider. Do not upload identity documents through this page.', '身份认证尚未接入合规 KYC 服务商，请勿通过此页面上传身份证件。')}</p>`;
    if (key === 'convert') body = `<p>${l('Conversion information and supported routes. An exchange will only be submitted after a verified quote and execution service are available.','兑换信息与支持路线。只有在报价和执行服务经过验证后，才会提交兑换。')}</p>`;
    if (key === 'transfer') body = `
      <section class="panel apex-transfer-form">
        <div class="panel-heading"><h3>资金划转</h3></div>
        <div class="apex-transfer-route">
          <label>${l('From','转出账户')}<select id="transfer-from"><option value="spot" selected>Spot account</option><option value="perpetual">Perpetual account</option><option value="earn">Earn account</option></select></label>
          <button type="button" class="button quiet apex-transfer-swap" id="transfer-swap" aria-label="Swap transfer direction">⇅</button>
          <label>${l('To','转入账户')}<select id="transfer-to"><option value="perpetual" selected>Perpetual account</option><option value="spot">Spot account</option><option value="earn">Earn account</option></select></label>
        </div>
        <label>${l('Asset','币种')}<select id="transfer-asset">${["USDT","BTC","ETH","SOL","TON","BNB","XRP","DOGE","ADA","AVAX","LINK","DOT","LTC","BCH","TRX","SUI","NEAR","APT","UNI","ICP","ETC","FIL","ARB","OP","INJ","TIA","SEI","ATOM","AAVE","MKR","PEPE","SHIB","WIF","FET","RENDER","JUP","POL","XLM","HBAR","VET","ALGO","TAO","GRT","ARKM","BONK","FLOKI"].map(asset=>'<option value="'+asset+'">'+asset+'</option>').join('')}</select></label>
        <label>${l('Amount','划转数量')}<div class="apex-transfer-amount"><input id="transfer-amount" type="number" min="0" step="any" inputmode="decimal" placeholder="0.00"><button type="button" class="button quiet" id="transfer-max">Max</button></div></label>
        <p class="fine-print" id="transfer-available">${l('Available assets','可用资产')}: —</p>
        <button type="button" class="button primary full" id="transfer-submit">${l('Confirm transfer','确认划转')}</button>
        <p class="fine-print apex-transfer-notice">${l('Internal account-ledger transfer · 0 fees.','账户内部账本划转 · 0 手续费。')}</p>
      </section>`;
    if (false && key === 'referral') body = `<p>${l('Referral overview. Referral attribution and commission credits are shown only after they are recorded by the account service.','邀请计划概览。只有账户服务实际记录后，才会显示邀请归属和佣金入账。')}</p><p class="fine-print">${l('No referral code or commission is currently recorded for this account.','当前账户暂无已记录的邀请码或佣金。')}</p>`;
    if (key === 'proof') body = `<p>${l('Reserve data must be independently verifiable. This page does not claim an audit or a 100% reserve ratio.', '储备数据必须能够独立核验。本页面不宣称已审计或储备率为 100%。')}</p>`;
    if (false && key === 'tradfi') body = `<p>${l('TradFi market references and tokenized-equity information. Reference symbols do not represent issued, custodied or redeemable shares.','TradFi 市场参考与代币化股票信息。参考代码不代表已发行、托管或可赎回的股票。')}</p><ul><li>NVDAon · NVDA reference</li><li>TSLAon · TSLA reference</li><li>AMZNon · AMZN reference</li><li>SPYon · SPY reference</li><li>QQQon · QQQ reference</li></ul><p class="fine-print">${l('No TradFi account balance or security ownership is recorded here.','此处不记录 TradFi 账户余额或证券所有权。')}</p>`;
    if (key === 'tradfi') body = `
      <div class="ac-hero"><span class="ac-kicker">TRADFI · RWA</span><h3>${l('Global equity & metals watchlist','全球股票与贵金属观察列表')}</h3><p>${l('Public reference quotes with direct TradingView chart access. Market prices may be delayed and are not APEX execution prices.','公开行情参考并提供 TradingView 图表入口。市场价格可能延迟，不代表 APEX 成交价格。')}</p></div>
      <section class="panel"><div class="panel-heading"><h3>${l('15 core market references','15 个核心市场参考品种')}</h3><button type="button" class="button quiet" data-tradfi-refresh>${l('Refresh','刷新')}</button></div><div id="ac-tradfi-list" class="ac-tradfi-list"><p class="muted">${l('Loading public market quotes…','正在读取公开市场行情…')}</p></div><p class="fine-print">${l('Source: public market data providers · external chart references.','数据来源：公开市场数据提供方 · 外部图表参考。')}</p></section>`;
    if (false && key === 'launchpool') body = `<p>${l('Launchpool product information. Participation terms, token issuer, custody, eligibility and reward calculations must be published and verified before launch.','Launchpool 产品信息。上线前必须公布并核实参与条款、代币发行方、托管、资格条件及奖励计算方式。')}</p><p class="fine-print">${l('No subscription or reward balance is currently recorded for this account.','当前账户没有已记录的申购或奖励余额。')}</p>`;
    if (key === 'rwa') body = `<p>${l('RWA symbols are informational references, not proof of issuance, ownership, redemption, or tradability.', 'RWA 代码仅作信息参考，不代表发行、所有权、赎回或可交易性。')}</p>`;
    if (key === 'help') body = `<p>${l('Browse account guidance for login, email verification, deposits, withdrawals, security and market references. Never share passwords, one-time codes, recovery phrases or private keys.','查看登录、邮箱验证、充值、提现、安全和行情参考说明。请勿分享密码、一次性验证码、助记词或私钥。')}</p><p class="fine-print">${l('Use the separate Customer support page for direct assistance.','如需直接协助，请使用独立的客服入口页面。')}</p>`;
    if (key === 'about') body = '<p><strong>APEX Digital</strong></p><p>Public market reference data, TradingView chart access and customer account tools.</p><p>Customer support · <a href="https://t.me/Apex11Carter" target="_blank" rel="noopener noreferrer">@Apex11Carter</a></p><p class="fine-print">Public market references are separate from APEX order execution. This page does not claim a regulatory license, custody status or securities issuance.</p>';
    if (key === 'terms') body = `<h3>${l('User Service Agreement & Risk Disclosure','用户服务协议与风险披露')}</h3><p>${l('Use APEX Digital lawfully, provide accurate account details and protect your credentials. Access may be restricted for security, legal or operational reasons.','请合法使用 APEX Digital，提供准确账户资料并保护登录凭据。出于安全、法律或运营原因，访问可能受到限制。')}</p><h4>${l('Market risk','市场风险')}</h4><p>${l('Digital assets and tokenized products are volatile and may result in partial or total loss. Quotes may be delayed or indicative. Strategy examples and past performance do not predict future results.','数字资产及代币化产品波动剧烈，可能导致部分或全部损失。行情可能延迟或仅供参考。策略示例及过往表现不代表未来结果。')}</p><h4>${l('Deposits and withdrawals','充值与提现')}</h4><p>${l('Deposits are credited only after independent transaction verification. A withdrawal request is not proof of on-chain payout. Fees, supported networks and processing times may change.','充值仅在独立核验交易后入账。提现申请不代表已完成链上付款。费用、支持网络和处理时间可能变化。')}</p><h4>${l('Products and third parties','产品与第三方')}</h4><p>${l('RWA reference symbols do not establish issuance, ownership or redemption rights. Earn, Launchpool, copy trading and charitable receipts require separate verified terms.','RWA 参考代码不构成发行、所有权或赎回权证明。理财、Launchpool、跟单及慈善凭证均须有单独核实条款。')}</p><h4>${l('No advice or guarantee','不构成建议或保证')}</h4><p>${l('Content is informational, not investment, legal or tax advice. No profit, liquidity, uninterrupted access or regulatory status is guaranteed.','页面内容仅供信息参考，不构成投资、法律或税务建议。不保证收益、流动性、持续访问或监管身份。')}</p><p class="fine-print">APEX Digital · @Apex11Carter</p>`;
    if (key === 'signout') body = `<p>${l('Sign out of this authenticated session on this device.','退出此设备上的当前登录会话。')}</p><button type="button" class="button danger full" data-center-signout>${l('Confirm sign out','确认退出登录')}</button>`;
    if (key === 'account') body = `<p>${escapes(A.state.session?.user?.email || '')}</p><p>UID: <code data-account-uid>${escapes(uid)}</code> <button class="button quiet" type="button" data-copy-account-uid>${l('Copy UID','复制 UID')}</button></p><p>${l('Verified account','已验证账户')}</p>`;
    if (key === 'assets') body = `<p>${l('Available USDT assets','USDT 可用资产')}: ${Number.isFinite(usdtAvailable) ? usdtAvailable.toFixed(2) : '0.00'}</p>`;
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
    if (false && key === 'copy') body = `<p>${l('Strategy research profiles · simulation only. No live trader performance, customer allocation or returns are represented.','策略研究档案 · 仅模拟展示。不代表真实交易员业绩、客户跟单或收益。')}</p>${[['A','Momentum Research','Trend following · High volatility'],['B','Balanced Allocation','Multi-asset · Medium risk'],['C','Quant Range Model','Mean reversion · High risk'],['D','Macro Rotation','Macro signals · Medium-high risk']].map(x=>`<article class="order-row"><span><b>Strategy ${x[0]} · ${x[1]}</b><br><small>${x[2]}</small></span><span class="fine-print">Simulation</span></article>`).join('')}`;
    if (false && key === 'earn') body = `<p>${l('Flexible earn product information. Rates, custody, lock-up, redemption conditions and principal risk must be published and independently reviewed before any product is offered.','活期理财产品信息。任何产品上线前，必须公布并独立核实利率、托管、锁定期、赎回条件及本金风险。')}</p><p class="fine-print">${l('No earn subscription or yield accrual is currently recorded in your account.','当前账户没有已记录的理财申购或收益计提。')}</p>`;
    if (false && key === 'robot') body = `<p>${l('AI strategy research and copy-trading information, including strategy descriptions, risk limits and monitoring concepts. This page does not connect to live signal providers, copy customer positions or place automated orders.','AI 策略研究与跟单交易介绍，包括策略说明、风险限制和监控概念。本页面未连接实时信号提供方，不会复制客户仓位或自动下单。')}</p><p class="fine-print">${l('Strategy execution: Not connected','策略执行：尚未接入')}</p>`;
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
      ${A.state.account?.control?.is_frozen ? `<div class="ac-frozen-notice">${escapes(A.state.account.control.freeze_message || l('This account is temporarily restricted.','账户当前受到限制。'))}</div>` : ''}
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

  function paperTransferBalance(wallet,asset) { return Number((A.state.paperAccount?.balances||[]).find(row=>row.wallet===wallet&&String(row.asset||'').toUpperCase()===String(asset||'').toUpperCase())?.available||0); }
  function updatePaperTransferAvailable() { const asset=A.el('transfer-asset')?.value||'USDT',wallet=A.el('transfer-from')?.value||'spot',node=A.el('transfer-available'); if(node)node.textContent=l('Available assets','可用资产')+': '+paperTransferBalance(wallet,asset).toLocaleString(undefined,{maximumFractionDigits:8})+' '+asset; }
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
    if (key === 'transfer') { const names={spot:l('Spot account','现货账户'),perpetual:l('Perpetual account','合约账户'),earn:l('Earn account','理财账户')}; ['transfer-from','transfer-to'].forEach(id=>A.el(id)?.querySelectorAll('option').forEach(option=>{option.textContent=names[option.value]||option.value;})); A.loadPaperAccount?.().then(updatePaperTransferAvailable).catch(error=>A.notify?.(error.message||'模拟账户加载失败')); updatePaperTransferAvailable(); }
    A.onFullPage?.(key);
    if (key === 'profile') { ensureProfileAfterAdmin(); loadProfileAvatar(root); A.renderAdmin?.(A.state.account); }
    if (key === 'tradfi') renderTradfiQuotes();
    if (key === 'addressbook') renderAddressBook();
    if (key === 'notifications') { const read=JSON.parse(localStorage.getItem('apex.notice.read')||'[]'); root.querySelectorAll('[data-notice-read]').forEach(b=>{if(read.includes(b.dataset.noticeRead)){b.textContent='✓ Read';b.disabled=true;b.closest('.ac-notice')?.classList.add('is-read');}}); }
    if (key === 'kyc') loadKycStatus();
    if (key === 'notifications') loadLiveAnnouncements();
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
    style.textContent += `
      .ac-frozen-notice{padding:12px;border:1px solid #a86b39;border-radius:10px;background:#382817;color:#f2c98c;font-size:12px;line-height:1.6}.ac-kyc-status{display:grid;grid-template-columns:1fr auto;gap:7px;padding:12px 0;border-bottom:1px solid #24334a}.ac-kyc-status small,.ac-kyc-status p{grid-column:1/-1;color:#91a5bf;font-size:11px}.ac-live-notice{display:grid;gap:5px;padding:11px 0;border-bottom:1px solid #29405c}.ac-live-notice:last-child{border:0}.ac-live-notice small{color:#7e9bbb;font-size:10px}.ac-live-notice b{font-size:13px}.ac-live-notice p{font-size:12px;line-height:1.55;color:#a8b9d0;margin:0}.ac-hero{padding:18px;margin-bottom:14px;border:1px solid #233c5c;border-radius:15px;background:linear-gradient(130deg,#142b47,#101a2d 72%)}.ac-kicker{font-size:10px;letter-spacing:.16em;font-weight:800;color:#62bdf4}.ac-hero h3{font-size:19px;margin:7px 0}.ac-hero p{margin:0;color:#9eb0c8;line-height:1.6;font-size:13px}
      .ac-filter{display:flex;gap:7px;overflow:auto;padding:3px 0 12px}.ac-filter button{flex:none;border:1px solid #2a3e59;border-radius:99px;background:#101d30;color:#a8b7cc;padding:7px 13px;font-size:12px}.ac-filter button.active{background:#1b4e82;color:#fff;border-color:#347ec1}.ac-notice-tools{display:flex;align-items:center;justify-content:space-between;color:#8295af;font-size:12px;margin:2px 0 10px}.ac-notice-list{display:grid;gap:10px}.ac-notice{position:relative;padding:15px;border:1px solid #21334d;border-radius:13px;background:#111d30}.ac-notice.is-read{opacity:.76}.ac-notice h4{font-size:14px;margin:9px 0 5px}.ac-notice p{font-size:12px;color:#a0afc4;line-height:1.6;margin:0 0 10px}.ac-notice small{color:#7588a2}.ac-tag{display:inline-flex;border-radius:99px;padding:4px 8px;font-size:10px;font-weight:750;background:#20334d;color:#b8d8f6}.ac-tag.green{background:#123c36;color:#6de0ba}.ac-tag.violet{background:#30254b;color:#c7a9ff}.ac-tag.amber{background:#46351b;color:#f4c878}.ac-tag.blue{background:#173653;color:#8fd0ff}.ac-read{float:right;border:0;background:transparent;color:#69b9f4;font-size:11px;padding:0 0 0 8px}.ac-form label{display:flex;flex-direction:column;gap:6px;margin:10px 0;color:#9fb0c6;font-size:12px}.ac-form input,.ac-form select{width:100%;min-height:44px}.ac-form-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}.ac-address-list{display:grid;gap:9px}.ac-address-item{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 0;border-bottom:1px solid #24334a}.ac-address-item>div:first-child{display:grid;gap:5px;min-width:0}.ac-address-item small{color:#8fa2bb}.ac-address-item code{overflow-wrap:anywhere;color:#b6c7dc;font-size:11px}.ac-address-actions{display:flex;gap:5px;flex:none}.ac-api-row,.ac-check-row,.ac-param{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:11px 0;border-bottom:1px solid #213149}.ac-api-row code{font-size:11px;overflow-wrap:anywhere}.ac-bullets{padding-left:18px;color:#aab9cc;font-size:12px;line-height:1.8}.ac-security-summary{display:flex;justify-content:space-between;align-items:center}.ac-security-summary h3{margin:10px 0 5px}.ac-security-summary strong{font-size:13px;overflow-wrap:anywhere}.ac-security-icon{font-size:34px;color:#5cbcf2}.ac-check-row span{font-size:12px;color:#aab9cc}.ac-check-row b{font-size:11px;text-align:right}.ac-copy-field{display:flex;align-items:center;gap:8px;padding:10px;border:1px solid #293c58;border-radius:10px;background:#0a1525;margin:9px 0 15px}.ac-copy-field strong,.ac-copy-field span{flex:1;min-width:0;overflow-wrap:anywhere;font-size:12px}.ac-steps{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.ac-steps article{padding:12px 9px;border:1px solid #273a55;border-radius:11px;background:#111e31}.ac-steps article>b{display:block;color:#5dbaf2;font-size:18px}.ac-steps strong{font-size:12px}.ac-steps p{font-size:11px;line-height:1.5;color:#94a6bf}.ac-product-grid,.ac-strategy-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.ac-product-card,.ac-strategy-card{min-width:0;padding:14px;border:1px solid #253953;border-radius:13px;background:#111d30}.ac-product-top{display:flex;justify-content:space-between;align-items:center;gap:8px}.ac-product-top>b{font-size:17px}.ac-product-card h4,.ac-strategy-card h4{margin:10px 0 6px;font-size:14px}.ac-product-card p,.ac-strategy-card p{font-size:12px;line-height:1.6;color:#9eafc5}.ac-product-meta{display:flex;align-items:center;justify-content:space-between;gap:7px;padding-top:9px;margin-top:9px;border-top:1px solid #26374e}.ac-product-meta span,.ac-product-meta small{font-size:10px;color:#8397b1}.ac-product-meta strong{font-size:13px}.ac-strategy-card .ac-param{font-size:11px}.ac-strategy-card .ac-param span{color:#8fa2bb}.ac-link-button{display:block;text-align:center;text-decoration:none}
      @media(max-width:520px){.ac-form-grid,.ac-product-grid,.ac-strategy-grid{grid-template-columns:1fr}.ac-steps{grid-template-columns:1fr}.ac-address-item{align-items:flex-start;flex-direction:column}.ac-address-actions{width:100%}.ac-address-actions button{flex:1}.ac-copy-field{align-items:flex-start;flex-wrap:wrap}.ac-copy-field span{min-width:100%}}
      .ac-tradfi-list{display:grid;gap:0}.ac-tradfi-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(90px,auto) 76px;gap:8px;align-items:center;padding:12px 4px;border-bottom:1px solid #22334a;color:#edf3ff;text-decoration:none}.ac-tradfi-row>span{display:grid;gap:3px;min-width:0}.ac-tradfi-row b{font-size:13px}.ac-tradfi-row small{font-size:11px;color:#8da0ba;overflow:hidden;text-overflow:ellipsis}.ac-tradfi-row strong{text-align:right;font-size:12px;font-variant-numeric:tabular-nums}.ac-tradfi-row em{text-align:right;font-size:11px;font-style:normal;font-weight:750}.ac-tradfi-row:last-child{border-bottom:0}
      @media(max-width:380px){.ac-tradfi-row{grid-template-columns:minmax(0,1fr) 88px 60px;gap:5px}.ac-tradfi-row strong,.ac-tradfi-row em{font-size:10px}}

    `;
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
  async function renderTradfiQuotes() {
    const root=content()?.querySelector('#ac-tradfi-list'); if(!root)return;
    root.innerHTML='<p class="muted">Loading public market quotes…</p>';
    try{
      const [eqRes,macroRes]=await Promise.all([fetch(A.API+'/api/market-data/equities',{cache:'no-store'}),fetch(A.API+'/api/market-data/macro',{cache:'no-store'})]);
      if(!eqRes.ok||!macroRes.ok)throw new Error('Quote service unavailable');
      const [eq,macro]=await Promise.all([eqRes.json(),macroRes.json()]);
      const names={NVDA:'NVIDIA',TSLA:'Tesla',AAPL:'Apple',MSFT:'Microsoft',AMZN:'Amazon',GOOGL:'Alphabet',META:'Meta Platforms',AMD:'Advanced Micro Devices',TSM:'Taiwan Semiconductor',COIN:'Coinbase',MSTR:'Strategy',SPY:'S&P 500 ETF',QQQ:'Nasdaq-100 ETF'};
      const rows=[...(eq.quotes||[]).map(q=>({...q,name:names[q.symbol]||q.symbol,tv:(q.symbol==='TSM'?'NYSE:':'NASDAQ:')+q.symbol})),...(macro.quotes||[]).filter(q=>['XAUUSD','XAGUSD'].includes(q.symbol)).map(q=>({...q,name:q.symbol==='XAUUSD'?'Gold':'Silver',tv:q.tradingview||'OANDA:'+q.symbol}))];
      root.innerHTML=rows.map(q=>{const price=Number(q.price),change=Number(q.changePercent);const valid=Number.isFinite(price)&&price>0;const hasChange=Number.isFinite(change);const href='https://www.tradingview.com/chart/?symbol='+encodeURIComponent(q.tv);return '<a class="ac-tradfi-row" href="'+href+'" target="_blank" rel="noopener noreferrer"><span><b>'+escapes(q.symbol)+'</b><small>'+escapes(q.name)+'</small></span><strong>'+(valid?price.toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:4})+' '+escapes(q.currency||'USD'):'—')+'</strong><em class="'+(hasChange?(change<0?'down':'up'):'muted')+'">'+(hasChange?(change>0?'+':'')+change.toFixed(2)+'%':'—')+'</em></a>';}).join('')||'<p class="muted">Market quotes are temporarily unavailable.</p>';
    }catch(error){root.innerHTML='<p class="muted">Public quote service is temporarily unavailable. Please refresh shortly.</p>';console.warn('TradFi quote refresh failed',error);}
  }

  async function loadKycStatus(){
    const node=content()?.querySelector('#ac-kyc-status');if(!node)return;
    if(!A.state.session?.access_token){node.textContent=l('Sign in to view KYC status.','登录后查看认证状态。');return;}
    try{
      const data=await A.api('/api/kyc');
      const rows=data.submissions||[];
      node.innerHTML=rows.map(x=>'<article class="ac-kyc-status"><b>'+escapes(x.legal_name)+'</b><span class="ac-tag '+(x.status==='approved'?'green':x.status==='rejected'?'amber':'blue')+'">'+escapes(x.status)+'</span><small>'+escapes(x.document_type)+' · '+escapes(x.country_code)+' · '+escapes(new Date(x.created_at).toLocaleString())+'</small>'+(x.review_note?'<p>'+escapes(x.review_note)+'</p>':'')+'</article>').join('')||'<p class="muted">'+l('No KYC submission yet.','尚未提交实名认证资料。')+'</p>';
    }catch(error){node.textContent=error.message||'KYC status unavailable.';}
  }
  async function uploadKycFile(file,userId,label){
    const ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','application/pdf':'pdf'}[file.type];
    if(!ext||file.size>10*1024*1024)throw new Error(l('Each document must be JPG, PNG, WebP or PDF and no larger than 10 MB.','证件文件仅支持 JPG、PNG、WebP 或 PDF，单个文件不超过 10 MB。'));
    const path=userId+'/'+(window.crypto?.randomUUID?.()||Date.now()+'-'+Math.random().toString(16).slice(2))+'-'+label+'.'+ext;
    const response=await fetch(A.SUPABASE_URL+'/storage/v1/object/kyc-private/'+path.split('/').map(encodeURIComponent).join('/'),{method:'POST',headers:{apikey:A.SUPABASE_KEY,Authorization:'Bearer '+A.state.session.access_token,'Content-Type':file.type,'x-upsert':'false'},body:file,cache:'no-store'});
    if(!response.ok){const err=await response.json().catch(()=>({}));throw new Error(err.message||err.error||'Document upload failed ('+response.status+')');}
    return path;
  }
  async function submitKyc(event){
    event.preventDefault();
    if(!A.state.session?.access_token||!A.state.session?.user?.id){A.showAuth?.('login');return;}
    const form=event.currentTarget,button=form.querySelector('button[type="submit"]'),values=Object.fromEntries(new FormData(form).entries());
    const frontFile=form.elements.frontDocument.files?.[0],backFile=form.elements.backDocument.files?.[0];
    if(!frontFile){A.notify?.(l('Please select the front of your document.','请选择证件正面照片。'));return;}
    button.disabled=true;button.textContent=l('Uploading securely…','正在安全上传…');
    try{
      const frontObjectPath=await uploadKycFile(frontFile,A.state.session.user.id,'front');
      const backObjectPath=backFile?await uploadKycFile(backFile,A.state.session.user.id,'back'):null;
      await A.api('/api/kyc',{method:'POST',body:JSON.stringify({legalName:values.legalName,dateOfBirth:values.dateOfBirth,countryCode:values.countryCode,documentType:values.documentType,documentLast4:values.documentLast4,frontObjectPath,backObjectPath})});
      form.reset();A.notify?.(l('KYC submission received.','实名认证资料已提交。'));await loadKycStatus();
    }catch(error){A.notify?.(error.message||l('KYC submission failed.','实名认证提交失败。'));}
    finally{button.disabled=false;button.textContent=l('Submit KYC for review','提交实名认证审核');}
  }
  async function loadLiveAnnouncements(){
    const nodes=[document.getElementById('apex-live-announcements'),content()?.querySelector('#ac-live-announcements')].filter(Boolean);
    if(!nodes.length)return;
    try{
      const response=await fetch(A.API+'/api/announcements',{cache:'no-store'});
      if(!response.ok)throw new Error('Announcement feed unavailable');
      const data=await response.json(),rows=data.announcements||[];
      nodes.forEach(node=>{
        node.hidden=!rows.length;
        node.innerHTML=rows.slice(0,8).map(x=>'<article class="ac-live-notice"><small>'+escapes(x.category)+' · '+escapes(new Date(x.published_at).toLocaleString())+'</small><b>'+escapes(x.title)+'</b><p>'+escapes(x.body)+'</p></article>').join('');
      });
    }catch(error){console.info('Live announcements unavailable',error.message);}
  }

  function renderAddressBook() {
    const list = content()?.querySelector('#ac-address-list'); if (!list) return;
    const entries = JSON.parse(localStorage.getItem('apex.addressbook.notes') || '[]');
    const count = content().querySelector('#ac-address-count'); if (count) count.textContent = String(entries.length);
    list.innerHTML = entries.map((item,index)=>'<article class="ac-address-item"><div><b>'+escapes(item.asset)+' · '+escapes(item.network)+'</b><small>'+escapes(item.label || 'Saved address')+'</small><code>'+escapes(item.address)+'</code></div><div class="ac-address-actions"><button type="button" class="button" data-address-copy="'+index+'">Copy</button><button type="button" class="button quiet" data-address-delete="'+index+'">Delete</button></div></article>').join('') || '<p class="muted">No saved addresses yet.</p>';
  }
  document.addEventListener('submit',event=>{if(event.target?.id==='ac-kyc-form')submitKyc(event).catch(error=>A.notify?.(error.message));},true);
  document.addEventListener('click', event => {
    if(event.target.closest('[data-tradfi-refresh]')){renderTradfiQuotes();return;}
    const filter = event.target.closest('[data-notice-filter]');
    if (filter) { content()?.querySelectorAll('[data-notice-filter]').forEach(b=>b.classList.toggle('active',b===filter)); content()?.querySelectorAll('[data-notice-category]').forEach(card=>card.hidden=filter.dataset.noticeFilter!=='all'&&card.dataset.noticeCategory!==filter.dataset.noticeFilter); return; }
    const read = event.target.closest('[data-notice-read]');
    if (read) { const state=JSON.parse(localStorage.getItem('apex.notice.read')||'[]'); if(!state.includes(read.dataset.noticeRead))state.push(read.dataset.noticeRead);localStorage.setItem('apex.notice.read',JSON.stringify(state));read.textContent='✓ Read';read.disabled=true;read.closest('.ac-notice')?.classList.add('is-read');return; }
    if (event.target.closest('[data-notices-read-all]')) { const ids=[...content().querySelectorAll('[data-notice-id]')].map(x=>x.dataset.noticeId);localStorage.setItem('apex.notice.read',JSON.stringify(ids));content().querySelectorAll('[data-notice-read]').forEach(b=>{b.textContent='✓ Read';b.disabled=true;b.closest('.ac-notice')?.classList.add('is-read');});return; }
    if (event.target.closest('[data-address-save]')) {
      const asset=A.el('ac-address-asset')?.value,network=A.el('ac-address-network')?.value,address=A.el('ac-address-value')?.value.trim(),label=A.el('ac-address-label')?.value.trim();
      const validAddress = network==='TRC20' ? /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(address||'') : ['ERC20','BEP20','Ethereum'].includes(network) ? /^0x[a-f0-9]{40}$/i.test(address||'') : network==='Bitcoin' ? /^(bc1[ac-hj-np-z02-9]{11,71}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/i.test(address||'') : network==='Solana' ? /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address||'') : false;
      if(!validAddress){A.notify?.('Check the wallet address format for the selected network.');return;}
      const rows=JSON.parse(localStorage.getItem('apex.addressbook.notes')||'[]');
      if(rows.some(x=>x.address.toLowerCase()===address.toLowerCase()&&x.network===network)){A.notify?.('This address is already saved for the selected network.');return;}
      rows.push({asset,network,address,label,createdAt:new Date().toISOString()});localStorage.setItem('apex.addressbook.notes',JSON.stringify(rows));A.el('ac-address-value').value='';A.el('ac-address-label').value='';renderAddressBook();A.notify?.('Address note saved on this device.');return;
    }
    const copyAddress=event.target.closest('[data-address-copy]');
    if(copyAddress){const row=JSON.parse(localStorage.getItem('apex.addressbook.notes')||'[]')[Number(copyAddress.dataset.addressCopy)];if(row)navigator.clipboard?.writeText(row.address).then(()=>A.notify?.('Address copied')).catch(()=>A.notify?.(row.address));return;}
    const deleteAddress=event.target.closest('[data-address-delete]');
    if(deleteAddress){const rows=JSON.parse(localStorage.getItem('apex.addressbook.notes')||'[]');rows.splice(Number(deleteAddress.dataset.addressDelete),1);localStorage.setItem('apex.addressbook.notes',JSON.stringify(rows));renderAddressBook();return;}
    const copyValue=event.target.closest('[data-copy-value]');
    if(copyValue){const node=A.el('ac-'+copyValue.dataset.copyValue);const value=node?.textContent?.trim();if(value&&navigator.clipboard?.writeText)navigator.clipboard.writeText(value).then(()=>A.notify?.('Copied')).catch(()=>A.notify?.(value));else if(value)A.notify?.(value);return;}
    if(event.target.closest('[data-security-reset]')){A.showAuth?.('reset');return;}
    const openTrade=event.target.closest('[data-open-trade-pair]');
    if(openTrade){A.setTab?.('trade');const selector=A.el('trade-symbol')||A.el('trade-pair');if(selector){selector.value=openTrade.dataset.openTradePair;selector.dispatchEvent(new Event('change',{bubbles:true}));}page()?.classList.remove('open');page()?.setAttribute('aria-hidden','true');document.body.classList.remove('apex-full-page-open');history.replaceState(null,'','#trade');return;}
  }, true);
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
    if (event.target.closest('#transfer-submit')) {
      const button=A.el('transfer-submit'),asset=A.el('transfer-asset')?.value||'USDT',fromWallet=A.el('transfer-from')?.value||'spot',toWallet=A.el('transfer-to')?.value||'perpetual',amount=String(A.el('transfer-amount')?.value||'').trim();
      if(!A.state.session?.access_token){A.showAuth?.('login');return;}
      if(fromWallet===toWallet||!amount||!Number.isFinite(Number(amount))||Number(amount)<=0){A.notify?.('请选择不同账户并输入有效划转数量。');return;}
      if(button){button.disabled=true;button.setAttribute('aria-busy','true');}
      A.api('/api/paper/transfer',{method:'POST',body:JSON.stringify({asset,fromWallet,toWallet,amount})}).then(async()=>{await A.loadPaperAccount?.();if(A.el('transfer-amount'))A.el('transfer-amount').value='';updatePaperTransferAvailable();A.notify?.('账户内部划转记录已更新 · 0 手续费');}).catch(error=>A.notify?.(error.message||'资金划转失败')).finally(()=>{if(button){button.disabled=false;button.removeAttribute('aria-busy');}});
      return;
    }
    if (event.target.closest('#transfer-swap')) {
      const from = A.el('transfer-from'), to = A.el('transfer-to');
      if (from && to) { const current = from.value; from.value = to.value; to.value = current; }
      updatePaperTransferAvailable();return;
    }
    if (event.target.closest('#transfer-max')) {
      const asset = A.el('transfer-asset')?.value || 'USDT';
      const wallet=A.el('transfer-from')?.value||'spot';
      const amount = A.el('transfer-amount');
      if (amount) amount.value = Math.max(0,paperTransferBalance(wallet,asset)).toString();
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
    if (['transfer-asset','transfer-from','transfer-to'].includes(event.target.id)) { updatePaperTransferAvailable(); return; }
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
  loadLiveAnnouncements();
  window.setInterval(loadLiveAnnouncements,60000);
})();
