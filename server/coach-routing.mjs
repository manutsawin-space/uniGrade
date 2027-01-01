// Best-effort backoff in this worker isolate, not a global usage counter.
const cooldowns=new Map();
export function retryDelay(error,now=Date.now()){
  const direct=Number(error.retryAfter);
  if(Number.isFinite(direct)&&direct>0)return Math.min(direct*1000,86400000);
  try{const d=JSON.parse(error.responseBody||'{}').error?.details||[];
    const ids=d.flatMap(x=>x.violations||[]).map(x=>x.quotaId||'').join(' ');
    if(/perday/i.test(ids))return 60000;
    const delay=parseFloat(d.find(x=>x.retryDelay)?.retryDelay);
    if(delay>0)return Math.min(delay*1000,86400000);
  }catch{}
  return 30000;
}
const clean = value => typeof value === 'string' ? value.trim() : '';
export function routes(env, mode='google', search=false) {
  const list=[];
  const add=(provider,model)=>{
    if((mode==='auto'||mode===provider||mode===model)&&(!search||provider==='google'))
      list.push({provider,model});
  };
  if(typeof env.AI?.run==='function')
    add('cloudflare','@cf/meta/llama-3.3-70b-instruct-fp8-fast');
  if(clean(env.GROQ_API_KEY)){
    add('groq','openai/gpt-oss-120b');
    add('groq','qwen/qwen3.8-27b');
  }
  if(clean(env.GOOGLE_GENERATIVE_AI_API_KEY)){
    const primary=clean(env.GEMINI_MODEL)||'gemini-3.6-flash';
    add('google',primary);
  }
  if(mode==='auto'&&list.length>1){
    const ready=list.filter(r=>(cooldowns.get(r.model)||0)<=Date.now());
    if(ready.length)return ready;
  }
  return list;
}

export async function firstAvailable(list,run,signal,{perRouteTimeoutMs}={}){
  let last;
  const denied=new Set();
  const deadline=Date.now()+150000;
  for(const route of list){
    signal?.throwIfAborted();
    if(denied.has(route.provider))continue;
    const remaining=deadline-Date.now();
    if(remaining<=0)break;
    const control=new AbortController();
    const cancel=()=>control.abort();
    signal?.addEventListener('abort',cancel,{once:true});
    const budget=perRouteTimeoutMs||(list.length>2?60000:75000);
    const timer=setTimeout(cancel,Math.min(remaining,budget));
    try{
      const stopped=new Promise((_,reject)=>control.signal.addEventListener('abort',()=>reject(new DOMException('Timeout','TimeoutError')),{once:true}));
      return await Promise.race([run(route,control.signal),stopped]);
    }catch(error){
      signal?.throwIfAborted();
      const status=Number(error.statusCode||error.status);
      if(status===429&&(error.providerQuota||error.responseBody)){
        cooldowns.set(route.model,Date.now()+retryDelay(error));
        for(const [key,until] of cooldowns)if(until<=Date.now())cooldowns.delete(key);
      }
      if([401,403].includes(status))denied.add(route.provider);
      else if(![404,408,429].includes(status)&&!(status>=500&&status<600)&&
        !['TimeoutError','AbortError','AI_NoObjectGeneratedError','AI_NoOutputGeneratedError'].includes(error.name)&&
        !error.isRetryable&&error.code!=='BAD_OUTPUT'&&error.code!=='NETWORK')throw error;
      last=error;
    }finally{
      clearTimeout(timer);
      signal?.removeEventListener('abort',cancel);
    }
  }
  throw last||Object.assign(Error('No available model'),{status:503});
}

function parseModelJson(raw){
  if(raw&&typeof raw==='object')return raw;
  const text=String(raw||'').trim().replace(/^```(?:json)?\s*|\s*```$/gi,'').trim();
  try{return JSON.parse(text);}catch{}
  const start=text.indexOf('{'),end=text.lastIndexOf('}');
  if(start>=0&&end>start)return JSON.parse(text.slice(start,end+1));
  throw SyntaxError('No JSON object found');
}
export async function externalPart({provider,model},env,messages,schema,signal,send=fetch){
  let raw,quota;
  if(provider==='cloudflare'){
    let result;
    try{result=await env.AI.run(model,{messages,max_tokens:schema?8192:1800});}
    catch(error){
      const message=String(error.message||'');
      const code=message.match(/(?:^|\s)([1-9]\d{3})(?=[:\s])/u)?.[1];
      const status=/quota|rate limit|daily free|neurons|exceeded.*limit|3040/i.test(message)?429:
        /model.*not found/i.test(message)?404:
        /capacity|timeout|unavailable|5035|internal error/i.test(message)?503:
        Number(error.status||error.statusCode)||502;
      throw Object.assign(Error('Workers AI unavailable'),{status,workerCode:code||'UNKNOWN',providerQuota:status===429});
    }
    raw=result?.response??result?.choices?.[0]?.message?.content;
    if(!schema&&raw&&typeof raw==='object'&&typeof raw.op==='string')raw=JSON.stringify(raw);
    if(!schema&&(typeof raw!=='string'||!raw.trim())){
      const workerCode=result?.error?'ERROR':result?.response===null?'NULL':result?.response===undefined?'MISSING':'EMPTY';
      throw Object.assign(Error('Empty response'),{code:'BAD_OUTPUT',workerCode});
    }
  }else if(provider==='groq'){
    let response;
    try{
      response=await send('https://api.groq.com/openai/v1/chat/completions',{
        method:'POST',signal,headers:{Authorization:'Bearer '+env.GROQ_API_KEY.trim(),'Content-Type':'application/json'},
        body:JSON.stringify({model,messages,...(schema?{response_format:{type:'json_object'}}:{}),...(model.startsWith('openai/gpt-oss')?{reasoning_effort:'low'}:{}),max_completion_tokens:schema?8192:2200})
      });
    }catch{throw Object.assign(Error('Network'),{code:'NETWORK'});}
    if(!response.ok)throw Object.assign(Error('Groq unavailable'),{status:response.status,providerQuota:response.status===429,retryAfter:Number(response.headers?.get('retry-after'))||undefined});
    const total=Number(response.headers?.get('x-ratelimit-limit-requests'));
    const left=response.headers?.get('x-ratelimit-remaining-requests');
    if(Number.isSafeInteger(total)&&total>0&&left!=null&&/^\d+$/.test(left)&&Number(left)<=total)
      quota={model,remaining:Number(left),total};
    const choice=(await response.json().catch(()=>null))?.choices?.[0];
    if(choice?.finish_reason==='content_filter'||choice?.message?.refusal)throw Error('Refused');
    raw=choice?.message?.content;
  }else throw Error('Unsupported provider');
  if(!schema){
    if(typeof raw!=='string'||!raw.trim())throw Object.assign(Error('Empty'),{code:'BAD_OUTPUT'});
    return {text:raw.trim(),model,...(quota?{quota}:{})};
  }
  try{
    const output=schema.parse(parseModelJson(raw));
    return {output,sources:[],...(quota?{quota}:{}),usedModel:provider+'/'+model};
  }catch{throw Object.assign(Error('Invalid report'),{code:'BAD_OUTPUT'});}
}

