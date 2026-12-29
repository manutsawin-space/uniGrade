// Account-scoped, per-tab draft storage. Never writes to the grade store/cloud.
const PREFIX='st_draft:v1:';
const MAX_SIZE=180000;
const KINDS=new Set(['course','course-detail','score','calendar','goal','metadata','note']);
export function createDraftStore(storage,owner,writer){
  if(typeof owner!=='string'||!owner||!writer)return null;
  const prefix=PREFIX+encodeURIComponent(owner)+':';
  const key=prefix+encodeURIComponent(writer);
  const parse=(raw)=>{
    try{
      if(!raw||raw.length>MAX_SIZE)return null;
      const record=JSON.parse(raw);
      if(record.v!==1||record.owner!==owner||!KINDS.has(record.kind)||!Number.isSafeInteger(record.termId)||
          !Number.isFinite(record.savedAt)||!record.payload||typeof record.payload!=='object')return null;
      return record;
    }catch{return null;}
  };
  return {
    key,
    save(data){
      try{
        const record={...data,v:1,owner,writer,savedAt:Date.now()};
        const raw=JSON.stringify(record);
        if(!parse(raw))return false;
        storage.setItem(key,raw);return true;
      }catch{return false;}
    },
    list(){
      try{
        const found=[];
        for(let i=0;i<storage.length;i++){
          const k=storage.key(i);
          if(!k?.startsWith(prefix))continue;
          const record=parse(storage.getItem(k));
          if(record)found.push({key:k,record});
        }
        return found.sort((a,b)=>b.record.savedAt-a.record.savedAt);
      }catch{return [];}
    },
    // Compare the exact version to avoid deleting a draft updated in another tab.
    remove(entry){
      try{
        if(!entry?.key?.startsWith(prefix))return false;
        const raw=storage.getItem(entry.key), current=parse(raw);
        if(!current||JSON.stringify(current)!==JSON.stringify(entry.record))return false;
        storage.removeItem(entry.key);return true;
      }catch{return false;}
    }
  };
}
