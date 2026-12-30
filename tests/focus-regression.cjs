const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const source = fs.readFileSync('app.js', 'utf8');
const elements = new Map();
const document = { activeElement: null, body: {}, getElementById(id) { return elements.get(id); }, querySelector() { return null; }, querySelectorAll() { return []; } };
function element(id) {
  const el = { id, style: {}, dataset: {}, children: [], hidden: false, inert: false,
    classList: { add(){}, remove(){}, toggle(){} },
    contains(node) { return node === this || this.children.includes(node); },
    setAttribute(name, value) { if (name === 'aria-hidden' && value === 'true') assert.ok(!this.contains(document.activeElement), `${id} hides focused element`); },
    removeAttribute(){}, getClientRects() { return [1]; }, querySelector(){ return null; }, querySelectorAll(){ return []; },
    focus() { document.activeElement = this; }, blur() { document.activeElement = document.body; }
  }; elements.set(id, el); return el;
}
for (const id of ['view-dashboard','view-subjects','view-subject','view-targets','view-analytics','view-settings','view-calendar','page-title','page-description','main-wrap','main-app','login-view','grade','nested']) element(id);
const trigger = element('trigger'), gradeTrigger = element('grade-trigger'), modalButton = element('modal-button'), nestedButton = element('nested-button');
elements.get('view-dashboard').children.push(trigger);
elements.get('grade').children.push(modalButton);
elements.get('nested').children.push(nestedButton);
const ctx = vm.createContext({document, window:{}, console, Intl, URLSearchParams, location:{hash:''}, history:{pushState(){},replaceState(){}}, matchMedia:()=>({matches:false,addEventListener(){}}), requestAnimationFrame:fn=>fn(),
  dataKey:()=> 'guest',isDraftSubject:()=>false, scoreEditorVisible:()=>false, workspaceFormDirty:()=>false, openWorkspaceForm:()=>null, placeTermSelector(){}, renderApp(){}, currentView:'dashboard', currentSubjId:null, currentTermId:1, subjectDraft:null, selectedFinalTarget:null,
  pinSetup:{clear(){}}, pinVerify:{clear(){}}, pendingPinAction:null });
vm.runInContext(source.slice(source.indexOf('const uiMotion = new WeakMap();'), source.indexOf("document.querySelectorAll('.modal-overlay')")),ctx);
vm.runInContext(source.slice(source.indexOf('let committedRoute ='), source.indexOf('const restoreRoute =')),ctx);
trigger.focus();
vm.runInContext("switchView('subject')",ctx);
assert.equal(document.activeElement, elements.get('page-title'), 'navigation moves focus to the new heading');
gradeTrigger.focus();
vm.runInContext("window.openModal('grade')",ctx);
modalButton.focus();
vm.runInContext("window.openModal('nested')",ctx);
nestedButton.focus();
vm.runInContext("window.closeModal('nested')",ctx);
assert.equal(document.activeElement, modalButton, 'nested dialog restores its trigger');
vm.runInContext("window.closeModal('grade')",ctx);
assert.equal(document.activeElement, gradeTrigger, 'dialog restores its trigger');
console.log('PASS view and dialog transitions never hide a focused descendant');

// Exercise the real confirmation setup with a minimal DOM and a queued animation frame.
{
  const nodes = new Map(), frames = [];
  const dialog = { role:'dialog', setAttribute(key,value) { this[key]=value; } };
  const doc = { activeElement:null, querySelector(){return dialog;}, getElementById(id){return nodes.get(id);} };
  function control(id) {
    const classes = new Set();
    const node = { id, textContent:'', style:{}, classList:{ toggle(k,on){on?classes.add(k):classes.delete(k);}, remove(k){classes.delete(k);}, contains(k){return classes.has(k);} },
      focus(){doc.activeElement=this;}, cloneNode(){return control(id);}, parentNode:{replaceChild(next){nodes.set(id,next);}} };
    nodes.set(id,node); return node;
  }
  for (const id of ['cm-title','cm-text','cm-input','cm-confirm','cm-cancel']) control(id);
  let confirmed = false;
  const modalContext = vm.createContext({document:doc,window:{},requestAnimationFrame:fn=>frames.push(fn),setModalIcon(){},
    openModal(){vm.runInContext("activeModal={id:'custom-modal'}",modalContext);},closeModal(){}, callback(){confirmed=true;}});
  vm.runInContext('let activeModal = null;',modalContext);
  vm.runInContext(source.slice(source.indexOf('window.showConfirm ='),source.indexOf('window.showPrompt =')),modalContext);
  vm.runInContext("window.showConfirm('ลบวิชา','ยืนยันลบ','delete',callback)",modalContext);
  frames.forEach(fn=>fn());
  assert.equal(dialog.role,'alertdialog');
  assert.equal(doc.activeElement.id,'cm-cancel');
  assert.equal(nodes.get('cm-confirm').textContent,'ลบวิชา');
  assert.equal(nodes.get('cm-cancel').textContent,'เก็บไว้');
  assert.equal(confirmed,false);
  nodes.get('cm-confirm').onclick();
  assert.equal(confirmed,true);
  console.log('PASS destructive confirmation labels and safe initial focus');
}
