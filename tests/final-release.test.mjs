import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync('index.html','utf8'), source=fs.readFileSync('app.js','utf8');
const css=fs.readFileSync('interaction.css','utf8'), shell=fs.readFileSync('unigrade-sw.js','utf8');
test('calendar separates toolbar and agenda into independent layout groups',()=>{
  const calendar=html.slice(html.indexOf('<section id="view-calendar"'),html.indexOf('<small class="app-copyright"',html.indexOf('<section id="view-calendar"')));
  assert.match(calendar,/class="calendar-toolbar"[\s\S]*id="calendar-planner"[\s\S]*id="calendar-month-toggle"[\s\S]*<\/div>[\s\S]*id="study-month"[\s\S]*class="calendar-agenda-pane"[\s\S]*id="study-calendar-filters"[\s\S]*id="study-calendar-feed"/);
  assert.doesNotMatch(fs.readFileSync('burapha.css','utf8'),/#study-month\s*\{\s*grid-row:1\/4/);
  assert.match(css,/calendar-agenda-pane\s*\{\s*display:grid/);
  assert.doesNotMatch(html,/class="screen-back calendar-back"/);
});
test('score repeat checkbox owns an inline text label and one control ID',()=>{
  assert.match(html,/<label class="score-repeat-option"[^>]*><input id="score-repeat-values" type="checkbox"><span>[^<]+<\/span><\/label>/);
  assert.equal((html.match(/id="score-repeat-values"/g)||[]).length,1);
  assert.match(css,/label:not\(\.detail-toggle,\.score-repeat-option\)/);
  assert.match(css,/\.score-repeat-option\s*\{\s*display:flex/);
});
test('Dashboard task action is located beside calendar agenda, not grade filters',()=>{
  assert.equal((source.match(/id="plan-from-dashboard"/g)||[]).length,1);
  assert.match(source,/class="agenda-head-actions"[^\n]*id="plan-from-dashboard"/);
});
test('render failure is visible and retry recovers without writing data',()=>{
  let broken=true, retries=0, errors=0, writes=0;
  const banner={hidden:true}, elements=new Map([['workspace-render-error',banner]]);
  const el=id=>{if(!elements.has(id))elements.set(id,{hidden:true,addEventListener(_,fn){this.click=fn;}});return elements.get(id)};
  const term={id:1,name:'Mock',subjects:[]};
  const ctx=vm.createContext({hasAppInitialized:true,document:{getElementById:el,createDocumentFragment:()=>({append(){}}),createElement:()=>({})},getTerm:()=>term,termSelect:{replaceChildren(){}},termDescription:()=>term.name,currentView:'dashboard',currentTermId:1,
    updateHideGradesUI(){},applyMobileNav(){},assistantUI:{refreshIfOwnerChanged(){}},appData:{terms:[term]},regTermKey:()=>'',renderDashboard(){retries++;if(broken)throw new Error('synthetic failure')},renderRegSyncStatus(){},syncConflict:false,tabConflictKey:null,dataKey:()=> 'guest',renderSettingsTerms(){},placeDashboardActions(){},refreshDraftRecoveryBanner(){},console:{error(){errors++}},saveData(){writes++}});
  vm.runInContext(source.slice(source.indexOf('const renderApp ='),source.indexOf('const dateLabel =')),ctx);
  vm.runInContext('renderApp()',ctx);assert.equal(banner.hidden,false);assert.equal(errors,1);
  broken=false;el('workspace-retry').click();assert.equal(banner.hidden,true);assert.equal(retries,2);assert.equal(writes,0);
});
test('final shell uses matching versions of each changed runtime file',()=>{
  for(const asset of ['desktop-settings.css?v=1','assistant.css?v=5','burapha.css?v=46','interaction.css?v=11','app.js?v=pwa-studio-95','access.css?v=6','motion.css?v=5','press-feedback.js?v=3','zaki-dock.css?v=4','zaki-dock.js?v=5']){
    assert.ok(html.includes(asset));assert.ok(shell.includes('./'+asset));
  }
});
test('settings subpages are full-screen and do not expose underlying dock controls',()=>{
  const settings=[...html.matchAll(/<div id="(settings-[^"]+|pwa-install-modal|pwa-install-ios|pwa-install-other|pwa-install-preview)" class="([^"]+)"/g)].filter(m=>m[2].includes('modal-overlay'));
  assert.ok(settings.length>=16);
  for(const [,id,classes] of settings){assert.match(classes,/\bsettings-fullscreen\b/,id);assert.doesNotMatch(classes,/\bdetail-with-dock\b/,id);}
  assert.match(css,/\.modal-overlay\.settings-fullscreen > \.modal-box\s*\{[\s\S]*?max-width:none!important[\s\S]*?max-height:none!important/);
});
test('startup screens prioritize adding a course and do not fake grades',()=>{
  assert.match(source,/dashboard\.dataset\.empty = String\(!subjects\.length\)/);
  assert.match(source,/const adding = !!\(oldForm && !oldForm\.hidden\)/);
  assert.match(source,/term-welcome workspace-start[\s\S]*?id="toggle-course"[\s\S]*?นำเข้าจาก BUU REG/);
  assert.match(source,/appData\.terms\.every\(t=>!t\.subjects\.length\)/);
  assert.match(html,/class="workspace-start analytics-start"[\s\S]*?onclick="openCourseCreate\(\)"/);
  assert.match(css,/analytics-no-courses \.analytics-content\s*\{\s*display:none!important/);
});
test('course creation keeps cancel and normal save as a comfortable action pair',()=>{
  const markup=source.slice(source.indexOf('const courseCreateForm ='),source.indexOf('const courseCodeExists'));
  assert.match(markup,/class="course-primary-actions"[^>]*><button type="button"[^>]*data-course-cancel[^>]*>ยกเลิก<\/button><button type="submit"[^>]*>บันทึกวิชา/);
  assert.ok(markup.indexOf('บันทึกวิชา')<markup.indexOf('data-add-next'),'ordinary save remains the default submit');
  assert.match(markup,/class="course-secondary-actions"[\s\S]*data-add-next[\s\S]*data-course-advanced/);
  assert.match(html,/class="subject-draft-actions col-12"[\s\S]*class="course-primary-actions"><button[^>]*id="btn-cancel-subject"[\s\S]*id="btn-save-subject"/);
  assert.match(css,/\.course-primary-actions\s*\{[\s\S]*?gap:12px/);
  assert.match(css,/\.course-primary-actions \.btn\s*\{[\s\S]*?min-height:52px!important/);
});
test('resume score shortcut separates its action from the possibly long course name',()=>{
  assert.match(source,/class="resume-score-card" data-entry-subject="\$\{resumeCourse.id\}" aria-label="เพิ่มคะแนนต่อ วิชา \$\{escapeHTML\(resumeCourse.name\)\}"/);
  assert.match(source,/class="resume-score-copy"><strong>เพิ่มคะแนนต่อ<\/strong><small>\$\{escapeHTML\(resumeCourse.name\)\}<\/small>/);
  assert.match(css,/\.resume-score-card\s*\{[\s\S]*?grid-template-columns:36px minmax\(0,1fr\) 20px/);
  assert.match(css,/\.resume-score-copy small\s*\{[\s\S]*?-webkit-line-clamp:2/);
  assert.match(source,/const resumeCourse=!gradesHidden&&lastScoreCourse\?\.owner===owner&&lastScoreCourse.termId===term.id/);
});
test('goal input presents the numeric value, scale, submit and presets as one control',()=>{
  assert.match(source,/class="goal-input-panel"[\s\S]*?class="goal-value-control" for="target-gpa-exact"[\s\S]*?id="target-gpa-exact"[^>]*min="0" max="4" step="0.01"[\s\S]*?class="target-scale">\/ 4.00<\/small><\/label><button[^>]*type="submit">คำนวณ/);
  assert.match(source,/class="gpa-presets" role="group" aria-label="เป้าหมายที่ใช้บ่อย"/);
  assert.match(css,/\.goal-input-panel \.gpa-presets\s*\{[\s\S]*?grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);
  assert.match(css,/\.goal-input-panel \.gpa-presets button\[aria-pressed=true\]\s*\{[\s\S]*?background:var\(--paper\)/);
});
test('calendar and score date inputs fit constrained grids and native iOS controls',()=>{
  assert.match(css,/#calendar-planner form:not\(\[hidden\]\),[\s\S]*?grid-template-columns:minmax\(0,1fr\)/);
  assert.match(css,/#calendar-planner input\[type="date"\],[\s\S]*?#score-item-deadline\s*\{[\s\S]*?inline-size:100%; min-inline-size:0; max-inline-size:100%/);
  assert.match(css,/@supports \(-webkit-touch-callout:none\)[\s\S]*?#calendar-jump-date,[\s\S]*?-webkit-appearance:none; appearance:none/);
});

test('launch uses theme-aware isolated brand geometry and accessible recovery',()=>{
  const access=fs.readFileSync('access.css','utf8');
  assert.match(html,/root\.dataset\.theme = \['light','dark'\]\.includes\(theme\)/);
  assert.match(html,/<svg viewBox="235 255 790 790"[\s\S]*?class="launch-u"[\s\S]*?clip-path="url\(#launch-wave-clip\)"/);
  assert.match(html,/id="launch-status" role="status" class="sr-only"/);
  assert.doesNotMatch(html,/กำลังเปิดระบบ UniGrade/);
  assert.match(access,/html body #launch-screen\s*\{\s*background:#fff!important/);
  assert.match(access,/html\[data-theme="dark"\] body #launch-screen\s*\{\s*background:#000!important/);
  assert.match(access,/\.launch-wave-flow\s*\{[^}]*animation:launch-wave-flow/);
  assert.match(access,/@media \(prefers-reduced-motion:reduce\)\s*\{[\s\S]*?\.launch-wave-flow\s*\{ animation:none!important/);
  assert.match(source,/launch-status'\)\.classList\.remove\('sr-only'\)/);
  assert.match(source,/launchScreen\.hidden = true; \}, 360\)/);
});
test('login preserves authentication IDs and keeps legal links outside the card',()=>{
  const login=html.slice(html.indexOf('<div id="login-view"'),html.indexOf('<!-- ════ MAIN APP'));
  for(const id of ['login-title','btn-login-google','btn-login-guest','btn-login-reg','login-feedback','access-offline'])assert.equal((login.match(new RegExp('id="'+id+'"','g'))||[]).length,1);
  assert.match(login,/access-wordmark[\s\S]*?เข้าสู่ระบบ[\s\S]*?<\/section>[\s\S]*?access-footer/);
});

test('motion covers semantic controls, native fields, switches and dynamic forms without touching the glass dock',()=>{
  const motion=fs.readFileSync('motion.css','utf8'), press=fs.readFileSync('press-feedback.js','utf8');
  assert.ok(html.indexOf('motion.css?v=5')>html.indexOf('interaction.css?v=11'));
  for(const name of ['button','a[href]','summary','select','textarea','input:not([type=hidden])','[contenteditable=true]','[role=tab]','[role=switch]','[role=checkbox]','[role=radio]','[role=menuitem]','[role=option]'])assert.ok(motion.includes(name),name);
  assert.match(motion,/input\[role=switch\]::after\s*\{\s*transition:left/);
  assert.match(motion,/prefers-reduced-motion:reduce[\s\S]*?transition:none!important; scale:none!important/);
  assert.match(press,/surface = '[^']*dialog'/);
  assert.match(press,/label\?\.control\?\.matches\(selector\)/);
  assert.match(press,/attributeFilter:\['hidden','open'\]/);
  assert.doesNotMatch(press,/preventDefault\(|stopPropagation\(|\.click\(\)/);
});
test('delegated motion is immediate, cancels a drag, preserves typing, and skips reduced-motion reveals',()=>{
  const code=fs.readFileSync('press-feedback.js','utf8');
  const events={}, timers=[], windows={}, attrs=new Map();let observer,animated=0;
  const pref={matches:false,addEventListener(){}};
  class Element {
    constructor(tag){this.tag=tag;this.isConnected=true;this.children=[];this.hidden=false;}
    closest(q){
      if(q==='label')return this.label||null;
      if(q==='[hidden],[inert],#zaki-mobile-dock,#pdf-export-wrap'||q.includes('[inert],[hidden]')||q.startsWith('.modal-overlay'))return null;
      if(q.includes('#main-app'))return this;
      if(q.includes('button,a[href]'))return ['button','input','checkbox','select'].includes(this.tag)?this:null;
      return null;
    }
    matches(q){
      if(q===':disabled,[aria-disabled="true"]')return false;
      if(q.includes('button,a[href],summary,input:is'))return ['button','checkbox'].includes(this.tag);
      if(q.includes('button,a[href],summary,select'))return ['button','checkbox','input','select'].includes(this.tag);
      if(q.startsWith('form,fieldset'))return this.tag==='form';
      return false;
    }
    setAttribute(name){attrs.set(this,name)}
    removeAttribute(){attrs.delete(this)}
    getClientRects(){return [1]}
    animate(){animated++;return {cancel(){}}}
    contains(other){return other===this}
  }
  const doc={body:{},hidden:false,addEventListener(type,fn){(events[type]??=[]).push(fn)}};
  const ctx=vm.createContext({Element,document:doc,window:{addEventListener(type,fn){windows[type]=fn}},matchMedia:()=>pref,MutationObserver:class{constructor(fn){observer=fn}observe(){}},performance:{now:()=>0},setTimeout:fn=>{timers.push(fn);return timers.length},clearTimeout(){}});
  vm.runInContext(code,ctx);
  const emit=(type,data)=>{for(const fn of events[type]||[])fn(data)};
  const control=new Element('button'), textField=new Element('input'), checkbox=new Element('checkbox'), labelChild=new Element('span');
  labelChild.label={control:checkbox};
  const down=(target,pointerId=1)=>emit('pointerdown',{target,pointerId,isPrimary:true,button:0,clientX:0,clientY:0});
  down(control);assert.equal(attrs.has(control),true);
  emit('pointerup',{target:control,pointerId:1,type:'pointerup'});assert.equal(attrs.has(control),true);timers.shift()();assert.equal(attrs.has(control),false);
  down(labelChild,2);assert.equal(attrs.has(checkbox),true);
  emit('pointermove',{pointerId:2,clientX:20,clientY:0});assert.equal(attrs.has(checkbox),false);
  emit('keydown',{target:textField,key:' ',repeat:false});assert.equal(attrs.has(textField),false);
  emit('keydown',{target:checkbox,key:' ',repeat:false});assert.equal(attrs.has(checkbox),true);
  windows.blur();assert.equal(attrs.has(checkbox),false);
  const form=new Element('form');
  observer([{target:form,attributeName:'hidden',oldValue:''}]);assert.equal(animated,1);
  observer([{target:form,attributeName:'hidden',oldValue:null}]);assert.equal(animated,1);
  pref.matches=true;observer([{target:form,attributeName:'hidden',oldValue:''}]);assert.equal(animated,1);
});

test('mobile dock handoff has one visible navigation and no mirrored fallback',()=>{
  const css=fs.readFileSync('zaki-dock.css','utf8'), js=fs.readFileSync('zaki-dock.js','utf8');
  assert.match(css,/\.dock-container\[data-dock-mode=enhanced\] > #apple-dock \{ display:none!important; \}/);
  assert.match(css,/#zaki-mobile-dock \{[\s\S]*?opacity:0!important; visibility:hidden!important; transition:none!important/);
  assert.match(css,/\.dock-container\[data-dock-mode=enhanced\] > #zaki-mobile-dock\[data-ready\] \{[\s\S]*?opacity:1!important; visibility:visible!important/);
  assert.match(html,/id="apple-dock" data-lg-mirror-skip/);
  assert.match(js,/host\.setAttribute\('data-lg-mirror-skip',''\)/);
  const container={dataset:{}}, host={dataset:{},inert:true,ariaHidden:true,setAttribute(name){if(name==='aria-hidden')this.ariaHidden=true},removeAttribute(name){if(name==='aria-hidden')this.ariaHidden=false;else if(name==='data-ready')delete this.dataset.ready}};
  const context=vm.createContext({container,host,dockState:state=>{container.dataset.dockState=state},failed:false,fallbackReason:()=>'inactive'});
  vm.runInContext(js.slice(js.indexOf('function setDockMode'),js.indexOf('function reset()')),context);
  vm.runInContext('setDockMode(true)',context);assert.equal(container.dataset.dockMode,'enhanced');assert.equal(host.inert,false);assert.equal(host.ariaHidden,false);assert.equal(host.dataset.ready,'');
  vm.runInContext('setDockMode(false)',context);assert.equal(container.dataset.dockMode,undefined);assert.equal(host.inert,true);assert.equal(host.ariaHidden,true);assert.equal(host.dataset.ready,undefined);
});

test('Zaki startup checks committed tabs, not the optical intro, and PWA caches its resources',()=>{
  const js=fs.readFileSync('zaki-dock.js','utf8'), dockCss=fs.readFileSync('zaki-dock.css','utf8');
  assert.match(js,/if \(committedTabsReady\(host,original\)\)/);
  assert.doesNotMatch(js,/getComputedStyle\(content\)\.opacity/);
  assert.match(dockCss,/\.glass-surface__content \{ opacity:1!important; \}/);
  assert.match(dockCss,/lg-nav__icon \{\s*visibility:visible!important/);
  assert.match(shell,/await cache.addAll\(optionalGlass\)\.catch/);
  const ctx=vm.createContext({});
  vm.runInContext(js.slice(js.indexOf('function committedTabsReady'),js.indexOf('async function reconcile')),ctx);
  const tabs=Array.from({length:5},(_,i)=>({getBoundingClientRect:()=>({width:60,height:54}),getAttribute:()=>i===0?'true':'false'}));
  ctx.original={querySelectorAll:()=>tabs};ctx.mobileTabs=()=>tabs;
  ctx.host={querySelectorAll:()=>tabs};
  assert.equal(vm.runInContext('committedTabsReady(host,original)',ctx),true);
  ctx.host={querySelectorAll:()=>tabs.slice(0,4)};assert.equal(vm.runInContext('committedTabsReady(host,original)',ctx),false);
});
test('iPhone standalone top bar clears status bar and does not refract its contents',()=>{
  assert.match(css,/html\.ios-standalone body #main-app \{\s*--glass-top:max\(18px,calc\(env\(safe-area-inset-top,0px\) \+ 12px\)\)/);
  assert.match(css,/html\.ios-standalone body #main-app #top-nav \.top-bar \{[\s\S]*?background:var\(--paper\)!important;[\s\S]*?backdrop-filter:none!important/);
});

test('login disclosures remain reachable above login, with a compact default sign-in and offline access',()=>{
  const login=html.slice(html.indexOf('<div id="login-view"'),html.indexOf('<!-- ════ MAIN APP'));
  const access=fs.readFileSync('access.css','utf8');
  const legacy=fs.readFileSync('legacy-base.css','utf8');
  const motion=fs.readFileSync('motion.css','utf8');
  assert.match(login,/<details class="access-other-methods" id="access-other-methods">[\s\S]*?<summary>[\s\S]*?btn-login-guest[\s\S]*?btn-login-reg[\s\S]*?<\/details>/);
  assert.match(login,/<small>© 2026 UniGrade<\/small>/);
  assert.doesNotMatch(login,/เครื่องมือส่วนบุคคล/);
  const loginZ=Number(access.match(/#login-view:not\(\[hidden\]\)\s*\{[^}]*z-index:(\d+)/)[1]);
  const modalZ=Number(legacy.match(/\.modal-overlay\s*\{[^}]*z-index:\s*(\d+)/)[1]);
  assert.ok(loginZ<modalZ);
  assert.match(source,/if \(offline\) document.getElementById\('access-other-methods'\).open = true/);
  assert.match(access,/prefers-reduced-motion:no-preference[\s\S]*?animation:access-panel-in/);
  assert.match(motion,/scale:\.94/);
});
