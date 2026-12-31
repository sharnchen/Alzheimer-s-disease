(function(root){
const tracks=['抗類澱粉蛋白治療','Tau 相關治療','其他臨床研究','中醫藥與針灸'];
const keywords=[/lecanemab|donanemab|aducanumab|amyloid/i,/\btau\b|semorinemab|gosuranemab/i];
const queries=['(lecanemab OR donanemab OR aducanumab)','(tau AND therapy)','(treatment OR intervention)','(acupuncture OR electroacupuncture OR moxibustion OR "traditional Chinese medicine" OR "Chinese herbal medicine" OR "Huannao Yicong")'];
queries.push('(AFFILIATION:China AND (PUB_TYPE:"Clinical Trial" OR PUB_TYPE:"Observational Study"))');
const seed=[
['36449413','Lecanemab in Early Alzheimer’s Disease.','2023','CDR-SB','18 個月'],
['37459141','Donanemab in Early Symptomatic Alzheimer Disease: The TRAILBLAZER-ALZ 2 Randomized Clinical Trial.','2023','iADRS','76 週']];
const fresh=()=>({v:1,papers:seed.map(([id,title,year,endpoint,duration])=>({id,title,year,endpoint,duration,kind:'第三期隨機試驗',origin:'內建 PubMed 文獻'})),last:0,updated:0,events:[],paused:false});
function signals(abstract){
 const plain=String(abstract||'').replace(/<[^>]+>/g,' ');
 const terms=[['CDR-SB',/CDR.SB|dementia rating.{0,25}sum of boxes/i],['iADRS',/iadrs|integrated alzheimer.s disease rating/i],['ADAS-Cog',/adas.cog/i],['MMSE',/mmse|mini.mental state examination/i],['ARIA',/\baria(?:-[eh])?\b|amyloid.related imaging abnormalit/i],['不良事件',/adverse events?/i],['隨機分派',/randomi[sz]ed/i],['安慰劑',/placebo/i]];
 return terms.filter(([,re])=>re.test(plain)).map(([term])=>term)}
const tcmTitle=/acupuncture|moxibustion|traditional Chinese medicine|Chinese herb|Huannao Yicong/i;
function isTcm(p){return p.tcmCandidate||tcmTitle.test(p.title)}
function addTcmScope(s){
 if(s.tcmScope===1)return false;
 merge(s,[
 {id:'38764122',year:'2024',title:"Clinical observation on treatment of Alzheimer's disease with Sun's scalp-abdominal acupuncture combined with donepezil hydrochloride."},
 {id:'30109588',year:'2019',title:"Effect and Safety of Huannao Yicong Formula in Patients with Mild-to-Moderate Alzheimer's Disease: A Randomized, Double-Blinded, Donepezil-Controlled Trial."}
 ].map(p=>({...p,kind:'隨機對照試驗',origin:'PubMed',tcmCandidate:true})));
 for(const p of s.papers)if(p.reviewed&&isTcm(p))p.track=tracks[3];
 s.tcmScope=1;s.next=3;log(s,'新增中醫藥與針灸研究方向');return true;
}
function analyze(p){if(isTcm(p))return {...p,track:tracks[3],reviewed:true};const i=keywords.findIndex(r=>r.test(p.title));return {...p,track:tracks[i<0?2:i],reviewed:true}}
function log(s,msg){s.events.unshift({at:Date.now(),msg});s.events.length=Math.min(s.events.length,40);s.updated=Date.now()}
function merge(s,items){let seen=new Set(s.papers.map(p=>p.id));for(const p of items){if(!seen.has(p.id)&&s.papers.length<1200){s.papers.push(p);seen.add(p.id)}}}
async function collect(s,fetcher=fetch){let i=s.next||0;const q='SRC:MED AND TITLE_ABS:Alzheimer* AND '+(i===4?'':'PUB_TYPE:"Clinical Trial" AND ')+queries[i]+' sort_date:y';const u='https://www.ebi.ac.uk/europepmc/webservices/rest/search?'+new URLSearchParams({query:q,format:'json',pageSize:'25',resultType:'core'});const r=await fetcher(u,{signal:AbortSignal.timeout(18000)});if(!r.ok)throw Error('Europe PMC HTTP '+r.status);const rdata=await r.json();const rows=rdata.resultList?.result;if(!Array.isArray(rows))throw Error('Europe PMC 回傳格式錯誤');const before=s.papers.length;merge(s,rows.filter(x=>/^\d+$/.test(x.pmid)&&x.title).map(x=>({id:x.pmid,title:x.title,year:x.pubYear||'',tcmCandidate:i===3,kind:(x.pubTypeList?.pubType||[]).join('、'),signals:signals(x.abstractText),origin:'Europe PMC'})));s.lastSearch={at:Date.now(),source:'Europe PMC',query:q,hits:Number(rdata.hitCount)||0,fetched:rows.length,added:s.papers.length-before};s.next=(i+1)%queries.length;s.last=Date.now();log(s,(tracks[i]||'中國機構相關候選研究')+'檢索完成，新增 '+(s.papers.length-before)+' 篇')}
function reviewCounts(s){
 const ready=s.papers.filter(p=>p.reviewed);
 const done=ready.filter(p=>p.evidence?.status==='done').length;
 const insufficient=ready.filter(p=>p.evidence?.status==='insufficient').length;
 return {done,insufficient,pending:ready.length-done-insufficient};
}
function reviewLine(p){
 const e=p.evidence;
 return [e.provider||'來源檢查', e.category, e.note, e.quote?'「'+e.quote+'」':''].filter(Boolean).join(' · ');
}
function report(s){const done=s.papers.filter(p=>p.reviewed);return ['# 阿茲海默症研究進度報告',new Date().toISOString(),'','已完成題名分類 '+done.length+' / '+s.papers.length+' 篇。','方法：以五組關鍵詞輪流檢索 Europe PMC 臨床試驗，每組取最近 25 筆，依 PMID 去重，再依題名分類。','限制：題名標記須由研究者複核。未進行全文偏倚評估、療效統合分析或治癒判定。','',...tracks.flatMap(t=>['## '+t,...done.filter(p=>p.track===t).map(p=>'- '+p.title+' ('+p.year+') https://pubmed.ncbi.nlm.nih.gov/'+p.id+'/'+(p.endpoint?' ｜主要終點 '+p.endpoint+'，追蹤 '+p.duration:'')+(p.signals?.length?' ｜摘要提及 '+p.signals.join('、'):'')),'']),'## Gemini 摘要複核','已複核 '+reviewCounts(s).done+' 篇，證據不足 '+reviewCounts(s).insufficient+' 篇，等待複核 '+reviewCounts(s).pending+' 篇。',...done.filter(p=>p.evidence).map(p=>'- PMID '+p.id+' '+reviewLine(p)+' https://pubmed.ncbi.nlm.nih.gov/'+p.id+'/'),'','## 待辦','待分類 '+(s.papers.length-done.length)+' 篇。下一步核對試驗族群、主要終點、安全性與追蹤期。','','## 最近活動',...s.events.slice(0,10).map(e=>new Date(e.at).toISOString()+' '+e.msg)].join('\n')}
root.Research={isTcm,addTcmScope,reviewCounts,reviewLine,fresh,analyze,collect,merge,report,log,tracks};
})(globalThis);
