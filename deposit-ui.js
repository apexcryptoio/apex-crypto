(() => {
  const A=window.APEX;
  function renderAddress(){
    const address=A.el('deposit-address'),qr=A.el('deposit-qr'),copy=A.el('copy-deposit-address'),submit=A.el('deposit-request');
    if(address) address.textContent='Deposit address not available';
    if(qr){qr.removeAttribute('src');qr.alt='Deposit QR code unavailable';qr.hidden=true;}
    if(copy) copy.disabled=true;
    if(submit) submit.disabled=true;
    const note=A.el('deposit-address-note');
    if(note) note.textContent='Deposits are currently disabled. The operator must first verify custody, ownership and the exact asset/network address. Do not transfer funds to an unverified address.';
  }
  document.addEventListener('DOMContentLoaded',renderAddress);
})();