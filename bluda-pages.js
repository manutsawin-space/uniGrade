export const nativePages = Object.freeze({
  dashboard:'สมุดเกรด', subjects:'รายวิชา', targets:'เป้าหมาย', calendar:'ปฏิทิน',
  analytics:'สถิติ', settings:'ตั้งค่า', subject:'รายละเอียดวิชา', profile:'โปรไฟล์',
  importGrades:'นำเข้า BUU REG', createCourse:'เพิ่มวิชา', guide:'คู่มือ', finder:'ค้นหา',
  pdf:'รายงาน PDF', share:'ตั้งค่าการแชร์', calendarExport:'ส่งออกปฏิทิน', data:'จัดการข้อมูล',
  reg:'เชื่อมต่อ REG', nav:'แถบเมนู', account:'บัญชีและการซิงก์', terms:'จัดการเทอม',
  install:'ติดตั้งและอัปเดต', coachHistory:'ประวัติแผน AI', theme:'ธีม', privacy:'ซ่อนเกรด',
  pin:'จัดการ PIN บนอุปกรณ์', backup:'ดาวน์โหลดข้อมูลสำรอง JSON', restore:'เลือกไฟล์สำรอง',
  csv:'นำเข้า CSV', recovery:'กู้คืนข้อมูล', draft:'กู้คืนฉบับร่าง', help:'ช่วยเหลือ',
  photo:'รูปโปรไฟล์', addTerm:'เพิ่มเทอม', renameTerm:'เปลี่ยนชื่อเทอม', deleteTerm:'ลบเทอม',
  editSubject:'แก้ไขวิชาและเกณฑ์', grade:'กรอกเกรด', note:'โน้ตรายวิชา', score:'เพิ่มคะแนน',
  coach:'วางแผนการเรียน', sync:'ซิงก์บัญชี Google', conflict:'แก้ไขข้อมูลขัดแย้ง'
});
export function pageTitle(id){
  if(typeof id!=='string'||!Object.hasOwn(nativePages,id))throw Error('ไม่พบหน้านี้');
  return nativePages[id];
}
