const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const path=require('path');const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const src=html.includes('<script type="module">')?html.match(/<script type="module">([\s\S]*?)<\/script>/)[1]:fs.readFileSync(path.join(__dirname,'../app.js'),'utf8');
const mem=new Map(),elements=new Map();let server=null,listener,writes=0,confirmCallback;const timers=[];
const ctx=vm.createContext({desktopSettings:undefined,console,TextEncoder,Blob,URL,Date,JSON,Number,Set,Map,WeakMap,Uint8Array,document:{getElementById(id){if(!elements.has(id))elements.set(id,{hidden:false,addEventListener(){},style:{},setAttribute(){},dataset:{}});return elements.get(id)},documentElement:{classList:{contains:()=>false},setAttribute(){}},createElement(){return {click(){}}}},window:{addEventListener(){}},localStorage:{getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)},setTimeout:fn=>{timers.push(fn);return timers.length},clearTimeout(){},toast(){},setSyncStatus(){},renderApp(){},renderProfile(){},switchView(){},showConfirm:(a,b,c,cb)=>confirmCallback=cb,doc:()=>({path:'test-user'}),onSnapshot:(ref,fn)=>{listener=fn;return ()=>{}},runTransaction:async(db,fn)=>fn({get:async()=>({exists:()=>!!server,data:()=>server}),set:(ref,data)=>{server=data;writes++}})});
const run=x=>vm.runInContext(x,ctx);let tests=0;const check=(name,fn)=>{fn();tests++;console.log('PASS',name)};
run(fs.readFileSync(path.join(__dirname,'../buu-calendar.js'),'utf8').replace(/export /g,''));
run(fs.readFileSync(path.join(__dirname,'../buu-sync.js'),'utf8').split('export function normalizeRegSync')[1].split('export function applyRegUpdate')[0].replace(/^/, 'function normalizeRegSync'));
run(`const appId='test';let auth={currentUser:{}},db={},userId='user-a',syncTimer,unsubSnapshot,currentTermId=1,currentSubjId=null,currentView='dashboard',subjectDraft=null,isAppStarted=false;let appData;`);
run(src.slice(src.indexOf('const GP ='),src.indexOf('const UI_ICONS =')));
run(`const getBoundaries=s=>s?.customBoundaries||DEFAULT_BOUNDARY;`);
const calendarExport = fs.readFileSync(path.join(__dirname,'../calendar-export.js'),'utf8');
run(calendarExport.slice(0,calendarExport.indexOf('const compactDate')).replace('export ',''));
run(fs.readFileSync(path.join(__dirname,'../smart-input.js'),'utf8').replace(/export /g,''));
run(src.slice(src.indexOf('let lastGeneratedId'),src.indexOf('// ─── UI Component helpers')));
run(src.slice(src.indexOf('let _calcCache ='),src.indexOf('// ─── SWIPE TO GO BACK')));
run(src.slice(src.indexOf('const parseCSV ='),src.indexOf("document.getElementById('csv-upload')?.addEventListener")));
run(src.slice(src.indexOf('let storageWarningShown'),src.indexOf('// ─── AUTHENTICATION & APP FLOW')));
run(`appData=emptyAppData();`);
run(src.slice(src.indexOf('const automaticScoreName ='),src.indexOf('const previewScoreName =')));
run(src.slice(src.indexOf('const scoreLabel = value =>'),src.indexOf('function setCourseGoal(')));
check('stylesheet and planner module versions are included in the offline shell',()=>{
  const sw=fs.readFileSync(path.join(__dirname,'../unigrade-sw.js'),'utf8');
  const links=[...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(m=>m[1]);
  assert.ok(links.indexOf('design-system.css?v=3')<links.indexOf('burapha.css?v=50'));
  assert.ok(links.includes('access.css?v=8'));
  assert.ok(sw.includes("'./assets/bangsaen-aerial.webp'"));
  for(const link of links){assert.ok(fs.existsSync(path.join(__dirname,'..',link.split('?')[0])));assert.ok(sw.includes("'./"+link+"'"))}
  assert.ok(sw.includes("'./gpa-planner.js'"));
  assert.ok(html.includes('press-feedback.js?v=3') && sw.includes("'./press-feedback.js?v=3'"));
  assert.doesNotMatch(html,/<style(?:\s|>)/);
});
check('course goals survive a saved-data round trip and use weighted final scores',()=>{
  const course = {name:'Design',goalGrade:'A',categories:[
    {type:'assignment',items:[{maxScore:100,score:85,weight:60,locked:true}]},
    {type:'final',items:[{maxScore:100,score:'',weight:40,locked:true}]}
  ]};
  const saved=run('normalizeSubject('+JSON.stringify(course)+')');
  assert.equal(saved.goalGrade,'A');
  assert.equal(run('finalGoalFor('+JSON.stringify(saved)+',"A").value'),'72.5 / 100');
  assert.equal(run('finalGoalFor('+JSON.stringify(saved)+',"D").value'),'0');
  assert.equal(run('normalizeSubject({goalGrade:"invalid"}).goalGrade'),undefined);
  saved.quickMode=true;
  saved.quickGrade='B+';
  assert.equal(run('finalGoalFor('+JSON.stringify(saved)+',"A").value'),'–');
});
run(src.slice(src.indexOf('const categoryPoints ='),src.indexOf('const SCORE_ICONS =')));
check('automatic names reuse free suffixes and ignore the edited item',()=>{
  const category = {name:'Quiz',items:[{id:1,name:'Quiz 1'},{id:3,name:'Quiz 3'}]};
  assert.equal(ctxName(category),'Quiz 2');
  assert.equal(ctxName(category,1),'Quiz 1');
  function ctxName(value,id){return run('automaticScoreName('+JSON.stringify(value)+','+id+')')}
});
check('partial course points are not an F, but completed zero remains an F',()=>{
  const grade = run('resultGrade');
  const item = {score:18,maxScore:20,weight:10,locked:true};
  const s = {categories:[{items:[item]}]};
  assert.equal(grade(9,s).letter,'-');
  item.weight=100;
  assert.equal(grade(0,s).letter,'F');
  assert.equal(grade(90,s).letter,'A');
  assert.equal(grade(null,{quickMode:true,quickGrade:'S'}).letter,'S');
});
check('weight budget separates pending, zero, excluded and edited entries',()=>{
  const progress = run('scoreProgress');
  const items = [{weight:10,locked:true,score:0},{weight:30,locked:true,score:''},
    {weight:5,locked:false,score:10},{weight:0,locked:true,score:''}];
  const subject = {categories:[{items}]};
  assert.deepEqual({...progress(subject)},{assessed:10,pending:30,excluded:5,allocated:45,remaining:55});
  assert.equal(progress(subject,items[0]).remaining,65);
});
check('pending scores stay blank after normalization and differ from zero',()=>{
  for (const [score,points,expected] of [['','น้ำหนัก 10%',null],[0,'ได้ 0 จาก 10 คะแนน',0]]) {
    const subject=run('normalizeSubject('+JSON.stringify({name:'Course', categories:[{name:'Quiz',items:[{name:'Quiz 1',score,maxScore:100,weight:10,locked:true}]}]})+')');
    assert.equal(subject.categories[0].items[0].score,score);
    assert.equal(run('categoryPoints('+JSON.stringify(subject.categories[0])+')'),points);
    assert.equal(run('calcSubject('+JSON.stringify(subject)+').score'),expected);
  }
});
run(src.slice(src.indexOf('const regTermKey ='),src.indexOf('const termDescription =')));
check('GPA trend orders dated terms from oldest to newest without moving undated terms',()=>{
  assert.equal(run(`(()=>{
    const terms = [
      {id:1,name:'ภาคเรียนที่ 2 · ปีการศึกษา 2569'},
      {id:2,name:'เทอมที่กำหนดเอง'},
      {id:3,regTermKey:'3/2568',name:'ฤดูร้อน'},
      {id:4,name:'ภาคเรียน 1 / 2569'}
    ];
    return chronologicalTerms(terms).map(term=>term.id).join(',')+' / '+terms.map(term=>term.id).join(',');
  })()`),'3,2,4,1 / 1,2,3,4');
});
run(src.slice(src.indexOf('const UI_ICONS ='),src.indexOf('// Settings is authored')));
run(src.slice(src.indexOf('const EMPTY_ICONS ='),src.indexOf('// Reusable Chart.js tooltip config')));
run(src.slice(src.indexOf('const termDescription ='),src.indexOf('const renderApp =')));
run(src.slice(src.indexOf('const gradeReactions ='),src.indexOf('const renderGradeReaction =')));
run(fs.readFileSync(path.join(__dirname,'../gpa-planner.js'),'utf8').replace('export ',''));
run(src.slice(src.indexOf('let targetRangeOwner = null'),src.indexOf('const getAllDeadlines =')));
check('GPA target page renders with and without pending courses',()=>{
  assert.match(run(`renderTargetView();document.getElementById('target-summary-box').innerHTML`),/3\.00/);
  assert.doesNotMatch(elements.get('target-summary-box').innerHTML,/type="range"/);
  assert.match(elements.get('target-summary-box').innerHTML,/ยังไม่มีวิชาในเทอมนี้[\s\S]*เพิ่มวิชาแรก[\s\S]*เชื่อมต่อ BUU REG/);
  assert.equal(elements.get('target-list-container').innerHTML,'');
  assert.match(run(`(()=>{
    const term = getTerm();
    term.subjects = [normalizeSubject({id:20,name:'วิชาทดสอบ',credits:3,categories:[]})];
    try {
      bustCache(); renderTargetView();
      return document.getElementById('target-list-container').innerHTML;
    } finally {
      term.subjects = []; bustCache();
    }
  })()`),/วิชาทดสอบ/);
  assert.match(elements.get('target-summary-box').innerHTML,/รอผล 3 หน่วยกิต/);
  assert.match(elements.get('target-summary-box').innerHTML,/type="range"[^>]*min="0" max="4" step="0\.01"/);
  assert.match(elements.get('target-summary-box').innerHTML,/aria-labelledby="target-gpa-label"/);
  run(`(()=>{ const term=getTerm(); term.subjects=[normalizeSubject({id:21,name:'Finished',credits:3,quickMode:true,quickGrade:'A',categories:[]})]; bustCache(); renderTargetView(); term.subjects=[]; bustCache(); })()`);
  assert.match(elements.get('target-summary-box').innerHTML,/ประเมินครบทุกวิชาแล้ว[\s\S]*ดูผลวิเคราะห์[\s\S]*เปลี่ยนเทอม/);
  assert.equal(elements.get('target-list-container').innerHTML,'');
});
check('zero-credit unassessed courses do not appear fully assessed',()=>{
  run(`(()=>{ const term=getTerm(); term.subjects=[normalizeSubject({id:22,name:'Zero-credit course',credits:0,categories:[]})]; bustCache(); renderTargetView(); term.subjects=[]; bustCache(); })()`);
  assert.match(elements.get('target-summary-box').innerHTML,/ไม่มีหน่วยกิตที่ใช้คำนวณเหลือ/);
  assert.doesNotMatch(elements.get('target-summary-box').innerHTML,/ประเมินครบทุกวิชาแล้ว/);
});
check('GPA targets separate current term and cumulative goals',()=>{
  run("appData.gpaTarget = 3.5; appData.gpaxTarget=3.25; goalScope='term'; renderTargetView()");
  assert.match(elements.get('target-summary-box').innerHTML,/เป้าหมาย GPA[\s\S]*3\.50/);
  run("goalScope='cum'; renderTargetView()");
  assert.match(elements.get('target-summary-box').innerHTML,/เป้าหมาย GPAX[\s\S]*3\.25/);
  run("goalScope='term'; appData.gpaTarget=3; appData.gpaxTarget=3; renderTargetView()");
});
check('planner treats I/IP as pending and W/S/U as non-GPA; partial score limits grade range',()=>{
  assert.equal(run("excludedFromGpa({quickMode:true,quickGrade:'I'})"),false);
  assert.equal(run("excludedFromGpa({quickMode:true,quickGrade:'IP'})"),false);
  for(const letter of ['W','S','U'])assert.equal(run("excludedFromGpa({quickMode:true,quickGrade:"+JSON.stringify(letter)+"})"),true);
  assert.equal(run("availableScenarioGrades({categories:[{items:[{weight:80,maxScore:100,score:70,locked:true}]}]}).join(',')"),'B+,B,C+,C,D+');
});
check('GPA targets support hundredths and clamp to the grade scale',()=>{
  assert.equal(run('snapTargetGpa(3.25)'),3.25);
  assert.equal(run('snapTargetGpa(3.264)'),3.26);
  assert.equal(run('stepTargetGpa(1.38,1)'),1.39);
  assert.equal(run('stepTargetGpa(1.38,-1)'),1.37);
  assert.equal(run('snapTargetGpa(-1)'),0);
  assert.equal(run('snapTargetGpa(5)'),4);
});
check('custom boundaries survive load',()=>assert.equal(run(`(()=>{const s=normalizeSubject({id:1,credits:3,customBoundaries:{...DEFAULT_BOUNDARY,A:90,'B+':85},categories:[]});return scoreToGrade(85,s).letter;})()`),'B+'));
check('remote replacement does not reuse stale cache',()=>assert.equal(run(`(()=>{const a={id:1,categories:[{items:[{score:85,maxScore:100,weight:100,locked:true}]}]};calcSubject(a);const b=JSON.parse(JSON.stringify(a));b.categories[0].items[0].score=60;return calcSubject(b).score;})()`),60));
check('unfinished course excluded from final GPA',()=>assert.equal(run(`calcTermGPA({id:9,subjects:[{id:2,credits:3,categories:[{items:[{score:100,maxScore:100,weight:20,locked:true},{score:'',maxScore:100,weight:80,locked:true}]}]}]}).gpa`),null));
check('weighted completed GPA 3.75',()=>assert.equal(run(`calcTermGPA({id:8,subjects:[{id:3,credits:3,quickMode:true,quickGrade:'A'},{id:4,credits:1,quickMode:true,quickGrade:'B'}]}).gpa`),3.75));
check('F-only term remains 0.00',()=>assert.equal(run(`calcTermGPA({id:7,subjects:[{id:5,credits:3,quickMode:true,quickGrade:'F'}]}).gpa`),0));
check('withdrawn course not finalized',()=>assert.equal(run(`isFinalized({quickMode:true,quickGrade:'W'})`),false));
check('special REG grades excluded from GPA',()=>assert.equal(run(`calcTermGPA({id:45,subjects:[{id:46,credits:3,quickMode:true,quickGrade:'S'},{id:47,credits:3,quickMode:true,quickGrade:'A'}]}).gpa`),4));
check('special REG grade remains visible',()=>assert.equal(run(`scoreToGrade(null,{quickMode:true,quickGrade:'I'}).letter`),'I'));
check('REG metadata survives normalization',()=>assert.equal(run(`normalizeAppData({terms:[{id:1,regTermKey:'1/2569',regAccountKey:'a'.repeat(64),subjects:[{id:2,regCode:'88810065',quickMode:true,quickGrade:'S'}]}]}).terms[0].subjects[0].regCode`),'88810065'));
check('invalid backup deadlines are rejected, and old saved data clears only the invalid date',()=>{
  const raw={terms:[{id:1,subjects:[{id:2,categories:[{id:3,items:[
    {id:4,deadline:'2099-02-30',score:9},{id:5,deadline:'2028-02-29'},{id:6,deadline:''}
  ]}]}]}]};
  const expression=JSON.stringify(raw);
  assert.throws(()=>run(`normalizeAppData(${expression},{strictDeadlines:true})`),{code:'INVALID_DEADLINE'});
  assert.equal(run(`normalizeAppData(${expression}).terms[0].subjects[0].categories[0].items.map(i=>i.deadline).join('|')`),'|2028-02-29|');
  raw.terms[0].subjects[0].categories[0].items[0].deadline='2099-02-28';
  assert.equal(run(`normalizeAppData(${JSON.stringify(raw)},{strictDeadlines:true}).terms[0].subjects[0].categories[0].items[0].deadline`),'2099-02-28');
});
check('W and S display saved results and are excluded from GPA',()=>{
  assert.match(run("courseResultStatusHtml({quickMode:true,quickGrade:'W'},null)"),/ถอนรายวิชา/);
  assert.match(run("courseResultStatusHtml({quickMode:true,quickGrade:'S'},null)"),/ผ่าน/);
  assert.equal(run("calcTermGPA({subjects:[{quickMode:true,quickGrade:'W',credits:3},{quickMode:true,quickGrade:'S',credits:3}]}).gpa"),null);
});
check('S/U import and display without contributing credits or points to GPA and GPAX',()=>{
  const result=run(`(()=>{
    const previous=appData;
    try {
      const {subjects,errors}=csvSubjects('Lab,3,S\\nPractice,2,u');
      const only={subjects:subjects.map(s=>normalizeSubject(s))};
      const mixed={subjects:[...only.subjects,{quickMode:true,quickGrade:'B+',credits:3}]};
      appData={terms:[only,mixed]};
      return JSON.stringify([errors,only.subjects.map(s=>scoreToGrade(null,s)),calcTermGPA(only),calcTermGPA(mixed),calcCumGPA()]);
    } finally { appData=previous; }
  })()`);
  assert.deepEqual(JSON.parse(result),[[],[{letter:'S',gp:null},{letter:'U',gp:null}],{gpa:null,credits:0},{gpa:3.5,credits:3},{gpa:3.5,credits:3}]);
  assert.match(run("courseResultStatusHtml({quickMode:true,quickGrade:'U'},null)"),/ไม่ผ่าน/);
});
check('term target and forecast locks survive normalization independently',()=>{
  assert.equal(run(`(()=>{
    const d=normalizeAppData({gpaTarget:3.5,gpaxTarget:3.1,terms:[
      {id:1,gpaTarget:0,forecastGrades:{2:'B+',999:'A',3:'W'},subjects:[{id:2},{id:3}]},
      {id:10,gpaTarget:3.25,forecastGrades:{11:'C'},subjects:[{id:11}]}
    ]});const next=normalizeAppData(JSON.parse(JSON.stringify(d)));
    return [next.terms[0].gpaTarget,next.terms[1].gpaTarget,next.gpaxTarget,
      JSON.stringify(next.terms[0].forecastGrades),JSON.stringify(next.terms[1].forecastGrades)].join('|');
  })()`),'0|3.25|3.1|{"2":"B+"}|{"11":"C"}');
});
check('task completion round trip never invents a score or changes weight',()=>{
  assert.equal(run(`(()=>{
    const data=normalizeAppData({terms:[{id:1,subjects:[{id:2,categories:[{id:3,items:[
      {id:4,deadline:'2027-06-01',score:'',weight:25,completed:true,locked:true},
      {id:5,deadline:'2027-06-01',score:0,weight:25,completed:'true'}
    ]}]}]}]});
    const items=normalizeAppData(JSON.parse(JSON.stringify(data))).terms[0].subjects[0].categories[0].items;
    return JSON.stringify(items.map(i=>[i.score,i.weight,i.completed===true]));
  })()`),'[["",25,true],[0,25,false]]');
});
check('zero GPA target preserved',()=>assert.equal(run(`normalizeAppData({terms:[],gpaTarget:0}).gpaTarget`),0));
check('malformed subject rejected',()=>assert.throws(()=>run(`normalizeAppData({terms:[{id:1,subjects:[null]}]})`)));
check('duplicate IDs remapped',()=>assert.equal(run(`(()=>{const d=normalizeAppData({terms:[{id:1,subjects:[{id:2},{id:2}]}]});return d.terms[0].subjects[0].id!==d.terms[0].subjects[1].id;})()`),true));
check('import score clamped to maximum',()=>assert.equal(run(`normalizeSubject({id:1,categories:[{id:1,items:[{id:2,score:200,maxScore:100,weight:100}]}]}).categories[0].items[0].score`),100));
check('CSV supports quoted commas/newlines/escaped quotes',()=>assert.equal(run(`csvSubjects('subject,credits,grade\\n"Coding, part 1",3,A\\n"A ""quote""\\nnext",1,B').subjects[1].name`),'A "quote"\nnext'));
check('CSV preserves zero credit',()=>assert.equal(run(`csvSubjects('subject,credits,grade\\nTest,0,A').subjects[0].credits`),0));
check('CSV rejects invalid grades and credits',()=>assert.equal(run(`csvSubjects('Test,-3,A\\nOther,3,Z').errors.length`),2));
check('CSV rejects unclosed quotes',()=>assert.throws(()=>run(`parseCSV('"unclosed')`)));
run(src.slice(src.indexOf('const subjectNameCollator'),src.indexOf('const subjectSortSelect')));
run(src.slice(src.indexOf('const matchesSetting ='),src.indexOf('const updateSettingsSearch =')));
check('settings search combines aliases and Thai labels',()=>{
  const matches=run('matchesSetting');
  assert.equal(matches('ธีมแอป','dark light','DARK ธีม'),true);
  assert.equal(matches('ธีมแอป','dark light','dark pdf'),false);
  assert.equal(matches('นำเข้า ส่งออก','PDF backup','  pdf  '),true);
});
check('directory combines name or code search with pending and upcoming filters',()=>{
  const match = run('directoryMatches');
  const course = {id:3,name:'Software Engineering',regCode:'88823465',quickMode:true,quickGrade:null};
  const upcoming = new Map([[3,{}]]);
  assert.equal(match(course,'  SOFTware ','pending',upcoming),true);
  assert.equal(match(course,'8234','due',upcoming),true);
  assert.equal(match(course,'physics','due',upcoming),false);
  assert.equal(match(course,'','due',new Map()),false);
  assert.equal(match({...course,quickGrade:'F'},'','pending',upcoming),false);
  assert.equal(match({...course,quickGrade:'S'},'','pending',upcoming),false);
});
check('course sorting is stable, keeps unranked courses last and preserves the stored order',()=>{
  const orders = run(`(()=>{
    const subjects = [
      normalizeSubject({id:11,name:'ทดสอบ 10',credits:3,quickMode:true,quickGrade:'F'}),
      normalizeSubject({id:12,name:'ทดสอบ 2',credits:1,regCode:'100010',quickMode:true,quickGrade:'W'}),
      normalizeSubject({id:13,name:'กฎหมาย',credits:3,regCode:'100002',quickMode:true,quickGrade:'A'}),
      normalizeSubject({id:14,name:'ขับร้อง',credits:0,regCode:'100003'})
    ];
    const ids = rows => rows.map(({subject}) => subject.id).join(',');
    return JSON.stringify({
      name:ids(orderSubjectRows(subjects,'name-asc')),
      code:ids(orderSubjectRows(subjects,'code-desc')),
      gradeUp:ids(orderSubjectRows(subjects,'grade-asc')),
      gradeDown:ids(orderSubjectRows(subjects,'grade-desc')),
      credits:ids(orderSubjectRows(subjects,'credits-desc')),
      manual:ids(orderSubjectRows(subjects,'manual')),
      saved:subjects.map(subject=>subject.id).join(',')
    });
  })()`);
  assert.deepEqual(JSON.parse(orders),{
    name:'13,14,12,11',code:'12,14,13,11',gradeUp:'11,13,12,14',gradeDown:'13,11,12,14',
    credits:'11,13,12,14',manual:'11,12,13,14',saved:'11,12,13,14'
  });
});
check('required 3.20 rounds up to B+',()=>assert.equal(run('mapGPtoLetter(3.2)'),'B+'));
check('storage keys separate guest and accounts',()=>{run(`storageSet('guest_mode','true')`);assert.equal(run('dataKey()'),'st_data:guest');run(`storageSet('guest_mode','false')`);assert.equal(run('dataKey()'),'st_data:user:user-a');});
(async()=>{
 run(`dataOwner=dataKey();remotePayload=null;localDirty=true;`);assert.equal(await run('flushSync()'),true);check('transaction writes first revision',()=>assert.equal(writes,1));
 const before=JSON.stringify(server);server={payload:JSON.stringify({terms:[{id:1,name:'Remote',subjects:[]}],gpaTarget:3})};
 run(`appData.gpaTarget=3.5;localDirty=true;`);await run('flushSync()');check('stale client cannot overwrite newer remote data',()=>{assert.equal(writes,1);assert.notEqual(JSON.stringify(server),before);assert.equal(run('localDirty'),true);});
 check('cloud snapshot clears calculation cache',()=>assert(src.includes('applyData(next)')));
 check('PIN v2 cleared on logout',()=>assert(src.includes("storageRemove('app_pin_v2')")));
 check('sync guard rejects oversized documents',()=>assert.equal(run(`syncSizeOK('x'.repeat(900000))`),false));
 check('legacy account data is not migrated into Guest',()=>{
   run(`storageSet('st_data',JSON.stringify({terms:[{id:1,name:'Private legacy',subjects:[]}]}));storageSet('guest_mode','true');dataOwner=null;`);
   run('loadData()');assert.notEqual(run('getTerm().name'),'Private legacy');assert(run("storageGet('st_data:legacy-recovery')"));
 });
 check('different accounts have different storage keys',()=>{
   run("storageSet('guest_mode','false');userId='user-b'");assert.equal(run('dataKey()'),'st_data:user:user-b');
 });
 check('guest never requires a Firebase user',()=>{
   const fn=src.slice(src.indexOf('const handleAuthUser ='),src.indexOf("const restoreAppSession ="));
   run("const checkPinAndStart=()=>{};const showLoginView=()=>{throw new Error('guest forced to login')};const showLoginButtons=()=>{};storageSet('guest_mode','true');isAppStarted=true;");
   run(fn);run('handleAuthUser(null)');assert.equal(run('isAppStarted'),true);
 });
 check('remote updates preserve the open subject draft and its original term',()=>{
   assert.equal(run(`(()=>{
     currentTermId=41;currentSubjId=42;currentView='subject';
     subjectDraft={id:42,termId:41,name:'Draft in progress'};
     applyData({currentTermId:50,terms:[{id:41,name:'Term one',subjects:[]},{id:50,name:'Term two',subjects:[]}]});
     const preserved=isDraftSubject() && currentTermId===41 && currentView==='subject' && getSubject().name==='Draft in progress';
     subjectDraft=null;currentSubjId=null;currentView='dashboard';
     return preserved;
   })()`),true);
 });
 check('a rejected local draft save does not queue a cloud write',()=>{
   assert.equal(run(`(()=>{
     const impl=localStorage.setItem;
     localStorage.setItem=()=>{throw new Error('QuotaExceededError')};
     try { localDirty=false;return saveData({requireLocal:true})===false && !localDirty; }
     finally { localStorage.setItem=impl; }
   })()`),true);
 });
 check('a backup that cannot be saved does not replace the current account or queue cloud sync',()=>{
   run(src.slice(src.indexOf('const preserveCurrent ='),src.indexOf("document.getElementById('btn-restore')")));
   assert.equal(run(`(()=>{
     const previous = appData;
     const impl = localStorage.setItem;
     localDirty = false;
     localStorage.setItem = (key,value) => {
       if(key === dataKey()) throw new Error('QuotaExceededError');
       impl(key,value);
     };
     try {
       mergeImported({terms:[{id:901,name:'Imported',subjects:[]}]});
       return appData === previous && !localDirty && storageGet(dataKey()+':recovery') === JSON.stringify(previous);
     } finally { localStorage.setItem = impl; }
   })()`),true);
 });
 check('backup import merges matching term without duplicating or overwriting grades',()=>{
   assert.equal(run(`(()=>{
     const local={terms:[{id:1,name:'Term',subjects:[{id:2,name:'Math',regCode:'123456',quickGrade:'A'}]}]};
     const incoming={terms:[{id:1,name:'Term',subjects:[{id:2,name:'Math',regCode:'123456',quickGrade:'F'},{id:3,name:'Science',regCode:'654321'}]}]};
     const first=backupImportPlan(local,incoming),second=backupImportPlan(first.data,incoming);
     return [first.stats.newCourses,first.stats.skippedCourses,second.stats.newCourses,first.data.terms[0].subjects[0].quickGrade,second.data.terms.length].join('|');
   })()`),'1|1|0|A|1');
 });
 check('backup import keeps same-name REG courses with different codes and leaves current calendar intact',()=>{
   assert.equal(run(`(()=>{
     const local={calendar:{name:'local'},terms:[{id:10,name:'Term',subjects:[{id:2,name:'Math',regCode:'123456'}]}]};
     const imported={calendar:{name:'incoming'},terms:[{id:10,name:'Term',subjects:[{id:3,name:'Math',regCode:'654321'}]}]};
     const plan=backupImportPlan(local,imported);return [plan.stats.newCourses,plan.stats.calendarSkipped,plan.data.calendar.name,local.terms[0].subjects.length].join('|');
   })()`),'1|true|local|1');
 });
 check('backup import never merges distinct known REG accounts',()=>{
   assert.equal(run(`(()=>{
     const local={terms:[{id:1,name:'Term',regAccountKey:'a'.repeat(64),regTermKey:'1/2569',subjects:[{id:2,name:'Math'}]}]};
     const incoming={terms:[{id:1,name:'Term',regAccountKey:'b'.repeat(64),regTermKey:'1/2569',subjects:[{id:2,name:'Math'}]}]};
     return backupImportPlan(local,incoming).data.terms.length;
   })()`),2);
 });
 check('forecast survives ID collision across terms without modifying actual grade',()=>{
   assert.equal(run(`(()=>{
     const data=normalizeAppData({terms:[{id:1,subjects:[{id:2}]},{id:3,forecastGrades:{2:'B'},subjects:[{id:2,quickMode:true,quickGrade:'A'}]}]});
     const t=data.terms[1],course=t.subjects[0];return [t.forecastGrades[course.id],course.quickGrade,course.id!==2].join('|');
   })()`),'B|A|true');
 });
 check('tab conflict blocks writes before mutation can reach storage',()=>{
   assert.equal(run(`(()=>{const key=dataKey(),before=storageGet(key);tabConflictKey=key;try{return saveData({requireLocal:true})===false&&storageGet(key)===before;}finally{tabConflictKey=null;}})()`),true);
 });
 check('CSV import keeps existing data and does not queue sync when local save fails',()=>{
   assert.equal(run(`(()=>{
     const previous = appData, impl = localStorage.setItem;
     localDirty = false;
     localStorage.setItem = (key,value) => {
       if (key === dataKey()) throw new Error('QuotaExceededError');
       impl(key,value);
     };
     try {
       const subject = csvSubjects('Test,3,A').subjects;
       return importCsvSubjects(subject) === false && appData === previous && !localDirty &&
         storageGet(dataKey()+':recovery') === JSON.stringify(previous);
     } finally { localStorage.setItem = impl; }
   })()`),true);
 });
 check('CSV import persists courses before applying them',()=>{
   assert.equal(run(`(()=>{
     const before = getTerm().subjects.length;
     const subject = csvSubjects('CSV course,3,A').subjects;
     return importCsvSubjects(subject) && getTerm().subjects.length === before + 1 &&
       JSON.parse(storageGet(dataKey())).terms.find(t=>t.id===currentTermId).subjects.length === before + 1;
   })()`),true);
 });
 check('storage failure is handled',()=>{run(`localStorage.setItem=()=>{throw new Error('QuotaExceededError')}`);assert.equal(run(`storageSet('test','x')`),false);});
 console.log(`${tests} checks passed`);
})().catch(e=>{console.error(e);process.exit(1)});

