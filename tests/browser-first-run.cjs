const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const mock=`export const initializeApp=()=>({}),getAuth=()=>({currentUser:null}),getFirestore=()=>({}),onAuthStateChanged=(a,cb)=>{queueMicrotask(()=>cb(null));return ()=>{}};export class GoogleAuthProvider{setCustomParameters(){}};export const signInWithPopup=()=>{},signInWithCustomToken=()=>{},signOut=async()=>{},doc=()=>{},setDoc=()=>{},onSnapshot=()=>{},runTransaction=()=>{},getDocFromServer=()=>{},deleteDoc=()=>{},serverTimestamp=()=>{};`;
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
  for(const [width,theme] of [[320,'light'],[390,'dark'],[820,'light'],[1366,'light']]){
    const context=await browser.newContext({viewport:{width,height:width===320?568:840},reducedMotion:'reduce',serviceWorkers:'block'});
    const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.route('https://**',r=>r.abort());
    await page.route('**/vendor/firebase-11.6.1.js*',r=>r.fulfill({body:mock,contentType:'application/javascript'}));
    await page.addInitScript(theme=>{localStorage.st_theme=theme;localStorage['st_data:guest:reg-intro-dismissed']='true';},theme);
    await page.goto(process.env.TEST_URL||'http://127.0.0.1:8856');
    await page.locator('#access-other-methods > summary').click();await page.locator('#btn-login-guest').click();
    const navigate=async view=>{await page.locator(view==='settings'&&width<=900?'.mobile-settings':'.dock-item[data-view='+view+']').click();await page.locator('#view-'+view).waitFor();assert.equal(await page.locator('#workspace-render-error').isVisible(),false);};
    await page.locator('.term-welcome.workspace-start').waitFor();
    assert.equal(await page.locator('#fast-course').isVisible(),false);
    await page.locator('#toggle-course').click();await page.locator('#fast-course').waitFor();
    const assertPair=async selector=>{
      const bounds=await page.locator(selector).evaluate(row=>{const [a,b]=[...row.children].map(e=>e.getBoundingClientRect());return {aHeight:a.height,bHeight:b.height,gap:b.left-a.right,sameRow:Math.abs(a.top-b.top)<2,fit:row.scrollWidth<=row.clientWidth+2};});
      assert.ok(bounds.aHeight>=49&&bounds.bHeight>=49&&bounds.gap>=9&&bounds.sameRow&&bounds.fit,selector+': '+JSON.stringify(bounds));
    };
    await assertPair('#fast-course .course-primary-actions');
    await page.locator('#fast-course [data-course-cancel]').click();assert.equal(await page.locator('#fast-course').isVisible(),false);
    await navigate('subjects');await page.locator('.directory-start').waitFor();assert.equal(await page.locator('#btn-toggle-reorder').isVisible(),false);
    await page.locator('#btn-add-subject').click();await assertPair('#directory-course-form .course-primary-actions');
    await page.locator('#directory-course-form [name=course]').fill('Synthetic course');
    await page.locator('#directory-course-form [data-course-advanced]').click();
    await page.locator('#view-subject.subject-is-draft').waitFor();await assertPair('.subject-draft-actions .course-primary-actions');
    await page.locator('#btn-cancel-subject').click();await page.locator('#custom-modal').waitFor();await assertPair('#custom-modal .confirm-actions');
    await page.locator('#cm-cancel').click();await page.locator('#btn-cancel-subject').click();await page.locator('#cm-confirm').click();
    await page.locator('#view-subjects').waitFor();
    await navigate('targets');await page.locator('.goal-start').waitFor();
    await navigate('analytics');await page.locator('.analytics-start').waitFor();assert.equal(await page.locator('.analytics-content').isVisible(),false);
    await navigate('calendar');await page.locator('.calendar-start-action').waitFor();
    await navigate('settings');
    for(const [trigger,id] of [['[onclick="openModal(\'settings-account-page\')"]','settings-account-page'],['[onclick="openModal(\'settings-reg-page\')"]','settings-reg-page'],['[onclick="openModal(\'settings-term-page\')"]','settings-term-page'],['#btn-theme-toggle-modal','settings-theme'],['#btn-hide-grades-settings','settings-hide-grades'],['[onclick="openModal(\'settings-data-page\')"]','settings-data-page'],['[onclick="openModal(\'settings-help-page\')"]','settings-help-page']]){
      await page.locator(width>900?'#desktop-settings-nav [data-settings-target=+id+]':'#view-settings '+trigger).click();
      const selector='#'+id+' > .modal-box';await page.locator(selector).waitFor();
      const geo=await page.locator(selector).evaluate(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,vw:innerWidth,vh:innerHeight,fit:e.scrollWidth<=e.clientWidth+2};});
      if(width>900){
        assert.ok(geo.x>100&&geo.w<geo.vw&&geo.fit,id+': '+JSON.stringify(geo));
        assert.equal(await page.locator('#apple-dock').isVisible(),false);
        assert.equal(await page.locator(selector).getAttribute('role'),'region');
        assert.equal(await page.locator('#desktop-settings-nav [data-settings-target="'+id+'"]').getAttribute('aria-current'),'page');
      }else{
        assert.ok(Math.abs(geo.x)<2&&Math.abs(geo.y)<2&&Math.abs(geo.w-geo.vw)<2&&Math.abs(geo.h-geo.vh)<2&&geo.fit,id+': '+JSON.stringify(geo));
        await page.locator('#'+id+' .screen-back').click();assert.equal(await page.locator('#'+id).isVisible(),false);
      }
    }
    if(width>900){
      await page.locator('#desktop-settings-nav [data-settings-back]').click();
      await page.locator('#view-calendar').waitFor();
      await page.locator('#apple-dock').waitFor();
      await navigate('settings');
      await page.setViewportSize({width:390,height:840});
      await page.locator('#desktop-settings-nav').waitFor({state:'hidden'});
      await page.locator('#view-settings button[onclick="openModal(\'settings-account-page\')"]').click();
      assert.equal(await page.locator('#settings-account-page > .modal-box').getAttribute('role'),'dialog');
      await page.locator('#settings-account-page .screen-back').click();
    }
    assert.deepEqual(errors,[]);await context.close();console.log('PASS first run and responsive settings '+width+' '+theme);
  }
  await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
