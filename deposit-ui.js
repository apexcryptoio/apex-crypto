(() => {
  const A = window.APEX;
  const addresses = {
    USDT: {
      TRC20: 'TX1gaNH7h9qxdxTGfXkLz5bsHRW1PJxTaU',
      ERC20: '0xf40f194A4e8e8583846B6D7f17691b97698891fb',
      BEP20: '0xf40f194A4e8e8583846B6D7f17691b97698891fb'
    },
    ETH: { ERC20: '0xf40f194A4e8e8583846B6D7f17691b97698891fb' },
    USDC: {
      ERC20: '0xf40f194A4e8e8583846B6D7f17691b97698891fb',
      BEP20: '0xf40f194A4e8e8583846B6D7f17691b97698891fb'
    },
    BTC: { BTC: '1Q5V5eW7jY592d3E7G8E14qH89kG3y2N7R' }
  };
  const networkLabels = { TRC20: 'TRON · TRC20', ERC20: 'Ethereum · ERC20', BEP20: 'BNB Smart Chain · BEP20', BTC: 'Bitcoin' };
  function renderAddress() {
    const asset = A.el('deposit-asset')?.value || 'USDT', networkSelect = A.el('deposit-network');
    if (!networkSelect) return;
    const choices = Object.keys(addresses[asset] || {});
    networkSelect.innerHTML = choices.map(network => `<option value="${network}">${networkLabels[network] || network}</option>`).join('');
    const network = networkSelect.value, address = addresses[asset]?.[network] || '';
    A.el('deposit-address').textContent = address || 'Address unavailable';
    const qr = A.el('deposit-qr');
    if (qr) {
      qr.alt = `${asset} ${network} deposit address QR code`;
      qr.src = address ? `https://api.qrserver.com/v1/create-qr-code/?size=176x176&data=${encodeURIComponent(address)}` : '';
    }
    A.el('copy-deposit-address').disabled = !address;
  }
  async function copyAddress() {
    const address = A.el('deposit-address')?.textContent || '';
    if (!address || address === 'Address unavailable') return;
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(address);
      else {
        const field = document.createElement('textarea'); field.value = address; field.style.position = 'absolute'; field.style.opacity = '0';
        document.body.appendChild(field); field.select(); const ok = document.execCommand('copy'); field.remove();
        if (!ok) throw new Error('Copy is not supported by this browser');
      }
      A.notify('Deposit address copied');
    } catch (error) { A.notify(error.message || 'Copy failed'); }
  }
  document.addEventListener('DOMContentLoaded', () => {
    A.el('deposit-asset')?.addEventListener('change', renderAddress);
    A.el('deposit-network')?.addEventListener('change', renderAddress);
    A.el('copy-deposit-address')?.addEventListener('click', copyAddress);
    renderAddress();
  });
})();