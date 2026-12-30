const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
fs.mkdirSync('tests/evidence',{recursive:true});
const mock=`export const initializeApp=()=>({}),getAuth=()=>({currentUser:null}),getFirestore=()=>({}),onAuthStateChanged=(a,cb)=>{queueMicrotask(()=>cb(null));return ()=>{}};export class GoogleAuthProvider{setCustomParameters(){}};export const signInWithPopup=()=>new Promise((_,reject)=>setTimeout(()=>reject({code:'auth/popup-closed-by-user'}),1200)),signInWithCustomToken=()=>{},signOut=async()=>{},doc=()=>{},setDoc=()=>{},onSnapshot=()=>{},runTransaction=()=>{},getDocFromServer=()=>{},deleteDoc=()=>{},serverTimestamp=()=>{};`;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  for(const [width,theme,reducedMotion] of [[390,'light','no-preference'],[390,'dark','reduce'],[320,'light','reduce'],[1366,'light','no-preference']]){
   const mobile=width<600,ctx=await browser.newContext({viewport:{width,height:width===320?568:844},hasTouch:mobile,isMobile:mobile,reducedMotion,serviceWorkers:'block'});
   const p=await ctx.newPage(),errors=[]; p.on('pageerror',e=>errors.push(e.message));await p.route('https://**',r=>r.abort());
   await p.route('**/vendor/firebase-11.6.1.js*',r=>r.fulfill({body:mock,contentType:'application/javascript'}));await p.route('**/vendor/zaki-glass-nav.js*',r=>r.abort());
   await p.addInitScript(theme=>{localStorage.st_theme=theme;localStorage['st_data:guest:reg-intro-dismissed']='true';localStorage['st_data:guest']=JSON.stringify({terms:[{id:1,name:'เทอมจำลอง',subjects:[{id:2,name:'Demo course',credits:3,quickMode:true}]}],currentTermId:1,gpaTarget:3.5});},theme);
   await p.goto(process.env.TEST_URL||'http://127.0.0.1:8856'); const google=p.locator('#btn-login-google');
   await google.waitFor(); await p.locator('#launch-screen').waitFor({state:'hidden'}); await p.evaluate(()=>document.fonts.ready);
   const state=async locator=>await locator.evaluate(el=>({pressed:el.hasAttribute('data-ui-pressed'),filter:getComputedStyle(el).filter,scale:getComputedStyle(el).scale}));
   const cdp=mobile?await ctx.newCDPSession(p):null;
   const center=async locator=>{const b=await locator.boundingBox();return {x:b.x+b.width/2,y:b.y+b.height/2}};
   const press=async locator=>{const pt=await center(locator);if(mobile)await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[pt]});else{await p.mouse.move(pt.x,pt.y);await p.mouse.down();}return pt;};
   const release=async()=>{if(mobile)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await p.mouse.up();};
   assert.equal((await state(google)).pressed,false);
   await press(google);
   let down=await state(google);assert.equal(down.pressed,true);assert.match(down.filter,/brightness\(0\.85\)/);
   if(reducedMotion==='reduce')assert.equal(down.scale,'none');else assert.equal(down.scale,'0.94');
   if(width===390&&theme==='light')await p.screenshot({path:'tests/evidence/press-login.jpg',quality:86});
   await release();await p.locator('#btn-login-google[aria-busy="true"]').waitFor();assert.equal(await p.locator('#login-google-label').innerText(),'กำลังเข้าสู่ระบบ…');
   assert.ok(await p.locator('#btn-login-guest').isDisabled());
   if(width===390&&theme==='light')await p.screenshot({path:'tests/evidence/press-loading.jpg',quality:86});
   await p.getByText('ยกเลิกการเข้าสู่ระบบแล้ว').waitFor();assert.equal(await p.locator('#login-google-label').innerText(),'เข้าสู่ระบบด้วย Google');
   // A very short pointer gesture gets a visible state through the next paint.
   const short=await google.evaluate(el=>{
     el.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,isPrimary:true,pointerId:999,button:0}));
     el.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,isPrimary:true,pointerId:999,button:0}));
     return el.hasAttribute('data-ui-pressed');
   });assert.equal(short,true);await p.waitForFunction(()=>!document.querySelector('#btn-login-google').hasAttribute('data-ui-pressed'));
   // A drag/cancel clears visual feedback without navigating or activating.
   await p.locator('#access-other-methods > summary').click();
   const guest=p.locator('#btn-login-guest');await guest.evaluate(el=>{
     el.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,isPrimary:true,pointerId:998,clientX:10,clientY:10,button:0}));
     el.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,isPrimary:true,pointerId:998,clientX:10,clientY:35}));
   });assert.equal((await state(guest)).pressed,false);assert.ok(await p.locator('#login-view').isVisible());
   await p.keyboard.press('Tab');await guest.focus();await p.keyboard.down(' ');assert.equal((await state(guest)).pressed,true);await p.keyboard.up(' ');await p.locator('#main-app').waitFor();
   await p.locator('.dock-item[data-view=subjects]').click();await p.locator('#view-subjects').waitFor();
   await p.evaluate(()=>{const native=Element.prototype.animate;window.__motionReveals=[];Element.prototype.animate=function(...args){window.__motionReveals.push(this.id||this.tagName);return native.apply(this,args)}});
   const add=p.locator('#btn-add-subject');await press(add);assert.equal((await state(add)).pressed,true);await release();await p.locator('#directory-course-form [name=course]').waitFor();
   const form=p.locator('#directory-course-form'), field=form.locator('[name=course]');
   assert.equal(await p.evaluate(()=>window.__motionReveals.includes('directory-course-form')),reducedMotion!=='reduce');
   await field.focus();const inputCss=await field.evaluate(el=>({outline:getComputedStyle(el).outlineStyle,transition:getComputedStyle(el).transitionDuration}));
   assert.notEqual(inputCss.outline,'none');if(reducedMotion==='reduce')assert.equal(inputCss.transition,'0s');
   await p.keyboard.type('Synthetic draft');await p.keyboard.press('Space');assert.equal((await state(field)).pressed,false);
   const details=form.locator('details'), summary=details.locator('summary');await press(summary);assert.equal((await state(summary)).pressed,true);await release();assert.equal(await details.evaluate(el=>el.open),true);
   await form.locator('[data-course-cancel]').click();await p.locator('#custom-modal').waitFor();const cancel=p.locator('#cm-cancel');await press(cancel);assert.equal((await state(cancel)).pressed,true);await release();await p.locator('#custom-modal').waitFor({state:'hidden'});assert.ok(await form.isVisible());
   await form.locator('[data-course-cancel]').click();await p.locator('#cm-confirm').click();await form.waitFor({state:'hidden'});
   assert.ok(await p.locator('#view-subjects').isVisible());
   // Finder is outside the workspace/modal-box DOM and must still get feedback.
   await p.evaluate(()=>document.getElementById('finder').showModal());const finder=p.locator('#finder'), close=finder.locator('button[value=close]');await finder.waitFor();
   await press(close);assert.equal((await state(close)).pressed,true);await release();await finder.waitFor({state:'hidden'});
   assert.deepEqual(errors,[]);console.log('PASS',width,theme,reducedMotion,'touch/mouse down, quick tap, drag cancel, keyboard, loading, route, dialog');await ctx.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
