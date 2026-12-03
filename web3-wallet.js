(() => {
  const A = window.APEX;
  A.onFullPage = key => {
    if (key !== 'dex') return;
    A.el('full-content').innerHTML = `<section class="panel wallet-warning"><p class="eyebrow">SELF-CUSTODY SAFETY</p><h2>Web3 wallet is not enabled</h2><p>This site does not currently generate seed phrases, derive addresses, sign transactions, or custody wallet keys. Do not enter a recovery phrase on this page.</p><p class="fine-print">A production wallet requires independently audited key generation, secure signing and chain-specific verification; a mock wallet would put funds at risk.</p></section>`;
  };
})();
