/* Modern Codex Usage Badge – rendering layer; injected only into the local ChatGPT desktop renderer. */
(() => {
  'use strict';
  const VERSION = '1.2.1';
  const NS = '__modernCodexUsageBadge';
  if (window[NS]?.version === VERSION) { window[NS].place(); return; }
  window[NS]?.destroy?.();

  const root = document.createElement('section');
  root.id = 'modern-codex-usage-badge';
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', 'Codex 剩余额度');
  root.innerHTML = [
    '<div class="mcub-item" role="meter" aria-label="5小时额度" aria-valuemin="0" aria-valuemax="100" data-window="short">',
    '<svg viewBox="0 0 40 40" aria-hidden="true"><circle class="mcub-track" cx="20" cy="20" r="16" pathLength="100"/><circle class="mcub-value" cx="20" cy="20" r="16" pathLength="100" /></svg>',
    '<div class="mcub-details"><div class="mcub-label">5 小时</div><div class="mcub-number">—</div></div></div>',
    '<div class="mcub-line"></div>',
    '<div class="mcub-item" role="meter" aria-label="每周额度" aria-valuemin="0" aria-valuemax="100" data-window="weekly">',
    '<svg viewBox="0 0 40 40" aria-hidden="true"><circle class="mcub-track" cx="20" cy="20" r="16" pathLength="100"/><circle class="mcub-value" cx="20" cy="20" r="16" pathLength="100" /></svg>',
    '<div class="mcub-details"><div class="mcub-label">每周</div><div class="mcub-number">—</div></div></div>'
  ].join('');
  const style = document.createElement('style');
  style.id = 'modern-codex-usage-badge-css';
  style.textContent = `
    #modern-codex-usage-badge {
      --mcub-bg: #2b2b2e; --mcub-border: rgba(255,255,255,.13); --mcub-text: #efefef;
      --mcub-sub: #a3a3a8; --mcub-track: #55555a;
      position: fixed !important; z-index: 20; display: flex; align-items:center;
      box-sizing: border-box; height: 66px; max-width: calc(100vw - 24px);
      padding: 9px 11px; gap: 9px; border-radius: 14px;
      border: 1px solid var(--mcub-border); background: var(--mcub-bg);
      color: var(--mcub-text); box-shadow: 0 4px 16px rgba(0,0,0,.16);
      font-family: -apple-system, BlinkMacSystemFont, sans-serif;
      user-select:none; pointer-events:none; line-height: 1.1;
      -webkit-app-region: no-drag; font-variant-numeric: tabular-nums;
    }
    #modern-codex-usage-badge, #modern-codex-usage-badge * { box-sizing: border-box; }
    #modern-codex-usage-badge .mcub-item { display:flex; flex:1; align-items:center; gap:8px; min-width:0; }
    #modern-codex-usage-badge svg { flex:0 0 34px; width:34px; height:34px; transform:rotate(-90deg); overflow:visible; }
    #modern-codex-usage-badge circle { fill:none; stroke-width:4; }
    #modern-codex-usage-badge .mcub-track { stroke:var(--mcub-track); opacity:.65; }
    #modern-codex-usage-badge .mcub-value { stroke:#22ce8f; stroke-linecap:round; stroke-dasharray:100; stroke-dashoffset:100; transition:stroke-dashoffset 300ms ease; }
    #modern-codex-usage-badge .mcub-label { font-size:11px; color:var(--mcub-sub); margin-bottom:5px; white-space:nowrap; }
    #modern-codex-usage-badge .mcub-number { font-size:15px; font-weight:650; white-space:nowrap; }
    #modern-codex-usage-badge .mcub-details { min-width:0; }
    #modern-codex-usage-badge .mcub-line { width:1px; height:30px; flex:0 0 1px; background:var(--mcub-border); }
    html[data-theme="light"] #modern-codex-usage-badge, html.light #modern-codex-usage-badge { --mcub-bg:#f7f7f8; --mcub-border:#00000020; --mcub-text:#22252a; --mcub-sub:#65676c; --mcub-track:#c5d6cf; }
    @media (max-width:480px) { #modern-codex-usage-badge { gap:6px; padding:8px; } #modern-codex-usage-badge .mcub-item { gap:5px; } #modern-codex-usage-badge svg { width:29px; height:29px; flex-basis:29px; } }
    [data-mcub-work-marker="true"]::before {
      content: "" !important; display: inline-block !important;
      position: static !important; width: 7px !important; height: 7px !important;
      min-width: 7px !important; flex: 0 0 7px !important;
      border-radius: 50% !important; background: #eab308 !important;
      margin-right: 7px !important; vertical-align: middle;
      align-self: center; pointer-events: none !important;
    }
    @media (prefers-reduced-motion: reduce) { #modern-codex-usage-badge .mcub-value { transition:none; } }
  `;

  let lastUpdated = 0, lastData = null, pending = false, disposed = false;
  let quietUntil = 0, quietTimer = null;
  const isVisible = el => { if (!el?.isConnected) return false; const r=el.getBoundingClientRect(); return r.width>20&&r.height>18&&getComputedStyle(el).visibility!=='hidden'; };
  function profileAnchor() {
    const W=innerWidth,H=innerHeight;
    const known = ['[data-testid="account-menu-button"]','[data-testid="profile-button"]','[aria-label="Account menu"]','[aria-label="Profile menu"]','[data-testid="user-menu-button"]'];
    const options = known.flatMap(s => [...document.querySelectorAll(s)]).filter(el => { if (!isVisible(el)) return false; const r=el.getBoundingClientRect(); return r.left<Math.min(550,W*.57)&&r.top>H-155&&r.bottom<=H+2; });
    const images = [...document.querySelectorAll('img')].filter(el => {
      if (!isVisible(el) || root.contains(el)) return false;
      const r=el.getBoundingClientRect();
      return r.left<Math.min(550,W*.57) && r.top>H-155 && r.bottom<=H+1 && r.width>=20&&r.width<=80&&r.height<=80;
    });
    const buttons = [...document.querySelectorAll('button,[role="button"]')].filter(el => {
      if (!isVisible(el) || root.contains(el)) return false;
      const r=el.getBoundingClientRect();
      return r.left<Math.min(550,W*.57) && r.top>H-150 && r.bottom<=H+1 && r.height>=30 && r.height<=100 && /account|profile|user|账户|账号|个人资料|个人中心/i.test((el.getAttribute('aria-label')||'')+' '+(el.getAttribute('data-testid')||''));
    });
    const candidate = options[0] || buttons.sort((a,b)=>b.getBoundingClientRect().top-a.getBoundingClientRect().top)[0] || images[0];
    if (!candidate) return null;
    let row = candidate;
    let best = null;
    for (let i=0; i<7 && row && row!==document.body; i++, row=row.parentElement) {
      const r=row.getBoundingClientRect();
      if (r.left>=-1 && r.left<65 && r.width>=170 && r.width<=Math.min(850,W*.7) && r.height>=44 && r.height<=115 && r.top>H-170) best=row;
    }
    return best || candidate;
  }
  function sidebarWidth() {
    for (const s of ['[data-testid="sidebar"]','[data-testid="main-sidebar"]','aside','nav[aria-label*="sidebar" i]']) {
      const node = [...document.querySelectorAll(s)].find(el => {
        const r=el.getBoundingClientRect(); return r.left<60 && r.width>=190 && r.width<=850 && r.height>=innerHeight*.6;
      });
      if (node) return node.getBoundingClientRect().width;
    }
    return Math.min(330,Math.max(220,innerWidth*.27));
  }
  // In v1.0.1 generic dialogs and offscreen/native usage text could trigger a
  // permanent false positive. Avoid DOM-wide menu detection: the badge sits
  // below the native popover stacking layer and never captures pointer events.
  // We only hide it when the actual account trigger reports expanded/open.
  function accountMenuIsOpen(anchor) {
    const trigger = anchor?.closest?.('[aria-expanded], [data-state]') ||
      anchor?.querySelector?.('[aria-expanded], [data-state]');
    if (!trigger) return false;
    const expanded = trigger.getAttribute('aria-expanded');
    const state = trigger.getAttribute('data-state');
    return expanded === 'true' || state === 'open';
  }
  let lastPlacementReason = '尚未定位';
  function place() {
    if (disposed || !document.body) return;
    if (!style.isConnected) (document.head || document.documentElement).appendChild(style);
    if (!root.isConnected) document.body.appendChild(root); // Outside the React tree.
    const anchor = profileAnchor();
    const r = anchor?.getBoundingClientRect();
    // Avoid guessing an overlay location after an unexpected sidebar update.
    if (!r || r.width < 175) {
      lastPlacementReason = '未定位到账户行（客户端 DOM 结构可能已变化）';
      root.style.visibility = 'hidden';
      return;
    }
    if (accountMenuIsOpen(anchor)) {
      lastPlacementReason = '账户菜单打开';
      root.style.visibility = 'hidden';
      return;
    }
    if (Date.now() < quietUntil) {
      lastPlacementReason = '侧边栏刚发生滚动（短暂隐藏）';
      root.style.visibility = 'hidden';
      return;
    }
    const width = Math.max(205, Math.min(330, r.width - 20));
    const left = Math.max(10, r.left + 10);
    const top = Math.max(12, r.top - 76);
    root.style.width = width + 'px';
    root.style.left = left + 'px';
    root.style.top = top + 'px';
    root.style.visibility = 'visible';
    lastPlacementReason = '显示正常';
  }
  function suppressBriefly() {
    quietUntil = Date.now() + 900;
    root.style.visibility = 'hidden';
    if (quietTimer) clearTimeout(quietTimer);
    quietTimer = setTimeout(() => { if (!disposed) place(); }, 940);
  }
  // While scrolling chat history, temporarily get out of the way so the last
  // items remain readable. Also ensures that hovering over the noninteractive
  // badge never prevents clicks on the underlying native controls.
  function onScroll(event) {
    if (event.target instanceof Element) {
      const r = event.target.getBoundingClientRect();
      if (r.left < sidebarWidth() + 20) suppressBriefly();
    }
  }
  function onInteraction() {
    setTimeout(() => { if (!disposed) place(); }, 30);
    setTimeout(() => { if (!disposed) place(); }, 150);
  }
  function paint(data) {
    lastData = data;
    lastUpdated = data?.updatedAt || Date.now();
    for(const [windowKey,field] of [['short','fiveHour'],['weekly','weekly']]) {
      const el = root.querySelector(`[data-window="${windowKey}"]`);
      const v = data?.[field];
      const pct = (v && Number.isFinite(v.remaining)) ? Math.round(Math.min(100,Math.max(0,v.remaining))) : null;
      el.querySelector('.mcub-number').textContent = pct===null ? '—' : pct+'%';
      const color = pct===null ? '#888b92' : pct<10 ? '#f2776b' : pct<=50 ? '#e4b55f' : '#22ce8f';
      const ring=el.querySelector('.mcub-value');ring.style.stroke=color;
      ring.style.strokeDashoffset=String(100-(pct||0));ring.style.opacity=pct===null?'0.4':'1';
      if(pct===null)el.removeAttribute('aria-valuenow');else el.setAttribute('aria-valuenow',String(pct));
      const reset=v?.resetsAt ? new Date(v.resetsAt*1000).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}) : '';
      const desc=pct===null?'暂未取得额度':`剩余 ${pct}%`;
      el.title=`${windowKey==='short'?'5小时':'每周'}额度：${desc}${reset?'，'+reset+' 重置':''}`;
    }
    root.title = data?.error ? `Codex 额度无法读取：${data.error}` : 'Codex 额度（不包含普通 ChatGPT 聊天用量）';
  }
  function expire() {
    if(lastData && Date.now()-lastUpdated>150000 && !lastData.error){
      paint({fiveHour:null,weekly:null,error:'超过 150 秒未刷新',updatedAt:Date.now()});
    }
  }

  // Work dots: positive evidence only. Never infer mode from title, model,
  // icons, usage quota or a conversation's text. Read only allowlisted, row-local props.
  const MARK = 'data-mcub-work-marker';
  const STORAGE = 'mcub.work-id-map.v1';
  const ID = /^(?:(?:local:|chatgpt:conversation:)?[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|(?:thread|conv|conversation|chat|work)_[A-Za-z0-9_-]{8,128})$/i;
  const ROW_ATTRS = ['data-conversation-id','data-thread-id','data-chat-id','data-session-id'];
  const MODE_ATTRS = ['data-conversation-mode','data-thread-mode','data-chat-mode','data-conversation-type','data-thread-type','data-mode','data-harness-id','data-session-mode'];
  const ROW_SELECTOR = 'a[href], [data-row-key], [data-session-id], [data-conversation-id], [data-thread-id], [data-chat-id], [data-testid^="conversation-item-"], [data-testid^="thread-item-"]';
  const RECENTS_SELECTOR = '[data-testid="recents-list"], [data-testid="recent-conversations"], [data-testid="recent-conversations-list"], [data-testid="recent-threads"], [data-testid="recent-threads-list"], [data-testid="conversation-list"], [data-testid="chat-history"], [aria-label="Recents"], [aria-label="Recent conversations"], [aria-label="最近记录"], [aria-label="最近对话"], [aria-label="最近紀錄"], [aria-label="最近對話"]';
  const selected = new Map();
  const TITLE_STORAGE = 'mcub.confirmed-title-map.v1';
  const confirmedTitles = new Map();
  const normalizeTitle = s => (s || '').replace(/\s+/g, ' ').trim();
  const validTitle = s => typeof s==='string' && s.length>0 && s.length<=500;
  try {
    for(const [title,mode] of Object.entries(JSON.parse(localStorage.getItem(TITLE_STORAGE)||'{}')))
      if(validTitle(title)&&mode==='work')confirmedTitles.set(title,mode);
  } catch {}
  let markerStats = {rows:0, explicitWork:0, explicitChat:0, learnedWork:0, marked:0, unknown:0, recentsRecognized:false, stored:0, storageAvailable:true};
  try {
    const previous=JSON.parse(localStorage.getItem(STORAGE)||'{}');
    for(const [id,mode] of Object.entries(previous)) if(ID.test(id)&&(mode==='work'||mode==='chat')) selected.set(id,mode);
  } catch { markerStats.storageAvailable=false; }
  function persistModes() {
    try { localStorage.setItem(STORAGE,JSON.stringify(Object.fromEntries(selected))); localStorage.setItem(TITLE_STORAGE,JSON.stringify(Object.fromEntries(confirmedTitles))); markerStats.storageAvailable=true; }
    catch { markerStats.storageAvailable=false; }
  }
  const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
  const NATIVE_ROW = '[data-sidebar-chatgpt-conversation-key],[data-app-action-sidebar-thread-id]';
  let nativeSnapshot = {work:new Set(),local:new Set(),catalog:'waiting',localDb:'waiting'};
  function nativeKey(el) {
    const chat=el.getAttribute('data-sidebar-chatgpt-conversation-key')||'';
    const thread=el.getAttribute('data-app-action-sidebar-thread-id')||'';
    const c=chat.match(/^chatgpt:conversation:([0-9a-f-]+)$/i);
    const t=thread.match(/^(local|chatgpt:conversation):([0-9a-f-]+)$/i);
    const ck=c&&UUID.test(c[1])?'chatgpt:conversation:'+c[1].toLowerCase():null;
    const tk=t&&UUID.test(t[2])?t[1].toLowerCase()+':'+t[2].toLowerCase():null;
    return ck&&tk&&ck!==tk?null:ck||tk;
  }
  function rowID(el) {
    const native=nativeKey(el);if(native)return native;
    for(const a of ROW_ATTRS) {const value=el.getAttribute(a);if(value&&ID.test(value))return value;}
    const key=el.getAttribute('data-row-key')||'';
    const km=key.match(/^(?:recent|session|thread|conversation):(.+)$/);
    if(km&&ID.test(km[1]))return km[1];
    const testid=el.getAttribute('data-testid')||'';
    const stripped=testid.replace(/^(?:conversation-item|thread-item)-/,'');
    if(stripped!==testid&&ID.test(stripped))return stripped;
    if(!el.matches('a[href]'))return null;
    try {
      const u=new URL(el.getAttribute('href'),location.href);
      if(u.origin!==location.origin || u.protocol!==location.protocol || u.host!==location.host)return null;
      const routes=[u.pathname,u.hash.replace(/^#(?:!)?/,'')];
      for(const route of routes){const m=route.match(/(?:^|\/)(?:c|chat|chats|conversation|conversations|thread|threads|work)\/([^/?#]+)(?:[/?#]|$)/i);if(m&&ID.test(m[1]))return m[1];}
      for(const param of ['conversationId','threadId','chatId']){const value=u.searchParams.get(param);if(value&&ID.test(value))return value;}
    } catch {}
    return null;
  }
  // Only read own data properties; no getters, global stores, message text, or network interception.
  function own(obj,key){
    if(!obj||typeof obj!=='object')return undefined;
    try{return Object.getOwnPropertyDescriptor(obj,key)?.value;}catch{return undefined;}
  }
  const MODE_KEYS=['mode','conversationMode','threadMode','chatMode','sessionMode','conversationType','threadType','harnessId'];
  const HISTORY_KEYS=['hasEverUsedWork','hasUsedWork','usedWork','workModeUsed'];
  const ID_KEYS=['conversationId','threadId','chatId','sessionId'];
  const RECORD_KEYS=['thread','conversation','session','item','threadMetadata','conversationMetadata'];
  function asMode(v){return typeof v==='string'&&/^(work|chat)$/i.test(v.trim())?v.trim().toLowerCase():null;}
  function nativeEvidence(nodes){
    const ids=new Set(), nativeIds=new Set(), modes=new Set();let history=false,propsWork=false;
    function scan(record,nested){
      if(!record||typeof record!=='object'||Array.isArray(record))return;
      for(const k of ID_KEYS.concat(nested?['id']:[])){const v=own(record,k);if(typeof v==='string'&&ID.test(v))ids.add(v);}
      for(const k of MODE_KEYS.concat(nested?['type']:[])){const m=asMode(own(record,k));if(m){modes.add(m);if(m==='work')propsWork=true;}}
      for(const k of HISTORY_KEYS)if(own(record,k)===true){history=true;propsWork=true;}
    }
    for(const el of nodes){
      for(const k of ['data-has-ever-used-work','data-has-used-work','data-used-work'])if(el.getAttribute(k)==='true')history=true;
      for(const k of MODE_ATTRS){const m=asMode(el.getAttribute(k));if(m)modes.add(m);}
      const nk=nativeKey(el);if(nk)nativeIds.add(nk);
      const id=rowID(el);if(id)ids.add(id);
      // React DOM's own props attached to this row only. This is an optional,
      // version-sensitive fallback, not a documented ChatGPT metadata API.
      const key=Object.getOwnPropertyNames(el).find(k=>k.startsWith('__reactProps$'));
      const props=key?own(el,key):null;
      scan(props,false);
      for(const k of RECORD_KEYS)scan(own(props,k),true);
      // A composite row may hold its conversation object one or two layers
      // above the host DOM node. Inspect only named records with an exact
      // row identity; never traverse application stores or child trees.
      const titleNode=el.matches(TITLE_SELECTOR)?el:el.querySelector(TITLE_SELECTOR);
      const rowTitle=normalizeTitle(titleNode?.querySelector('[data-marquee-content="true"]')?.textContent||titleNode?.textContent);
      const fiberKey=Object.getOwnPropertyNames(el).find(k=>k.startsWith('__reactFiber$'));
      let fiber=fiberKey?own(el,fiberKey):null;
      for(let depth=0;fiber&&depth<5;depth++,fiber=own(fiber,'return')){
        const fp=own(fiber,'memoizedProps');
        if(['threads','conversations','items','sessions'].some(k=>Array.isArray(own(fp,k))))break;
        for(const k of RECORD_KEYS){
          const record=own(fp,k);if(!record||typeof record!=='object')continue;
          const rid=own(record,'id')||ID_KEYS.map(key=>own(record,key)).find(v=>typeof v==='string'&&ID.test(v));
          const rt=own(record,'title')||own(record,'name');
          if(typeof rid==='string'&&ID.test(rid)&&(ids.has(rid)||(typeof rt==='string'&&rowTitle&&normalizeTitle(rt)===rowTitle)))scan(record,true);
        }
      }
    }
    return {id:nativeIds.size===1?[...nativeIds][0]:nativeIds.size>1?null:ids.size===1?[...ids][0]:null,mode:history?'work':modes.size===1?[...modes][0]:modes.size>1?'conflict':null,propsWork,history};
  }
  function explicitMode(el,source){return nativeEvidence([...new Set([el,source])]).mode;}
  function withinSidebar(el,right) {
    if(!el?.isConnected||root.contains(el))return false;
    if(el.closest('[role="menu"],[role="dialog"],[role="listbox"],[role="tooltip"]'))return false;
    const r=el.getBoundingClientRect();
    return r.width>=90&&r.height>=18&&r.height<=120&&r.left>=-2&&r.left<right-45&&r.right<=right+25;
  }
  const TITLE_SELECTOR='[data-thread-title="true"]';
  const TRIGGER_SELECTOR='[data-thread-title-trigger="true"]';
  const SECTION_SELECTOR='section[data-app-action-sidebar-section]';
  function recentScope(el){
    if(el.closest(RECENTS_SELECTOR))return true;
    const section=el.closest(SECTION_SELECTOR);
    if(!section)return false;
    const heading=section.querySelector('[data-app-action-sidebar-section-toggle]');
    const name=normalizeTitle(heading?.querySelector('span')?.textContent || heading?.textContent || section.getAttribute('data-app-action-sidebar-section-heading')).toLowerCase();
    return /^(recent|recents|recent conversations|recent chats|最近|最近记录|最近对话|最近紀錄|最近記錄|最近對話)$/.test(name);
  }
  function nativeWorkFilter(el){
    if(!recentScope(el))return false;
    const scope=el.closest(SECTION_SELECTOR)||el.closest(RECENTS_SELECTOR);
    if(!scope)return false;
    // Only a selected, semantically identified native filter qualifies. A
    // visible Work label, a model name, or an open menu does not qualify.
    for(const key of ['data-recents-filter','data-active-filter','data-thread-filter'])if(asMode(scope.getAttribute(key))==='work')return true;
    const heading=scope.querySelector('[data-app-action-sidebar-section-toggle]')?.parentElement?.parentElement?.parentElement;
    if(!heading||!scope.contains(heading))return false;
    return [...heading.querySelectorAll('[data-filter="work"],[data-filter-value="work"],[data-recents-filter="work"]')].some(n=>n.matches('[aria-pressed="true"],[aria-selected="true"],[data-state="active"],[data-state="checked"]'));
  }
  function nativeAncestors(el){
    const nodes=[el];
    for(let p=el.parentElement,i=0;p&&i<7;i++,p=p.parentElement){
      if(p.matches(SECTION_SELECTOR)||p.querySelectorAll(TITLE_SELECTOR).length!==1)break;
      if(p===document.body||p===document.documentElement)break;
      nodes.push(p);
    }
    return nodes;
  }
  function collectRows() {
    const rows=new Map();
    const anchor=profileAnchor()?.getBoundingClientRect();
    const width=sidebarWidth();
    const right=anchor&&anchor.width>=175?Math.max(width,anchor.right):width;
    // Real December layout: title is a span nested in a dedicated flex trigger.
    // Never use generated title-span id as a conversation id.
    for(const titleNode of document.querySelectorAll(TITLE_SELECTOR)){
      const el=titleNode.closest(TRIGGER_SELECTOR);
      const section=el?.closest(SECTION_SELECTOR);
      if(!el||!section||el.querySelectorAll(TITLE_SELECTOR).length!==1)continue;
      const sr=section.getBoundingClientRect();
      if(sr.left< -2||sr.left>65||sr.width<100||sr.width>850||sr.right>Math.min(850,innerWidth*.75))continue;
      if(!withinSidebar(el,Math.max(right,sr.right)))continue;
      const ancestors=nativeAncestors(el);
      const nativeRow=el.closest(NATIVE_ROW);
      if(nativeRow&&section.contains(nativeRow)&&nativeRow.querySelectorAll(TITLE_SELECTOR).length===1&&!ancestors.includes(nativeRow))ancestors.push(nativeRow);
      const evidence=nativeEvidence(ancestors.concat(titleNode));
      const {id,mode}=evidence;
      const filterWork=nativeWorkFilter(el);
      const title=normalizeTitle(titleNode.querySelector('[data-marquee-content="true"]')?.textContent || titleNode.textContent);
      const localEligible=!!(id?.startsWith('local:')&&nativeRow&&nativeKey(nativeRow)===id&&nativeRow.getAttribute('data-app-action-sidebar-thread-kind')==='local'&&nativeRow.getAttribute('data-app-action-sidebar-thread-host-id')==='local');
      rows.set(el,{el,id,mode,title,ancestors,propsWork:evidence.propsWork,filterWork,localEligible});
    }
    // Retain older ID-based layout support, but do not double-mark a native title.
    for(const source of document.querySelectorAll(ROW_SELECTOR)){
      const id=rowID(source);if(!id)continue;
      const el=source.matches('a[href],button,[role="button"],[role="link"]')?source:
        source.closest('a[href],button,[role="button"],[role="link"]')||source;
      if(el.querySelector(TITLE_SELECTOR)||el.closest(TRIGGER_SELECTOR)||!withinSidebar(el,right))continue;
      const prior=rows.get(el),mode=explicitMode(el,source);
      if(prior&&prior.id!==id){prior.mode='conflict';continue;}
      if(prior){if(mode&&prior.mode&&mode!==prior.mode)prior.mode='conflict';else if(mode)prior.mode=mode;continue;}
      rows.set(el,{el,id,mode,title:'',ancestors:[el]});
    }
    return [...rows.values()];
  }
  function requestedEvidence(){
    const rows=collectRows();
    return {cloud:[...new Set(rows.map(r=>r.id).filter(id=>id?.startsWith('chatgpt:conversation:')))].slice(0,1000),local:[...new Set(rows.filter(r=>r.localEligible).map(r=>r.id))].slice(0,1000)};
  }
  function setNativeEvidence(snapshot){
    const allowed=requestedEvidence();
    nativeSnapshot={work:new Set((Array.isArray(snapshot?.work)?snapshot.work:[]).filter(id=>allowed.cloud.includes(id))),local:new Set((Array.isArray(snapshot?.local)?snapshot.local:[]).filter(id=>allowed.local.includes(id))),catalog:String(snapshot?.catalog||'unavailable'),localDb:String(snapshot?.localDb||'unavailable')};
    markerPaint();
  }
  function titleCounts(rows){const counts=new Map();for(const {title} of rows)if(validTitle(title))counts.set(title,(counts.get(title)||0)+1);return counts;}
  function markerPaint() {
    if(disposed)return;
    const rows=collectRows(),marked=new Set(),counts=titleCounts(rows);
    let explicitWork=0,explicitChat=0,learnedWork=0,unknown=0,changed=false,titleMarked=0,autoProps=0,autoFilter=0,catalogWork=0,localCodex=0;
    for(const {el,id,mode,title,propsWork,filterWork,localEligible} of rows){
      if(mode==='conflict'){unknown++;continue;}
      if(id&&nativeSnapshot.work.has(id)){catalogWork++;marked.add(el);if(selected.get(id)!=='work'){selected.set(id,'work');changed=true;}continue;}
      if(localEligible&&nativeSnapshot.local.has(id)){localCodex++;marked.add(el);continue;}
      if(mode==='work'||(mode===null&&filterWork)){
        if(mode==='work')explicitWork++;else autoFilter++;
        if(propsWork)autoProps++;marked.add(el);
        if(id&&selected.get(id)!=='work'){selected.set(id,'work');changed=true;}
      }else{
        if(mode==='chat')explicitChat++;
        // Historical Work evidence is retained even if the current mode is Chat.
        if(id&&selected.get(id)==='work'){learnedWork++;marked.add(el);}
        else if(counts.get(title)===1&&confirmedTitles.has(title)){titleMarked++;marked.add(el);if(id){selected.set(id,'work');confirmedTitles.delete(title);changed=true;}}
        else if(mode!=='chat')unknown++;
      }

    }
    if(changed)persistModes();
    for(const el of document.querySelectorAll('['+MARK+']'))if(!marked.has(el))el.removeAttribute(MARK);
    for(const el of marked)if(el.getAttribute(MARK)!=='true')el.setAttribute(MARK,'true');
    markerStats={rows:rows.length,stableIds:rows.filter(r=>r.id).length,explicitWork,explicitChat,learnedWork,titleMarked,autoProps,autoFilter,catalogWork,localCodex,catalog:nativeSnapshot.catalog,localDb:nativeSnapshot.localDb,nativeCloudIds:rows.filter(r=>r.id?.startsWith('chatgpt:conversation:')).length,nativeLocalIds:rows.filter(r=>r.localEligible).length,marked:marked.size,unknown,recentsRecognized:rows.some(r=>recentScope(r.el)),stored:selected.size,storedTitles:confirmedTitles.size,storageAvailable:markerStats.storageAvailable};
  }
  function activeRow(row){return row.ancestors.some(el=>el.matches('[aria-current="page"],[aria-current="true"],[aria-selected="true"],[data-state="active"]'));}
  function saveConfirmed(rows,all,mode){
    let count=0,conflicts=0,ambiguous=0;const counts=titleCounts(all);
    for(const {id,title,mode:explicit} of rows){
      if(explicit==='conflict'||(explicit==='work'&&mode==='chat')){conflicts++;continue;}
      if(id){if(mode==='work')selected.set(id,'work');else selected.delete(id);if(counts.get(title)===1)confirmedTitles.delete(title);count++;}
      else if(validTitle(title)&&counts.get(title)===1){if(mode==='work')confirmedTitles.set(title,'work');else confirmedTitles.delete(title);count++;}
      else ambiguous++;
    }
    persistModes();markerPaint();
    return {ok:count>0,learned:count,conflicts,ambiguous,marked:markerStats.marked,stored:markerStats.stored,storedTitles:markerStats.storedTitles,storageAvailable:markerStats.storageAvailable};
  }
  function learnModes(mode,scope) {
    if(!['work','chat'].includes(mode))return {ok:false,reason:'无效类型'};
    const all=collectRows();
    const rows=scope==='current'?all.filter(activeRow):all.filter(r=>{const b=r.el.getBoundingClientRect();return recentScope(r.el)&&isVisible(r.el)&&b.bottom>0&&b.top<innerHeight;});
    if(!rows.length || (scope==='current'&&rows.length!==1))return {ok:false,reason:scope==='current'?'未识别唯一当前对话，请使用按标题确认':'未识别原生最近对话列表',rows:all.length};
    // Chat list must not erase historical Work records; only an explicit single-row correction may do so.
    if(scope!=='current'&&mode==='chat')return {ok:false,reason:'历史 Work 标记不能通过当前 Chat 筛选批量清除，请逐条纠正'};
    return saveConfirmed(rows,all,mode);
  }
  function learnTitle(title,mode){
    title=normalizeTitle(title);
    if(!validTitle(title)||!['work','chat'].includes(mode))return {ok:false,reason:'无效标题或类型'};
    const all=collectRows(),rows=all.filter(r=>r.title===title);
    if(rows.length!==1)return {ok:false,reason:'标题未找到或有重复，请展开/滚动到目标对话并确保标题唯一',matches:rows.length};
    return saveConfirmed(rows,all,mode);
  }
  function clearModes(){selected.clear();confirmedTitles.clear();persistModes();markerPaint();return {ok:true,marked:markerStats.marked};}
  function markerCleanup(){for(const el of document.querySelectorAll('['+MARK+']'))el.removeAttribute(MARK);}

  const tick = setInterval(()=>{if(!disposed){place();expire();markerPaint();}},1600);
  const observer = new MutationObserver(records => {
    if (disposed || pending) return;
    if (records.some(r => r.target !== root && !root.contains(r.target) && r.target !== style)) {
      pending = true;
      setTimeout(() => { pending = false; if (!disposed) {place();markerPaint();} }, 60);
    }
  });
  observer.observe(document.documentElement, {
    childList:true, subtree:true, attributes:true,
    attributeFilter:['data-state','aria-expanded','hidden','style','aria-selected','aria-current','href','data-conversation-id','data-thread-id','data-chat-id','data-session-id','data-row-key','data-sidebar-chatgpt-conversation-key','data-app-action-sidebar-thread-id','data-app-action-sidebar-thread-kind','data-app-action-sidebar-thread-host-id','data-recents-filter','data-active-filter','data-thread-filter','data-filter','data-filter-value','aria-pressed','data-has-ever-used-work','data-has-used-work','data-used-work',...MODE_ATTRS]
  });
  window.addEventListener('resize', place);
  document.addEventListener('scroll', onScroll, true);
  document.addEventListener('pointerup', onInteraction, true);
  document.addEventListener('keydown', onInteraction, true);
  window[NS] = {
    version:VERSION, update:paint, place, learnModes, learnTitle, clearModes, requestedEvidence, setNativeEvidence,
    status:()=>({version:VERSION,placed:root.isConnected,visible:root.style.visibility==='visible',reason:lastPlacementReason,updatedAt:lastUpdated,hasData:!!(lastData?.fiveHour || lastData?.weekly),quotaError:lastData?.error||null,workMarkers:{...markerStats}}),
    destroy(){
      disposed=true;clearInterval(tick);if(quietTimer)clearTimeout(quietTimer);observer.disconnect();
      window.removeEventListener('resize',place);
      document.removeEventListener('scroll',onScroll,true);
      document.removeEventListener('pointerup',onInteraction,true);
      document.removeEventListener('keydown',onInteraction,true);
      markerCleanup();root.remove();style.remove();delete window[NS];
    }
  };
  paint({fiveHour:null,weekly:null,error:'等待 Codex 配额连接',updatedAt:Date.now()});
  place();
  markerPaint();
})();
