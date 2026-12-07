(() => {
  const A = window.APEX;
  if (!A) return;
  const labels = () => {
    const root = A.el('full-content');
    const selectors = [A.el('language-switch'), root?.querySelector('#apex-center-language')].filter(Boolean);
    selectors.forEach(select => {
      const current = select.value || localStorage.getItem('apex.ui.language') || 'en';
      select.innerHTML = '<option value="en">English</option><option value="zh-CN">简体中文</option><option value="zh-TW">繁體中文</option><option value="ja">日本語</option><option value="ko">한국어</option><option value="vi">Tiếng Việt</option><option value="th">ไทย</option><option value="id">Bahasa Indonesia</option><option value="es">Español</option><option value="ru">Русский</option><option value="ar">العربية</option>';
      select.value = current;
    });
  };
  document.addEventListener('change', event => {
    if (event.target.id !== 'language-switch' && event.target.id !== 'apex-center-language') return;
    const code = event.target.value;
    localStorage.setItem('apex.ui.language', code);
    A.APEX_I18N?.apply?.(code);
    labels();
    A.updateDepositCopy?.();
    A.renderAccountCenter?.();
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', labels, { once: true }); else labels();
})();
