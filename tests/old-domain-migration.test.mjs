import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const config = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
const page = fs.readFileSync('moved.html', 'utf8');

test('old Vercel hostname redirects root and other paths directly to the new site',()=>{
  assert.equal(config.redirects[0].source,'/');
  assert.equal(config.redirects[0].destination,'https://unigpa.pages.dev/');
  assert.equal(config.redirects[0].permanent,false);
  const migrationRedirect=config.redirects.find(rule=>rule.source==='/:path*');
  assert.ok(migrationRedirect);
  assert.equal(migrationRedirect.destination,'https://unigpa.pages.dev/:path*');
  for(const rule of config.redirects){
    assert.deepEqual(rule.has,[{type:'host',value:'uni-grade-six.vercel.app'}]);
  }
});

test('moved.html immediately redirects and keeps fallback link to the new site',()=>{
  assert.match(page,/<html lang="th">/);
  assert.match(page,/<meta http-equiv="refresh" content="0; url=https:\/\/unigpa\.pages\.dev\/">/);
  assert.match(page,/window\.location\.replace\('https:\/\/unigpa\.pages\.dev\/' \+ location\.search \+ location\.hash\);/);
  assert.match(page,/<body>\s*<div id="login-view">/);
  assert.match(page,/<link rel="stylesheet" href="design-system\.css\?v=2">/);
  assert.match(page,/<link rel="stylesheet" href="access\.css\?v=8">/);
  assert.match(page,/\.access-layout\s*\{\s*grid-template-rows: minmax\(min-content, 1fr\);\s*justify-items: center;\s*padding: 0;\s*\}/);
  assert.match(page,/\.access-panel\s*\{\s*margin-inline: auto;\s*\}/);
  assert.match(page,/เว็บไซต์เดิมปิดให้บริการแล้ว/);
  assert.match(page,/เราย้ายเว็บไซต์แล้ว/);
  assert.match(page,/<a class="migration-action" href="https:\/\/unigpa\.pages\.dev\/">[\s\S]*?ไปยัง unigpa\.pages\.dev[\s\S]*?<\/a>/);
  assert.match(page,/เข้าสู่ระบบด้วยบัญชีเดิม/);
  assert.doesNotMatch(page,/class="access-footer"/);
});

