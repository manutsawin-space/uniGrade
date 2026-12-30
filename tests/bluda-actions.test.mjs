import {pageTitle,nativePages,resolveNavigation} from '../bluda-pages.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareAction} from '../bluda-actions.js';
import {isCalendarDate} from '../calendar-export.js';
const subject={id:2,name:'Math',categories:[{id:3,name:'Final',items:[{id:4,name:'Exam',deadline:'',maxScore:20,score:12,weight:40}]}]};
const ctx={termId:1,signature:JSON.stringify({terms:[{id:1,subjects:[subject]}]})};
const api={isCalendarDate,scoreProgress:s=>({allocated:s.categories[0].items[0].weight}),GRADES:['A'],calcTermGPA:t=>({gpa:t.subjects[0].quickGrade==='A'?4:null})};
const run=(op,values,other={})=>prepareAction({op,values,courseId:2,categoryId:3,itemId:4,...other},ctx,api);
test('preview changes only the selected item in a copy',()=>{
 const p=run('editItem',{deadline:'2027-01-11',score:16});
 assert.equal(p.next.terms[0].subjects[0].categories[0].items[0].score,16);
 assert.equal(JSON.parse(ctx.signature).terms[0].subjects[0].categories[0].items[0].score,12);
 assert.equal(run('deleteCourse').next.terms[0].subjects.length,0);
});
test('reject invalid arguments, unknown operations and stale IDs',()=>{
 for(const values of [{score:21},{weight:101},{deadline:'2027-02-29'},{id:8},{completed:1}])
   assert.throws(()=>run('editItem',values));
 assert.throws(()=>run('deleteCourse',{}, {courseId:6}));
 assert.throws(()=>run('saveData',{}));
 assert.throws(()=>run('target',{gpax:5}));
});
test('simulation returns only an answer',()=>{
 const result=run('simulate',{grade:'A'});
 assert.match(result.answer,/4\.00/);
 assert.equal(result.next,undefined);
});
test('native actions require a known page, term and grade',()=>{
 assert.throws(()=>pageTitle('__proto__'));
 assert.equal(pageTitle('calendar'),'ปฏิทิน');
 assert.throws(()=>run('switchTerm',{termId:9}));
 assert.throws(()=>run('editCourse',{quickGrade:'Z'}));
 assert.equal(run('forecast',{grade:'A'}).next.terms[0].forecastGrades[2],'A');
 assert.equal(run('renameTerm',{name:'Fall'}).next.terms[0].name,'Fall');
});
test('all 42 destinations accept nested and flat navigation output',()=>{
 const subjects=[{id:742,name:'Physics'}];
 assert.equal(Object.keys(nativePages).length,42);
 for(const id of Object.keys(nativePages)){
   for(const a of [{page:id},{values:{page:id}},{values:{page:id,courseId:'742'}}]){
     const target=resolveNavigation(a,'เปิด '+pageTitle(id)+' วิชา Physics',subjects);
     assert.equal(target.id,id);
     if(['subject','editSubject','grade','note','score'].includes(id))assert.equal(target.courseId,742);
   }
 }
 assert.throws(()=>resolveNavigation({page:'constructor'},'',subjects));
 assert.throws(()=>resolveNavigation({page:'score'},'เปิดคะแนน',subjects));
 assert.throws(()=>resolveNavigation({page:'grade'},'Physics',[...subjects,{id:200,name:'Physics'}]));
 assert.throws(()=>resolveNavigation({page:'note',courseId:200},'Physics',[...subjects,{id:200,name:'Thai'}]));
});
import {dailyUsage} from '../bluda-chat.js';
test('usage is per owner and resets at midnight in Bangkok',()=>{
 const data=new Map(), t=new Date('2026-12-30T16:59:59Z');
 dailyUsage(data,'alice','chat',t);
 dailyUsage(data,'alice','plan',t);
 assert.deepEqual(dailyUsage(data,'alice','',t),{day:'2026-12-30',chat:1,plan:1});
 assert.equal(dailyUsage(data,'guest','',t).chat,0);
 assert.equal(dailyUsage(data,'alice','',new Date(+t+1000)).chat,0);
});
test('explicit native labels disambiguate adjacent menu choices',()=>{
 for(const [expected,wrong] of [['restore','backup'],['draft','recovery'],['photo','profile']]){
  assert.equal(resolveNavigation({page:wrong},'เปิดหน้า'+pageTitle(expected)).id,expected);
 }
});
import {commandIntent,prepareRemoval} from '../bluda-commands.js';
test('bulk commands distinguish scopes and never interpret scores or exclusions as delete-all',()=>{
 for(const text of ['ลบทุกวิชา','ลบรายวิชาทั้งหมด','ช่วยล้างวิชาทั้งหมด','delete all courses'])
   assert.deepEqual(commandIntent(text),{kind:'bulk',scope:''});
 assert.equal(commandIntent('ลบทุกวิชาทุกเทอม').scope,'all');
 assert.equal(commandIntent('ลบทุกวิชาเทอมนี้').scope,'current');
 assert.equal(commandIntent('ลบทุกวิชายกเว้น Math').scope,'choose');
 for(const text of ['ลบคะแนนทุกวิชา','ไม่ต้องลบทุกวิชา','ลบงานทุกวิชา'])assert.equal(commandIntent(text),null);
 assert.deepEqual(commandIntent('ลบวิชา Physics'),{kind:'deleteCourse',query:'Physics'});
 assert.equal(commandIntent('รายงานปัญหาแอป').kind,'report');
 assert.equal(commandIntent('แจ้งปัญหาแอป: หน้าแรกค้าง').detail,'หน้าแรกค้าง');
});
test('bulk removal keeps term containers, unrelated forecasts and the original revision',()=>{
 const before={terms:[{id:1,name:'A',subjects:[{id:4,name:'Math'},{id:5,name:'Thai'}],forecastGrades:{4:'A',5:'B'}},{id:2,name:'B',subjects:[{id:6,name:'OOP'}]}]};
 const c={signature:JSON.stringify(before)};
 const p=prepareRemoval(c,new Set(['1/4','2/6']));
 assert.equal(p.count,2);assert.equal(p.next.terms[0].subjects[0].name,'Thai');
 assert.equal(p.next.terms[1].subjects.length,0);
 assert.deepEqual(p.next.terms[0].forecastGrades,{5:'B'});
 assert.deepEqual(JSON.parse(c.signature),before);
 assert.throws(()=>prepareRemoval(c,new Set(['1/4','1/6'])));
 assert.throws(()=>prepareRemoval(c,new Set()));
});
test('all native menu labels can be opened locally without model access',()=>{
 for(const [id,title] of Object.entries(nativePages)){
  assert.deepEqual(commandIntent('เปิดหน้า'+title),{kind:'open',id});
 }
 assert.equal(commandIntent('ไปที่หน้าหลัก').id,'dashboard');
 assert.equal(commandIntent('เปิดหน้ารายงานปัญหาแอป').kind,'report');
});


test('atomic multi-step native edits across terms, rejects partial transactions',()=>{
 const data={currentTermId:1,terms:[{id:1,name:'First',subjects:[subject]},{id:9,name:'Second',subjects:[]}]};
 const c={...ctx,signature:JSON.stringify(data)};
 const act={op:'batch',actions:[{op:'editItem',courseId:2,categoryId:3,itemId:4,values:{score:19,completed:true}},{op:'renameTerm',termId:9,values:{name:'Renamed'}}]};
 const p=prepareAction(act,c,api);
 assert.equal(p.next.terms[0].subjects[0].categories[0].items[0].score,19);
 assert.equal(p.next.terms[1].name,'Renamed');
 assert.throws(()=>prepareAction({...act,actions:[...act.actions,{op:'editItem',courseId:999,values:{score:2}}]},c,api));
 assert.deepEqual(JSON.parse(c.signature),data);
 assert.equal(prepareAction({op:'deleteTerm',termId:9},c,api).next.terms.length,1);
 assert.throws(()=>run('deleteTerm'));
});
test('native effects are opt-in commands, not questions or page navigation',()=>{
 assert.deepEqual(commandIntent('เปลี่ยนธีมมืด'),{kind:'effect',action:{op:'theme',values:{choice:'dark'}}});
 assert.equal(commandIntent('ดาวน์โหลดไฟล์สำรองข้อมูล').action.values.format,'backup');
 assert.equal(commandIntent('ส่งออก PDF').action.values.format,'pdf');
 assert.equal(commandIntent('อัปเดตปฏิทินจาก REG').action.values.mode,'calendar');
 assert.equal(commandIntent('เปิดหน้าเปลี่ยนธีม').kind,'open');
 assert.equal(commandIntent('เปลี่ยนธีมมืดทำยังไง'),null);
});
test('category, actual pass/fail grade, forecast clear, and score locks',()=>{
 const c={...ctx,signature:JSON.stringify({terms:[{id:1,name:'One',subjects:[subject],forecastGrades:{2:'A'}}]})};
 const a={...api,generateId:()=>99};
 const r=(op,values)=>prepareAction({op,values,courseId:2,categoryId:3,itemId:4},c,a);
 assert.equal(r('editCourse',{quickGrade:'S'}).next.terms[0].subjects[0].quickGrade,'S');
 assert.equal(r('addCategory',{name:'Lab',type:'assignment'}).next.terms[0].subjects[0].categories.length,2);
 assert.equal(r('deleteCategory',{}).next.terms[0].subjects[0].categories.length,0);
 assert.deepEqual(r('clearForecast',{}).next.terms[0].forecastGrades,{});
 assert.equal(r('editItem',{locked:false}).next.terms[0].subjects[0].categories[0].items[0].locked,false);
});
