(() => {
  const A=window.APEX;
  function renderAddress(){
    const address=A.el('deposit-address'),qr=A.el('deposit-qr'),copy=A.el('copy-deposit-address'),submit=A.el('deposit-request');
    if(address) address.textContent=document.documentElement.lang==='zh-CN'?'充值地址暂不可用':'Deposit address unavailable';
    if(qr){qr.removeAttribute('src');qr.alt='Deposit QR code unavailable';qr.hidden=true;}
    if(copy) copy.disabled=true;
    if(submit) submit.disabled=true;
    const note=A.el('deposit-address-note');
    if(note) note.textContent=document.documentElement.lang==='zh-CN'?'充值功能暂未开放。运营方必须先核实托管关系、地址归属及币种/网络匹配。请勿向未经核验的地址转账。':'Deposits are currently disabled. The operator must first verify custody, ownership and the exact asset/network address. Do not transfer funds to an unverified address.';
  }
  document.addEventListener('DOMContentLoaded',renderAddress);
})();