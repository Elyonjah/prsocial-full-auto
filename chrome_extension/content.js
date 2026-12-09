chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type === 'READ_PR_SOCIAL_PAGE') {
    const text = (document.querySelector('main')?.innerText || document.body.innerText || '').slice(0, 12000);
    const links = [...document.querySelectorAll('main a[href], a[href]')].map(a => ({text:(a.innerText||'').trim(),url:a.href})).filter(x=>x.text||x.url).slice(0,80);
    sendResponse({title:document.title,url:location.href,text,links});
    return true;
  }
  if (msg?.type === 'RUN_PR_AUTO_STEP') {
    const findByText = (tag, texts) => [...document.querySelectorAll(tag)].find(el => texts.some(t => (el.innerText||'').toLowerCase().includes(t.toLowerCase())));
    const verifier = findByText('button', ['Vérifier', 'Confirmer']);
    if (verifier && verifier.offsetParent !== null) {
      verifier.click();
      sendResponse({action: 'clicked_verifier'});
      return true;
    }
    const commencer = findByText('button', ['Commencer']);
    if (commencer && commencer.offsetParent !== null) {
      commencer.click();
      sendResponse({action: 'clicked_commencer'});
      return true;
    }
    const task = findByText('div, span, a', ['Abonnement sur Instagram', "J'aime sur Instagram", 'Commentaire sur Instagram']);
    if (task) {
      task.click();
      sendResponse({action: 'selected_task'});
      return true;
    }
    sendResponse({action: 'idle'});
    return true;
  }
});
