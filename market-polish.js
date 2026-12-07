(() => {
  'use strict';
  const tokenPattern = /\b(?:BTC|ETH|SOL|BNB|XRP|DOGE|ADA|AVAX|LINK|DOT|TON|TRX|LTC|BCH|SUI|NEAR|APT|UNI|ICP|ETC|FIL|ARB|OP|INJ|TIA|SEI|ATOM|AAVE|MKR|PEPE|SHIB|WIF|FET|RENDER|JUP|POL|XLM|HBAR|VET|ALGO|NVDA|TSLA|AAPL|MSFT|AMZN|GOOGL|META|AMD|TSM|COIN|MSTR|SPY|QQQ|DIA|IWM|XAU|XAG)(?:\/(?:USDT|USD|BTC|ETH))?\b/g;
  function protectSymbols() {
    const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
    const nodes=[];
    while(walker.nextNode())nodes.push(walker.currentNode);
    nodes.forEach(node=>{
      const parent=node.parentElement;
      if(!parent||parent.closest('script,style,textarea,input,[translate="no"],.notranslate'))return;
      const value=node.nodeValue||'';
      tokenPattern.lastIndex=0;
      if(!tokenPattern.test(value))return;
      tokenPattern.lastIndex=0;
      const fragment=document.createDocumentFragment();
      let last=0,match;
      while((match=tokenPattern.exec(value))){
        if(match.index>last)fragment.appendChild(document.createTextNode(value.slice(last,match.index)));
        const token=document.createElement('span');
        token.className='notranslate';token.setAttribute('translate','no');token.textContent=match[0];
        fragment.appendChild(token);last=match.index+match[0].length;
      }
      if(last<value.length)fragment.appendChild(document.createTextNode(value.slice(last)));
      node.replaceWith(fragment);
    });
    document.querySelectorAll('option').forEach(option=>{
      const value=option.textContent.trim();
      if(/^(?:BTC|ETH|SOL|BNB|XRP|DOGE|ADA|AVAX|LINK|DOT|TON|TRX|LTC|BCH|SUI|NEAR|APT|UNI|ICP|ETC|FIL|ARB|OP|INJ|TIA|SEI|ATOM|AAVE|MKR|PEPE|SHIB|WIF|FET|RENDER|JUP|POL|XLM|HBAR|VET|ALGO|NVDA|TSLA|AAPL|MSFT|AMZN|GOOGL|META|AMD|TSM|COIN|MSTR|SPY|QQQ|DIA|IWM)(?:\/(?:USDT|USD))?$/.test(value)){
        option.classList.add('notranslate');option.setAttribute('translate','no');
      }
    });
  }
  let running=false;
  const observer=new MutationObserver(()=>{if(running)return;running=true;protectSymbols();running=false;});
  protectSymbols();
  observer.observe(document.body,{subtree:true,childList:true,characterData:true});
})();