const check = condition => {
  if (!condition) throw Error('ตรวจสอบวิชา หมวด คะแนน น้ำหนัก และวันที่อีกครั้ง ยังไม่ได้แก้ข้อมูล');
};
const number = (v,min,max) => Number.isFinite(v) && v>=min && v<=max;
const validName = v => typeof v==='string' && v.trim() && v.length<=120 && !/[\u0000-\u001f\u202a-\u202e]/.test(v);

// Only modify a private copy. The host rechecks the account and revision at commit.
export function prepareAction(action,ctx,api) {
  check(action&&typeof action==='object'&&!Array.isArray(action));
  const {op,courseId,categoryId,itemId,termId,values:v={}}=action;
  if(op==='batch'){
    check(Array.isArray(action.actions)&&action.actions.length>0&&action.actions.length<=20);
    let signature=ctx.signature;const summaries=[];
    for(const a of action.actions){
      check(a&&a.op!=='batch'&&a.op!=='switchTerm'&&a.op!=='deleteTerm');
      const p=prepareAction(a,{...ctx,signature},api);check(p.next&&!p.answer);
      signature=JSON.stringify(p.next);summaries.push(p.summary);
    }
    return {next:JSON.parse(signature),summary:summaries.map((x,i)=>(i+1)+'. '+x).join('\n'),destructive:action.actions.some(a=>a.op.startsWith('delete'))};
  }
  const next=JSON.parse(ctx.signature);
  const term=next.terms.find(t=>t.id===(termId??ctx.termId));
  check(term);
  const s=term.subjects.find(x=>x.id===courseId);
  const fields=allowed=>{
    check(v && typeof v==='object' && !Array.isArray(v) && Object.keys(v).length &&
      Object.keys(v).every(k=>allowed.includes(k)));
    if ('name' in v) check(validName(v.name));
  };
  let summary;
  if(op==='plan'){
    fields(['gpa','gpax']);
    const cumulative='gpax' in v, goal=cumulative?v.gpax:v.gpa;
    check(number(goal,0,4) && Object.keys(v).length===1);
    const p=api.plan(cumulative?'cum':'term',goal);
    if(p.max==null)return {answer:'ยังมีข้อมูลไม่พอคำนวณ กรุณาตรวจสอบหน่วยกิต'};
    const lines=p.plans.slice(0,3).map(x=>x.gpa.toFixed(2)+' · '+x.grades.map((g,i)=>p.courses[i].name+' '+g).join(', '));
    return {answer:[(cumulative?'GPAX':'GPA')+' เป้าหมาย '+goal+' · สูงสุด '+p.max.toFixed(2),
      p.feasible?'แผนที่ถึงเป้าหมาย':'ยังไม่ถึงเป้าหมาย',...lines].join('\n')};
  }
  if(op==='deleteTerm'){
    check(next.terms.length>1);next.terms=next.terms.filter(t=>t!==term);
    if(next.currentTermId===term.id)next.currentTermId=next.terms[0].id;
    summary='ลบเทอม '+term.name+' รวม '+term.subjects.length+' วิชา';
  }else if(op==='clearForecast'){
    if(courseId!=null){check(s);if(term.forecastGrades)delete term.forecastGrades[s.id];summary='ปลดล็อกเกรดจำลอง '+s.name;}
    else{delete term.forecastGrades;summary='ล้างเกรดจำลองทั้งเทอม';}
  }else if(op==='regAuto'){
    fields(['enabled']);check(typeof v.enabled==='boolean'&&next.regSync?.remembered);
    next.regSync.enabled=v.enabled;summary=(v.enabled?'เปิด':'ปิด')+' อัปเดต REG อัตโนมัติ';
  }else if(op==='switchTerm'){
    fields(['termId']);
    const dest=next.terms.find(t=>t.id===v.termId);
    check(dest);next.currentTermId=dest.id;summary='เลือกเทอม '+dest.name;
  }else if(op==='addTerm'||op==='renameTerm'){
    fields(['name']);check(v.name.length<=80);
    if(op==='addTerm'){
      check(next.terms.length<50);
      next.terms.push({id:api.generateId(),name:v.name.trim(),subjects:[]});
      summary='เพิ่มเทอม '+v.name;
    }else{term.name=v.name.trim();summary='เปลี่ยนชื่อเทอมเป็น '+v.name;}
  }else if(op==='menu'){
    fields(['pages']);
    check(Array.isArray(v.pages)&&JSON.stringify(api.normalizeNav(v.pages))===JSON.stringify(v.pages));
    next.mobileNav=v.pages;summary='ตั้งเมนู '+v.pages.join(', ');
  }else if(op==='target'){
    fields(['gpa','gpax']);
    if('gpa' in v){check(number(v.gpa,0,4));term.gpaTarget=v.gpa;}
    if('gpax' in v){check(number(v.gpax,0,4));next.gpaxTarget=v.gpax;}
    summary='ตั้งเป้าหมาย '+Object.entries(v).map(([k,val])=>k.toUpperCase()+' '+val).join(' · ');
  }else if(op==='profile'){
    fields(['name']);check(v.name.length<=80);
    next.profileName=v.name.trim();summary='เปลี่ยนชื่อเป็น '+next.profileName;
  }else if(op==='addCourse'){
    fields(['name','credits','regCode','quickGrade','note','goalGrade']);
    check(v.name && number(v.credits,0,20) && term.subjects.length<500 && !term.subjects.some(o=>o.name.trim()===v.name.trim()));
    if('regCode' in v)check(/^\d{6,12}$/.test(v.regCode)&&!term.subjects.some(o=>o.regCode===v.regCode));
    if('quickGrade' in v)check([...api.GRADES,'S','U','W','I','P','NP','AU','IP','V','T'].includes(v.quickGrade));
    if('goalGrade' in v)check(api.GRADES.includes(v.goalGrade)&&v.goalGrade!=='F');
    if('note' in v)check(typeof v.note==='string'&&v.note.length<=2000);
    term.subjects.push(api.normalizeSubject({...v,quickMode:!!v.quickGrade,categories:api.newCourseCategories()}));
    summary='เพิ่มวิชา '+v.name+' '+v.credits+' หน่วยกิต';
  }else{
    check(s);
    summary=s.name+' (#'+s.id+') · ';
    if(op==='finalNeeded'){
      fields(['grade']);check(api.GRADES.includes(v.grade));
      const r=api.finalNeeded(s,v.grade);return {answer:s.name+' · '+r.label+' '+r.value+'\n'+r.note};
    }
    if(op==='scale'){
      fields(['boundaries']);const b=v.boundaries;
      if(b===null){delete s.customBoundaries;summary+='คืนเกณฑ์มาตรฐาน';}
      else{check(b&&typeof b==='object'&&Object.keys(b).every(g=>api.GRADES.includes(g)));
        const merged={...api.boundaries(s),...b};check(api.validBoundaries(merged));s.customBoundaries=merged;summary+='เกณฑ์ '+Object.entries(merged).map(([g,n])=>g+' ≥ '+n).join(' · ');}
    }else if(op==='addCategory'){
      fields(['name','type']);check(['assignment','midterm','final'].includes(v.type)&&s.categories.length<12&&!s.quickMode&&!s.categories.some(c=>c.name===v.name));
      s.categories.push({id:api.generateId(),name:v.name,type:v.type,items:[]});summary+='เพิ่มหมวด '+v.name;
    }else if(op==='editCategory'||op==='deleteCategory'){
      const cat=s.categories.find(x=>x.id===categoryId);check(cat&&!s.quickMode);
      if(op==='deleteCategory'){s.categories=s.categories.filter(x=>x!==cat);summary+='ลบหมวด '+cat.name+' พร้อม '+cat.items.length+' รายการ';}
      else{fields(['name','type']);if('type' in v)check(['assignment','midterm','final'].includes(v.type));Object.assign(cat,v);summary+='แก้หมวด '+cat.name;}
    }else if(op==='simulate'){
      fields(['grade']);check(api.GRADES.includes(v.grade));
      Object.assign(s,{quickMode:true,quickGrade:v.grade});
      return {answer:summary+'ถ้าได้ '+v.grade+' GPA เทอมนี้รวมวิชาที่มีเกรดแล้ว '+(api.calcTermGPA(term).gpa?.toFixed(2)??'—')+' (จำลองเท่านั้น)'};
    }
    else if(op==='forecast'){
      fields(['grade']);check(api.GRADES.includes(v.grade));
      term.forecastGrades={...term.forecastGrades,[s.id]:v.grade};
      summary+='ล็อกเกรดจำลอง '+v.grade;
    }else if(op==='deleteCourse'){
      term.subjects.splice(term.subjects.indexOf(s),1);
      if(term.forecastGrades)delete term.forecastGrades[s.id];
      summary+='ลบวิชาพร้อมคะแนน งาน และวันสอบทั้งหมด';
    }else if(op==='editCourse'){
      fields(['name','credits','goalGrade','note','quickGrade','quickMode','regCode']);
      if('regCode' in v)check(v.regCode===''||/^\d{6,12}$/.test(v.regCode)&&!term.subjects.some(o=>o!==s&&o.regCode===v.regCode));
      if('name' in v)check(!term.subjects.some(o=>o!==s&&o.name.trim()===v.name.trim()));
      if('quickMode' in v)check(typeof v.quickMode==='boolean');
      if('note' in v)check(typeof v.note==='string'&&v.note.length<=2000);
      if('quickGrade' in v){
        check(v.quickGrade===null||[...api.GRADES,'S','U','W','I','P','NP','AU','IP','V','T'].includes(v.quickGrade));
        s.quickMode=true;
        summary+='ใช้เกรดตรงแทนคะแนนย่อย · ';
      }
      if('credits' in v)check(number(v.credits,0,20));
      if('goalGrade' in v)check(api.GRADES.includes(v.goalGrade)&&v.goalGrade!=='F');
      Object.assign(s,v);summary+='แก้ไข '+Object.entries(v).map(([k,val])=>({name:'ชื่อ',credits:'หน่วยกิต',goalGrade:'เป้าหมาย',quickGrade:'เกรด',note:'โน้ต',quickMode:'โหมดเกรดตรง',regCode:'รหัสวิชา'})[k]+' '+val).join(' · ');
    }else{
      const cat=s.categories.find(x=>x.id===categoryId);
      check(cat && !s.quickMode);
      const old=cat.items.find(x=>x.id===itemId);
      summary+=cat.name+' · ';
      if(op==='deleteItem'){
        check(old);cat.items.splice(cat.items.indexOf(old),1);
        summary+='ลบ '+old.name+' (#'+old.id+') '+old.score+'/'+old.maxScore+' '+old.deadline;
      }else{
        check(op==='addItem'?cat.items.length<100:op==='editItem' && old);
        fields(['name','score','maxScore','weight','deadline','completed','locked']);
        const item={...(op==='editItem'?old:{id:api.generateId(),locked:true,score:'',maxScore:100,weight:0,deadline:''}),...v};
        check(validName(item.name) && number(item.maxScore,.01,100000) &&
          (item.score===''||number(item.score,0,item.maxScore)) && number(item.weight,0,100) &&
          (item.deadline===''||api.isCalendarDate(item.deadline)) &&
          (!('completed' in item)||typeof item.completed==='boolean')&&(!('locked' in item)||typeof item.locked==='boolean'));
        if(op==='addItem'){cat.items.push(item);summary+='เพิ่ม ';}
        else{summary+='แก้ '+old.name+' (#'+old.id+') เป็น ';Object.assign(old,item);}
        check(api.scoreProgress(s).allocated<=100.001);
        summary+=item.name+' '+(item.score===''?'รอคะแนน':item.score)+'/'+item.maxScore+' น้ำหนัก '+item.weight+'% วันกำหนด '+(item.deadline||'ไม่มี')+(item.completed?' เสร็จแล้ว':' ยังไม่เสร็จ');
      }
    }
  }
  return {summary:(term.name||'เทอม')+' · '+summary,next,destructive:op.startsWith('delete')};
}

