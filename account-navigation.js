(() => {
  const A = window.APEX;
  if (!A) return;

  const text = {
    en:{profile:'Personal center',uid:'UID',account:'Account',verified:'Email account',vip:'Unlock VIP privileges',vipSub:'Membership levels and benefits',quick:'Quick access',common:'Common services',about:'About APEX',version:'APEX DIGITAL',deposit:'Deposit',withdraw:'Withdraw',convert:'Convert',transfer:'Transfer',bots:'AI trading bots',launchpool:'Launchpool',tradfi:'TradFi / RWA',referral:'Referral rewards',earn:'Simple Earn',copy:'Copy trading',charity:'Charity giving',futures:'Futures points',alpha:'Alpha',ledger:'Full ledger history',kyc:'Identity verification',security:'Security center',proof:'Reserve information',rwa:'RWA transparency',certificates:'Charity certificates',terms:'User agreement & risk disclosure',help:'Help center',orders:'Orders',history:'History',assets:'Assets',markets:'Markets',trade:'Trade',back:'‹ Back',signIn:'Sign in / Create account',details:'Account details',source:'Public market data and account records',open:'Open',saved:'Saved',edit:'Edit shortcuts',rewards:'Rewards center',notifications:'Notifications',preferences:'Preferences',addressbook:'Address book',api:'API key information',signout:'Sign out',language:'Language settings',support:'Customer support'},
    'zh-CN':{profile:'个人中心',uid:'UID',account:'账户',verified:'邮箱账户',vip:'解锁 VIP 权益',vipSub:'会员等级与权益',quick:'快捷入口',common:'常用服务',about:'关于 APEX',version:'APEX DIGITAL',deposit:'充值',withdraw:'提现',convert:'闪兑',transfer:'划转',bots:'AI 交易机器人',launchpool:'新币活动',tradfi:'TradFi / RWA',referral:'推荐奖励',earn:'余币宝',copy:'跟单交易',charity:'公益捐赠',futures:'合约积分',alpha:'Alpha',ledger:'完整账本记录',kyc:'身份认证',security:'安全中心',proof:'储备金信息',rwa:'RWA 透明度',certificates:'公益证书',terms:'用户协议与风险披露',help:'帮助中心',orders:'订单',history:'历史记录',assets:'资产',markets:'行情',trade:'交易',back:'‹ 返回',signIn:'登录 / 注册',details:'账户详情',source:'公开行情和账户记录',open:'进入',saved:'已保存',edit:'编辑快捷入口',rewards:'奖励中心',notifications:'消息通知',preferences:'偏好设置',addressbook:'地址簿管理',api:'API 密钥说明',signout:'退出登录',language:'语言设置',support:'客服入口'},
    'zh-TW':{profile:'個人中心',uid:'UID',account:'帳戶',verified:'電子郵件帳戶',vip:'解鎖 VIP 權益',vipSub:'會員等級與權益',quick:'快捷入口',common:'常用服務',about:'關於 APEX',version:'APEX DIGITAL',deposit:'充值',withdraw:'提現',convert:'閃兌',transfer:'劃轉',bots:'AI 交易機器人',launchpool:'新幣活動',tradfi:'TradFi / RWA',referral:'推薦獎勵',earn:'餘幣寶',copy:'跟單交易',charity:'公益捐贈',futures:'合約積分',alpha:'Alpha',ledger:'完整帳本紀錄',kyc:'身分驗證',security:'安全中心',proof:'儲備金資訊',rwa:'RWA 透明度',certificates:'公益證書',terms:'使用者協議與風險揭露',help:'幫助中心',orders:'訂單',history:'歷史紀錄',assets:'資產',markets:'行情',trade:'交易',back:'‹ 返回',signIn:'登入 / 註冊',details:'帳戶詳情',source:'公開行情與帳戶紀錄',open:'進入',saved:'已儲存',edit:'編輯快捷入口'},
    ja:{profile:'アカウント',uid:'UID',account:'アカウント',verified:'メールアカウント',vip:'VIP特典',vipSub:'会員レベルと特典',quick:'クイックアクセス',common:'サービス',about:'APEXについて',version:'APEX DIGITAL',deposit:'入金',withdraw:'出金',convert:'交換',transfer:'振替',bots:'AI取引ボット',launchpool:'ローンチプール',tradfi:'TradFi / RWA',referral:'紹介報酬',earn:'Earn',copy:'コピートレード',charity:'寄付',futures:'先物ポイント',alpha:'Alpha',ledger:'台帳履歴',kyc:'本人確認',security:'セキュリティ',proof:'準備金情報',rwa:'RWA情報',certificates:'寄付証明書',terms:'利用規約とリスク開示',help:'ヘルプ',orders:'注文',history:'履歴',assets:'資産',markets:'市場',trade:'取引',back:'‹ 戻る',signIn:'ログイン / 登録',details:'アカウント詳細',source:'公開市場データとアカウント記録',open:'開く',saved:'保存済み',edit:'ショートカット編集'},
    ko:{profile:'개인 센터',uid:'UID',account:'계정',verified:'이메일 계정',vip:'VIP 혜택',vipSub:'회원 등급 및 혜택',quick:'빠른 메뉴',common:'일반 서비스',about:'APEX 소개',version:'APEX DIGITAL',deposit:'입금',withdraw:'출금',convert:'전환',transfer:'이체',bots:'AI 거래 봇',launchpool:'런치풀',tradfi:'TradFi / RWA',referral:'추천 보상',earn:'간편 예치',copy:'카피 트레이딩',charity:'기부',futures:'선물 포인트',alpha:'Alpha',ledger:'전체 원장 내역',kyc:'본인 인증',security:'보안 센터',proof:'준비금 정보',rwa:'RWA 정보',certificates:'기부 증서',terms:'이용 약관 및 위험 고지',help:'고객 지원',orders:'주문',history:'내역',assets:'자산',markets:'마켓',trade:'거래',back:'‹ 뒤로',signIn:'로그인 / 가입',details:'계정 상세',source:'공개 시장 데이터 및 계정 기록',open:'열기',saved:'저장됨',edit:'바로가기 편집'},
    vi:{profile:'Trung tâm cá nhân',uid:'UID',account:'Tài khoản',verified:'Tài khoản email',vip:'Quyền lợi VIP',vipSub:'Cấp thành viên và quyền lợi',quick:'Truy cập nhanh',common:'Dịch vụ phổ biến',about:'Về APEX',version:'APEX DIGITAL',deposit:'Nạp tiền',withdraw:'Rút tiền',convert:'Chuyển đổi',transfer:'Chuyển khoản',bots:'Bot giao dịch AI',launchpool:'Launchpool',tradfi:'TradFi / RWA',referral:'Thưởng giới thiệu',earn:'Earn linh hoạt',copy:'Copy trading',charity:'Từ thiện',futures:'Điểm futures',alpha:'Alpha',ledger:'Lịch sử sổ cái',kyc:'Xác minh danh tính',security:'Trung tâm bảo mật',proof:'Thông tin dự trữ',rwa:'Thông tin RWA',certificates:'Chứng nhận từ thiện',terms:'Điều khoản và công bố rủi ro',help:'Trung tâm trợ giúp',orders:'Lệnh',history:'Lịch sử',assets:'Tài sản',markets:'Thị trường',trade:'Giao dịch',back:'‹ Quay lại',signIn:'Đăng nhập / Đăng ký',details:'Chi tiết tài khoản',source:'Dữ liệu thị trường công khai và hồ sơ tài khoản',open:'Mở',saved:'Đã lưu',edit:'Sửa lối tắt'},
    th:{profile:'ศูนย์บัญชี',uid:'UID',account:'บัญชี',verified:'บัญชีอีเมล',vip:'สิทธิประโยชน์ VIP',vipSub:'ระดับสมาชิกและสิทธิประโยชน์',quick:'ทางลัด',common:'บริการทั่วไป',about:'เกี่ยวกับ APEX',version:'APEX DIGITAL',deposit:'ฝาก',withdraw:'ถอน',convert:'แปลง',transfer:'โอน',bots:'บอทเทรด AI',launchpool:'Launchpool',tradfi:'TradFi / RWA',referral:'รางวัลแนะนำเพื่อน',earn:'Earn',copy:'Copy trading',charity:'การกุศล',futures:'คะแนน Futures',alpha:'Alpha',ledger:'ประวัติบัญชีแยกประเภท',kyc:'ยืนยันตัวตน',security:'ศูนย์ความปลอดภัย',proof:'ข้อมูลเงินสำรอง',rwa:'ข้อมูล RWA',certificates:'ใบรับรองการบริจาค',terms:'ข้อตกลงและการเปิดเผยความเสี่ยง',help:'ศูนย์ช่วยเหลือ',orders:'คำสั่ง',history:'ประวัติ',assets:'สินทรัพย์',markets:'ตลาด',trade:'ซื้อขาย',back:'‹ กลับ',signIn:'เข้าสู่ระบบ / สมัคร',details:'รายละเอียดบัญชี',source:'ข้อมูลตลาดสาธารณะและบันทึกบัญชี',open:'เปิด',saved:'บันทึกแล้ว',edit:'แก้ไขทางลัด'},
    id:{profile:'Pusat akun',uid:'UID',account:'Akun',verified:'Akun email',vip:'Keuntungan VIP',vipSub:'Tingkatan dan manfaat anggota',quick:'Akses cepat',common:'Layanan umum',about:'Tentang APEX',version:'APEX DIGITAL',deposit:'Deposit',withdraw:'Penarikan',convert:'Konversi',transfer:'Transfer',bots:'Bot trading AI',launchpool:'Launchpool',tradfi:'TradFi / RWA',referral:'Hadiah referral',earn:'Earn fleksibel',copy:'Copy trading',charity:'Donasi',futures:'Poin futures',alpha:'Alpha',ledger:'Riwayat buku besar',kyc:'Verifikasi identitas',security:'Pusat keamanan',proof:'Informasi cadangan',rwa:'Informasi RWA',certificates:'Sertifikat donasi',terms:'Perjanjian dan pengungkapan risiko',help:'Pusat bantuan',orders:'Order',history:'Riwayat',assets:'Aset',markets:'Pasar',trade:'Trading',back:'‹ Kembali',signIn:'Masuk / Daftar',details:'Detail akun',source:'Data pasar publik dan catatan akun',open:'Buka',saved:'Tersimpan',edit:'Edit pintasan'},
    es:{profile:'Centro personal',uid:'UID',account:'Cuenta',verified:'Cuenta de correo',vip:'Ventajas VIP',vipSub:'Niveles y ventajas de membresía',quick:'Acceso rápido',common:'Servicios comunes',about:'Acerca de APEX',version:'APEX DIGITAL',deposit:'Depositar',withdraw:'Retirar',convert:'Convertir',transfer:'Transferir',bots:'Bots de trading IA',launchpool:'Launchpool',tradfi:'TradFi / RWA',referral:'Recompensas por referidos',earn:'Earn flexible',copy:'Copy trading',charity:'Donaciones',futures:'Puntos de futuros',alpha:'Alpha',ledger:'Historial del libro mayor',kyc:'Verificación de identidad',security:'Centro de seguridad',proof:'Información de reservas',rwa:'Información RWA',certificates:'Certificados de donación',terms:'Acuerdo y divulgación de riesgos',help:'Centro de ayuda',orders:'Órdenes',history:'Historial',assets:'Activos',markets:'Mercados',trade:'Operar',back:'‹ Volver',signIn:'Iniciar sesión / Crear cuenta',details:'Detalles de cuenta',source:'Datos públicos del mercado y registros de cuenta',open:'Abrir',saved:'Guardado',edit:'Editar accesos'},
    ru:{profile:'Личный кабинет',uid:'UID',account:'Аккаунт',verified:'Почтовый аккаунт',vip:'Привилегии VIP',vipSub:'Уровни и преимущества',quick:'Быстрый доступ',common:'Общие сервисы',about:'О APEX',version:'APEX DIGITAL',deposit:'Пополнить',withdraw:'Вывести',convert:'Конвертация',transfer:'Перевод',bots:'Торговые боты ИИ',launchpool:'Launchpool',tradfi:'TradFi / RWA',referral:'Реферальные награды',earn:'Earn',copy:'Копитрейдинг',charity:'Пожертвования',futures:'Баллы фьючерсов',alpha:'Alpha',ledger:'История операций',kyc:'Проверка личности',security:'Центр безопасности',proof:'Информация о резервах',rwa:'Информация RWA',certificates:'Сертификаты пожертвований',terms:'Соглашение и раскрытие рисков',help:'Центр поддержки',orders:'Ордера',history:'История',assets:'Активы',markets:'Рынки',trade:'Торговля',back:'‹ Назад',signIn:'Войти / Регистрация',details:'Данные аккаунта',source:'Публичные рыночные данные и записи аккаунта',open:'Открыть',saved:'Сохранено',edit:'Изменить быстрый доступ'},
    ar:{profile:'المركز الشخصي',uid:'UID',account:'الحساب',verified:'حساب البريد الإلكتروني',vip:'مزايا VIP',vipSub:'مستويات العضوية والمزايا',quick:'الوصول السريع',common:'الخدمات العامة',about:'حول APEX',version:'APEX DIGITAL',deposit:'إيداع',withdraw:'سحب',convert:'تحويل العملات',transfer:'تحويل داخلي',bots:'روبوتات تداول AI',launchpool:'Launchpool',tradfi:'TradFi / RWA',referral:'مكافآت الإحالة',earn:'Earn',copy:'نسخ التداول',charity:'التبرعات',futures:'نقاط العقود الآجلة',alpha:'Alpha',ledger:'سجل الدفتر الكامل',kyc:'التحقق من الهوية',security:'مركز الأمان',proof:'معلومات الاحتياطي',rwa:'معلومات RWA',certificates:'شهادات التبرع',terms:'اتفاقية المستخدم والإفصاح عن المخاطر',help:'مركز المساعدة',orders:'الأوامر',history:'السجل',assets:'الأصول',markets:'الأسواق',trade:'التداول',back:'‹ رجوع',signIn:'تسجيل الدخول / إنشاء حساب',details:'تفاصيل الحساب',source:'بيانات السوق العامة وسجلات الحساب',open:'فتح',saved:'تم الحفظ',edit:'تعديل الاختصارات'}
  };
  const languages = ['en','zh-CN','zh-TW','es','fr','de','pt','ru','tr','ja','ko'];
  const quick = [['vip','◇'],['referral','♧'],['rewards','★'],['launchpool','✧'],['earn','◉'],['bots','▣'],['charity','♡'],['notifications','♢'],['preferences','⚙'],['language','文']];
  const common = [['kyc','♙'],['security','⌑'],['addressbook','⌖'],['ledger','▤'],['orders','▣'],['api','⌘'],['help','?'],['about','ⓘ'],['terms','≡'],['support','🎧'],['signout','↪']];
  const subpages = {
    deposit:['assets','history','help'], withdraw:['assets','history','security'], convert:['markets','trade','history'], transfer:['assets','history','security'], ledger:['orders','history','assets'],
    kyc:['security','account','help'], security:['account','help','terms'], proof:['rwa','security','about'], rwa:['markets','tradfi','proof'], certificates:['charity','ledger','about'],
    terms:['security','about','help'], about:['proof','terms','help'], launchpool:['tradfi','markets','vip'], tradfi:['markets','rwa','trade'], bots:['copy','trade','orders'],
    copy:['bots','orders','history'], charity:['certificates','ledger','about'], referral:['vip','account','history'], earn:['assets','history','vip'], vip:['referral','earn','account'],
    assets:['deposit','withdraw','convert','transfer','ledger','history'], account:['security','kyc','help'], orders:['trade','history','assets'], history:['orders','ledger','assets'],
    markets:['trade','tradfi','rwa'], trade:['markets','orders','history'], futures:['trade','orders','history'], alpha:['launchpool','markets','tradfi'], help:['security','terms','account'], rewards:['referral','vip','launchpool'], notifications:['preferences','help','account'], preferences:['language','security','help'], addressbook:['withdraw','security','assets'], api:['security','terms','help'], language:['preferences','help','account'], support:['help','terms','about'], signout:['account','security','help']
  };
  const icons = Object.fromEntries([...quick,...common]);
  let stack = [];
  let currentView = 'home';

  const lang = () => document.documentElement.lang || 'en';
  const t = key => (words[lang()] || words.en)[key] || words.en[key] || key;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const page = () => A.el('full-page');
  const content = () => A.el('full-content');
  const fullOpen = () => Boolean(page()?.classList.contains('open'));
  const user = () => A.state.session?.user || null;
  const displayName = () => A.state.account?.profile?.display_name || user()?.user_metadata?.display_name || user()?.email?.split('@')[0] || 'APEX Member';
  const balance = () => A.state.account?.balances?.reduce((sum,row) => sum + (row.asset === 'USDT' ? Number(row.available || 0) : 0), 0) ?? 0;

  function installStyles() {
    if (A.el('apex-account-navigation-css')) return;
    const style = document.createElement('style'); style.id='apex-account-navigation-css';
    style.textContent = `
      #full-page{z-index:30;background:#070d19;color:#edf3ff}#full-page .full-header{grid-template-columns:1fr 2fr 1fr;background:#0b1423;border-color:#1e2b40}#full-page .full-header strong{text-align:center}#full-page .full-content{max-width:760px;margin:0 auto;width:100%;padding:18px 16px max(35px,env(safe-area-inset-bottom));overflow-y:auto;overscroll-behavior:contain}
      .apex-account-profile{display:grid;gap:20px;padding-top:8px}.apex-profile-identity{width:100%;display:grid;grid-template-columns:68px minmax(0,1fr) 20px;align-items:center;gap:13px;border:0;background:transparent;color:inherit;text-align:left;padding:8px 0;cursor:pointer}.apex-profile-avatar{height:68px;width:68px;border-radius:50%;display:grid;place-items:center;background:linear-gradient(145deg,#38a2ff,#0b5db7);border:2px solid #65c4ff;font-size:25px;font-weight:800}.apex-profile-name{display:block;font-size:18px;font-weight:750;overflow-wrap:anywhere}.apex-profile-uid{display:block;margin-top:5px;color:#929bad;font-size:13px}.apex-profile-tags{display:flex;gap:7px;margin-top:7px}.apex-profile-tag{padding:3px 8px;border-radius:5px;background:#063d2e;color:#10b981;font-size:11px;font-weight:700}.apex-profile-chevron{font-size:28px;color:#91a0b6}
      .apex-vip-banner{min-height:110px;border:1px solid #79571b;border-radius:17px;padding:18px;background:linear-gradient(110deg,#3b2b0d,#28251f);display:flex;align-items:center;justify-content:space-between;gap:12px;color:#f5d492;text-align:left;cursor:pointer}.apex-vip-banner strong{display:block;font-size:20px;margin-bottom:8px}.apex-vip-banner span{font-size:13px;color:#fff0d3}.apex-vip-arrow{font-size:28px}.apex-profile-section{display:grid;gap:10px}.apex-profile-section h2{margin:0;font-size:18px}.apex-profile-section-heading{display:flex;align-items:center;justify-content:space-between}.apex-shortcut-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px}.apex-shortcut{min-height:76px;display:grid;align-content:center;justify-items:center;gap:7px;padding:7px 3px;border:1px solid transparent;border-radius:11px;background:transparent;color:#edf3ff;font:inherit;cursor:pointer;text-align:center}.apex-shortcut:hover{background:#0f182a;border-color:#1e2d4a}.apex-shortcut-icon{font-size:25px;line-height:1;color:#dce7f7}.apex-shortcut-label{font-size:12px;line-height:1.2;overflow-wrap:anywhere}.apex-profile-footer{border-top:1px solid #1e2d4a;margin:0 -16px;padding:16px;display:flex;justify-content:space-between;align-items:center;background:transparent;color:#e5eaf2;cursor:pointer;text-align:left;font:inherit}.apex-profile-footer small{color:#8794aa}.apex-nested-page{display:grid;gap:12px}.apex-nested-card{border:1px solid #1e2d4a;border-radius:14px;background:#0f182a;padding:16px}.apex-nested-card h2{margin:0 0 8px}.apex-nested-card p{color:#aab6c8;line-height:1.55}.apex-nested-links{display:grid;gap:8px;margin-top:12px}.apex-nested-link{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;padding:13px 11px;border:1px solid #1e2d4a;border-radius:10px;background:#142038;color:#e8edf5;text-align:left;font:inherit;cursor:pointer}.apex-nested-link span:last-child{color:#8898b0}.apex-mini-label{color:#8f9db2;font-size:12px}.apex-source-note{color:#8f9db2;font-size:12px}.apex-copy-button{border:1px solid #29415f;border-radius:6px;padding:3px 7px;background:#142038;color:#b9c9de;cursor:pointer}
      @media(max-width:520px){.apex-profile-identity{grid-template-columns:60px minmax(0,1fr) 18px;gap:11px}.apex-profile-avatar{width:60px;height:60px;font-size:23px}.apex-profile-name{font-size:16px}.apex-shortcut-grid{gap:4px}.apex-shortcut{min-height:68px}.apex-shortcut-icon{font-size:23px}.apex-shortcut-label{font-size:11px}}
    `;
    document.head.appendChild(style);
  }
  function syncLanguageOptions() {
    const select = A.el('language-switch'); if (!select) return;
    const names = {en:'English','zh-CN':'简体中文','zh-TW':'繁體中文',es:'Español',fr:'Français',de:'Deutsch',pt:'Português',ru:'Русский',tr:'Türkçe',ja:'日本語',ko:'한국어'};
    const selected = languages.includes(select.value) ? select.value : (localStorage.getItem('apex.ui.language') || 'en');
    select.replaceChildren(...languages.map(code => { const option=document.createElement('option');option.value=code;option.textContent=names[code];return option; }));
    select.value = languages.includes(selected) ? selected : 'en';
  }
  function show(title, html, key, push = true) {
    const panel = page(); if (!panel || !content()) return;
    if (push && fullOpen()) stack.push({key:panel.dataset.key || 'profile',title:A.el('full-title')?.textContent || t('profile'),html:content().innerHTML});
    else if (!fullOpen()) { currentView=document.querySelector('.view.active')?.dataset.view || 'home'; stack=[]; }
    A.el('full-title').textContent=title; content().innerHTML=html; panel.dataset.key=key; panel.classList.add('open'); panel.setAttribute('aria-hidden','false'); document.body.classList.add('apex-full-page-open'); panel.scrollTop=0; content().scrollTop=0;
    A.onFullPage?.(key); A.renderAdmin?.(A.state.account);
  }
  function tile([key,icon]) { return `<button type="button" class="apex-shortcut" data-profile-route="${key}" aria-label="${esc(t(key))}"><span class="apex-shortcut-icon" aria-hidden="true">${icon}</span><span class="apex-shortcut-label">${esc(t(key))}</span></button>`; }
  function profileMarkup() {
    const email=user()?.email || '';
    const initial=esc(String(displayName()).trim().charAt(0).toUpperCase() || 'A');
    const stats=`<section class="apex-nested-card"><div class="apex-profile-section-heading"><span><span class="apex-mini-label">${esc(t('assets'))} (USD)</span><br><strong>$${balance().toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})}</strong></span><span><span class="apex-mini-label">${esc(t('account'))}</span><br><strong>${email ? esc(email) : esc(t('signIn'))}</strong></span></div></section>`;
    return `<div class="apex-account-profile">
      <button type="button" class="apex-profile-identity" data-profile-route="account"><span class="apex-profile-avatar">${initial}</span><span><span class="apex-profile-name">${esc(displayName())}</span><span class="apex-profile-uid">${esc(t('uid'))}: ${esc(user()?.id || '—')} <button type="button" class="apex-copy-button" data-copy-uid="${esc(user()?.id || '')}">⧉</button></span><span class="apex-profile-tags"><span class="apex-profile-tag">${esc(t('verified'))}</span><span class="apex-profile-tag">VIP 0</span></span></span><span class="apex-profile-chevron">›</span></button>
      <button type="button" class="apex-vip-banner" data-profile-route="vip"><span><strong>${esc(t('vip'))}</strong><span>${esc(t('vipSub'))}</span></span><span class="apex-vip-arrow">›</span></button>
      ${stats}
      <section class="apex-profile-section"><div class="apex-profile-section-heading"><h2>${esc(t('quick'))}</h2><button type="button" class="button quiet" data-profile-route="edit">${esc(t('edit'))}</button></div><div class="apex-shortcut-grid">${quick.map(tile).join('')}</div></section>
      <section class="apex-profile-section"><h2>${esc(t('common'))}</h2><div class="apex-shortcut-grid">${common.map(tile).join('')}</div></section>
      <button type="button" class="apex-profile-footer" data-profile-route="about"><span>ⓘ &nbsp;${esc(t('about'))}</span><small>${esc(t('version'))} · v2.6.0 &nbsp; ›</small></button>
    </div>`;
  }
  function subPageMarkup(key) {
    const children=subpages[key] || ['account','assets','help'];
    const email=user()?.email || '';
    const copy={
      kyc:['Identity verification status','No identity verification has been submitted in this account view. Document upload and review are not enabled here. Contact support for the approved verification process.','Status: Not submitted'],
      security:['Account security','Use a unique password, protect your email inbox and keep authenticator codes private. Administrator MFA is separate from customer sign-in.','Security guidance'],
      addressbook:['Withdrawal address book','Saved withdrawal addresses are not connected to a customer address-book service yet. Do not store seed phrases or private keys here.','Address-book service: Not connected'],
      ledger:['Account ledger','This page displays account records returned by the APEX account service. It does not invent deposits, withdrawals or trades.','Records: '+((A.state.account?.ledger||[]).length)],
      orders:['Order history','Your order list is loaded from the authenticated account service. Public market quotes and TradingView charts are not APEX orders.','Orders: '+((A.state.account?.orders||[]).length)],
      api:['API key information','API key creation, permissions, rotation and revocation are not enabled in this customer interface. Never share API secrets or private keys with support.','API key management: Not enabled'],
      vip:['VIP fee schedule','VIP levels and fee discounts are informational only until an approved fee schedule is published in the account service. No discount is applied by this page.','Current display tier: VIP 0'],
      referral:['Referral program','Referral attribution, invite tracking and commission settlement are not connected. Do not treat this page as an earned commission statement.','Referral tracking: Not connected'],
      rewards:['Rewards center','Only rewards confirmed by the account service should be treated as payable. No sample or promotional balance is shown here.','Confirmed rewards: '+((A.state.account?.rewards||[]).length)],
      launchpool:['Launchpool information','This page provides general campaign information only. No staking, subscription, allocation or token distribution is performed here.','Campaign participation: Not enabled'],
      earn:['Flexible earn information','No yield product is currently connected to this interface. Rates, principal protection and payout schedules are not promised by this page.','Earn subscription: Not enabled'],
      bots:['AI strategies and copy trading','Strategy cards are educational descriptions. Automated trading, copy execution and performance guarantees are not connected.','Strategy execution: Not enabled'],
      charity:['Charity projects','Public donation totals and project information should be published only after they are reconciled with verified donation records. No donation balance is created here.','Donation processing: Not connected'],
      notifications:['Message notifications','Account notices and security alerts will appear here when the notification service is connected. This page does not create fake alerts.','Notifications: '+((A.state.account?.notifications||[]).length)],
      preferences:['Account preferences','Choose your interface language using the language selector. Other account preferences are not saved until a preferences service is connected.','Preference storage: Language selector only'],
      language:['Language settings','The language selector supports the same 11 locales as the main interface: English, Simplified Chinese, Traditional Chinese, Spanish, French, German, Portuguese, Russian, Turkish, Japanese and Korean.','11 interface locales'],
      help:['Help center','For account access, deposits, withdrawals and security questions, use the official support contact shown below. Never send passwords, verification codes, seed phrases or private keys.','Support guidance'],
      about:['About APEX','APEX interface for public market references and account services. Market data and TradingView charts are separate from customer order execution.','Product information'],
      terms:['Risk disclosure and user agreement','Digital assets and market references are volatile and may be delayed. RWA and listed securities shown here are references only, not APEX-issued or APEX-authorized securities. Deposits and withdrawals remain subject to manual administrator review; no automatic on-chain settlement is represented.','Read all terms before using account services'],
      support:['Customer support','Contact the APEX support account through Telegram. Support will never ask for your password, one-time code, recovery phrase or private key.','Telegram: @Apex11Carter'],
      signout:['Sign out','You can safely end the current authenticated session on this device.','Session control']
    };
    let [heading,description,status]=copy[key] || [t(key),t('source'),'Information'];
    let detail=`<p>${esc(description)}</p><p class="apex-mini-label">${esc(status)}</p>`;
    if (key==='account') detail=`<p>${esc(displayName())}</p><p>${esc(t('uid'))}: ${esc(user()?.id || '—')}</p><p>${esc(email || t('signIn'))}</p>`;
    if (key==='assets') detail=`<p><strong>${balance().toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})}</strong></p><p>${esc(t('assets'))}</p>`;
    if (key==='markets') detail=`<p>${esc(t('source'))}: Binance public spot and USD-M futures market data.</p>`;
    if (key==='signout') return `<div class="apex-nested-page"><section class="apex-nested-card"><h2>${esc(heading)}</h2>${detail}<button type="button" class="button danger full" data-profile-signout>Sign out</button></section></div>`;
    if (key==='language') detail += `<label class="apex-mini-label" for="language-switch">Interface language</label>`;
    if (key==='support') detail += `<p><a href="https://t.me/Apex11Carter" target="_blank" rel="noopener noreferrer">Open Telegram support</a></p>`;
    if (key==='orders') detail += `<div id="orders-list" class="apex-nested-links"></div>`;
    if (key==='ledger') detail += `<div id="requests-list" class="apex-nested-links"></div>`;
    const childLinks=children.map(child=>`<button type="button" class="apex-nested-link" data-profile-route="${child}"><span>${esc(t(child))}</span><span>›</span></button>`).join('');
    return `<div class="apex-nested-page"><section class="apex-nested-card"><h2>${esc(heading)}</h2>${detail}</section><section class="apex-nested-card"><strong>Related account pages</strong><div class="apex-nested-links">${childLinks}</div></section></div>`;
  }
  function route(key) {
    if (key==='profile') return show(t('profile'),profileMarkup(),'profile');
    if (key==='edit') return show(t('edit'),`<section class="apex-nested-card"><h2>${esc(t('edit'))}</h2><div class="apex-nested-links">${quick.map(([k])=>`<div class="apex-nested-link"><span>${esc(t(k))}</span><span>✓</span></div>`).join('')}</div></section>`,'edit');
    show(t(key),subPageMarkup(key),key);
  }
  function manualBack() {
    if (!fullOpen()) return;
    const previous=stack.pop();
    if (previous) { A.el('full-title').textContent=previous.title;content().innerHTML=previous.html;page().dataset.key=previous.key;page().scrollTop=0;A.onFullPage?.(previous.key);return; }
    page().classList.remove('open');page().setAttribute('aria-hidden','true');page().dataset.key='';document.body.classList.remove('apex-full-page-open');A.setTab?.(currentView || 'home');
  }
  function initialize() {
    installStyles(); syncLanguageOptions();
    const accountButton=A.el('account-button');
    accountButton?.addEventListener('click',event=>{event.preventDefault();event.stopImmediatePropagation();route('profile');},true);
    A.openPage=(key,html)=>{if(key==='profile')return route('profile');show(t(key),html || subPageMarkup(key),key);};
    A.backPage=manualBack; A.pageStack=stack;
    content()?.addEventListener('click',event=>{if(event.target.closest('[data-profile-signout]')){event.preventDefault();A.signOut?.();}});
    A.el('page-back')?.addEventListener('click',event=>{event.preventDefault();manualBack();},true);
    // These pages use the explicit in-app Back control; they do not push browser history entries.
    window.addEventListener('popstate',event=>{if(fullOpen()){event.stopImmediatePropagation();event.preventDefault();}},true);
    document.addEventListener('click',event=>{
      const copy=event.target.closest('[data-copy-uid]');
      if(copy){event.preventDefault();event.stopImmediatePropagation();const value=copy.dataset.copyUid;if(value&&navigator.clipboard?.writeText)navigator.clipboard.writeText(value).then(()=>A.notify(t('saved'))).catch(()=>A.notify(value));return;}
      const button=event.target.closest('[data-profile-route]');
      if(button){event.preventDefault();event.stopImmediatePropagation();route(button.dataset.profileRoute);return;}
    },true);
    A.el('language-switch')?.addEventListener('change',()=>{syncLanguageOptions();if(fullOpen()){const key=page().dataset.key;if(key==='profile')content().innerHTML=profileMarkup();else content().innerHTML=subPageMarkup(key);A.el('full-title').textContent=t(key);}});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initialize,{once:true});else initialize();
})();
