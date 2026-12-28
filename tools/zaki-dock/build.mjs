import {build} from 'esbuild';
import {copyFile, readFile, writeFile, mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const base = new URL('../../vendor/',import.meta.url);
await mkdir(base,{recursive:true});
// The isolated mobile dock uses a pinned upstream release. Apply only the
// following reviewed, version-specific performance changes in the build.
// Fail rather than silently applying a stale patch after an upstream update.
let tuningApplied = false;
const mobileTuning = {
  name:'unigrade-mobile-glass-tuning',
  setup(build) {
    build.onLoad({filter:/liquid-glass[/\\]dist[/\\]index\.m?js$/}, async ({path}) => {
      let contents = await readFile(path,'utf8');
      for (const [before,after] of [
        ['engine.dpr = Math.min(window.devicePixelRatio || 1, 3);','engine.dpr = Math.min(window.devicePixelRatio || 1, 1.5);'],
        ['var HANG = 0.22;','var HANG = 0.10;'],
        ['tabs: { ...LARGE, grow: [16, 16], magnify: 1.16,','tabs: { ...LARGE, settle: [0.26, 0.9], follow: [0.14, 0.9], grow: [16, 16], magnify: 1.16,']
      ]) {
        if (contents.split(before).length !== 2) throw new Error('Review GlassNav tuning for the new upstream version: '+before);
        contents=contents.replace(before,after);
      }
      tuningApplied = true;
      return {contents,loader:'js'};
    });
  }
};
await build({
  entryPoints:[fileURLToPath(new URL('./entry.jsx',import.meta.url))],
  outfile:fileURLToPath(new URL('zaki-glass-nav.js',base)),
  plugins:[mobileTuning], bundle:true, format:'esm', minify:true, target:['es2020','safari16'],
  jsx:'automatic', define:{'process.env.NODE_ENV':'"production"'}, legalComments:'eof'
});
if (!tuningApplied) throw new Error('GlassNav performance tuning was not applied');
const pkg = new URL('./node_modules/@zakisheriff/liquid-glass/',import.meta.url);
await copyFile(new URL('dist/index.css',pkg),new URL('zaki-glass-nav.css',base));
const css = await readFile(new URL('zaki-glass-nav.css',base),'utf8');
await writeFile(new URL('zaki-glass-nav.css',base),css.replace(/\/\*# sourceMappingURL=.*?\*\//g,''));
const notices = ['@zakisheriff/liquid-glass/LICENSE','@zakisheriff/liquid-glass/THIRD_PARTY_NOTICES.md','react/LICENSE','react-dom/LICENSE','scheduler/LICENSE'];
const parts=await Promise.all(notices.map(async path => path+'\n'+await readFile(new URL('./node_modules/'+path,import.meta.url),'utf8')));
await writeFile(new URL('zaki-glass-nav.NOTICES.txt',base),parts.join('\n\n---\n\n'));
