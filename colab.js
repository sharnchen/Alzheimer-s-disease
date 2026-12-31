// Only the selected runtime's dedicated research session receives fixed indexing code.
(function(root){
const api='https://colaboratory.googleapis.com';
async function remote(token,path,body){
 const r=await fetch(api+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json',Accept:'application/json, text/event-stream'}:{})},body:body&&JSON.stringify(body),signal:AbortSignal.timeout(30000)});
 if(!r.ok)throw Error('Colab HTTP '+r.status);
 const raw=await r.text();if(!raw.startsWith('data:')&&!raw.includes('\ndata:'))return JSON.parse(raw);
 for(const line of raw.split('\n').filter(l=>l.startsWith('data:'))){try{const obj=JSON.parse(line.slice(5));if(obj.id===1)return obj}catch{}}
 throw Error('Colab 回覆不完整')}
async function tool(token,name,args){let v=await remote(token,'/mcp',{jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args}});if(v.error||v.result?.isError)throw Error(name+' 失敗');return v.result.structuredContent||v.result.structured_content||JSON.parse(v.result.content.find(x=>x.type==='text').text)}
async function check(token){const [r,s]=await Promise.all([remote(token,'/v1beta/runtimes'),remote(token,'/v1beta/runtimespecs')]);return {names:(r.runtimes||[]).map(x=>x.name),eligible:(s.runtimeSpecs||[]).filter(x=>x.eligible).length}}
async function classify(token,runtime,papers){if(!/^runtimes\/[a-zA-Z0-9_-]+$/.test(runtime))throw Error('指定 Runtime 名稱無效');
 const session=runtime+'/sessions/alz-research';try{await tool(token,'create_session',{parent:runtime,sessionId:'alz-research'})}catch(e){/* execute verifies an existing session or returns an explicit error */}
 const data=JSON.stringify(papers.map(p=>[p.id,p.title]));const code="import json,re\nrows=json.loads("+JSON.stringify(data)+")\nprint(json.dumps([[i,0 if re.search(r'lecanemab|donanemab|aducanumab|amyloid',t,re.I) else 1 if re.search(r'\\btau\\b|semorinemab|gosuranemab',t,re.I) else 2] for i,t in rows]))";
 const out=await tool(token,'execute_code',{session,executionId:crypto.randomUUID(),code});if(out.executionError||out.outputTruncated)throw Error('Colab 執行未完成');let pairs=JSON.parse(out.stdout.trim());if(!Array.isArray(pairs)||pairs.length!==papers.length||pairs.some(([id,n],i)=>id!==papers[i].id||![0,1,2].includes(n)))throw Error('Colab 結果核對失敗');return papers.map((p,i)=>({...p,reviewed:true,track:Research.isTcm(p)?Research.tracks[3]:Research.tracks[pairs[i][1]]}))}
root.Colab={check,classify};
})(globalThis);
