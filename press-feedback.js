// Visual feedback only. Native click, keyboard activation, scrolling and submit
// remain in control. A quick tap gets a short visible press, never a delayed click.
const selector = 'button,a[href],summary,select,textarea,input:not([type=hidden],[type=range]),[role=button],[role=link],[role=tab],[role=menuitem],[role=option],[role=switch],[role=checkbox],[role=radio]';
const keyboardSelector = 'button,a[href],summary,input:is([type=button],[type=submit],[type=reset],[type=checkbox],[type=radio]),[role=button],[role=link],[role=tab],[role=menuitem],[role=option],[role=switch],[role=checkbox],[role=radio]';
const surface = '#main-app,#login-view,.modal-box,#launch-screen,#pin-entry-view,dialog';
const pointers = new Map();
const keys = new Map();
const pressed = new Map();
const minimumPress = 130;
const targetOf = target => {
  if (!(target instanceof Element)) return null;
  const label = target.closest('label');
  const control = target.closest(selector) || (label?.control?.matches(selector) ? label.control : null);
  if (!control || !control.closest(surface) || control.closest('[inert],[hidden],#zaki-mobile-dock,.dock-item') ||
      control.matches(':disabled,[aria-disabled="true"]')) return null;
  return control;
};
function begin(control) {
  const previous = pressed.get(control);
  if (previous) clearTimeout(previous.timer);
  const state = {control, started:performance.now(), timer:null};
  pressed.set(control,state);
  control.setAttribute('data-ui-pressed','');
  return state;
}
function end(state, instant = false) {
  if (!state || pressed.get(state.control) !== state) return;
  clearTimeout(state.timer);
  const clear = () => {
    if (pressed.get(state.control) !== state) return;
    pressed.delete(state.control);
    state.control.removeAttribute('data-ui-pressed');
  };
  const remaining = minimumPress - (performance.now() - state.started);
  if (instant || remaining <= 0) clear();
  else state.timer = setTimeout(clear,remaining);
}
document.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0) return;
  const control = targetOf(event.target);
  if (!control) return;
  pointers.set(event.pointerId,{state:begin(control),x:event.clientX,y:event.clientY});
},{capture:true,passive:true});
document.addEventListener('pointermove', event => {
  const pointer = pointers.get(event.pointerId);
  if (!pointer || Math.hypot(event.clientX-pointer.x,event.clientY-pointer.y) < 12) return;
  pointers.delete(event.pointerId);
  end(pointer.state,true);
},{capture:true,passive:true});
function releasePointer(event) {
  const pointer = pointers.get(event.pointerId);
  if (!pointer) return;
  pointers.delete(event.pointerId);
  end(pointer.state,event.type==='pointercancel' || targetOf(event.target)!==pointer.state.control);
}
document.addEventListener('pointerup',releasePointer,{capture:true,passive:true});
document.addEventListener('pointercancel',releasePointer,{capture:true,passive:true});
document.addEventListener('keydown', event => {
  if (event.repeat || !['Enter',' '].includes(event.key)) return;
  const control = targetOf(event.target);
  if (!control || !control.matches(keyboardSelector) || (event.key===' ' && control.matches('a[href],[role=link]'))) return;
  keys.set(event.key,begin(control));
},true);
document.addEventListener('keyup', event => {
  const state = keys.get(event.key);
  if (!state) return;
  keys.delete(event.key);
  end(state);
},true);
function reset() {
  for (const state of pressed.values()) end(state,true);
  pointers.clear();
  keys.clear();
}
window.addEventListener('blur',reset);
document.addEventListener('visibilitychange',() => { if (document.hidden) reset(); });

// Motion for newly revealed forms, native disclosures and the finder dialog.
// Observe only attribute changes; no subtree scans on keystrokes or re-renders.
// Closing remains immediate so focus, drafts and privacy cannot be delayed.
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const running = new Map();
const revealSelector = 'form,fieldset,section,details,dialog,[role=region],[role=status],[role=alert],.detail-feedback,.surface-callout,.access-feedback,#inline-score-editor,#study-month,#buu-preview,#share-result,#gemini-processing,#gemini-result-actions,#launch-actions';
function cancelMotion(element) {
  const active = running.get(element);
  if (!active) return;
  running.delete(element);
  active.cancel();
}
function reveal(element, gentle = false) {
  if (reducedMotion.matches || document.hidden || !element.animate || !element.isConnected ||
      element.closest('[hidden],[inert],#zaki-mobile-dock,#pdf-export-wrap') || !element.closest(surface)) return;
  if (!element.getClientRects().length) return;
  cancelMotion(element);
  const animation = element.animate(
    [{opacity:gentle ? .65 : .78,translate:'0 9px'},{opacity:1,translate:'0 0'}],
    {duration:gentle?210:240,easing:'cubic-bezier(.18,.8,.22,1)'}
  );
  running.set(element,animation);
  const cleanup = () => { if(running.get(element)===animation)running.delete(element); };
  animation.onfinish=cleanup;
  animation.oncancel=cleanup;
}
const revealObserver = new MutationObserver(records => {
  if (reducedMotion.matches || document.hidden) return;
  const candidates = new Set(), openingModals = new Set();
  for (const record of records) {
    const element = record.target;
    if (record.attributeName==='hidden') {
      if (element.hidden) {cancelMotion(element);continue;}
      if (record.oldValue!==null && element.matches('.modal-overlay')) openingModals.add(element);
      else if (record.oldValue!==null && element.matches(revealSelector)) candidates.add(element);
    } else if(record.attributeName==='open') {
      if (!element.open) {cancelMotion(element);for(const child of element.children)cancelMotion(child);continue;}
      if (record.oldValue===null) candidates.add(element);
    }
  }
  for (const element of candidates) {
    // Do not double-animate nested reveals or modal surfaces already handled by app.js.
    if (element.closest('.modal-overlay[hidden]') || openingModals.has(element.closest('.modal-overlay')) || [...candidates].some(parent=>parent!==element&&parent.contains(element))) continue;
    if (element.matches('details[open]')) {
      // Summary stays fixed so the user's pointer and focus never move.
      for (const content of [...element.children].filter(child=>!child.matches('summary')).slice(0,6)) reveal(content,true);
    } else reveal(element);
  }
});
revealObserver.observe(document.body,{subtree:true,attributes:true,attributeOldValue:true,attributeFilter:['hidden','open']});
function stopRevealMotion() { for (const element of [...running.keys()]) cancelMotion(element); }
reducedMotion.addEventListener?.('change',()=>{if(reducedMotion.matches)stopRevealMotion();});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopRevealMotion();});
