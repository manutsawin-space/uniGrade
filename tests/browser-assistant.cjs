const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
 for(const width of [320,390,1366]){
  const context=await browser.newContext({viewport:{width,height:820},isMobile:width<600,reducedMotion:'reduce',serviceWorkers:'block'});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://**',r=>r.abort());
  await page.route('**/vendor/firebase-11.6.1.js*',r=>r.fulfill({contentType:'application/javascript',body:`export const initializeApp=()=>({}),getAuth=()=>({currentUser:null}),getFirestore=()=>({}),onAuthStateChanged=(a,cb)=>{setTimeout(()=>cb(null),0);return ()=>{}};export class GoogleAuthProvider{};export const signInWithPopup=()=>{},signInWithCustomToken=()=>{},signOut=async()=>{},doc=()=>{},setDoc=()=>{},onSnapshot=()=>{},runTransaction=()=>{},getDocFromServer=()=>{},deleteDoc=()=>{},serverTimestamp=()=>{};`}));
  await page.addInitScript(()=>{localStorage['st_data:guest:reg-intro-dismissed']='true';localStorage['st_data:guest']=JSON.stringify({terms:[{id:1,name:'Demo',subjects:[]}],currentTermId:1});});
  await page.addInitScript(()=>{
    class MockRecognition {
      processLocally=false;
      static async available(options){return options.processLocally?'available':'unavailable';}
      start(){window.testRecognition=this;this.onstart();}
      stop(){this.onend();}
      abort(){this.aborted=true;}
    }
    Object.defineProperty(window,'SpeechRecognition',{value:MockRecognition,configurable:true});
  });
  await page.goto(process.env.TEST_URL||'http://127.0.0.1:8856');
  await page.locator('#access-other-methods > summary').click();await page.locator('#btn-login-guest').click();
  await page.locator('#main-app').waitFor();
  await page.evaluate(()=>window.switchView('assistant'));
  await page.locator('#assistant-mic').click();
  await page.waitForFunction(()=>window.testRecognition?.processLocally===true);
  await page.evaluate(()=>{const r=window.testRecognition;r.onresult({resultIndex:0,results:[Object.assign([{transcript:'เพิ่มวิชา Test course'}],{isFinal:true})]});r.onend();});
  assert.equal(await page.locator('#assistant-input').inputValue(),'เพิ่มวิชา Test course');
  assert.equal(await page.locator('#assistant-turns .assistant-user-message').count(),0);
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage['st_data:guest']).terms[0].subjects.length),0);
  await page.locator('#assistant-analyze').click();await page.locator('#assistant-thinking').waitFor({state:'visible'});assert.equal(await page.locator('#assistant-analyze').isEnabled(),false);await page.locator('#assistant-thinking').waitFor({state:'hidden'});assert.equal(await page.locator('#assistant-confirm').isEnabled(),false);
  await page.locator('#assistant-input').fill('3 หน่วยกิต');
  await page.locator('#assistant-analyze').click();await page.locator('#assistant-thinking').waitFor({state:'hidden'});assert.equal(await page.locator('#assistant-confirm').isEnabled(),true);
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage['st_data:guest']).terms[0].subjects.length),0);
  await page.locator('#assistant-confirm').click();
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage['st_data:guest']).terms[0].subjects.length),1);
  assert.equal(await page.locator('#assistant-history .assistant-user-message').count(),2);
  await page.locator('#assistant-undo').click();
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage['st_data:guest']).terms[0].subjects.length),0);
  assert.equal(await page.locator('#view-assistant').evaluate(e=>e.scrollWidth<=e.clientWidth+2),true);
  await page.locator('#assistant-input').fill('เพิ่มวิชา Test course 3 หน่วยกิต');await page.locator('#assistant-analyze').click();await page.locator('#assistant-thinking').waitFor({state:'hidden'});await page.locator('#assistant-confirm').click();
  await page.locator('#assistant-input').fill('Test course กลางภาค รอคะแนน');await page.locator('#assistant-analyze').click();await page.locator('#assistant-thinking').waitFor({state:'hidden'});
  await page.getByRole('button',{name:'ใช้ค่าเริ่มต้นสำหรับรายการรอคะแนน'}).click();await page.locator('#assistant-confirm').click();
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage['st_data:guest']).terms[0].subjects[0].categories.flatMap(c=>c.items)[0].score),'');
  await page.evaluate(()=>window.switchView('settings'));await page.evaluate(()=>window.openNavSettings());
  const label=page.locator('#nav-settings-list label').filter({hasText:'วิเคราะห์'});await label.locator('input').uncheck();
  await page.locator('#nav-settings-list label').filter({hasText:'Assistant'}).locator('input').check();await page.locator('#nav-save').click();
  assert.equal(await page.locator('#apple-dock [data-view=assistant]').getAttribute('data-mobile-visible'),'true');
  assert.deepEqual(errors,[]);await context.close();
 }
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
