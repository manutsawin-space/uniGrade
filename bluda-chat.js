import {commandIntent,createCommands} from './bluda-commands.js';
import {actionCard,describeAction,finishCard} from './bluda-cards.js';
import {pageTitle,resolveNavigation} from './bluda-pages.js';
import {matchCourse} from './smart-input.js';

const labels={auto:'อัตโนมัติ',cloudflare:'Llama 3.3 70B','openai/gpt-oss-120b':'GPT-OSS 120B','qwen/qwen3.8-27b':'Qwen 3.8 27B',google:'Gemini',local:'เฉพาะในเครื่อง'};
const providers={auto:'Cloudflare → Groq → Google ตามลำดับเมื่อบริการก่อนหน้าตอบไม่ได้',cloudflare:'Cloudflare',google:'Google Gemini',local:'ในเครื่อง'};
export function weeklyHours(text){
 const match=text.match(/(\d+(?:\.\d+)?)\s*(?:ชั่วโมง|ชม\.?|hours?|hrs?)/i)||text.trim().match(/^(\d+(?:\.\d+)?)$/);
 if(!match)return null;
 const h=Number(match[1])*(/วันละ|ต่อวัน|\/วัน|per day|daily/i.test(text)?7:1);
 return h>=1&&h<=80?Math.round(h*100)/100:null;
}
export function chatMessages(pairs,text){
 return [...pairs.slice(-5).flatMap(([q,a])=>[{role:'user',content:q.slice(0,4000)},{role:'assistant',content:a.slice(0,4000)}]),{role:'user',content:text.slice(0,4000)}];
}
export function dailyUsage(storage,owner,kind='',now=new Date()){
 const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Bangkok'}).format(now);
 const key=owner+':bluda-usage-v1';
 let stored;
 try{stored=JSON.parse(storage.get(key));}catch{}
 const count=k=>stored?.day===day&&Number.isSafeInteger(stored[k])&&stored[k]>=0?stored[k]:0;
 const usage={day,chat:count('chat'),plan:count('plan')};
 if(kind==='chat'||kind==='plan'){
   usage[kind]++;
   storage.set(key,JSON.stringify(usage));
 }
 return usage;
}
export function createChat({$,host,say,ask,scroll,isEditing,clear,saved,undoLast}){
 const model=$('assistant-model'),input=$('assistant-input'),scope=$('assistant-course'),stop=$('assistant-stop');
 let session=null,plan=null,pending=null,active=null,pairs=[],lastMenu=null,lookup=0,search=false,statusUnavailable=false;
 const context=()=>host.context();
 const providerQuotas=new Map();
 function showUsage(c){
   const panel=$('bluda-usage');if(!panel||!$('bluda-meter'))return;
   panel.hidden=!c.owner||c.hidden;if(panel.hidden)return;
   const usage=dailyUsage(host,c.owner),used=usage.chat+usage.plan;
   const q=providerQuotas.get(c.owner+':'+model.value);
   const live=q&&Number.isFinite(q.total)&&q.total>0&&Number.isFinite(q.remaining)&&q.remaining>=0&&q.remaining<=q.total&&Date.now()-q.at<5*60*1000?q:null;
   const meter=$('bluda-meter'),bar=meter.querySelector('progress'),providerBar=$('bluda-provider-meter');
   bar.hidden=providerBar.hidden=!live;
   if(live){for(const p of [bar,providerBar]){p.max=live.total;p.value=live.remaining;}}
   const info=statusUnavailable&&model.value!=='local'?'ตรวจสอบสถานะผู้ให้บริการไม่ได้ · ยังลองส่งข้อความหรือใช้โหมดอัตโนมัติได้':model.value==='local'?'ไม่ใช้โควตา AI':model.value==='cloudflare'?'ฟรี 10,000 Neurons/วัน · รีเซ็ต 07:00 น. เวลาไทย · ไม่ใช่จำนวนข้อความ':model.value==='google'?'โควตาตามโปรเจกต์ Gemini · ไม่ส่งยอดคงเหลือผ่านแชท':model.value==='auto'?'Cloudflare 10,000 Neurons/วัน · Groq ใช้ยอดจริงจาก API · Gemini ตามโปรเจกต์ · สลับเมื่อบริการเต็ม':'Groq จะแสดงโควตาจริงหลังได้รับคำตอบ';
   $('bluda-provider-info').textContent=live?(labels[live.model]||live.model)+' · เหลือ '+live.remaining.toLocaleString()+' / '+live.total.toLocaleString()+' ครั้ง/วัน · โควตาร่วม ณ '+new Date(live.at).toLocaleTimeString('th-TH',{hour:'2-digit',minute:'2-digit'}):info;
   meter.querySelector('span').textContent=live?'โควตาร่วม':'โควตา AI';
   meter.querySelector('strong').textContent=live?'เหลือ '+live.remaining.toLocaleString()+' / '+live.total.toLocaleString():model.value==='local'?'ไม่ใช้ API':used+' ครั้งวันนี้';
   $('bluda-usage-count').textContent='แชท '+usage.chat+' ครั้ง · แผน '+usage.plan+' ครั้ง';
   $('bluda-usage-scope').textContent='เฉพาะคำตอบสำเร็จบนอุปกรณ์นี้ · ไม่ใช่ยอดรวมของผู้ให้บริการ';
 }
 $('bluda-more')?.addEventListener('toggle',()=>showUsage(context()));
 if($('bluda-meter'))$('bluda-meter').onclick=()=>{$('bluda-more').open=true;showUsage(context());};
 const allowed=c=>{const n=context();return !!c.owner&&!n.hidden&&n.owner===c.owner&&n.termId===c.termId&&n.signature===c.signature;};
 const modeKey=c=>c.owner+':bluda-mode';
 const grantKey=(c,type)=>c.owner+':bluda-v1:'+type+':'+model.value;
 const provider=()=>providers[model.value]||'Groq';
 const cancelMenu=(label='สิ้นสุดแล้ว')=>{finishCard(lastMenu,label);lastMenu=null;};
 const busy=on=>{
   $('assistant-thinking').hidden=!on;stop.hidden=!on;$('assistant-analyze').hidden=on;
   model.disabled=scope.disabled=$('assistant-coach-open').disabled=on;
 };
 function cancel(){
   active?.abort();active=null;busy(false);cancelMenu();plan=null;pending=null;
   $('assistant-exit').hidden=true;
 }
 function reset(){cancel();pairs=[];session=null;lookup++;}
 function refresh(c){
   showUsage(c);
   if(!c.owner||c.hidden){reset();return;}
   if(session?.owner===c.owner&&session.termId===c.termId){
     if(session.signature!==c.signature){cancel();pairs=[];session=c;}
     return;
   }
   reset();session=c;
   const id=++lookup;
   model.value=host.get(modeKey(c))||'auto';if(!model.value)model.value='auto';
   showUsage(c);
   for(const opt of model.options)opt.disabled=false;
   search=false;statusUnavailable=false;
   host.status().then(info=>{
     if(id!==lookup||!session)return;
     search=!!info.searchAvailable;
     const available=info.models||(info.configured?['google']:[]);
     for(const opt of model.options){
       opt.disabled=!['auto','local'].includes(opt.value)&&!available.includes(opt.value);
       opt.textContent=labels[opt.value]+(opt.disabled?' · ยังไม่พร้อม':'');
     }
   }).catch(()=>{if(id===lookup&&session){statusUnavailable=true;showUsage(context());}});
 }
 function choices(text,items,options={}){
   cancelMenu();
   const row=say(text),bar=document.createElement('div');
   bar.className='assistant-answer-actions';lastMenu=bar;
   const c=context();
   let dismiss=null;
   for(const [label,fn] of items){
     const b=document.createElement('button');b.type='button';b.className='btn btn-outline';b.textContent=label;
     b.onclick=()=>{
       if(lastMenu!==bar||active||!allowed(c)||isEditing())return;
       cancelMenu(label==='ยกเลิก'?'ยกเลิกแล้ว':label.startsWith('ยืนยัน')||label==='อนุญาตและส่ง'?'ยืนยันแล้ว':'เลือกแล้ว');ask(label);fn();
     };
     if(label==='ยกเลิก'){b.className='bluda-dismiss';b.textContent='×';b.setAttribute('aria-label','ยกเลิกขั้นตอนนี้');b.title='ยกเลิก';dismiss=b;}else bar.append(b);
   }
   actionCard(row,bar,options);
   if(!dismiss){dismiss=document.createElement('button');dismiss.type='button';dismiss.className='bluda-dismiss';dismiss.textContent='×';dismiss.title='ยกเลิก';dismiss.setAttribute('aria-label','ยกเลิกขั้นตอนนี้');dismiss.onclick=()=>{if(lastMenu===bar&&allowed(c))exit();};}
   if(dismiss)row.querySelector('.bluda-card-heading').append(dismiss);
   $('assistant-exit').hidden=true;
   scroll();return bar;
 }
 function respond(text){say(text);scroll();}
 async function perform(a,c){
   const sameOwner=()=>context().owner===c.owner&&!context().hidden;
   try{const result=await host.execute(a,c);if(sameOwner())respond(result.message);}
   catch(e){if(sameOwner())respond(e.message||'ทำรายการไม่สำเร็จ');}
 }
 function reviewEffect(a,c){
   const summary=host.effectSummary(a,c);
   choices(summary,[['ยืนยันดำเนินการ',()=>perform(a,c)],['ยกเลิก',exit]],{title:'ดำเนินการใน UniGrade',state:'รอยืนยัน'});
 }
 const commands=createCommands({context,choices,exit,respond,host,saved,undoLast,scroll});
 const commandButton=$('bluda-commands');
 if(commandButton)commandButton.onclick=()=>{
   const c=context();if(!c.owner||c.hidden||active||isEditing())return;
   cancel();commands.handle({kind:'commands'});
 };
 function confirmConsent(kind,run){
   const c=context(),key=grantKey(c,kind==='chat'?'learning-v2':kind);
   if(model.value==='local'){cancel();respond('เลือกโมเดล AI ใต้ช่องพิมพ์ก่อนนะ ตอนนี้ใช้เฉพาะข้อมูลในเครื่อง');return;}
   if(host.get(key)==='yes'){run();return;}
   const explain=kind==='chat'
     ?'• ข้อมูลที่ส่ง: ข้อความและบทสนทนา AI ล่าสุดไม่เกิน 5 คู่ พร้อมชื่อ โปรไฟล์การเรียน รายวิชา เกรด คะแนน โน้ต งาน วันสอบ ปฏิทิน และเป้าหมาย\n• ผู้ให้บริการ: '+provider()+'\n• การถอนสิทธิ์: ถอนสิทธิ์ได้ทุกเมื่อจากเมนูแชท (⋯)'
     :'• ข้อมูลที่ส่ง: รายวิชา คะแนน งาน เป้าหมาย เวลาว่าง และประวัติเกรดที่บันทึกไว้ (แนบโน้ตเฉพาะเมื่อคุณเลือก)\n• ผู้ให้บริการ: '+provider()+'\n• การถอนสิทธิ์: ถอนสิทธิ์ได้ทุกเมื่อจากเมนูแชท (⋯)';
   const accept=()=>{if(!allowed(c)){cancel();return;}host.set(key,'yes');pending=null;run();};
   pending=accept;$('assistant-exit').hidden=false;
   choices(explain,[['อนุญาตและส่ง',accept],...(kind==='chat'?[['ส่งเฉพาะคำถามนี้',()=>{pending=null;run(false);}]]:[]),['ยกเลิก',exit]],{title:'อนุญาตให้ใช้ข้อมูลกับ AI',state:'รอยืนยัน'});
 }
 function exit(){cancel();respond('ยกเลิกแล้ว ถามเรื่องอื่นต่อได้เลย');}
 async function request(body,onResult,retry){
   const c=context(),controller=new AbortController();active=controller;
   pending=null;cancelMenu();$('assistant-exit').hidden=true;busy(true);scroll();
   const timeout=setTimeout(()=>controller.abort(),160000);
   try{
     const data=await host.request({...body,consent:true,coachProvider:model.value},controller.signal);
     if(active!==controller||!allowed(c))return;
     if(data.quota){const q={...data.quota,at:Date.now()};providerQuotas.set(c.owner+':'+model.value,q);providerQuotas.set(c.owner+':'+q.model,q);}else providerQuotas.delete(c.owner+':'+model.value);
     dailyUsage(host,c.owner,body.kind==='chat'?'chat':'plan');
     showUsage(c);
     await onResult(data,c,controller);
   }catch(e){
     if(active!==controller||!allowed(c))return;
     choices(controller.signal.aborted?'รอนานเกินไป ลองส่งอีกครั้งได้เลย':e.message||'เชื่อมต่อไม่ได้',[['ลองอีกครั้ง',retry],['ยกเลิก',exit]]);
   }finally{
     clearTimeout(timeout);if(active===controller){active=null;busy(false);scroll();}
   }
 }
 function chat(text){
   confirmConsent('chat',(share=true)=>request({kind:'chat',messages:chatMessages(share?pairs:[],text),...(share?{learning:host.learningContext()}:{})},(data,c)=>{
     const raw=data.text?.trim().replace(/^```(?:json)?\s*|\s*```$/gi,'');
     if(share&&raw?.startsWith('{')){
       let a;try{a=JSON.parse(raw);}catch{respond('บลูด้าอ่านคำสั่งจากโมเดลไม่ได้ ลองพิมพ์คำสั่งใหม่หรือเปลี่ยนโมเดล');return;}
       if(!a||typeof a.op!=='string'){respond(data.text);return;}
       const explicitDelete=/ลบ|ล้าง|เอาออก|ถอน|delete|remove|clear/i.test(text)&&!/(?:ไม่ต้อง|ห้าม|ไม่ควร|อย่า|วิธี|ทำยังไง|อยากรู้|ถ้า|สมมติ)/.test(text);
       if((a.op.startsWith('delete')||(Array.isArray(a.actions)&&a.actions.some(x=>typeof x?.op==='string'&&x.op.startsWith('delete'))))&&!explicitDelete){respond('ยังไม่มีคำสั่งลบที่ชัดเจน ข้อมูลไม่เปลี่ยนแปลง');return;}
       if(['theme','exportData','syncReg'].includes(a.op)){reviewEffect(a,c);return;}
       if(a.op==='deleteCourses'||a.op==='reportIssue'||a.op==='commands'){
         commands.handle({kind:a.op==='deleteCourses'?'bulk':a.op==='reportIssue'?'report':'commands'});return;
       }
       if(a.op==='undo'){choices('คืนข้อมูลก่อนการบันทึกครั้งล่าสุดของบลูด้า',[['ยืนยันย้อนกลับ',undoLast],['ยกเลิก',exit]],{title:'ย้อนกลับการแก้ไข',state:'รอยืนยัน'});return;}
       if(a.op==='navigate'){
         const {id,courseId}=resolveNavigation(a,text,c.subjects);
         const name=pageTitle(id);
         const course=c.subjects.find(x=>x.id===courseId);
         choices('เปิด '+name+(course?' · '+course.name:'')+' ไหม?', [['ยืนยันเปิด',()=>{
           if(!host.navigate({id,courseId},c.owner,c.termId))respond('เปิดไม่ได้ กรุณาตรวจสอบวิชาและสถานะของระบบ');
         }],['ยกเลิก',exit]],{title:name,state:'รอยืนยัน',description:course?'เปิดหน้านี้สำหรับวิชา '+course.name:id==='recovery'?'ดาวน์โหลดสำเนาล่าสุดสำหรับกู้คืนข้อมูล':id==='restore'?'เปิดตัวเลือกไฟล์สำรองเพื่อตรวจสอบก่อนนำเข้า':'เปิดหน้านี้ใน UniGrade เพื่อดำเนินการต่อ'});
         return;
       }
       let prepared;try{prepared=host.prepare(a,c);}catch(e){respond(e.message||'คำสั่งไม่ครบ กรุณาระบุรายละเอียดเพิ่มเติม');return;}
       if(prepared.answer){actionCard(say(prepared.answer),null,{...describeAction(a,c),state:'จำลองเท่านั้น'});scroll();return;}
       choices(prepared.summary,[
         [prepared.destructive||a.op.startsWith('delete')?'ยืนยันลบ':'ยืนยันบันทึก',()=>{
           const result=host.apply(prepared,c);
           if(result.ok)saved(result.undo);
           respond(result.message);
         }],['ยกเลิก',exit]],{...describeAction(a,c),danger:prepared.destructive||a.op.startsWith('delete'),state:'รอยืนยัน'});
       return;
     }
     if(!data.text)throw Error('โมเดลไม่ได้ส่งคำตอบกลับมา');
     if(share)pairs=[...pairs,[text,data.text]].slice(-5);
     const bubble=say(data.text).querySelector('.assistant-reply');
     const source=document.createElement('small');source.className='bluda-source';source.textContent=data.model;bubble.append(source);
   },()=>chat(text)));
 }
 function begin(selected,subjectId,focus=''){
   const c=context();if(active||!c.owner||c.hidden)return;
   if(isEditing()){respond('ยืนยันหรือยกเลิกรายการคะแนนก่อนเริ่มวางแผน');return;}
   cancel();pairs=[];
   plan={scope:selected,subjectId,hours:weeklyHours(focus),focus:focus.slice(0,2000),includeNotes:false,search:false};
   $('assistant-exit').hidden=false;
   if(!selected&&c.subjects.length===0)selected='term';
   if(!selected&&/ทุกเทอม/.test(focus))selected='all';
   if(!selected&&/เทอมนี้/.test(focus))selected='term';
   if(!selected){
     plan.step='scope';
     const items=[['เทอมนี้',()=>choose('term')],['ทุกเทอม',()=>choose('all')],...c.subjects.map(s=>[s.name,()=>choose('subject',s.id)])];
     choices('อยากวางแผนให้วิชาไหน? พิมพ์ชื่อวิชาหรือเลือกด้านล่างได้เลย',items);
   }else choose(selected,subjectId);
 }
 function choose(which,id){
   const subject=context().subjects.find(s=>String(s.id)===String(id));
   if(which==='subject'&&!subject){respond('ไม่พบวิชานี้ในเทอมปัจจุบัน ลองเลือกวิชาใหม่');cancel();return;}
   plan.scope=which;plan.subjectId=subject?.id;
   if(which==='term'&&!context().subjects.length){
     const topic=plan.focus;cancel();
     choices('เทอมนี้ยังไม่มีวิชา พิมพ์ “เพิ่มวิชา OOP 3 หน่วยกิต” หรือให้ช่วยจากข้อความได้เลย',[
       ['วางแผนจากข้อความ',()=>chat('ช่วยวางแผนการเรียนโดยถามทีละเรื่อง '+topic)],
       ['เลือกทุกเทอม',()=>begin('all',null,topic)]]);
     return;
   }
   if(plan.hours){focusStep();return;}
   plan.step='hours';
   choices('มีเวลาอ่านหนังสือกี่ชั่วโมงต่อสัปดาห์? ตอบเป็น “วันละ 1 ชั่วโมง” ก็ได้',[4,8,12].map(h=>[h+' ชั่วโมง',()=>{plan.hours=h;focusStep();}]));
 }
 function focusStep(){
   plan.step='focus';
   choices('อยากเน้นอะไรเป็นพิเศษ เช่น สอบอีก 2 สัปดาห์ หรือว่างเฉพาะเสาร์อาทิตย์',[['ใช้ข้อมูลเท่านี้',review]]);
 }
 function review(){
   plan.step='review';
   let data;
   try{data=host.buildPlan(plan);}catch(e){
     const topic=plan.focus+' เวลา '+plan.hours+' ชม./สัปดาห์';cancel();
     choices(e.message.replace('Gemini','ข้อมูลรายวิชา')+' หรือจะให้ช่วยจัดแผนจากข้อความอย่างเดียวก็ได้',[['วางแผนจากข้อความ',()=>chat('ช่วยวางแผนการเรียนโดยถามข้อมูลที่จำเป็นทีละเรื่อง '+topic)]]);return;
   }
   const title=plan.scope==='all'?'ทุกเทอม':plan.scope==='term'?'เทอมนี้':data.terms[0].subjects[0].name;
   const items=[['สร้างแผน',()=>createPlan({...plan})],['เปลี่ยนเวลา',()=>{plan.hours=null;choose(plan.scope,plan.subjectId);}],
     [plan.includeNotes?'เอาโน้ตออก':'แนบโน้ตวิชา',()=>{plan.includeNotes=!plan.includeNotes;review();}]];
   if(search&&['auto','google'].includes(model.value))items.push([plan.search?'ปิดค้นเว็บ':'ค้นเว็บด้วย Google',()=>{plan.search=!plan.search;review();}]);
   choices(title+' · '+data.terms.flatMap(t=>t.subjects).length+' วิชา · '+plan.hours+' ชม./สัปดาห์'+(plan.includeNotes?' · แนบโน้ต':'')+(plan.search?' · ค้นเว็บด้วย Google':'')+'\n'+(plan.focus||'จัดลำดับตามผลการเรียน')+'\nใช้ '+labels[model.value]+' สร้างแผน 4 สัปดาห์ พิมพ์เพิ่มได้ก่อนเริ่ม',items);
 }
 function createPlan(draft){
   plan=null;
   confirmConsent('plan',()=>{
     let body;try{body=host.buildPlan(draft);}catch(e){cancel();respond(e.message);return;}
     request(body,async(data,c,ctrl)=>{
       const report=data.report;
       if(!report?.courses)throw Error('แผนไม่ครบ ลองอีกครั้ง');
       const row=say(report.headline+'\n'+report.overview),bubble=row.querySelector('.assistant-reply');
       const details=document.createElement('details'),summary=document.createElement('summary'),panel=document.createElement('div');
       summary.textContent='ดูแผนทั้ง 4 สัปดาห์';panel.className='gemini-result';
       details.append(summary,panel);bubble.append(details);host.renderPlan(data,body,panel);
       const note=document.createElement('small');note.className='bluda-source';bubble.append(note);
       note.textContent=data.model+' · กำลังบันทึกแผน';
       const saved=await host.savePlan(data,body,c.owner);
       if(active!==ctrl||!allowed(c))return;
       note.textContent=data.model+(saved?' · บันทึกในประวัติแผนแล้ว':' · บันทึกประวัติไม่สำเร็จ');
       choices('อยากปรับแผนต่อไหม? ถ้าคุยต่อ AI จะได้รับสรุปแผนและตารางรายสัปดาห์ด้วย',[['คุยต่อจากแผน',()=>{
         pairs=[['แผนการเรียนล่าสุด',report.headline+' '+report.overview+' '+JSON.stringify(report.weeklyPlan)]];
         respond('พิมพ์สิ่งที่อยากปรับได้เลย เช่น ย้ายเวลาอ่านไปวันเสาร์');input.focus();
       }],['จบการวางแผน',()=>respond('เปิดดูได้จากประวัติแผนด้านบน')]]); 
     },()=>createPlan(draft));
   });
 }
 function handle(text){
   if(active)return true;
   const intent=commandIntent(text);
   if(intent?.kind==='effect'){cancel();try{reviewEffect(intent.action,context());}catch(e){respond(e.message);}return true;}
   if(intent){cancel();return commands.handle(intent);}
   if(lastMenu&&/^(ยกเลิก|ไม่|cancel|stop)$/i.test(text)){exit();return true;}
   if(pending||plan){
     if(/^(ยกเลิก|หยุด|ไม่|cancel|stop)$/i.test(text)){exit();return true;}
     if(pending){
       if(/^(อนุญาต|อนุญาตและส่ง|ตกลง|yes)$/i.test(text)){cancelMenu();pending();}
       else respond('กดอนุญาตและส่ง หรือพิมพ์ “ยกเลิก” เพื่อกลับไปคุยต่อ');
       return true;
     }
     if(plan.step==='scope'){
       const hit=matchCourse(text,context().subjects);
       if(/ทุกเทอม|ทั้งหมด/.test(text))choose('all');
       else if(/เทอมนี้|ทุกวิชา/.test(text))choose('term');
       else if(hit.id!=null)choose('subject',hit.id);
       else respond('ยังไม่พบวิชา ลองเลือกจากรายการด้านบน หรือพิมพ์ “เทอมนี้”');
     }else if(plan.step==='hours'){
       const h=weeklyHours(text);
       if(!h)respond('ระบุเวลา 1–80 ชั่วโมงต่อสัปดาห์ เช่น 6 ชม.');
       else{plan.hours=h;focusStep();}
     }else if(plan.step==='review'&&/^(สร้างแผน|เริ่ม|ตกลง|โอเค|ok|ได้เลย)$/i.test(text))createPlan({...plan});
     else if(plan.step==='review'&&weeklyHours(text)){plan.hours=weeklyHours(text);review();}
     else{if(!/^(ข้าม|ไม่มี|ใช้ข้อมูลเท่านี้)$/.test(text))plan.focus=(plan.focus+' '+text).trim().slice(-2000);review();}
     return true;
   }
   cancelMenu();return false;
 }
 stop.onclick=()=>{cancel();respond('หยุดตอบแล้ว');};$('assistant-exit').onclick=exit;
 model.onchange=()=>{
   const c=context();if(!c.owner)return;
   host.set(modeKey(c),model.value);pairs=[];showUsage(c);
   if(pending){cancel();respond('เปลี่ยนโมเดลแล้ว ส่งคำถามอีกครั้งได้เลย');}
   else if(plan?.step==='review'){plan.search=false;review();}
   else cancelMenu();
 };
 $('assistant-revoke').onclick=()=>{
   const c=context();if(!c.owner)return;
   for(const value of Object.keys(labels))for(const type of ['chat','learning-v2','plan'])host.remove(c.owner+':bluda-v1:'+type+':'+value);
   cancel();pairs=[];respond('ถอนสิทธิ์ส่งข้อมูลให้ AI ทุกโมเดลในอุปกรณ์นี้แล้ว');
 };
 $('assistant-new').onclick=()=>{if(!isEditing()){cancel();pairs=[];clear();input.focus();}else respond('ตรวจรายการที่รอบันทึกก่อนเริ่มแชทใหม่');};
 return {refresh,reset,cancel,begin,handle,chat,restoreThread(log){pairs=[];for(let i=1;i<log.length;i++)if(log[i-1].role==='user'&&log[i].role==='assistant')pairs.push([log[i-1].text,log[i].text]);pairs=pairs.slice(-5);},get busy(){return !!active;},get mode(){return model.value;},get chatting(){return pairs.length>0;}};
}

