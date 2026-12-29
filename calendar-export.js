const isoDate = /^\d{4}-\d{2}-\d{2}$/;
export const isCalendarDate = value => typeof value === 'string' && isoDate.test(value) && Number.isFinite(Date.parse(value+'T00:00:00Z')) && new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;
const compactDate = value => value.replaceAll('-','');
const nextDay = value => new Date(Date.parse(value+'T00:00:00Z')+86400000).toISOString().slice(0,10);
const utc = value => new Date(value).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
const text = value => String(value ?? '').replaceAll('\\','\\\\').replace(/\r\n|\r|\n/g,'\\n').replaceAll(';','\\;').replaceAll(',','\\,');
export function foldIcsLine(line){
  const encoder=new TextEncoder(),lines=[];let current='',size=0;
  for(const char of line){const bytes=encoder.encode(char).length;if(size+bytes>75){lines.push(current);current=' ';size=1;}current+=char;size+=bytes;}
  lines.push(current);return lines.join('\r\n');
}
export function collectCalendarEvents({calendar,term},{includeReg=true,includeCourse=true,includePast=false,now=new Date()}={}){
  const events=[];
  if(includeReg && calendar){
    for(const event of calendar.events){
      const allDay=event.start.includes('T00:00:00') && event.end.includes('T00:00:00');
      const endAt=Date.parse(event.end)+(event.end.includes('T00:00:00')?86399999:0);
      if(!includePast && endAt<now.getTime())continue;
      events.push({key:`reg:${calendar.groupId}:${calendar.termKey}:${event.title}:${event.start}`,title:event.title,
        start:allDay?event.start.slice(0,10):event.start,end:allDay?nextDay(event.end.slice(0,10)):event.end.includes('T00:00:00')?new Date(endAt+1).toISOString():event.end,
        allDay,description:`BUU REG · ${calendar.groupName} · ภาคเรียน ${calendar.termKey}`,url:calendar.sourceUrl});
    }
  }
  if(includeCourse && term){
    for(const subject of term.subjects || [])for(const category of subject.categories || [])for(const item of category.items || []){
      if(!isCalendarDate(item.deadline))continue;
      if(!includePast && item.completed===true)continue;
      if(!includePast && Date.parse(item.deadline+'T23:59:59+07:00')<now.getTime())continue;
      events.push({key:`course:${term.id}:${subject.id}:${category.id}:${item.id}`,title:`${item.name || 'กำหนดส่งงาน'} · ${subject.name}`,
        start:item.deadline,end:nextDay(item.deadline),allDay:true,description:`UniGrade · ${term.name} · ${category.name || 'งานและสอบ'}`});
    }
  }
  return [...new Map(events.map(event=>[event.key,event])).values()].sort((a,b)=>a.start.localeCompare(b.start));
}
export async function buildCalendarIcs(events,now=new Date()){
  if(!events.length)throw new Error('ไม่มีรายการสำหรับส่งออก');
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//UniGrade//Academic Schedule//TH','CALSCALE:GREGORIAN','X-WR-CALNAME:UniGrade','X-WR-TIMEZONE:Asia/Bangkok'];
  for(const event of events){
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(event.key));
    const uid=Array.from(new Uint8Array(digest)).map(b=>b.toString(16).padStart(2,'0')).join('');
    lines.push('BEGIN:VEVENT',`UID:${uid}@unigrade`,`DTSTAMP:${utc(now)}`,`SUMMARY:${text(event.title)}`,`DESCRIPTION:${text(event.description)}`,'CLASS:PRIVATE','TRANSP:TRANSPARENT');
    if(event.allDay){lines.push(`DTSTART;VALUE=DATE:${compactDate(event.start)}`,`DTEND;VALUE=DATE:${compactDate(event.end)}`);}
    else{lines.push(`DTSTART:${utc(event.start)}`);if(Date.parse(event.end)>Date.parse(event.start))lines.push(`DTEND:${utc(event.end)}`);}
    if(event.url){const url=new URL(event.url);if(url.origin==='https://reg.buu.ac.th' && url.pathname==='/registrar/caledarstd.asp')lines.push(`URL:${url.href}`);}
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');return lines.map(foldIcsLine).join('\r\n')+'\r\n';
}
