import {routes} from './coach-routing.mjs';
// Fetch-native HTTP boundary, shared by the Pages route and mock tests.
// No credentials, request body, or provider response body is logged.
const LIMIT=250000;
const json=(status,body,headers={})=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store, private','X-UniGrade-AI':'native-5','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff',...headers}});
async function limitedJson(request){
 const size=Number(request.headers.get('content-length')||0);
 if(size>LIMIT)throw Object.assign(new Error('ข้อมูลมากเกินไป กรุณาเลือกทีละเทอม'),{status:413});
 const reader=request.body?.getReader();if(!reader)throw new Error('empty');
 const decoder=new TextDecoder();let bytes=0,text='';
 try{for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>LIMIT){await reader.cancel();throw Object.assign(new Error('ข้อมูลมากเกินไป กรุณาเลือกทีละเทอม'),{status:413});}text+=decoder.decode(value,{stream:true});}}finally{reader.releaseLock();}
 return JSON.parse(text+decoder.decode());
}
export function createGeminiPagesHandler({load}){
 return async ({request,env={}})=>{
   const configured=typeof env.GOOGLE_GENERATIVE_AI_API_KEY==='string'&&!!env.GOOGLE_GENERATIVE_AI_API_KEY.trim();
   const available=routes(env,'auto');
   const searchAvailable=configured&&env.GEMINI_ENABLE_SEARCH==='true';
   if(request.method==='GET')return json(200,{configured:!!available.length,searchAvailable,...(available.some(r=>r.provider!=='google')?{models:available.map(r=>r.provider==='groq'?r.model:r.provider)}:{})});
   if(request.method!=='POST')return json(405,{error:'ใช้ POST เพื่อวิเคราะห์ข้อมูล'},{Allow:'GET, POST'});
   if(request.headers.get('origin')!==new URL(request.url).origin)return json(403,{error:'กรุณาวิเคราะห์จากหน้า UniGrade โดยตรง'});
   if(!/^application\/json(?:;|$)/i.test(request.headers.get('content-type')||''))return json(415,{error:'รูปแบบคำขอไม่ถูกต้อง'});
   if(!available.length)return json(503,{error:'ยังไม่ได้ตั้งค่าบริการ AI บน Cloudflare',code:'AI_NOT_CONFIGURED'});
   let body;try{body=await limitedJson(request);}catch(e){return json(e.status===413?413:400,{error:e.status===413?e.message:'ข้อมูลไม่ถูกต้อง'});}
   if(body?.consent!==true)return json(400,{error:'ยืนยันการส่งข้อมูลที่เลือกให้ AI ก่อน'});
   try{
     const {coachInput,generateCoachReport,chatInput,generateChat}=await load();
     const chat=body.kind==='chat';
     const parsed=(chat?chatInput:coachInput).safeParse(body);if(!parsed.success)return json(400,{error:chat?'ตรวจข้อความแล้วลองใหม่': 'ตรวจข้อมูลรายวิชา ชั่วโมงอ่านหนังสือ และขอบเขตการวิเคราะห์อีกครั้ง'});
     const models=routes(env,body.coachProvider,parsed.data.search&&searchAvailable);
     if(!models.length)return json(503,{error:'ผู้ให้บริการที่เลือกยังไม่พร้อม กรุณาเปลี่ยนตัวเลือกหรือปิดการค้นเว็บ',code:'AI_NOT_CONFIGURED'});
     const result=await (chat?generateChat:generateCoachReport)(parsed.data,{models,env:{AI:env.AI,GROQ_API_KEY:env.GROQ_API_KEY},signal:request.signal,apiKey:env.GOOGLE_GENERATIVE_AI_API_KEY?.trim(),modelId:env.GEMINI_MODEL||'gemini-3.6-flash',searchEnabled:searchAvailable});
     return json(200,result);
   }catch(e){
     const status=Number(e.statusCode||e.status);
     let invalidKey=false;try{invalidKey=JSON.parse(e.responseBody||'{}').error?.details?.some(d=>['API_KEY_INVALID','API_KEY_SERVICE_BLOCKED'].includes(d.reason))===true;}catch{}
     if(status===429){
       // Return only the quota period and delay. Provider responses may contain private identifiers.
       let period='unknown',wait=Number(e.retryAfter)||0;
       try{
         const details=JSON.parse(e.responseBody||'{}').error?.details||[];
         const ids=details.flatMap(d=>d.violations||[]).map(v=>v.quotaId||'').join(' ');
         period=/perday/i.test(ids)?'day':/perminute/i.test(ids)?'minute':'unknown';
         wait=Math.ceil(parseFloat(details.find(d=>d.retryDelay)?.retryDelay))||wait;
       }catch{}
       const error=period==='day'?'โมเดลนี้ใช้โควตารายวันของผู้ให้บริการครบแล้ว กรุณาเลือกโมเดลอื่น':
         wait>0?'ผู้ให้บริการจำกัดคำขอชั่วคราว ลองอีกครั้งใน '+wait+' วินาที':'โควตา AI เต็มชั่วคราว กรุณาลองใหม่ภายหลัง';
       return json(429,{error,code:'AI_QUOTA',period},period!=='day'&&wait>0?{'Retry-After':String(wait)}:{});
     }
     if(invalidKey||[401,403].includes(status))return json(503,{error:'AI ไม่อนุญาตการเชื่อมต่อ ผู้ดูแลต้องตรวจ API key',code:'AI_AUTH'});
     if(status===404)return json(503,{error:'ไม่พบโมเดล AI ที่ตั้งค่า',code:'AI_MODEL'});
     if(e.workerCode)return json(502,{error:'Workers AI ยังไม่พร้อม ลองใหม่หรือเลือกโมเดลอื่น',code:'WORKERS_AI_'+e.workerCode});
     if(e.code==='AI_INCOMPLETE_REPORT'||e.code==='AI_INVALID_PLAN')return json(502,{error:e.message,code:e.code});
     const reason=e.code==='BAD_OUTPUT'?'EMPTY':e.name==='TimeoutError'?'TIMEOUT':
       Number.isInteger(status)&&status>=400&&status<600?'HTTP_'+status:'UNAVAILABLE';
     const error=reason==='TIMEOUT'?'AI ใช้เวลานานเกินกำหนด ลองเลือกทีละวิชาหรือเปลี่ยนโมเดลเป็น Gemini/Groq':
       reason==='EMPTY'?'AI ส่งคำตอบไม่สมบูรณ์หรืออ่าน JSON ไม่ได้ ลองเปลี่ยนโมเดลหรือส่งใหม่อีกครั้ง':
       'AI ยังตอบไม่ได้ ลองเปลี่ยนโมเดลหรือส่งใหม่อีกครั้ง';
     return json(502,{error,code:'AI_UNAVAILABLE',reason});
   }
 };
}


