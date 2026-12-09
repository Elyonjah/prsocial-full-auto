chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type !== 'IG_DO_ACTION') return;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  (async () => {
    if (msg.action === 'follow') {
      const btn = [...document.querySelectorAll('button')].find(b => ['suivre', 'follow'].includes((b.innerText||'').trim().toLowerCase()));
      if (btn) { btn.click(); sendResponse({ok: true, detail: 'Follow clicked'}); return; }
    }
    if (msg.action === 'like') {
      const svg = document.querySelector("svg[aria-label='J’aime'], svg[aria-label='Like']");
      if (svg) { svg.closest('button, div[role="button"]')?.click(); sendResponse({ok: true, detail: 'Like clicked'}); return; }
    }
    if (msg.action === 'comment') {
      const ta = document.querySelector('textarea');
      if (ta) {
        ta.focus();
        document.execCommand('insertText', false, msg.comment || 'Superbe ! 🔥');
        await sleep(800);
        const postBtn = [...document.querySelectorAll('div[role="button"], button')].find(b => ['publier', 'post'].includes((b.innerText||'').trim().toLowerCase()));
        if (postBtn) postBtn.click();
        sendResponse({ok: true, detail: 'Comment posted'});
        return;
      }
    }
    sendResponse({ok: false, detail: 'Element tsy hita'});
  })();
  return true;
});
