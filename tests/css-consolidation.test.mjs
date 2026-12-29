import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const groups={'legacy-base.css':['redesign.css','studio.css'],'legacy-features.css':['buu-import.css','gemini-coach.css','pin.css'],'legacy-layout.css':['mobile-layout.css','workspace.css','unigrade-pwa.css']};
test('legacy bundle sections retain exact original bytes and order',()=>{
 for(const [output,inputs] of Object.entries(groups)){
  const wanted=Buffer.concat(inputs.flatMap(name=>[Buffer.from('/* ==== Original section: '+name+' ==== */\n'),fs.readFileSync('archive/template/legacy-css/'+name),Buffer.from('\n')]));
  assert.deepEqual(fs.readFileSync(output),wanted,output);
 }
});
test('legacy styles loaded once before design system; archive is not precached',()=>{
 const html=fs.readFileSync('index.html','utf8'),sw=fs.readFileSync('unigrade-sw.js','utf8');
 const links=[...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(x=>x[1]);
 assert.deepEqual(links.slice(0,3),Object.keys(groups).map(name=>name+'?v=1'));
 for(const name of Object.values(groups).flat())assert.ok(!links.some(x=>x.startsWith(name+'?')));
 for(const name of Object.keys(groups))assert.ok(sw.includes("'./"+name+"?v=1'"));
 assert.ok(sw.includes("'./draft-recovery.js'"));assert.ok(!sw.includes('archive/template/legacy-css'));
});
