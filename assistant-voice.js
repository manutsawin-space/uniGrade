// Browser-provided, explicitly local speech recognition. No recording uploads,
// remote fallback, or persistence. Keep the transcript as an editable draft.
export function createVoiceInput({Recognition, onState, onText, canListen=()=>true}) {
 let generation=0, recognition=null, phase='idle';
 const set=(next,message='')=>{phase=next;onState({phase,message});};
 const supported=()=>{try{return !!Recognition&&typeof Recognition.available==='function'&&'processLocally' in new Recognition();}catch{return false;}};
 const current=id=>id===generation&&canListen();
 const options=lang=>({langs:[lang],processLocally:true});
 function cancel(){++generation;const r=recognition;recognition=null;try{r?.abort();}catch{}set('idle');}
 function stop(){
   if(phase==='listening'&&recognition){set('stopping','กำลังจบการฟัง…');try{recognition.stop();}catch{cancel();}return;}
   cancel();
 }
 async function prepare(lang,install=false){
   cancel();const id=generation;
   if(!canListen())return;
   if(!supported()){set('fallback','ใช้ไมโครโฟนบนแป้นพิมพ์เพื่อพูดเป็นข้อความ แล้วตรวจสอบก่อนส่ง');return;}
   set('checking',install?'กำลังเตรียมภาษาบนอุปกรณ์…':'กำลังตรวจสอบการถอดเสียงบนอุปกรณ์…');
   try {
     if(install){
       if(typeof Recognition.install!=='function'||!(await Recognition.install(options(lang)))){if(current(id))set('fallback','ติดตั้งภาษาไม่ได้ ลองใช้ไมโครโฟนบนแป้นพิมพ์');return;}
     }
     if(!current(id))return;
     const availability=await Recognition.available(options(lang));
     if(!current(id))return;
     if(availability==='downloadable'&&typeof Recognition.install==='function'){set('download','ต้องดาวน์โหลดภาษานี้ก่อน ฟังเสียงบนอุปกรณ์โดยไม่ส่งเสียงออกไป');return;}
     if(availability!=='available'){set('fallback',availability==='downloading'?'ภาษากำลังดาวน์โหลด ลองใหม่ภายหลัง':'ภาษานี้ยังไม่รองรับในเครื่อง ใช้ไมโครโฟนบนแป้นพิมพ์แทนได้');return;}
     const r=new Recognition();
     r.processLocally=true;
     if(r.processLocally!==true){set('fallback','เบราว์เซอร์ไม่รับรองการถอดเสียงในเครื่อง ใช้แป้นพิมพ์แทน');return;}
     r.lang=lang;r.continuous=false;r.interimResults=true;
     recognition=r;
     const emitted=new Set();
     r.onstart=()=>{if(current(id))set('listening','กำลังฟัง… แตะไมโครโฟนอีกครั้งเพื่อหยุด');};
     r.onresult=e=>{
       if(!current(id))return;
       let interim='';
       for(let i=e.resultIndex;i<e.results.length;i++){
         const result=e.results[i],text=result[0]?.transcript?.trim();
         if(!text)continue;
         if(result.isFinal){if(!emitted.has(i)){emitted.add(i);onText(text);}}
         else interim+=(interim?' ':'')+text;
       }
       if(interim)onState({phase,message:interim});
     };
     r.onerror=e=>{
       if(!current(id))return;
       recognition=null;++generation;
       const messages={'not-allowed':'ไม่ได้รับสิทธิ์ไมโครโฟน ตรวจการตั้งค่าเบราว์เซอร์แล้วลองใหม่','service-not-allowed':'เบราว์เซอร์ไม่อนุญาตให้ถอดเสียงในเครื่อง','no-speech':'ไม่ได้ยินเสียง ลองพูดอีกครั้ง','audio-capture':'ไม่พบไมโครโฟน','language-not-supported':'ภาษานี้ยังไม่รองรับการถอดเสียงในเครื่อง'};
       set('error',messages[e.error]||'ถอดเสียงไม่สำเร็จ ลองใหม่หรือใช้แป้นพิมพ์');
     };
     r.onend=()=>{if(current(id)){recognition=null;++generation;set('idle',emitted.size?'ตรวจข้อความแล้วกดส่งได้เลย':'ยังไม่มีข้อความ ลองพูดใหม่ได้');}};
     set('starting','กำลังเปิดไมโครโฟน…');r.start();
   }catch{
     if(current(id)){recognition=null;++generation;set('error','เปิดการถอดเสียงในเครื่องไม่ได้ ลองใช้ไมโครโฟนบนแป้นพิมพ์');}
   }
 }
 return {start:lang=>prepare(lang),install:lang=>prepare(lang,true),stop,cancel,get phase(){return phase;}};
}
