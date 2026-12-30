// Browser check for the mobile dock shape and moving lens. Uses synthetic Guest data.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const mock=`export const initializeApp=()=>({}),getAuth=()=>({currentUser:null}),getFirestore=()=>({}),onAuthStateChanged=(a,cb)=>{queueMicrotask(()=>cb(null));return ()=>{}};
export class GoogleAuthProvider{setCustomParameters(){}}
export const signInWithPopup=()=>{},signInWithCustomToken=()=>{},signOut=async()=>{},doc=()=>{},setDoc=()=>{},onSnapshot=()=>{},runTransaction=()=>{},getDocFromServer=()=>{},deleteDoc=()=>{},serverTimestamp=()=>{};`;
(async()=>{
  fs.mkdirSync('tests/evidence',{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
  for(const [width,theme,reducedMotion] of [[320,'light','no-preference'],[390,'light','no-preference'],[390,'dark','no-preference'],[820,'dark','reduce'],[1366,'light','no-preference']]){
    const context=await browser.newContext({viewport:{width,height:780},reducedMotion,serviceWorkers:'block'});
    const page=await context.newPage();const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('https://**',r=>r.abort());
    await page.route('**/vendor/zaki-glass-nav.js*',r=>r.abort()); // legacy fallback regression
    await page.route('**/vendor/firebase-11.6.1.js*',r=>r.fulfill({body:mock,contentType:'application/javascript'}));
    await page.addInitScript(theme=>{localStorage.st_theme=theme;localStorage['st_data:guest:reg-intro-dismissed']='true';localStorage['st_data:guest']=JSON.stringify({terms:[{id:1,name:'เทอมตัวอย่าง',subjects:[{id:2,name:'Software Engineering',credits:3,quickMode:true,quickGrade:'A'}]}],currentTermId:1});},theme);
    await page.goto(process.env.TEST_URL||'http://127.0.0.1:8856');await page.locator('#access-other-methods > summary').click();await page.locator('#btn-login-guest').click();await page.locator('#main-app').waitFor();await page.waitForTimeout(300);
    const dock=page.locator('#apple-dock'),lens=dock.locator('.dock-lens');
    const measure=()=>dock.evaluate(el=>{
      const r=el.getBoundingClientRect(),l=el.querySelector('.dock-lens'),s=getComputedStyle(el),ls=getComputedStyle(l);
      const radius=parseFloat(s.borderTopLeftRadius),lr=parseFloat(ls.borderTopLeftRadius);
      return {radius,lr,h:r.height,lensHeight:l.offsetHeight,filter:s.backdropFilter,lensDisplay:ls.display,centerX:l.getBoundingClientRect().x+l.getBoundingClientRect().width/2,outerLeft:r.x,outerRight:r.right};
    });
    const initial=await measure();console.log(width,theme,initial);
    if(width<=900){
      if(!process.env.BEFORE){
        assert.ok(initial.radius>=initial.h/2,'outer should be a capsule');
        assert.ok(initial.lr>=initial.lensHeight/2,'inner should be a capsule');
        assert.notEqual(initial.filter,'none','frosted dock not overridden');
      }
      if(width===390&&theme==='light')await dock.screenshot({path:'tests/evidence/dock-'+(process.env.BEFORE?'before':'after')+'.png',animations:'disabled'});
      const tabs=dock.locator('.dock-item[data-view]:visible');
      const target=tabs.nth(2),b=await target.boundingBox();
      await page.mouse.move(b.x+b.width/2,b.y+b.height/2);await page.mouse.down();await page.waitForTimeout(230);
      assert.ok(await dock.evaluate(el=>el.classList.contains('is-pressed')));
      const pressed=await measure();
      assert.ok(Math.abs(pressed.centerX-(b.x+b.width/2))<3,'lens aligned with pressed tab');
      if(width===390&&theme==='dark'&&!process.env.BEFORE)await dock.screenshot({path:'tests/evidence/dock-pressed-dark.png'});
      const end=await tabs.nth(4).boundingBox();
      await page.mouse.move(end.x+end.width/2,end.y+end.height/2,{steps:8});await page.mouse.up();
      assert.ok(await tabs.nth(4).evaluate(el=>el.classList.contains('active')));
      assert.equal(await dock.evaluate(el=>el.classList.contains('is-pressed')),false);
      await tabs.nth(0).focus();await page.keyboard.press('Enter');assert.ok(await tabs.nth(0).evaluate(el=>el.classList.contains('active')));
    }else assert.equal(initial.lensDisplay,'none');
    assert.deepEqual(errors,[]);await context.close();
  }
  await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
