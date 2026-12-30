import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const config = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
const page = fs.readFileSync('moved.html', 'utf8');

test('old Vercel hostname redirects root and other paths to the notice, not the destination itself',()=>{
  assert.equal(config.redirects[0].source,'/');
  assert.equal(config.redirects[0].destination,'/moved.html');
  assert.equal(config.redirects[0].permanent,false);
  const migrationRedirect=config.redirects.find(rule=>rule.source==='/:path((?!moved\\.html$).*)');
  assert.ok(migrationRedirect);
  assert.equal(migrationRedirect.destination,'/moved.html');
  for(const rule of config.redirects){
    assert.deepEqual(rule.has,[{type:'host',value:'uni-grade-six.vercel.app'}]);
  }
});

test('migration notice identifies the retired site and links to the new site',()=>{
  assert.match(page,/<html lang="th">/);
  assert.match(page,/เว็บไซต์เดิมปิดให้บริการแล้ว/);
  assert.match(page,/เราย้ายเว็บไซต์แล้ว/);
  assert.match(page,/<a href="https:\/\/unigpa\.pages\.dev\/">ไปยัง unigpa\.pages\.dev<\/a>/);
  assert.match(page,/เข้าสู่ระบบด้วยบัญชีเดิม/);
});
