(() => {
  const locales = {
    en: {name:'English',home:'Home',markets:'Markets',trade:'Trade',rwa:'RWA & AI',assets:'Assets',overview:'Overview',market_news:'Announcements',rewards:'VIP & Referral',explore:'Explore',exchange:'Exchange',buy:'Buy Crypto',earn:'Earn',finance:'Finance',web3:'Web3',company:'Company',spot:'Spot',perpetual:'Perpetual',allMarkets:'All markets',topMovers:'Top movers',deposit:'Deposit',withdraw:'Withdraw',convert:'Convert',orders:'Orders',history:'History',earnProducts:'Earn products',vipBenefits:'VIP & benefits',referral:'Referral program',bots:'Trading bots',copyTrading:'Copy trading',launchpool:'Launchpool',about:'About APEX',proof:'Proof of reserves',security:'Security',support:'Support center',account:'Account',available:'Available in this interface',notAvailable:'This feature is not connected to the exchange backend yet. No funds or orders can be processed from this page.',goMarkets:'Open markets',goAssets:'Open assets',goTrade:'Open trading',back:'Back',language:'Language'},
    'zh-CN': {name:'简体中文',home:'首页',markets:'行情',trade:'交易',rwa:'RWA 与 AI',assets:'资产',overview:'总览',market_news:'公告',rewards:'VIP 与推荐',explore:'探索',exchange:'交易所',buy:'买入',earn:'理财',finance:'金融服务',web3:'Web3',company:'关于我们',spot:'现货',perpetual:'永续合约',allMarkets:'全部行情',topMovers:'涨跌榜',deposit:'充值',withdraw:'提现',convert:'闪兑',orders:'订单',history:'记录',earnProducts:'理财产品',vipBenefits:'VIP 与权益',referral:'推荐计划',bots:'交易机器人',copyTrading:'跟单交易',launchpool:'新币活动',about:'关于 APEX',proof:'储备金信息',security:'安全中心',support:'帮助中心',account:'账户',available:'当前界面可查看',notAvailable:'该功能尚未连接交易后端，本页面不会处理资金或提交订单。',goMarkets:'查看行情',goAssets:'打开资产',goTrade:'打开交易',back:'返回',language:'语言'},
    'zh-TW': {name:'繁體中文',home:'首頁',markets:'行情',trade:'交易',rwa:'RWA 與 AI',assets:'資產',overview:'總覽',market_news:'公告',rewards:'VIP 與推薦',explore:'探索',exchange:'交易所',buy:'買幣',earn:'理財',finance:'金融服務',web3:'Web3',company:'關於我們',spot:'現貨',perpetual:'永續合約',allMarkets:'全部行情',topMovers:'漲跌榜',deposit:'充值',withdraw:'提現',convert:'閃兌',orders:'訂單',history:'記錄',earnProducts:'理財產品',vipBenefits:'VIP 與權益',referral:'推薦計畫',bots:'交易機器人',copyTrading:'跟單交易',launchpool:'新幣活動',about:'關於 APEX',proof:'儲備金資訊',security:'安全中心',support:'幫助中心',account:'帳戶',available:'目前介面可查看',notAvailable:'此功能尚未連接交易後端，本頁面不會處理資金或提交訂單。',goMarkets:'查看行情',goAssets:'開啟資產',goTrade:'開啟交易',back:'返回',language:'語言'},
    es: {name:'Español',home:'Inicio',markets:'Mercados',trade:'Operar',rwa:'RWA e IA',assets:'Activos',overview:'Resumen',market_news:'Anuncios',rewards:'VIP y referidos',explore:'Explorar',exchange:'Exchange',buy:'Comprar cripto',earn:'Ganancias',finance:'Finanzas',web3:'Web3',company:'Empresa',spot:'Spot',perpetual:'Perpetuos',allMarkets:'Todos los mercados',topMovers:'Mayores movimientos',deposit:'Depositar',withdraw:'Retirar',convert:'Convertir',orders:'Órdenes',history:'Historial',earnProducts:'Productos de rendimiento',vipBenefits:'VIP y ventajas',referral:'Programa de referidos',bots:'Bots de trading',copyTrading:'Copy trading',launchpool:'Launchpool',about:'Acerca de APEX',proof:'Prueba de reservas',security:'Seguridad',support:'Centro de ayuda',account:'Cuenta',available:'Disponible en esta interfaz',notAvailable:'Esta función aún no está conectada al backend del exchange. Esta página no procesa fondos ni órdenes.',goMarkets:'Ver mercados',goAssets:'Abrir activos',goTrade:'Abrir trading',back:'Volver',language:'Idioma'},
    fr: {name:'Français',home:'Accueil',markets:'Marchés',trade:'Trader',rwa:'RWA et IA',assets:'Actifs',overview:'Aperçu',market_news:'Annonces',rewards:'VIP et parrainage',explore:'Explorer',exchange:'Exchange',buy:'Acheter des cryptos',earn:'Rendement',finance:'Finance',web3:'Web3',company:'Entreprise',spot:'Spot',perpetual:'Perpétuels',allMarkets:'Tous les marchés',topMovers:'Meilleures variations',deposit:'Déposer',withdraw:'Retirer',convert:'Convertir',orders:'Ordres',history:'Historique',earnProducts:'Produits de rendement',vipBenefits:'VIP et avantages',referral:'Parrainage',bots:'Bots de trading',copyTrading:'Copy trading',launchpool:'Launchpool',about:'À propos d’APEX',proof:'Preuve de réserves',security:'Sécurité',support:'Centre d’assistance',account:'Compte',available:'Disponible dans cette interface',notAvailable:'Cette fonction n’est pas encore reliée au backend de l’exchange. Aucun fonds ni ordre ne peut être traité ici.',goMarkets:'Voir les marchés',goAssets:'Ouvrir les actifs',goTrade:'Ouvrir le trading',back:'Retour',language:'Langue'},
    de: {name:'Deutsch',home:'Startseite',markets:'Märkte',trade:'Handeln',rwa:'RWA & KI',assets:'Vermögen',overview:'Übersicht',market_news:'Mitteilungen',rewards:'VIP & Empfehlungen',explore:'Entdecken',exchange:'Börse',buy:'Krypto kaufen',earn:'Verdienen',finance:'Finanzen',web3:'Web3',company:'Unternehmen',spot:'Spot',perpetual:'Perpetuals',allMarkets:'Alle Märkte',topMovers:'Größte Bewegungen',deposit:'Einzahlen',withdraw:'Auszahlen',convert:'Konvertieren',orders:'Aufträge',history:'Verlauf',earnProducts:'Ertragsprodukte',vipBenefits:'VIP & Vorteile',referral:'Empfehlungsprogramm',bots:'Trading-Bots',copyTrading:'Copy-Trading',launchpool:'Launchpool',about:'Über APEX',proof:'Reserve-Nachweis',security:'Sicherheit',support:'Supportcenter',account:'Konto',available:'In dieser Oberfläche verfügbar',notAvailable:'Diese Funktion ist noch nicht mit dem Exchange-Backend verbunden. Auf dieser Seite werden keine Gelder oder Aufträge verarbeitet.',goMarkets:'Märkte öffnen',goAssets:'Vermögen öffnen',goTrade:'Trading öffnen',back:'Zurück',language:'Sprache'},
    pt: {name:'Português',home:'Início',markets:'Mercados',trade:'Negociar',rwa:'RWA e IA',assets:'Ativos',overview:'Visão geral',market_news:'Avisos',rewards:'VIP e indicações',explore:'Explorar',exchange:'Exchange',buy:'Comprar cripto',earn:'Rendimentos',finance:'Finanças',web3:'Web3',company:'Empresa',spot:'Spot',perpetual:'Perpétuos',allMarkets:'Todos os mercados',topMovers:'Maiores variações',deposit:'Depositar',withdraw:'Sacar',convert:'Converter',orders:'Ordens',history:'Histórico',earnProducts:'Produtos de rendimento',vipBenefits:'VIP e benefícios',referral:'Programa de indicação',bots:'Bots de negociação',copyTrading:'Copy trading',launchpool:'Launchpool',about:'Sobre a APEX',proof:'Prova de reservas',security:'Segurança',support:'Central de suporte',account:'Conta',available:'Disponível nesta interface',notAvailable:'Este recurso ainda não está conectado ao backend da exchange. Esta página não processa fundos nem ordens.',goMarkets:'Ver mercados',goAssets:'Abrir ativos',goTrade:'Abrir negociação',back:'Voltar',language:'Idioma'},
    ru: {name:'Русский',home:'Главная',markets:'Рынки',trade:'Торговля',rwa:'RWA и ИИ',assets:'Активы',overview:'Обзор',market_news:'Объявления',rewards:'VIP и рефералы',explore:'Обзор',exchange:'Биржа',buy:'Купить криптовалюту',earn:'Доходность',finance:'Финансы',web3:'Web3',company:'Компания',spot:'Спот',perpetual:'Бессрочные',allMarkets:'Все рынки',topMovers:'Лидеры движения',deposit:'Пополнить',withdraw:'Вывести',convert:'Конвертация',orders:'Ордера',history:'История',earnProducts:'Продукты доходности',vipBenefits:'VIP и преимущества',referral:'Реферальная программа',bots:'Торговые боты',copyTrading:'Копитрейдинг',launchpool:'Launchpool',about:'О APEX',proof:'Подтверждение резервов',security:'Безопасность',support:'Центр поддержки',account:'Аккаунт',available:'Доступно в этом интерфейсе',notAvailable:'Функция пока не подключена к серверной части биржи. Эта страница не обрабатывает средства и ордера.',goMarkets:'Открыть рынки',goAssets:'Открыть активы',goTrade:'Открыть торговлю',back:'Назад',language:'Язык'},
    tr: {name:'Türkçe',home:'Ana Sayfa',markets:'Piyasalar',trade:'İşlem',rwa:'RWA ve Yapay Zekâ',assets:'Varlıklar',overview:'Genel Bakış',market_news:'Duyurular',rewards:'VIP ve Referans',explore:'Keşfet',exchange:'Borsa',buy:'Kripto Al',earn:'Kazanç',finance:'Finans',web3:'Web3',company:'Şirket',spot:'Spot',perpetual:'Sürekli',allMarkets:'Tüm piyasalar',topMovers:'En çok değişenler',deposit:'Yatır',withdraw:'Çek',convert:'Dönüştür',orders:'Emirler',history:'Geçmiş',earnProducts:'Kazanç ürünleri',vipBenefits:'VIP ve avantajlar',referral:'Referans programı',bots:'İşlem botları',copyTrading:'Copy trading',launchpool:'Launchpool',about:'APEX Hakkında',proof:'Rezerv kanıtı',security:'Güvenlik',support:'Destek merkezi',account:'Hesap',available:'Bu arayüzde kullanılabilir',notAvailable:'Bu özellik henüz borsa arka ucuna bağlı değil. Bu sayfadan fon veya emir işlenmez.',goMarkets:'Piyasaları aç',goAssets:'Varlıkları aç',goTrade:'İşlemi aç',back:'Geri',language:'Dil'},
    ja: {name:'日本語',home:'ホーム',markets:'マーケット',trade:'取引',rwa:'RWA・AI',assets:'資産',overview:'概要',market_news:'お知らせ',rewards:'VIP・紹介',explore:'メニュー',exchange:'取引所',buy:'暗号資産を購入',earn:'運用',finance:'金融',web3:'Web3',company:'会社情報',spot:'現物',perpetual:'無期限',allMarkets:'すべての市場',topMovers:'値上がり・値下がり',deposit:'入金',withdraw:'出金',convert:'交換',orders:'注文',history:'履歴',earnProducts:'運用商品',vipBenefits:'VIP特典',referral:'紹介プログラム',bots:'取引ボット',copyTrading:'コピートレード',launchpool:'ローンチプール',about:'APEXについて',proof:'準備金証明',security:'セキュリティ',support:'サポート',account:'アカウント',available:'この画面で利用可能',notAvailable:'この機能は取引所のバックエンドに未接続です。この画面では資金や注文を処理しません。',goMarkets:'市場を見る',goAssets:'資産を開く',goTrade:'取引画面を開く',back:'戻る',language:'言語'},
    ko: {name:'한국어',home:'홈',markets:'마켓',trade:'거래',rwa:'RWA 및 AI',assets:'자산',overview:'개요',market_news:'공지사항',rewards:'VIP 및 추천',explore:'둘러보기',exchange:'거래소',buy:'암호화폐 구매',earn:'수익',finance:'금융',web3:'Web3',company:'회사',spot:'현물',perpetual:'무기한',allMarkets:'전체 마켓',topMovers:'상승·하락 순위',deposit:'입금',withdraw:'출금',convert:'전환',orders:'주문',history:'내역',earnProducts:'수익 상품',vipBenefits:'VIP 혜택',referral:'추천 프로그램',bots:'거래 봇',copyTrading:'카피 트레이딩',launchpool:'런치풀',about:'APEX 소개',proof:'준비금 증명',security:'보안',support:'고객 지원',account:'계정',available:'이 인터페이스에서 확인 가능',notAvailable:'이 기능은 아직 거래소 백엔드에 연결되지 않았습니다. 이 페이지에서는 자금이나 주문을 처리하지 않습니다.',goMarkets:'마켓 열기',goAssets:'자산 열기',goTrade:'거래 열기',back:'뒤로',language:'언어'}
  };
  const tree = {
    exchange: {items:[['spot','markets'],['perpetual','trade'],['orders','trade'],['history','assets']]},
    buy: {items:[['buy','assets'],['deposit','assets'],['convert','trade']]},
    earn: {items:[['earnProducts','assets'],['vipBenefits','home'],['launchpool','home']]},
    finance: {items:[['referral','home'],['copyTrading','home'],['bots','rwa']]},
    web3: {items:[['rwa','rwa'],['security','assets'],['proof','assets']]},
    company: {items:[['about','about'],['support','support'],['account','assets']]}
  };
  const ids = ['en','zh-CN','zh-TW','es','fr','de','pt','ru','tr','ja','ko'];
  let current = 'en';
  const t = key => locales[current]?.[key] || locales.en[key] || key;
  function apply(lang) {
    current = locales[lang] ? lang : 'en';
    document.documentElement.lang = current;
    document.querySelectorAll('[data-i18n]').forEach(node => {
      const value = locales[current][node.dataset.i18n] || locales.en[node.dataset.i18n];
      if (!value) return;
      // Keep form controls inside translated labels; replacing label.textContent
      // would remove the actual select/input and silently break the form.
      if (node.querySelector('input,select,textarea,button')) {
        const textNode = Array.from(node.childNodes).find(child => child.nodeType === Node.TEXT_NODE);
        if (textNode) textNode.textContent = value + ' ';
        else node.insertBefore(document.createTextNode(value + ' '), node.firstChild);
      } else {
        node.textContent = value;
      }
    });
    const selector = document.getElementById('language-switch');
    if (selector) {
      selector.setAttribute('aria-label', t('language'));
      if (selector.options.length !== ids.length || !selector.querySelector('[data-apex-locale]')) {
        selector.replaceChildren(...ids.map(code => { const option = document.createElement('option'); option.value = code; option.textContent = locales[code].name; option.dataset.apexLocale = 'true'; return option; }));
      }
      selector.value = current;
    }
    try { localStorage.setItem('apex.ui.language', current); } catch {}
    window.APEX?.renderAuth?.();
    window.APEX?.updatePortfolioValue?.();
    if (window.APEX?.authMode) window.APEX.setAuthMode(window.APEX.authMode);
    renderNavigation();
  }
  function ensureNavigation() {
    if (document.getElementById('apex-exchange-nav')) return;
    const style = document.createElement('style');
    style.textContent = `#apex-exchange-nav{position:relative;z-index:4;background:#091322;border-bottom:1px solid #1a2b44;padding:0 14px;color:#eaf1ff}#apex-exchange-nav .apex-nav-primary{display:flex;gap:8px;overflow:auto;scrollbar-width:none;max-width:1180px;margin:auto}#apex-exchange-nav button{font:inherit;color:inherit;cursor:pointer}#apex-exchange-nav .apex-nav-primary button{white-space:nowrap;padding:13px 12px;border:0;border-bottom:2px solid transparent;background:none;color:#9aaac0;font-weight:650}#apex-exchange-nav .apex-nav-primary button.active{color:#fff;border-bottom-color:#39b9f3}#apex-exchange-nav .apex-nav-secondary{display:flex;gap:8px;overflow:auto;padding:10px 0;max-width:1180px;margin:auto}#apex-exchange-nav .apex-nav-secondary button{white-space:nowrap;border:1px solid #203653;border-radius:9px;padding:8px 11px;background:#101d31;color:#c5d2e5}#apex-exchange-nav .apex-nav-secondary button.active{border-color:#2b7ce0;color:#7dcfff}#apex-exchange-nav .apex-nav-tertiary{max-width:1180px;margin:0 auto 10px;padding:10px 12px;background:#0e192b;border:1px solid #1d304a;border-radius:12px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}#apex-exchange-nav .apex-nav-tertiary button{min-height:44px;text-align:left;border:1px solid #1b2c44;border-radius:9px;padding:9px;background:#111e33;color:#dce7f7}#apex-exchange-nav .apex-nav-tertiary button:hover,#apex-exchange-nav button:focus-visible{outline:2px solid #39b9f3;outline-offset:2px}#apex-exchange-nav [hidden]{display:none!important}@media(max-width:600px){#apex-exchange-nav{padding:0 8px}#apex-exchange-nav .apex-nav-primary{gap:0}#apex-exchange-nav .apex-nav-primary button{padding:12px 10px;font-size:13px}#apex-exchange-nav .apex-nav-secondary{padding:8px 2px}#apex-exchange-nav .apex-nav-tertiary{grid-template-columns:repeat(2,minmax(0,1fr))}}`;
    document.head.appendChild(style);
    const nav = document.createElement('nav');
    nav.id = 'apex-exchange-nav'; nav.setAttribute('aria-label','Exchange navigation');
    nav.innerHTML = '<div class="apex-nav-primary" role="tablist"></div><div class="apex-nav-secondary"></div><div class="apex-nav-tertiary" hidden></div>';
    document.querySelector('.topbar')?.after(nav);
    if (!document.getElementById('apex-nav-detail-style')) {
      const detailStyle = document.createElement('style'); detailStyle.id='apex-nav-detail-style';
      detailStyle.textContent = '#full-page .apex-nav-detail{max-width:680px;margin:18px auto;padding:18px;border:1px solid #203653;border-radius:16px;background:#101b2e;color:#edf3ff;line-height:1.65}#full-page .apex-nav-detail p{color:#a7b6cc}#full-page .apex-nav-detail .apex-detail-cta{display:flex;flex-wrap:wrap;gap:10px;margin-top:18px}#full-page .apex-nav-detail button{border:1px solid #2b67d1;border-radius:9px;padding:10px 13px;background:#1d6ff2;color:white;font-weight:700}';
      document.head.appendChild(detailStyle);
    }
  }
  let selectedPrimary = 'exchange';
  let selectedSecondary = 0;
  function renderNavigation() {
    if (!document.querySelector('.topbar')) return;
    ensureNavigation();
    const nav = document.getElementById('apex-exchange-nav');
    const primary = nav.querySelector('.apex-nav-primary');
    const secondary = nav.querySelector('.apex-nav-secondary');
    const tertiary = nav.querySelector('.apex-nav-tertiary');
    primary.innerHTML = Object.keys(tree).map(key => `<button type="button" role="tab" aria-selected="${selectedPrimary===key}" class="${selectedPrimary===key?'active':''}" data-primary="${key}">${escapeHTML(t(key))}</button>`).join('');
    const items = tree[selectedPrimary].items;
    selectedSecondary = Math.min(selectedSecondary, items.length - 1);
    secondary.innerHTML = items.map(([label],index) => `<button type="button" class="${index===selectedSecondary?'active':''}" aria-expanded="${index===selectedSecondary}" data-secondary="${index}">${escapeHTML(t(label))} <span aria-hidden="true">⌄</span></button>`).join('');
    const [label,target] = items[selectedSecondary];
    const children = getThirdLevel(label);
    tertiary.hidden = false;
    tertiary.innerHTML = children.map(item => `<button type="button" data-tertiary="${item.key}" data-target="${item.target}">${escapeHTML(t(item.key))}<small style="display:block;color:#8092ad;margin-top:3px">${escapeHTML(t('available'))}</small></button>`).join('');
    primary.querySelectorAll('[data-primary]').forEach(button => button.addEventListener('click', () => { selectedPrimary=button.dataset.primary;selectedSecondary=0;renderNavigation(); }));
    secondary.querySelectorAll('[data-secondary]').forEach(button => button.addEventListener('click', () => { selectedSecondary=Number(button.dataset.secondary);renderNavigation(); }));
    tertiary.querySelectorAll('[data-tertiary]').forEach(button => button.addEventListener('click', () => navigate(button.dataset.tertiary, button.dataset.target)));
  }
  function getThirdLevel(label) {
    const map = {
      spot:[{key:'allMarkets',target:'markets'},{key:'topMovers',target:'markets'},{key:'trade',target:'trade'}],
      perpetual:[{key:'perpetual',target:'trade'},{key:'orders',target:'trade'},{key:'history',target:'assets'}],
      orders:[{key:'orders',target:'trade'},{key:'history',target:'assets'},{key:'account',target:'assets'}],
      history:[{key:'history',target:'assets'},{key:'orders',target:'trade'},{key:'account',target:'assets'}],
      buy:[{key:'deposit',target:'assets'},{key:'convert',target:'trade'},{key:'markets',target:'markets'}],
      deposit:[{key:'deposit',target:'assets'},{key:'history',target:'assets'},{key:'support',target:'support'}],
      convert:[{key:'convert',target:'trade'},{key:'spot',target:'markets'},{key:'history',target:'assets'}],
      earnProducts:[{key:'earnProducts',target:'earnProducts'},{key:'vipBenefits',target:'home'},{key:'account',target:'assets'}],
      vipBenefits:[{key:'vipBenefits',target:'home'},{key:'referral',target:'home'},{key:'account',target:'assets'}],
      launchpool:[{key:'launchpool',target:'launchpool'},{key:'markets',target:'markets'},{key:'security',target:'security'}],
      referral:[{key:'referral',target:'home'},{key:'vipBenefits',target:'home'},{key:'account',target:'assets'}],
      copyTrading:[{key:'copyTrading',target:'copyTrading'},{key:'bots',target:'bots'},{key:'security',target:'security'}],
      bots:[{key:'bots',target:'bots'},{key:'copyTrading',target:'copyTrading'},{key:'markets',target:'markets'}],
      rwa:[{key:'rwa',target:'rwa'},{key:'markets',target:'markets'},{key:'security',target:'security'}],
      security:[{key:'security',target:'security'},{key:'proof',target:'proof'},{key:'support',target:'support'}],
      proof:[{key:'proof',target:'proof'},{key:'security',target:'security'},{key:'about',target:'about'}],
      about:[{key:'about',target:'about'},{key:'proof',target:'proof'},{key:'support',target:'support'}],
      support:[{key:'support',target:'support'},{key:'security',target:'security'},{key:'account',target:'assets'}],
      account:[{key:'account',target:'assets'},{key:'deposit',target:'assets'},{key:'history',target:'assets'}]
    };
    return map[label] || [{key:label,target:'home'},{key:'account',target:'assets'},{key:'support',target:'support'}];
  }
  function escapeHTML(value) { return String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char])); }
  function navigate(key,target) {
    if (['markets','trade','assets','rwa','home'].includes(target)) {
      window.APEX?.setTab?.(target);
      history.replaceState(null,'',`#${target}`);
      document.querySelector(`[data-tab="${target}"]`)?.classList.add('selected');
      return;
    }
    const title = t(key);
    const actions = `<div class="apex-detail-cta"><button type="button" data-go="markets">${escapeHTML(t('goMarkets'))}</button><button type="button" data-go="assets">${escapeHTML(t('goAssets'))}</button></div>`;
    const content = `<section class="apex-nav-detail"><p class="eyebrow">APEX DIGITAL</p><h2>${escapeHTML(title)}</h2><p>${escapeHTML(t('notAvailable'))}</p><p><strong>${escapeHTML(t('available'))}:</strong> ${escapeHTML(t(key))}</p>${actions}</section>`;
    if (window.APEX?.openPage) window.APEX.openPage(`nav-${key}`,content);
    else { window.APEX?.setTab?.('assets'); }
    document.querySelectorAll('[data-go]').forEach(button => button.addEventListener('click', () => { const destination=button.dataset.go;window.APEX?.backPage?.();window.APEX?.setTab?.(destination);history.replaceState(null,'',`#${destination}`); }));
  }
  window.APEX_I18N = {apply, dict:locales, locales:Object.keys(locales)};
  document.addEventListener('DOMContentLoaded', () => {
    const selector = document.getElementById('language-switch');
    let saved = 'en'; try { saved = localStorage.getItem('apex.ui.language') || 'en'; } catch {}
    apply(saved);
    selector?.addEventListener('change', () => apply(selector.value));
    renderNavigation();
    document.addEventListener('click', event => {
      const jump = event.target.closest('[data-tab-jump]');
      if (jump) document.querySelector(`[data-tab="${jump.dataset.tabJump}"]`)?.click();
      const sub = event.target.closest('[data-home-panel]');
      if (sub) document.querySelectorAll('[data-home-panel]').forEach(button => button.classList.toggle('active', button===sub));
    });
  });
})();
