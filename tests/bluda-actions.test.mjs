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
