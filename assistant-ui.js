import {ruleBasedProvider,validateSmartRows,clarifySmartRows} from './smart-input.js';

// UI never mutates learning records. The host commits a validated, owner-bound
// proposal as one existing saveData transaction.
export function mountAssistant(root,host){
 const $=id=>root.querySelector('#'+id);
 const input=$('assistant-input'), preview=$('assistant-preview'), status=$('assistant-status'), history=$('assistant-history'), submit=$('assistant-confirm'), scope=$('assistant-course');
 let proposal=null, context=null, undo=null, owner=null, timer, lastHistory='', lastScope='';
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
 const button=(text,fn,cls='btn btn-outline')=>{const b=el('button',text,cls);b.type='button';b.onclick=fn;return b;};
 const options=(items,selected)=>{const s=el('select');for(const [v,t] of items){const o=el('option',t);o.value=v;s.append(o);}s.value=String(selected??'');return s;};
 const field=(name,control,change)=>{const wrapper=el('label',name);wrapper.append(control);control.addEventListener('change',()=>change(control.value));return wrapper;};
 const textInput=(value,type='text')=>{const x=el('input');x.type=type;x.value=value??'';x.autocomplete='off';if(type==='number'){x.step='any';x.inputMode='decimal';}return x;};
 function reset(){proposal=null;context=null;preview.replaceChildren();submit.disabled=true;$('assistant-discard').hidden=true;status.textContent='';}
 function current(){return host.context();}
 function refresh(){
   const c=current();
   if(owner!==c.owner){owner=c.owner;input.value='';undo=null;reset();lastHistory='';lastScope='';}
   if(!c.owner){history.replaceChildren();return;}
   const scopeSig=JSON.stringify([c.termId,c.subjects.map(s=>[s.id,s.name])]);
   if(scopeSig!==lastScope){
     const prev=scope.value;scope.replaceChildren();
     for(const [v,t] of [['','ทุกวิชาในเทอมนี้'],...c.subjects.map(s=>[s.id,s.name])]){const o=el('option',t);o.value=v;scope.append(o);}
     if([...scope.options].some(o=>o.value===prev))scope.value=prev;lastScope=scopeSig;
   }
   if(proposal&&(context.signature!==c.signature||context.termId!==c.termId)){reset();status.textContent='ข้อมูลหรือเทอมเปลี่ยนแล้ว กรุณาตรวจคำสั่งใหม่';}
   const historySig=JSON.stringify(c.history);
   if(lastHistory!==historySig){lastHistory=historySig;history.replaceChildren();for(const item of c.history){history.append(el('div',item.text,'assistant-user-message'),el('div',item.reply,'assistant-reply'));}}
   $('assistant-undo').hidden=!undo||undo.owner!==c.owner||undo.after!==c.signature;
   $('assistant-storage').textContent=c.guest?'ประวัติเก็บในอุปกรณ์นี้':'ประวัติซิงก์กับบัญชี Google ผ่าน Firebase';
   $('assistant-clear').disabled=!c.history.length;
   $('assistant-private').hidden=!c.hidden;
   $('assistant-body').hidden=c.hidden;
   if(c.hidden){input.value='';reset();history.replaceChildren();lastHistory='';}
 }
 function validation(){
   if(!proposal)return;
   const errors=validateSmartRows(proposal.rows,current().subjects);
   status.textContent=proposal.issues.length?proposal.issues.join(' · '):errors.length?errors.map(e=>`รายการ ${e.row+1}: ${e.message}`).join(' · '):'พร้อมบันทึก '+proposal.rows.length+' รายการ';
   submit.disabled=!!(proposal.issues.length||errors.length||current().signature!==context.signature);
   preview.querySelectorAll('[data-row]').forEach((node,i)=>{const msg=node.querySelector('.assistant-row-error');msg.textContent=errors.filter(e=>e.row===i).map(e=>e.message).join(' · ');});
 }
 function render(){
   preview.replaceChildren();
   if(!proposal)return;
   const all=[...current().subjects,...proposal.rows.filter(r=>r.kind==='course').map(r=>({id:r.id,name:r.name,categories:[]}))];
   proposal.rows.forEach((r,i)=>{
     const card=el('section',null,'assistant-row');card.dataset.row=i;
     const head=el('div',null,'assistant-row-head');head.append(el('strong',r.kind==='course'?'เพิ่มวิชา':r.kind==='edit'?'แก้รายการเดิม':'รายการคะแนน'),button('นำออก',()=>{proposal.rows.splice(i,1);render();},'text-link'));card.append(head);
     const grid=el('div',null,'assistant-fields');
     const update=(k,v,rerender=false)=>{r[k]=v;rerender?render():validation();};
     if(r.kind==='course'){
       grid.append(field('ชื่อวิชา',textInput(r.name),v=>update('name',v,true)),field('หน่วยกิต',textInput(r.credits,'number'),v=>update('credits',v)),field('รหัสวิชา (ถ้ามี)',textInput(r.regCode),v=>update('regCode',v)));
     }else{
       const course=all.find(s=>String(s.id)===String(r.courseId));
       const items=(course?.categories||[]).flatMap(c=>c.items.map(x=>({...x,type:c.type})));
       grid.append(field('รายวิชา',options([['','เลือกวิชา'],...all.map(s=>[s.id,s.name])],r.courseId),v=>{r.courseId=v;r.itemId='';render();}));
       grid.append(field('การดำเนินการ',options([['review','เลือกการดำเนินการ'],['score','เพิ่มคะแนน'],['component','สร้างรายการรอคะแนน'],['edit','แก้รายการเดิม']],r.kind),v=>{r.kind=v;if(v==='component')r.score='';render();}));
       if(r.kind==='edit')grid.append(field('รายการเดิม',options([['','เลือกรายการ'],...items.map(x=>[x.id,x.name])],r.itemId),v=>{r.itemId=v;const x=items.find(x=>String(x.id)===v);if(x){r.name=x.name;r.category=x.type;if(r.maxScore==='')r.maxScore=x.maxScore;if(r.weight==='')r.weight=x.weight;}render();}));
       grid.append(field('ชื่อรายการ',textInput(r.name),v=>update('name',v)),field('หมวด',options([['assignment','คะแนนเก็บ'],['midterm','กลางภาค'],['final','ปลายภาค']],r.category),v=>update('category',v)),field('คะแนนที่ได้ (เว้นว่างได้เมื่อรอผล)',textInput(r.score,'number'),v=>update('score',v)),field('คะแนนเต็ม',textInput(r.maxScore,'number'),v=>update('maxScore',v)),field('น้ำหนัก (%)',textInput(r.weight,'number'),v=>update('weight',v)));
       if(r.courseQuery&&r.confidence<1)card.append(el('small','ตรวจชื่อวิชาที่จับคู่จาก “'+r.courseQuery+'” ก่อนบันทึก','assistant-match'));
     }
     card.append(grid,el('p','','assistant-row-error'));preview.append(card);
   });
   if(proposal.rows.some(r=>r.kind!=='course'&&(r.maxScore===''||r.weight===''))){
     const reply=el('div',null,'assistant-row');reply.append(el('strong','ขอข้อมูลเพิ่ม'),el('p','ระบุคะแนนเต็มและน้ำหนักที่ขาด หรือแก้ไขในรายการด้านบน'));
     const answer=textInput('');answer.placeholder='เช่น คะแนนเต็ม 30 น้ำหนัก 20%';answer.setAttribute('aria-label','ตอบคำถามข้อมูลคะแนน');
     reply.append(answer,button('ใช้คำตอบ',()=>{const result=clarifySmartRows(proposal.rows,answer.value);if(result.ok)render();else status.textContent=result.message;}));
     preview.append(reply);
   }
   if(proposal.issues.length)preview.append(button('รับทราบข้อความที่ระบบอ่านไม่ได้ และตรวจเฉพาะรายการด้านบน',()=>{proposal.issues=[];render();}));
   $('assistant-discard').hidden=false;validation();
 }
 function analyze(){
   const c=current();if(!c.owner||c.hidden)return;
   if(!input.value.trim()){status.textContent='พิมพ์คำสั่งก่อน';input.focus();return;}
   context={...c,text:input.value};
   proposal=ruleBasedProvider.parse(input.value,{subjects:c.subjects,courseId:scope.value||null});
   render();
   if(proposal.rows.length)preview.scrollIntoView({block:'nearest',behavior:'instant'});
 }
 $('assistant-analyze').onclick=analyze;
 input.addEventListener('input',()=>{if(proposal){reset();status.textContent='ข้อความเปลี่ยนแล้ว กดตรวจคำสั่งอีกครั้ง';}clearTimeout(timer);timer=setTimeout(()=>{const term=input.value.trim().split(/\s+/).at(-1)?.toLowerCase();const matches=term&&term.length>=2?host.subjects().filter(s=>s.name.toLowerCase().includes(term)).slice(0,3):[];const target=$('assistant-suggestions');target.replaceChildren();for(const s of matches)target.append(button(s.name,()=>{scope.value=String(s.id);target.replaceChildren();input.focus();},'text-link'));},180);});
 scope.addEventListener('change',()=>{if(proposal){reset();status.textContent='เลือกบริบทแล้ว กดตรวจคำสั่งอีกครั้ง';}});
 $('assistant-discard').onclick=()=>{reset();input.focus();};
 submit.onclick=()=>{
   if(!proposal||submit.disabled)return;
   const result=host.commit(proposal.rows,context);
   if(!result.ok){status.textContent=result.message;return;}
   undo=result.undo;input.value='';reset();refresh();status.textContent=result.message;
 };
 $('assistant-undo').onclick=()=>{if(!undo)return;const result=host.undo(undo);status.textContent=result.message;if(result.ok){undo=null;refresh();}};
 $('assistant-clear').onclick=()=>host.clearHistory(()=>{undo=null;refresh();status.textContent='ล้างประวัติแล้ว';});
 root.querySelectorAll('[data-assistant-example]').forEach(b=>b.onclick=()=>{input.value=b.dataset.assistantExample;reset();input.focus();});
 return {refresh,refreshIfOwnerChanged(){if(owner!==host.owner())refresh();},seed(text='',id=''){refresh();reset();input.value=text;scope.value=String(id||'');input.focus();}};
}
