(() => {
  const A = window.APEX;
  if (!A) return;

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[data-apex-fix="${src}"]`);
      if (existing) { existing.addEventListener('load', resolve, { once: true }); if (existing.dataset.loaded === 'true') resolve(); return; }
      const script = document.createElement('script');
      script.src = src;
      script.async = false;
      script.dataset.apexFix = src;
      script.addEventListener('load', () => { script.dataset.loaded = 'true'; resolve(); }, { once: true });
      script.addEventListener('error', () => reject(new Error(`Could not load ${src}`)), { once: true });
      document.head.appendChild(script);
    });
  }
  // The account renderer must run after the existing Supabase admin panel has
  // registered its profile hook: it can then render the full profile after the
  // admin review card instead of replacing that card or being replaced by it.
  loadScript('./supabase-workflows.js?v=20261203-2')
    .then(() => loadScript('./account-center.js?v=20261203-3'))
    .catch(error => console.error('APEX front-end enhancements:', error));

  const labels = () => document.documentElement.lang.startsWith('zh');
  const copyText = (value, message) => {
    if (!value) return;
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(value).then(() => A.notify?.(message)).catch(() => A.notify?.(value));
    else A.notify?.(value);
  };
  const bytesFor = value => Array.from(new TextEncoder().encode(value));
  const gfMultiply = (a, b) => {
    let product = 0;
    for (let i = 0; i < 8; i++) {
      if (b & 1) product ^= a;
      const high = a & 0x80;
      a = (a << 1) & 0xff;
      if (high) a ^= 0x1d;
      b >>>= 1;
    }
    return product;
  };
  function qrCodewords(value) {
    const bytes = bytesFor(value);
    // QR version 3-L holds 53 byte-mode payload bytes (55 data + 15 ECC).
    if (!bytes.length || bytes.length > 53) throw new Error('Address is too long for the offline QR code.');
    const bits = [];
    const append = (number, count) => { for (let i = count - 1; i >= 0; i--) bits.push((number >>> i) & 1); };
    append(0x4, 4); append(bytes.length, 8);
    bytes.forEach(byte => append(byte, 8));
    const dataCapacity = 55 * 8;
    for (let i = 0; i < Math.min(4, dataCapacity - bits.length); i++) bits.push(0);
    while (bits.length % 8) bits.push(0);
    const data = [];
    for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((n, bit) => (n << 1) | bit, 0));
    for (let pad = 0; data.length < 55; pad++) data.push(pad % 2 ? 0x11 : 0xec);

    let generator = [1], root = 1;
    for (let i = 0; i < 15; i++) {
      const next = Array(generator.length + 1).fill(0);
      generator.forEach((coefficient, index) => { next[index] ^= coefficient; next[index + 1] ^= gfMultiply(coefficient, root); });
      generator = next; root = gfMultiply(root, 2);
    }
    const remainder = Array(15).fill(0);
    for (const byte of data) {
      const factor = byte ^ remainder.shift(); remainder.push(0);
      for (let i = 0; i < 15; i++) remainder[i] ^= gfMultiply(generator[i + 1], factor);
    }
    return [...data, ...remainder];
  }
  function makeQrSvg(value) {
    const size = 29, matrix = Array.from({ length: size }, () => Array(size).fill(false));
    const reserved = Array.from({ length: size }, () => Array(size).fill(false));
    const set = (row, col, dark, reserve = true) => {
      if (row < 0 || col < 0 || row >= size || col >= size) return;
      matrix[row][col] = Boolean(dark);
      if (reserve) reserved[row][col] = true;
    };
    const finder = (top, left) => {
      for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) {
        const inside = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        const dark = inside && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
        set(top + r, left + c, dark);
      }
    };
    finder(0, 0); finder(0, size - 7); finder(size - 7, 0);
    for (let i = 8; i < size - 8; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) set(22 + r, 22 + c, Math.max(Math.abs(r), Math.abs(c)) !== 1);

    const format = (0x08 << 10); // Level L, mask pattern 0.
    let rem = format;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ (((rem >>> 9) & 1) * 0x537);
    const formatBits = (format | rem) ^ 0x5412;
    const bit = i => ((formatBits >>> i) & 1) !== 0;
    for (let i = 0; i <= 5; i++) set(i, 8, bit(i));
    set(7, 8, bit(6)); set(8, 8, bit(7)); set(8, 7, bit(8));
    for (let i = 9; i < 15; i++) set(8, 14 - i, bit(i));
    for (let i = 0; i < 8; i++) set(8, size - 1 - i, bit(i));
    for (let i = 8; i < 15; i++) set(size - 15 + i, 8, bit(i));
    set(size - 8, 8, true);

    const allBits = qrCodewords(value).flatMap(byte => Array.from({ length: 8 }, (_, i) => (byte >>> (7 - i)) & 1));
    let bitIndex = 0, upward = true;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right--;
      for (let step = 0; step < size; step++) {
        const row = upward ? size - 1 - step : step;
        for (let offset = 0; offset < 2; offset++) {
          const col = right - offset;
          if (reserved[row][col]) continue;
          const raw = bitIndex < allBits.length ? allBits[bitIndex++] : 0;
          set(row, col, (raw ^ ((row + col) % 2 === 0 ? 1 : 0)) !== 0);
        }
      }
      upward = !upward;
    }
    const path = [];
    for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (matrix[r][c]) path.push(`M${c + 4} ${r + 4}h1v1h-1z`);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 37 37" role="img" aria-label="Offline QR code" shape-rendering="crispEdges"><rect width="37" height="37" fill="#fff"/><path d="${path.join('')}" fill="#070d19"/></svg>`;
  }
  function validAddress(address, network) {
    if (!address || /\s/.test(address)) return false;
    if (['ERC20','BEP20'].includes(network)) return /^0x[a-f0-9]{40}$/i.test(address);
    if (network === 'TRC20') return /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(address);
    if (network === 'BTC') return /^(bc1[ac-hj-np-z02-9]{11,71}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/i.test(address);
    if (network === 'SOL') return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address);
    return /^[1-9A-HJ-NP-Za-km-z]{25,50}$/.test(address);
  }
  function currentAddress() {
    const network = A.el('deposit-network')?.value?.trim().toUpperCase() || '';
    const asset = A.el('deposit-asset')?.value?.trim().toUpperCase() || '';
    const selectOption = A.el('deposit-network')?.selectedOptions?.[0];
    const configured = window.APEX_DEPOSIT_ADDRESSES?.[network]?.[asset]
      || window.APEX_DEPOSIT_ADDRESSES?.[network]
      || A.DEPOSIT_ADDRESSES?.[network]?.[asset]
      || A.DEPOSIT_ADDRESSES?.[network]
      || selectOption?.dataset?.address
      || A.el('deposit-address')?.dataset?.address
      || '';
    return { address: String(configured).trim(), network, asset };
  }
  function renderQr() {
    const image = A.el('deposit-qr');
    const holder = image?.parentElement;
    if (!holder) return;
    let target = holder.querySelector('#deposit-qr-offline');
    if (!target) { target = document.createElement('div'); target.id = 'deposit-qr-offline'; target.style.cssText = 'width:176px;height:176px;background:#fff;padding:6px;border-radius:8px'; image.insertAdjacentElement('afterend', target); }
    image.hidden = true; image.removeAttribute('src');
    const { address, network, asset } = currentAddress();
    const addressNode = A.el('deposit-address');
    const copy = A.el('copy-deposit-address');
    const addressIsValid = validAddress(address, network);
    if (addressNode && addressIsValid) addressNode.textContent = address;
    if (!addressIsValid) {
      target.replaceChildren(); target.hidden = true;
      if (copy) copy.disabled = true;
      return;
    }
    try { target.innerHTML = makeQrSvg(address); target.hidden = false; }
    catch (error) { target.replaceChildren(); target.hidden = true; console.warn('Offline deposit QR generation failed', error); }
    if (copy) copy.disabled = false;
    target.setAttribute('data-network', network);
    target.setAttribute('data-asset', asset);
  }
  function install() {
    renderQr();
    for (const id of ['deposit-network', 'deposit-asset']) A.el(id)?.addEventListener('change', renderQr);
    A.el('copy-deposit-address')?.addEventListener('click', event => { event.preventDefault(); const { address } = currentAddress(); if (validAddress(address, currentAddress().network)) copyText(address, labels() ? '地址已复制' : 'Address copied'); });
    const card = A.el('deposit-address')?.closest('.deposit-address-card');
    if (card) new MutationObserver(renderQr).observe(card, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-address'] });
    document.addEventListener('apex:deposit-address-updated', renderQr);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install, { once: true }); else install();
})();
