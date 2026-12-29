// Visual feedback only. Native click, keyboard activation, scrolling and submit
// remain in control. A quick tap gets a short visible press, never a delayed click.
const selector = 'button:not(:disabled),a[href],summary,[role="button"]';
const surface = '#main-app,#login-view,.modal-box,#launch-screen,#pin-entry-view';
const pointers = new Map();
const keys = new Map();
const pressed = new Map();
const minimumPress = 110;
const targetOf = target => {
  const control = target instanceof Element ? target.closest(selector) : null;
  if (!control || !control.closest(surface) || control.closest('[inert],[hidden],#zaki-mobile-dock') ||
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
  if (!control || (event.key===' ' && control.matches('a[href]'))) return;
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
