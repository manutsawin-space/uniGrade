import test from 'node:test';
import assert from 'node:assert/strict';
import {buildGpaPlans} from '../gpa-planner.js';
const gradePoints={A:4,'B+':3.5,B:3,'C+':2.5,C:2,'D+':1.5,D:1,F:0,W:null,S:null};
const run=(courses,goal=3.5,fixedCredits=0,fixedPoints=0)=>buildGpaPlans({courses,goal,fixedCredits,fixedPoints,gradePoints});
const verify=(result,courses,goal,fixedCredits=0,fixedPoints=0)=>{
  for(const plan of result.plans){
    const points=fixedPoints+courses.reduce((sum,c,i)=>sum+c.credits*gradePoints[plan.grades[i]],0);
    assert.ok(Math.abs(plan.gpa-points/(fixedCredits+courses.reduce((s,c)=>s+c.credits,0)))<1e-9);
    assert.equal(plan.reaches,plan.gpa>=goal-1e-9);
    assert.ok(courses.every((c,i)=>!c.lock||c.lock===plan.grades[i]));
  }
};
test('3.50 with different credit weights returns distinct mixed grade sets',()=>{
  const courses=[{credits:3},{credits:3},{credits:2},{credits:1}];const r=run(courses);
  assert.equal(r.plans.length,3);assert.ok(r.plans.some(p=>new Set(p.grades).size>1));assert.ok(r.plans.every(p=>!p.grades.includes('F')));verify(r,courses,3.5);
});
test('locked C and awarded grades remain unchanged',()=>{
  const courses=[{credits:1,lock:'C'},{credits:3},{credits:3}];const r=run(courses,3.2,3,9);
  assert.ok(r.feasible);verify(r,courses,3.2,3,9);
});
test('unreachable cumulative goal displays highest possible and labels missing goal',()=>{
  const courses=[{credits:3},{credits:1,lock:'B'}];const r=run(courses,3.5,20,40);
  assert.equal(r.feasible,false);assert.equal(r.max,55/24);assert.equal(r.plans[0].reaches,false);verify(r,courses,3.5,20,40);
});
test('known partial scores constrain candidate range',()=>{
  const courses=[{credits:3,allowed:['B','C+','C']},{credits:3,allowed:['A','B+']}];
  const r=run(courses,3.5);assert.equal(r.max,3.5);assert.equal(r.plans.length,1);verify(r,courses,3.5);
});
test('no GPA-bearing credits produces no fictitious zero',()=>{const r=run([]);assert.equal(r.max,null);assert.equal(r.plans.length,0)});
test('completed GPA including F is fixed, rounding never makes a shortfall pass',()=>{
  const r=run([{credits:1}],3.34,2,6);assert.equal(r.max,10/3);assert.equal(r.feasible,false);
});
test('property check: plans respect locks and weighted credits for 500 inputs',()=>{
  for(let i=1;i<=500;i++){
    const courses=Array.from({length:i%11+1},(_,j)=>({credits:(i+j)%5+1,...(j===1?{lock:'B'}:{})}));
    const goal=(i%401)/100,fc=i%12,fp=fc*2.5;
    const r=run(courses,goal,fc,fp);verify(r,courses,goal,fc,fp);
    assert.equal(r.feasible,r.max>=goal-1e-9);assert.equal(new Set(r.plans.map(p=>p.grades.join(','))).size,r.plans.length);
  }
});
test('equal credits show distinct grade distributions rather than only permutations',()=>{
 const courses=Array.from({length:4},()=>({credits:3}));
 const r=run(courses);assert.equal(r.plans.length,3);
 assert.equal(new Set(r.plans.map(p=>p.grades.slice().sort().join(','))).size,3);
 assert.ok(r.plans.some(p=>p.grades.includes('A')&&p.grades.includes('B')));
 verify(r,courses,3.5);
});
