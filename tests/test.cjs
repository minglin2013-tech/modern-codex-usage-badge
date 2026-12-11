const assert = require('node:assert/strict');
const {quotaFrom}=require('../agent.cjs');
const resp={rateLimitsByLimitId:{codex:{planType:'plus',primary:{windowDurationMins:300,usedPercent:5,resetsAt:1111111111},secondary:{windowDurationMins:10080,usedPercent:80,resetsAt:1111111112}}}};
let q=quotaFrom(resp);
assert.equal(q.fiveHour.remaining,95);assert.equal(q.weekly.remaining,20);
assert.equal(q.weekly.resetsAt,1111111112);
q=quotaFrom({rateLimits:{primary:{windowDurationMins:10080,usedPercent:25}}});
assert.equal(q.fiveHour,null);assert.equal(q.weekly.remaining,75);
q=quotaFrom({rateLimitsByLimitId:{codex:{primary:{windowDurationMins:300,usedPercent:128},secondary:{windowDurationMins:10080,usedPercent:-10}}}});
assert.equal(q.fiveHour.remaining,0);assert.equal(q.weekly.remaining,100);
q=quotaFrom({});assert.equal(q.fiveHour,null);assert.equal(q.weekly,null);
console.log('4 组数据解析测试通过');

const {readEvidence}=require('../agent.cjs');
const {registerAgent}=require('../setup.cjs');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {DatabaseSync}=require('node:sqlite');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'mcub-evidence-'));
const a='11111111-1111-1111-1111-111111111111',b='22222222-2222-2222-2222-222222222222',c='33333333-3333-3333-3333-333333333333';
const cloud='chatgpt:conversation:',local='local:';
try{
  fs.mkdirSync(path.join(root,'sqlite'));
  let db=new DatabaseSync(path.join(root,'sqlite','codex.db'));
  db.exec('CREATE TABLE local_thread_catalog(thread_id TEXT,source_kind TEXT,conversation_origin TEXT,title TEXT)');
  const ins=db.prepare('INSERT INTO local_thread_catalog VALUES(?,?,?,?)');
  ins.run(a,'chatgpt','tpp','private');ins.run(b,'chatgpt',null,'private');ins.run(cloud+c,'local','tpp','private');db.close();
  db=new DatabaseSync(path.join(root,'state_5.sqlite'));db.exec('CREATE TABLE threads(id TEXT,tokens_used INTEGER,title TEXT)');
  db.prepare('INSERT INTO threads VALUES(?,?,?)').run(a,20,'private');db.prepare('INSERT INTO threads VALUES(?,?,?)').run(b,0,'private');db.close();
  const req={cloud:[cloud+a,cloud+b,cloud+c,'bad'],local:[local+a,local+b]};
  assert.deepEqual(readEvidence(req,root),{work:[cloud+a],local:[local+a],catalog:'ok',localDb:'ok'});
  db=new DatabaseSync(path.join(root,'state_6.sqlite'));db.exec('CREATE TABLE unrelated(id TEXT)');db.close();
  assert.equal(readEvidence(req,root).localDb,'unavailable');assert.deepEqual(readEvidence(req,root).local,[]);
}finally{fs.rmSync(root,{recursive:true,force:true});}
function fixture(scenario){
  let pid=['existing','delayed-stop','vanish','stuck'].includes(scenario)?100:0;
  let registered=pid>0, removing=0, boots=0, calls=[];
  const run=(cmd,args)=>{
    const op=args[0];calls.push(args.join(' '));
    if(op==='enable')return {status:0};
    if(op==='print'){
      if(removing>0&&!--removing){registered=false;pid=0;}
      return {status:registered?0:1,stdout:registered?`state = ${pid?'running':'waiting'}\n\tpid = ${pid}\n`:''};
    }
    if(op==='bootout'){
      if(scenario==='stuck')return {status:5,stderr:'cannot stop'};
      removing=4;return {status:0};
    }
    if(op==='bootstrap'){
      boots++;
      if(scenario==='hard-fail')return {status:5,stderr:'bootstrap error'};
      if(scenario==='race'&&boots===1){registered=true;pid=0;removing=3;return {status:5,stderr:'bootstrap error'};}
      registered=true;pid=200;return {status:0};
    }
    if(op==='kickstart'){
      if(scenario==='vanish'&&args[1]==='-k'){registered=false;pid=0;return {status:1,stderr:'Could not find service'};}
      if(!registered)return {status:1,stderr:'Could not find service'};
      pid=200;return {status:0};
    }
    throw Error(op);
  };
  return {run,calls};
}
for(const scenario of ['fresh','existing','delayed-stop','race','vanish']){
  const f=fixture(scenario);
  registerAgent(f.run,'gui/501','test','/tmp/test.plist',{reloadConfig:!['existing','vanish'].includes(scenario),wait:()=>{}});
  assert.equal(f.calls[0],'enable gui/501/test');
  if(scenario==='existing')assert.ok(!f.calls.some(x=>x.startsWith('bootout')||x.startsWith('bootstrap')));
  if(scenario==='delayed-stop')assert.ok(f.calls.indexOf('bootstrap gui/501 /tmp/test.plist')>f.calls.indexOf('bootout gui/501/test')+4);
  if(['race','vanish'].includes(scenario))assert.ok(f.calls.some(x=>x.startsWith('bootstrap')));
}
const f=fixture('hard-fail');assert.throws(()=>registerAgent(f.run,'gui/501','test','/tmp/test.plist',{wait:()=>{}}),/bootstrap error/);
const stuck=fixture('stuck');assert.throws(()=>registerAgent(stuck.run,'gui/501','test','/tmp/test.plist',{wait:()=>{}}),/cannot stop/);
assert.ok(!stuck.calls.some(x=>x.startsWith('bootstrap')));
console.log('PASS: exact catalog origin, local usage, unknown schema fail closed, fresh install, same-config restart, delayed removal, transient bootstrap conflict, disappearing service, hard failure');
