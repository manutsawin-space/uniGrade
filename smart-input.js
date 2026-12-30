// Deterministic provider contract: parse(text, {subjects, courseId}) -> {rows, issues}.
// An optional future provider must return this same untrusted proposal shape.
export const normalize = value => String(value ?? '').normalize('NFKC').replace(/\u0e4d\u0e32/g,'\u0e33').replace(/[๐-๙]/g,c=>String(c.charCodeAt(0)-0xe50)).replace(/[–−]/g,'-').replace(/\s+/g,' ').trim();
const key = value => normalize(value).toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const words = value => normalize(value).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const acronym = value => words(value).map(w=>w[0]).join('');
const synonyms = [
 ['midterm','สอบกลางภาค','กลางภาค','กลาง ภาค','กลางพาค','midterm','mid term','midtrm','mid'],
 ['final','สอบปลายภาค','ปลายภาค','ปลาย ภาค','final','final exam'],
 ['assignment','การบ้าน','งาน','assignment','homework','hw','แล็บ','แลบ','แล็ป','lab','quiz','ควิซ','สอบย่อย','project','โปรเจกต์','attendance','เข้าเรียน']
];
const tags = synonyms.flatMap(([type,...names])=>names.map(name=>({name,type}))).sort((a,b)=>b.name.length-a.name.length);
const esc = s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const pattern = tags.map(t=>esc(t.name).replace(/ /g,'\\s*')).join('|');
const num = '-?(?:\\d+(?:\\.\\d+)?|\\.\\d+)';
const labelRE = new RegExp('('+pattern+')\\s*(?:ได้|คะแนน|เป็น|score|of|:|=)?\\s*('+num+')(?:\\s*(?:/|เต็ม|out\\s+of)\\s*('+num+'))?\\s*(%)?(?:\\s*(?:น้ำหนัก|weight)\\s*[:=]?\\s*('+num+')\\s*%?)?','giu');
const distance = (a,b) => {let row=Array.from({length:b.length+1},(_,i)=>i);for(let i=0;i<a.length;i++){let next=[i+1];for(let j=0;j<b.length;j++)next.push(Math.min(next[j]+1,row[j+1]+1,row[j]+(a[i]!==b[j])));row=next;}return row[b.length];};
export function matchCourse(query,subjects) {
 const q=key(query);if(!q)return {candidates:[],confidence:0};
 const ranked=subjects.map(s=>{const k=key(s.name), code=key(s.regCode);let score=q===k||q===code?1:q.length>=2&&q===acronym(s.name)?.toLowerCase()?.replace(/\W/g,'')?.toLowerCase()? .96: q.length>=4&&k.includes(q)? .9: q.length>=4?1-distance(q,k)/Math.max(q.length,k.length):0;return {id:s.id,score};}).filter(s=>s.score>=.72).sort((a,b)=>b.score-a.score);
 const best=ranked[0];if(!best)return {candidates:[],confidence:0};
 const candidates=ranked.filter(s=>best.score-s.score<.09);
 return {id:candidates.length===1?best.id:null,candidates:candidates.map(s=>s.id),confidence:best.score};
}
const categorize = label => tags.find(t=>key(t.name)===key(label))?.type || 'assignment';
const categoryName = type => ({midterm:'สอบกลางภาค',final:'สอบปลายภาค',assignment:'คะแนนเก็บ'})[type];
const sameLabel = (label,item,cat) => key(label)===key(item.name) || (categorize(label)!=='assignment' && categorize(label)===cat.type && cat.items.length===1);
const stripWords = s=>s.replace(/^(?:เพิ่มวิชา|เพิ่มรายวิชา|add\s+(?:a\s+)?course|วิชา|course|แก้(?:ไข)?คะแนน|แก้(?:ไข)?|update|edit|set|บันทึก|เพิ่มคะแนน)\s*/iu,'').replace(/\s*(?:ได้|คะแนน|score|got|เป็น)\s*$/iu,'').trim();
const isNumber = value => value!=='' && value!=null && Number.isFinite(Number(value));
export function parseSmartInput(text,{subjects=[],courseId=null}={}) {
 const rows=[], issues=[], virtual=subjects.slice(); let context=courseId, criteriaMode=false;
 const source=String(text??'');
 if(source.length>4000)return {rows:[],issues:['ข้อความยาวเกิน 4,000 ตัวอักษร']};
 const lines=source.split(/\n|;|；/).map(normalize).filter(Boolean);
 if(lines.length>30)return {rows:[],issues:['ส่งได้ไม่เกิน 30 บรรทัดต่อครั้ง']};
 for(const rawLine of lines){
   const header=/^(?:เกณฑ์คะแนน|สัดส่วนคะแนน|grading scheme|weight breakdown)\s*[:=]?\s*/iu;
   if(header.test(rawLine))criteriaMode=true;
   const line=rawLine.replace(header,'').replace(/^ช่วย(?:หน่อย)?\s*/u,'').replace(/\s*(?:หน่อย(?:ครับ|ค่ะ)?|นะครับ|นะคะ|ครับ|ค่ะ|คะ)$/u,'').trim();if(!line)continue;
   const creation=/^(?:เพิ่ม\s*(?:ราย)?วิชา|add\s+(?:a\s+)?course)\s*/iu.test(line);
   const edit=/^(?:แก้(?:ไข)?(?:คะแนน)?|update|edit|set)\s*/iu.test(line);
   const matches=[...line.matchAll(labelRE)];
   let courseMatch={id:context,confidence:context?1:0,candidates:[]}, courseName='';
   if(creation){
     const tail=stripWords(line);
     const credit=new RegExp('('+num+')\\s*(?:หน่วย\\s*(?:กิต|กิด)|นก\\.?|credits?|cr\\.?)','iu').exec(tail);
     const first=matches[0]?.index??line.length;
     courseName=tail.slice(0,credit?.index??(first-(line.length-tail.length))).trim();
     if(!courseName&&!credit&&!matches.length)courseName=tail;
     const id='new:'+rows.length;
     rows.push({kind:'course',id,name:courseName,credits:credit?Number(credit[1]):'',regCode:'',confidence:credit&&courseName?1:0});
     virtual.push({id,name:courseName,categories:[]});context=id;courseMatch={id,confidence:1,candidates:[]};
     if(credit&&matches.length===0&&tail.slice(credit.index+credit[0].length).trim())issues.push('มีข้อความต่อท้ายหน่วยกิตที่ยังไม่เข้าใจ: '+line);
   }else if(matches.length){
     const prefix=stripWords(line.slice(0,matches[0].index));
     if(prefix){courseName=prefix;courseMatch=matchCourse(prefix,virtual);}
     if(courseMatch.id)context=courseMatch.id;
   }else{
     // An edit may place the component before the course: แก้คะแนนกลางภาค OOP เป็น 26.
     const reversed=new RegExp('^(?:แก้(?:ไข)?(?:คะแนน)?|update|edit|set)\\s*('+pattern+')\\s+(.+?)\\s*(?:เป็น|to|=)\\s*('+num+')$','iu').exec(line);
     if(reversed){courseMatch=matchCourse(reversed[2],virtual);matches.push(Object.assign([line,reversed[1],reversed[3],undefined,undefined],{index:0}));}
     else {
       // A named assessment can be created before any result is available.
       // The optional max/weight remain unknown, never interpreted as earned points.
       const pending = new RegExp('^(.*?)\\s*('+pattern+')\\s*(?:(?:ยังไม่(?:มี|ได้|ทราบ)(?:คะแนน)?|รอ(?:คะแนน|ผล)|pending|not graded)\\s*)?(?:(?:คะแนนเต็ม|เต็ม|max)\\s*('+num+')\\s*)?(?:(?:น้ำหนัก|weight)\\s*('+num+')\\s*%?)?$','iu').exec(line);
       if(!pending){issues.push('ยังไม่เข้าใจ: '+line);continue;}
       courseName=stripWords(pending[1]);if(courseName)courseMatch=matchCourse(courseName,virtual);
       const type=categorize(pending[2]);
       rows.push({kind:'component',courseId:courseMatch.id??'',courseQuery:courseName,courseCandidates:courseMatch.candidates,itemId:'',name:pending[2],category:type,score:'',maxScore:pending[3]===undefined?'':Number(pending[3]),weight:pending[4]===undefined?'':Number(pending[4]),confidence:courseMatch.confidence});
       if(courseMatch.id)context=courseMatch.id;
       continue;
     }
   }
   for(const [mi,m] of matches.entries()){
     if(mi>0){
       const prev=matches[mi-1], gap=line.slice(prev.index+prev[0].length,m.index).replace(/^[\s,，&+]+|[\s,，&+]+$/g,'').trim();
       if(gap && !/^(?:และ|and)$/iu.test(gap)){
         const possible=stripWords(gap.replace(/^(?:และ|and)\s+/iu,''));
         courseMatch=matchCourse(possible,virtual);courseName=possible;
         if(courseMatch.id)context=courseMatch.id;
         else issues.push('ไม่แน่ใจว่าส่วนนี้หมายถึงวิชาใด: '+gap);
       }
     }
     const label=m[1], type=categorize(label), subject=virtual.find(s=>String(s.id)===String(courseMatch.id));
     const candidates=(subject?.categories||[]).flatMap(c=>c.items.filter(i=>sameLabel(label,i,c)).map(i=>({item:i,category:c})));
     const existing=candidates.length===1?candidates[0]:null;
     const weightOnly=(creation||criteriaMode) && !m[3] || !!m[4];
     const kind=edit?'edit':weightOnly?'component':existing?'review':'score';
     rows.push({kind,courseId:courseMatch.id??'',courseQuery:courseName,courseCandidates:courseMatch.candidates,
       itemId:existing?.item.id??'',itemCandidates:candidates.map(x=>x.item.id),name:existing?.item.name||label,
       category:type, score:weightOnly?'':Number(m[2]),maxScore:weightOnly?'':m[3]!==undefined?Number(m[3]):existing?.item.maxScore??'',
       weight:weightOnly?Number(m[2]):m[5]!==undefined?Number(m[5]):existing?.item.weight??'',confidence:courseMatch.confidence,needsChoice: candidates.length>1||(!edit&&!!existing&&!weightOnly)});
   }
   if(matches.length&&!creation){
     const extra=line.slice(matches.at(-1).index+matches.at(-1)[0].length).trim();
     if(extra&&!/^[,.!?]+$/.test(extra))issues.push('ตรวจข้อความท้ายคำสั่ง: '+extra);
   }
 }
 if(!rows.length&&!issues.length)issues.push('พิมพ์คำสั่งก่อน');
 if(rows.length>50)return {rows:[],issues:['รองรับไม่เกิน 50 รายการต่อครั้ง']};
 return {rows,issues};
}
export const ruleBasedProvider = {parse:parseSmartInput};
export function validateSmartRows(rows,subjects){
 const errors=[], working=subjects.map(s=>({id:s.id,name:s.name,regCode:s.regCode,quickMode:s.quickMode,categories:(s.categories||[]).map(c=>({...c,items:c.items.map(i=>({...i}))}))}));
 const fail=(i,msg)=>errors.push({row:i,message:msg});
 if(!Array.isArray(rows)||!rows.length||rows.length>50)return [{row:-1,message:'จำนวนรายการไม่ถูกต้อง'}];
 const signature=new Set();
 for(let i=0;i<rows.length;i++){
   const r=rows[i];
   if(r.kind==='course'){
     if(!normalize(r.name)||r.name.length>120)fail(i,'ระบุชื่อวิชา');
     if(!isNumber(r.credits)||Number(r.credits)<0||Number(r.credits)>20)fail(i,'หน่วยกิตต้องอยู่ระหว่าง 0–20');
     if(r.regCode&&!/^\d{6,12}$/.test(r.regCode))fail(i,'รหัสวิชาต้องมี 6–12 หลัก');
     if(working.some(s=>key(s.name)===key(r.name)||(r.regCode&&s.regCode===r.regCode)))fail(i,'พบรายวิชาซ้ำในเทอม');
     if(working.length>=500)fail(i,'จำนวนวิชาเกิน 500');
     working.push({id:r.id,name:r.name,regCode:r.regCode,categories:[]});continue;
   }
   if(!['score','component','edit'].includes(r.kind)){fail(i,'เลือกเพิ่มรายการหรือแก้คะแนนเดิม');continue;}
   const s=working.find(s=>String(s.id)===String(r.courseId));
   if(!s){fail(i,'เลือกรายวิชา');continue;}
   if(s.quickMode){fail(i,'วิชานี้ใช้เกรดรวบยอด กรุณาแก้รูปแบบการประเมินในหน้าวิชาก่อน');continue;}
   if(!normalize(r.name)||r.name.length>120)fail(i,'ระบุชื่อรายการคะแนน');
   if(!isNumber(r.maxScore)||Number(r.maxScore)<.01||Number(r.maxScore)>100000)fail(i,'ระบุคะแนนเต็ม 0.01–100,000');
   if(r.score!==''&&(!isNumber(r.score)||Number(r.score)<0||Number(r.score)>Number(r.maxScore)))fail(i,'คะแนนต้องไม่ติดลบหรือเกินคะแนนเต็ม');
   if(!isNumber(r.weight)||Number(r.weight)<0||Number(r.weight)>100)fail(i,'ระบุน้ำหนัก 0–100%');
   if(!['assignment','midterm','final'].includes(r.category))fail(i,'เลือกหมวดคะแนน');
   const all=s.categories.flatMap(c=>c.items);
   const old=all.find(x=>String(x.id)===String(r.itemId));
   if(r.kind==='edit'&&!old)fail(i,'เลือกรายการเดิมที่ต้องการแก้');
   const sig=String(s.id)+'|'+(r.kind==='edit'?String(r.itemId):key(r.name));
   if(signature.has(sig))fail(i,'คำสั่งซ้ำในชุดนี้'); signature.add(sig);
   if(r.kind!=='edit'&&all.some(x=>key(x.name)===key(r.name)))fail(i,'ชื่อรายการคะแนนซ้ำ เลือกแก้รายการเดิมหรือเปลี่ยนชื่อ');
   if(r.kind==='edit'&&old&&all.some(x=>x!==old&&key(x.name)===key(r.name)))fail(i,'ชื่อรายการคะแนนซ้ำ');
   if(old&&r.kind==='edit'){old.weight=Number(r.weight);old.name=r.name;}
   else {let cat=s.categories.find(c=>c.type===r.category);if(!cat){cat={type:r.category,name:categoryName(r.category),items:[]};s.categories.push(cat);}if(cat.items.length>=100)fail(i,'หมวดคะแนนเต็ม');cat.items.push({name:r.name,weight:Number(r.weight)});}
   if(s.categories.flatMap(c=>c.items).reduce((a,x)=>a+(Number(x.weight)||0),0)>100.001)fail(i,'น้ำหนักคะแนนรวมเกิน 100%');
 }
 return errors;
}
// History is deliberately bounded; no raw input is sent to a parsing service.
export function normalizeAssistantHistory(value){
 return Array.isArray(value)?value.slice(-30).filter(x=>x&&typeof x==='object'&&typeof x.text==='string'&&typeof x.reply==='string').map(x=>{
   const messages=[];let budget=8000;
   if(Array.isArray(x.messages))for(const m of x.messages.slice(-30).reverse()){
     if(!m||!['user','assistant'].includes(m.role)||typeof m.text!=='string'||budget<=0)continue;
     const text=m.text.slice(0,Math.min(budget,m.role==='user'?4000:800));budget-=text.length;messages.unshift({role:m.role,text});
   }
   return {text:x.text.slice(0,4000),reply:x.reply.slice(0,800),at:Number.isFinite(x.at)?x.at:0,...(messages.length?{messages}:{})};
 }): [];
}
export const NAV_PAGES=['dashboard','subjects','assistant','targets','analytics','calendar','settings'];
export const DEFAULT_NAV=['dashboard','subjects','targets','analytics','calendar'];
export function normalizeNav(value){const valid=Array.isArray(value)?[...new Set(value.filter(x=>NAV_PAGES.includes(x)))].slice(0,5):[];return valid.length>=2?valid:[...DEFAULT_NAV];}

// Apply proposals to an isolated copy. The host supplies existing ID creation,
// course normalization and weight accounting; no GPA calculation is duplicated.
export function buildSmartChanges(rows,term,{generateId,newCourseCategories,normalizeSubject,scoreProgress}){
 const errors=validateSmartRows(rows,term.subjects);
 if(errors.length)throw new Error(errors[0].message);
 const next=JSON.parse(JSON.stringify(term.subjects)), ids=new Map();
 for(const r of rows){
   if(r.kind==='course'){
     const s=normalizeSubject({id:generateId(),name:r.name,credits:Number(r.credits),regCode:r.regCode||'',categories:newCourseCategories(),quickMode:false});
     ids.set(r.id,s.id);next.push(s);continue;
   }
   const s=next.find(s=>String(s.id)===String(ids.get(r.courseId)??r.courseId));
   const origin=s.categories.find(c=>c.items.some(i=>String(i.id)===String(r.itemId)));
   const old=r.kind==='edit'?origin?.items.find(i=>String(i.id)===String(r.itemId)):null;
   let cat=old&&origin.type===r.category?origin:s.categories.find(c=>c.type===r.category);
   if(!cat){cat={id:generateId(),type:r.category,name:categoryName(r.category),items:[]};s.categories.push(cat);}
   if((!old||origin!==cat)&&cat.items.length>=100)throw new Error('หมวดคะแนนเต็ม');
   if(scoreProgress(s,old).allocated+Number(r.weight)>100.001)throw new Error('น้ำหนักคะแนนรวมเกิน 100%');
   const entry={...old,id:old?.id??generateId(),name:r.name.trim(),score:r.score===''?'':Number(r.score),maxScore:Number(r.maxScore),weight:Number(r.weight),locked:old?.locked??true,deadline:old?.deadline??''};
   if(old&&origin===cat)Object.assign(old,entry);
   else {if(old)origin.items=origin.items.filter(i=>i!==old);cat.items.push(entry);}
 }
 return next;
}

export function clarifySmartRows(rows,text){
 const needed=rows.filter(r=>r.kind!=='course'&&(r.maxScore===''||r.weight===''));
 if(needed.length!==1)return {ok:false,message:'เลือกรายการที่ต้องการแก้ในฟอร์มด้านบนก่อน'};
 const row=needed[0], t=normalize(text);
 const full=new RegExp('(?:คะแนนเต็ม|เต็ม|max(?:imum)?|out of)\\s*[:=]?\\s*('+num+')','iu').exec(t);
 const weight=new RegExp('(?:น้ำหนัก|weight)\\s*[:=]?\\s*('+num+')\\s*%?','iu').exec(t);
 if(!full&&!weight)return {ok:false,message:'ตอบเช่น คะแนนเต็ม 30 น้ำหนัก 20%'};
 if(full)row.maxScore=Number(full[1]);if(weight)row.weight=Number(weight[1]);
 return {ok:true};
}

// Explicitly requested placeholder settings for new score rows with no result.
// These follow the native grade form's schema; never default a scored/edit row.
export function configurePendingDefaults(rows){
 let changed=0;
 for(const r of rows){
   if(!['score','component'].includes(r.kind)||r.score!=='')continue;
   if(r.maxScore===''){r.maxScore=100;changed++;}
   if(r.weight===''){r.weight=0;changed++;}
 }
 return changed;
}
export function assistantQuestion(rows,subjects){
 const errors=validateSmartRows(rows,subjects);
 if(!rows.length)return 'บลูด้ายังอ่านคำสั่งนี้ไม่ออก ลองระบุชื่อวิชาและสิ่งที่ต้องการเพิ่มนะ';
 if(!errors.length)return 'จัดรายการให้แล้ว ตรวจดูอีกนิด แล้วกดยืนยันบันทึกได้เลย 🐋';
 const row=rows[errors[0].row];
 if(row?.kind==='course'&&row.credits==='')return 'วิชา '+(row.name||'นี้')+' มีกี่หน่วยกิตคะ? ตอบตัวเลขได้เลย';
 if(row&&row.kind!=='course'&&!row.courseId)return 'รายการ '+row.name+' เป็นของวิชาไหนคะ? พิมพ์ชื่อวิชาหรือเลือกจากรายการได้เลย';
 if(row?.score===''&&row.kind!=='course'&&(row.maxScore===''||row.weight===''))return 'ยังไม่มีผลคะแนนก็สร้างรายการรอคะแนนได้ค่ะ ระบุคะแนนเต็ม/น้ำหนักถ้าทราบ หรือใช้ค่าเริ่มต้นชั่วคราวด้านล่าง';
 if(row&&row.kind!=='course'&&(row.maxScore===''||row.weight===''))return 'ขอคะแนนเต็มหรือน้ำหนักที่ยังขาดของ '+row.name+' หน่อยค่ะ';
 return 'ขอตรวจข้อมูลอีกนิด: '+errors[0].message;
}
// Answer the outstanding question, without parsing unrelated numbers as grades.
export function applyAssistantReply(rows,text,subjects){
 const t=normalize(text).replace(/\s*(?:ครับ|ค่ะ|คะ|นะ)$/u,'').trim();
 const missingCredits=rows.filter(r=>r.kind==='course'&&r.credits==='');
 const missingCourse=rows.filter(r=>r.kind!=='course'&&!r.courseId);
 const numeric=new RegExp('^('+num+')\\s*(?:หน่วยกิต|นก\\.?|credits?)?$','iu').exec(t);
 if(missingCredits.length===1&&numeric){missingCredits[0].credits=Number(numeric[1]);return true;}
 if(missingCourse.length===1){
   const matched=matchCourse(t.replace(/^(?:วิชา|course)\s*/iu,''),subjects);
   if(matched.id!=null){missingCourse[0].courseId=matched.id;missingCourse[0].confidence=matched.confidence;return true;}
 }
 if(/^(?:ยังไม่(?:มี|ได้|ทราบ)(?:คะแนน)?|รอ(?:คะแนน|ผล)|ยังไม่ได้ประกาศ|pending|not graded)$/iu.test(t)){
   const pending=rows.filter(r=>['score','component'].includes(r.kind)&&r.score==='');
   return pending.length===1;
 }
 return /^(?:คะแนนเต็ม|เต็ม|max(?:imum)?|out of|น้ำหนัก|weight)(?:\s|[:=]|\d)/iu.test(t)&&clarifySmartRows(rows,t).ok;
}
