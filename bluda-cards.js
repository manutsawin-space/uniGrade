const titles={
 addCourse:'เพิ่มรายวิชา', editCourse:'แก้ไขรายวิชา', deleteCourse:'ลบรายวิชา',
 addItem:'เพิ่มงานหรือคะแนน', editItem:'แก้ไขงานหรือคะแนน', deleteItem:'ลบรายการ',
 forecast:'ล็อกเกรดจำลอง', target:'ปรับเป้าหมาย', profile:'แก้ไขโปรไฟล์',
 addTerm:'เพิ่มเทอม',renameTerm:'เปลี่ยนชื่อเทอม',switchTerm:'เปลี่ยนเทอม',menu:'ปรับแถบเมนู',
 simulate:'ผลจำลองเกรด',plan:'ผลคำนวณเป้าหมาย'
};
const fields={name:'ชื่อ',credits:'หน่วยกิต',score:'คะแนน',maxScore:'คะแนนเต็ม',weight:'น้ำหนัก (%)',completed:'สถานะ',deadline:'กำหนดส่ง',note:'โน้ต',goalGrade:'เกรดเป้าหมาย',quickGrade:'เกรดที่กรอก',gpa:'GPA',gpax:'GPAX',grade:'เกรดจำลอง'};
const display=v=>v==null||v===''?'—':typeof v==='boolean'?(v?'เสร็จแล้ว':'ยังไม่เสร็จ'):String(v);
export function describeAction(a,c){
 if(a.op==='batch')return {title:'บันทึกหลายรายการ',scope:c.termName,danger:a.actions?.some(x=>x.op?.startsWith('delete'))};
 const s=c.subjects.find(x=>x.id===a.courseId);
 const cat=s?.categories.find(x=>x.id===a.categoryId);
 const item=cat?.items.find(x=>x.id===a.itemId);
 const old=a.op==='editItem'?item:a.op==='editCourse'?s:null;
 const changes=Object.entries(a.values||{}).filter(([k])=>Object.hasOwn(fields,k)).map(([k,v])=>[fields[k],old?display(old[k])+' → '+display(v):display(v)]);
 const onlyScore=a.op==='editItem'&&changes.length===1&&Object.hasOwn(a.values,'score');
 const description=onlyScore&&item?'คะแนนเต็ม '+item.maxScore+' · น้ำหนัก '+item.weight+'% ของวิชา':undefined;
 return {title:onlyScore?'แก้ไขคะแนน':titles[a.op],description,danger:a.op.startsWith('delete'),changes,
  scope:[c.termName,s?.name,cat?.name,item?.name].filter(Boolean).join(' · ')};
}
export function actionCard(row,bar,{title='เลือกขั้นตอนถัดไป',description,scope='',changes=[],danger=false,neutral=false,state=''}={}){
 const bubble=row.querySelector('.assistant-reply');
 const node=(tag,cls,text)=>{const el=document.createElement(tag);el.className=cls;el.textContent=text;return el;};
 const content=node('div','bluda-description',description??bubble.textContent);
 bubble.replaceChildren();
 bubble.classList.add('bluda-card');
 if(danger)bubble.classList.add('is-danger');
 if(neutral)bubble.classList.add('is-neutral');
 const heading=node('div','bluda-card-heading','');
 heading.append(node('strong','bluda-card-title',title),node('span','bluda-state',state));
 bubble.append(heading);
 if(scope)bubble.append(node('small','bluda-scope',scope));
 bubble.append(content);
 if(changes.length){
   const dl=node('dl','bluda-changes','');
   for(const [label,value] of changes)dl.append(node('dt','',label),node('dd','',value));
   bubble.append(dl);
 }
 if(bar)bubble.append(bar);
}
export function finishCard(bar,label){
 if(!bar)return;
 const state=bar.parentElement?.querySelector('.bluda-state');
 bar.parentElement?.querySelector('.bluda-dismiss')?.remove();
 for(const field of bar.parentElement?.querySelectorAll('textarea,input')||[])field.disabled=true;
 if(state)state.textContent=label;
 bar.remove();
}

