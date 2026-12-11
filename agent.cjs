/* Modern Codex Usage Badge | local-only CDP + read-only Codex app-server. Node 22.4+. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {spawn} = require('node:child_process');
const readline=require('node:readline');
const UI = fs.readFileSync(path.join(__dirname,'renderer.js'),'utf8');
const PORT=Number(process.env.MCUB_PORT||39222);
const SCAN_MS=6000, READ_MS=60000;
const log = (s)=>console.log(`[${new Date().toISOString()}] ${s}`);
function executable(p){try{fs.accessSync(p,fs.constants.X_OK);return fs.statSync(p).isFile();}catch{return false;}}
function cliPath(){
  const direct=process.env.MCUB_CODEX_BIN;
  if (direct && executable(direct)) return direct;
  const apps = [process.env.MCUB_APP,'/Applications/ChatGPT.app','/Applications/Codex.app',path.join(os.homedir(),'Applications/ChatGPT.app')].filter(Boolean);
  for(const app of apps) for(const rel of ['/Contents/Resources/codex-cli/bin/codex','/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex','/Contents/Resources/codex']) {
    const bin=app+rel;if(executable(bin)) return bin;
  }
  const {spawnSync}=require('node:child_process');
  const w=spawnSync('/usr/bin/which',['codex'],{encoding:'utf8'});
  if(w.status===0 && executable(w.stdout.trim())) return w.stdout.trim();
  return null;
}
function quotaFrom(resp) {
  const bucket = resp?.rateLimitsByLimitId && Object.prototype.hasOwnProperty.call(resp.rateLimitsByLimitId,'codex') ? resp.rateLimitsByLimitId.codex : (resp?.rateLimits??resp);
  const windows=[bucket?.primary,bucket?.secondary].filter(x=>x&&Number.isFinite(x.usedPercent));
  function map(m){const w=windows.find(m);return w?{remaining:Math.round(Math.min(100,Math.max(0,100-w.usedPercent))),resetsAt:w.resetsAt||null}:null;}
  return {fiveHour:map(w=>w.windowDurationMins===300),weekly:map(w=>w.windowDurationMins>=10080&&w.windowDurationMins%10080===0),updatedAt:Date.now()};
}
// Read only exact sidebar IDs. No titles, transcripts, auth, or host/account identifiers.
const UUID_RE=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
function readEvidence(request,home=process.env.CODEX_HOME||path.join(os.homedir(),'.codex')){
  const cloud=[...new Set((Array.isArray(request?.cloud)?request.cloud:[]).filter(v=>typeof v==='string'&&v.startsWith('chatgpt:conversation:')&&UUID_RE.test(v.slice(21))))].slice(0,1000);
  const local=[...new Set((Array.isArray(request?.local)?request.local:[]).filter(v=>typeof v==='string'&&v.startsWith('local:')&&UUID_RE.test(v.slice(6))))].slice(0,1000);
  const out={work:[],local:[],catalog:cloud.length?'unavailable':'not-needed',localDb:local.length?'unavailable':'not-needed'};
  if(!cloud.length&&!local.length)return out;
  let DatabaseSync;try{({DatabaseSync}=require('node:sqlite'));}catch{return out;}
  function query(file,fn){let db;try{db=new DatabaseSync(file,{readOnly:true});db.exec('PRAGMA busy_timeout=200');fn(db);return 'ok';}catch{return 'unavailable';}finally{db?.close();}}
  if(cloud.length){
    const dir=path.join(home,'sqlite');
    const file=['codex.db','codex-dev.db'].map(n=>path.join(dir,n)).find(n=>fs.existsSync(n));
    if(file)out.catalog=query(file,db=>{
      const stmt=db.prepare("SELECT 1 AS hit FROM local_thread_catalog WHERE source_kind='chatgpt' AND conversation_origin='tpp' AND thread_id IN (?,?) LIMIT 1");
      for(const key of cloud)if(stmt.get(key,key.slice(21)))out.work.push(key);
    });
    if(out.catalog!=='ok')out.work=[];
  }
  if(local.length){
    let file;try{file=fs.readdirSync(home).filter(n=>/^state_\d+\.sqlite$/.test(n)).sort((a,b)=>Number(b.match(/\d+/)[0])-Number(a.match(/\d+/)[0]))[0];}catch{}
    if(file)out.localDb=query(path.join(home,file),db=>{
      const stmt=db.prepare('SELECT 1 AS hit FROM threads WHERE id=? AND tokens_used>0 LIMIT 1');
      for(const key of local)if(stmt.get(key.slice(6)))out.local.push(key);
    });
    if(out.localDb!=='ok')out.local=[];
  }
  return out;
}
class AppServer{
  constructor(){this.proc=null;this.pending=new Map();this.count=0;this.lineReader=null;}
  async start(){
    if(this.proc)return;
    const cmd=cliPath();if(!cmd)throw Error('未找到 Codex CLI');
    const p=spawn(cmd,['app-server'],{stdio:['pipe','pipe','pipe']});this.proc=p;
    const close=()=>{if(this.proc===p){this.proc=null;for(const [,req] of this.pending){clearTimeout(req.timer);req.reject(Error('Codex CLI 已断开'));}this.pending.clear();}};
    p.on('error',close);p.on('exit',close);p.stderr.resume();p.stdin.on('error',()=>{});
    this.lineReader=readline.createInterface({input:p.stdout});
    this.lineReader.on('line',str=>{let msg;try{msg=JSON.parse(str);}catch{return;}const req=this.pending.get(msg.id);if(req){clearTimeout(req.timer);this.pending.delete(msg.id);msg.error?req.reject(Error(msg.error.message||'请求失败')):req.resolve(msg.result);}});
    await this.request('initialize',{clientInfo:{name:'modern_codex_usage_badge',title:'Modern Codex Usage Badge',version:'1.2.1'}});
    if(p.stdin.writable)p.stdin.write(JSON.stringify({method:'initialized',params:{}})+'\n');
  }
  request(method,params){return new Promise((resolve,reject)=>{if(!this.proc?.stdin?.writable)return reject(Error('CLI 未运行'));const id=++this.count;const timer=setTimeout(()=>{this.pending.delete(id);reject(Error('读取超时'));},10000);this.pending.set(id,{resolve,reject,timer});this.proc.stdin.write(JSON.stringify({id,method,...(params===undefined?{}:{params})})+'\n');});}
  async read(){await this.start();return quotaFrom(await this.request('account/rateLimits/read'));}
  close(){const p=this.proc;this.proc=null;this.lineReader?.close();if(p)p.kill();}
}
async function evalPage(target,expression) {
  const u=new URL(target.webSocketDebuggerUrl);
  if(u.protocol!=='ws:' || !['127.0.0.1','localhost','[::1]'].includes(u.hostname))throw Error('仅允许本机 CDP');
  const ws=new WebSocket(u);let finished=false;
  try{return await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{if(!finished){finished=true;reject(Error('CDP 超时'));}},5000);
    ws.addEventListener('open',()=>ws.send(JSON.stringify({id:1,method:'Runtime.evaluate',params:{expression,returnByValue:true,awaitPromise:false}})),{once:true});
    ws.addEventListener('message',e=>{let m;try{m=JSON.parse(e.data);}catch{return;}if(m.id!==1||finished)return;finished=true;clearTimeout(timer);m.error||m.result?.exceptionDetails?reject(Error('注入执行失败')):resolve(m.result);});
    ws.addEventListener('error',()=>{if(!finished){finished=true;clearTimeout(timer);reject(Error('CDP 连接失败'));}});
  });}finally{ws.close();}
}
async function targets(){
  const r=await fetch(`http://127.0.0.1:${PORT}/json/list`,{signal:AbortSignal.timeout(3000)});
  if(!r.ok)throw Error('调试端口不可用');
  const arr=await r.json();
  return arr.filter(t=>{try{const u=new URL(t.url);return t.type==='page'&&t.webSocketDebuggerUrl&&u.protocol==='app:'&&u.hostname==='-'&&u.pathname==='/index.html'&&!/overlay/i.test(u.search+u.hash);}catch{return false;}});
}
const client=new AppServer();let state={fiveHour:null,weekly:null,error:'正在连接',updatedAt:Date.now()};let lastRead=0,reading=false;let lastAvailable=false;
async function scan(){
  let pages;
  try{pages=await targets();}catch(e){if(lastAvailable){log('调试连接已中断，等待恢复');lastAvailable=false;}return;}
  if(pages.length&&!lastAvailable)log(`找到 ${pages.length} 个 ChatGPT 主窗口`);
  lastAvailable=pages.length>0;
  if(!pages.length)return;
  if(!reading && Date.now()-lastRead>=READ_MS){
    reading=true;lastRead=Date.now();
    try{state=await client.read();log('Codex 配额读取成功');}
    catch(e){state={fiveHour:null,weekly:null,error:e.message,updatedAt:Date.now()};log('额度读取失败：'+e.message);client.close();}
    finally{reading=false;}
  }
  await Promise.all(pages.map(async p=>{try{
    await evalPage(p,UI);
    await evalPage(p,`window.__modernCodexUsageBadge?.update(${JSON.stringify(state)})`);
    const request=await evalPage(p,'window.__modernCodexUsageBadge?.requestedEvidence()');
    const evidence=readEvidence(request?.result?.value);
    await evalPage(p,`window.__modernCodexUsageBadge?.setNativeEvidence(${JSON.stringify(evidence)})`);
  }catch(e){log('窗口注入暂不可用：'+e.message);}}));
}
let ticking=false;
async function tick(){if(ticking)return;ticking=true;try{await scan();}catch(e){log('暂不可用：'+e.message);}finally{ticking=false;}}
if(!Number.isInteger(PORT)||PORT<1024||PORT>65535)throw Error('MCUB_PORT 无效');
if(require.main===module){
  log('启动；只连接本机 CDP，使用已登录 Codex CLI 只读读取额度。');
  const interval=setInterval(tick,SCAN_MS);void tick();
  function stop(){clearInterval(interval);client.close();process.exit(0);}
  process.on('SIGTERM',stop);process.on('SIGINT',stop);
}
module.exports={quotaFrom,cliPath,readEvidence};
