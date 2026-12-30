// Local knowledge and read-only intent routing. No network, DOM, storage, or grade math.
import {normalize,matchCourse} from './smart-input.js';
const action=(id,label,courseId)=>({id,label,...(courseId!=null?{courseId}:{})});
const answer=(text,actions=[],followup=null)=>({text,actions,followup});
const open=(id,label,text)=>answer(text,[action(id,label)]);
const topics=[
 [/pdf|พีดีเอฟ|รายงานผล|พิมพ์เกรด|print report/i,'pdf','เปิดรายงาน PDF','ไปที่ตั้งค่า → ข้อมูลการเรียน → ส่งออกรายงาน PDF เลือกเทอมและข้อมูลที่จะแสดง ตรวจตัวอย่างก่อนดาวน์โหลดหรือพิมพ์ค่ะ'],
 [/\.ics|ส่งออกปฏิทิน|export calendar/i,'calendarExport','เปิดส่งออกปฏิทิน','ตั้งค่า → ข้อมูลการเรียน → ส่งออกปฏิทิน .ics เลือกงาน สอบ หรือกำหนดการ REG ก่อนส่งออกค่ะ'],
 [/แชร์|share link/i,'share','เปิดหน้าสร้างลิงก์','ตั้งค่า → ข้อมูลการเรียน → แชร์ผลการเรียน ตรวจข้อมูลและการซ่อนเกรดก่อนสร้างลิงก์ สามารถยกเลิกลิงก์ที่สร้างไว้ได้ค่ะ'],
 [/backup|สำรอง|กู้คืน|restore|ย้ายข้อมูล|json|นำเข้า|import|csv/i,'data','เปิดข้อมูลการเรียน','ตั้งค่า → ข้อมูลการเรียน มีนำเข้า ส่งออก สำรอง JSON กู้คืนสำเนาก่อนนำเข้า และย้ายข้อมูล Guest ให้ตรวจตัวอย่างก่อนยืนยันเสมอค่ะ'],
 [/buu|\breg\b|ทะเบียน|ซิงก์เกรดมหาวิทยาลัย/i,'reg','เปิดการตั้งค่า BUU REG','เปิด REG จากภาพรวมหรือตั้งค่า → BUU REG ตรวจรายวิชาและเทอมในตัวอย่างก่อนนำเข้า บลูด้าไม่ต้องการรหัสผ่านในแชตค่ะ'],
 [/navbar|nav bar|แถบนำทาง|เมนูด้านล่าง|แท็บด้านล่าง|dock/i,'nav','ปรับแถบนำทาง','ตั้งค่า → แถบนำทาง เลือก 2–5 เมนูและจัดลำดับ แล้วบันทึกได้เลยค่ะ'],
 [/ธีม|dark mode|light mode|โหมดมืด|โหมดสว่าง|theme|animation|อนิเมชัน|แอนิเมชัน|reduce/i,'theme','เปิดธีมแอป','ตั้งค่ารูปลักษณ์เพื่อเลือกธีม เครื่องจะลดการเคลื่อนไหวตามการตั้งค่า Reduce Motion ของระบบค่ะ'],
 [/ซ่อนเกรด|privacy|ความเป็นส่วนตัว|ข้อมูลส่วนตัว/i,'privacy','เปิดการตั้งค่าซ่อนเกรด','ตั้งค่า → ซ่อนเกรด เพื่อปิดการแสดงผลเกรด รวมถึงแชตบลูด้า ตรวจข้อมูลที่จะเปิดเผยก่อนส่งออกหรือแชร์ค่ะ'],
 [/login|sign in|sign out|เข้าสู่ระบบ|ออกจากระบบ|บัญชี|ซิงก์|sync|guest|google/i,'account','เปิดบัญชีและการซิงก์','ตั้งค่า → บัญชีและการซิงก์ Guest เก็บข้อมูลในเครื่อง ส่วนบัญชี Google ใช้ซิงก์ข้อมูลกับบัญชีเดิม ตรวจสถานะการซิงก์และสำรองข้อมูลก่อนย้ายบัญชีค่ะ'],
 [/pwa|ติดตั้ง|install app|เพิ่ม.*หน้าจอ/i,'install','เปิดวิธีติดตั้ง','เปิดเมนูติดตั้งในตั้งค่า หรือใช้เมนูแชร์ → เพิ่มไปยังหน้าจอโฮมบน iPhone เมื่อเบราว์เซอร์รองรับค่ะ'],
 [/เทอม|ภาคเรียน|semester/i,'terms','จัดการเทอม','เปลี่ยนเทอมจากตัวเลือกด้านบน หรือ ตั้งค่า → เทอมการศึกษา เพื่อเพิ่ม เปลี่ยนชื่อ และจัดการเทอมค่ะ'],
 [/เกณฑ์เกรด|ตัดเกรด|grade scale|เกณฑ์คะแนน/i,'subjects','เปิดรายวิชา','เปิดรายวิชาแล้วแก้เกณฑ์ตัดเกรดให้ตรงกับเกณฑ์ของวิชานั้น GPA ใช้เกรดที่มีผลครบและหน่วยกิตจริงค่ะ'],
 [/คะแนน|score|assessment/i,'subjects','เปิดรายวิชา','เปิดรายวิชา → เพิ่มคะแนน เลือกหมวดและระบุคะแนนเต็ม น้ำหนัก และคะแนนที่ได้ ถ้ายังไม่ทราบคะแนน ให้เว้นว่างเป็นรอผล หรือพิมพ์คำสั่งให้บลูด้าช่วยได้ค่ะ'],
 [/รายวิชา|เพิ่มวิชา|course|subject/i,'subjects','เปิดรายวิชา','เปิดรายวิชา → เพิ่มวิชา ใส่ชื่อและหน่วยกิต หรือเลือกนำเข้าจาก REG สามารถพิมพ์ “เพิ่มวิชา OOP 3 หน่วยกิต” ในแชตได้ค่ะ'],
 [/ปฏิทิน|วันสอบ|กำหนดส่ง|calendar|deadline/i,'calendar','เปิดปฏิทิน','เปิดปฏิทิน → เพิ่มงานหรือเพิ่มวันสอบ เลือกวิชาและวันที่ แล้วบันทึก งานที่ยังไม่มีคะแนนสามารถสร้างเป็นรายการรอผลได้ค่ะ'],
 [/analytics|วิเคราะห์|แนวโน้ม|กราฟ/i,'analytics','เปิดวิเคราะห์ผล','หน้าวิเคราะห์แสดง GPA รายเทอม แนวโน้ม และการกระจายเกรดจากข้อมูลในแอปค่ะ'],
 [/เป้าหมาย|gpa|gpax|เกรดเฉลี่ย|วางแผน/i,'targets','เปิดเป้าหมาย','หน้าเป้าหมายแยก GPA เทอมกับ GPAX สะสม ใส่เป้าหมายและดูชุดเกรดที่ถึงเป้า ล็อกเกรดคาดการณ์ได้โดยไม่เปลี่ยนผลจริงค่ะ'],
 [/บลูด้า|assistant|ไมโครโฟน|voice|สั่งด้วยเสียง/i,'assistant','อยู่ใน Assistant','บลูด้าใช้คำสั่งแบบ rule-based ช่วยดูข้อมูลและนำทาง ไม่ใช่ AI ที่รู้ทุกเรื่อง พิมพ์หรือพูดเป็นข้อความเมื่ออุปกรณ์รองรับ แล้วตรวจรายการก่อนบันทึกค่ะ'],
 [/ตั้งค่า|settings/i,'settings','เปิดตั้งค่า','ตั้งค่ารวมบัญชี เทอม ข้อมูลการเรียน ความเป็นส่วนตัว รูปลักษณ์ และแถบนำทางค่ะ'],
 [/ภาพรวม|dashboard|home/i,'dashboard','เปิดภาพรวม','ภาพรวมแสดงสถานะการเรียนของเทอมที่เลือก พร้อม GPA สะสม งานใกล้ถึง และทางลัดเพิ่มวิชาค่ะ']
];
const fmt=n=>Number.isFinite(n)?n.toFixed(2):'ยังไม่มีผลครบ';
const isQuestion=t=>/[?？]|(?:เท่าไหร่|เท่าไร|อะไรบ้าง|กี่|อย่างไร|ยังไง|ทำไม|ได้ไหม|ได้มั้ย|หรือไม่|คืออะไร|อยู่ไหน|ตรงไหน|วิธี|ช่วยดู|ขอดู|บอก|สรุป|ดูให้|เช็ก|เช็ค|แสดง|หาให้)|^(?:ดู|ถาม|what|which|how|when|where|can|show|list|tell|check|summarize)\b/i.test(t);
const mutation=t=>/^(?:ช่วย\s*)?(?:เพิ่ม|แก้|บันทึก|add\b|edit\b|update\b|set\b)/i.test(t);
function courseInfo(course,kind,read){
 const facts=read.course(course.id);if(!facts)return answer('ข้อมูลวิชาเปลี่ยนแล้วค่ะ ลองถามใหม่');
 const openCourse=action('subject','เปิด '+course.name,course.id);
 const courseLine=course.name+' · '+course.credits+' หน่วยกิต';
 if(kind==='courseCredits')return answer(courseLine,[openCourse]);
 if(kind==='courseGrade')return answer(courseLine+'\n'+(facts.finalized?'เกรดที่คิด GPA: '+facts.grade:facts.grade&&facts.grade!=='-'?'ผลที่บันทึก: '+facts.grade:'ยังไม่มีเกรดครบค่ะ ไม่ถือว่าเป็น F'),[openCourse]);
 const rows=facts.items.slice(0,8).map(i=>'• '+i.name+': '+(i.score===''||i.score==null?'รอคะแนน':i.score+' / '+i.maxScore)+(i.locked?'':' (ไม่รวมคำนวณ)'));
 return answer(courseLine+'\n'+(facts.quickMode?'วิชานี้ใช้เกรดรวบยอด':facts.score==null?'ยังไม่มีคะแนนที่ใช้คำนวณ':'คะแนนถ่วงน้ำหนักที่บันทึก: '+fmt(facts.score)+' / 100')+(rows.length?'\n'+rows.join('\n'):'')+(facts.items.length>8?'\nเปิดรายวิชาเพื่อดูรายการที่เหลือ':'')+'\nคะแนนย่อยยังไม่ใช่เกรดสุดท้ายนะคะ',[openCourse]);
}
const courseQuery=(t)=>t.replace(/^(?:(?:ช่วย|ขอ|ดู|เช็ก|เช็ค|บอก|ของ|รายวิชา|วิชา|what is|show|check|my)\s*)+/gi,'').replace(/(?:คะแนน(?:รวม)?|เกรด|หน่วยกิต|ของวิชา|ของ|เท่าไหร่|เท่าไร|เท่าใด|กี่หน่วยกิต|กี่|อะไรบ้าง|ได้ไหม|ได้มั้ย|ตอนนี้|ล่าสุด|ครับ|ค่ะ|คะ|หน่อย|\?|？|\b(?:score|grade|credits?|for|of|please)\b)/gi,' ').trim();
function findCourse(query,kind,read){
 const result=matchCourse(query,read.subjects);
 if(result.id!=null){const s=read.subjects.find(s=>String(s.id)===String(result.id));if(s)return courseInfo(s,kind,read);}
 const candidates=read.subjects.filter(s=>result.candidates.some(id=>String(id)===String(s.id)));
 return answer((candidates.length?'เจอหลายวิชา: '+candidates.map(s=>s.name).join(', ')+ '\n':'ยังจับคู่วิชาไม่ได้ค่ะ\n')+'พิมพ์ชื่อเต็มหรือรหัสวิชาที่ต้องการนะคะ',[action('subjects','ดูรายวิชา')],{kind});
}

export function answerAssistant(text,read,followup=null){
 const t=normalize(text).toLowerCase();
 if(!t||read.hidden||!read.owner)return null;
 const question=isQuestion(t)||/^ดู/.test(t)||/^(?:คะแนน|เกรด|หน่วยกิต|score|grade|credits?)\s+[^0-9]+$/i.test(t);
 // Mutations remain in the existing parser, never execute from a knowledge response.
 if(mutation(t)&&!question)return null;
 if(/^(?:สวัสดี|หวัดดี|ดีจ้า|hello|hi|hey)(?:ครับ|ค่ะ|จ้า)?[! ]*$/i.test(t))return answer('สวัสดีค่ะ! บลูด้าช่วยดู GPA งานใกล้ถึง รายวิชา เป้าหมาย และวิธีใช้ UniGrade ได้ ลองถามได้เลย');
 if(/^(?:ขอบคุณ|thank(?:s| you)|โอเค|ok)(?:ครับ|ค่ะ|นะ)?[! ]*$/i.test(t))return answer('ยินดีค่ะ 🐋');
 if(/ช่วยอะไรได้บ้าง|ทำอะไรได้บ้าง|วิธีใช้$|^help$|^ขอความช่วยเหลือ$/.test(t))return answer('บลูด้าช่วยดู GPA/GPAX, คะแนนและเกรดแต่ละวิชา, หน่วยกิต, งานใกล้ถึง, เป้าหมายเกรด และแนะนำการใช้ฟีเจอร์ได้ค่ะ รวมถึงวางแผนการเรียนด้วย AI เมื่อเลือกใช้\nลอง “GPA ตอนนี้เท่าไหร่”, “งานที่ใกล้ถึง”, “ทำเป้า 3.50 ได้ไหม” หรือ “ส่งออก PDF ยังไง”');
 // Gemini is opt-in and only used by a specific study-planning request.
 const study=/วางแผน\s*(?:การเรียน|การอ่าน|อ่าน|ทบทวน|เตรียมสอบ)|แผน(?:การอ่าน|อ่านหนังสือ|ทบทวน|เตรียมสอบ|การเรียน)|(?:จัด|สร้าง|ทำ)\s*ตาราง\s*(?:การอ่าน|อ่าน|ทบทวน)|เตรียมตัวสอบ|ช่วย(?:เตรียมสอบ|อ่านหนังสือ)|\b(?:study|revision|exam prep)\s+(?:plan|schedule)\b|\bplan\s+(?:my\s+|a\s+)?(?:study|revision|exam prep)\b/i;
 const history=/ประวัติ(?:แผนการเรียน|แผนการอ่าน|แผนอ่านหนังสือ|คำแนะนำการอ่าน)|แผน(?:การอ่าน|การเรียน|อ่านหนังสือ)เก่า|(?:history|previous)\s+(?:(?:of|my)\s+)?(?:study|revision)\s+plans?|\b(?:study|revision)\s+plan\s+history\b/i;
 const noAI=/(?:ไม่(?:ต้อง)?(?:การ|อยาก)?\s*(?:ให้)?\s*ใช้|ไม่ส่ง.*ให้)\s*(?:gemini|ai|api)|\b(?:without|no|don['’]?t use)\s+(?:gemini|ai|api)\b/i;
 const helpAI=/(?:gemini|แผนการเรียน|แผนการอ่าน).*(?:คืออะไร|ทำงานยังไง|ใช้ยังไง|ใช้ไม่ได้|ไม่ทำงาน|เสียเงิน|ส่งข้อมูลอะไร|ปลอดภัยไหม|ถอนสิทธิ์|ยกเลิกสิทธิ์|ขออนุญาต|privacy)|(?:วิธีใช้|ทำไม|ถอนสิทธิ์|ยกเลิกสิทธิ์|อนุญาต|what is|how does|how to use|revoke|privacy|permission).*gemini/i;
 if(history.test(t))return open('coachHistory','เปิดประวัติแผนการอ่าน','บลูด้าเปิดประวัติแผนการอ่านที่เก็บในเครื่องได้โดยไม่เรียก AI ใหม่ค่ะ');
 if(helpAI.test(t)||/^gemini[?？ ]*$/i.test(t))return answer('เลือก Cloudflare, Groq หรือ Google Gemini ได้ในหน้าวางแผน โหมดอัตโนมัติจะส่งข้อมูลไปบริการถัดไปเมื่อเรียกไม่ได้ ระบบใช้ AI เฉพาะการวางแผนการเรียนในบลูด้าค่ะ คำถามทั่วไปและการกรอกคะแนนไม่ใช้ API ภายนอก การวิเคราะห์ต้องกดเริ่มและอนุญาตครั้งแรกก่อนส่งข้อมูลที่เลือก สามารถถอนสิทธิ์ในฟอร์มวางแผนได้ หากเชื่อมต่อไม่ได้ ให้ตรวจสถานะบริการและลองอีกครั้งค่ะ');
 if(/^(?:ช่วย\s*)?(?:วางแผน|plan)(?:หน่อย|ให้หน่อย|ครับ|ค่ะ|คะ|นะ|[?？! ])*$/i.test(t))return answer('อยากให้บลูด้าช่วยวางแผนแบบไหนคะ? วางแผนอ่านหนังสือด้วย AI หรือคำนวณเป้าหมาย GPA/GPAX ในเครื่อง',[{...action('coach','วางแผนการเรียน'),focus:''},action('targets','วางแผนเป้าหมายเกรด')]);
 if(study.test(t)){
   if(noAI.test(t))return answer('ได้ค่ะ จะไม่เรียก AI หากไม่ต้องการใช้ AI บลูด้าช่วยดูงานที่ใกล้ถึงและคำนวณเป้าหมายเกรดในเครื่องได้',[action('calendar','ดูงานและวันสอบ'),action('targets','ดูเป้าหมายเกรด')]);
   return answer('บลูด้าช่วยจัดแผนการเรียนจากวิชาและเวลาที่มีได้ค่ะ โหมดนี้ใช้ AI เฉพาะเมื่อคุณกดเริ่มวิเคราะห์และอนุญาตแล้ว เลือกขอบเขตและเวลาที่ต้องการก่อนนะคะ',[{...action('coach','วางแผนการเรียน'),focus:normalize(text).slice(0,2000)}]);
 }
 const navigation=/^(?:เปิด|ไป(?:ที่|หน้า)?|พาไป(?:หน้า)?|open|go to|navigate to)\s*/i.exec(t);
 if(navigation){const target=t.slice(navigation[0].length).trim();for(const [re,id,label,description] of topics)if(re.test(target))return open(id,label,description);const m=matchCourse(target,read.subjects);if(m.id!=null)return openSubject(m.id,read);return answer('ยังไม่รู้ว่าต้องการเปิดหน้าไหนค่ะ ลองชื่อเมนูหรือชื่อรายวิชา',[action('dashboard','ภาพรวม'),action('settings','ตั้งค่า')]);}
 const how=/(?:วิธี|ยังไง|อย่างไร|ตรงไหน|อยู่ไหน|ทำไม.*ไม่ได้|how to|where)/i.test(t);
 if(how&&/gpa|gpax|เกรดเฉลี่ย/i.test(t)&&/คำนวณ|ต่างกัน|สูตร/i.test(t))return answer('GPA คือผลเฉลี่ยถ่วงหน่วยกิตของเทอม ส่วน GPAX รวมทุกเทอมที่มีผลครบ ไม่นับวิชารอผล ถอน หรือผลที่ไม่คิด GPA ค่ะ');
 if(how){for(const [re,id,label,description] of topics)if(re.test(t))return open(id,label,description);}
 if(/เป้า|target|goal|(?:ถึง|ทำ).*\bgpa|\bgpax?\s+\d|(?:อยากได้|ต้องการ).*เกรด.*\d/i.test(t)&&(/gpa|gpax|เกรด|เป้า|target|goal/i.test(t))){
   const scope=/gpax|สะสม|cumulative/i.test(t)?'cum':'term';const n=t.match(/(?:^|[^\d.])(-?\d+(?:\.\d+)?)(?![\d.])/);
   const target=n?Number(n[1]):undefined;if(target!==undefined&&(target<0||target>4))return answer('เป้าหมาย GPA ต้องอยู่ระหว่าง 0 ถึง 4.00 ค่ะ');
   const p=read.plan(scope,target);const label=scope==='cum'?'GPAX สะสม':'GPA เทอมนี้';
   if(p.max==null)return open('targets','เปิดตัววางแผน','ยังมีข้อมูลไม่พอคำนวณ '+label+' ค่ะ เพิ่มรายวิชาและหน่วยกิตก่อน');
   const lines=p.plans.slice(0,3).map((v,i)=>'แผน '+(i+1)+': '+fmt(v.gpa)+(v.grades.length?' ('+v.grades.slice(0,6).map((g,j)=>p.courses[j]?.name+' '+g).join(', ')+(v.grades.length>6?', …':'')+')':''));
   return open('targets','ดูและปรับแผนเกรด',label+' เป้าหมาย '+fmt(p.goal)+'\n'+(p.feasible?'มีแผนถึงเป้าหมาย':'ยังไม่ถึงเป้าหมายภายใต้เงื่อนไขปัจจุบัน')+' · สูงสุด '+fmt(p.max)+'\n'+lines.join('\n')+'\nเป็นการจำลองตามข้อมูลและเกรดที่ล็อกไว้ ไม่ใช่การรับรองผลจริง และยังไม่ได้เปลี่ยนเป้าหมายที่บันทึกค่ะ');
 }
 if(/gpax|\bgpa\b|เกรดเฉลี่ย/i.test(t)){
   if(/คืออะไร|ต่างกัน|difference|คำนวณยังไง|สูตร/i.test(t))return answer('GPA คือผลเฉลี่ยถ่วงหน่วยกิตของเทอม ส่วน GPAX รวมทุกเทอมที่มีผลครบ ระบบไม่นับวิชารอผล ถอน หรือผลที่ไม่คิด GPA ค่ะ');
   const a=read.summary();if(/gpax|สะสม|cumulative/i.test(t))return open('analytics','ดูผลวิเคราะห์','GPAX สะสม '+fmt(a.cum.gpa)+' · '+a.cum.credits+' หน่วยกิตที่คิด GPA');
   return open('dashboard','ดูภาพรวม','GPA '+a.termName+': '+fmt(a.term.gpa)+' · '+a.term.credits+' หน่วยกิตที่คิด GPA\nGPAX สะสม: '+fmt(a.cum.gpa));
 }
 if(/งาน|วันสอบ|สอบ|กำหนดส่ง|deadline|due|calendar|task/i.test(t)&&(question||/ใกล้ถึง|ค้าง|วันนี้|พรุ่งนี้|upcoming|overdue/i.test(t))){
   const overdue=/ค้าง|เลยกำหนด|overdue/i.test(t),mode=overdue?'overdue':/พรุ่งนี้|tomorrow/i.test(t)?'tomorrow':/วันนี้|today/i.test(t)?'today':'upcoming';
   const events=read.schedule(mode);return open('calendar','เปิดปฏิทิน',events.length?(overdue?'งานที่เลยกำหนด':'กำหนดการที่บันทึกไว้')+' ('+events.length+' รายการ)\n'+events.slice(0,8).map(e=>'• '+e.date+' · '+e.title).join('\n')+(events.length>8?'\nดูรายการที่เหลือในปฏิทิน':''):'ไม่พบรายการตามช่วงที่ถามในข้อมูล UniGrade ค่ะ');
 }
 if(/หน่วยกิต|credits?/i.test(t)&&/รวม|ทั้งหมด|เทอม|สะสม|total/i.test(t)){const a=read.summary();return answer('เทอมนี้ลงทะเบียน '+a.registered+' หน่วยกิต (คิด GPA แล้ว '+a.term.credits+')\nสะสมที่คิด GPA '+a.cum.credits+' หน่วยกิต',[action('subjects','ดูรายวิชา')]);}
 if(/รายวิชา|วิชา|courses?|subjects?/i.test(t)&&/กี่วิชา|กี่รายวิชา|ทั้งหมด|อะไรบ้าง|list|how many|^รายวิชา$|^courses$/i.test(t))return open('subjects','ดูรายวิชา',read.subjects.length?'เทอมนี้มี '+read.subjects.length+' วิชา\n'+read.subjects.slice(0,15).map(s=>'• '+s.name+' · '+s.credits+' นก.').join('\n')+(read.subjects.length>15?'\nดูวิชาที่เหลือในหน้ารายวิชา':''):'เทอมนี้ยังไม่มีรายวิชาค่ะ');
 if(question&&/คะแนน|score|เกรด|grade|หน่วยกิต|credits?/i.test(t)){
   const kind=/หน่วยกิต|credits?/i.test(t)?'courseCredits':/เกรด|grade/i.test(t)?'courseGrade':'courseScore';return findCourse(courseQuery(t),kind,read);
 }
 if(followup&&!question&&!mutation(t))return findCourse(t,followup.kind,read);
 if(question){for(const [re,id,label,description] of topics)if(re.test(t))return open(id,label,description);return answer('บลูด้ายังไม่มีคำตอบเรื่องนี้ค่ะ ช่วยได้เฉพาะข้อมูลและฟีเจอร์ UniGrade ลองถาม GPA, รายวิชา หรือวิธีใช้งานนะคะ');}
 return null;
}
function openSubject(id,read){const s=read.subjects.find(s=>String(s.id)===String(id));return s?openCourse(s):answer('ไม่พบรายวิชาค่ะ');}
function openCourse(s){return answer('ไปดู '+s.name+' กันค่ะ',[action('subject','เปิดรายวิชา',s.id)]);}

