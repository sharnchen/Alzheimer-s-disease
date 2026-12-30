const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
require('./engine.js');require('./colab.js');
const data=process.env.ALZ_DATA||path.join(os.homedir(),'.alz-research');
fs.mkdirSync(data,{recursive:true,mode:0o700});
const file=path.join(data,'checkpoint.json'),report=path.join(data,'progress.md');
let state=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):Research.fresh(), busy=false,retry=0,cloud={},requested=false,checkAt=0;
function atomic(dest,body){fs.writeFileSync(dest+'.tmp',body,{mode:0o600});fs.renameSync(dest+'.tmp',dest)}
function save(){atomic(file,JSON.stringify(state));atomic(report,Research.report(state))}
async function tick(){if(busy||state.paused)return;busy=true;try{
 if(process.env.ALZ_COLAB_RUNTIME&&Date.now()>checkAt){checkAt=Date.now()+240000;try{cloud=await require('./background-auth.cjs')();state.colabStatus='背景 Google 授權正常 · '+cloud.info.names.length+' 個已配置 Runtime'}catch{cloud={};state.colabStatus='背景 Colab 未連線，請核對 Google ADC、網路與 Runtime'}save()}
 const batch=state.papers.filter(p=>!p.reviewed).slice(0,25);if(batch.length){let rows,executor='本機 CPU';if(cloud.token&&cloud.runtime&&cloud.expiry>Date.now()){try{rows=await Colab.classify(cloud.token,cloud.runtime,batch);executor='Colab'}catch(e){Research.log(state,'Colab 回退：'+e.message)}}
 if(state.paused)return;rows??=batch.map(Research.analyze);const byId=new Map(rows.map(p=>[p.id,p]));state.papers=state.papers.map(p=>byId.get(p.id)||p);Research.log(state,executor+' 完成 '+rows.length+' 篇題名分類');save()}
 if(requested||Date.now()>Math.max(retry,state.last+21600000)){requested=false;await Research.collect(state);save()}
 }catch(e){retry=Date.now()+300000;Research.log(state,'等待重試：'+e.message);save()}finally{busy=false}}
const files={'/':'index.html','/index.html':'index.html','/gemini-review.js':'gemini-review.js','/app.js':'app.js','/engine.js':'engine.js','/colab.js':'colab.js','/Alzheimer-Research-Offline.zip':'Alzheimer-Research-Offline.zip'};
const origin='http://127.0.0.1:8776';
const server=http.createServer(async(req,res)=>{try{
 if(req.headers.host!=='127.0.0.1:8776'){res.writeHead(403).end();return}
 const pathname=req.url.split('?')[0];
 if(req.method==='GET'&&Object.hasOwn(files,pathname)){const name=files[pathname];if(name.endsWith('.zip')&&!fs.existsSync(path.join(__dirname,name))){res.writeHead(404).end('Offline version already installed');return}res.setHeader('Content-Type',name.endsWith('.js')?'application/javascript':name.endsWith('.zip')?'application/zip':'text/html;charset=utf-8');fs.createReadStream(path.join(__dirname,name)).pipe(res);return}
 res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');if(req.method==='GET'&&req.url==='/api/state'){res.end(JSON.stringify(state));return}
 if(req.method!=='POST'||req.headers.origin!==origin||req.headers['content-type']!=='application/json'){res.writeHead(403).end();return}
 let body='';for await(const b of req){body+=b;if(body.length>16384){res.writeHead(413).end();return}}const v=JSON.parse(body);
 if(req.url==='/api/control'){if(v.toggle)state.paused=!state.paused;if(v.scan)requested=true;save();void tick()}else if(req.url==='/api/cloud'){cloud={runtime:String(v.runtime||''),token:String(v.token||''),expiry:Number(v.expiry)}}else{res.writeHead(404).end();return}res.end('{}')
 }catch(e){res.writeHead(400).end('{}')}});
server.listen(8776,'127.0.0.1',()=>{console.log(origin+'  |  '+data);save();void tick();setInterval(tick,5000)});
