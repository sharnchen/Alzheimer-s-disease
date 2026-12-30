// Optional local desktop credentials, managed and refreshed by Google's installed CLI.
const {execFile}=require('node:child_process');
const {promisify}=require('node:util');
const run=promisify(execFile);
module.exports=async function refresh(){
 const runtime=process.env.ALZ_COLAB_RUNTIME;
 if(!runtime)return null;
 if(!/^runtimes\/[A-Za-z0-9_-]+$/.test(runtime))throw Error('ALZ_COLAB_RUNTIME 格式錯誤');
 // Windows SDK provides gcloud.cmd. The command has no user-supplied arguments.
 const result=process.platform==='win32'
 ? await run('cmd.exe',['/d','/c','gcloud.cmd auth application-default print-access-token'],{timeout:25000,windowsHide:true})
 : await run('gcloud',['auth','application-default','print-access-token'],{timeout:25000});
 const token=result.stdout.trim();if(!token)throw Error('Google ADC 尚未授權');
 const info=await Colab.check(token);if(!info.names.includes(runtime))throw Error('指定 Colab Runtime 尚未配置');
 return {token,runtime,expiry:Date.now()+240000,info};
};
