// Run against a static local server; Firebase is mocked and all data synthetic.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const mock=`export const initializeApp=()=>({}),getAuth=()=>({currentUser:null}),getFirestore=()=>({}),onAuthStateChanged=(a,cb)=>{queueMicrotask(()=>cb(null));return ()=>{}};
export class GoogleAuthProvider{setCustomParameters(){}}
export const signInWithPopup=()=>{},signInWithCustomToken=()=>{},signOut=async()=>{},doc=()=>{},setDoc=()=>{},onSnapshot=()=>{},runTransaction=()=>{},getDocFromServer=()=>{},deleteDoc=()=>{},serverTimestamp=()=>{};`;
(async()=>{
  fs.mkdirSync('tests/evidence',{recursive:true});
  const browser=await chromium.launch({
    executablePath:process.env.CHROMIUM_PATH||undefined,
    args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
  });
  try {
    for(const [width,theme,mode] of [[320,'light','enhanced'],[390,'light','enhanced'],[390,'dark','enhanced'],[390,'light','ios-standalone'],[820,'dark','enhanced'],[390,'light','reduced'],[390,'light','blocked'],[1366,'light','desktop']]){
      const context=await browser.newContext({viewport:{width,height:844},serviceWorkers:'block',reducedMotion:mode==='reduced'?'reduce':'no-preference',...(mode==='ios-standalone'?{isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148'}:{})});
      const page=await context.newPage(),errors=[];
      page.on('pageerror',error=>errors.push(error.message));
      await page.route('https://**',r=>r.abort());
      if(mode==='blocked')await page.route('**/vendor/zaki-glass-nav.js*',r=>r.abort());
      await page.route('**/vendor/firebase-11.6.1.js*',r=>r.fulfill({contentType:'application/javascript',body:mock}));
      await page.addInitScript(theme=>{
        localStorage.st_theme=theme;localStorage['st_data:guest:reg-intro-dismissed']='true';
        localStorage['st_data:guest']=JSON.stringify({terms:[{id:1,name:'เทอมตัวอย่าง',subjects:[{id:2,name:'Software Engineering',credits:3,quickMode:true,quickGrade:'A'}]}],currentTermId:1});
      },theme);
      if(mode==='ios-standalone')await page.addInitScript(()=>Object.defineProperty(navigator,'standalone',{value:true,configurable:true}));
      await page.goto(process.env.TEST_URL||'http://127.0.0.1:8856');
      await page.locator('#launch-screen').waitFor({state:'hidden'});
      await page.evaluate(()=>{
        window.__dockFrames={overlap:0,staged:0,enhanced:0};
        const visible=el=>{if(!el||!el.getClientRects().length)return false;const cs=getComputedStyle(el);return cs.display!=='none'&&cs.visibility==='visible'&&Number(cs.opacity)>0};
        function sample(){
          const old=document.getElementById('apple-dock'),next=document.getElementById('zaki-mobile-dock');
          if(visible(old)&&visible(next))window.__dockFrames.overlap++;
          if(next&&!next.hidden&&!next.hasAttribute('data-ready')&&visible(old))window.__dockFrames.staged++;
          if(visible(next)&&!visible(old))window.__dockFrames.enhanced++;
          requestAnimationFrame(sample);
        }
        requestAnimationFrame(sample);
      });
      await page.locator('#access-other-methods > summary').click();await page.locator('#btn-login-guest').click();
      const original=page.locator('#apple-dock'),host=page.locator('#zaki-mobile-dock');
      assert.equal(await page.locator('html').getAttribute('data-theme'),theme);
      if(mode==='enhanced'||mode==='ios-standalone'){
        await host.locator('[role="tablist"]').waitFor({state:'attached'});
        await page.locator('#zaki-mobile-dock[data-ready]').waitFor({timeout:12000});
        const tabs=host.getByRole('tab');
        assert.equal(await tabs.count(),5);
        assert.equal(await original.isVisible(),false);
        assert.equal(await host.evaluate(el=>el.parentElement.dataset.dockMode),'enhanced');
        if(mode==='ios-standalone'){
          const top=await page.locator('#top-nav .top-bar').evaluate(el=>({y:el.getBoundingClientRect().top,filter:getComputedStyle(el).backdropFilter,webkit:getComputedStyle(el).webkitBackdropFilter,standalone:document.documentElement.classList.contains('ios-standalone'),contentTop:parseFloat(getComputedStyle(document.getElementById('main-wrap')).paddingTop),bottom:el.getBoundingClientRect().bottom}));
          assert.ok(top.standalone&&top.y>=18,'top bar below status bar');
          assert.equal(top.filter,'none');assert.ok(!top.webkit||top.webkit==='none');assert.ok(top.contentTop>=top.bottom,'content clears top bar');
        }
        assert.equal(await page.locator('[data-lg-copy] .apple-dock').count(),0,'fallback is not captured in mirror');
        assert.equal(await tabs.nth(0).getAttribute('aria-selected'),'true');
        const box=await host.boundingBox();
        assert.ok(box.x>=0&&box.x+box.width<=width+1);
        for(const tab of await tabs.all()){
          const b=await tab.boundingBox();
          assert.ok(b.width>=44&&b.height>=44);
        }
        assert.ok(await host.locator('.glass-surface__content').evaluate(e=>Number(getComputedStyle(e).opacity)>=.99));
        if(width===390)await page.screenshot({path:'tests/evidence/zaki-'+theme+'.png'});
        await tabs.nth(1).click();await page.locator('#view-subjects').waitFor();
        await page.waitForFunction(()=>document.querySelector('#zaki-mobile-dock [data-view=subjects]')?.getAttribute('aria-selected')==='true');
        await tabs.nth(1).focus();await page.keyboard.press('ArrowRight');
        await page.locator('#view-targets').waitFor();
        const start=await tabs.nth(2).boundingBox(),end=await tabs.nth(4).boundingBox();
        await page.mouse.move(start.x+start.width/2,start.y+start.height/2);await page.mouse.down();await page.waitForTimeout(250);
        await page.mouse.move(end.x+end.width/2,end.y+end.height/2,{steps:10});await page.waitForTimeout(250);
        if(width===390&&theme==='dark')await page.screenshot({path:'tests/evidence/zaki-drag-dark.png'});
        await page.mouse.up();await page.locator('#view-calendar').waitFor();
        // The original app can navigate by URL/history, so mirror state from its buttons.
        await page.evaluate(()=>window.switchView('dashboard'));
        await page.waitForFunction(()=>document.querySelector('#zaki-mobile-dock [data-view=dashboard]')?.getAttribute('aria-selected')==='true');
        if(width===390&&theme==='light'){
          await page.evaluate(()=>window.startSubjectDraft());
          await page.locator('#view-subject').waitFor();
          await page.waitForFunction(()=>document.querySelector('#zaki-mobile-dock [data-view=subjects]')?.getAttribute('aria-selected')==='true');
          await tabs.nth(4).click();
          await page.locator('#custom-modal').waitFor();
          await page.locator('#cm-cancel').click();
          assert.ok(await page.locator('#view-subject').isVisible());
          await page.locator('#zaki-mobile-dock[data-ready]').waitFor({timeout:12000});
          assert.equal(await tabs.nth(1).getAttribute('aria-selected'),'true');
          await tabs.nth(4).click();
          await page.locator('#cm-confirm').click();
          await page.locator('#view-calendar').waitFor();
        }
        // Privacy mode deliberately uses the existing non-capturing dock.
        await page.evaluate(()=>document.documentElement.classList.add('hide-grades'));
        await original.waitFor({state:'visible'});
        assert.equal(await host.isVisible(),false);
        await original.locator('[data-view=subjects]').click();await page.locator('#view-subjects').waitFor();
        await page.evaluate(()=>document.documentElement.classList.remove('hide-grades'));
        await page.locator('#zaki-mobile-dock[data-ready]').waitFor({timeout:12000});
        await page.evaluate(()=>window.switchView('settings'));
        await original.waitFor({state:'visible'});
        assert.equal(await host.isVisible(),false);
        await original.locator('[data-view=dashboard]').click();await page.locator('#view-dashboard').waitFor();
        await page.locator('#zaki-mobile-dock[data-ready]').waitFor({timeout:12000});
      }else{
        await original.waitFor({state:'visible'});await page.waitForTimeout(400);
        assert.equal(await host.isVisible(),false);
        await original.locator('[data-view=subjects]').click();await page.locator('#view-subjects').waitFor();
      }
      const frames=await page.evaluate(()=>window.__dockFrames);
      assert.equal(frames.overlap,0,'only one visible dock per sampled frame');
      if(mode==='enhanced'||mode==='ios-standalone')assert.ok(frames.enhanced>0);
      assert.deepEqual(errors,[]);
      console.log('PASS',width,theme,mode,frames);
      await context.close();
    }
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exit(1)});
