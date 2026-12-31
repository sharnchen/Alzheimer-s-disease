'use strict';
const $=id=>document.getElementById(id),K='alz.research.1',local=location.hostname==='127.0.0.1'&&location.port==='8776';
let state=Research.fresh(), token='',expiry=0,info=null,busy=false,limit=12,notice='',retry=0;
const dbUrl='https://alzheimer-research-api.liesharn.workers.dev/state';
let version='';
async function read(){
 const res=await fetch(dbUrl,{cache:'no-store'});
 if(!res.ok)throw Error('讀取 D1 失敗 HTTP '+res.status);
 const snapshot=await res.json();version=snapshot.version;return snapshot.state;
}
async function save(){
 const res=await fetch(dbUrl,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+reviewToken},body:JSON.stringify({version,state})});
 const result=await res.json();
 if(!res.ok){state=await read();throw Error(result.error||'D1 寫入失敗')}
 version=result.version;
}
async function importLegacy(){
 const raw=localStorage.getItem(K);if(!raw)return;
 const old=JSON.parse(raw);
 const papers=new Map(state.papers.map(p=>[p.id,p]));
 for(const p of old.papers){
   const existing=papers.get(p.id);
   if(!existing){state.papers.push(p);papers.set(p.id,p);continue}
   if(!existing.reviewed && p.reviewed)Object.assign(existing,{reviewed:true,track:p.track});
   if(!existing.evidence && p.evidence)existing.evidence=p.evidence;
 }
 const events=[...state.events,...old.events];state.events=[...new Map(events.map(e=>[JSON.stringify([e.at,e.msg]),e])).values()].sort((a,b)=>b.at-a.at).slice(0,40);
 if(version==='initial'){state.paused=!!old.paused;state.next=old.next||0;state.last=old.last||0}
 state.updated=Math.max(old.updated||0,state.updated||0);
 await save();if(localStorage.getItem(K)===raw)localStorage.removeItem(K);
}
let reviewDelay = 0, reviewFailures = 0, reviewMessage = '';
function comparison(){
 if(location.hash!=='#/report')return;
 const scan=state.backgroundScan;
 $('backgroundScan').textContent=scan?'最近背景檢索 '+new Date(scan.at).toLocaleString()+' · '+scan.source+' · 命中 '+scan.hits+' 筆，本次讀取 '+scan.fetched+' 筆，新增 '+scan.added+' 篇。':'等待首筆背景檢索紀錄。';
 const select=$('compareTrack');
 if(select.options.length===1)for(const track of Research.tracks)select.add(new Option(track,track));
 select.onchange=comparison;
 const rows=state.papers.filter(p=>p.evidence&&(!select.value||p.track===select.value)).map(p=>{
   const row=document.createElement('tr'),link=document.createElement('a');
   link.href='https://pubmed.ncbi.nlm.nih.gov/'+p.id+'/';link.textContent=p.title+'（'+p.year+'）';row.insertCell().append(link);
   for(const value of [p.evidence.category,[...new Set([p.endpoint,...(p.signals||[])].filter(Boolean))].join('、')||'尚未擷取',p.evidence.quote||'缺少可引用原句'])row.insertCell().textContent=value;
   return row;
 });$('comparison').replaceChildren(...rows);
}
function render(){ comparison(); $('reviewLogin').hidden=local||reviewSignedIn();if(local&&state.colabStatus&&!token)$('cloud').textContent=state.colabStatus;const done=state.papers.filter(p=>p.reviewed);
 const counts = Research.reviewCounts(state);
 $('reviewStatus').textContent = '已複核 '+counts.done+' 篇 · 證據不足 '+counts.insufficient+' 篇 · 等待複核 '+counts.pending+' 篇。'+(local?'線上研究站可自動複核。':reviewMessage);
 if(location.hash==='#/review'){
   const articles=state.papers.filter(p=>p.evidence).map(p=>{
     const item=document.createElement('article'), link=document.createElement('a');
     link.textContent=p.title; link.href='https://pubmed.ncbi.nlm.nih.gov/'+p.id+'/';
     const note=document.createElement('p');note.textContent=[p.evidence.provider||'來源檢查',p.evidence.category,p.evidence.note].join(' · ');
     item.append(link,note);
     if(p.evidence.quote){const quote=document.createElement('blockquote');quote.textContent=p.evidence.quote;item.append(quote)}
     return item;
   });
   $('reviewResults').replaceChildren(...articles);
 }
 $('total').textContent=state.papers.length;$('done').textContent=done.length;$('pending').textContent=state.papers.length-done.length;$('bar').max=state.papers.length||1;$('bar').value=done.length;$('pause').textContent=state.paused?'繼續研究':'暫停研究';$('network').textContent=navigator.onLine?'網路已連線':'離線模式';$('mode').textContent=local?'本機背景執行器':'Cloudflare D1 共用研究資料庫';$('welcome').textContent=(state.paused?'研究已暫停。':'自動研究中。')+(state.updated?'最近紀錄 '+new Date(state.updated).toLocaleString():'已載入初始臨床試驗文獻。');$('topics').replaceChildren(...Research.tracks.map(t=>{const a=document.createElement('article');a.textContent=t+'　'+done.filter(p=>p.track===t).length+' 篇';return a}));$('msg').textContent=notice||state.events[0]?.msg||'等待第一批處理';$('report').textContent=Research.report(state);
 let q=$('filter').value.trim().toLowerCase(),rows=state.papers.filter(p=>[p.id,p.title,p.track].join(' ').toLowerCase().includes(q));$('papers').replaceChildren(...rows.slice(0,limit).map(p=>{const a=document.createElement('article'),link=document.createElement('a'),small=document.createElement('small');link.textContent=p.title;link.href='https://pubmed.ncbi.nlm.nih.gov/'+p.id+'/';link.target='_blank';link.rel='noopener noreferrer';small.textContent=[p.year,'PMID '+p.id,p.track||'待分類',p.endpoint,p.duration,...(p.signals||[])].filter(Boolean).join(' · ');a.append(link,small);if(p.evidence){const e=document.createElement('p');e.textContent=Research.reviewLine(p);a.append(e)}return a}));if(!rows.length)$('papers').textContent='沒有符合的文獻';$('more').hidden=rows.length<=limit}
async function api(action,body){let r=await fetch('/api/'+action,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body&&JSON.stringify(body),cache:'no-store'});if(!r.ok)throw Error('本機服務 HTTP '+r.status);return r.json()}
async function work(force=false,flip=false){
 if(local){if(flip||force)await api('control',flip?{toggle:true}:{scan:true});state=await api('state');render();return}
 if(busy)return;busy=true;
 const run=async()=>{state=await read();if(!reviewSignedIn()){if(localStorage.getItem(K))reviewMessage='此裝置有舊進度，請登入一次以匯入 D1';if(flip||force)notice='請登入研究管理帳號以更新 D1';return}await importLegacy();if(Research.addTcmScope(state))await save();if(flip){state.paused=!state.paused;await save()}if(state.paused)return;
 const batch=state.papers.filter(p=>!p.reviewed).slice(0,25);
 if(batch.length){let rows,runner='本機 CPU';const rt=localStorage.getItem('alz.runtime');if(token&&expiry>Date.now()&&info?.names.includes(rt)){try{rows=await Colab.classify(token,rt,batch);runner='Colab'}catch(e){notice='Colab：'+e.message+'，本次改用本機。'}}rows??=batch.map(Research.analyze);const map=new Map(rows.map(p=>[p.id,p]));state.papers=state.papers.map(p=>map.get(p.id)||p);Research.log(state,runner+' 完成 '+batch.length+' 篇題名分類');await save();render()}
 if(navigator.onLine&&(force)){try{await Research.collect(state);notice=''}catch(e){retry=Date.now()+300000;Research.log(state,'檢索等待重試：'+e.message)}await save()}};
 try{if(navigator.locks)await navigator.locks.request(K,run);else await run()}finally{busy=false;render()}}
async function nextReview(){
 if(!reviewSignedIn() || local || !navigator.onLine || Date.now()<reviewDelay || !navigator.locks)return;
 await navigator.locks.request(K+'.gemini',{ifAvailable:true},async lock=>{
   if(!lock || Date.now()<reviewDelay)return;
   let paper;
   await navigator.locks.request(K,async()=>{state=await read();const current=state;
   const pending=current.papers.filter(p=>p.reviewed&&!p.evidence);
   if(current.paused||!pending.length)return;
   paper=pending.find(p=>!p.reviewAfter||p.reviewAfter<Date.now());
   if(!paper)return;
   paper.reviewAfter=Date.now()+120000;await save();});
   if(!paper)return;
   reviewMessage='正在複核 PMID '+paper.id;render();
   let evidence, error;
   try{evidence=await GeminiReview.review(paper,reviewToken);reviewFailures=0}
   catch(e){if(e.status===401||e.status===403){reviewToken='';reviewMessage=e.message;render();return}error=e.message;reviewFailures++;reviewDelay=Date.now()+Math.min(3600000,60000*2**Math.min(reviewFailures-1,6))}
   await navigator.locks.request(K,async()=>{
     state=await read();const target=state.papers.find(p=>p.id===paper.id);
     if(!target||target.evidence)return;
     if(evidence){target.evidence=evidence;delete target.reviewAfter;Research.log(state,'摘要複核 PMID '+paper.id+'：'+evidence.category)}
     else{target.reviewAfter=reviewDelay;Research.log(state,'複核待重試 PMID '+paper.id+'：'+error)}
     await save();
   });
   reviewMessage=error?'稍後重試：'+error:'';render();
 });
}
function safe(fn){return async()=>{try{await fn()}catch(e){notice=e.message;render()}}}
async function probe(){if(!token||Date.now()>=expiry){$('cloud').textContent='Colab 尚待 Google 授權';return}
 try{info=await Colab.check(token);const choice=localStorage.getItem('alz.runtime')||'';$('runtime').replaceChildren(new Option('本機 CPU',''),...info.names.map(n=>new Option(n,n)));$('runtime').value=info.names.includes(choice)?choice:'';$('cloud').textContent='Colab 已回應 · '+info.eligible+' 種合資格規格 · '+info.names.length+' 個已配置 Runtime';if(local)await sendCloud()}catch(e){info=null;$('cloud').textContent=e.message+'，使用本機 CPU'}}
async function sendCloud(){await api('cloud',{token,runtime:$('runtime').value,expiry})}
async function loadGoogleLogin(){if(!globalThis.google?.accounts){await new Promise((resolve,reject)=>{let s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.onload=resolve;s.onerror=()=>reject(Error('Google 登入服務無法連線'));document.head.append(s)})}}
let reviewToken='', reviewExpiry=0;
function reviewSignedIn(){return !!reviewToken && Date.now()<reviewExpiry}
async function loginReviewer(){
 const id=$('client').value.trim();
 if(!id.endsWith('.apps.googleusercontent.com')){reviewMessage='請先在「執行設定」填入 Google OAuth 用戶端 ID';render();return}
 localStorage.setItem('alz.client',id);
 await loadGoogleLogin();
 google.accounts.oauth2.initTokenClient({
   client_id:id,scope:'openid email',include_granted_scopes:false,
   error_callback:()=>{reviewMessage='登入未完成，請再試一次';render()},
   callback:async result=>{
     if(!result.access_token){reviewMessage='Google 登入未完成：'+(result.error_description||result.error||'未取得授權');render();return}
     reviewToken=result.access_token;reviewExpiry=Date.now()+Number(result.expires_in)*1000-30000;
     reviewDelay=0;reviewFailures=0;reviewMessage='已登入';render();await work();await nextReview();
   }
 }).requestAccessToken({prompt:'select_account'});
}
$('reviewLogin').onclick=()=>loginReviewer().catch(e=>{reviewMessage=e.message;render()});
async function login(silent=false){let id=$('client').value.trim();if(!id.endsWith('.apps.googleusercontent.com'))throw Error('請輸入有效的 Google OAuth 用戶端 ID');localStorage.setItem('alz.client',id);await loadGoogleLogin();
 google.accounts.oauth2.initTokenClient({client_id:id,scope:'https://www.googleapis.com/auth/colaboratory https://www.googleapis.com/auth/colaboratory.readonly',error_callback:()=>{$('cloud').textContent='請按登入 Google 重新授權'},callback:async r=>{if(!r.access_token){$('cloud').textContent='Google 授權：'+(r.error||'未完成');return}localStorage.setItem('alz.colab.authorizedClient',id);token=r.access_token;expiry=Date.now()+Number(r.expires_in)*1000-30000;await probe();}}).requestAccessToken({prompt:silent?'none':''})}
$('client').addEventListener('change',()=>localStorage.setItem('alz.client',$('client').value.trim()));
$('login').onclick=safe(()=>login());$('probe').onclick=safe(probe);$('runtime').onchange=safe(async()=>{localStorage.setItem('alz.runtime',$('runtime').value);if(local)await sendCloud()});$('pause').onclick=safe(()=>work(false,true));$('scan').onclick=safe(()=>work(true));$('filter').oninput=()=>{limit=12;render()};$('more').onclick=()=>{limit+=25;render()};$('download').onclick=()=>{let u=URL.createObjectURL(new Blob(['\ufeff'+Research.report(state)],{type:'text/markdown;charset=utf-8'}));let a=document.createElement('a');a.href=u;a.download='阿茲海默症研究進度-'+new Date().toISOString().slice(0,10)+'.md';a.click();setTimeout(()=>URL.revokeObjectURL(u),2000)};
$('origin').textContent='授權來源 '+location.origin;$('client').value=localStorage.getItem('alz.client')||'1083573076454-1aunp0c6j0099isvqb4ir8veqdg8jqdu.apps.googleusercontent.com';$('cloud').textContent='Colab 尚未授權 · 本機 CPU 可用';
async function boot(){state=local?await api('state'):await read();render();if(local)document.querySelector('footer').hidden=true;if(!local&&'serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(e=>{notice='離線快取未完成：'+e.message;render()});if(navigator.onLine&&$('client').value&&localStorage.getItem('alz.colab.authorizedClient')===$('client').value)safe(()=>login(true))();await work();safe(nextReview)();setInterval(safe(nextReview),15000);setInterval(safe(()=>work()),5000);setInterval(safe(probe),60000)}
window.addEventListener('online',safe(async()=>{retry=0;await probe();await work()}));window.addEventListener('offline',render);safe(boot)();
