import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const app=read('app.js'),html=read('index.html'),shell=read('unigrade-sw.js'),assistant=read('assistant.css'),css=read('interaction.css');
test('destructive chat action respects foreground token, compact short viewport',()=>{
 assert.match(assistant,/\.bluda-card\.is-danger[^\n]+color:var\(--on-action\)/);
 assert.match(assistant,/max-height:640px\)\{[\s\S]*?assistant-conversation\{min-height:0!important/);
});
test('F remains available to record but is excluded from new goals',()=>{
 assert.match(app,/const GRADES = \[[^\n]*'F'/);
 assert.match(app,/targetButtons\.innerHTML = GRADES\.filter\(grade=>grade!=='F'\)/);
 assert.match(read('bluda-actions.js'),/api\.GRADES\.includes\(v\.goalGrade\)&&v\.goalGrade!=='F'/);
});
test('ledger uses actual cells and overdue opens dedicated filter',()=>{
 assert.match(app,/reg-title-cell" role="cell"><button/);
 assert.match(app,/reg-table-body" role="rowgroup"/);
 assert.match(app,/next-deadline is-overdue/);
 assert.match(app,/status==='overdue' \? e\.source==='course' && !e\.completed && e\.dl<today/);
 assert.match(html,/<option value="overdue">เลยกำหนด/);
});
test('external REG navigation safe; avatar assets available offline',()=>{
 assert.match(html,/href="https:\/\/reg\.buu\.ac\.th\/registrar\/grade\.asp" target="_blank" rel="noopener noreferrer"/);
 assert.doesNotMatch(html,/<img[^>]+src=""/);
 assert.ok(shell.includes("'./assets/profile-placeholder.svg'"));
 assert.ok(read('assets/profile-placeholder.svg').includes('<svg'));
});
test('prompt is focused and validates; Finder supports both arrows',()=>{
 assert.match(app,/if\(!value \|\| !inp\.checkValidity\(\)\)/);
 assert.match(app,/inp\.focus\(\);inp\.select\(\)/);
 assert.match(app,/results\.onkeydown=e=>\{if\(!\['ArrowUp','ArrowDown'\]/);
});
test('lazy legacy links, semantic analytics and release assets',()=>{
 assert.doesNotMatch(html,/<script[^>]+lz-string/);
 assert.match(app,/FEATURE_LIBRARIES\.lzString\(\)\.then/);
 assert.match(app,/const bands = GRADES\.map\(grade=>'var\(--g-'/);
 for(const [,asset] of html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g))assert.ok(shell.includes(asset),asset);
 assert.match(css,/min-height:44px/);
});

test('secondary mobile routes have an explicit, owner-scoped return and no misleading term selector',()=>{
 assert.match(html,/id="mobile-workspace-back"[^>]*onclick="returnToWorkspace\(\)"/);
 assert.match(app,/previous\?\.owner===dataKey\(\) && previous.term===currentTermId/);
 assert.match(css,/\[data-screen=assistant\] \.top-bar-center \{display:none!important;\}/);
 assert.match(app,/assistant: ?'บลูด้า'/);
});
test('share revoke keeps an owner-scoped busy lock and reports failure without contaminating another account',()=>{
 assert.match(app,/const shareRevoking = new Set\(\)/);
 assert.match(app,/shareRevoking\.add\(key\)[\s\S]*?button\.setAttribute\('aria-busy','true'\)[\s\S]*?await deleteDoc/);
 assert.match(app,/finally \{shareRevoking\.delete\(key\);if\(shareUid\(\)===uid\)renderShareRecent\(\);\}/);
 assert.match(app,/aria-label="ยกเลิกลิงก์แชร์/);
});
test('mobile fallback and enhanced dock share one visibility utility',async()=>{
 const {visibleMobileTabs}=await import('../mobile-tabs.js');
 const tabs=['dashboard','assistant','settings','calendar'].map(view=>({dataset:{view}}));
 tabs[1].dataset.mobileVisible='true';tabs[3].dataset.mobileVisible='false';
 assert.deepEqual(visibleMobileTabs({querySelectorAll:()=>tabs}),[tabs[0],tabs[1]]);
 for(const file of ['zaki-dock.js','liquid-glass.js'])assert.match(read(file),/import \{visibleMobileTabs\} from '\.\/mobile-tabs\.js'/);
 assert.ok(shell.includes("'./mobile-tabs.js'"));
});
test('score, calendar, and motion use semantic controls',()=>{
 assert.match(read('design-system.css'),/--mono: ui-monospace/);
 assert.match(read('burapha.css'),/\.weight-waiting \{ background:var\(--orange\)/);
 assert.match(read('motion.css'),/scale:\.98/);
 assert.match(html,/class="ui-icon score-options-chevron"/);
 assert.match(read('assistant-ui.js'),/textInput\(r\.weight,'number',0,100\)/);
 assert.match(read('bluda-commands.js'),/label.append\(field\)/);
});
