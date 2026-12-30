// Optional browser regression: serve the repository and provide Chromium / Playwright.
// HTML2PDF_BUNDLE points to the exact 0.10.1 npm distribution (same SRI as production).
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {execFileSync}=require('node:child_process');
const bundle=process.env.HTML2PDF_BUNDLE;
const mock=`export const initializeApp=()=>({}),getAuth=()=>({currentUser:null}),getFirestore=()=>({}),onAuthStateChanged=(a,cb)=>{queueMicrotask(()=>cb(null));return ()=>{}};
export class GoogleAuthProvider{setCustomParameters(){}}
export const signInWithPopup=()=>{},signInWithCustomToken=()=>{},signOut=async()=>{},doc=()=>{},setDoc=()=>{},onSnapshot=()=>{},runTransaction=()=>{},getDocFromServer=()=>{},deleteDoc=()=>{},serverTimestamp=()=>{};`;
const pagesIn=path=>Number(execFileSync('pdfinfo',[path],{encoding:'utf8'}).match(/^Pages:\s+(\d+)/m)[1]);
(async()=>{
  fs.mkdirSync('evidence',{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
  for(const [width,theme,reducedMotion] of [[1366,'light','no-preference'],[390,'dark','reduce'],[320,'light','no-preference'],[820,'dark','no-preference']]){
    const context=await browser.newContext({viewport:{width,height:840},reducedMotion,serviceWorkers:'block',acceptDownloads:true});
    const page=await context.newPage(), errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await page.route('https://**',r=>r.abort());
    if(bundle) await page.route('**/html2pdf.bundle.min.js',r=>r.fulfill({path:bundle,contentType:'application/javascript'}));
    await page.route('**/vendor/firebase-11.6.1.js*',r=>r.fulfill({body:mock,contentType:'application/javascript'}));
    await page.addInitScript(({theme})=>{
      localStorage.st_theme=theme;localStorage['st_data:guest:reg-intro-dismissed']='true';
      localStorage['st_data:guest']=JSON.stringify({terms:[{id:1,name:'ภาคเรียนที่ 2 / 2569',subjects:Array.from({length:35},(_,i)=>({id:i+2,name:i===0?'วิชาตัวอย่างภาษาไทยที่มีชื่อยาวสำหรับการทดสอบการจัดหน้าและการตัดคำ':i===1?'Data Structures and Algorithms':'รายวิชาจำลอง '+(i+1),regCode:String(10000000+i),credits:i%3+1,quickMode:true,quickGrade:['A','B+','','W','I','C'][i%6]}))},{id:50,name:'เทอมว่าง',subjects:[]}],currentTermId:1});
    },{theme});
    await page.goto(process.env.TEST_URL||'http://127.0.0.1:8856');
    await page.locator('#access-other-methods > summary').click();await page.locator('#btn-login-guest').click();
    await page.locator('#main-app').waitFor();
    const animated=await page.evaluate(()=>{window.switchView('subjects');return document.querySelector('#view-subjects').getAnimations().length;});
    assert.equal(animated>0,reducedMotion!=='reduce');
    await page.locator(width<=900?'.mobile-settings':'.dock-item[data-view=settings]').click();
    await page.locator(width>900?'#desktop-settings-nav [data-settings-target="settings-data-page"]':'button[onclick="openModal(\'settings-data-page\')"]').click();
    await page.locator('#btn-export-pdf').click();
    await page.locator('.pdf-sheet-frame .grade-report').waitFor();
    await page.waitForTimeout(400);
    const count=Number((await page.locator('#pdf-preview-count').innerText()).split('/')[1]);
    assert.ok(count>1);
    assert.ok(await page.locator('#pdf-export-modal .modal-box').evaluate(e=>e.scrollWidth<=e.clientWidth+2));
    assert.match(await page.locator('.pdf-sheet-frame').innerText(),/รอผล/);
    await page.screenshot({path:'evidence/pdf-'+theme+'-'+width+'.png',animations:'disabled'});
    await page.locator('#pdf-preview-next').click();
    assert.match(await page.locator('#pdf-preview-count').innerText(),/^2 /);
    await page.locator('#pdf-preview-prev').click();
    await page.locator('#pdf-export-grades').uncheck();
    assert.equal(await page.locator('.pdf-sheet-frame .report-grade').count(),0);
    assert.doesNotMatch(await page.locator('.pdf-sheet-frame').innerText(),/GPAX/);
    await page.locator('#pdf-export-grades').check();
    await page.locator('#pdf-export-term').selectOption('50');
    assert.equal(await page.locator('#pdf-export-print').isDisabled(),true);
    await page.locator('#pdf-export-term').selectOption('1');
    await page.evaluate(()=>{window.print=()=>{};});
    await page.locator('#pdf-export-print').click();
    const printFile='evidence/pdf-print-'+width+'.pdf';
    await page.pdf({path:printFile,preferCSSPageSize:true,printBackground:true});
    assert.equal(pagesIn(printFile),count);
    await page.evaluate(()=>window.dispatchEvent(new Event('afterprint')));
    if(width===1366&&bundle){
      const downloadPromise=page.waitForEvent('download',{timeout:60000});
      await page.locator('#pdf-export-download').click();
      const download=await downloadPromise;
      const path='evidence/pdf-direct.pdf';await download.saveAs(path);
      assert.equal(pagesIn(path),count);
    }
    await context.setOffline(true);
    assert.equal(await page.locator('#pdf-export-download').isDisabled(),true);
    assert.equal(await page.locator('#pdf-export-print').isEnabled(),true);
    await context.setOffline(false);
    await page.evaluate(()=>{document.documentElement.classList.add('hide-grades');document.querySelector('#pdf-export-grades').dispatchEvent(new Event('change'));});
    assert.equal(await page.locator('#pdf-export-grades').isDisabled(),true);
    assert.equal(await page.locator('.pdf-sheet-frame .report-grade').count(),0);
    assert.deepEqual(errors,[]);
    console.log('PASS',width,theme,reducedMotion,count,'pages; navigation motion, preview, print, privacy, offline, empty term');
    await context.close();
  }
  await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
