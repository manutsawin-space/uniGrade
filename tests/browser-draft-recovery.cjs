const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const mock=`export const initializeApp=()=>({}),getAuth=()=>({currentUser:null}),getFirestore=()=>({}),onAuthStateChanged=(a,cb)=>{queueMicrotask(()=>cb(null));return ()=>{}};export class GoogleAuthProvider{setCustomParameters(){}};export const signInWithPopup=()=>{},signInWithCustomToken=()=>{},signOut=async()=>{},doc=()=>{},setDoc=()=>{},onSnapshot=()=>{},runTransaction=()=>{},getDocFromServer=()=>{},deleteDoc=()=>{},serverTimestamp=()=>{};`;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
 for(const width of [390,1366]){
  const ctx=await browser.newContext({viewport:{width,height:844},hasTouch:width<900,isMobile:width<900,serviceWorkers:'block',reducedMotion:'reduce'});
  await ctx.route('https://**',r=>r.abort());
  await ctx.route('**/vendor/firebase-11.6.1.js*',r=>r.fulfill({body:mock,contentType:'application/javascript'}));
  await ctx.addInitScript(()=>{if(!localStorage['st_data:guest'])localStorage['st_data:guest']=JSON.stringify({currentTermId:1,terms:[{id:1,name:'Synthetic term',subjects:[{id:2,name:'Mock course',credits:3,categories:[{id:3,type:'assignment',name:'งาน',items:[]}]}]}],gpaTarget:3});localStorage['st_data:guest:reg-intro-dismissed']='true';});
  let page;
  const errors=[];
  const launch=async()=>{const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(process.env.TEST_URL||'http://127.0.0.1:8856');return p;};
  const saved=async()=>page.evaluate(()=>JSON.parse(localStorage['st_data:guest']));
  const reopen=async()=>{await page.close({runBeforeUnload:false});page=await launch();await page.locator('#main-app').waitFor();};
  const recover=async()=>{await page.locator('#btn-draft-recovery').click();await page.locator('#draft-recovery-list .btn-accent').first().click();};
  page=await launch();await page.locator('#access-other-methods > summary').click();await page.locator('#btn-login-guest').click();
  await page.locator('#toggle-course').click();await page.locator('#fast-course [name=course]').fill('Recover course');
  await page.locator('#fast-course [name=credits]').fill('2');
  assert.equal((await saved()).terms[0].subjects.length,1);
  await reopen();await recover();
  assert.equal(await page.locator('#fast-course [name=course]').inputValue(),'Recover course');
  assert.equal(await page.locator('#fast-course [name=credits]').inputValue(),'2');
  await page.locator('#fast-course button[type=submit]').first().click();assert.equal((await saved()).terms[0].subjects.length,2);
  await page.locator('.dock-item[data-view=subjects]').click();await page.locator('#btn-add-subject').click();
  await page.locator('#directory-course-form [name=course]').fill('Directory draft');await reopen();await recover();
  assert.equal(await page.locator('#directory-course-form [name=course]').inputValue(),'Directory draft');
  await page.locator('#directory-course-form [data-course-cancel]').click();await page.locator('#cm-confirm').click();
  await page.locator('#subjects-grid [data-id="2"]').click();await page.locator('#btn-add-score-direct').click();
  await page.locator('#score-item-name').fill('Recover score');await page.locator('#score-item-earned').fill('7');
  assert.equal((await saved()).terms[0].subjects[0].categories[0].items.length,0);
  await reopen();await recover();
  assert.equal(await page.locator('#score-item-name').inputValue(),'Recover score');
  assert.equal(await page.locator('#score-item-earned').inputValue(),'7');
  await page.locator('#score-editor-form button[type=submit]').first().click();assert.equal((await saved()).terms[0].subjects[0].categories[0].items.length,1);
  await page.locator('.dock-item[data-view=targets]').click();await page.locator('#target-gpa-exact').fill('3.67');await reopen();await recover();
  assert.equal(await page.locator('#target-gpa-exact').inputValue(),'3.67');
  assert.equal((await saved()).terms[0].gpaTarget,undefined);
  await page.locator('#target-exact-form button[type=submit]').click();assert.equal((await saved()).terms[0].gpaTarget,3.67);
  await page.locator('.dock-item[data-view=calendar]').click();await page.locator('[data-plan=assignment]').click();await page.locator('#calendar-planner [name=title]').fill('Recover task');await reopen();await recover();
  assert.equal(await page.locator('#calendar-planner [name=title]').inputValue(),'Recover task');
  assert.equal(errors.length,0,errors.join('\n'));await ctx.close();console.log('PASS draft recovery width',width);
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
