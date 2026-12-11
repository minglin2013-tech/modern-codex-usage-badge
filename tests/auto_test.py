from pathlib import Path
from playwright.sync_api import sync_playwright
source=Path(__file__).resolve().parents[1]/'renderer.js'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1200,'height':800})
    def row(key,title,extra=''):
        return f'<div class="row" {extra}><div id="{key}" data-thread-title-trigger="true"><span data-thread-title="true"><span data-marquee-content="true">{title}</span></span></div></div>'
    page.set_content('''<html><head><style>body{margin:0}aside{width:407px;height:100vh;position:relative}section{padding:8px}.row{display:flex;width:390px;height:32px;align-items:center}[data-thread-title-trigger]{display:flex;align-items:center;width:370px;height:20px}#account{position:absolute;bottom:0;width:390px;height:50px}</style></head><body><aside data-testid="sidebar"><section id="recent" data-app-action-sidebar-section><button data-app-action-sidebar-section-toggle><span>最近</span></button>'''+row('work','Sample work')+row('chat','Sample chat')+row('unknown','Work GPT-6.1 example')+row('fiber','Historical sample')+row('filter','Filter sample','data-row-key="recent:44444444-4444-4444-4444-444444444444"')+'''</section><button id="account" data-testid="account-menu-button">Account</button></aside></body></html>''')
    page.evaluate('''()=>{Object.defineProperty(window,'localStorage',{value:{data:{},getItem(k){return this.data[k]??null},setItem(k,v){this.data[k]=v}}});document.querySelector('#work').__reactProps$test={thread:{id:'11111111-1111-1111-1111-111111111111',mode:'work'}};document.querySelector('#chat').__reactProps$test={thread:{id:'22222222-2222-2222-2222-222222222222',mode:'chat'}};document.querySelector('#fiber').__reactFiber$test={memoizedProps:{},return:{memoizedProps:{conversation:{id:'33333333-3333-3333-3333-333333333333',title:'Historical sample',mode:'chat',hasEverUsedWork:true}}}};document.querySelector('#unknown').__reactProps$test={thread:{model:'gpt-6.1',tokens:99999}}}''')
    page.add_script_tag(path=str(source))
    def marked():return page.locator('[data-mcub-work-marker="true"]').evaluate_all('(els)=>els.map(e=>e.id)')
    def status():return page.evaluate('window.__modernCodexUsageBadge.status().workMarkers')
    assert marked()==['work','fiber'],(marked(),status())
    assert status()['autoProps']==2,status()
    page.evaluate("document.querySelector('#work').__reactProps$test.thread.mode='chat'")
    page.wait_for_timeout(1700);assert marked()==['work','fiber'],marked()
    page.evaluate("document.querySelector('#recent').setAttribute('data-recents-filter','work')")
    page.wait_for_timeout(1700);assert marked()==['work','unknown','fiber','filter'],(marked(),status())
    page.evaluate("document.querySelector('#recent').removeAttribute('data-recents-filter')")
    page.wait_for_timeout(1700);assert marked()==['work','fiber','filter'],(marked(),status())
    page.evaluate('window.__modernCodexUsageBadge.destroy()');page.add_script_tag(path=str(source));assert marked()==['work','fiber','filter'],marked()
    # Real native key families; no mode props or manual titles required.
    page.evaluate('window.__modernCodexUsageBadge.destroy()')
    page.evaluate("""()=>{let rows=document.querySelector('#recent');rows.innerHTML='<button data-app-action-sidebar-section-toggle><span>最近</span></button>';const make=(id,attr)=>{rows.insertAdjacentHTML('beforeend',`<div class="row" ${attr}><div id="${id}" data-thread-title-trigger="true"><span data-thread-title="true">${id}</span></div></div>`)};make('cloudWork','data-sidebar-chatgpt-conversation-key="chatgpt:conversation:11111111-1111-1111-1111-111111111111"');make('cloudChat','data-sidebar-chatgpt-conversation-key="chatgpt:conversation:22222222-2222-2222-2222-222222222222"');make('localWork','data-app-action-sidebar-thread-id="local:33333333-3333-3333-3333-333333333333" data-app-action-sidebar-thread-kind="local" data-app-action-sidebar-thread-host-id="local"');make('remote','data-app-action-sidebar-thread-id="local:44444444-4444-4444-4444-444444444444" data-app-action-sidebar-thread-kind="local" data-app-action-sidebar-thread-host-id="remote"');}""")
    page.add_script_tag(path=str(source))
    req=page.evaluate('window.__modernCodexUsageBadge.requestedEvidence()')
    assert req=={'cloud':['chatgpt:conversation:11111111-1111-1111-1111-111111111111','chatgpt:conversation:22222222-2222-2222-2222-222222222222'],'local':['local:33333333-3333-3333-3333-333333333333']},req
    page.evaluate("window.__modernCodexUsageBadge.setNativeEvidence({work:['chatgpt:conversation:11111111-1111-1111-1111-111111111111'],local:['local:33333333-3333-3333-3333-333333333333','local:44444444-4444-4444-4444-444444444444'],catalog:'ok',localDb:'ok'})")
    assert marked()==['cloudWork','localWork'],(marked(),status())
    assert status()['catalogWork']==1 and status()['localCodex']==1 and status()['stableIds']==4,status()
    page.evaluate('window.__modernCodexUsageBadge.destroy()');page.add_script_tag(path=str(source));assert marked()==['cloudWork'],marked()
    browser.close()
print('PASS: automatic row props, bounded historical metadata, explicit filter, ID persistence, unknown model/token exclusion')
