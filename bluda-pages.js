export const nativePages = Object.freeze({
  dashboard:'ภาพรวม', subjects:'รายวิชา', targets:'เป้าหมาย', calendar:'ปฏิทิน',
  analytics:'วิเคราะห์', settings:'ตั้งค่า', subject:'รายละเอียดวิชา', profile:'โปรไฟล์',
  importGrades:'นำเข้าจาก BUU REG', createCourse:'เพิ่มวิชา', guide:'คู่มือ', finder:'ค้นหา',
  pdf:'รายงาน PDF', share:'ตั้งค่าการแชร์', calendarExport:'ส่งออกปฏิทิน', data:'จัดการข้อมูล',
  reg:'เชื่อมต่อ REG', nav:'แถบนำทาง', account:'บัญชีและการซิงก์', terms:'จัดการเทอม',
  install:'ติดตั้งและอัปเดต', coachHistory:'ประวัติแผน AI', theme:'ธีม', privacy:'ซ่อนเกรด',
  pin:'จัดการ PIN บนอุปกรณ์', backup:'ดาวน์โหลดข้อมูลสำรอง JSON', restore:'เลือกไฟล์สำรอง',
  csv:'นำเข้า CSV', recovery:'กู้คืนข้อมูล', draft:'กู้คืนแบบร่าง', help:'ช่วยเหลือ',
  photo:'รูปโปรไฟล์', addTerm:'เพิ่มเทอม', renameTerm:'เปลี่ยนชื่อเทอม', deleteTerm:'ลบเทอม',
  editSubject:'แก้ไขวิชาและเกณฑ์', grade:'กรอกเกรด', note:'โน้ตรายวิชา', score:'เพิ่มคะแนน',
  coach:'วางแผนการเรียน', sync:'ซิงก์บัญชี Google', conflict:'แก้ไขข้อมูลขัดแย้ง'
});
export function pageTitle(id){
  if(typeof id!=='string'||!Object.hasOwn(nativePages,id))throw Error('ไม่พบหน้านี้');
  return nativePages[id];
}

const coursePages=new Set(['subject','editSubject','grade','note','score']);
export function resolveNavigation(action,text,subjects=[]){
  const suggested=action.values?.page??action.page;
  pageTitle(suggested);
  // An exact menu label is more specific than a nearby model suggestion.
  const exact=text.trim().match(/^(?:ช่วย|ขอ)?เปิด(?:หน้า|เมนู|หน้าต่าง)?\s*(.+?)(?:\s*ของวิชา\s+.+?)?(?:\s*ให้หน่อย|ครับ|ค่ะ)?$/u)?.[1]?.trim();
  const id=Object.keys(nativePages).find(k=>nativePages[k]===exact)??suggested;
  if(!coursePages.has(id))return {id};
  const requested=action.courseId??action.values?.courseId;
  const normalized=text.normalize().toLowerCase();
  const matches=subjects.filter(s=>[s.name,s.regCode].some(v=>v&&normalized.includes(String(v).normalize().toLowerCase())));
  const subject=requested!=null?subjects.find(s=>String(s.id)===String(requested)):matches.length===1?matches[0]:null;
  if(!subject||(matches.length===1&&matches[0]!==subject))throw Error('กรุณาระบุชื่อหรือรหัสวิชาในเทอมนี้ให้ชัดเจน');
  return {id,courseId:subject.id};
}

