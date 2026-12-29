// Pure weighted-GPA scenario engine. A plan is a mathematical scenario, not a prediction.
export function buildGpaPlans({ fixedPoints, fixedCredits, courses, goal, gradePoints }) {
  const grades = Object.keys(gradePoints).filter(g => Number.isFinite(gradePoints[g])).sort((a,b) => gradePoints[b]-gradePoints[a]);
  const rows = courses.map(course => {
    const allowed = grades.filter(g => !course.allowed || course.allowed.includes(g));
    const locked = allowed.includes(course.lock) ? course.lock : null;
    return { ...course, allowed: locked ? [locked] : allowed, locked };
  });
  const credits = fixedCredits + rows.reduce((n,r) => n+r.credits,0);
  if (!credits || rows.some(r => !r.allowed.length)) return { credits, max:null, min:null, plans:[], feasible:false };
  const total = choices => fixedPoints+rows.reduce((n,r,i)=>n+gradePoints[choices[i]]*r.credits,0);
  const maximum = rows.map(r=>r.allowed[0]);
  const minimum = rows.map(r=>r.allowed.at(-1));
  const max=total(maximum)/credits, min=total(minimum)/credits;
  const threshold = goal*credits;
  const enough = points => points >= threshold - 1e-8;
  if (!enough(total(maximum))) return { credits,max,min,feasible:false,plans:[{name:'คะแนนสูงสุดภายใต้เงื่อนไข',grades:maximum,gpa:max,reaches:false}] };
  const make = (mode) => {
    const indexes=rows.map((_,i)=>i);
    if (mode===1) indexes.sort((a,b)=>rows[a].credits-rows[b].credits || a-b);
    if (mode===2) indexes.sort((a,b)=>rows[b].credits-rows[a].credits || b-a);
    const choices=maximum.slice();
    let points=total(choices);
    const lower=i=>{
      const r=rows[i], next=r.allowed[r.allowed.indexOf(choices[i])+1];
      if (!next) return false;
      // For higher targets, avoid voluntarily trading a pass for unnecessarily low grades.
      // This is a presentation preference, not a claim about course difficulty.
      if (mode !== 0 && goal >= 2.5 && gradePoints[next] < 2) return false;
      const cost=(gradePoints[choices[i]]-gradePoints[next])*r.credits;
      if (!enough(points-cost)) return false;
      choices[i]=next;points-=cost;return true;
    };
    if (mode===0) { // Spread grade changes across courses, one step at a time.
      let changed=true;
      while (changed) { changed=false; for (const i of indexes) if(lower(i)) changed=true; }
    } else {
      for (const i of indexes) while(lower(i)) {}
    }
    return choices;
  };
  const equalCredits=rows.length>0&&rows.every(r=>r.credits===rows[0].credits);
  const balanced=make(0);
  let candidates=[0,1,2].map(mode=>({
    name:['กระจายระดับเกรด','เน้นเกรดสูงในวิชาหน่วยกิตมาก','เน้นเกรดสูงในวิชาหน่วยกิตน้อย'][mode],
    grades:mode===0?balanced:make(mode)
  }));
  if(equalCredits){
    // Same credits: use distinct grade distributions, not just permutations of the same set.
    const mix=balanced.slice(), alternatives=[];
    for(let i=0;i<rows.length&&alternatives.length<2;i++){
      const high=rows[i].allowed[rows[i].allowed.indexOf(mix[i])-1];
      if(!high)continue;
      for(let j=rows.length-1;j>i;j--){
        const low=rows[j].allowed[rows[j].allowed.indexOf(mix[j])+1];
        if(!low || (goal>=2.5&&gradePoints[low]<2))continue;
        const next=mix.slice();next[i]=high;next[j]=low;
        if(!enough(total(next)))continue;
        mix[i]=high;mix[j]=low;
        alternatives.push({name:'ทางเลือก '+(alternatives.length+1),grades:mix.slice()});break;
      }
    }
    candidates=[candidates[0],...alternatives,...candidates.slice(1).map((c,i)=>({...c,name:'ทางเลือก '+(i+1+alternatives.length)}))];
  }
  const seen=new Set(), plans=[];
  for (const candidate of candidates) {
    const key=(equalCredits?candidate.grades.slice().sort():candidate.grades).join('|');
    if (seen.has(key)) continue;
    seen.add(key);
    const points=total(candidate.grades);
    plans.push({...candidate,gpa:points/credits,reaches:enough(points)});
    if(plans.length===3)break;
  }
  return {credits,max,min,feasible:true,plans};
}
