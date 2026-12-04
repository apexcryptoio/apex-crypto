(() => {
  const A = window.APEX;
  if (!A) return;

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
    // Versions 3-L and 4-L cover byte-mode crypto addresses up to 78 bytes.
    if (!bytes.length || bytes.length > 78) throw new Error('Address is too long for the offline QR code.');
    const version = bytes.length <= 53 ? 3 : 4;
    const dataCount = version === 3 ? 55 : 80;
    const eccCount = version === 3 ? 15 : 20;
    const bits = [];
    const append = (number, count) => { for (let i = count - 1; i >= 0; i--) bits.push((number >>> i) & 1); };
    append(0x4, 4); append(bytes.length, 8);
    bytes.forEach(byte => append(byte, 8));
    const dataCapacity = dataCount * 8;
    for (let i = 0; i < Math.min(4, dataCapacity - bits.length); i++) bits.push(0);
    while (bits.length % 8) bits.push(0);
    const data = [];
    for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((n, bit) => (n << 1) | bit, 0));
    for (let pad = 0; data.length < dataCount; pad++) data.push(pad % 2 ? 0x11 : 0xec);

    let generator = [1], root = 1;
    for (let i = 0; i < eccCount; i++) {
      const next = Array(generator.length + 1).fill(0);
      generator.forEach((coefficient, index) => { next[index] ^= coefficient; next[index + 1] ^= gfMultiply(coefficient, root); });
      generator = next; root = gfMultiply(root, 2);
    }
    const remainder = Array(eccCount).fill(0);
    for (const byte of data) {
      const factor = byte ^ remainder.shift(); remainder.push(0);
      for (let i = 0; i < eccCount; i++) remainder[i] ^= gfMultiply(generator[i + 1], factor);
    }
    return { version, codewords: [...data, ...remainder] };
  }
  function makeQrSvg(value) {
    const qr = qrCodewords(value);
    const size = qr.version === 3 ? 29 : 33;
    const matrix = Array.from({ length: size }, () => Array(size).fill(false));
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
    const alignmentCenter = size - 7;
    for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) set(alignmentCenter + r, alignmentCenter + c, Math.max(Math.abs(r), Math.abs(c)) !== 1);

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

    const allBits = qr.codewords.flatMap(byte => Array.from({ length: 8 }, (_, i) => (byte >>> (7 - i)) & 1));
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
    const canvasSize = size + 8;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${canvasSize} ${canvasSize}" role="img" aria-label="Offline QR code" shape-rendering="crispEdges"><rect width="${canvasSize}" height="${canvasSize}" fill="#fff"/><path d="${path.join('')}" fill="#070d19"/></svg>`;
  }
  function validAddress(address, network) {
    if (!address || /\s/.test(address)) return false;
    if (['ERC20','BEP20'].includes(network)) return /^0x[a-f0-9]{40}$/i.test(address);
    if (network === 'TRC20') return /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(address);
    if (network === 'BTC') return /^(bc1[ac-hj-np-z02-9]{11,71}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/i.test(address);
    if (network === 'SOL') return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address);
    return /^[1-9A-HJ-NP-Za-km-z]{25,50}$/.test(address);
  }
  const addressCache = new Map();
  const networkCache = new Map();
  let lastResolvedAddress = '';
  function databaseNetwork(network) { return network === 'BTC' ? 'Bitcoin' : network; }
  function displayNetwork(network) { return network === 'BTC' ? 'Bitcoin (BTC)' : network; }
  let renderSequence = 0;
  async function syncNetworkOptions(asset) {
    const selector = A.el('deposit-network');
    if (!selector) return [];
    const key = String(asset || '').trim().toUpperCase();
    const cached = networkCache.get(key);
    let networks;
    if (cached && cached.expiresAt > Date.now()) {
      networks = cached.networks;
    } else {
      const endpoint = new URL(A.SUPABASE_URL + '/rest/v1/deposit_addresses');
      endpoint.searchParams.set('select', 'network,address');
      endpoint.searchParams.set('asset', 'eq.' + key);
      endpoint.searchParams.set('active', 'eq.true');
      endpoint.searchParams.set('order', 'network.asc');
      const response = await fetch(endpoint.toString(), {
        headers: { apikey: A.SUPABASE_KEY, Authorization: 'Bearer ' + A.SUPABASE_KEY, Accept: 'application/json' },
        cache: 'no-store',
        signal: AbortSignal.timeout(10000)
      });
      if (!response.ok) throw new Error('Could not load enabled deposit networks (' + response.status + ').');
      const rows = await response.json();
      networks = [...new Set((Array.isArray(rows) ? rows : [])
        .map(row => {
          const raw = String(row.network || '').trim();
          return raw.toUpperCase() === 'BITCOIN' ? 'BTC' : raw.toUpperCase();
        })
        .filter(network => ['TRC20','ERC20','BEP20','BTC','SOL'].includes(network))
        .filter(network => (Array.isArray(rows) ? rows : []).some(row => {
          const raw = String(row.network || '').trim().toUpperCase();
          const normalized = raw === 'BITCOIN' ? 'BTC' : raw;
          return normalized === network && validAddress(String(row.address || '').trim(), network);
        }))];
      networkCache.set(key, { networks, expiresAt: Date.now() + 30000 });
    }
    const previous = selector.value;
    selector.replaceChildren();
    if (!networks.length) {
      const option = document.createElement('option');
      option.value = '';
      option.textContent = labels() ? '暂无可用网络' : 'No active network';
      selector.appendChild(option);
      selector.disabled = true;
      selector.value = '';
      return [];
    }
    networks.forEach(network => {
      const option = document.createElement('option');
      option.value = network;
      option.textContent = displayNetwork(network);
      selector.appendChild(option);
    });
    selector.disabled = false;
    selector.value = networks.includes(previous) ? previous : networks[0];
    return networks;
  }
  async function currentAddress() {
    const network = A.el('deposit-network')?.value?.trim().toUpperCase() || '';
    const asset = A.el('deposit-asset')?.value?.trim().toUpperCase() || '';
    if (!network || !asset) return { address: '', network, asset };
    const key = asset + ':' + network;
    const cached = addressCache.get(key);
    if (cached && cached.expiresAt > Date.now()) return { address: cached.address, network, asset };
    const endpoint = new URL(A.SUPABASE_URL + '/rest/v1/deposit_addresses');
    endpoint.searchParams.set('select', 'asset,network,address');
    endpoint.searchParams.set('asset', 'eq.' + asset);
    endpoint.searchParams.set('network', 'eq.' + databaseNetwork(network));
    endpoint.searchParams.set('active', 'eq.true');
    endpoint.searchParams.set('limit', '1');
    const response = await fetch(endpoint.toString(), {
      method: 'GET',
      headers: { apikey: A.SUPABASE_KEY, Authorization: 'Bearer ' + A.SUPABASE_KEY, Accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) {
      const detail = await response.json().catch(() => ({}));
      throw new Error(detail.message || detail.msg || 'Deposit address lookup failed (' + response.status + ')');
    }
    const rows = await response.json();
    const row = Array.isArray(rows) ? rows.find(item =>
      String(item.asset || '').trim().toUpperCase() === asset &&
      String(item.network || '').trim().toUpperCase() === databaseNetwork(network).toUpperCase() &&
      item.active !== false
    ) : null;
    const address = String(row?.address || '').trim();
    addressCache.set(key, { address, expiresAt: Date.now() + 30000 });
    return { address, network, asset };
  }
  async function renderQr() {
    const sequence = ++renderSequence;
    const image = A.el('deposit-qr');
    const holder = image?.parentElement;
    if (!holder) return;
    let target = holder.querySelector('#deposit-qr-offline');
    if (!target) { target = document.createElement('div'); target.id = 'deposit-qr-offline'; image.insertAdjacentElement('afterend', target); }
    image.hidden = true; image.removeAttribute('src');
    target.replaceChildren(); target.hidden = false;
    target.style.cssText = 'display:grid;place-items:center;width:100%;min-height:54px;padding:10px;background:#101d30;border-radius:8px;color:#a9bad1;font-size:12px;line-height:1.5;text-align:center';
    target.textContent = labels() ? '正在从安全配置表读取地址…' : 'Loading the configured deposit address…';
    const addressNode = A.el('deposit-address'), copy = A.el('copy-deposit-address'), submit = A.el('deposit-request');
    lastResolvedAddress = '';
    if (addressNode) addressNode.textContent = labels() ? '正在读取地址…' : 'Loading address…';
    if (copy) copy.disabled = true;
    if (submit) { submit.dataset.depositReady = 'false'; submit.disabled = true; }
    let result;
    try {
      await syncNetworkOptions(A.el('deposit-asset')?.value || '');
      if (sequence !== renderSequence) return;
      result = await currentAddress();
    }
    catch (error) {
      if (sequence !== renderSequence) return;
      if (addressNode) addressNode.textContent = labels() ? '地址读取失败' : 'Address lookup failed';
      target.textContent = labels() ? '无法读取收款地址，请联系管理员检查 Supabase 配置。' : 'Unable to load the deposit address. Please contact the administrator.';
      console.warn('Supabase deposit address lookup failed', error);
      return;
    }
    if (sequence !== renderSequence) return;
    const { address, network, asset } = result;
    if (!validAddress(address, network)) {
      if (addressNode) addressNode.textContent = labels() ? '收款地址暂不可用' : 'Deposit address unavailable';
      target.textContent = labels() ? '此币种与网络尚无启用的收款地址，请联系管理员配置。' : 'No active address is configured for this asset and network. Please contact the administrator.';
      return;
    }
    lastResolvedAddress = address;
    if (addressNode) addressNode.textContent = address;
    try {
      target.style.cssText = 'width:176px;height:176px;background:#fff;padding:6px;border-radius:8px;display:block';
      target.innerHTML = makeQrSvg(address);
      target.hidden = false;
    } catch (error) {
      target.replaceChildren();
      target.style.cssText = 'display:grid;place-items:center;width:100%;min-height:54px;padding:10px;background:#101d30;border-radius:8px;color:#a9bad1;font-size:12px;text-align:center';
      target.textContent = labels() ? '此地址无法生成二维码，请联系支持人员核验。' : 'Could not encode this address. Please contact support to verify it.';
      console.warn('Offline deposit QR generation failed', error);
    }
    if (copy) copy.disabled = false;
    if (submit) { submit.dataset.depositReady = 'true'; submit.disabled = false; }
    target.setAttribute('data-network', network);
    target.setAttribute('data-asset', asset);
  }
  function install() {
    renderQr();
    for (const id of ['deposit-network', 'deposit-asset']) A.el(id)?.addEventListener('change', renderQr);
    A.el('copy-deposit-address')?.addEventListener('click', event => {
      event.preventDefault();
      if (lastResolvedAddress) copyText(lastResolvedAddress, labels() ? '地址已复制' : 'Address copied');
    });
    document.addEventListener('apex:deposit-address-updated', () => { addressCache.clear(); renderQr(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install, { once: true }); else install();
})();
