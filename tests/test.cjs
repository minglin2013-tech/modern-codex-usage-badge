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
function fixture(scenario){let registered=scenario==='existing'||scenario==='bootout-fails',calls=[];const run=(cmd,args)=>{const op=args[0];calls.push(op);if(op==='enable')return {status:0};if(op==='print')return {status:registered?0:1};if(op==='bootout'){if(scenario==='bootout-fails')return {status:5};registered=false;return {status:0};}if(op==='bootstrap'){if(scenario==='race'){registered=true;return {status:5};}if(scenario==='hard-fail')return {status:5,stderr:'bootstrap error'};registered=true;return {status:0};}if(op==='kickstart')return {status:registered?0:1};throw Error(op);};return {run,calls};}
for(const scenario of ['fresh','existing','bootout-fails','race']){const f=fixture(scenario);registerAgent(f.run,'gui/501','test','/tmp/test.plist');assert.equal(f.calls[0],'enable');if(['bootout-fails','race'].includes(scenario))assert.ok(f.calls.includes('kickstart'));}
const f=fixture('hard-fail');assert.throws(()=>registerAgent(f.run,'gui/501','test','/tmp/test.plist'),/bootstrap error/);
console.log('PASS: exact catalog origin, local positive usage, unknown schema fail closed, launchctl registration/recovery');
