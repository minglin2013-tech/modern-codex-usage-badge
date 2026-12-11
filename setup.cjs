'use strict';
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const cp=require('node:child_process');
const home=os.homedir();
const dir=path.join(home,'Library/Application Support/ModernCodexUsageBadge');
const logDir=path.join(home,'Library/Logs');
const label='dev.local.modern-codex-usage-badge';
const plist=path.join(home,'Library/LaunchAgents',label+'.plist');
const gui='gui/'+process.getuid();
const xml=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const call=(cmd,args)=>cp.spawnSync(cmd,args,{encoding:'utf8',timeout:10000});
function loaded(){return call('/bin/launchctl',['print',`${gui}/${label}`]).status===0;}
const pause=ms=>Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,ms);
function registerAgent(run,domain,service,configFile,{reloadConfig=true,wait=pause}={}){
  const target=domain+'/'+service;
  const invoke=(...args)=>run('/bin/launchctl',args);
  const error=r=>String(r.stderr||r.stdout||r.error?.message||'unknown error').trim();
  function status(){
    const r=invoke('print',target);
    const pid=Number(String(r.stdout||'').match(/^\s*pid\s*=\s*(\d+)\s*$/m)?.[1]||0);
    return {registered:r.status===0,pid:r.status===0?pid:0};
  }
  function stable(predicate,attempts=12){
    let consecutive=0;
    for(let i=0;i<attempts;i++){
      const s=status();
      if(predicate(s)){if(++consecutive>=2)return true;}else consecutive=0;
      if(i+1<attempts)wait(500);
    }
    return false;
  }
  const enabled=invoke('enable',target);
  if(enabled.status!==0)throw Error('启用后台助手失败：'+error(enabled));
  const initial=status();
  const running=s=>s.registered&&s.pid>0&&s.pid!==initial.pid;
  if(initial.registered){
    if(!reloadConfig){
      // Reuse an unchanged job instead of creating an asynchronous bootout race.
      const restart=invoke('kickstart','-k',target);
      if(stable(running,12))return;
      // A job disappearing during kickstart must be registered again.
      if(!stable(s=>!s.registered,8))throw Error('后台助手未能重启：'+error(restart));
    }else{
      const stop=invoke('bootout',target);
      // bootout can return before launchd has actually removed the service.
      if(!stable(s=>!s.registered,20))throw Error('旧后台助手仍在注销：'+error(stop));
    }
  }
  let last='后台助手未注册';
  for(let attempt=0;attempt<5;attempt++){
    const before=status();
    if(!before.registered){
      const start=invoke('bootstrap',domain,configFile);
      if(start.status!==0)last=error(start);
    }
    if(stable(running,8))return;
    if(status().registered){
      // Do not kill a newly started process or assume a print result means running.
      const start=invoke('kickstart',target);
      if(start.status!==0)last=error(start);
      if(stable(running,8))return;
    }
    if(attempt<4)wait(500*(attempt+1));
  }
  throw Error('后台助手未达到运行状态：'+last+'。请执行 bash install.sh doctor 检查服务和日志。');
}
function install(){
  fs.mkdirSync(dir,{recursive:true,mode:0o700});fs.mkdirSync(logDir,{recursive:true});
  fs.mkdirSync(path.dirname(plist),{recursive:true});
  for(const name of ['agent.cjs','renderer.js','setup.cjs','install.sh']){const src=path.join(__dirname,name),dest=path.join(dir,name);if(src!==dest)fs.copyFileSync(src,dest);}
  const config=`<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0"><dict>\n<key>Label</key><string>${label}</string>\n<key>ProgramArguments</key><array><string>${xml(process.execPath)}</string><string>${xml(path.join(dir,'agent.cjs'))}</string></array>\n<key>RunAtLoad</key><true/><key>KeepAlive</key><dict><key>SuccessfulExit</key><false/></dict>\n<key>ProcessType</key><string>Background</string>\n<key>StandardOutPath</key><string>${xml(path.join(logDir,'ModernCodexUsageBadge.log'))}</string>\n<key>StandardErrorPath</key><string>${xml(path.join(logDir,'ModernCodexUsageBadge.err.log'))}</string>\n</dict></plist>\n`;
  const reloadConfig=!fs.existsSync(plist)||fs.readFileSync(plist,'utf8')!==config;
  fs.writeFileSync(plist,config,{mode:0o600});
  const lint=call('/usr/bin/plutil',['-lint',plist]);if(lint.status!==0)throw Error('plist 无效：'+lint.stderr);
  registerAgent(call,gui,label,plist,{reloadConfig});
  console.log('安装完成：新版双圆环已在后台运行。');
  console.log('未改动 ChatGPT.app 和 jaykinhoo9 原版插件。');
  console.log('如果客户端未通过本机 39222 调试端口连接，Badge 会等待，不会干扰原客户端。');
  console.log('运行 bash install.sh doctor 检查状态。');
}
function uninstall(){
  if(loaded()){const res=call('/bin/launchctl',['bootout',`${gui}/${label}`]);if(res.status!==0)console.warn('后台停止未完成：'+(res.stderr||''));}
  if(fs.existsSync(plist))fs.unlinkSync(plist);
  if(fs.existsSync(dir))fs.rmSync(dir,{recursive:true,force:true});
  console.log('已卸载新版双环；jaykinhoo9 原版未修改。');
}
async function doctor(){
  console.log('Modern Codex Usage Badge 诊断');
  console.log('Node:',process.version,'| 内置 WebSocket:',typeof WebSocket);
  console.log('后台助手:',loaded()?'已注册':'未注册');
  console.log('插件文件:',fs.existsSync(path.join(dir,'agent.cjs'))?'存在':'未安装');
  console.log('诊断命令版本: 1.2.1 (installer r2)');
  const serviceStatus=call('/bin/launchctl',['print',`${gui}/${label}`]);
  const servicePid=String(serviceStatus.stdout||'').match(/^\s*pid\s*=\s*(\d+)\s*$/m)?.[1];
  console.log('后台进程 PID:',serviceStatus.status===0&&servicePid?servicePid:'未运行');
  try{const installed=fs.readFileSync(path.join(dir,'renderer.js'),'utf8').match(/const VERSION = '([^']+)'/);console.log('磁盘渲染器版本:',installed?.[1]||'无法识别');}catch{console.log('磁盘渲染器版本: 未安装');}
  const agent=require('./agent.cjs');
  const bin=agent.cliPath(); console.log('Codex CLI:',bin||'未找到');
  try {
    const r=await fetch('http://127.0.0.1:39222/json/list',{signal:AbortSignal.timeout(2000)});
    if(!r.ok)throw Error('HTTP '+r.status);
    const list=await r.json();
    const count=list.filter(t=>{try{const u=new URL(t.url);return t.type==='page'&&u.protocol==='app:'&&u.hostname==='-'&&u.pathname==='/index.html';}catch{return false;}}).length;
    console.log('本机 CDP 39222: 已连接 | ChatGPT 主窗口:',count);
    if(!count)console.log('注意：端口可用，但未识别出符合 app://-/index.html 的 ChatGPT 窗口。');
  }catch(e){console.log('本机 CDP 39222: 不可连接（'+e.message+'）');console.log('优先检查原插件启动助手，完全退出后重新打开 ChatGPT。');}
  // Only inspect badge metadata; never access chat text or account tokens.
  try {
    const response=await fetch('http://127.0.0.1:39222/json/list',{signal:AbortSignal.timeout(2000)});
    const pages=(await response.json()).filter(t=>{try{const u=new URL(t.url);return t.type==='page'&&t.webSocketDebuggerUrl&&u.protocol==='app:'&&u.hostname==='-'&&u.pathname==='/index.html';}catch{return false;}});
    if(pages.length && typeof WebSocket==='function') {
      const url=new URL(pages[0].webSocketDebuggerUrl);if(url.protocol!=='ws:'||!['127.0.0.1','localhost','[::1]'].includes(url.hostname))throw Error('仅允许本机 CDP');
      const ws=new WebSocket(url);
      const result=await new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(new Error('窗口诊断超时')),3000);
        ws.addEventListener('open',()=>ws.send(JSON.stringify({id:1,method:'Runtime.evaluate',params:{expression:'JSON.stringify(window.__modernCodexUsageBadge?.status() || {reason:"注入脚本未加载"})',returnByValue:true}})),{once:true});
        ws.addEventListener('message',event=>{
          let msg;try{msg=JSON.parse(event.data);}catch{return;}
          if(msg.id!==1)return;
          clearTimeout(timer);
          if(msg.error||msg.result?.exceptionDetails)reject(new Error('无法读取客户端状态'));
          else resolve(msg.result?.result?.value||'{}');
        });
        ws.addEventListener('error',()=>{clearTimeout(timer);reject(new Error('窗口通信失败'));},{once:true});
      }).finally(()=>ws.close());
      console.log('Badge 显示诊断:',result);
    }
  } catch(e) {console.log('Badge 显示诊断不可用:',e.message);}
  const f=path.join(logDir,'ModernCodexUsageBadge.log');
  if(fs.existsSync(f))console.log('最近运行记录（最多10行）：\n'+fs.readFileSync(f,'utf8').split('\n').filter(Boolean).slice(-10).join('\n'));
  else console.log('尚无运行日志');
}
async function readRenderer(page,expression){
  const url=new URL(page.webSocketDebuggerUrl);
  if(url.protocol!=='ws:'||!['127.0.0.1','localhost','[::1]'].includes(url.hostname))throw Error('仅允许本机 CDP');
  const ws=new WebSocket(url);
  return await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('CDP 响应超时')),5000);
    ws.addEventListener('open',()=>ws.send(JSON.stringify({id:1,method:'Runtime.evaluate',params:{expression,returnByValue:true}})),{once:true});
    ws.addEventListener('message',event=>{let msg;try{msg=JSON.parse(event.data);}catch{return;}if(msg.id!==1)return;clearTimeout(timer);
      if(msg.error)reject(Error('CDP 错误：'+String(msg.error.message||msg.error.code).slice(0,250)));
      else if(msg.result?.exceptionDetails){const d=msg.result.exceptionDetails;reject(Error('JavaScript 异常：'+String(d.exception?.description||d.text||'未知').split('\n')[0].slice(0,250)));}
      else resolve(msg.result?.result?.value);
    });
    ws.addEventListener('error',()=>{clearTimeout(timer);reject(Error('CDP 窗口连接失败'));},{once:true});
    ws.addEventListener('close',()=>{clearTimeout(timer);reject(Error('CDP 窗口已关闭'));},{once:true});
  }).finally(()=>ws.close());
}
async function learn(action){
  const expressions={
    'work-list': 'window.__modernCodexUsageBadge?.learnModes("work","list")',
    'chat-list': 'window.__modernCodexUsageBadge?.learnModes("chat","list")',
    'work-current': 'window.__modernCodexUsageBadge?.learnModes("work","current")',
    'chat-current': 'window.__modernCodexUsageBadge?.learnModes("chat","current")',
    'work-title': 'window.__modernCodexUsageBadge?.learnTitle('+JSON.stringify(process.argv[3]||'')+',"work")',
    'chat-title': 'window.__modernCodexUsageBadge?.learnTitle('+JSON.stringify(process.argv[3]||'')+',"chat")',
    'clear-work': 'window.__modernCodexUsageBadge?.clearModes()'
  };
  if(!Object.hasOwn(expressions,action))throw Error('无效操作');
  const response=await fetch('http://127.0.0.1:39222/json/list',{signal:AbortSignal.timeout(2000)});
  const pages=(await response.json()).filter(t=>{try{const u=new URL(t.url),w=new URL(t.webSocketDebuggerUrl);return t.type==='page'&&u.protocol==='app:'&&u.hostname==='-'&&u.pathname==='/index.html'&&!/overlay/i.test(u.search+u.hash)&&w.protocol==='ws:'&&['127.0.0.1','localhost','[::1]'].includes(w.hostname);}catch{return false;}});
  if(pages.length!==1)throw Error('请仅保留一个 ChatGPT 主窗口后再操作。');
  const expected='1.2.1';
  // Always check the resident renderer, not just the version of the downloaded script.
  // An old renderer may still display the gauge but lack learnTitle().
  const capability=await readRenderer(pages[0],`JSON.stringify({version:window.__modernCodexUsageBadge?.version||null,learnTitle:typeof window.__modernCodexUsageBadge?.learnTitle,learnModes:typeof window.__modernCodexUsageBadge?.learnModes})`);
  let info=JSON.parse(capability||'{}');
  if(info.version!==expected){
    console.log('窗口当前版本：'+(info.version||'未加载')+'；命令版本：'+expected);
    console.log('等待已安装后台助手完成更新（最多 18 秒）…');
    for(let attempt=0;attempt<6 && info.version!==expected;attempt++){
      await new Promise(r=>setTimeout(r,3000));
      info=JSON.parse(await readRenderer(pages[0],`JSON.stringify({version:window.__modernCodexUsageBadge?.version||null,learnTitle:typeof window.__modernCodexUsageBadge?.learnTitle,learnModes:typeof window.__modernCodexUsageBadge?.learnModes})`)||'{}');
    }
  }
  if(info.version!==expected)throw Error('窗口版本仍为 '+(info.version||'未加载')+'。请先运行 bash install.sh，随后诊断确认版本；不要重复执行标记。');
  const method=action.endsWith('-title')?'learnTitle':action==='clear-work'?'clearModes':'learnModes';
  // A checked call returns structured errors rather than masking exceptions.
  const expression=`(()=>{const api=window.__modernCodexUsageBadge;if(api?.version!==${JSON.stringify(expected)})return {ok:false,reason:"窗口版本已变化"};if(typeof api[${JSON.stringify(method)}]!=="function")return {ok:false,reason:"窗口缺少 ${method} 方法"};try{return (${expressions[action]});}catch(e){return {ok:false,reason:"渲染器异常："+String(e?.name||"Error")+": "+String(e?.message||e).slice(0,300)};}})()`;
  const result=await readRenderer(pages[0],expression);
  if(!result)throw Error('窗口未返回标记结果；请运行 bash install.sh doctor。');
  console.log(JSON.stringify(result,null,2));
  if(!result.ok)console.log('未完成标记：'+(result.reason||'原生类型与手动选择冲突。'));
  else console.log('标记已更新。返回 ChatGPT 查看黄色圆点。');
}
module.exports={registerAgent};
if (require.main===module&&process.platform!=='darwin'&&['install','uninstall','doctor'].includes(process.argv[2])){console.error('仅支持 macOS。');process.exit(1);}
if(require.main===module)(async()=>{const action=process.argv[2];if(action==='install')install();else if(action==='uninstall')uninstall();else if(action==='doctor')await doctor();else if(['work-list','chat-list','work-current','chat-current','clear-work','work-title','chat-title'].includes(action))await learn(action);else console.log('用法：node setup.cjs install | uninstall | doctor');})().catch(e=>{console.error(e.message);process.exitCode=1;});
