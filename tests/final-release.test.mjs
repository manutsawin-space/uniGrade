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
  for(const asset of ['burapha.css?v=46','interaction.css?v=4','app.js?v=pwa-studio-83']){
    assert.ok(html.includes(asset));assert.ok(shell.includes('./'+asset));
  }
});
