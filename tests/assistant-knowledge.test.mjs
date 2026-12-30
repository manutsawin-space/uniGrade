import test from 'node:test';
import assert from 'node:assert/strict';
import {answerAssistant as ask} from '../assistant-knowledge.js';
import fs from 'node:fs';
let lastPlan,lastSchedule;
const read={owner:'guest',subjects:[{id:1,name:'Object Oriented Programming',credits:3,regCode:'1001'},{id:2,name:'Discrete Mathematics',credits:2,regCode:'1002'},{id:3,name:'Discrete Mathematics Lab',credits:1,regCode:'1003'}],
 summary:()=>({termName:'เทอม 2',term:{gpa:null,credits:0},cum:{gpa:3.4,credits:22},registered:6}),
 course:id=>({score:0,grade:'-',finalized:false,quickMode:false,items:[{name:'งาน',score:0,maxScore:10,locked:true},{name:'สอบ',score:'',maxScore:30,locked:true}]}),
 plan:(scope,goal)=>{lastPlan={scope,goal};return {goal:goal??3.5,max:3.4,feasible:false,courses:[{name:'OOP'}],plans:[{grades:['A'],gpa:3.4}]}},
 schedule:mode=>{lastSchedule=mode;return [{date:'30 ธ.ค.',title:'สอบกลางภาค OOP'}];}};
test('read exact current GPA and distinguish pending from zero',()=>{assert.match(ask('GPA ตอนนี้เท่าไหร่',read).text,/ยังไม่มีผลครบ/);assert.match(ask('GPAX เท่าไหร่',read).text,/3\.40/);assert.match(ask('GPA คืออะไร',read).text,/ถ่วงหน่วยกิต/);});
test('course scores with acronym and real zero, ambiguous course asks followup',()=>{const a=ask('คะแนน OOP เท่าไหร่',read);assert.match(a.text,/Object Oriented Programming/);assert.match(a.text,/0 \/ 10/);assert.match(a.text,/รอคะแนน/);assert.equal(a.actions[0].courseId,1);
 const b=ask('คะแนน Discrete เท่าไหร่',read);assert.match(b.text,/หลายวิชา/);assert.ok(b.followup);assert.equal(ask('1003',read,b.followup).actions[0].courseId,3);});
test('goal preview uses host plan and labels unreachable',()=>{const a=ask('เป้าหมาย GPAX 3.50 ทำได้ไหม',read);assert.deepEqual(lastPlan,{scope:'cum',goal:3.5});assert.match(a.text,/ยังไม่ถึงเป้าหมาย/);assert.match(a.text,/3\.40/);assert.match(a.text,/ยังไม่ได้เปลี่ยนเป้าหมาย/);assert.match(ask('เป้าหมาย 4.5',read).text,/0 ถึง 4/);});
test('lists courses and credits and schedule without writes',()=>{assert.match(ask('เทอมนี้มีกี่วิชา',read).text,/3 วิชา/);assert.match(ask('หน่วยกิตรวมเท่าไหร่',read).text,/6 หน่วยกิต/);assert.match(ask('งานวันนี้',read).text,/สอบกลางภาค/);assert.equal(lastSchedule,'today');ask('งานค้าง',read);assert.equal(lastSchedule,'overdue');});
test('knowledge and deep links across routes do not execute operations',()=>{for(const [q,id] of [['ส่งออก PDF ยังไง','pdf'],['เปิดปฏิทิน','calendar'],['เปิด BUU REG','reg'],['สำรองข้อมูลยังไง','data'],['ปรับ navbar ยังไง','nav'],['เปิดตั้งค่า','settings'],['เปิดรายวิชา','subjects'],['เปิดวิเคราะห์','analytics'],['เปิด OOP','subject'],['เปลี่ยนธีมยังไง','theme'],['ส่งออกปฏิทินยังไง','calendarExport'],['บัญชีซิงก์ยังไง','account']])assert.equal(ask(q,read).actions[0]?.id,id,q);});
test('no interception of existing mutation commands or access to hidden data',()=>{for(const q of ['เพิ่มวิชา OOP 3 หน่วยกิต','OOP กลางภาค 24/30','OOP กลางภาค ยังไม่ได้คะแนน','แก้คะแนนกลางภาค OOP เป็น 26','3 หน่วยกิต'])assert.equal(ask(q,read),null,q);assert.equal(ask('GPA เท่าไหร่',{...read,hidden:true}),null);assert.equal(ask('GPA เท่าไหร่',{...read,owner:null}),null);assert.match(ask('อากาศที่ญี่ปุ่นเป็นยังไง',read).text,/ยังไม่มีคำตอบ/);});
test('host shares goal engine; read-only UI buttons check owner and term',()=>{const app=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8'),ui=fs.readFileSync(new URL('../assistant-ui.js',import.meta.url),'utf8'),sw=fs.readFileSync(new URL('../unigrade-sw.js',import.meta.url),'utf8');assert.match(app,/computeGoalPlan\(goalScope\)/);assert.match(app,/computeGoalPlan\(scope,goal\)/);assert.match(app,/c\.owner!==owner\|\|c\.hidden\|\|c\.termId!==termId/);assert.match(ui,/host\.navigate\(a\.id==='coach'\?/);assert.match(sw,/assistant-knowledge\.js/);});

test('thinking feedback is bounded, disabled during reply and cancels on reset',()=>{
 const ui=fs.readFileSync(new URL('../assistant-ui.js',import.meta.url),'utf8'),html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8'),css=fs.readFileSync(new URL('../assistant.css',import.meta.url),'utf8');
 assert.match(ui,/thinking\.hidden=false;send\.disabled=true/);assert.match(ui,/},100\)/);assert.match(ui,/clearTimeout\(thinkingTimer\)/);assert.match(html,/id="assistant-thinking" role="status"/);assert.match(css,/@media\(prefers-reduced-motion:no-preference\)\s*\{\s*\.assistant-typing-dots/);
});

test('study planning keywords route to the conversational planner; local GPA and input never use it',()=>{
 for(const q of ['วางแผนการเรียน','ช่วยจัดตารางอ่านหนังสือ','ช่วยเตรียมสอบ','study plan'])assert.equal(ask(q,read).actions[0].id,'coach',q);
 assert.equal(ask('ประวัติแผนการอ่าน',read).actions[0].id,'coachHistory');
 assert.equal(ask('GPA ตอนนี้เท่าไหร่',read).actions[0].id,'dashboard');
 assert.equal(ask('เพิ่มวิชา OOP 3 หน่วยกิต',read),null);
});
test('chat and planning have separate consent scoped to owner and model',()=>{
 const ui=fs.readFileSync(new URL('../bluda-chat.js',import.meta.url),'utf8');
 assert.ok(ui.includes("c.owner+':bluda-v1:'+type+':'+model.value"));
 assert.ok(ui.includes("confirmConsent('chat'")&&ui.includes("confirmConsent('plan'"));
 assert.match(ui,/assistant-revoke/);assert.match(ui,/host.remove/);
 assert.doesNotMatch(ui,/innerHTML/);
});

test('generic Gemini questions, negated AI requests and local queries never offer AI analysis',()=>{
 for(const q of ['Gemini','Gemini คืออะไร','Gemini ใช้ไม่ได้','ถอนสิทธิ์ Gemini','แผนการเรียนคืออะไร','แผนการอ่านใช้ยังไง','What is Gemini','วางแผนการเรียนโดยไม่ใช้ Gemini','study plan without AI','ดู GPA โดยไม่ใช้ Gemini','วันสอบวันนี้','ส่งออก PDF ยังไง']){
  const result=ask(q,read);assert.ok(result,q);assert.ok(!result.actions.some(a=>a.id==='coach'),q);
 }
 assert.equal(ask('ดู GPA โดยไม่ใช้ Gemini',read).actions[0].id,'dashboard');
});
test('explicit study plan synonyms preserve the exact requested focus',()=>{
 for(const q of ['ช่วยจัดตารางทบทวนก่อนสอบ','ทำตารางอ่านหนังสือ 2 ชั่วโมง','วางแผนการเรียน OOP','plan my study','exam prep plan','อยากได้แผนเตรียมสอบ']){
  const result=ask(q,read);assert.equal(result.actions[0].id,'coach',q);assert.equal(result.actions[0].focus,q);
 }
});
import {weeklyHours,chatMessages} from '../bluda-chat.js';
test('plan steps use natural hours without a form and notes start off',()=>{
 const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
 assert.doesNotMatch(html,/id="gemini-form"|id="gemini-modal"/);
 assert.match(html,/id="assistant-model"/);
 assert.match(fs.readFileSync(new URL('../bluda-chat.js',import.meta.url),'utf8'),/includeNotes:false,search:false/);
 assert.equal(weeklyHours('วันละ 2 ชั่วโมง'),14);assert.equal(weeklyHours('6 ชม.'),6);
 for(const text of ['0','81','2 สัปดาห์'])assert.equal(weeklyHours(text),null);
});
test('bounded context holds only the latest five AI exchanges',()=>{
 const messages=chatMessages(Array.from({length:8},(_,i)=>[String(i),'a'.repeat(5000)]),'next');
 assert.equal(messages.length,11);assert.equal(messages[0].content,'3');assert.equal(messages[1].content.length,4000);
 assert.deepEqual(messages.at(-1),{role:'user',content:'next'});
});
test('short planning command asks which plan instead of falling back to Smart Input',()=>{
 for(const q of ['วางแผน','วางแผนหน่อย','ช่วยวางแผน','plan']){
  const result=ask(q,read);assert.deepEqual(result.actions.map(a=>a.id),['coach','targets']);assert.equal(result.actions[0].focus,'');
 }
});

