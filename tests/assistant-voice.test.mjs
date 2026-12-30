import test from 'node:test';
import assert from 'node:assert/strict';
import {createVoiceInput} from '../assistant-voice.js';
import fs from 'node:fs';
function setup(){
 let availability='available',instance,allowed=true,installed=0,starts=0;
 const states=[],texts=[],queries=[];
 class Recognition{
  processLocally=false;
  static async available(o){queries.push(o);return availability;}
  static async install(o){queries.push(o);installed++;availability='available';return true;}
  start(){starts++;instance=this;this.onstart();}
  stop(){this.stopped=true;}
  abort(){this.aborted=true;}
 }
 const controller=createVoiceInput({Recognition,onState:s=>states.push(s),onText:t=>texts.push(t),canListen:()=>allowed});
 return {controller,states,texts,queries,set availability(v){availability=v;},set allowed(v){allowed=v;},get installed(){return installed;},get instance(){return instance;},get starts(){return starts;}};
}
function result(text,isFinal=true){return Object.assign([{transcript:text}],{isFinal});}
test('local recognition supports language and only appends final transcript once',async()=>{
 const x=setup();await x.controller.start('th-TH');
 assert.equal(x.instance.lang,'th-TH');assert.equal(x.instance.processLocally,true);assert.equal(x.controller.phase,'listening');
 assert.deepEqual(x.queries,[{langs:['th-TH'],processLocally:true}]);
 x.instance.onresult({resultIndex:0,results:[result('เพิ่มวิชา',false)]});assert.deepEqual(x.texts,[]);
 x.instance.onresult({resultIndex:0,results:[result('เพิ่มวิชา OOP 3 หน่วยกิต')]});
 x.instance.onresult({resultIndex:0,results:[result('เพิ่มวิชา OOP 3 หน่วยกิต')]});
 assert.deepEqual(x.texts,['เพิ่มวิชา OOP 3 หน่วยกิต']);x.instance.onend();assert.equal(x.controller.phase,'idle');
 await x.controller.start('en-US');assert.equal(x.instance.lang,'en-US');
});
test('download is explicit and uses only local language pack',async()=>{
 const x=setup();x.availability='downloadable';await x.controller.start('th-TH');assert.equal(x.controller.phase,'download');assert.equal(x.starts,0);assert.equal(x.installed,0);
 await x.controller.install('th-TH');assert.equal(x.installed,1);assert.equal(x.starts,1);assert.ok(x.queries.every(q=>q.processLocally));
});
test('remote-only or unsupported recognition never starts microphone',async()=>{
 let starts=0,latest;
 class Remote{start(){starts++;}}
 const c=createVoiceInput({Recognition:Remote,onState:s=>latest=s,onText:()=>assert.fail()});
 await c.start('th-TH');assert.equal(latest.phase,'fallback');assert.equal(starts,0);
 const x=setup();x.availability='unavailable';await x.controller.start('th-TH');assert.equal(x.starts,0);assert.equal(x.controller.phase,'fallback');
});
test('stop retains a final fragment; cancel and owner changes discard late callbacks',async()=>{
 const x=setup();await x.controller.start('th-TH');const first=x.instance;x.controller.stop();assert.equal(first.stopped,true);
 first.onresult({resultIndex:0,results:[result('งาน 8 เต็ม 10')]});assert.equal(x.texts.length,1);
 x.controller.cancel();assert.equal(first.aborted,true);first.onresult({resultIndex:0,results:[result('late')]});assert.equal(x.texts.length,1);
 await x.controller.start('th-TH');x.allowed=false;x.instance.onresult({resultIndex:0,results:[result('private')]});assert.equal(x.texts.length,1);
});
test('permission denial clears listening status without changing draft',async()=>{
 const x=setup();await x.controller.start('th-TH');x.instance.onerror({error:'not-allowed'});assert.equal(x.controller.phase,'error');assert.deepEqual(x.texts,[]);
 x.instance.onend();assert.equal(x.controller.phase,'error');
});
test('cancel during availability check cannot start stale recognition',async()=>{
 const x=setup();const pending=x.controller.start('th-TH');x.controller.cancel();await pending;assert.equal(x.starts,0);
});
test('voice is an editable draft and is included in offline public shell',()=>{
 const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8'),ui=fs.readFileSync(new URL('../assistant-ui.js',import.meta.url),'utf8'),sw=fs.readFileSync(new URL('../unigrade-sw.js',import.meta.url),'utf8');
 assert.match(html,/id="assistant-mic"[^>]+aria-pressed="false"/);assert.match(html,/id="assistant-voice-status" role="status"/);assert.match(ui,/onText:text=>\{input\.value=/);
 assert.match(sw,/'\.\/assistant-voice\.js'/);assert.match(ui,/visibilitychange/);
});
