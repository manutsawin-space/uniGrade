import test from 'node:test';
import assert from 'node:assert/strict';
import {collectCalendarEvents,buildCalendarIcs} from '../calendar-export.js';
const term={id:1,name:'Demo',subjects:[{id:2,name:'Demo course',categories:[{id:3,name:'Tasks',items:[
 {id:4,name:'Done future',deadline:'2027-06-01',completed:true},
 {id:5,name:'Pending future',deadline:'2027-06-02',score:''},
 {id:6,name:'Overdue',deadline:'2027-05-01',score:0}
]}]}]};
test('upcoming exports exclude completed tasks, full export retains all dates',()=>{
 const now=new Date('2027-05-15T12:00:00+07:00');
 assert.deepEqual(collectCalendarEvents({term},{now}).map(e=>e.start),['2027-06-02']);
 assert.deepEqual(collectCalendarEvents({term},{now,includePast:true}).map(e=>e.start),['2027-05-01','2027-06-01','2027-06-02']);
});
test('date-only Bangkok cutoff and ICS all-day exclusive end',async()=>{
 const atEnd=new Date('2027-06-02T23:59:59+07:00');
 const events=collectCalendarEvents({term},{now:atEnd});
 assert.equal(events.length,1);
 assert.equal(events[0].end,'2027-06-03');
 const ics=await buildCalendarIcs(events,atEnd);
 assert.match(ics,/DTSTART;VALUE=DATE:20270602\r\nDTEND;VALUE=DATE:20270603/);
 assert.equal(collectCalendarEvents({term},{now:new Date('2027-06-03T00:00:00+07:00')}).length,0);
});
import {calendarEventContainsDay} from '../buu-calendar.js';
test('calendar marks every day of a multi-day REG event including date-only end',()=>{
 const event={start:'2027-05-01T10:00:00+07:00',end:'2027-05-04T00:00:00+07:00'};
 assert.equal(calendarEventContainsDay(event,'2027-04-30'),false);
 for(const day of ['2027-05-01','2027-05-02','2027-05-03','2027-05-04'])assert.equal(calendarEventContainsDay(event,day),true);
 assert.equal(calendarEventContainsDay(event,'2027-05-05'),false);
});
