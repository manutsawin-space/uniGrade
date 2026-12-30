import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createDesktopSettings,INLINE_SETTINGS_IDS} from '../desktop-settings.js';
function fixture(){
 const doc={activeElement:null},calls=[],attrs=new Map();
 function node(id){const classes=new Set(),a=new Map(),events={};
  return {id,hidden:true,inert:true,children:[],classList:{add:(...c)=>c.forEach(x=>classes.add(x)),remove:(...c)=>c.forEach(x=>classes.delete(x)),toggle:(c,v)=>v?classes.add(c):classes.delete(c),contains:c=>classes.has(c)},dataset:{},setAttribute:(k,v)=>a.set(k,v),removeAttribute:k=>a.delete(k),getAttribute:k=>a.get(k)??null,addEventListener:(k,v)=>events[k]=v,fire:k=>events[k]?.(),getClientRects:()=>[1],focus(){doc.activeElement=this;},blur(){doc.activeElement=null;},contains(n){return this===n||this.children.includes(n);},append(n){this.children.push(n);n.parent=this;},before(anchor){anchor.parent=this.parent;anchor.original=this;},querySelector:()=>null,querySelectorAll:()=>[]};
 }
 const root=node('root'),content=node('content'),nav=node('nav'),entry=node('entry'),back=node('back'),search=node('search'),searchInput=node('input'),panel=node('settings-account-page'),box=node('box'),heading=node('heading'),body=node('body');
 body.append(panel);box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');
 panel.querySelector=()=>box;box.querySelector=()=>heading;entry.dataset.settingsTarget=panel.id;
 nav.querySelectorAll=()=>[entry];nav.querySelector=q=>q.includes('back')?back:search;
 doc.createComment=()=>({replaceWith(n){n.parent.children=n.parent.children.filter(x=>x!==n);this.parent.append(n);}});
 doc.getElementById=()=>searchInput;
 const media={matches:true};const c=createDesktopSettings({root,content,nav,media,doc,onMode:enabled=>calls.push(enabled),onBack:p=>calls.push(p),activate:id=>calls.push(id)});
 return {c,root,content,nav,entry,back,search,searchInput,panel,box,heading,body,media,calls,doc};
}
test('desktop sidebar selects original settings nodes without modal semantics; switches back cleanly',()=>{
 const x=fixture();assert.equal(x.c.sync('settings',{view:'analytics',owner:'guest'}),true);assert.equal(x.nav.hidden,false);assert.equal(x.c.open(x.panel),true);
 assert.equal(x.panel.parent,x.content);assert.equal(x.box.getAttribute('role'),'region');assert.equal(x.box.getAttribute('aria-modal'),null);assert.equal(x.entry.getAttribute('aria-current'),'page');
 assert.equal(x.doc.activeElement,x.heading);x.back.fire('click');assert.deepEqual(x.calls.at(-1),{view:'analytics',owner:'guest'});
 x.c.sync('analytics');assert.equal(x.panel.parent,x.body);assert.equal(x.box.getAttribute('role'),'dialog');assert.equal(x.box.getAttribute('aria-modal'),'true');assert.equal(x.panel.hidden,true);assert.equal(x.nav.hidden,true);
});
test('resize to mobile restores original modal and ordinary mobile nav',()=>{const x=fixture();x.c.sync('settings');x.c.open(x.panel);x.media.matches=false;x.c.sync('settings');assert.equal(x.c.open(x.panel),false);assert.equal(x.panel.parent,x.body);assert.equal(x.nav.hidden,true);});
test('all primary settings panels are actual existing DOM nodes, sensitive PIN stays modal',()=>{
 const html=fs.readFileSync('index.html','utf8'),css=fs.readFileSync('desktop-settings.css','utf8'),sw=fs.readFileSync('unigrade-sw.js','utf8');
 for(const id of INLINE_SETTINGS_IDS){assert.equal([...html.matchAll(new RegExp('id="'+id+'"','g'))].length,1,id);assert.match(html,new RegExp('data-settings-target="'+id+'"'));}
 assert.ok(!INLINE_SETTINGS_IDS.has('settings-pin-setup'));assert.match(css,/min-width:901px/);assert.match(css,/max-width:900px/);assert.match(sw,/desktop-settings\.js/);
});
