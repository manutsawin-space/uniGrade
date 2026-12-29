const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(process.env.DASHBOARD_TEST_SOURCE||'app.js','utf8');
const code=source.slice(source.indexOf('const courseCreateForm ='),source.indexOf('const settingsSearch ='));
const field=(value='')=>({value,validity:{valid:true},focus(){},get valueAsNumber(){return Number(this.value)}});
const el=()=>({dataset:{},hidden:false,value:'',addEventListener(){},focus(){},setAttribute(k,v){this[k]=v},getAttribute(k){return this[k]},closest(){return null}});
let nodes,form,select,term={id:1,subjects:[]},writes=0;
const dashboard=el();dashboard.dataset=new Proxy({}, {set(target,key,value){target[key]=String(value);return true;}});
dashboard.querySelector=s=>nodes.get(s)||null;
dashboard.querySelectorAll=s=>s==='[data-grade-for]'&&select?[select]:s==='.ledger-row'&&select?[{dataset:{pending:'false'},hidden:false}]:[];
nodes=new Map();
Object.defineProperty(dashboard,'innerHTML',{get(){return this.markup},set(html){
  this.markup=html;nodes=new Map();
  form={...el(),id:'fast-course',isConnected:true,hidden:/id="fast-course" hidden/.test(html),elements:{course:field(),credits:field('3'),mode:field(),regCode:field()},reportValidity:()=>true,querySelector:()=>el()};
  nodes.set('#fast-course',form);
  if(term.subjects.length){
    for(const s of ['#toggle-course','#find-course','#pending-courses','.ledger-none','#clear-course-filter'])nodes.set(s,el());
    nodes.get('#pending-courses').setAttribute('aria-pressed','false');
    select={...el(),dataset:{for:term.subjects[0].id,gradeFor:String(term.subjects[0].id)}};
    nodes.set('[data-grade-for="'+term.subjects[0].id+'"]',select);
  }else{select=null; nodes.set('#start-manual',el());}
}});
const nodesById={'view-dashboard':dashboard,'page-title':el(),'page-description':el()};
const context=vm.createContext({
  ENTRY_GRADES:['A','B+','B'],GP:{A:4,'B+':3.5,B:3},currentView:'dashboard',bookOwner:undefined,lastScoreCourse:undefined,lastGradeChange:undefined,
  UI_ICONS:new Proxy({},{get:()=>''}),privacyNotice:'hidden',navigator:{onLine:true},
  getTerm:()=>term,getSubjects:()=>term.subjects,calcTermGPA:()=>({gpa:null}),calcCumGPA:()=>({gpa:null}),termGoal:()=>3.5,
  calcSubject:()=>({score:0}),scoreToGrade:()=>({gp:null}),resultGrade:()=>({letter:'-'}),isFinalized:()=>false,availableScenarioGrades:()=>['A'],escapeHTML:s=>s,awaitingResult:()=>true,
  getStudySchedule:()=>[],getAllDeadlines:()=>[],appData:{get terms(){return [term]}},termDescription:t=>'Term '+t.id,dataKey:()=> 'guest',
  document:{getElementById:id=>nodesById[id]||el(),documentElement:{classList:{contains:()=>false}}},
  pageHeading:{querySelector:()=>null},chartInstances:{},placeDashboardActions(){},draftFormState:()=> 'baseline',
  saveData:()=>{writes++;return true},bustCache(){},toast(){},renderApp:()=>{},renderGpaTrend(){},
});
vm.runInContext(code,context);
const render=()=>vm.runInContext('renderDashboard()',context);
render();assert.match(dashboard.innerHTML,/เพิ่มรายวิชาเทอมนี้/);assert.equal(form.hidden,false);
term={id:2,subjects:[{id:17,name:'Synthetic course',regCode:'123456',credits:3,quickMode:true,quickGrade:null,categories:[]}]};
render();assert.match(dashboard.innerHTML,/Synthetic course/);assert.match(dashboard.innerHTML,/GPA ภาคเรียนนี้/);
form.elements.course.value='Draft title';form.elements.regCode.value='654321';form.hidden=false;render();assert.equal(form.elements.course.value,'Draft title');assert.equal(form.elements.regCode.value,'654321');
select.value='A';select.onchange();assert.equal(term.subjects[0].quickGrade,'A');assert.equal(writes,1);
vm.runInContext("currentView='subjects'",context);select.value='B';select.onchange();assert.equal(term.subjects[0].quickGrade,'A');assert.equal(writes,1);
console.log('5 Dashboard render and grade-handler checks passed');
