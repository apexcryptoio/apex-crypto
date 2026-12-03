(() => {
  const A=window.APEX;
  function renderAddress(){
    const address=A.el('deposit-address'),qr=A.el('deposit-qr'),copy=A.el('copy-deposit-address'),submit=A.el('deposit-request');
    if(address) address.textContent='Deposit address pending custody verification';
    if(qr){qr.removeAttribute('src');qr.alt='No deposit QR code is available until the custody address is verified';qr.hidden=true;}
    if(copy) copy.disabled=true;
    if(submit) submit.disabled=true;
    const note=A.el('deposit-address-note');
    if(note) note.textContent='Deposits are not currently enabled. A verified, asset-specific address and network confirmation are required before transfers can be accepted.';
  }
  document.addEventListener('DOMContentLoaded',renderAddress);
})();