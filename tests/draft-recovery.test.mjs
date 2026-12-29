import test from 'node:test';
import assert from 'node:assert/strict';
import {createDraftStore} from '../draft-recovery.js';
const memory=()=>{const data=new Map();return {get length(){return data.size;},key:i=>[...data.keys()][i],getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}};
const record=(name='Synthetic course')=>({kind:'course',termId:1,view:'subjects',payload:{values:{course:name,credits:'3',mode:''}}});
test('draft persists across app instance without writing grade record',()=>{
 const storage=memory(),first=createDraftStore(storage,'st_data:guest','tab-1');
 assert.equal(first.save(record()),true);
 const second=createDraftStore(storage,'st_data:guest','tab-2');
 assert.equal(second.list()[0].record.payload.values.course,'Synthetic course');
 assert.equal(storage.getItem('st_data:guest'),null);
});
test('account isolation and per-instance keys preserve independent drafts',()=>{
 const storage=memory(),a=createDraftStore(storage,'st_data:user:a','first'),b=createDraftStore(storage,'st_data:user:b','first'),a2=createDraftStore(storage,'st_data:user:a','second');
 a.save(record('first'));b.save(record('private mock'));a2.save(record('second'));
 assert.deepEqual(a.list().map(x=>x.record.payload.values.course).sort(),['first','second']);
 assert.equal(b.list().length,1);assert.equal(b.remove(a.list()[0]),false);
});
test('a stale recovery entry cannot delete a newer version from another tab',()=>{
 const storage=memory(),a=createDraftStore(storage,'guest','tab');
 a.save(record('first'));const old=a.list()[0];a.save(record('changed'));assert.equal(a.remove(old),false);
 assert.equal(a.list()[0].record.payload.values.course,'changed');assert.equal(a.remove(a.list()[0]),true);
});
test('malformed or excessive recovery is rejected and storage failures are non-destructive',()=>{
 const storage=memory(),a=createDraftStore(storage,'guest','tab');
 assert.equal(a.save(record()),true);
 assert.equal(a.save({kind:'bad',termId:1,payload:{}}),false);
 assert.equal(a.save(record('x'.repeat(180001))),false);
 storage.setItem=()=>{throw new Error('quota');};
 assert.equal(a.save(record('new')),false);
 assert.equal(a.list()[0].record.payload.values.course,'Synthetic course');
});
