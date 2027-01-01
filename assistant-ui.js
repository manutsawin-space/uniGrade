import {actionCard,finishCard} from './bluda-cards.js';
import {createChat} from './bluda-chat.js';
import {answerAssistant} from './assistant-knowledge.js';
import {createVoiceInput} from './assistant-voice.js';
import {ruleBasedProvider,validateSmartRows,applyAssistantReply,assistantQuestion,configurePendingDefaults} from './smart-input.js';

// UI never mutates learning records. The host commits a validated, owner-bound
// proposal as one existing saveData transaction.
export function mountAssistant(root,host){
 const $=id=>root.querySelector('#'+id);
 const input=$('assistant-input'), preview=$('assistant-preview'), status=$('assistant-status'), history=$('assistant-history'), submit=$('assistant-confirm'), scope=$('assistant-course');
 let proposal=null, context=null, undo=null, owner=null, timer, lastHistory='', lastScope='', thread=[], followup=null, thinkingTimer=null;
 root.addEventListener('mousedown',event=>{
   if(document.documentElement.classList.contains('keyboard-open')&&event.target.closest('.bluda-card button'))event.preventDefault();
 });
 const turns=$('assistant-turns'), welcome=$('assistant-welcome'), thinking=$('assistant-thinking'), send=$('assistant-analyze');
 const mic=$('assistant-mic'), voicePanel=$('assistant-voice-panel'), voiceLang=$('assistant-voice-lang'), voiceStatus=$('assistant-voice-status'), voiceInstall=$('assistant-voice-install');
 const voice=createVoiceInput({
   Recognition:window.SpeechRecognition||window.webkitSpeechRecognition,
   canListen:()=>!!host.owner()&&host.owner()===owner&&!current().hidden&&root.getClientRects().length>0&&!document.hidden,
   onState:({phase,message})=>{
     const active=['starting','listening','stopping','checking'].includes(phase);
     mic.setAttribute('aria-pressed',String(active));mic.dataset.voicePhase=phase;
     mic.setAttribute('aria-label',active?'หยุดฟังเสียง':'พูดเป็นข้อความ');
     voiceLang.disabled=active;voiceInstall.hidden=phase!=='download';$('assistant-voice-keyboard').hidden=!['fallback','error'].includes(phase);voiceStatus.textContent=message;
   },
   onText:text=>{input.value=(input.value.trimEnd()+(input.value.trim()?' ':'')+text).slice(0,4000);input.dispatchEvent(new Event('input',{bubbles:true}));}
 });
 mic.onclick=()=>{voicePanel.hidden=false;if(['starting','listening','stopping','checking'].includes(voice.phase)){voice.stop();return;}voice.start(voiceLang.value);};
 voiceInstall.onclick=()=>voice.install(voiceLang.value);
 voiceLang.onchange=()=>{voice.cancel();voiceStatus.textContent='แตะไมโครโฟนเพื่อพูดภาษาที่เลือก';};
 $('assistant-voice-keyboard').onclick=()=>{closeVoice();input.focus();};
 $('assistant-voice-close').onclick=()=>{voice.cancel();voicePanel.hidden=true;mic.focus();};
 const closeVoice=()=>{voice.cancel();voicePanel.hidden=true;};
 document.addEventListener('visibilitychange',()=>{if(document.hidden){closeVoice();cancelThinking();}});
 window.addEventListener('pagehide',()=>{closeVoice();cancelThinking();});
 new MutationObserver(()=>{if(!root.getClientRects().length){closeVoice();cancelThinking();}}).observe(root,{attributes:true,attributeFilter:['style','hidden','class']});
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
 const button=(text,fn,cls='btn btn-outline')=>{const b=el('button',text,cls);b.type='button';b.onclick=fn;return b;};
 const options=(items,selected)=>{const s=el('select');for(const [v,t] of items){const o=el('option',t);o.value=v;s.append(o);}s.value=String(selected??'');return s;};
 const field=(name,control,change)=>{const wrapper=el('label',name);wrapper.append(control);control.addEventListener('change',()=>change(control.value));return wrapper;};
 const textInput=(value,type='text',min=0,max=100000)=>{const x=el('input');x.type=type;x.value=value??'';x.autocomplete='off';if(type==='number'){x.step='any';x.inputMode='decimal';x.min=String(min);x.max=String(max);}return x;};
 function cancelThinking(){if(chat.busy)chat.cancel();if(thinkingTimer!==null){clearTimeout(thinkingTimer);thinkingTimer=null;thinking.hidden=true;send.disabled=false;if(proposal)validation();}}
 function reset(){cancelThinking();chat.cancel();proposal=null;context=null;preview.replaceChildren();submit.disabled=true;submit.hidden=true;$('assistant-discard').hidden=true;status.textContent='';}
 function message(container,role,text){
   const row=el('div',null,'assistant-message '+(role==='user'?'from-user':'from-bluda'));
   if(role!=='user'){const img=el('img');img.src='assets/bluda.webp';img.alt='';img.width=32;img.height=32;row.append(img);}
   row.append(el('div',text,role==='user'?'assistant-user-message':'assistant-reply'));container.append(row);return row;
 }
 function updateWelcome(){welcome.hidden=!!(history.childElementCount||turns.childElementCount);}
 function append(role,text){thread.push({role,text});clearTimeout(threadTimer);threadTimer=setTimeout(saveThread,450);if(thread.length>60){smartStart=Math.max(0,smartStart-1);thread.shift();turns.firstElementChild?.remove();}const row=message(turns,role,text);updateWelcome();$('assistant-clear').disabled=false;return row;}
 let threadId=null, threadTimer, threadQueue=Promise.resolve(), loadingThreads=false;
 function saveThread(){
   clearTimeout(threadTimer);
   const account=owner;
   if(!host.threads||!account||!thread.some(m=>m.role==='user'))return threadQueue;
   threadId ||= String(Date.now())+'-'+Math.random().toString(36).slice(2);
   const id=threadId,entry={id,at:Date.now(),messages:thread.slice(-40)};
   threadQueue=threadQueue.catch(()=>{}).then(()=>host.threads(account,rows=>[entry,...rows.filter(r=>r.id!==id)]))
     .catch(()=>{if(owner===account)status.textContent='เก็บแชทไม่สำเร็จ กรุณาตรวจการเชื่อมต่อ';});
   return threadQueue;
 }
 async function showThreads(){
   const box=$('bluda-threads'),account=owner;
   if(!box||!account||current().hidden||loadingThreads||!host.threads)return;
   loadingThreads=true;box.textContent='กำลังโหลดแชท…';
   try{
     await saveThread();
     const entries=await host.threads(account);
     if(owner!==account||current().hidden){box.replaceChildren();return;}
     box.replaceChildren();
     if(!entries.length)box.textContent='ยังไม่มีแชทที่บันทึก';
     for(const entry of entries){
       const heading=entry.messages.find(m=>m.role==='user')?.text;
       if(!heading)continue;
       const row=el('div',null,'bluda-thread-row');
       row.append(button(heading.slice(0,65),async()=>{
         if(proposal||chat.busy||current().hidden||current().owner!==account)return;
         await saveThread();
         if(current().owner!==account||current().hidden)return;
         clearThread();
         thread=entry.messages.slice();threadId=entry.id;
         for(const m of thread)message(turns,m.role,m.text);
         chat.restoreThread(thread);updateWelcome();revealLatest();
       }),button('ลบ',async()=>{
         if(current().owner!==account||current().hidden||proposal||chat.busy||!window.confirm('ลบแชทนี้จากประวัติ?'))return;
         try{
           clearTimeout(threadTimer);await threadQueue;
           await host.threads(account,rows=>rows.filter(r=>r.id!==entry.id));
           if(owner===account){
             if(threadId===entry.id)clearThread();
             showThreads();
           }
         }catch{if(owner===account)status.textContent='ลบแชทไม่สำเร็จ';}
       }));
       box.append(row);
     }
   }catch{if(owner===account)box.textContent='โหลดแชทไม่ได้ กรุณาลองใหม่';}
   finally{loadingThreads=false;}
 }
 root.querySelector('#bluda-more')?.addEventListener('toggle',event=>{if(event.target.open)showThreads();});
 function clearThread(){clearTimeout(threadTimer);chat.reset();followup=null;thread=[];threadId=null;turns.replaceChildren();updateWelcome();}
 function revealLatest(){
   const scrollToEnd=()=>{const conv=root.querySelector('.assistant-conversation');if(!conv)return;conv.scrollTop=conv.scrollHeight;};
   requestAnimationFrame(()=>{scrollToEnd();requestAnimationFrame(scrollToEnd);});
 }
 function updateScope(){ $('assistant-scope-label').textContent=scope.value?scope.selectedOptions[0]?.textContent||'':''; }
 function reply(text){return append('assistant',text);}
 function showAnswer(result,c){
   followup=result.followup||null;
   const row=reply(result.text);
   if(result.actions.length){
     const links=el('div',null,'assistant-answer-actions');
     for(const a of result.actions)links.append(button(a.label,()=>{
       if(proposal||thinkingTimer!==null||chat.busy){status.textContent='รอคำตอบ หรือยืนยัน/ยกเลิกรายการก่อนเปิดหน้าอื่น';return;}
       finishCard(links,'เลือกแล้ว');
       if(!host.navigate(a.id==='coach'?{...a,courseId:scope.value||null}:a,c.owner,c.termId))status.textContent='ข้อมูลหรือเทอมเปลี่ยนแล้ว กรุณาถามอีกครั้ง';
     },'btn btn-outline'));
     actionCard(row,links,{title:'ทางลัดใน UniGrade',state:'เลือกเพื่อเปิด'});
   }
   revealLatest();
 }
 function conversationText(){return thread.slice(smartStart).filter(m=>m.role==='user').map(m=>m.text).join('\n').slice(-4000);}

 function current(){return host.context();}
 function refresh(){
   const c=current();
   if(lastTerm!==c.termId){reset();clearThread();scope.value='';input.value='';lastTerm=c.termId;}
   if(owner!==c.owner){$('bluda-threads')?.replaceChildren();closeVoice();owner=c.owner;clearTimeout(timer);$('assistant-suggestions').replaceChildren();input.value='';undo=null;reset();clearThread();lastHistory='';lastScope='';}
   chat.refresh(c);
   if(!c.owner){history.replaceChildren();clearThread();return;}
   const scopeSig=JSON.stringify([c.termId,c.subjects.map(s=>[s.id,s.name])]);
   if(scopeSig!==lastScope){
     if(lastScope){closeVoice();cancelThinking();followup=null;}
     const prev=scope.value;scope.replaceChildren();
     for(const [v,t] of [['','ทุกวิชาในเทอมนี้'],...c.subjects.map(s=>[s.id,s.name])]){const o=el('option',t);o.value=v;scope.append(o);}
     if([...scope.options].some(o=>o.value===prev))scope.value=prev;lastScope=scopeSig;updateScope();
   }
   if(proposal&&(context.signature!==c.signature||context.termId!==c.termId)){reset();status.textContent='ข้อมูลหรือเทอมเปลี่ยนแล้ว กรุณาตรวจคำสั่งใหม่';}
   const historySig=JSON.stringify(c.history);
   if(lastHistory!==historySig){lastHistory=historySig;history.replaceChildren();for(const item of c.history){if(Array.isArray(item.messages)&&item.messages.length){for(const m of item.messages)message(history,m.role,m.text);}else{message(history,'user',item.text);message(history,'assistant',item.reply);}}}
   $('assistant-undo').hidden=!undo||undo.owner!==c.owner||undo.after!==c.signature;
   $('assistant-storage').textContent=c.guest?'รายการที่บันทึกเก็บในเครื่อง':'รายการที่บันทึกซิงก์กับบัญชี Google';
   $('assistant-clear').disabled=!c.history.length&&!thread.length;updateWelcome();
   $('assistant-private').hidden=!c.hidden;
   $('assistant-body').hidden=c.hidden;
   if(c.hidden){closeVoice();input.value='';reset();clearThread();history.replaceChildren();lastHistory='';}
 }
 function validation(){
   if(!proposal)return;
   const errors=validateSmartRows(proposal.rows,current().subjects);
   status.textContent=proposal.issues.length?proposal.issues.join(' · '):errors.length?'ตรวจข้อมูลที่ยังขาดในรายการด้านบน':'พร้อมบันทึก '+proposal.rows.length+' รายการ';
   submit.disabled=!!(thinkingTimer!==null||proposal.issues.length||errors.length||current().signature!==context.signature);submit.hidden=!proposal.rows.length;
   preview.querySelectorAll('[data-row]').forEach((node,i)=>{const msg=node.querySelector('.assistant-row-error');msg.textContent=errors.filter(e=>e.row===i).map(e=>e.message).join(' · ');});
 }
 function render(){
   const openRows=new Set([...preview.querySelectorAll('[data-row] details[open]')].map(d=>d.closest('[data-row]').dataset.row));
   preview.replaceChildren();
   if(!proposal)return;
   const all=[...current().subjects,...proposal.rows.filter(r=>r.kind==='course').map(r=>({id:r.id,name:r.name,categories:[]}))];
   proposal.rows.forEach((r,i)=>{
     const card=el('section',null,'assistant-row');card.dataset.row=i;
     const head=el('div',null,'assistant-row-head');head.append(el('strong',r.kind==='course'?'เพิ่มวิชา':r.kind==='edit'?'แก้รายการเดิม':'รายการคะแนน'),button('นำออก',()=>{proposal.rows.splice(i,1);render();},'text-link'));card.append(head);
     const grid=el('div',null,'assistant-fields');
     const describe=()=>r.kind==='course'?(r.name||'ยังไม่ระบุชื่อวิชา')+' · '+(r.credits===''?'ยังไม่ระบุหน่วยกิต':r.credits+' หน่วยกิต')+(r.regCode?' · '+r.regCode:''):[all.find(s=>String(s.id)===String(r.courseId))?.name||'ยังไม่เลือกวิชา',r.name||'รายการคะแนน',r.score===''?'รอคะแนน (เต็ม '+(r.maxScore===''?'—':r.maxScore)+')':r.score+' / '+(r.maxScore===''?'—':r.maxScore),r.weight!==''?'น้ำหนัก '+r.weight+'%':'ยังไม่ระบุน้ำหนัก'].join(' · ');

     const update=(k,v,rerender=false)=>{r[k]=v;if(rerender){render();return;}const d=card.querySelector('.assistant-row-summary');if(d)d.textContent=describe();validation();};
     if(r.kind==='course'){
       grid.append(field('ชื่อวิชา',textInput(r.name),v=>update('name',v,true)),field('หน่วยกิต',textInput(r.credits,'number',0,20),v=>update('credits',v)),field('รหัสวิชา (ถ้ามี)',textInput(r.regCode),v=>update('regCode',v)));
     }else{
       const course=all.find(s=>String(s.id)===String(r.courseId));
       const items=(course?.categories||[]).flatMap(c=>c.items.map(x=>({...x,type:c.type})));
       grid.append(field('รายวิชา',options([['','เลือกวิชา'],...all.map(s=>[s.id,s.name])],r.courseId),v=>{r.courseId=v;r.itemId='';render();}));
       grid.append(field('การดำเนินการ',options([['review','เลือกการดำเนินการ'],['score','เพิ่มคะแนน'],['component','สร้างรายการรอคะแนน'],['edit','แก้รายการเดิม']],r.kind),v=>{r.kind=v;if(v==='component')r.score='';render();}));
       if(r.kind==='edit')grid.append(field('รายการเดิม',options([['','เลือกรายการ'],...items.map(x=>[x.id,x.name])],r.itemId),v=>{r.itemId=v;const x=items.find(x=>String(x.id)===v);if(x){r.name=x.name;r.category=x.type;if(r.maxScore==='')r.maxScore=x.maxScore;if(r.weight==='')r.weight=x.weight;}render();}));
       grid.append(field('ชื่อรายการ',textInput(r.name),v=>update('name',v)),field('หมวด',options([['assignment','คะแนนเก็บ'],['midterm','กลางภาค'],['final','ปลายภาค']],r.category),v=>update('category',v)),field('คะแนนที่ได้ (เว้นว่างได้เมื่อรอผล)',textInput(r.score,'number'),v=>update('score',v)),field('คะแนนเต็ม',textInput(r.maxScore,'number',.01,100000),v=>update('maxScore',v)),field('น้ำหนัก (%)',textInput(r.weight,'number',0,100),v=>update('weight',v)));
       if(r.courseQuery&&r.confidence<1)card.append(el('small','ตรวจชื่อวิชาที่จับคู่จาก “'+r.courseQuery+'” ก่อนบันทึก','assistant-match'));
     }
     const details=el('details');details.className='assistant-edit-details';details.open=openRows.has(String(i));
     const summary=el('summary','แก้ไขรายละเอียด');details.append(summary,grid);
     const description=el('p',describe(),'assistant-row-summary');
     card.append(description,el('p','','assistant-row-error'),details);preview.append(card);

   });
   if(proposal.rows.some(r=>['score','component'].includes(r.kind)&&r.score===''&&(r.maxScore===''||r.weight===''))){
     const defaults=el('div',null,'assistant-pending-note');
     defaults.append(el('p','ยังไม่ทราบคะแนนเต็มหรือน้ำหนัก? ใช้คะแนนเต็ม 100 และน้ำหนัก 0% เฉพาะค่าที่ขาด แล้วแก้ภายหลังได้ ไม่บันทึกเป็น 0 คะแนน'),button('ใช้ค่าเริ่มต้นสำหรับรายการรอคะแนน',()=>{configurePendingDefaults(proposal.rows);reply('ตั้งค่ารายการรอคะแนนชั่วคราวแล้วค่ะ คะแนนที่ได้ยังเว้นว่างนะ');render();revealLatest();},'btn btn-outline'));
     preview.append(defaults);
   }
   if(proposal.issues.length)preview.append(button('รับทราบข้อความที่ระบบอ่านไม่ได้ และตรวจเฉพาะรายการด้านบน',()=>{proposal.issues=[];render();}));
   $('assistant-discard').hidden=false;validation();
 }
 let lastTerm,smartStart=0;
 const more=$('bluda-more'),tools=root.querySelector('.assistant-context');
 function resize(){input.style.height='auto';input.style.height=Math.min(130,input.scrollHeight)+'px';}
 function startNew({focus=false}={}){
   if(proposal||thinkingTimer!==null||chat.busy)return false;
   saveThread();reset();clearThread();chat.refresh(current());history.replaceChildren();input.value='';resize();updateWelcome();
   if(focus)input.focus();
   return true;
 }
 const chat=createChat({$,host,saved:value=>{undo=value;refresh();},undoLast:()=>applyUndo(),scroll:revealLatest,isEditing:()=>!!proposal||thinkingTimer!==null,
   say:text=>{const row=reply(text);revealLatest();return row;},ask:text=>append('user',text),
   clear:()=>startNew({focus:true})});
 document.addEventListener('click',e=>{
   if(!e.target.closest('#bluda-meter')&&(!more.contains(e.target)||e.target.closest('button')))more.open=false;
   if(!tools.contains(e.target)||e.target.closest('button'))tools.open=false;
 });
 root.addEventListener('keydown',e=>{if(e.key==='Escape'){more.open=tools.open=false;}});
 input.addEventListener('input',resize);
 function analyze(){
   const c=current();if(!c.owner||c.hidden||thinkingTimer!==null||chat.busy)return;
   closeVoice();const text=input.value.trim();if(!text){input.focus();return;}
   input.value='';clearTimeout(timer);$('assistant-suggestions').replaceChildren();
   append('user',text);resize();
   status.textContent='';if(!proposal&&chat.handle(text)){revealLatest();return;}
   thinking.hidden=false;send.disabled=true;revealLatest();
   thinkingTimer=setTimeout(()=>{
     thinkingTimer=null;thinking.hidden=true;send.disabled=false;
     const now=current();
     if(now.owner!==c.owner||now.hidden||!root.getClientRects().length)return;
     if(now.termId!==c.termId||now.signature!==c.signature){reset();reply('ข้อมูลเปลี่ยนแล้วค่ะ กรุณาส่งคำสั่งอีกครั้ง');revealLatest();return;}
     if(proposal)validation();
     processText(text,now);
   },100);
   if(proposal)validation();
 }
 function processText(text,c){
   if(proposal){
     if(c.signature!==context.signature||c.termId!==context.termId){reset();reply('ข้อมูลเปลี่ยนแล้วค่ะ ส่งคำสั่งใหม่เพื่อความถูกต้องนะ');}
     else if(/^(?:ยกเลิก|cancel)$/iu.test(text)){reset();reply('ยกเลิกแล้วค่ะ ข้อมูลเดิมไม่เปลี่ยนแปลง');}
     else if(/^(?:ยืนยันบันทึก|confirm save)$/iu.test(text)&&!submit.disabled){submit.click();return;}
     else if(applyAssistantReply(proposal.rows,text,c.subjects)){
       context.text=conversationText();reply(assistantQuestion(proposal.rows,c.subjects));render();
     }else{reply('บลูด้ายังจับคู่คำตอบนี้กับรายการที่กำลังแก้ไม่ได้ค่ะ ลองตอบข้อมูลที่ถาม หรือแก้ไขรายละเอียดในรายการ หากจะเริ่มคำสั่งใหม่ ให้ยกเลิกชุดนี้ก่อนนะ');}
     revealLatest();return;
   }
   const result=answerAssistant(text,host.read(),followup);
   if(result?.actions?.length===1&&result.actions[0].id==='coach'&&(['auto','local'].includes(chat.mode)||!/เปิด|open/i.test(text))){
     chat.begin(scope.value?'subject':null,scope.value,result.actions[0].focus||text);return;
   }
   const explicitAI=!['auto','local'].includes(chat.mode);
   const localOnly=chat.mode==='local'||/ไม่(?:ต้อง|อยาก|ต้องการ)?(?:ให้)?(?:ใช้|เอา|เรียก|ส่ง).*?(?:ai|gemini|api)|ในเครื่อง|(?:without|no|don['’]?t use)\s+(?:ai|api|gemini)/i.test(text);
   if(!localOnly&&(explicitAI||/ลบ|ล้าง|แก้|เปลี่ยน|ตั้ง|เลื่อน|ย้อนกลับ|จำลอง|ถ้าได้|เพิ่มงาน|เพิ่มสอบ|เพิ่มเทอม|เพิ่มหมวด|วันสอบ|กำหนดส่ง|โน้ต|ปลดล็อก|บันทึกเกรด|ปลายภาค.*เท่า|ชื่อฉัน|ชื่อเรา|ชื่อผม|delete|update|simulate|undo/i.test(text))){chat.chat(text);return;}
   const record=/^(?:เพิ่ม|บันทึก|แก้(?:ไข)?คะแนน|add (?:course|score))|(?:กลางภาค|ปลายภาค|คะแนน|สอบ|quiz|midterm|final).*?(?:\d+\s*\/|รอคะแนน)/i.test(text);
   if(!localOnly&&!record&&(explicitAI||result?.unmatched||chat.chatting&&!result&&!/\d+\s*\/\s*\d+/.test(text))){chat.chat(text);return;}
   if(result){showAnswer(result,c);return;}
   followup=null;
   const parsed=ruleBasedProvider.parse(text,{subjects:c.subjects,courseId:scope.value||null});
   if(!localOnly&&!record&&(!parsed.rows.length||!/\d+\s*\/\s*\d+/.test(text))){chat.chat(text);return;}
   if(!parsed.rows.length){reply('บลูด้ายังไม่เข้าใจคำสั่งนี้ค่ะ ลองถาม “GPA เท่าไหร่” หรือบอกสิ่งที่ต้องการเพิ่ม เช่น “OOP กลางภาค รอคะแนน”');revealLatest();return;}
   smartStart=thread.length-1;context={...c,text};proposal=parsed;
   reply(assistantQuestion(proposal.rows,c.subjects));render();revealLatest();
 }
 function openCoachAction(id){
   const c=current();if(!c.owner||c.hidden)return;
   if(proposal||thinkingTimer!==null||chat.busy){status.textContent='ยืนยันหรือยกเลิกรายการก่อนเริ่มวางแผน';return;}
   if(id==='coach'){chat.begin(scope.value?'subject':null,scope.value);return;}
   host.navigate({id,courseId:scope.value||null},c.owner,c.termId);
 }
 $('assistant-coach-open').onclick=()=>openCoachAction('coach');
 $('assistant-coach-history').onclick=()=>openCoachAction('coachHistory');
 $('assistant-analyze').onclick=analyze;
 input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();analyze();}});
 input.addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(()=>{const term=input.value.trim().split(/\s+/).at(-1)?.toLowerCase();const matches=term&&term.length>=2?host.subjects().filter(s=>s.name.toLowerCase().includes(term)).slice(0,3):[];const target=$('assistant-suggestions');target.replaceChildren();for(const s of matches)target.append(button(s.name,()=>{if(proposal){input.value=s.name;analyze();}else{scope.value=String(s.id);updateScope();target.replaceChildren();input.focus();}},'text-link'));},180);});
 scope.addEventListener('change',()=>{tools.open=false;updateScope();if(proposal){const missing=proposal.rows.filter(r=>r.kind!=='course'&&!r.courseId);if(missing.length===1&&scope.value){missing[0].courseId=scope.value;render();reply(assistantQuestion(proposal.rows,current().subjects));}else status.textContent='บริบทใหม่จะใช้กับคำสั่งถัดไป';}});
 $('assistant-discard').onclick=()=>{closeVoice();reset();reply('ยกเลิกรายการนี้แล้วค่ะ ข้อมูลการเรียนไม่เปลี่ยนแปลง');input.focus();};
 submit.onclick=()=>{
   if(!proposal||submit.disabled)return;
   closeVoice();
   const result=host.commit(proposal.rows,{...context,text:conversationText(),messages:thread.slice(smartStart).slice(-30)});
   if(!result.ok){status.textContent=result.message;return;}
   undo=result.undo;input.value='';reset();clearThread();refresh();status.textContent=result.message;revealLatest();
 };
 function applyUndo(){if(!undo){status.textContent='ไม่มีรายการให้ย้อนกลับ';return;}const result=host.undo(undo);status.textContent=result.message;if(result.ok){undo=null;refresh();}}
 $('assistant-undo').onclick=()=>{host.confirmUndo(applyUndo);};
 $('assistant-clear').onclick=()=>host.clearHistory(()=>{const account=owner;clearTimeout(threadTimer);threadQueue.then(()=>host.threads?.(account,()=>[])).catch(()=>{if(owner===account)status.textContent='ล้างแชทที่ซิงก์ไม่สำเร็จ';});undo=null;reset();clearThread();refresh();status.textContent='ล้างประวัติแล้ว';});
 root.querySelectorAll('[data-assistant-example]').forEach(b=>b.onclick=()=>{
   closeVoice();if(b.dataset.assistantExample==='วางแผนการเรียน'){openCoachAction('coach');return;}
   input.value=b.dataset.assistantExample;analyze();
 });
 return {refresh,startNew,beginPlan(selected,id,focus){refresh();chat.begin(selected,id,focus);},refreshIfOwnerChanged(){if(owner!==host.owner())refresh();},seed(text='',id=''){closeVoice();refresh();if(proposal&&scope.value!==String(id||'')){reply('เก็บรายการก่อนหน้าไว้ค่ะ ยืนยันหรือยกเลิกก่อนเริ่มคำสั่งใหม่');return;}input.value=text;scope.value=[...scope.options].some(o=>o.value===String(id||''))?String(id||''):'';updateScope();input.focus();}};
}


