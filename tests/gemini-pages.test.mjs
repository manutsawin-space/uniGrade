import test from 'node:test';
import assert from 'node:assert/strict';
import {createGeminiPagesHandler} from '../server/gemini-pages-http.mjs';
import {onRequest} from '../functions/api/ai/analyze.js';
const url='https://unigpa.pages.dev/api/ai/analyze',env={GOOGLE_GENERATIVE_AI_API_KEY:'fake-secret',GEMINI_MODEL:'example-model',GEMINI_ENABLE_SEARCH:'true'};
const req=(method='GET',body,headers={})=>new Request(url,{method,headers:{Origin:new URL(url).origin,'Content-Type':'application/json',...headers},...(body===undefined?{}:{body:JSON.stringify(body)})});
test('live route implementation reports missing secret and never returns key in GET',async()=>{
 const missing=await onRequest({request:req(),env:{}});assert.equal(missing.status,200);assert.deepEqual(await missing.json(),{configured:false,searchAvailable:false});
 const ready=await onRequest({request:req(),env});assert.deepEqual(await ready.json(),{configured:true,searchAvailable:true});assert.match(ready.headers.get('cache-control'),/no-store/);
});
test('rejects wrong origin, consent, content type, oversize and missing key without invoking model',async()=>{
 let calls=0;const handler=createGeminiPagesHandler({load:async()=>{calls++;throw Error('unexpected');}});
 assert.equal((await handler({request:req('POST',{consent:true},{Origin:'https://other.test'}),env})).status,403);
 assert.equal((await handler({request:req('POST',{consent:false}),env})).status,400);
 assert.equal((await handler({request:req('POST',{consent:true},{'Content-Type':'text/plain'}),env})).status,415);
 assert.equal((await handler({request:req('POST',{consent:true,text:'x'.repeat(250001)}),env})).status,413);
 assert.equal((await handler({request:req('POST',{consent:true}),env:{}})).status,503);assert.equal(calls,0);
});
test('valid request forwards explicit server settings, validates input and permits repeated calls',async()=>{
 let calls=0;const handler=createGeminiPagesHandler({now:()=>100000,load:async()=>({coachInput:{safeParse:b=>({success:b.valid===true,data:b})},generateCoachReport:async(data,opts)=>{calls++;assert.equal(opts.apiKey,env.GOOGLE_GENERATIVE_AI_API_KEY);assert.equal(opts.modelId,'example-model');assert.equal(opts.searchEnabled,true);return {report:{headline:'Demo'},courseCount:1};}})});
 assert.equal((await handler({request:req('POST',{consent:true}),env})).status,400);
 const ok=await handler({request:req('POST',{consent:true,valid:true}),env});assert.equal(ok.status,200);assert.equal((await ok.json()).report.headline,'Demo');
 assert.equal((await handler({request:req('POST',{consent:true,valid:true}),env})).status,200);assert.equal(calls,2);
});
test('provider quota, permissions and missing model return actionable safe errors',async()=>{
 for(const [error,status,code] of [[429,429,'AI_QUOTA'],[403,503,'AI_AUTH'],[404,503,'AI_MODEL'],[500,502,'AI_UNAVAILABLE']]){
  const h=createGeminiPagesHandler({load:async()=>({coachInput:{safeParse:b=>({success:true,data:b})},generateCoachReport:async()=>{throw Object.assign(Error('private-secret'),{statusCode:error});}})});
  const r=await h({request:req('POST',{consent:true}),env});assert.equal(r.status,status);const b=await r.json();assert.equal(b.code,code);assert.ok(!JSON.stringify(b).includes('private-secret'));
 }
});


import {routes,firstAvailable,externalPart} from '../server/coach-routing.mjs';
import {generateCoachReport} from '../server/gemini-coach.mjs';
const all={...env,AI:{run:async()=>({response:'{}'})},GROQ_API_KEY:'test'};
test('four routes, legacy consent stays on Google, search stays on Google',()=>{
 assert.deepEqual(routes(all,'auto').map(x=>x.model),['@cf/meta/llama-3.3-70b-instruct-fp8-fast','openai/gpt-oss-120b','qwen/qwen3.8-27b','example-model']);
 assert.deepEqual(routes(all),routes(all,'auto',true));
 assert.equal(routes(all,'qwen/qwen3.8-27b').length,1);
 assert.deepEqual(routes(all,'unknown'),[]);
});
test('quota, timeout and outage advance to Gemini, bad input stops immediately',async()=>{
 const calls=[];
 const result=await firstAvailable(routes(all,'auto'),async r=>{
   calls.push(r.model);
   if(calls.length===2)throw new DOMException('timeout','TimeoutError');
   if(calls.length<4)throw Object.assign(Error(),{status:calls.length===1?429:503});
   return r.model;
 });
 assert.equal(result,'example-model');assert.equal(calls.length,4);
 let count=0;
 await assert.rejects(firstAvailable(routes(all,'auto'),async()=>{count++;throw Object.assign(Error(),{status:400});}));
 assert.equal(count,1);
});
test('Groq auth skips sibling, canceled requests never advance',async()=>{
 const calls=[];
 await firstAvailable(routes(all,'auto'),async r=>{calls.push(r.provider);if(r.provider!=='google')throw Object.assign(Error(),{status:401});});
 assert.deepEqual(calls,['cloudflare','groq','google']);
 await assert.rejects(firstAvailable(routes(all,'auto'),async()=>calls.push('bad'),AbortSignal.abort()),{name:'AbortError'});
 assert.equal(calls.length,3);
});
test('Groq adapter returns parsed JSON and uses fixed endpoint',async()=>{
 const result=await externalPart(routes(all,'auto')[2],all,[],{parse:x=>x},undefined,async(url,opts)=>{
   assert.equal(url,'https://api.groq.com/openai/v1/chat/completions');
   assert.equal(JSON.parse(opts.body).model,'qwen/qwen3.8-27b');
   return Response.json({choices:[{message:{content:'{"ok":true}'}}]});
 });
 assert.equal(result.output.ok,true);
});
test('Cloudflare only can build a validated report without a Google key',async()=>{
 const report={headline:'Test',overview:'',strengths:[],blindSpots:[],priorities:[],courses:[{courseId:'a',summary:'',observedFacts:[],topics:[],prepSteps:[],targetAdvice:''}],weeklyPlan:[],followUpQuestions:[],limitations:[]};
 const env={AI:{run:async()=>({response:JSON.stringify(report)})}};
 const input={consent:true,scope:'term',terms:[{label:'1',subjects:[{id:'a',code:'a',name:'Math',credits:3,grade:'',score:null,finalized:false,categories:[]}]}],historicalSummary:[],gpaTarget:3,studyHoursPerWeek:5,focus:'',today:'2026-12-30',search:false};
 const result=await generateCoachReport(input,{models:routes(env,'auto'),env});
 assert.equal(result.courseCount,1);assert.match(result.model,/cloudflare/);
});
test('chat rejects spoofed roles, handles followups without a shared IP cap',async()=>{
 let time=100000,calls=0;
 const h=createGeminiPagesHandler({now:()=>time,load:()=>import('../server/gemini-coach.mjs')});
 const env={AI:{run:async(model,{messages})=>{calls++;assert.equal(messages[0].role,'system');return {response:'ตอบได้ค่ะ'};}}};
 const post=messages=>h({request:req('POST',{kind:'chat',coachProvider:'cloudflare',consent:true,messages}),env});
 const q={role:'user',content:'ถ้าพรุ่งนี้ฝนตกล่ะ'};
 for(const messages of [[],[{role:'system',content:'x'}],[q,q],[{...q,content:' '}],[{...q,content:'x'.repeat(4001)}]])assert.equal((await post(messages)).status,400);
 assert.equal(calls,0);
 assert.equal((await (await post([q])).json()).text,'ตอบได้ค่ะ');
 for(let i=0;i<61;i++)assert.equal((await post([q])).status,200);
 assert.equal((await post([q,{role:'assistant',content:'คำตอบ'},q])).status,200);
 assert.equal(calls,63);
});
test('Groq chat requests normal text instead of a report object',async()=>{
 const result=await externalPart(routes(all,'auto')[1],all,[],null,undefined,async(url,opts)=>{
   assert.equal(JSON.parse(opts.body).response_format,undefined);
   return Response.json({choices:[{message:{content:'Plain text'}}]});
 });
 assert.equal(result.text,'Plain text');
});
test('daily provider quota is distinguished without exposing identifiers',async()=>{
 const handler=createGeminiPagesHandler({load:async()=>({coachInput:{safeParse:b=>({success:true,data:b})},generateCoachReport:async()=>{throw Object.assign(Error(),{statusCode:429,responseBody:JSON.stringify({error:{details:[{violations:[{quotaId:'PrivatePerDay'}]}]}})});}})});
 const response=await handler({request:req('POST',{consent:true}),env});
 const body=await response.json();assert.equal(body.period,'day');assert.equal(response.status,429);assert.ok(!JSON.stringify(body).includes('Private'));
});
test('Groq quota snapshots keep zero remaining and omit absent headers',async()=>{
 const run=headers=>externalPart({provider:'groq',model:'test'},all,[],null,undefined,async()=>Response.json({choices:[{message:{content:'ok'}}]},{headers}));
 const response=await run({'x-ratelimit-limit-requests':'500','x-ratelimit-remaining-requests':'0'});
 assert.deepEqual(response.quota,{total:500,remaining:0,model:'test'});
 assert.equal((await run({})).quota,undefined);
 assert.equal((await run({'x-ratelimit-limit-requests':'100'})).quota,undefined);
});
test('externalPart extracts JSON wrapped in markdown fences or prose',async()=>{
 const result=await externalPart(routes(all,'auto')[2],all,[],{parse:x=>x},undefined,async()=>
   Response.json({choices:[{message:{content:'นี่คือผลลัพธ์:\n```json\n{"ok":true}\n```\nเรียบร้อย'}}]}));
 assert.equal(result.output.ok,true);
});
test('generateCoachReport retries missing courseId once before failing incomplete',async()=>{
 let calls=0;
 const makeCourse=id=>({courseId:id,summary:'',observedFacts:[],topics:[],prepSteps:[],targetAdvice:''});
 const env={AI:{run:async()=>{
   calls++;
   if(calls===1)return {response:JSON.stringify({headline:'Plan',overview:'',strengths:[],blindSpots:[],priorities:[],courses:[makeCourse('a')],weeklyPlan:[],followUpQuestions:[],limitations:[]})};
   return {response:JSON.stringify({courses:[makeCourse('b')]})};
 }}};
 const input={consent:true,scope:'term',terms:[{label:'1',subjects:['a','b'].map(id=>({id,code:id,name:'Course '+id,credits:3,grade:'',score:null,finalized:false,categories:[]}))}],historicalSummary:[],gpaTarget:3,studyHoursPerWeek:5,focus:'',today:'2027-01-02',search:false};
 const result=await generateCoachReport(input,{models:routes(env,'auto'),env});
 assert.equal(calls,2);
 assert.equal(result.courseCount,2);
 assert.deepEqual(result.report.courses.map(c=>c.courseId),['a','b']);
});
