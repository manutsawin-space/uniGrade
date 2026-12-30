const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('fs');fs.mkdirSync('evidence',{recursive:true});fs.mkdirSync('tests/evidence',{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:await process.env.CHROMIUM_PATH || undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
 const mock=`export const initializeApp=()=>({}),getAuth=()=>({currentUser:null}),getFirestore=()=>({}),onAuthStateChanged=(a,cb)=>{setTimeout(()=>cb(null),650);return ()=>{}};
 export class GoogleAuthProvider{setCustomParameters(){}}
 export const signInWithPopup=()=>new Promise((_,reject)=>setTimeout(()=>reject({code:'auth/popup-closed-by-user'}),900)),signInWithCustomToken=()=>{},signOut=async()=>{},doc=()=>{},setDoc=()=>{},onSnapshot=()=>{},runTransaction=()=>{},getDocFromServer=()=>{},deleteDoc=()=>{},serverTimestamp=()=>{};`;
 for(const theme of ['light','dark'])for(const width of [320,390,820,1366]){
  const context=await browser.newContext({viewport:{width,height:width===320?568:840},isMobile:width<600,userAgent:width<600?'iPhone Mobi':'Desktop',reducedMotion:theme==='dark'?'reduce':'no-preference',serviceWorkers:'block'});
  const page=await context.newPage();const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://**',r=>r.abort());await page.route('**/vendor/zaki-glass-nav.js*',r=>r.abort()); // legacy navigation regression
  await page.route('**/vendor/firebase-11.6.1.js*',r=>r.fulfill({body:mock,contentType:'application/javascript'}));
  await page.addInitScript(theme=>{localStorage.st_theme=theme;localStorage['st_data:guest:reg-intro-dismissed']='true';localStorage['st_data:guest']=JSON.stringify({terms:[{id:1,name:'เทอมตัวอย่าง',subjects:[{id:2,name:'Software Engineering',credits:3,quickMode:true,quickGrade:'A'},{id:3,name:'Data Structures',credits:3,quickMode:true},{id:4,name:'คณิตศาสตร์ดิสครีต',credits:3,quickMode:true},{id:5,name:'Linear Algebra',credits:2,quickMode:true},{id:6,name:'Probability',credits:1,quickMode:true}]},{id:10,name:'เทอมก่อน',subjects:[{id:11,name:'Demo',credits:3,quickMode:true,quickGrade:'C'}]}],gpaTarget:3.5,gpaxTarget:3.1,currentTermId:1})},theme);
  await page.goto((process.env.TEST_URL || 'http://127.0.0.1:8856'),{waitUntil:'domcontentloaded'});
  const launch=page.locator('#launch-screen');await launch.waitFor({state:'visible'});
  assert.equal(await launch.evaluate(el=>getComputedStyle(el).backgroundColor),theme==='dark'?'rgb(0, 0, 0)':'rgb(255, 255, 255)');
  assert.equal(await launch.locator('.launch-wave-flow').evaluate(el=>getComputedStyle(el).animationName),theme==='dark'?'none':'launch-wave-flow');
  assert.ok(await launch.locator('.launch-u').count());
  assert.equal(await launch.locator('#launch-status').evaluate(el=>el.classList.contains('sr-only')),true);
  await page.locator('#login-view').waitFor({state:'visible'});await launch.waitFor({state:'hidden'});await page.evaluate(()=>document.fonts.ready);
  assert.equal(await page.locator('#login-view').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
  const loginLayout=await page.locator('#login-view').evaluate(el=>{
    const card=el.querySelector('.access-panel'), r=card.getBoundingClientRect(), style=getComputedStyle(el);
    return {background:style.backgroundImage, scale:style.backgroundSize, viewport:el.clientWidth, height:el.clientHeight, cardWidth:r.width, cardHeight:r.height, x:r.x, footerSeparate:!card.contains(el.querySelector('.access-footer')),
      buttons:[...el.querySelectorAll('button,summary')].filter(b=>b.getClientRects().length).map(b=>({width:b.getBoundingClientRect().width,height:b.getBoundingClientRect().height}))};
  });
  assert.match(loginLayout.background,/bangsaen-aerial\.webp/);
  assert.match(loginLayout.scale,/cover/);
  if(width<1000)assert.ok(Math.abs(loginLayout.x+(loginLayout.cardWidth/2)-(loginLayout.viewport/2))<2,'login card centered');
  else assert.ok(loginLayout.x>loginLayout.viewport/2,'desktop card leaves ocean visible');
  assert.ok(loginLayout.cardWidth<=430.5 && loginLayout.cardWidth<=loginLayout.viewport-23,'card width');
  assert.ok(loginLayout.footerSeparate,'legal links outside sign-in card');
  if(width<=390) assert.ok(loginLayout.cardHeight<=loginLayout.height*(width===320?.92:.68),'mobile card leaves visible background: '+loginLayout.cardHeight);
  assert.ok(loginLayout.buttons.every(b=>b.width>=43.5 && b.height>=43.5),'login touch targets');
  assert.ok(await page.evaluate(async()=>{const image=new Image();image.src='assets/bangsaen-aerial.webp';try{await image.decode();return image.naturalWidth>0}catch{return false}}),'sea image loaded');
  await page.screenshot({path:`evidence/login-${theme}-${width}.png`,animations:'disabled'});
  if((width===390 || width===1366 || width===320) && (theme==='light'||width===390)) await page.screenshot({path:`tests/evidence/login-airy-${theme}-${width}.jpg`,quality:88,animations:'disabled'});
  assert.equal(await page.locator('#btn-login-guest').isVisible(),false);
  assert.equal(await page.locator('#btn-login-reg').isVisible(),false);
  assert.match(await page.locator('.access-footer small').innerText(),/© 2026 UniGrade/);
  for(const [i,tab] of ['guide','privacy','terms'].entries()){
    const trigger=page.locator('.access-footer button').nth(i);
    await trigger.click();
    await page.locator('#info-modal.open').waitFor();
    assert.ok(await page.locator('[data-info-tab="'+tab+'"]').isVisible());
    const back=page.locator('#info-modal .screen-back');
    await back.click(); // Playwright checks hit testing, not only visibility.
    assert.ok(await page.locator('#login-view').isVisible());
    assert.equal(await trigger.evaluate(el=>document.activeElement===el),true);
  }
  await page.locator('#btn-login-google').focus();await page.keyboard.press('Enter');
  await page.locator('#btn-login-google[aria-busy="true"]').waitFor();assert.equal(await page.locator('#btn-login-guest').isDisabled(),true);
  if(theme==='dark')assert.equal(await page.locator('.access-spinner').evaluate(el=>getComputedStyle(el).animationName),'none');
  await page.locator('#login-feedback').getByText('ยกเลิกการเข้าสู่ระบบแล้ว').waitFor();
  assert.equal(await page.locator('#btn-login-google').isEnabled(),true);
  assert.equal(await page.locator('#btn-login-google').evaluate(el=>document.activeElement===el),true);
  await context.setOffline(true);await page.locator('#access-offline').waitFor();assert.ok(await page.locator('#access-other-methods').evaluate(el=>el.open));assert.equal(await page.locator('#btn-login-reg').isDisabled(),true);assert.equal(await page.locator('#btn-login-guest').isEnabled(),true);await context.setOffline(false);
  if(width===390 && theme==='light'){
    await page.locator('#btn-login-reg').click();await page.locator('#buu-modal').waitFor();await page.locator('#buu-modal .screen-back').click();
  }else await page.locator('#btn-login-guest').click();
  await page.locator('#main-app').waitFor();await page.locator('.dock-item[data-view=targets]').click();
  await page.locator('.planner-plan').first().waitFor();assert.ok(await page.locator('.planner-plan').count()>=2);
  await page.screenshot({path:`evidence/planner-${theme}-${width}.png`,animations:'disabled',fullPage:true});
  await page.locator(".planner-plans").scrollIntoViewIfNeeded();await page.screenshot({path:`evidence/plans-${theme}-${width}.png`,animations:"disabled"});
  await page.locator('[data-forecast="3"]').selectOption('F');
  assert.match(await page.locator('.planner-plan-state').first().innerText(),/ไม่ถึงเป้า/);
  await page.locator('[data-clear-forecast]').click();
  await page.locator('[data-goal-scope="cum"]').click();assert.match(await page.locator('#target-gpa-output').innerText(),/3.10/);
  await page.locator('[data-goal-scope="term"]').click();assert.match(await page.locator('#target-gpa-output').innerText(),/3.50/);
  for(const v of ['dashboard','subjects','analytics','calendar','settings']){
    await page.locator(v==='settings'&&width<=900?'.mobile-settings':'.dock-item[data-view='+v+']').click();
    const selector='#view-'+v;await page.locator(selector).waitFor({state:'visible'});
    assert.equal(await page.locator(selector).evaluate(el=>el.scrollWidth<=el.clientWidth+2),true,v+' overflows');
  }
  assert.deepEqual(errors,[]);console.log('PASS',theme,width,'login retry/offline/guest or REG/GPA locks/GPAX/5 routes',Math.round(loginLayout.cardHeight)+'px login card');await context.close();
 }
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
