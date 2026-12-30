const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
fs.mkdirSync('tests/evidence',{recursive:true});
const mock=`export const initializeApp=()=>({}),getAuth=()=>({currentUser:null}),getFirestore=()=>({}),onAuthStateChanged=(a,cb)=>{queueMicrotask(()=>cb(null));return ()=>{}};export class GoogleAuthProvider{setCustomParameters(){}};export const signInWithPopup=()=>{},signInWithCustomToken=()=>{},signOut=async()=>{},doc=()=>{},setDoc=()=>{},onSnapshot=()=>{},runTransaction=()=>{},getDocFromServer=()=>{},deleteDoc=()=>{},serverTimestamp=()=>{};`;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  for(const [width,theme] of [[320,'light'],[390,'light'],[390,'dark'],[820,'dark'],[1366,'light']]){
   const ctx=await browser.newContext({viewport:{width,height:width===320?568:844},isMobile:width<=900,hasTouch:width<=900,reducedMotion:'reduce',serviceWorkers:'block'});
   const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.route('https://**',r=>r.abort());await p.route('**/vendor/firebase-11.6.1.js*',r=>r.fulfill({body:mock,contentType:'application/javascript'}));
   await p.addInitScript(theme=>{localStorage.st_theme=theme;localStorage['st_data:guest:reg-intro-dismissed']='true';localStorage['st_data:guest']=JSON.stringify({terms:[{id:1,name:'เทอมจำลอง',subjects:[{id:2,name:'Synthetic Extended Software Engineering and Collaborative Documentation / วิชาจำลองชื่อยาวสำหรับทดสอบการแสดงผล',credits:3,quickMode:false,categories:[{id:21,type:'assignment',name:'คะแนนเก็บ',items:[{id:22,name:'งานตัวอย่าง',score:8,maxScore:10,weight:10,locked:true},{id:23,name:'รอคะแนน',score:'',maxScore:20,weight:20,locked:true}]},{id:24,type:'midterm',name:'สอบกลางภาค',items:[]},{id:25,type:'final',name:'สอบปลายภาค',items:[]}]}]},{id:10,name:'เทอมก่อน',subjects:[]}],currentTermId:1,gpaTarget:3.5});},theme);
   await p.goto(process.env.TEST_URL||'http://127.0.0.1:8856');
   const tap=async s=>{const l=p.locator(s).first();await l.waitFor();if(width<=900)await l.tap();else await l.click();};
   const field=id=>p.locator('#score-item-'+id);
   const list=async()=>p.evaluate(()=>JSON.parse(localStorage['st_data:guest']).terms[0].subjects[0].categories.flatMap(c=>c.items.map(i=>({...i,category:c.id}))));
   const save=()=>tap('#score-editor-form button[type=submit]');
   const options=p.locator('.score-more-options');
   const nav=async v=>tap('.dock-item[data-view='+v+']');
   await tap('#access-other-methods > summary');await tap('#btn-login-guest');await nav('subjects');await tap('#subjects-grid [data-id="2"]');await tap('#btn-add-score-direct');
   await p.locator('#inline-score-editor').waitFor();
   assert.equal(await p.locator('#score-editor-categories option').count(),3);
   assert.ok(await p.locator('#score-editor-categories').isVisible());
   assert.ok(await p.locator('#inline-score-editor').evaluate(el=>!el.closest('.cat-box')),'new form full width');
   const pair=await p.locator('.score-entry-pair').evaluate(el=>Array.from(el.querySelectorAll('input')).map(e=>e.getBoundingClientRect().width));
   assert.ok(pair.every(w=>w>=90),JSON.stringify(pair));
   assert.ok(await p.locator('#score-editor-form').evaluate(e=>e.scrollWidth<=e.clientWidth+2));
   await p.locator('#score-editor-categories').selectOption('25');
   assert.match(await field('name').getAttribute('placeholder'),/ปลายภาค/);
   await field('max').fill('20');await field('earned').fill('21');
   assert.equal(await field('earned').getAttribute('aria-invalid'),'true');await save();assert.equal((await list()).length,2);
   await field('earned').fill('');await field('weight').fill('71');await save();assert.equal((await list()).length,2);
   await tap('#score-fill-weight');assert.equal(await field('weight').inputValue(),'70');
   assert.match(await p.locator('#weight-help').innerText(),/รอคะแนน/);assert.equal(await options.getAttribute('open'),null);
   if(width===390){await p.locator('#inline-score-editor').scrollIntoViewIfNeeded();await p.screenshot({path:'tests/evidence/score-simple-'+theme+'.jpg',quality:86,animations:'disabled'});}
   await tap('.score-more-options summary');await field('deadline').fill('2027-07-05');
   const deadlineFits=await field('deadline').evaluate(e=>{const r=e.getBoundingClientRect(), l=e.closest('label').getBoundingClientRect();return r.left>=l.left-2&&r.right<=l.right+2&&Math.abs(r.width-l.width)<2;});assert.ok(deadlineFits,'score date field aligns with its label');

   await save();let rows=await list();assert.equal(rows.length,3);const pending=rows.find(i=>i.category===25);assert.equal(pending.score,'');assert.equal(pending.weight,70);assert.equal(pending.deadline,'2027-07-05');
   await tap('[data-score-id="'+pending.id+'"]');assert.equal(await field('earned').inputValue(),'');assert.ok(await options.getAttribute('open')!==null);
   await field('earned').fill('0');await p.locator('#score-editor-categories').selectOption('24');await save();
   rows=await list();const moved=rows.find(i=>i.id===pending.id);assert.equal(rows.length,3);assert.equal(moved.category,24);assert.equal(moved.score,0);assert.equal(moved.deadline,'2027-07-05');
   await tap('[data-score-id="'+pending.id+'"]');await field('earned').fill('19');await tap('#cancel-inline-score');await p.locator('#custom-modal').waitFor();await tap('#cm-cancel');assert.equal(await field('earned').inputValue(),'19');
   await nav('calendar');await p.locator('#custom-modal').waitFor();await tap('#cm-cancel');assert.equal(await field('earned').inputValue(),'19');
   await tap('#cancel-inline-score');await tap('#cm-confirm');assert.equal((await list()).find(i=>i.id===pending.id).score,0);
   await nav('calendar');await p.locator('#calendar-jump-date').fill('2027-07-05');await p.locator('.calendar-task').filter({has:p.locator('[data-item="'+pending.id+'"]')}).locator('summary').click();await tap('#view-calendar [data-item="'+pending.id+'"]');
   await p.locator('#subject-score-editor').waitFor();assert.equal(await field('deadline').inputValue(),'2027-07-05');assert.ok(await options.getAttribute('open')!==null);
   if(width===390&&theme==='light'){await p.locator('#toast-container .toast').waitFor({state:'hidden'});await p.screenshot({path:'tests/evidence/score-calendar-edit.jpg',quality:86,animations:'disabled'});}
   await field('deadline').fill('2027-07-06');await save();assert.equal(await p.locator('#study-month').getAttribute('data-day'),'2027-07-06');assert.equal((await list()).find(i=>i.id===pending.id).deadline,'2027-07-06');
   // Dashboard uses the same editor, with a direct category picker.
   await nav('dashboard');
   const resume=p.locator('.resume-score-card');await resume.waitFor();
   const geo=await resume.evaluate(e=>{const r=e.getBoundingClientRect(), name=e.querySelector('small'), bounds=name.getBoundingClientRect(), style=getComputedStyle(name);return {height:r.height,fit:e.scrollWidth<=e.clientWidth+2,nameFits:bounds.height<=parseFloat(style.lineHeight)*2+2};});
   assert.ok(geo.height>=44&&geo.height<=96&&geo.fit&&geo.nameFits,JSON.stringify(geo));
   await tap('.resume-score-card');await p.locator('#subject-score-editor').waitFor();assert.ok(await p.locator('#score-editor-categories').isVisible());await field('earned').fill('4');await p.keyboard.press('Escape');await p.locator('#custom-modal').waitFor();await tap('#cm-cancel');assert.equal(await field('earned').inputValue(),'4');await tap('#cancel-inline-score');await tap('#cm-confirm');
   assert.equal((await list()).length,3);assert.deepEqual(errors,[]);
   console.log('PASS',width,theme,'full-width add, categories, invalid values, remaining weight, pending/zero, move, draft cancel, calendar date and dashboard');
   await ctx.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
