// Adapter around the MIT-licensed Zaki Sheriff GlassNav component.
// Original UniGrade buttons remain the only route/confirmation handlers.
import React, {useLayoutEffect} from 'react';
import {createRoot} from 'react-dom/client';
import {GlassNav} from '@zakisheriff/liquid-glass';

const svgAttr = { 'stroke-width':'strokeWidth', 'stroke-linecap':'strokeLinecap', 'stroke-linejoin':'strokeLinejoin', 'fill-rule':'fillRule', 'clip-rule':'clipRule' };
function iconElement(el, key) {
  const props = {key};
  for (const attr of el.attributes) {
    if (attr.name === 'class' || attr.name === 'style') continue;
    props[svgAttr[attr.name] || attr.name] = attr.value;
  }
  return React.createElement(el.localName, props, [...el.children].map(iconElement));
}
export function mountGlassNav(host, original, onReady, onError) {
  const buttons = [...original.querySelectorAll('.dock-item[data-view]')].filter(button => button.dataset.view !== 'settings');
  const items = buttons.map(button => ({
    label:button.querySelector('.nav-label').textContent.trim(),
    icon:iconElement(button.querySelector('svg'),button.dataset.view)
  }));
  let root, disposed = false, renderedIndex = -1;
  const active = () => buttons.findIndex(button => button.getAttribute('aria-current') === 'page');
  const sync = (force = false) => {
    if (disposed) return;
    const index = active();
    if (index < 0 || (!force && index === renderedIndex)) return;
    renderedIndex = index;
    root.render(<Dock index={index}/>);
  };
  const choose = index => {
    if (!Number.isInteger(index) || index < 0 || index >= buttons.length || host.closest('[inert]')) return;
    buttons[index].click(); // Preserves existing draft prompts, modal checks, history and reselect.
    if (active() === index) sync();
    else queueMicrotask(() => sync(true)); // Reset upstream state after a cancelled route.
  };
  function Dock({index}) {
    useLayoutEffect(() => {
      const nodes = host.querySelectorAll('[role="tablist"] > button');
      nodes.forEach((node,i) => {
        node.dataset.view = buttons[i].dataset.view;
        node.setAttribute('aria-controls','view-'+buttons[i].dataset.view);
      });
      onReady();
    },[index]);
    return <GlassNav className="unigrade-zaki-nav" items={items} activeIndex={index} onChange={choose} intensity={4} aria-label="เมนูหลัก"/>;
  }
  const reselect = event => {
    const button = event.target.closest('button[data-view]');
    if (button?.getAttribute('aria-selected') === 'true') choose(buttons.findIndex(item=>item.dataset.view===button.dataset.view));
  };
  root = createRoot(host,{onUncaughtError:onError,onCaughtError:onError});
  host.addEventListener('click',reselect,true);
  sync();
  return {
    sync,
    destroy() {
      if (disposed) return;
      disposed = true;
      host.removeEventListener('click',reselect,true);
      root.unmount();
    }
  };
}
