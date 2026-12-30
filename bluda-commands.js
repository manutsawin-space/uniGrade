import {nativePages} from './bluda-pages.js';

const reportPattern=/^(?:ช่วย|ขอ|อยาก|ต้องการ|เปิดหน้า|เปิด|ส่ง|please\s*)*(?:รายงาน(?:ปัญหา|บั๊ก|บัค)|แจ้ง(?:ปัญหา|บั๊ก|บัค)|ส่งฟีดแบ็ก|report (?:a )?(?:bug|issue)|feedback)(?:ของ)?(?:แอป|แอพ|ระบบ| UniGrade)?[\s:：-]*/i;
export function commandIntent(raw){
 const text=raw.trim();
 const clean=text.replace(/^(?:ช่วย|กรุณา)\s*/,'').replace(/(?:ให้หน่อย|ครับ|ค่ะ|หน่อย|ที|เลย)$/,'').trim();
 const theme=clean.match(/^(?:เปลี่ยน|ตั้ง|ใช้|เปิด)(?:ธีม|โหมด)\s*(มืด|สว่าง|ตามระบบ|dark|light|system)$/i);
 if(theme)return {kind:'effect',action:{op:'theme',values:{choice:({'มืด':'dark','สว่าง':'light','ตามระบบ':'system'})[theme[1]]||theme[1].toLowerCase()}}};
 if(/^(?:ดาวน์โหลด|ส่งออก|สร้าง|ทำ|ขอ)\s*(?:ไฟล์)?\s*(?:สำรองข้อมูล|backup|json)$/i.test(clean))return {kind:'effect',action:{op:'exportData',values:{format:'backup'}}};
 if(/^(?:ดาวน์โหลด|ส่งออก)\s*(?:ไฟล์)?\s*(?:ปฏิทิน|ics)$/i.test(clean))return {kind:'effect',action:{op:'exportData',values:{format:'calendar'}}};
 if(/^(?:ดาวน์โหลด|ส่งออก|สร้าง)\s*(?:รายงาน)?\s*(?:ผลการเรียน)?\s*(?:ไฟล์)?\s*pdf$/i.test(clean))return {kind:'effect',action:{op:'exportData',values:{format:'pdf'}}};
 if(/^(?:อัปเดต|ซิงก์|sync)\s*(?:ผลการเรียน|เกรด|ปฏิทิน)?\s*(?:จาก)?\s*reg$/i.test(clean))return {kind:'effect',action:{op:'syncReg',values:{mode:/ปฏิทิน/.test(clean)?'calendar':'grades'}}};
 if(reportPattern.test(text))return {kind:'report',detail:text.replace(reportPattern,'').trim()};
 if(/^(?:ดู|แสดง|เปิด|ขอดู)?(?:เมนูคำสั่ง|คำสั่ง(?:ทั้งหมด|ที่ใช้ได้)?|ทำอะไรได้บ้าง|ช่วยอะไรได้บ้าง|\/help|commands|help)[?？!\s]*$/i.test(text))return {kind:'commands'};
 if(/^(?:ช่วย|ขอ)?(?:ย้อนกลับ|ยกเลิกการแก้ไข|undo)(?:ล่าสุด|ชุดล่าสุด|ให้หน่อย)?$/i.test(text))return {kind:'undo'};
 const destination=text.replace(/^(?:ช่วย|กรุณา)?(?:เปิด|ไปที่|พาไป|เข้า)(?:หน้าต่าง|หน้า|เมนู)?\s*/,'').replace(/(?:ให้หน่อย|ครับ|ค่ะ|หน่อย|ที)$/,'').trim();
 if(destination!==text){
   const aliases={'ตั้งค่าแอป':'settings','หลัก':'dashboard','หน้าหลัก':'dashboard','แดชบอร์ด':'dashboard','เกรด':'dashboard','ตารางสอบ':'calendar','เป้าหมายเกรด':'targets','เปลี่ยนธีม':'theme','สำรองข้อมูล':'backup','ส่งออก PDF':'pdf','ประวัติแผน':'coachHistory','บัญชี':'account','เชื่อมต่อทะเบียน':'reg','ตั้งค่าการซิงก์':'account'};
   const id=Object.keys(nativePages).find(k=>nativePages[k].toLowerCase()===destination.toLowerCase())||(Object.hasOwn(aliases,destination)?aliases[destination]:null);
   if(id)return {kind:'open',id};
 }
 const compact=text.replace(/\s/g,'');
 const bulk=/(?:ทุก|ทั้งหมด|ทั้งเทอม|ยกเทอม|หลาย|ทั้งหมดทุก)(?:ราย)?วิชา|(?:ราย)?วิชา(?:ออก)?(?:ทั้งหมด|ทุก|ทั้งเทอม|ยกเทอม|หลาย|ให้หมด|หมด)|(?:all|multiple)(?:subjects?|courses?)/i;
 if(/^(?:ช่วย|กรุณา|ขอ|อยาก|ต้องการ|please)*(?:ลบ|ล้าง|เคลียร์|เอาออก|delete|remove|clear)(?:ทุก|ทั้งหมด|ทั้งเทอม|หลาย|รายวิชา|วิชา|all|multiple)/i.test(compact)&&bulk.test(compact)){
   if(/ยกเว้น|เว้นแต่|เฉพาะ|ไม่ลบ|บาง|หลาย|except|only|multiple/i.test(compact))return {kind:'bulk',scope:'choose'};
   return {kind:'bulk',scope:/ทุกเทอม|ทุกภาค|ทุกปี|allterms|allsemesters/i.test(compact)?'all':/เทอมนี้|เทอมปัจจุบัน|ภาคนี้|thisterm/i.test(compact)?'current':''};
 }
 const singleDel=clean.match(/^(?:ลบ|เอาออก|delete|remove)\s*(?:รายวิชา|วิชา|course|subject)\s+(.+)$/i);
 if(singleDel){
   const query=singleDel[1].replace(/\s*(?:ออก|ทิ้ง|จากเทอมนี้|ในเทอมนี้)$/,'').trim();
   if(query&&!/(?:คะแนน|งาน|โน้ต|กำหนดการ|เกรด|ทุก|ทั้งหมด|ทั้งเทอม|หลาย|all|multiple)/i.test(query)&&!/(?:ไม่ต้อง|ห้าม|อย่า|ไม่ควร)/.test(text)){
     return {kind:'deleteCourse',query};
   }
 }
 return null;
}

export function prepareRemoval(ctx,selected){
 const next=JSON.parse(ctx.signature),removed=[];
 for(const t of next.terms){
   t.subjects=t.subjects.filter(s=>{
     if(!selected.has(t.id+'/'+s.id))return true;
     removed.push({term:t.name,name:s.name,code:s.regCode,items:s.categories?.reduce((n,cat)=>n+cat.items.length,0)||0});
     if(t.forecastGrades)delete t.forecastGrades[s.id];
     return false;
   });
 }
 if(!removed.length||removed.length!==selected.size)throw Error('กรุณาเลือกวิชาที่มีอยู่ในรายการ');
 const count=removed.length;
 return {next,count,removed,summary:'ลบ '+count+' วิชา จาก '+[...new Set(removed.map(x=>x.term))].join(', ')};
}

const node=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e;};
export function createCommands({context,choices,exit,respond,host,saved,undoLast,scroll}){
 function report(detail=''){
   const field=node('textarea');field.rows=4;field.maxLength=800;field.value=detail.slice(0,800);
   field.placeholder='เช่น เปิดปฏิทินแล้ววันสอบไม่แสดง';
   const label=node('label','อธิบายปัญหาที่พบ');label.className='bluda-report-label';label.append(field);field.autocomplete='off';
   const bar=choices('ตรวจข้อความก่อนเปิด GitHub Issues ข้อความจะปรากฏต่อสาธารณะเมื่อคุณกดส่งที่ GitHub โปรดลบข้อมูลส่วนตัวออกก่อน',[
     ['เปิดร่างใน GitHub',()=>{
       const body=field.value.trim();
       const url=new URL('https://github.com/manutsawin-space/uniGrade/issues/new');
       url.searchParams.set('title','[UniGrade] '+(body.split('\n')[0]?.slice(0,80)||'รายงานปัญหา'));
       if(body)url.searchParams.set('body',body);
       window.open(url.href,'_blank','noopener,noreferrer');
       respond('ตรวจรายละเอียดและกดส่งใน GitHub ได้เลย บลูด้ายังไม่ได้ส่งรายงาน');
     }],['ยกเลิก',exit]
   ],{title:'รายงานปัญหาแอป',state:'รอตรวจสอบ'});
   bar.before(label);field.focus({preventScroll:true});scroll();
 }
 function bulk(scope=''){
   const c=context(), terms=JSON.parse(c.signature).terms;
   const rows=terms.flatMap(t=>t.subjects.map(s=>({key:t.id+'/'+s.id,t,s})));
   if(!rows.length){respond('ไม่มีรายวิชาให้ลบ');return;}
   const current=rows.filter(x=>x.t.id===c.termId);
   if(!scope){
     choices('เลือกขอบเขตก่อน ยังไม่มีการลบข้อมูล',[
       ...(current.length?[['เทอมนี้ ('+current.length+')',()=>bulk('current')]]:[]),
       ['ทุกเทอม ('+rows.length+')',()=>bulk('all')],['เลือกเอง',()=>bulk('choose')],['ยกเลิก',exit]
     ],{title:'ต้องการลบวิชาในเทอมไหน?'});return;
   }
   const selected=new Set((scope==='all'?rows:scope==='current'?current:[]).map(r=>r.key));
   if(scope==='current'&&!selected.size){respond('เทอมนี้ไม่มีวิชาให้ลบ');return;}
   const list=node('div');list.className='bluda-selection';
   const count=node('strong');
   const summarize=()=>{count.textContent='เลือก '+selected.size+' วิชา';};
   const selectable=scope==='choose';
   const bar=choices('คะแนน งาน วันสอบ และเกรดจำลองของวิชาที่เลือกจะถูกลบ เทอมและปฏิทิน REG จะยังอยู่ สามารถย้อนกลับชุดล่าสุดได้',[
     [selectable?'ตรวจรายการ':'ยืนยันลบ '+selected.size+' วิชา',()=>{
       if(selectable){review(c,selected);return;}
       commit(c,prepareRemoval(c,selected));
     }],...(selectable?[]:[['เลือกเอง',()=>bulk('choose')]]),['ยกเลิก',exit]
   ],{title:selectable?'เลือกรายวิชา':scope==='all'?'ลบวิชาทุกเทอม':'ลบวิชาใน '+c.termName,state:selectable?'เลือกได้หลายวิชา':'รอยืนยัน',danger:!selectable});
   const first=bar.querySelector('button');
   for(const {key,t,s} of rows){
     if(!selectable&&!selected.has(key))continue;
     const row=node(selectable?'label':'div');
     if(selectable){
       const box=node('input');box.type='checkbox';
       box.onchange=()=>{if(box.checked)selected.add(key);else selected.delete(key);summarize();first.disabled=!selected.size;};row.append(box);
     }
     row.append(node('span',t.name+' · '+[s.regCode,s.name].filter(Boolean).join(' ')));list.append(row);
   }
   summarize();first.disabled=!selected.size;bar.before(count,list);scroll();
 }
 function review(c,selected){
   const prepared=prepareRemoval(c,selected);
   const list=node('div');list.className='bluda-selection';
   for(const r of prepared.removed)list.append(node('div',r.term+' · '+r.name+' · '+r.items+' รายการ'));
   const bar=choices('ลบพร้อมคะแนน งาน วันสอบ และเกรดจำลองของวิชาต่อไปนี้',[
     ['ยืนยันลบ '+prepared.count+' วิชา',()=>commit(c,prepared)],['ยกเลิก',exit]
   ],{title:prepared.summary,state:'รอยืนยัน',danger:true});
   bar.before(list);scroll();
 }
 function commit(c,prepared){
   const result=host.apply(prepared,c);
   if(result.ok)saved(result.undo);
   respond(result.message);
 }
 function menu(){
   const groups=[['การเรียน','dashboard subjects targets calendar analytics createCourse terms addTerm renameTerm deleteTerm coach coachHistory'],
    ['รายวิชา','subject editSubject grade note score'],['บัญชีและตั้งค่า','settings profile photo theme privacy pin nav account reg sync conflict install'],
    ['ไฟล์และข้อมูล','importGrades csv pdf share calendarExport backup restore recovery draft data'],['ช่วยเหลือ','guide help finder']];
   const bar=choices('เลือกหมวดเพื่อดูคำสั่ง หรือพิมพ์คำสั่ง เช่น “ลบวิชา ฟิสิกส์”, “ลบทุกวิชา” หรือ “แจ้งปัญหาแอป”',[
     ...groups.map(([label,ids])=>[label,()=>choices('เลือกสิ่งที่ต้องการทำ',[
       ...ids.split(' ').map(id=>[nativePages[id],()=>open(id)]),['กลับ',menu]
     ],{title:label,neutral:true})]),['ลบหลายวิชา',()=>bulk()],['รายงานปัญหา',()=>report()],['ยกเลิก',exit]
   ],{title:'คำสั่งบลูด้า',neutral:true});
   bar.closest('.bluda-card')?.classList.add('is-neutral');
 }
 function open(id,course){
   const c=context();
   if(!course&&['subject','editSubject','grade','note','score'].includes(id)){
     choices(c.subjects.length?'เลือกวิชาในเทอมนี้':'เทอมนี้ยังไม่มีวิชา',[...c.subjects.map(s=>[s.name,()=>open(id,s)]),['กลับ',menu]],{title:nativePages[id]});return;
   }
   choices('เปิด '+nativePages[id]+(course?' · '+course.name:''),[['ยืนยันเปิด',()=>{
     if(!host.navigate({id,courseId:course?.id},c.owner,c.termId))respond('เปิดไม่ได้ในสถานะปัจจุบัน');
   }],['ยกเลิก',exit]],{title:'เปิดเครื่องมือ',state:'รอยืนยัน'});
 }
 function deleteSingle(query){
   const c=context(),terms=JSON.parse(c.signature).terms,q=query.trim().toLowerCase();
   const allRows=terms.flatMap(t=>t.subjects.map(s=>({key:t.id+'/'+s.id,t,s})));
   const matchFn=({s})=>[s.name,s.regCode].some(v=>v&&v.toLowerCase().includes(q));
   const curMatches=allRows.filter(x=>x.t.id===c.termId&&matchFn(x));
   const matches=curMatches.length?curMatches:allRows.filter(matchFn);
   if(!matches.length){respond('ไม่พบรายวิชาที่ตรงกับ “'+query+'”');return;}
   if(matches.length===1){
     const target=matches[0],selected=new Set([target.key]);
     const prepared=prepareRemoval(c,selected);
     choices('ลบวิชา '+[target.s.regCode,target.s.name].filter(Boolean).join(' ')+' ('+target.t.name+') พร้อมคะแนน งาน วันสอบ และเกรดจำลองทั้งหมด สามารถย้อนกลับชุดล่าสุดได้',[
       ['ยืนยันลบวิชา',()=>commit(c,prepared)],['ยกเลิก',exit]
     ],{title:'ลบรายวิชา',state:'รอยืนยัน',danger:true});
     return;
   }
   choices('พบหลายวิชาที่ตรงกับ “'+query+'” เลือกวิชาที่ต้องการลบ',[
     ...matches.map(m=>[m.t.name+' · '+[m.s.regCode,m.s.name].filter(Boolean).join(' '),()=>review(c,new Set([m.key]))]),
     ['ยกเลิก',exit]
   ],{title:'เลือกรายวิชาที่จะลบ',state:'เลือก 1 วิชา',danger:true});
 }
 function handle(intent){
   if(!intent)return false;
   if(intent.kind==='report')report(intent.detail);
   else if(intent.kind==='open')open(intent.id);
   else if(intent.kind==='bulk')bulk(intent.scope);
   else if(intent.kind==='deleteCourse')deleteSingle(intent.query);
   else if(intent.kind==='undo')choices('คืนข้อมูลก่อนการบันทึกล่าสุดของบลูด้า',[['ยืนยันย้อนกลับ',undoLast],['ยกเลิก',exit]],{title:'ย้อนกลับ',state:'รอยืนยัน'});
   else menu();
   return true;
 }
 return {handle};
}

