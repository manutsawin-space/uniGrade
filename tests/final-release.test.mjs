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
    updateHideGradesUI(){},appData:{terms:[term]},regTermKey:()=>'',renderDashboard(){retries++;if(broken)throw new Error('synthetic failure')},renderRegSyncStatus(){},syncConflict:false,tabConflictKey:null,dataKey:()=> 'guest',renderSettingsTerms(){},placeDashboardActions(){},refreshDraftRecoveryBanner(){},console:{error(){errors++}},saveData(){writes++}});
  vm.runInContext(source.slice(source.indexOf('const renderApp ='),source.indexOf('const dateLabel =')),ctx);
  vm.runInContext('renderApp()',ctx);assert.equal(banner.hidden,false);assert.equal(errors,1);
  broken=false;el('workspace-retry').click();assert.equal(banner.hidden,true);assert.equal(retries,2);assert.equal(writes,0);
});
test('final shell uses matching versions of each changed runtime file',()=>{
  for(const asset of ['burapha.css?v=46','interaction.css?v=10','app.js?v=pwa-studio-89','access.css?v=5']){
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
