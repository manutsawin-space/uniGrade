const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const mock=`export const initializeApp=()=>({}),getAuth=()=>({currentUser:null}),getFirestore=()=>({}),onAuthStateChanged=(a,cb)=>{queueMicrotask(()=>cb(null));return ()=>{}};export class GoogleAuthProvider{setCustomParameters(){}};export const signInWithPopup=()=>{},signInWithCustomToken=()=>{},signOut=async()=>{},doc=()=>{},setDoc=()=>{},onSnapshot=()=>{},runTransaction=()=>{},getDocFromServer=()=>{},deleteDoc=()=>{},serverTimestamp=()=>{};`;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
 for(const width of [320,390,1366]){
 const ctx=await browser.newContext({viewport:{width,height:width===320?568:844},isMobile:width<900,hasTouch:width<900,reducedMotion:'reduce',serviceWorkers:'block'});
 const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.route('https://**',r=>r.abort());await p.route('**/vendor/firebase-11.6.1.js*',r=>r.fulfill({body:mock,contentType:'application/javascript'}));
 await p.addInitScript(()=>{localStorage['st_data:guest:reg-intro-dismissed']='true';localStorage['st_data:guest']=JSON.stringify({terms:[{id:1,name:'Synthetic A',subjects:[{id:2,name:'Mock course',credits:3,quickMode:false,categories:[{id:21,type:'assignment',name:'คะแนนเก็บ',items:[]},{id:24,type:'midterm',name:'กลางภาค',items:[]},{id:25,type:'final',name:'ปลายภาค',items:[]}]}]},{id:10,name:'Synthetic B',subjects:[]}],currentTermId:1,gpaTarget:3.5});});
 await p.goto(process.env.TEST_URL||'http://127.0.0.1:8856');
 const tap=async s=>{const l=p.locator(s).first();await l.waitFor();if(width<900)await l.tap();else await l.click();};
 const navigate=async v=>tap(v==='settings'&&width<900?'.mobile-settings':'.dock-item[data-view='+v+']');
 const confirm=async accept=>{await p.locator('#custom-modal').waitFor();await tap(accept?'#cm-confirm':'#cm-cancel');};
 await tap('#access-other-methods > summary');await tap('#btn-login-guest');await navigate('subjects');await tap('#subjects-grid [data-id="2"]');await tap('#btn-add-score-direct');
 await p.locator('#score-item-name').fill('First mock');await p.locator('#score-item-earned').fill('5');
 await tap('#score-save-next');await p.locator('#inline-score-editor').waitFor();
 assert.equal(await p.locator('#score-item-name').inputValue(),'');assert.equal(await p.locator('#score-item-earned').inputValue(),'');
 await p.locator('#score-item-name').fill('Second mock');
 // Direct history navigation must ask first and recover the URL on cancellation.
 const original=p.url();await p.evaluate(()=>history.back());await confirm(false);
 assert.equal(p.url(),original);assert.equal(await p.locator('#score-item-name').inputValue(),'Second mock');
 await p.evaluate(()=>history.back());await confirm(true);await p.locator('#view-subjects').waitFor();
 await tap('#subjects-grid [data-id="2"]');await tap('#btn-edit-subject');
 await p.locator('#subject-edit-name').fill('Unsaved rename');await tap('#subject-edit-modal .screen-back');await confirm(false);
 assert.equal(await p.locator('#subject-edit-name').inputValue(),'Unsaved rename');await tap('#subject-edit-modal .screen-back');await confirm(true);
 await navigate('calendar');await tap('[data-plan=assignment]');await p.locator('#calendar-planner [name=title]').fill('Unsaved task');
 await tap('#calendar-planner [data-cancel]');await confirm(false);assert.equal(await p.locator('#calendar-planner [name=title]').inputValue(),'Unsaved task');
 await navigate('targets');await confirm(false);assert.equal(await p.locator('#calendar-planner [name=title]').inputValue(),'Unsaved task');
 await p.locator('#term-select').selectOption('10');await confirm(false);assert.equal(await p.locator('#term-select').inputValue(),'1');
 await tap('#calendar-planner [data-cancel]');await confirm(true);
 await navigate('analytics');await tap('.analytics-report-actions button');await p.locator('#pdf-export-modal').waitFor();assert.match(await p.locator('#pdf-export-modal .screen-back').innerText(),/กลับ/);await tap('#pdf-export-modal .screen-back');
 assert.deepEqual(errors,[]);
 console.log('PASS workspace browser',width);
 await ctx.close();
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
