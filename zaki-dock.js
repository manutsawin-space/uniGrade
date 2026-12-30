// Enhancement is optional: desktop, privacy mode, reduced effects and a failed load
// retain UniGrade's original accessible navigation. No account code runs here.
const original = document.getElementById('apple-dock');
const main = document.getElementById('main-app');
const container = original.parentElement;
const host = document.createElement('nav');
host.id = 'zaki-mobile-dock';
host.hidden = true;
host.inert = true;
host.setAttribute('aria-hidden','true');
host.setAttribute('aria-label','เมนูหลัก');
// The glass renderer must never capture either navigation as its backdrop.
original.setAttribute('data-lg-mirror-skip','');
host.setAttribute('data-lg-mirror-skip','');
original.after(host);
const mobile = matchMedia('(max-width: 900px)');
const quiet = matchMedia('(prefers-reduced-motion: reduce), (prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active)');
const mobileTabs = () => [...original.querySelectorAll('.dock-item[data-view]')].filter(tab=>tab.dataset.mobileVisible===undefined? !['settings','assistant'].includes(tab.dataset.view):tab.dataset.mobileVisible==='true');
const selected = () => mobileTabs().find(tab=>tab.getAttribute('aria-current')==='page');
const eligible = () => mobile.matches && !quiet.matches && main.style.display !== 'none' &&
  !document.documentElement.classList.contains('hide-grades') && !original.closest('[inert]') && !!selected();
let instance, loading = false, failed = false, modulePromise, frame, resourceFailure = false;
const dockState = state => { if(container.dataset.dockState!==state)container.dataset.dockState=state; };
const fallbackReason = () => !mobile.matches ? 'desktop' : quiet.matches ? 'reduced-effects' : document.documentElement.classList.contains('hide-grades') ? 'privacy' : !selected() ? 'no-selected-tab' : 'inactive';
dockState('initial');
const bundleURL = './vendor/zaki-glass-nav.js?v=5.0.1-3';
const cssURL = './vendor/zaki-glass-nav.css?v=5.0.1-3';
function resources() {
  if (!modulePromise) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = cssURL;
    const css = new Promise((resolve,reject) => {
      link.onload = resolve;
      link.onerror = reject;
    });
    document.head.append(link);
    modulePromise = Promise.all([css,import(bundleURL)]).then(([,module])=>module).catch(error=>{
      resourceFailure = true;
      link.remove();
      modulePromise = null;
      throw error;
    });
  }
  return modulePromise;
}
// One CSS switch controls BOTH dock surfaces. The staged renderer may measure
// itself but stays completely invisible until the fallback is hidden.
function setDockMode(enhanced) {
  if (enhanced) {
    host.dataset.ready = '';
    host.inert = false;
    host.removeAttribute('aria-hidden');
    container.dataset.dockMode = 'enhanced';
    dockState('enhanced');
  } else {
    delete container.dataset.dockMode;
    dockState(failed ? 'load-failed' : fallbackReason());
    host.inert = true;
    host.setAttribute('aria-hidden','true');
    host.removeAttribute('data-ready');
  }
}
function reset() {
  cancelAnimationFrame(frame);
  frame = null;
  const focused = host.contains(document.activeElement);
  setDockMode(false);
  host.hidden = true;
  instance?.destroy();
  instance = null;
  if (focused && !original.closest('[inert]')) selected()?.focus({preventScroll:true});
}
const fail = () => {
  failed = true;
  // Never unmount during React's own commit phase.
  queueMicrotask(reset);
};
function committedTabsReady(host,original) {
  const expected = mobileTabs().length;
  const tabs = [...host.querySelectorAll('[role="tablist"] > button[data-view]')];
  return expected > 0 && tabs.length === expected &&
    tabs.every(tab => tab.getBoundingClientRect().width > 0 && tab.getBoundingClientRect().height > 0) &&
    tabs.some(tab => tab.getAttribute('aria-selected') === 'true');
}
async function reconcile() {
  if (!eligible() || failed) { if (instance) reset(); else dockState(failed ? 'load-failed' : fallbackReason()); return; }
  if (instance) { instance.sync(); return; }
  if (loading) return;
  loading = true;
  dockState('loading');
  try {
    const {mountGlassNav} = await resources();
    if (!eligible() || failed) return;
    host.hidden = false;
    instance = mountGlassNav(host,{querySelectorAll:()=>mobileTabs()},() => {
      if (!eligible() || failed || host.hasAttribute('data-ready') || frame) return;
      const started = performance.now();
      const waitForPaint = () => {
        frame = null;
        if (!eligible() || failed || !instance) return;
        // The upstream optical engine pauses when its stage is invisible.
        // Waiting for its intro opacity here deadlocks on some mobile devices.
        // A laid-out, committed tab list is sufficient: CSS guarantees the
        // controls are readable while the engine warms up after the swap.
        if (committedTabsReady(host,original)) {
          const focused = original.contains(document.activeElement);
          setDockMode(true);
          if (focused) host.querySelector('[aria-selected=true]')?.focus({preventScroll:true});
        } else if (performance.now()-started < 4000) {
          frame = requestAnimationFrame(waitForPaint);
        } else fail();
      };
      frame = requestAnimationFrame(waitForPaint);
    },fail);
  } catch {
    fail();
  } finally { loading = false; }
}
original.addEventListener('unigrade-nav-change',()=>{if(instance)reset();reconcile();});
const observer = new MutationObserver(reconcile);
observer.observe(original,{subtree:true,attributes:true,attributeFilter:['aria-current']});
observer.observe(main,{attributes:true,attributeFilter:['style']});
observer.observe(original.parentElement,{attributes:true,attributeFilter:['inert']});
observer.observe(document.documentElement,{attributes:true,attributeFilter:['class']});
for (const query of [mobile,quiet]) query.addEventListener?.('change',reconcile);
window.addEventListener('online',()=>{
  // Retry a failed CSS/network preparation when the installed app reconnects.
  // A fatal renderer error still uses the safe fallback until reload.
  if(resourceFailure){resourceFailure=false;failed=false;reconcile();}
});
reconcile();
