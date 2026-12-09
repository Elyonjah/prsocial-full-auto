const $=id=>document.getElementById(id);let extracted=null;
chrome.storage.local.get(['server','token'],x=>{$('server').value=x.server||'http://localhost:7860';$('token').value=x.token||''});

async function sendToActiveTab(payload){
  let [tab]=await chrome.tabs.query({active:true,currentWindow:true});
  if(!tab) return;
  try{
    let res=await chrome.tabs.sendMessage(tab.id,payload);
    $('msg').textContent='Valiny: '+JSON.stringify(res);
  }catch(e){
    $('msg').textContent='Avereno refresh aloha ilay pejy dia andramo indray.';
  }
}

$('igFollow').onclick=()=>sendToActiveTab({type:'IG_DO_ACTION',action:'follow'});
$('igLike').onclick=()=>sendToActiveTab({type:'IG_DO_ACTION',action:'like'});
$('igComment').onclick=()=>sendToActiveTab({type:'IG_DO_ACTION',action:'comment',comment:'Superbe contenu ! 🔥'});
$('prStep').onclick=()=>sendToActiveTab({type:'RUN_PR_AUTO_STEP'});

$('read').onclick=async()=>{
  chrome.storage.local.set({server:$('server').value.trim(),token:$('token').value});
  let [tab]=await chrome.tabs.query({active:true,currentWindow:true});
  if(!tab?.url?.startsWith('https://pr.social/')){$('msg').textContent='Sokafy aloha ny pejy PR.SOCIAL.';return}
  try{
    extracted=await chrome.tabs.sendMessage(tab.id,{type:'READ_PR_SOCIAL_PAGE'});
    $('msg').textContent='Voavaky: '+extracted.title+'\n'+extracted.text.slice(0,350);
  }catch(e){$('msg').textContent='Avereno refresh ilay pejy PR.SOCIAL dia andramo indray.'}
};

$('send').onclick=async()=>{
  if(!extracted){$('msg').textContent='Vakio aloha ny mission.';return}
  let server=$('server').value.trim().replace(/\/$/,'');
  let token=$('token').value.trim();
  let d={title:extracted.title,network:'PR.SOCIAL',url:extracted.url,details:extracted.text+'\n\nLINKS:\n'+extracted.links.map(x=>x.text+' '+x.url).join('\n')};
  try{
    let r=await fetch(server+'/api/missions',{method:'POST',headers:{'Content-Type':'application/json','X-Extension-Token':token},body:JSON.stringify(d)});
    let j=await r.json();
    $('msg').textContent=r.ok?'Voatahiry tao amin’ny Dashboard! ID: '+j.id:(j.error||'Tsy nahomby');
  }catch(e){$('msg').textContent='Tsy tafandray amin’ny serveur. Jereo ny URL.'}
};
