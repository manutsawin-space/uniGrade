const {chromium}=require('playwright');
const fs=require('fs');
const assert=require('node:assert/strict');
fs.mkdirSync('tests/evidence',{recursive:true});
const mock=`export const initializeApp=()=>({}),getAuth=()=>({currentUser:null}),getFirestore=()=>({}),onAuthStateChanged=(a,cb)=>{queueMicrotask(()=>cb(null));return ()=>{}};export class GoogleAuthProvider{setCustomParameters(){}};export const signInWithPopup=()=>{},signInWithCustomToken=()=>{},signOut=async()=>{},doc=()=>{},setDoc=()=>{},onSnapshot=()=>{},runTransaction=()=>{},getDocFromServer=()=>{},deleteDoc=()=>{},serverTimestamp=()=>{};`;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
 for(const [width,theme] of [[320,'light'],[390,'light'],[390,'dark'],[820,'dark'],[1366,'light']]){
 const ctx=await browser.newContext({viewport:{width,height:width===320?568:844},hasTouch:width<=900,isMobile:width<=900,reducedMotion:'reduce',serviceWorkers:'block'});
 const p=await ctx.newPage();await p.route('https://**',r=>r.abort());await p.route('**/vendor/firebase-11.6.1.js*',r=>r.fulfill({body:mock,contentType:'application/javascript'}));
 await p.addInitScript(theme=>{let day=new Date(Date.now()+86400000*3).toISOString().slice(0,10);localStorage.st_theme=theme;localStorage['st_data:guest:reg-intro-dismissed']='true';localStorage['st_data:guest']=JSON.stringify({terms:[{id:1,name:'ปี 2 เทอม 1',subjects:[{id:2,name:'Software Engineering Process การพัฒนาซอฟต์แวร์',credits:3,quickMode:false,categories:[{id:21,type:'assignment',name:'คะแนนเก็บ',items:[{id:22,name:'งานกลุ่ม',score:8,maxScore:10,weight:10,deadline:day},{id:23,name:'รายงาน',score:'',maxScore:20,weight:20,deadline:day}]},{id:24,type:'midterm',name:'กลางภาค',items:[]},{id:25,type:'final',name:'ปลายภาค',items:[]}]},{id:3,name:'Data Structures',credits:3,quickMode:true,quickGrade:'A'},{id:4,name:'คณิตศาสตร์ดิสครีต',credits:2,quickMode:true},{id:5,name:'Linear Algebra',credits:3,quickMode:true},{id:6,name:'Probability',credits:1,quickMode:true}]},{id:10,name:'ปี 1 เทอม 2',subjects:[{id:11,name:'Demo',credits:3,quickMode:true,quickGrade:'C'}]}],currentTermId:1,gpaTarget:3.5,gpaxTarget:3.1});},theme);

 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(process.env.TEST_URL || 'http://127.0.0.1:8856');
 const tap=async selector=>{const l=p.locator(selector).first();await l.waitFor();if(width<=900) await l.tap();else await l.click();};
 const fit=async selector=>{assert.ok(await p.locator(selector).evaluate(e=>e.scrollWidth<=e.clientWidth+2),selector+' overflow');};
 const size=async (selector,minWidth=44)=>{if(width>900)return;const b=await p.locator(selector).first().boundingBox();assert.ok(b&&b.height>=43.5&&b.width>=minWidth-.5,selector+' touch target '+JSON.stringify(b));};
 const navigate=async v=>{await tap(v==='settings'&&width<=900?'.mobile-settings':'.dock-item[data-view='+v+']');await fit('#view-'+v);assert.equal(await p.locator('#workspace-render-error').isVisible(),false,v+' render error');};
 await tap('#access-other-methods > summary');await tap('#btn-login-guest');await size('#term-select');
 await navigate('subjects');await tap('#btn-add-subject');await p.locator('#directory-course-form [name=course]').fill('Draft UX sample');await tap('#directory-course-form [data-course-advanced]');assert.equal(await p.locator('#subj-name-input').inputValue(),'Draft UX sample');
 await tap('#subj-credits-container button:nth-child(2)');assert.equal(await p.locator('#subj-name-input').inputValue(),'Draft UX sample');
 await tap('#btn-cancel-subject');await tap('#cm-cancel');assert.equal(await p.locator('#subj-name-input').inputValue(),'Draft UX sample');await tap('#btn-cancel-subject');await tap('#cm-confirm');await tap('#subjects-grid [data-id="2"]');await size('#btn-edit-subject');await size('#btn-add-score-direct');
 await tap('#btn-add-score-direct');await p.locator('#inline-score-editor').waitFor();
 assert.equal(await p.locator('#score-repeat-option').evaluate(e=>getComputedStyle(e).display),'flex');
 await p.locator('#score-item-name').fill('Touch test');await p.locator('#score-item-earned').fill('8');
 await p.locator('#score-item-max').fill('10');await p.locator('#score-item-weight').fill('10');
 await tap('#score-editor-form button[type=submit]');await p.getByText('Touch test',{exact:true}).first().waitFor();
 if(width===390&&theme==='light'){await p.locator('#toast-container .toast').waitFor({state:'hidden'});await p.locator('#btn-add-score-direct').scrollIntoViewIfNeeded();await p.screenshot({path:'tests/evidence/mobile-ux-score.png',animations:'disabled'});}
 await navigate('targets');await size('#target-gpa-exact');
 await fit('.goal-input-panel');await size('.goal-apply');await size('.gpa-presets button');
 const goalGeometry=await p.locator('.goal-input-panel').evaluate(e=>{const input=e.querySelector('#target-gpa-exact'), row=e.querySelector('.target-exact-form'), bar=e.querySelector('.gpa-presets'), controls=[...bar.querySelectorAll('button')].map(b=>b.getBoundingClientRect());return {inputFits:input.scrollWidth<=input.clientWidth+2,rowFits:row.scrollWidth<=row.clientWidth+2,oneRow:controls.every(r=>Math.abs(r.top-controls[0].top)<2)};});
 assert.ok(goalGeometry.inputFits&&goalGeometry.rowFits&&goalGeometry.oneRow,JSON.stringify(goalGeometry));
 await p.locator('#target-gpa-exact').fill('3.37');await tap('#target-exact-form button');
 assert.equal(await p.locator('#target-gpa-exact').inputValue(),'3.37');
 await p.locator('[data-forecast="4"]').selectOption('B');
 const grades=await p.locator('.planner-matrix tbody tr').filter({has:p.locator('[data-forecast="4"]')}).locator('td').allTextContents();
 assert.ok(grades.length&&grades.every(g=>g.trim()==='B'));
 await tap('[data-clear-forecast]');await p.locator('#target-gpa-exact').fill('4.50');await tap('#target-exact-form button');
 assert.equal(await p.locator('#target-gpa-range').inputValue(),'3.37');await tap('[data-goal-scope="cum"]');assert.equal(await p.locator('#target-gpa-exact').inputValue(),'3.10');await tap('[data-goal-scope="term"]');
 assert.equal(await p.locator('#target-gpa-exact').inputValue(),'3.37');await fit('.planner-matrix');
 if(width===390){await p.locator('#toast-container .toast').waitFor({state:'hidden'});await p.locator('.planner-matrix').scrollIntoViewIfNeeded();await p.screenshot({path:'tests/evidence/mobile-ux-plans-'+theme+'.png',animations:'disabled'});}
 await navigate('calendar');
 const calendarGeometry=await p.locator('#view-calendar').evaluate(e=>{
   const rect=s=>e.querySelector(s).getBoundingClientRect();return {toolbar:rect('.calendar-toolbar').bottom,month:rect('#study-month').top,agenda:rect('.calendar-agenda-pane').top};
 });
 if(width>900){assert.ok(Math.abs(calendarGeometry.month-calendarGeometry.agenda)<3,'calendar and agenda top align');assert.ok(calendarGeometry.agenda-calendarGeometry.toolbar<32,'calendar agenda begins immediately below toolbar');}
 await size('#study-month [data-date]',width===320?38:44);await size('#calendar-jump-date');
 await p.locator('#calendar-jump-date').fill('2027-07-05');assert.equal(await p.locator('#study-month').getAttribute('data-day'),'2027-07-05');
 await tap('[data-plan=assignment]');assert.equal(await p.locator('#calendar-planner [name=date]').inputValue(),'2027-07-05');
 const dateGeometry=await p.locator('#calendar-planner form').evaluate(form=>{const d=form.elements.date.getBoundingClientRect(), title=form.elements.title.getBoundingClientRect(), course=form.elements.course.getBoundingClientRect(), parent=form.getBoundingClientRect();return {left:Math.abs(d.left-title.left),right:Math.abs(d.right-title.right),course:Math.abs(d.right-course.right),inside:d.right<=parent.right&&d.left>=parent.left};});
 assert.ok(dateGeometry.left<2&&dateGeometry.right<2&&dateGeometry.course<2&&dateGeometry.inside,JSON.stringify(dateGeometry));

 await p.locator('#calendar-planner [name=title]').fill('Calendar UX sample');await p.locator('#calendar-planner [name=date]').fill('2027-07-06');
 await tap('[data-plan=midterm]');assert.equal(await p.locator('#calendar-planner [name=date]').inputValue(),'2027-07-06');
 assert.equal(await p.locator('#calendar-planner [name=title]').inputValue(),'Calendar UX sample');
 await tap('#calendar-planner form button[type=submit],#calendar-planner form button:not([type])');await p.getByText('Calendar UX sample',{exact:true}).first().waitFor();
 assert.equal(await p.locator('#study-month').getAttribute('data-day'),'2027-07-06');await size('#view-calendar .calendar-complete');
 if(width===390&&theme==='light'){await p.locator('#study-month').scrollIntoViewIfNeeded();await p.screenshot({path:'tests/evidence/mobile-ux-calendar.png',animations:'disabled'});}
 const task=p.locator('.calendar-task').filter({hasText:'Calendar UX sample'});
 await task.locator('[data-task-action="edit"]').click();
 await p.locator('#calendar-planner [name=title]').fill('Edited calendar UX sample');
 await tap('#calendar-planner form button:not([type])');
 const edited=p.locator('.calendar-task').filter({hasText:'Edited calendar UX sample'});
 await edited.locator('[data-task-action="toggle"]').click();
 assert.equal(await edited.count(),0);
 await p.locator('#calendar-task-status').selectOption('done');
 await edited.waitFor();
 await edited.locator('[data-task-action="toggle"]').click();
 await p.locator('#calendar-task-status').selectOption('pending');
 await edited.waitFor();
 await tap('#calendar-month-toggle');assert.equal(await p.locator('#study-month').isVisible(),false);await tap('#calendar-month-toggle');
 await tap('#view-calendar .calendar-task-menu summary');await tap('#view-calendar .calendar-task-menu[open] [data-item]');await p.locator('#subject-score-editor').waitFor();await tap('#subject-score-editor .screen-back');if(await p.locator('[data-clear-day]').count())await tap('[data-clear-day]');assert.equal(await p.locator('#study-month').getAttribute('data-day'),'');
 await navigate('analytics');await navigate('settings');if(width>900)await tap('#desktop-settings-nav [data-settings-back]');await navigate('dashboard');
 assert.equal(await p.locator('#workspace-render-error').isVisible(),false);assert.deepEqual(errors,[]);console.log('PASS',width,theme,'draft, score, target, lock, date, task, edit and navigation');await ctx.close();
 }
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
