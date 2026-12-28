import {build} from 'esbuild';
import {copyFile, readFile, writeFile, mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const base = new URL('../../vendor/',import.meta.url);
await mkdir(base,{recursive:true});
await build({
  entryPoints:[fileURLToPath(new URL('./entry.jsx',import.meta.url))],
  outfile:fileURLToPath(new URL('zaki-glass-nav.js',base)),
  bundle:true, format:'esm', minify:true, target:['es2020','safari16'],
  jsx:'automatic', define:{'process.env.NODE_ENV':'"production"'}, legalComments:'eof'
});
const pkg = new URL('./node_modules/@zakisheriff/liquid-glass/',import.meta.url);
await copyFile(new URL('dist/index.css',pkg),new URL('zaki-glass-nav.css',base));
const css = await readFile(new URL('zaki-glass-nav.css',base),'utf8');
await writeFile(new URL('zaki-glass-nav.css',base),css.replace(/\/\*# sourceMappingURL=.*?\*\//g,''));
const notices = ['@zakisheriff/liquid-glass/LICENSE','@zakisheriff/liquid-glass/THIRD_PARTY_NOTICES.md','react/LICENSE','react-dom/LICENSE','scheduler/LICENSE'];
const parts=await Promise.all(notices.map(async path => path+'\n'+await readFile(new URL('./node_modules/'+path,import.meta.url),'utf8')));
await writeFile(new URL('zaki-glass-nav.NOTICES.txt',base),parts.join('\n\n---\n\n'));
