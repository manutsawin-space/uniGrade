import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const config = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
const page = fs.readFileSync('moved.html', 'utf8');

test('old Vercel hostname is rewritten to the notice without matching its destination',()=>{
  const migrationRewrite=config.rewrites.find(rule=>rule.destination==='/moved.html');
  assert.ok(migrationRewrite);
  assert.equal(migrationRewrite.source,'/:path((?!moved\\.html$).*)');
  assert.deepEqual(migrationRewrite.has,[{type:'host',value:'uni-grade-six.vercel.app'}]);
});

test('migration notice identifies the retired site and links to the new site',()=>{
  assert.match(page,/<html lang="th">/);
  assert.match(page,/เว็บไซต์เดิมปิดให้บริการแล้ว/);
  assert.match(page,/เราย้ายเว็บไซต์แล้ว/);
  assert.match(page,/<a href="https:\/\/unigpa\.pages\.dev\/">ไปยัง unigpa\.pages\.dev<\/a>/);
  assert.match(page,/เข้าสู่ระบบด้วยบัญชีเดิม/);
});
