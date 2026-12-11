from pathlib import Path
from playwright.sync_api import sync_playwright
source=Path(__file__).resolve().parents[1]/'renderer.js'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1200,'height':800})
    def row(key,title,extra=''):
        return f'<div class="row" {extra}><div id="{key}" data-thread-title-trigger="true"><span data-thread-title="true" data-marquee-text="true" id="ui-{key}"><span><span data-marquee-content="true"><span><span>{title}</span></span></span></span></span></div></div>'
    page.set_content('''<html><head><style>body{margin:0;background:#212121;color:white;font:15px sans-serif}aside{width:407px;height:100vh;position:relative}section{padding:8px}.row{display:flex;width:390px;height:32px;align-items:center}[data-thread-title-trigger]{display:flex;align-items:center;width:370px;height:20px}#account{position:absolute;bottom:0;width:390px;height:50px}</style></head><body><aside data-testid="sidebar"><section data-app-action-sidebar-section data-app-action-sidebar-section-heading="projects"><button data-app-action-sidebar-section-toggle><span>项目</span></button>'''+row('project','Sample project conversation')+'''</section><section data-app-action-sidebar-section data-app-action-sidebar-section-heading="recent"><button data-app-action-sidebar-section-toggle><span>最近</span></button>'''+row('gauge','Sample conversation A','aria-current="page"')+row('earbuds','Sample conversation B')+row('native','Native work','data-thread-id="11111111-1111-1111-1111-111111111111" data-thread-mode="work"')+'''</section><button id="account" data-testid="account-menu-button">Account</button></aside></body></html>''')
    page.evaluate("Object.defineProperty(window, 'localStorage', {value: {data: {}, getItem(k){return this.data[k] ?? null}, setItem(k,v){this.data[k]=v}}})")
    page.add_script_tag(path=str(source))
    def marked():return page.locator('[data-mcub-work-marker="true"]').evaluate_all('(els)=>els.map(e=>e.id)')
    def status():return page.evaluate('window.__modernCodexUsageBadge.status().workMarkers')
    assert status()['rows']==4,status();assert status()['recentsRecognized'];assert status()['stableIds']==1
    assert marked()==['native'],marked()
    assert page.evaluate('window.__modernCodexUsageBadge.learnTitle("Sample conversation A","work")')['ok']
    assert marked()==['gauge','native'],marked()
    assert page.evaluate("getComputedStyle(document.querySelector('#gauge'),'::before').backgroundColor")=='rgb(234, 179, 8)'
    assert page.evaluate('window.__modernCodexUsageBadge.learnTitle("Sample project conversation","work")')['ok']
    assert marked()==['project','gauge','native'],marked()
    page.evaluate('window.__modernCodexUsageBadge.destroy()');page.add_script_tag(path=str(source));assert marked()==['project','gauge','native'],marked()
    page.locator('#native').evaluate("el=>el.parentElement.setAttribute('data-thread-mode','chat')")
    page.wait_for_timeout(1800);assert marked()==['project','gauge','native'],marked()
    assert page.evaluate('window.__modernCodexUsageBadge.learnTitle("Sample conversation A","chat")')['ok']
    assert marked()==['project','native'],marked()
    assert page.evaluate('window.__modernCodexUsageBadge.learnModes("work","current")')['ok']
    assert marked()==['project','gauge','native'],marked()
    page.locator('#earbuds').evaluate("el=>el.querySelector('[data-marquee-content]').textContent='Sample conversation A'")
    page.wait_for_timeout(1800);assert marked()==['project','native'],marked()
    assert not page.evaluate('window.__modernCodexUsageBadge.learnTitle("Sample conversation A","work")')['ok']
    page.evaluate('window.__modernCodexUsageBadge.destroy()');assert marked()==[]
    browser.close()
print('PASS: December fixture rows/recents, explicit mode, manual title, project, persistence, historical Work, active row, duplicate guard, cleanup')
