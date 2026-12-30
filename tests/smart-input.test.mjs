import {test} from 'node:test';import assert from 'node:assert/strict';
import {parseSmartInput,matchCourse,validateSmartRows,buildSmartChanges,normalizeAssistantHistory,normalizeNav,DEFAULT_NAV,clarifySmartRows,configurePendingDefaults,applyAssistantReply,assistantQuestion} from '../smart-input.js';
const demo=()=>[{id:1,name:'Object Oriented Programming',regCode:'12345678',categories:[{id:11,type:'midterm',name:'กลางภาค',items:[{id:20,name:'สอบกลางภาค',score:24,maxScore:30,weight:30,locked:true,deadline:'2026-12-31'}]}]},{id:2,name:'Data Structure',categories:[]},{id:3,name:'Discrete Mathematics',categories:[]}];
const parse=(t,subjects=demo(),courseId=null)=>parseSmartInput(t,{subjects,courseId});
test('Thai and English, acronym, spacing, decimal, Thai digits',()=>{
 assert.equal(parse('เพิ่มวิชา OOP ๓ หน่วยกิต').rows[0].credits,3);
 assert.equal(parse('add course Linear Algebra 3 credits').rows[0].name,'Linear Algebra');
 const row=parse('OOP กลาง ภาค ๒๔.๕/30').rows[0];
 assert.equal(row.courseId,1);assert.equal(row.score,24.5);assert.equal(row.kind,'review');
 assert.equal(parse('Data Structure ได้แล็บ 8 เต็ม 10').rows[0].maxScore,10);
 assert.equal(parse('OOP midtrm 23/30').rows[0].category,'midterm');
});
test('fuzzy name, course code, similar names require explicit choice',()=>{
 assert.equal(matchCourse('Data Structur',demo()).id,2);
 assert.equal(matchCourse('12345678',demo()).id,1);
 assert.equal(matchCourse('Data Struc',[{id:2,name:'Data Structure'},{id:3,name:'Data Structures Lab'}]).id,null);
 assert.equal(parse('Unknown lab 8/10').rows[0].courseId,'');
});
test('multiline batches, several scores in one line, criteria with missing full score',()=>{
 const result=parse('เพิ่มวิชา Linear Algebra 3 หน่วยกิต กลางภาค 30 ปลายภาค 40 งาน 30\nเพิ่มวิชา Physics 2 credits');
 assert.equal(result.rows.length,5);assert.equal(result.rows[1].kind,'component');assert.equal(result.rows[1].weight,30);assert.equal(result.rows[1].maxScore,'');
 const multi=parse('Discrete Math กลางภาค 25/30 งาน 18/20');
 assert.equal(multi.rows.length,2);assert.equal(multi.rows[1].courseId,3);
 const across=parse('OOP midterm 22/30, Data Structure lab 8/10');assert.equal(across.rows[1].courseId,2);
 assert.equal(parse('เกณฑ์คะแนน\nกลางภาค 30\nปลายภาค 40\nงาน 30',demo(),2).rows[1].kind,'component');
});
test('edit existing score, preserves item identity and no missing-field guessing',()=>{
 const rows=parse('แก้คะแนนกลางภาค OOP เป็น 26').rows;
 assert.equal(rows[0].itemId,20);assert.equal(rows[0].maxScore,30);assert.equal(rows[0].weight,30);
 assert.equal(validateSmartRows(rows,demo()).length,0);
 assert.ok(validateSmartRows(parse('Data Structure lab 8/10').rows,demo()).some(x=>x.message.includes('น้ำหนัก')));
 assert.ok(validateSmartRows(parse('เพิ่มวิชา Linear Algebra').rows,demo()).length);
});
test('negative, excess, duplicate and quick grade rejected',()=>{
 const sample=parse('Data Structure lab -1/10').rows;sample[0].weight=10;assert.ok(validateSmartRows(sample,demo()).length);
 sample[0].score=11;assert.ok(validateSmartRows(sample,demo()).length);sample[0].score=8;assert.equal(validateSmartRows(sample,demo()).length,0);
 assert.ok(validateSmartRows([...sample,...sample],demo()).some(e=>e.message.includes('ซ้ำ')));
 assert.ok(validateSmartRows(parse('เพิ่มวิชา Data Structure 3 credits').rows,demo()).length);
 const quick=demo();quick[1].quickMode=true;assert.ok(validateSmartRows(sample,quick).length);
 assert.ok(parse('x'.repeat(4001)).issues.length);
 assert.ok(parse('OOP midterm 24/30 nonsense').issues.length);
});
test('integration builds atomic change on isolated copy, preserves deadline, lock, original',()=>{
 const subjects=demo(), before=JSON.stringify(subjects), rows=parse('แก้คะแนนกลางภาค OOP เป็น 26\nเพิ่มวิชา Physics 2 credits').rows;
 let nextId=100;
 const deps={generateId:()=>++nextId,newCourseCategories:()=>[],normalizeSubject:s=>s,scoreProgress:(s,except)=>({allocated:s.categories.flatMap(c=>c.items).filter(x=>x!==except).reduce((sum,x)=>sum+x.weight,0)})};
 const result=buildSmartChanges(rows,{subjects},deps);
 assert.equal(JSON.stringify(subjects),before);assert.equal(result[0].categories[0].items[0].score,26);assert.equal(result[0].categories[0].items[0].deadline,'2026-12-31');assert.equal(result.at(-1).name,'Physics');
 rows[0].weight=101;assert.throws(()=>buildSmartChanges(rows,{subjects},deps));assert.equal(JSON.stringify(subjects),before);
});
test('history and navigation normalize bounded private state',()=>{
 assert.equal(normalizeAssistantHistory(Array.from({length:50},()=>({text:'a',reply:'b',at:1}))).length,30);
 assert.deepEqual(normalizeNav(['assistant','settings','assistant','evil']),['assistant','settings']);
 assert.deepEqual(normalizeNav(['evil']),DEFAULT_NAV);
});

test('explicit weight and conversational follow-up fill only the missing score row',()=>{
 const scored=parse('Data Structure lab 8/10 weight 20%');assert.equal(scored.rows[0].weight,20);assert.equal(scored.issues.length,0);
 const pending=parse('Data Structure lab 8/10').rows;assert.ok(clarifySmartRows(pending,'น้ำหนัก 20%').ok);assert.equal(validateSmartRows(pending,demo()).length,0);
 const multiple=parse('Discrete Math กลางภาค 25/30 งาน 18/20').rows;assert.equal(clarifySmartRows(multiple,'น้ำหนัก 20%').ok,false);
});

test('pending assessments can be saved with no earned score, preserving actual zero',()=>{
 const subjects=demo(), rows=parse('Data Structure กลางภาค ยังไม่ได้คะแนน',subjects).rows;
 assert.equal(rows[0].score,'');assert.equal(rows[0].kind,'component');
 assert.equal(configurePendingDefaults(rows),2);assert.equal(rows[0].maxScore,100);assert.equal(rows[0].weight,0);
 assert.equal(validateSmartRows(rows,subjects).length,0);
 let id=100;const result=buildSmartChanges(rows,{subjects},{generateId:()=>++id,newCourseCategories:()=>[],normalizeSubject:s=>s,scoreProgress:()=>({allocated:0})});
 assert.equal(result[1].categories[0].items[0].score,'');
 const explicit=parse('Data Structure กลางภาค เต็ม 30 น้ำหนัก 30%',subjects).rows;
 assert.equal(explicit[0].score,'');assert.equal(explicit[0].maxScore,30);assert.equal(explicit[0].weight,30);
 assert.equal(validateSmartRows(explicit,subjects).length,0);
 const zero=parse('Data Structure lab 0/10 weight 20%',subjects).rows;
 assert.equal(zero[0].score,0);assert.equal(configurePendingDefaults(zero),0);
 assert.equal(validateSmartRows(zero,subjects).length,0);
 zero[0].score='';assert.equal(validateSmartRows(zero,subjects).length,0);
});
test('conversation asks for missing credits and handles scoped answers without guessing',()=>{
 const proposal=parse('ช่วยเพิ่มวิชา Physics หน่อย').rows;
 assert.match(assistantQuestion(proposal,demo()),/หน่วยกิต/);
 assert.equal(applyAssistantReply(proposal,'3 หน่วยกิต',demo()),true);
 assert.equal(proposal[0].credits,3);
 assert.equal(validateSmartRows(proposal,demo()).length,0);
 const unknown=parse('กลางภาค เต็ม 30 น้ำหนัก 30%').rows;
 assert.equal(unknown[0].courseId,'');
 assert.equal(applyAssistantReply(unknown,'Data Structure',demo()),true);
 assert.equal(unknown[0].courseId,2);
});
test('confirmed chat history retains bounded safe message roles and older history',()=>{
 const history=normalizeAssistantHistory([{text:'old',reply:'ok',at:1},{text:'new',reply:'saved',at:2,messages:[{role:'user',text:'เพิ่มวิชา'},{role:'assistant',text:'กี่หน่วยกิต'},{role:'user',text:'3'},{role:'system',text:'invalid'}]}]);
 assert.equal(history[0].messages,undefined);assert.equal(history[1].messages.length,3);assert.equal(history[1].messages[1].role,'assistant');
});
