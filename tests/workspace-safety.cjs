// Isolated regression harness for the actual navigation and mutation handlers.
// Does not replace browser/device qualification.
const assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const source=fs.readFileSync('app.js','utf8');
const segment=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
let total=0;
const test=(name,fn)=>{fn();total++;console.log('PASS',name);};
const form={dataset:{},hidden:false,elements:[{name:'title',value:'',type:'text',validity:{}},{name:'date',value:'2027-01-01',type:'date',validity:{}}],reset(){this.elements[0].value='';this.elements[1].value='2027-01-01';}};
let confirm, leave=0;
const guard=vm.createContext({window:{},document:{querySelector:()=>form},currentView:'calendar',activeModal:null,modalStack:[],isDraftSubject:()=>false,scoreDraftDirty:()=>false,scoreEditorVisible:()=>false,showConfirm:(a,b,c,cb)=>{confirm=cb;},done:()=>leave++});
vm.runInContext(segment('const draftFormState =','const compactTermLayout ='),guard);
const runGuard=code=>vm.runInContext(code,guard);
test('calendar form starts clean, changed title is dirty, and discard is explicit',()=>{
  form.dataset.baseline=runGuard('draftFormState(openWorkspaceForm())');
  assert.equal(runGuard('hasWorkspaceDraft()'),false);
  form.elements[0].value='Synthetic assignment';
  assert.equal(runGuard('hasWorkspaceDraft()'),true);
  runGuard('confirmWorkspaceLeave(done)');
  assert.equal(leave,0); assert.equal(form.elements[0].value,'Synthetic assignment');
  // Cancellation is simply not calling the confirmation callback.
  confirm(); assert.equal(leave,1);assert.equal(form.hidden,true);assert.equal(form.elements[0].value,'');
  assert.equal(runGuard('hasWorkspaceDraft()'),false);
});
test('dashboard weighting/credits draft is also protected',()=>{
 form.hidden=false;runGuard("currentView='dashboard'");
 form.dataset.baseline=runGuard('draftFormState(openWorkspaceForm())');
 form.elements[1].value='2027-01-02';
 runGuard('confirmWorkspaceLeave(done)');
 assert.equal(leave,1);assert.equal(form.elements[1].value,'2027-01-02');
 confirm();assert.equal(leave,2);
});
test('GPA input draft cannot be discarded silently when switching views',()=>{
 form.id='target-exact-form';form.hidden=false;runGuard("currentView='targets'");
 form.dataset.baseline=runGuard('draftFormState(openWorkspaceForm())');form.elements[0].value='3.67';
 runGuard('confirmWorkspaceLeave(done)');assert.equal(leave,2);confirm();assert.equal(leave,3);assert.equal(form.hidden,false);
 assert.equal(runGuard('hasWorkspaceDraft()'),false);
});
// Run the real popstate callback and simulate the indexed history traversal.
let listener,go=[],restored=0,dirty=true,answer;
const location={hash:'#view=subjects&term=2'},history={state:{unigradeIndex:2},go:n=>go.push(n),replaceState(s,_,hash){this.state=s;location.hash=hash;},pushState(s,_,hash){this.state=s;location.hash=hash;}};
const historyContext=vm.createContext({location,history,window:{addEventListener:(name,fn)=>{assert.equal(name,'popstate');listener=fn;}},isAppStarted:true,activeModal:null,document:{getElementById:()=>null},restoreRoute(){restored++;},hasWorkspaceDraft:()=>dirty,scoreEditorVisible:()=>false,confirmWorkspaceLeave:cb=>{answer=()=>{dirty=false;cb();};}});
vm.runInContext(segment('let committedRoute =','const switchView ='),historyContext);
vm.runInContext("rememberRoute(location.hash)",historyContext);
vm.runInContext(segment("window.addEventListener('popstate'","document.querySelectorAll('.dock-item[data-view]').forEach(button"),historyContext);
const pop=(index,hash)=>{history.state={unigradeIndex:index};location.hash=hash;listener({state:history.state});};
test('browser Back returns to the current route before asking to discard',()=>{
 pop(1,'#view=dashboard&term=1');assert.deepEqual(go,[1]);assert.equal(restored,0);
 pop(2,'#view=subjects&term=2');assert.equal(typeof answer,'function');
 // Reject: current route and term remain unchanged, no traversal on cancellation.
 assert.equal(location.hash,'#view=subjects&term=2');assert.equal(restored,0);assert.deepEqual(go,[1]);
});
test('confirmed browser Back traverses exactly once and restores target',()=>{
 answer();assert.deepEqual(go,[1,-1]);pop(1,'#view=dashboard&term=1');
 assert.equal(restored,1);
});
test('clean browser Forward navigates without confirmation',()=>{
 pop(2,'#view=subjects&term=2');assert.equal(restored,2);
});
let saved=false,cache=0,close=0,nav=[],notice=[],deleteAction,copyAction;
const term={id:1,subjects:[{id:5,name:'Demo',regCode:'123456',regStatus:'published',quickGrade:'A',categories:[{id:6,items:[{id:7,score:4}]}]}]};
const subject=term.subjects[0];let serial=10;
const mutation=vm.createContext({document:{getElementById:id=>({addEventListener(_,fn){if(id==='btn-del-subject')deleteAction=fn;else copyAction=fn;}})},currentCourse:()=>subject,courseEditing:{},getTerm:()=>term,getSubjects:()=>term.subjects,showConfirm:(a,b,c,cb)=>cb(),saveData:opts=>{assert.equal(opts.requireLocal,true);return saved;},safeText:x=>x,generateId:()=>++serial,currentSubjId:5,bustCache:()=>cache++,closeModal:()=>close++,switchView:(...args)=>nav.push(args),toast:(...args)=>notice.push(args)});
vm.runInContext(segment("document.getElementById('btn-del-subject')","const newCourseCategories ="),mutation);
test('failed course deletion preserves original record and does not navigate',()=>{
 deleteAction();assert.equal(term.subjects.length,1);assert.equal(term.subjects[0],subject);assert.equal(close,0);assert.equal(nav.length,0);assert.equal(notice.at(-1)[1],true);
});
test('failed course copy rolls back and does not show success',()=>{
 copyAction();assert.equal(term.subjects.length,1);assert.equal(close,0);assert.equal(notice.at(-1)[1],true);
});
test('successful course copy strips original REG identity and earned grades',()=>{
 saved=true;copyAction();assert.equal(term.subjects.length,2);const copy=term.subjects[1];
 assert.equal(copy.regCode,'');assert.equal(copy.regStatus,'');assert.equal(copy.quickGrade,null);assert.equal(copy.categories[0].items[0].score,'');assert.notEqual(copy.id,subject.id);
 assert.deepEqual(nav.at(-1),['subject',copy.id]);
});
test('successful course deletion removes only the selected course',()=>{
 deleteAction();assert.equal(term.subjects.length,1);assert.notEqual(term.subjects[0],subject);
});
const termState={terms:[{id:1},{id:2}],currentTermId:1};
let termSaved=false,termNav=0;
const termCtx=vm.createContext({appData:termState,currentTermId:1,currentSubjId:5,currentView:'subject',activeModal:null,termSelect:{value:'2'},saveData(opts){assert.equal(opts.requireLocal,true);termState.currentTermId=vm.runInContext('currentTermId',termCtx);return termSaved;},bustCache(){},toast(){},switchView(view){assert.equal(view,'subjects');termNav++;},playTermChangeAnimation(){}});
vm.runInContext(segment('const changeTermSelection =','termDirectory.addEventListener'),termCtx);
test('failed term switch restores the current term and course',()=>{
 assert.equal(vm.runInContext('changeTermSelection(2)',termCtx),false);
 assert.equal(termState.currentTermId,1);assert.equal(vm.runInContext('currentSubjId',termCtx),5);assert.equal(termNav,0);
});
test('successful term switch updates selection and returns to course directory',()=>{
 termSaved=true;assert.equal(vm.runInContext('changeTermSelection(2)',termCtx),true);
 assert.equal(termState.currentTermId,2);assert.equal(vm.runInContext('currentSubjId',termCtx),null);assert.equal(termNav,1);
});
console.log(total+' workspace safety checks passed');
