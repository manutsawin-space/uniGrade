// Comparative timing on synthetic Guest data, Chromium software WebGL.
// Report medians and frame gaps, not real-device performance guarantees.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const mock=`export const initializeApp=()=>({}),getAuth=()=>({currentUser:null}),getFirestore=()=>({}),onAuthStateChanged=(a,cb)=>{queueMicrotask(()=>cb(null));return ()=>{}};export class GoogleAuthProvider{setCustomParameters(){}};export const signInWithPopup=()=>{},signInWithCustomToken=()=>{},signOut=async()=>{},doc=()=>{},setDoc=()=>{},onSnapshot=()=>{},runTransaction=()=>{},getDocFromServer=()=>{},deleteDoc=()=>{},serverTimestamp=()=>{};`;
const median=xs=>[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)];
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:3,hasTouch:true,isMobile:true,serviceWorkers:'block'});
  const page=await context.newPage();
  await page.route('https://**',r=>r.abort());await page.route('**/vendor/firebase-11.6.1.js*',r=>r.fulfill({contentType:'application/javascript',body:mock}));
  await page.addInitScript(()=>{
   localStorage.st_theme='light';localStorage['st_data:guest:reg-intro-dismissed']='true';
   localStorage['st_data:guest']=JSON.stringify({terms:Array.from({length:4},(_,t)=>({id:t+1,name:'เทอม '+(t+1),subjects:Array.from({length:12},(_,i)=>({id:t*100+i+1,name:'วิชาตัวอย่าง '+(i+1),credits:i%3+1,quickMode:true,quickGrade:i%3?'A':null}))})),currentTermId:1});
  });
  await page.goto(process.env.TEST_URL||'http://127.0.0.1:8856');
  await page.locator('#access-other-methods > summary').click();await page.locator('#btn-login-guest').click();await page.locator('#zaki-mobile-dock[data-ready]').waitFor({timeout:20000});
  const summary=[];
  for(const view of ['subjects','targets','analytics','calendar','dashboard','subjects','calendar','dashboard']){
   await page.waitForTimeout(500);
   const tab=page.locator('#zaki-mobile-dock [data-view='+view+']');
   const b=await tab.boundingBox();
   await page.evaluate(view=>{
    window.__perfResult=new Promise(resolve=>{
     const gaps=[];let start=null,previous=null,route=null,selected=null;
     const begin=()=>{start=performance.now();previous=start;requestAnimationFrame(tick);};
     function tick(now){
      gaps.push(Math.max(0,now-previous));previous=Math.max(now,previous);
      if(route===null&&document.getElementById('main-wrap').dataset.currentView===view)route=Math.max(0,now-start);
      if(selected===null&&document.querySelector('#zaki-mobile-dock [data-view='+view+']')?.getAttribute('aria-selected')==='true')selected=Math.max(0,now-start);
      if(now-start<650)requestAnimationFrame(tick);
      else resolve({view,route,selected,maxGap:Math.max(...gaps),over50:gaps.filter(g=>g>50).length,frames:gaps.length});
     }
     document.addEventListener('pointerup',begin,{once:true,capture:true});
    });
   },view);
   await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);
   const result=await page.evaluate(()=>window.__perfResult);
   assert.notEqual(result.route,null,view+' route');assert.notEqual(result.selected,null,view+' selection');summary.push(result);
  }
  // Sequential fast taps must still commit the latest route without stale UI.
  for (const view of ['targets','subjects','calendar','dashboard']) {
   const b=await page.locator('#zaki-mobile-dock [data-view='+view+']').boundingBox();
   await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);
   await page.waitForTimeout(60);
  }
  await page.waitForFunction(()=>document.getElementById('main-wrap').dataset.currentView==='dashboard' && document.querySelector('#zaki-mobile-dock [data-view=dashboard]')?.getAttribute('aria-selected')==='true');
  console.log(JSON.stringify({runs:summary,medianRoute:median(summary.map(x=>x.route)),medianSelection:median(summary.map(x=>x.selected)),medianMaxGap:median(summary.map(x=>x.maxGap)),totalSlowFrames:summary.reduce((a,x)=>a+x.over50,0)},null,2));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
