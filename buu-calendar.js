export function normalizeCalendar(calendar) {
  if(calendar == null)return null;
  const text=(v,n)=>String(v ?? '').replace(/[\u0000-\u001f]/g,' ').trim().slice(0,n);
  const date=v=>typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00\+07:00$/.test(v) && Number.isFinite(Date.parse(v));
  if(!/^\d{1,10}$/.test(calendar.groupId) || !/^[1-3]\/\d{4}$/.test(calendar.termKey) || !Array.isArray(calendar.events) || calendar.events.length>300 || !Number.isFinite(Date.parse(calendar.syncedAt)))throw new Error('ข้อมูลปฏิทิน REG ไม่ถูกต้อง');
  const [semester,year]=calendar.termKey.split('/');
  const events=calendar.events.map(e=>{
    if(!e || !text(e.title,500) || !date(e.start) || !date(e.end) || Date.parse(e.end)<Date.parse(e.start))throw new Error('รายการปฏิทิน REG ไม่ถูกต้อง');
    return {title:text(e.title,500),start:e.start,end:e.end};
  });
  return {groupId:String(calendar.groupId),groupName:text(calendar.groupName,160),termKey:calendar.termKey,syncedAt:new Date(calendar.syncedAt).toISOString(),events,
    sourceUrl:`https://reg.buu.ac.th/registrar/caledarstd.asp?schedulegroupid=${calendar.groupId}&acadyear=${year}&semester=${semester}`};
}

// REG uses midnight for date-only entries; keep them visible through that Thai date.
export function upcomingCalendar(calendar, now = new Date()) {
  if(!calendar)return [];
  return calendar.events.map(event=>{
    const start=Date.parse(event.start),end=Date.parse(event.end)+(event.end.includes('T00:00:00') ? 86399999 : 0);
    const ongoing=start<=now.getTime();
    return {...event,ongoing,sortAt:ongoing ? end : start,endAt:end,source:'reg'};
  }).filter(e=>e.endAt>=now.getTime()).sort((a,b)=>a.sortAt-b.sortAt || a.endAt-b.endAt);
}

// REG intervals may span multiple Thai dates; midnight end denotes the entire date.
export function calendarEventContainsDay(event, day) {
  if(!event || !/^\d{4}-\d{2}-\d{2}$/.test(day))return false;
  return event.start.slice(0,10)<=day && event.end.slice(0,10)>=day;
}
