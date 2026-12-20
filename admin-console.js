(() => {
  'use strict';
  const ADMIN_ROUTE = '#admin';
  const ADMIN_SESSION_KEY = 'apex.admin.session.v1';
  const API = 'https://apex-crypto-api-z1il.onrender.com';
  const SUPABASE_URL = 'https://kjymnlwddesbaoiywcaa.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_tnoutlKGxPdnjH4RDZICJA_ayKHZqFs';
  const isAdminRoute = () => location.hash.toLowerCase() === ADMIN_ROUTE;
  let session = null;
  let busy = false;
  let refreshPromise = null;
  let pendingMfa = null;
  let tradeRefreshTimer = null;
  let presenceRefreshTimer = null;
  let adminAuthClient = null;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const money = value => Number(value || 0).toLocaleString(undefined, {maximumFractionDigits: 8});
  const statusLabel = value => ({pending:'待处理',approved:'已批准',rejected:'已驳回',paid:'已完成打款',open:'进行中',filled:'已成交',cancelled:'已取消',draft:'草稿',published:'已发布',archived:'已归档',audit_only:'仅供审计',active:'已启用',inactive:'已停用'}[String(value||'').toLowerCase()] || String(value||'—'));
  const dateTime = value => value ? new Date(value).toLocaleString('zh-CN', {hour12:false}) : '—';
  const duration = value => { let seconds=Math.max(0,Math.floor(Number(value)||0)); const days=Math.floor(seconds/86400); seconds%=86400; const hours=Math.floor(seconds/3600); seconds%=3600; const minutes=Math.floor(seconds/60); seconds%=60; return (days?days+'天 ':'')+String(hours).padStart(2,'0')+':'+String(minutes).padStart(2,'0')+':'+String(seconds).padStart(2,'0'); };
  const readSession = () => { try { session = JSON.parse(sessionStorage.getItem(ADMIN_SESSION_KEY) || 'null'); } catch { session = null; } };
  const saveSession = value => { session = value || null; try { session ? sessionStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(session)) : sessionStorage.removeItem(ADMIN_SESSION_KEY); } catch {} };
  const rootMarkup = `
    <main class="apex-admin" id="apex-admin-root">
      <header class="admin-top"><div class="admin-brand"><span class="admin-mark">A</span><div><strong>APEX</strong><small>管理员控制台</small></div></div><span class="admin-secure">安全访问</span></header>
      <section id="admin-login" class="admin-login" hidden>
        <div class="admin-login-card"><div class="admin-lock">◆</div><p class="admin-eyebrow">受限区域</p><h1>APEX 管理员控制台</h1><p class="admin-muted">仅限授权管理员使用</p>
          <form id="admin-login-form"><label for="admin-email">管理员邮箱</label><input id="admin-email" type="email" autocomplete="username" value="apex2021690@gmail.com" required><label for="admin-password">密码</label><input id="admin-password" type="password" autocomplete="current-password" required><button class="admin-primary" id="admin-login-button" type="submit">安全登录</button><button class="admin-secondary" id="admin-forgot-password" type="button" style="width:100%;margin-top:10px">忘记管理员密码？</button><p id="admin-login-message" class="admin-message" aria-live="polite"></p></form><section id="admin-reset-panel" hidden><h2>重置管理员密码</h2><p class="admin-muted">验证码将发送至管理员邮箱 apex2021690@gmail.com</p><label for="admin-reset-email">管理员邮箱</label><input id="admin-reset-email" type="email" value="apex2021690@gmail.com" readonly><button class="admin-secondary" id="admin-reset-send" type="button">发送重置验证码</button><label for="admin-reset-code">邮箱验证码（6–8 位）</label><input id="admin-reset-code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="8" placeholder="输入邮件验证码"><label for="admin-reset-new-password">新密码（至少 6 位）</label><input id="admin-reset-new-password" type="password" autocomplete="new-password" minlength="6" maxlength="128"><button class="admin-primary" id="admin-reset-submit" type="button">验证并重置密码</button><button class="admin-secondary" id="admin-reset-back" type="button" style="width:100%;margin-top:10px">返回管理员登录</button><p id="admin-reset-message" class="admin-message" aria-live="polite"></p></section>
          <section id="admin-mfa-panel" hidden>
            <p class="admin-eyebrow">双重安全验证</p>
            <h2>管理员双重验证</h2>
            <p id="admin-mfa-instructions" class="admin-muted">请使用验证器应用完成验证。</p>
            <img id="admin-mfa-qr" alt="Authenticator enrollment QR code" hidden style="display:block;max-width:220px;width:100%;margin:16px auto;background:#fff;padding:10px;border-radius:10px">
            <p id="admin-mfa-secret" class="admin-muted" hidden></p>
            <label for="admin-mfa-code">6 位验证器动态码</label>
            <input id="admin-mfa-code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" placeholder="000000">
            <button class="admin-primary" id="admin-mfa-verify" type="button">验证并继续</button>
            <p id="admin-mfa-message" class="admin-message" aria-live="polite"></p>
          </section>
        </div>
      </section>
      <section id="admin-dashboard" hidden>
        <div class="admin-heading"><div><p class="admin-eyebrow">总览</p><h1>管理总览</h1><p id="admin-welcome" class="admin-muted"></p></div><div class="admin-head-actions"><button class="admin-secondary" id="admin-refresh">刷新数据</button><button class="admin-secondary" id="admin-logout">退出登录</button></div></div>
        <div class="admin-stats" id="admin-stats"></div>
        <div class="admin-tabs" role="tablist" aria-label="管理员工作区"><button type="button" class="admin-tab active" data-admin-tab="funds">充提审核</button><button type="button" class="admin-tab" data-admin-tab="trades">交易订单审核</button><button type="button" class="admin-tab" data-admin-tab="accounts">账户管理</button><button type="button" class="admin-tab" data-admin-tab="ai">AI选股审核</button><button type="button" class="admin-tab" data-admin-tab="kyc">KYC审核</button><button type="button" class="admin-tab" data-admin-tab="announcements">公告管理</button><button type="button" class="admin-tab" data-admin-tab="audit">操作审计</button><button type="button" class="admin-tab" data-admin-tab="config">收款地址</button></div>
        <section class="admin-section" data-admin-section="funds"><div class="admin-section-head"><div><p class="admin-eyebrow">资金管理</p><h2>充提审核</h2></div><span class="admin-note">审核前请独立核验链上记录</span></div><div id="admin-requests" class="admin-list"><p class="admin-muted">正在加载…</p></div></section>
        <section class="admin-section" data-admin-section="trades" hidden><div class="admin-section-head"><div><p class="admin-eyebrow">交易订单审核</p><h2>交易订单列表 / 交易审核</h2></div><button type="button" class="admin-secondary" id="admin-trade-refresh">刷新订单</button></div><p class="admin-note">所有新提交的现货账户订单均进入管理员审核；批准后按账户账本更新持仓，驳回则在同一事务中释放冻结金额。历史限价委托仅供审计查看。</p><div id="admin-trade-orders" class="admin-list"><p class="admin-muted">正在加载交易订单…</p></div></section>
        <section class="admin-section" data-admin-section="accounts" hidden><div class="admin-section-head"><div><p class="admin-eyebrow">用户账户管理</p><h2>注册用户与余额</h2></div><input id="admin-user-filter" class="admin-filter" placeholder="搜索邮箱 / 用户编号"></div><div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>用户</th><th>注册时间</th><th>最近登录时间</th><th>在线状态</th><th>累计在线时长</th><th>最后活动时间</th><th>资产余额（按币种）</th><th>账户状态</th><th>管理操作</th></tr></thead><tbody id="admin-users"><tr><td colspan="9">正在加载…</td></tr></tbody></table></div><section id="admin-login-history-panel" class="admin-section" hidden style="margin-top:18px"><div class="admin-section-head"><div><p class="admin-eyebrow">账户安全</p><h2 id="admin-login-history-title">用户登录记录</h2></div><button type="button" class="admin-secondary" id="admin-login-history-close">关闭</button></div><div id="admin-login-history-list" class="admin-list"></div></section></section>
        <section class="admin-section" data-admin-section="ai" hidden><div class="admin-section-head"><div><p class="admin-eyebrow">AI 选股申请</p><h2>AI 选股申请 · 内部账本审核</h2></div><button type="button" class="admin-secondary" id="admin-ai-refresh">刷新</button></div><div id="admin-ai-applications" class="admin-list"><p class="admin-muted">正在加载…</p></div></section>
        <section class="admin-section" data-admin-section="kyc" hidden><div class="admin-section-head"><div><p class="admin-eyebrow">身份认证</p><h2>KYC 实名审核</h2></div><button type="button" class="admin-secondary" id="admin-kyc-refresh">刷新</button></div><div id="admin-kyc-list" class="admin-list"><p class="admin-muted">正在加载…</p></div></section>
        <section class="admin-section" data-admin-section="announcements" hidden><div class="admin-section-head"><div><p class="admin-eyebrow">公告管理</p><h2>全站公告</h2></div><button type="button" class="admin-secondary" id="admin-announcements-refresh">刷新</button></div><form id="admin-announcement-form" class="admin-address-new"><input name="title" placeholder="公告标题" required maxlength="180"><select name="category"><option value="platform">平台</option><option value="markets">市场</option><option value="security">安全</option></select><textarea name="body" placeholder="公告正文" required maxlength="12000" rows="4"></textarea><select name="status"><option value="draft">保存草稿</option><option value="published">立即发布</option></select><button class="admin-primary" type="submit">保存公告</button></form><div id="admin-announcements-list" class="admin-list"></div></section>
        <section class="admin-section" data-admin-section="audit" hidden><div class="admin-section-head"><div><p class="admin-eyebrow">管理员操作审计</p><h2>不可篡改操作审计日志</h2></div><button type="button" class="admin-secondary" id="admin-audit-refresh">刷新</button></div><div id="admin-audit-list" class="admin-list"><p class="admin-muted">正在加载…</p></div></section>
        <section class="admin-section" data-admin-section="config" hidden><div class="admin-section-head"><div><p class="admin-eyebrow">收款地址配置</p><h2>SafePal 收款地址</h2></div></div><div id="admin-addresses" class="admin-address-list"></div><form id="admin-address-new" class="admin-address-new"><input name="asset" placeholder="资产，例如 USDT" required maxlength="12"><input name="network" placeholder="网络，例如 TRC20" required maxlength="20"><input name="address" placeholder="收款地址" required maxlength="200"><label class="admin-active"><input name="active" type="checkbox" checked> 启用</label><button class="admin-primary" type="submit">新增地址</button></form></section>
        <p class="admin-footnote">余额以各币种原始单位显示。批准充币会记入客户余额；批准提现仅进入待打款状态，不会自动广播链上交易。只有完成链上转账并核实交易哈希后，才可标记为已支付。</p>
      </section>
      <div id="admin-toast" class="admin-toast" role="status" aria-live="polite"></div>
    </main>`;
  function toast(message) { const node=document.getElementById('admin-toast'); if(!node)return; node.textContent=localizeError(message); node.classList.add('show'); clearTimeout(toast.timer); toast.timer=setTimeout(()=>node.classList.remove('show'),3200); }
  function showLogin(message='') {
    if (tradeRefreshTimer) { clearInterval(tradeRefreshTimer); tradeRefreshTimer = null; }
    document.getElementById('admin-login').hidden=false;
    document.getElementById('admin-dashboard').hidden=true;
    document.getElementById('admin-login-form').hidden=false;
    document.getElementById('admin-mfa-panel').hidden=true;
    document.getElementById('admin-login-message').textContent=localizeError(message);
    pendingMfa=null;
  }
  function showMfaPanel(instructions, qrCode='', secret='') {
    document.getElementById('admin-login-form').hidden=true;
    document.getElementById('admin-mfa-panel').hidden=false;
    document.getElementById('admin-mfa-instructions').textContent=instructions;
    const qr=document.getElementById('admin-mfa-qr');
    qr.hidden=!qrCode;
    if(qrCode) qr.src=qrCode;
    const secretNode=document.getElementById('admin-mfa-secret');
    secretNode.hidden=!secret;
    secretNode.textContent=secret ? '无法扫描时可手动输入密钥：'+secret : '';
    document.getElementById('admin-mfa-code').value='';
    document.getElementById('admin-mfa-message').textContent='';
  }
  function showDashboard() {
    document.getElementById('admin-login').hidden=true;
    document.getElementById('admin-dashboard').hidden=false;
    document.getElementById('admin-welcome').textContent=session?.user?.email || '已授权管理员';
    if (!tradeRefreshTimer) tradeRefreshTimer = window.setInterval(() => { if (isAdminRoute() && !document.getElementById('admin-dashboard')?.hidden) loadTradeOrders().catch(() => {}); }, 5000);
    if (!presenceRefreshTimer) presenceRefreshTimer = window.setInterval(() => {
      const accountsTab=document.querySelector('[data-admin-tab="accounts"].active');
      if (isAdminRoute() && !document.getElementById('admin-dashboard')?.hidden && accountsTab) loadOverview().catch(() => {});
    }, 30000);
  }
  function getAdminAuthClient() {
    if(!window.supabase?.createClient) throw new Error('安全验证组件尚未加载，请刷新页面重试');
    if(!adminAuthClient) adminAuthClient=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{autoRefreshToken:false,persistSession:false,detectSessionInUrl:false}});
    return adminAuthClient;
  }
  async function finishAdminLogin(nextSession) {
    session=nextSession;
    const check=await fetch(API+'/api/admin/overview',{headers:{Authorization:'Bearer '+session.access_token},cache:'no-store'});
    const result=await check.json().catch(()=>({error:'管理员权限验证失败'}));
    if(!check.ok) throw new Error(localizeError(result.error||'管理员权限验证失败'));
    saveSession(session);
    pendingMfa=null;
    showDashboard();
    await loadAll();
  }
  async function beginAdminMfa(initialSession) {
    const supabase=getAdminAuthClient();
    const {error:setError}=await supabase.auth.setSession({access_token:initialSession.access_token,refresh_token:initialSession.refresh_token});
    if(setError) throw setError;
    const {data:aal,error:aalError}=await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if(aalError) throw aalError;
    if(aal?.currentLevel==='aal2') {
      const {data:current}=await supabase.auth.getSession();
      return finishAdminLogin(current.session||initialSession);
    }
    const {data:factors,error:listError}=await supabase.auth.mfa.listFactors();
    if(listError) throw listError;
    const verified=(factors?.totp||[]).find(f=>f.status==='verified');
    let factorId,qrCode='',secret='',instructions;
    if(verified) {
      factorId=verified.id;
      instructions='请输入验证器应用中 APEX 管理员账户当前显示的 6 位动态码。';
    } else {
      for(const factor of (factors?.totp||[]).filter(f=>f.status==='unverified')) {
        await supabase.auth.mfa.unenroll({factorId:factor.id});
      }
      const {data:enrolled,error:enrollError}=await supabase.auth.mfa.enroll({factorType:'totp',friendlyName:'APEX Administrator'});
      if(enrollError) throw enrollError;
      factorId=enrolled.id;
      qrCode=enrolled.totp?.qr_code||'';
      secret=enrolled.totp?.secret||'';
      instructions='首次启用：请用 Google Authenticator、Authy 或其他 TOTP 验证器扫描二维码，然后输入应用生成的 6 位动态码。请妥善保管密钥，并另行设置备用验证器。';
    }
    pendingMfa={supabase,factorId,initialSession};
    showMfaPanel(instructions,qrCode,secret);
  }
  async function verifyAdminMfa() {
    if(busy||!pendingMfa)return;
    const code=document.getElementById('admin-mfa-code').value.trim();
    const message=document.getElementById('admin-mfa-message');
    if(!/^\d{6}$/.test(code)){message.textContent='请输入完整的 6 位动态码。';return;}
    busy=true;
    const button=document.getElementById('admin-mfa-verify');
    button.disabled=true;button.textContent='正在验证…';
    try {
      const verifyResponse=await fetch(API+'/api/auth/mfa/verify',{
        method:'POST',
        headers:{'Content-Type':'application/json',Authorization:'Bearer '+pendingMfa.initialSession.access_token},
        body:JSON.stringify({factorId:pendingMfa.factorId,code}),
        cache:'no-store'
      });
      const verified=await verifyResponse.json().catch(()=>({error:'MFA 服务返回了无效响应'}));
      if(!verifyResponse.ok)throw new Error(verified.error||'动态码验证失败，请重新登录后重试');
      if(!verified.access_token||!verified.refresh_token)throw new Error('验证成功但未返回安全会话，请重新登录后重试');
      const {error:setSessionError}=await pendingMfa.supabase.auth.setSession({access_token:verified.access_token,refresh_token:verified.refresh_token});
      if(setSessionError)throw setSessionError;
      const {data:current,error:sessionError}=await pendingMfa.supabase.auth.getSession();
      if(sessionError||!current?.session)throw sessionError||new Error('验证后未能取得安全会话');
      const {data:aal,error:aalError}=await pendingMfa.supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if(aalError||aal?.currentLevel!=='aal2')throw aalError||new Error('双重验证尚未生效，请重试');
      await finishAdminLogin(current.session);
    } catch(error) {
      message.textContent=localizeError(error.message||'动态码验证失败，请重试。');
    } finally {
      busy=false;button.disabled=false;button.textContent='验证并继续';
    }
  }
  async function refreshToken() {
    if(refreshPromise) return refreshPromise;
    if(!session?.refresh_token) return false;
    refreshPromise=(async()=>{
      const response=await fetch(SUPABASE_URL+'/auth/v1/token?grant_type=refresh_token',{method:'POST',headers:{apikey:SUPABASE_KEY,'Content-Type':'application/json'},body:JSON.stringify({refresh_token:session.refresh_token}),cache:'no-store'});
      if(!response.ok){saveSession(null);return false;}
      const data=await response.json(); saveSession({...data,expires_at:Math.floor(Date.now()/1000)+Number(data.expires_in||3600),user:session.user}); return true;
    })();
    try{return await refreshPromise;}finally{refreshPromise=null;}
  }
  function localizeError(message) {
    if (!message) return '';
    if (/[\\u4e00-\\u9fff]/.test(String(message))) return String(message);
    const exact = {
      'Invalid email or password':'邮箱或密码错误',
      'Invalid or expired session token':'登录状态已失效，请重新登录',
      'Administrator account required':'当前账户不是管理员账户',
      'Administrator role is not assigned to this account':'当前账户尚未分配管理员权限',
      'Administrator MFA verification is required':'请先完成管理员双重验证',
      'Secure administrator data access is not configured':'管理员安全数据服务尚未配置',
      'Database operation failed':'数据库操作失败，请稍后重试',
      'Invalid user ID':'用户编号无效',
      'A valid transaction hash is required to mark paid':'请提供有效的链上交易哈希',
      'Invalid KYC review request':'KYC 审核参数无效',
      'Invalid trade-order review request':'交易订单审核参数无效'
    };
    if (exact[message]) return exact[message];
    const failed=String(message).match(/^(?:Request failed|API request failed) \((\d+)\)$/);
    if(failed) return '请求失败，错误代码：'+failed[1];
    return '操作失败，请检查资料或稍后重试。';
  }
  async function api(path, options={}) {
    if(session?.expires_at && Date.now()>(Number(session.expires_at)-45)*1000) await refreshToken();
    const send=()=>fetch(API+path,{...options,headers:{'Content-Type':'application/json',...(options.headers||{}),Authorization:'Bearer '+(session?.access_token||'')},cache:'no-store'});
    let response=await send();
    if(response.status===401 && await refreshToken()) response=await send();
    const data=await response.json().catch(()=>({error:'服务器响应异常'}));
    if(!response.ok) throw new Error(data.error||'请求失败 ('+response.status+')');
    return data;
  }
  function showAdminReset(show=true) {
    document.getElementById('admin-login-form').hidden=show;
    document.getElementById('admin-reset-panel').hidden=!show;
    document.getElementById('admin-mfa-panel').hidden=true;
    document.getElementById('admin-login-message').textContent='';
    document.getElementById('admin-reset-message').textContent='';
  }
  async function sendAdminResetCode() {
    const message=document.getElementById('admin-reset-message');
    const button=document.getElementById('admin-reset-send');
    if(busy)return;
    busy=true;button.disabled=true;button.textContent='正在发送…';
    try {
      const supabase=getAdminAuthClient();
      const {error}=await supabase.auth.resetPasswordForEmail('apex2021690@gmail.com');
      if(error)throw error;
      message.textContent='如果管理员邮箱可接收重置邮件，请查收验证码（6–8 位），并检查垃圾邮件箱。';
    } catch(error) { message.textContent=localizeError(error.message||'验证码发送失败，请稍后重试。'); }
    finally { busy=false;button.disabled=false;button.textContent='发送重置验证码'; }
  }
  async function submitAdminReset() {
    const message=document.getElementById('admin-reset-message');
    const button=document.getElementById('admin-reset-submit');
    const code=document.getElementById('admin-reset-code').value.trim();
    const password=document.getElementById('admin-reset-new-password').value;
    if(!/^\d{6,8}$/.test(code)){message.textContent='请输入完整的 6–8 位邮箱验证码。';return;}
    if(password.length<6||password.length>128){message.textContent='新密码长度必须为 6–128 位。';return;}
    if(busy)return;
    busy=true;button.disabled=true;button.textContent='正在验证…';
    try {
      const supabase=getAdminAuthClient();
      const {data,error}=await supabase.auth.verifyOtp({email:'apex2021690@gmail.com',token:code,type:'recovery'});
      if(error)throw error;
      if(!data?.session)throw new Error('验证码已验证，但未取得重置会话。请重新发送验证码。');
      const {error:updateError}=await supabase.auth.updateUser({password});
      if(updateError)throw updateError;
      await supabase.auth.signOut();
      document.getElementById('admin-reset-code').value='';
      document.getElementById('admin-reset-new-password').value='';
      showAdminReset(false);
      document.getElementById('admin-login-message').textContent='密码已重置，请使用新密码登录，然后完成 6 位验证器验证。';
    } catch(error) { message.textContent=localizeError(error.message||'密码重置失败，请检查验证码是否过期。'); }
    finally { busy=false;button.disabled=false;button.textContent='验证并重置密码'; }
  }
  async function login(event) {
    event.preventDefault(); if(busy)return; busy=true;
    const button=document.getElementById('admin-login-button'); button.disabled=true; button.textContent='正在验证…';
    const email=document.getElementById('admin-email').value.trim().toLowerCase();
    const password=document.getElementById('admin-password').value;
    try {
      if(email!=='apex2021690@gmail.com') throw new Error('此邮箱不是指定的管理员账户');
      const response=await fetch(API+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password}),cache:'no-store'});
      const data=await response.json().catch(()=>({error:'登录服务暂不可用'}));
      if(!response.ok || !data.session) throw new Error(localizeError(data.error||'邮箱或密码错误'));
      session={...data.session,user:data.user};
      await beginAdminMfa(session);
    } catch(error) {
      saveSession(null);
      showLogin(error.message||'管理员登录失败');
    } finally {
      busy=false;button.disabled=false;button.textContent='安全登录';document.getElementById('admin-password').value='';
    }
  }
  async function loadOverview() {
    const data=await api('/api/admin/overview');
    const stats=document.getElementById('admin-stats');
    const assets=(data.balancesByAsset||[]).map(row=>'<div class="admin-asset-line"><b>'+esc(row.asset)+'</b><span>可用 '+money(row.available)+'</span><span>冻结 '+money(row.locked)+'</span></div>').join('')||'<span class="admin-muted">暂无余额记录</span>';
    stats.innerHTML='<article class="admin-stat"><span>注册用户</span><strong>'+Number(data.summary?.registeredUsers||0)+'</strong><small>账户总数</small></article><article class="admin-stat admin-stat-wide"><span>全站余额汇总</span><div class="admin-asset-totals">'+assets+'</div><small>按币种分别统计，不跨币种换算</small></article>';
    const filter=document.getElementById('admin-user-filter').value.trim().toLowerCase();
    const controlData=await api('/api/admin/user-controls');
    const controls=new Map((controlData.controls||[]).map(x=>[x.user_id,x]));
    const users=(data.users||[]).filter(user=>[user.email,user.public_uid,user.id].some(value=>String(value||'').toLowerCase().includes(filter)));
    document.getElementById('admin-users').innerHTML=users.map(user=>{
      const balances=(user.balances||[]).map(b=>'<div><b>'+esc(b.asset)+'</b> '+money(b.available)+' <small>(冻结 '+money(b.locked)+')</small></div>').join('')||'<span class="admin-muted">暂无余额</span>';
      const control=controls.get(user.id)||{},frozen=control.is_frozen===true;
      const flag=(key,def)=>control[key]===undefined?def:control[key]===true;
      const increase=flag('allow_fund_increase',true),recovery=flag('allow_fund_recovery',true),fundsFrozen=flag('funds_frozen',false),withdrawalsDisabled=flag('withdrawals_disabled',false);
      const toggle=(key,enabled,labelOn,labelOff)=>'<button class="'+(enabled?'admin-danger':'admin-primary')+'" data-user-fund-control="'+esc(user.id)+'" data-control-key="'+key+'" data-control-enabled="'+(!enabled)+'">'+(enabled?labelOn:labelOff)+'</button>';
      const actions='<button class="admin-secondary" data-user-logins="'+esc(user.id)+'" data-user-email="'+esc(user.email||'')+'">登录记录</button><button class="admin-secondary" data-user-detail="'+esc(user.id)+'">资产明细</button><button class="admin-secondary" data-user-adjust="'+esc(user.id)+'">余额调账</button><button class="admin-secondary" data-user-reset="'+esc(user.id)+'">发送密码重置邮件</button>'+toggle('allow_fund_increase',increase,'暂停资金增加','允许资金增加')+toggle('allow_fund_recovery',recovery,'暂停资金收回','允许资金收回')+toggle('funds_frozen',fundsFrozen,'冻结资金','解除资金冻结')+toggle('withdrawals_disabled',withdrawalsDisabled,'禁止提款','允许提款')+(frozen?'<button class="admin-primary" data-user-unfreeze="'+esc(user.id)+'">解冻账户</button>':'<button class="admin-danger" data-user-freeze="'+esc(user.id)+'">冻结账户</button>');
      const status=(frozen?'<b class="admin-status">账户已冻结</b> ':'')+(fundsFrozen?'<b class="admin-status">资金已冻结</b> ':'')+(withdrawalsDisabled?'<b class="admin-status">提款已禁用</b> ':'')+(!increase?'<small>资金增加已暂停 </small>':'')+(!recovery?'<small>资金收回已暂停</small>':'');
      const presence=user.presence||null;
      const online=presence?.online===true;
      const onlineLabel=online?'<span class="admin-status admin-online">在线</span>':'<span class="admin-muted">离线</span>';
      const onlineDuration=presence?duration(presence.online_seconds):'—';
      return '<tr><td><b>'+esc(user.email||'未设置邮箱')+'</b><small>'+esc(user.public_uid||user.id)+'</small></td><td>'+esc(user.created_at?new Date(user.created_at).toLocaleDateString('zh-CN'):'—')+'</td><td>'+esc(dateTime(presence?.last_login_at))+'</td><td>'+onlineLabel+'</td><td>'+esc(onlineDuration)+'</td><td>'+esc(dateTime(presence?.last_seen_at))+'</td><td>'+balances+'</td><td>'+(status||'<span class="admin-muted">正常</span>')+(frozen?'<small>'+esc(control.freeze_message||'')+'</small>':'')+'</td><td><div class="admin-request-actions">'+actions+'</div></td></tr>';
    }).join('')||'<tr><td colspan="9">没有匹配的用户</td></tr>';
  }
  async function loadRequests() {
    const data=await api('/api/admin/requests/pending');
    const list=document.getElementById('admin-requests');
    const requests=data.requests||[];
    list.innerHTML=requests.length?requests.map(item=>{
      const withdrawal=item.request_type==='withdrawal';
      const internalReference=!withdrawal&&String(item.tx_hash||'').startsWith('APEX REF: ');
      const hasChainHash=!withdrawal&&!internalReference&&/^(0x[a-f0-9]{64}|[a-f0-9]{64})$/i.test(String(item.tx_hash||''));
      const details=withdrawal?'<div>收款地址：<code>'+esc(item.destination)+'</code></div><div>预计到账：<b>'+esc(item.payout_amount)+' '+esc(item.asset)+'</b> · 手续费 '+esc(item.fee_amount)+' '+esc(item.asset)+'</div>':internalReference?'<div>内部流水参考编号：<code>'+esc(String(item.tx_hash).replace('APEX REF: ',''))+'</code></div><div class="admin-muted">客户未填写链上交易哈希；请独立核验链上到账后再审核入账。</div>':'<div>链上交易哈希：<code>'+esc(item.tx_hash)+'</code></div>';
      let actions='';
      if(withdrawal) actions=item.status==='approved'?'<input class="admin-txhash" data-tx-for="'+esc(item.id)+'" placeholder="已完成转账的交易哈希"><button class="admin-primary" data-review="'+esc(item.id)+'" data-type="withdrawal" data-action="paid">确认已打款</button><button class="admin-danger" data-review="'+esc(item.id)+'" data-type="withdrawal" data-action="reject">拒绝并退回</button>':'<button class="admin-primary" data-review="'+esc(item.id)+'" data-type="withdrawal" data-action="approve">批准提现</button><button class="admin-danger" data-review="'+esc(item.id)+'" data-type="withdrawal" data-action="reject">拒绝并退回</button>';
      else actions=hasChainHash?'<button class="admin-primary" data-review="'+esc(item.id)+'" data-type="deposit" data-action="approve">核验后通过并入账</button><button class="admin-danger" data-review="'+esc(item.id)+'" data-type="deposit" data-action="reject">拒绝</button>':'<span class="admin-muted">缺少有效链上交易哈希，禁止入账</span><button class="admin-danger" data-review="'+esc(item.id)+'" data-type="deposit" data-action="reject">拒绝</button>';
      return '<article class="admin-request"><div class="admin-request-main"><div class="admin-request-title"><b>'+ (withdrawal?'提现':'充币') +' · '+esc(item.asset)+' '+money(item.amount)+'</b><span class="admin-status">'+esc(statusLabel(item.status))+'</span></div><p>'+esc(item.email||item.user_id)+' · '+esc(item.network)+'</p>'+details+'<small>'+esc(item.created_at?new Date(item.created_at).toLocaleString():'')+'</small></div><div class="admin-request-actions">'+actions+'</div></article>';
    }).join(''):'<div class="admin-empty">当前没有待处理的充提申请</div>';
  }

  async function loadTradeOrders() {
    const list=document.getElementById('admin-trade-orders');
    if(!list)return;
    const data=await api('/api/admin/trade-orders');
    const orders=data.orders||[];
    list.innerHTML=orders.length?orders.map(item=>{
      const paper=item.source==='paper';
      const pending=item.review_status==='pending'&&(paper?item.status==='pending':item.status==='open');
      const price=Number(item.price||0);
      const amount=Number(item.quantity||0)*price;
      const status=paper?(item.status==='pending'?'待审核':item.status==='filled'?'已审核 · 账户持仓已更新':'已取消/驳回'):item.status==='filled'?'已成交':item.status==='cancelled'?'已撤单':item.status==='open'?'当前委托':String(item.status||'—');
      const review=item.review_status==='pending'?'待审核':item.review_status==='approved'?(paper?'已审核成交':'已批准'):item.review_status==='rejected'?'已驳回':item.review_status==='audit_only'?'历史记录 · 仅审计':String(item.review_status||'—');
      const quoteNote=paper&&item.order_type==='market'?' · 市价参考报价请核验后审核':'';
      const actions=pending
        ?'<button class="admin-primary" data-trade-review="'+esc(item.id)+'" data-source="'+(paper?'paper':'live')+'" data-action="approve">'+(paper?'通过（更新持仓）':'批准委托')+'</button><button class="admin-danger" data-trade-review="'+esc(item.id)+'" data-source="'+(paper?'paper':'live')+'" data-action="reject">驳回并退回冻结资产</button>'
        :'<span class="admin-muted">'+(paper?'已审核订单仅查看':'无需操作')+'</span>';
      return '<article class="admin-request admin-trade-request"><div class="admin-request-main"><div class="admin-request-title"><b>'+esc(item.symbol)+' · '+(item.side==='buy'?'买入':'卖出')+'</b><span class="admin-status">'+esc(status)+'</span></div><p>'+esc(item.email||'邮箱未设置')+' · 用户编号 '+esc(item.public_uid||item.user_id||'—')+'</p><div>订单来源：'+(paper?'现货账户委托':'历史限价委托')+' · 审核状态：'+esc(review)+'</div><div>类型：'+(item.order_type==='market'?'市价单':'限价单')+' · 委托价格：'+money(price)+quoteNote+'</div><div>数量：'+money(item.quantity)+' · 成交数量：'+money(item.filled_quantity)+'</div><div>成交金额：'+money(item.notional)+' · 委托金额参考：'+money(amount)+'</div><small>下单时间：'+esc(item.created_at?new Date(item.created_at).toLocaleString():'—')+'</small></div><div class="admin-request-actions">'+actions+'</div></article>';
    }).join(''):'<div class="admin-empty">目前没有交易订单记录</div>';
  }

  async function loadAiApplications(){
    const data=await api('/api/admin/ai/stock-applications');
    const list=document.getElementById('admin-ai-applications');
    const rows=data.applications||[];
    list.innerHTML=rows.length?rows.map(x=>'<article class="admin-request"><div class="admin-request-main"><div class="admin-request-title"><b>'+esc(x.symbol)+' · '+money(x.amount_usdt)+' USDT</b><span class="admin-status">'+esc(statusLabel(x.status))+'</span></div><p>'+esc(x.email)+' · '+esc(x.public_uid||x.user_id)+'</p><div>策略：'+esc(x.strategy)+' · 美股参考价：'+money(x.reference_price)+' USD · USDT/USD：'+(x.usdt_usd_rate?Number(x.usdt_usd_rate).toFixed(6):'历史记录未保存')+' · 股数参考：'+money(x.share_quantity)+'</div><small>'+esc(new Date(x.created_at).toLocaleString())+'</small><p class="admin-note">仅更新 APEX 内部账本，不代表真实券商成交或证券托管。</p></div><div class="admin-request-actions">'+(x.status==='pending'?'<button class="admin-primary" data-ai-review="'+esc(x.id)+'" data-action="approve">批准并更新内部持仓</button><button class="admin-danger" data-ai-review="'+esc(x.id)+'" data-action="reject">拒绝并解冻</button>':'<span class="admin-muted">已处理</span>')+'</div></article>').join(''):'<div class="admin-empty">暂无 AI 选股申请</div>';
  }
  async function loadKyc(){
    const data=await api('/api/admin/kyc');
    const rows=data.submissions||[],list=document.getElementById('admin-kyc-list');
    list.innerHTML=rows.length?rows.map(x=>'<article class="admin-request"><div class="admin-request-main"><div class="admin-request-title"><b>'+esc(x.legal_name)+' · '+esc(x.document_type)+'</b><span class="admin-status">'+esc(statusLabel(x.status))+'</span></div><p>'+esc(x.email)+' · '+esc(x.country_code)+' · 证件尾号 '+esc(x.document_last4)+'</p><div>出生日期：'+esc(x.date_of_birth)+' · 用户：'+esc(x.public_uid||x.user_id)+'</div><div><a href="'+esc(x.front_url||'#')+'" target="_blank" rel="noopener noreferrer">查看证件正面</a>'+(x.back_url?' · <a href="'+esc(x.back_url)+'" target="_blank" rel="noopener noreferrer">查看证件背面</a>':'')+'</div><small>'+esc(new Date(x.created_at).toLocaleString())+'</small>'+(x.review_note?'<p>'+esc(x.review_note)+'</p>':'')+'</div><div class="admin-request-actions">'+(x.status==='pending'?'<button class="admin-primary" data-kyc-review="'+esc(x.id)+'" data-status="approved">审核通过</button><button class="admin-danger" data-kyc-review="'+esc(x.id)+'" data-status="rejected">驳回</button>':'<span class="admin-muted">已审核</span>')+'</div></article>').join(''):'<div class="admin-empty">暂无 KYC 申请</div>';
  }
  async function loadAnnouncements(){
    const data=await api('/api/admin/announcements');
    document.getElementById('admin-announcements-list').innerHTML=(data.announcements||[]).map(x=>'<article class="admin-request"><div class="admin-request-main"><div class="admin-request-title"><b>'+esc(x.title)+'</b><span class="admin-status">'+esc(statusLabel(x.status))+'</span></div><p>'+esc(statusLabel(x.category))+' · '+esc(new Date(x.updated_at).toLocaleString())+'</p><div>'+esc(x.body)+'</div></div><div class="admin-request-actions"><button class="admin-secondary" data-ann-edit="'+esc(x.id)+'">编辑</button><button class="admin-primary" data-ann-status="'+esc(x.id)+'" data-status="'+(x.status==='published'?'draft':'published')+'">'+(x.status==='published'?'下架':'发布')+'</button><button class="admin-danger" data-ann-status="'+esc(x.id)+'" data-status="archived">归档</button></div></article>').join('')||'<div class="admin-empty">暂无公告</div>';
  }
  async function loadAudit(){
    const data=await api('/api/admin/audit-log?limit=150');
    document.getElementById('admin-audit-list').innerHTML=(data.entries||[]).map(x=>'<article class="admin-request"><div class="admin-request-main"><b>'+esc(x.action)+'</b><p>操作人：'+esc(x.actor_id)+' · 目标用户：'+esc(x.target_user_id||'—')+'</p><div><code>'+esc(JSON.stringify(x.details||{}))+'</code></div><small>'+esc(new Date(x.created_at).toLocaleString())+'</small></div></article>').join('')||'<div class="admin-empty">暂无审计记录</div>';
  }
  async function userAction(event){
    const target=event.target.closest('[data-user-logins],[data-user-detail],[data-user-freeze],[data-user-unfreeze],[data-user-adjust],[data-user-reset],[data-user-fund-control]');
    if(!target)return;
    const id=target.dataset.userLogins||target.dataset.userDetail||target.dataset.userFreeze||target.dataset.userUnfreeze||target.dataset.userAdjust||target.dataset.userReset||target.dataset.userFundControl;
    if(target.dataset.userLogins){
      const panel=document.getElementById('admin-login-history-panel'),list=document.getElementById('admin-login-history-list');
      document.getElementById('admin-login-history-title').textContent='登录记录 · '+(target.dataset.userEmail||id);
      panel.hidden=false;list.innerHTML='<p class="admin-muted">正在加载登录记录…</p>';
      const history=await api('/api/admin/users/'+encodeURIComponent(id)+'/login-history');
      const rows=history.records||[];
      list.innerHTML=rows.length?'<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>登录时间</th><th>IP 地址</th><th>设备 / 浏览器标识</th></tr></thead><tbody>'+rows.map(row=>'<tr><td>'+esc(row.login_at?new Date(row.login_at).toLocaleString():'—')+'</td><td><code>'+esc(row.ip_address||'—')+'</code></td><td style="max-width:360px;overflow-wrap:anywhere">'+esc(row.user_agent||'未知设备')+'</td></tr>').join('')+'</tbody></table></div><p class="admin-muted">显示最近 '+rows.length+' 条成功登录记录。</p>':'<p class="admin-muted">暂无登录记录。用户下次成功登录后开始记录。</p>';
      panel.scrollIntoView({behavior:'smooth',block:'nearest'});return;
    }
    if(target.dataset.userFundControl){
      const key=target.dataset.controlKey,enabled=target.dataset.controlEnabled==='true';
      const labels={allow_fund_increase:enabled?'允许增加资金':'暂停增加资金',allow_fund_recovery:enabled?'允许资金收回':'暂停资金收回',funds_frozen:enabled?'冻结资金':'解除资金冻结',withdrawals_disabled:enabled?'禁止提款':'恢复提款'};
      const reason=prompt('请输入本次权限变更原因（至少 5 个字符）','管理员权限调整');
      if(reason===null)return;
      if(reason.trim().length<5){toast('原因至少需要 5 个字符');return;}
      if(!confirm('确认'+labels[key]+'？'))return;
      await api('/api/admin/users/'+encodeURIComponent(id)+'/fund-control',{method:'PATCH',body:JSON.stringify({control:key,enabled,reason})});
      toast('用户资金权限已更新');await loadOverview();await loadAudit();return;
    }
    if(target.dataset.userDetail){
      const data=await api('/api/admin/users/'+encodeURIComponent(id)+'/details');
      const details=data.details||{};
      const summary={'用户资料':details.profile,'账户余额':details.balances,'账户账本余额':details.paperBalances,'股票持仓':details.stockPositions,'账户权限':details.control};
      alert(JSON.stringify(summary,null,2));return;
    }
    if(target.dataset.userFreeze||target.dataset.userUnfreeze){
      const frozen=Boolean(target.dataset.userFreeze),message=frozen?(prompt('请输入冻结提示（最多 500 字）','账户当前受到风控限制，请联系官方客服。')??null):'';
      if(message===null)return;
      if(!confirm(frozen?'确认冻结该账户？':'确认解除该账户冻结？'))return;
      await api('/api/admin/users/'+encodeURIComponent(id)+'/control',{method:'PATCH',body:JSON.stringify({frozen,message})});
      toast(frozen?'账户已冻结':'账户已解冻');await loadAll();return;
    }
    if(target.dataset.userReset){
      if(!confirm('向该用户的注册邮箱发送官方密码重置邮件？'))return;
      await api('/api/admin/users/'+encodeURIComponent(id)+'/password-reset',{method:'POST',body:'{}'});
      toast('密码重置邮件发送请求已提交');return;
    }
    if(target.dataset.userAdjust){
      const asset=prompt('调整资产代码，例如 USDT、BTC 或 ETH；美股请输入 STOCK:NVDA','USDT');if(!asset)return;
      const delta=prompt('输入正数增加、负数扣减，例如 25 或 -10');if(!delta)return;
      const reason=prompt('请输入调账原因（至少 5 个字符）');if(!reason)return;
      if(asset.toUpperCase().startsWith('STOCK:')){
        const symbol=asset.toUpperCase().slice(6);
        await api('/api/admin/users/'+encodeURIComponent(id)+'/stock-adjustment',{method:'POST',body:JSON.stringify({symbol,delta,reason})});
      }else{
        await api('/api/admin/users/'+encodeURIComponent(id)+'/adjustment',{method:'POST',body:JSON.stringify({asset,delta,reason})});
      }
      toast('调账已记录');await loadOverview();await loadAudit();
    }
  }
  async function reviewAi(button){
    if(!confirm(button.dataset.action==='approve'?'批准申请并按已记录的公开参考价更新内部持仓？':'拒绝申请并释放内部冻结余额？'))return;
    await api('/api/admin/ai/stock-applications/'+encodeURIComponent(button.dataset.aiReview)+'/review',{method:'POST',body:JSON.stringify({action:button.dataset.action})});
    toast('AI 选股申请已处理');await loadAiApplications();await loadAudit();
  }
  async function reviewKyc(button){
    const note=prompt('审核备注（可留空）','')??null;if(note===null)return;
    await api('/api/admin/kyc/'+encodeURIComponent(button.dataset.kycReview)+'/review',{method:'PATCH',body:JSON.stringify({status:button.dataset.status,note})});
    toast('KYC 审核已完成');await loadKyc();await loadAudit();
  }
  async function saveAnnouncement(event){
    event.preventDefault();const form=event.currentTarget,values=Object.fromEntries(new FormData(form).entries());
    await api('/api/admin/announcements',{method:'POST',body:JSON.stringify(values)});
    form.reset();toast('公告已保存');await loadAnnouncements();await loadAudit();
  }
  async function announcementAction(button){
    const id=button.dataset.annStatus||button.dataset.annEdit;
    const data=await api('/api/admin/announcements');
    const current=(data.announcements||[]).find(x=>x.id===id);if(!current)return;
    if(button.dataset.annEdit){
      const title=prompt('公告标题',current.title);if(title===null)return;
      const body=prompt('公告正文',current.body);if(body===null)return;
      await api('/api/admin/announcements/'+encodeURIComponent(id),{method:'PATCH',body:JSON.stringify({title,body,category:current.category})});
    }else await api('/api/admin/announcements/'+encodeURIComponent(id),{method:'PATCH',body:JSON.stringify({status:button.dataset.status})});
    toast('公告已更新');await loadAnnouncements();await loadAudit();
  }

  async function loadAddresses() {
    const data=await api('/api/admin/deposit-addresses');
    document.getElementById('admin-addresses').innerHTML=(data.addresses||[]).map(row=>'<form class="admin-address-row" data-address-id="'+esc(row.id)+'"><div class="admin-address-fields"><label>资产<input name="asset" value="'+esc(row.asset)+'" required></label><label>网络<input name="network" value="'+esc(row.network)+'" required></label><label class="admin-address-value">收款地址<input name="address" value="'+esc(row.address)+'" required></label></div><div class="admin-address-actions"><label class="admin-active"><input name="active" type="checkbox" '+(row.active?'checked':'')+'> 启用</label><button class="admin-secondary" type="submit">保存</button><span class="admin-muted">'+(row.active?'生效中':'已停用')+'</span></div></form>').join('')||'<div class="admin-empty">尚未配置收款地址</div>';
  }
  async function loadAll() {
    const nodes=['admin-requests','admin-trade-orders','admin-users','admin-addresses','admin-ai-applications','admin-kyc-list','admin-announcements-list','admin-audit-list']; nodes.forEach(id=>{const n=document.getElementById(id);if(n)n.style.opacity='.55';});
    try { await Promise.all([loadOverview(),loadRequests(),loadTradeOrders(),loadAddresses(),loadAiApplications(),loadKyc(),loadAnnouncements(),loadAudit()]); }
    catch(error){toast(error.message);if(/administrator|admin role|401|403/i.test(error.message)){saveSession(null);showLogin('管理员会话已失效，请重新登录');}}
    finally{nodes.forEach(id=>{const n=document.getElementById(id);if(n)n.style.opacity='1';});}
  }
  async function review(button) {
    if(busy)return;
    const type=button.dataset.type, action=button.dataset.action, id=button.dataset.review;
    let txHash='';
    if(action==='paid'){txHash=document.querySelector('[data-tx-for="'+CSS.escape(id)+'"]')?.value.trim()||'';if(txHash.length<8){toast('请输入已核实的链上交易哈希');return;}}
    const message=type==='deposit'&&action==='approve'?'确认已在区块浏览器核实币种、网络、金额和收款地址？通过后将立即增加客户余额。':type==='withdrawal'&&action==='approve'?'批准该提现申请？此操作不会自动发送链上转账。':action==='paid'?'确认该笔提现已经完成链上转账，且交易哈希准确？':'确认拒绝此申请？提现拒绝会释放冻结余额。';
    if(!confirm(message))return;
    busy=true;button.disabled=true;
    try{await api('/api/admin/approve',{method:'POST',body:JSON.stringify({entityType:type,id,action,txHash})});toast('审核操作已完成');await loadAll();}
    catch(error){toast(error.message);button.disabled=false;}
    finally{busy=false;}
  }

  async function reviewTrade(button) {
    if(busy)return;
    const action=button.dataset.action,id=button.dataset.tradeReview,source=button.dataset.source||'live';
    if(!id||!['approve','reject'].includes(action))return;
    const message=action==='approve'
      ?(source==='paper'?'确认审核通过这笔现货账户订单？通过后将按委托价格更新账户持仓。':'确认批准这笔待审核委托？批准后系统将按现有撮合规则处理可匹配数量。')
      :'确认驳回这笔待审核委托？数据库事务将解冻并退回该订单冻结资产。';
    if(!confirm(message))return;
    busy=true;button.disabled=true;
    try{
      await api('/api/admin/trade-orders/'+encodeURIComponent(id)+'/review',{method:'POST',body:JSON.stringify({action,source})});
      toast(action==='approve'?'交易委托已批准':'订单已驳回，冻结资产已按账本退回');
      await Promise.all([loadTradeOrders(),loadOverview()]);
    }catch(error){toast(error.message);button.disabled=false;}
    finally{busy=false;}
  }
  async function saveAddress(form,event) {
    event.preventDefault(); if(busy)return; busy=true;
    const values=Object.fromEntries(new FormData(form).entries());
    const body={...values,active:form.elements.active.checked}; if(form.dataset.addressId)body.id=form.dataset.addressId;
    try{await api('/api/admin/deposit-addresses',{method:'PUT',body:JSON.stringify(body)});toast('收款地址已保存');await loadAddresses();}
    catch(error){toast(error.message);}
    finally{busy=false;}
  }
  function mount() {
    if(!isAdminRoute())return;
    document.documentElement.dataset.apexAdmin='true';
    document.title='APEX 管理员控制台';
    const robots=document.createElement('meta');robots.name='robots';robots.content='noindex,nofollow';document.head.appendChild(robots);
    const css=document.createElement('link');css.rel='stylesheet';css.href='./admin-console.css?v=trade-audit-20261207a';document.head.appendChild(css);
    document.body.innerHTML=rootMarkup;
    document.getElementById('admin-login-form').addEventListener('submit',login);
    document.getElementById('admin-forgot-password').addEventListener('click',()=>showAdminReset(true));
    document.getElementById('admin-reset-back').addEventListener('click',()=>showAdminReset(false));
    document.getElementById('admin-reset-send').addEventListener('click',sendAdminResetCode);
    document.getElementById('admin-reset-submit').addEventListener('click',submitAdminReset);
    document.getElementById('admin-reset-code').addEventListener('input',event=>{event.target.value=event.target.value.replace(/\D/g,'').slice(0,8);});
    document.getElementById('admin-mfa-verify').addEventListener('click',verifyAdminMfa);
    document.getElementById('admin-mfa-code').addEventListener('input',event=>{event.target.value=event.target.value.replace(/\D/g,'').slice(0,6);});
    document.getElementById('admin-refresh').addEventListener('click',()=>loadAll());
    document.getElementById('admin-trade-refresh').addEventListener('click',()=>loadTradeOrders().catch(e=>toast(e.message)));
    document.querySelectorAll('[data-admin-tab]').forEach(button=>button.addEventListener('click',()=>{
      const tab=button.dataset.adminTab;
      document.querySelectorAll('[data-admin-tab]').forEach(node=>node.classList.toggle('active',node===button));
      document.querySelectorAll('[data-admin-section]').forEach(section=>{section.hidden=section.dataset.adminSection!==tab;});
      if(tab==='trades')loadTradeOrders().catch(e=>toast(e.message));
      if(tab==='ai')loadAiApplications().catch(e=>toast(e.message));
      if(tab==='kyc')loadKyc().catch(e=>toast(e.message));
      if(tab==='announcements')loadAnnouncements().catch(e=>toast(e.message));
      if(tab==='audit')loadAudit().catch(e=>toast(e.message));
    }));
    document.getElementById('admin-logout').addEventListener('click',()=>{saveSession(null);showLogin();});
    document.getElementById('admin-user-filter').addEventListener('input',()=>loadOverview().catch(e=>toast(e.message)));
    document.getElementById('admin-login-history-close').addEventListener('click',()=>{document.getElementById('admin-login-history-panel').hidden=true;});
    document.getElementById('admin-address-new').addEventListener('submit',e=>saveAddress(e.currentTarget,e));
    document.getElementById('admin-addresses').addEventListener('submit',e=>{if(e.target.matches('[data-address-id]'))saveAddress(e.target,e);});
    document.getElementById('admin-requests').addEventListener('click',e=>{const button=e.target.closest('[data-review]');if(button)review(button);});
    document.getElementById('admin-trade-orders').addEventListener('click',e=>{const button=e.target.closest('[data-trade-review]');if(button)reviewTrade(button);});
    document.getElementById('admin-users').addEventListener('click',e=>userAction(e).catch(err=>toast(err.message)));
    document.getElementById('admin-ai-applications').addEventListener('click',e=>{const b=e.target.closest('[data-ai-review]');if(b)reviewAi(b).catch(err=>toast(err.message));});
    document.getElementById('admin-kyc-list').addEventListener('click',e=>{const b=e.target.closest('[data-kyc-review]');if(b)reviewKyc(b).catch(err=>toast(err.message));});
    document.getElementById('admin-announcement-form').addEventListener('submit',e=>saveAnnouncement(e).catch(err=>toast(err.message)));
    document.getElementById('admin-announcements-list').addEventListener('click',e=>{const b=e.target.closest('[data-ann-status],[data-ann-edit]');if(b)announcementAction(b).catch(err=>toast(err.message));});
    document.getElementById('admin-ai-refresh').addEventListener('click',()=>loadAiApplications().catch(e=>toast(e.message)));
    document.getElementById('admin-kyc-refresh').addEventListener('click',()=>loadKyc().catch(e=>toast(e.message)));
    document.getElementById('admin-announcements-refresh').addEventListener('click',()=>loadAnnouncements().catch(e=>toast(e.message)));
    document.getElementById('admin-audit-refresh').addEventListener('click',()=>loadAudit().catch(e=>toast(e.message)));
    readSession();
    if(session?.access_token){showDashboard();loadAll().catch(()=>{saveSession(null);showLogin('管理员会话已失效，请重新登录');});}else showLogin();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
  window.addEventListener('hashchange',()=>{if(isAdminRoute()!==Boolean(document.documentElement.dataset.apexAdmin))location.reload();});
})();