'''Exercise the actual Node marking command against a mock local CDP endpoint.'''
import asyncio, json
from pathlib import Path
from websockets.asyncio.server import serve
from websockets.http11 import Response
from websockets.datastructures import Headers
root=Path(__file__).resolve().parents[1]
state={'case':'success','probes':0}
async def http(conn, req):
    if req.path=='/json/list':
        body=json.dumps([{'type':'page','url':'app://-/index.html','webSocketDebuggerUrl':'ws://127.0.0.1:39222/mock'}]).encode()
        return Response(200,'OK',Headers({'Content-Type':'application/json','Content-Length':str(len(body))}),body)
async def ws(sock):
    msg=json.loads(await sock.recv()); expr=msg['params']['expression']; case=state['case']
    if expr.startswith('JSON.stringify'):
        state['probes']+=1
        v='1.1.0' if case=='stale' and state['probes']==1 else '1.2.0'
        value=json.dumps({'version':v,'learnTitle':'undefined' if v=='1.1.0' else 'function','learnModes':'function'})
        result={'result':{'value':value}}
    elif case=='exception':
        result={'exceptionDetails':{'exception':{'description':'TypeError: example failure\n stack'}}}
    else:
        assert 'learnTitle' in expr and 'Sample conversation A' in expr and '1.2.0' in expr
        result={'result':{'value':{'ok':True,'marked':1}}}
    await sock.send(json.dumps({'id':msg['id'],'result':result}));await sock.wait_closed()
async def run(case):
    state.update(case=case,probes=0)
    p=await asyncio.create_subprocess_exec('node',str(root/'setup.cjs'),'work-title','Sample conversation A',stdout=asyncio.subprocess.PIPE,stderr=asyncio.subprocess.PIPE)
    o,e=await asyncio.wait_for(p.communicate(),30); output=(o+e).decode()
    if case=='exception': assert p.returncode==1 and 'TypeError: example failure' in output,output
    else:
        assert p.returncode==0 and '标记已更新' in output,output
        if case=='stale': assert '窗口当前版本：1.1.0' in output and state['probes']>=2,output
async def main():
    async with serve(ws,'127.0.0.1',39222,process_request=http):
        for case in ('success','stale','exception'):await run(case)
    print('PASS: actual Node command success, stale renderer recovery, CDP exception reporting (mock endpoint)')
asyncio.run(main())
