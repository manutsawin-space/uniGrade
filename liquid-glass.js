// Rounded-bezel refraction, inspired by Glisse. The frost in CSS is the fallback.
const svgNS = 'http://www.w3.org/2000/svg';
const reducedEffects = matchMedia('(prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active)');
const filterHost = document.createElementNS(svgNS, 'svg');
const canvas = document.createElement('canvas');
const context = canvas.getContext('2d');
const filterScale = 24;
let dockMap, headerMap;
// A flat center and a curved shoulder bend the image most as the lens
// passes over an object. The displacement returns to zero outside the lens.
function lensPower(radius) {
  if (radius >= 1) return 0;
  const t = clamp((1 - radius) / .44, 0, 1);
  return (.14 + .19 * radius * radius) * t * t * (3 - 2 * t);
}

function addSvg(parent, tag, attributes) {
  const node = document.createElementNS(svgNS, tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  parent.append(node);
  return node;
}

function updateBezel(surface, filter, map) {
  const width = surface.offsetWidth, height = surface.offsetHeight;
  if (!width || !height || reducedEffects.matches) {
    surface.style.removeProperty('--nav-refraction');
    return;
  }

  const radius = Math.min(parseFloat(getComputedStyle(surface).borderTopLeftRadius), width / 2, height / 2);
  const band = Math.min(14, height / 4);
  // Sample in CSS pixels at half resolution. The SVG scales the map back to the surface.
  canvas.width = Math.ceil(width / 2);
  canvas.height = Math.ceil(height / 2);
  const pixels = context.createImageData(canvas.width, canvas.height);

  for (let row = 0; row < canvas.height; row++) {
    const y = (row + .5) * height / canvas.height - height / 2;
    const dy = Math.abs(y) - height / 2 + radius;
    for (let column = 0; column < canvas.width; column++) {
      const x = (column + .5) * width / canvas.width - width / 2;
      const dx = Math.abs(x) - width / 2 + radius;
      const cornerX = Math.max(dx, 0);
      const cornerY = Math.max(dy, 0);
      const cornerDistance = Math.hypot(cornerX, cornerY);
      const depth = radius - cornerDistance - Math.min(Math.max(dx, dy), 0);
      const bend = Math.max(0, 1 - Math.abs(depth) / band) ** 2;
      const normalX = cornerDistance ? cornerX / cornerDistance : Number(dx > dy);
      const normalY = cornerDistance ? cornerY / cornerDistance : Number(dy >= dx);
      const index = (row * canvas.width + column) * 4;
      pixels.data[index] = 128 - Math.sign(x) * normalX * bend * 123;
      pixels.data[index + 1] = 128 - Math.sign(y) * normalY * bend * 123;
      pixels.data[index + 3] = 255;
    }
  }

  context.putImageData(pixels, 0, 0);
  map.setAttribute('width', width);
  map.setAttribute('height', height);
  map.setAttribute('href', canvas.toDataURL());
  surface.style.setProperty('--nav-refraction', `blur(10px) saturate(1.8) url(#${filter.id})`);
}

if (context && 'ResizeObserver' in window && CSS.supports('backdrop-filter', 'url("#test")') &&
    navigator.vendor === 'Google Inc.' && 'chrome' in window) {
  filterHost.setAttribute('width', '0');
  filterHost.setAttribute('height', '0');
  filterHost.setAttribute('aria-hidden', 'true');
  filterHost.style.position = 'absolute';
  const defs = addSvg(filterHost, 'defs', {});
  document.body.append(filterHost);

  for (const [index, surface] of [...document.querySelectorAll('#apple-dock, #top-nav .top-bar')].entries()) {
    const filter = addSvg(defs, 'filter', {
      id: `unigrade-bezel-${index}`, x: '0%', y: '0%', width: '100%', height: '100%',
      'color-interpolation-filters': 'sRGB'
    });
    const map = addSvg(filter, 'feImage', { x: 0, y: 0, preserveAspectRatio: 'none', result: 'bezel' });
    addSvg(filter, 'feDisplacementMap', { in: 'SourceGraphic', in2: 'bezel', scale: filterScale, xChannelSelector: 'R', yChannelSelector: 'G' });

    {
      filter.lastElementChild.setAttribute('result','frost');
      // Outside the moving map, a neutral displacement preserves the backdrop.
      addSvg(filter,'feFlood',{'flood-color':'#808080',result:'neutral'});
      const field = addSvg(filter,'feImage',{preserveAspectRatio:'none',result:'lens'});
      addSvg(filter,'feComposite',{in:'lens',in2:'neutral',operator:'over',result:'field'});
      const warp = addSvg(filter,'feDisplacementMap',{in:'frost',in2:'field',scale:0,xChannelSelector:'R',yChannelSelector:'G'});
      if (surface.id === 'apple-dock') dockMap = {field,warp};
      else headerMap = {field,warp};
    }
    const update = () => updateBezel(surface, filter, map);
    new ResizeObserver(update).observe(surface);
    reducedEffects.addEventListener('change', update);
  }
}

const dock = document.getElementById('apple-dock');
const mobileTabs = () => [...dock.querySelectorAll('.dock-item[data-view]')].filter(tab => tab.dataset.mobileVisible===undefined ? !['settings','assistant'].includes(tab.dataset.view) : tab.dataset.mobileVisible==='true');
let tabs = mobileTabs();
function syncLens() {
  const index = tabs.findIndex(tab => tab.classList.contains('active'));
  dock.style.setProperty('--dock-offset', Math.max(0,index) * 100 + '%');
  dock.classList.toggle('no-selection', index < 0);
}
new MutationObserver(syncLens).observe(dock, {subtree:true, attributes:true, attributeFilter:['aria-current']});
syncLens();
const touchDock = matchMedia('(max-width: 900px)');

const lens = dock.querySelector('.dock-lens');
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const stillGlass = matchMedia('(prefers-reduced-motion: reduce)');

// Only deform the original vector outlines. Text and hit targets stay intact.
// Cache the points once and update at most two icons per animation frame.
let optics;
function prepareIcon(icon, view) {
  const shapes = [...icon.children];
  const outlines = shapes.map(shape => {
    const length = shape.getTotalLength();
    const count = Math.max(1,Math.ceil(length * 2));
    const points = [];
    for (let i=0;i<=count;i++) {
      const p = shape.getPointAtLength(length*i/count);
      const last = points[i-1];
      const move = !last || Math.hypot(p.x-last.x,p.y-last.y)>1;
      points.push({x:p.x,y:p.y,command:move?'M':'L'});
    }
    const path = document.createElementNS(svgNS,'path');
    path.setAttribute('fill',view==='dashboard' || (view==='targets' && shape === shapes.at(-1)) ? 'currentColor' : 'none');
    return {path,points};
  });
  let bent = false;
  return (dx,dy,rx,ry) => {
    if (!rx || Math.abs(dx)>rx+13) {
      if (bent) icon.replaceChildren(...shapes);
      bent = false;
      return;
    }
    if (!bent) icon.replaceChildren(...outlines.map(o=>o.path));
    bent = true;
    for (const {points,path} of outlines) {
      let d = '';
      for (const p of points) {
        const x = dx+p.x-12, y = dy+p.y-12;
        const power = lensPower(Math.hypot(x/rx,y/ry));
        d += p.command + (p.x+x*power).toFixed(2) + ' ' + (p.y+y*power*.75).toFixed(2);
      }
      path.setAttribute('d',d);
    }
  };
}

function setupLensMap(map,width,height) {
  if (!map || reducedEffects.matches || stillGlass.matches || map.width===width) return;
  const {field} = map;
  const w = Math.ceil(width), h = Math.ceil(height);
  canvas.width=w; canvas.height=h;
  const pixels=context.createImageData(w,h);
  for (let j=0;j<h;j++) for (let i=0;i<w;i++) {
    const x=i+.5-w/2, y=j+.5-h/2;
    const power=lensPower(Math.hypot(2*x/w,2*y/h));
    const k=(j*w+i)*4;
    pixels.data[k]=128-255*x*power/filterScale;
    pixels.data[k+1]=128-255*y*power/filterScale;
    pixels.data[k+3]=255;
  }
  field.setAttribute('href',canvas.toDataURL());
  map.width=width;
}

function refract(offset,lift,stretch) {
  const {width,iconY} = gesture;
  const rx = width*stretch/2, ry = 33;
  optics.forEach((draw,i)=>draw((i-offset)*width,iconY-lift,rx,ry));
  if (!dockMap || reducedEffects.matches) return;
  const {field,warp}=dockMap;
  field.setAttribute('x',5+(offset+.5)*width-rx);
  field.setAttribute('y',34+lift-ry);
  field.setAttribute('width',2*rx);
  field.setAttribute('height',2*ry);
  warp.setAttribute('scale',filterScale);
}

let gesture;
dock.addEventListener('unigrade-nav-change',()=>{finishDockDrag();tabs=mobileTabs();optics=null;syncLens();});
let suppressClick = false;
let frame;

function finishDockDrag() {
  if (!gesture) return;
  cancelAnimationFrame(frame);
  frame = null;
  const {tab, id} = gesture;
  gesture = null;
  if (tab.hasPointerCapture(id)) tab.releasePointerCapture(id);
  dock.classList.remove('is-pressed', 'is-dragging');
  optics.forEach(reset=>reset());
  dockMap?.warp.setAttribute('scale',0);

  for (const prop of ['--dock-drag-offset','--lens-y','--lens-stretch','--glint']) lens.style.removeProperty(prop);
  for (const button of tabs) button.classList.remove('is-preview');
}

function positionAt(x) {
  // Use fixed track geometry so magnified buttons never shift the hit targets.
  return (x - gesture.left) / gesture.width - .5;
}

function paintLens() {
  frame = null;
  const {x,y,top,bottom,velocity,dragging,index} = gesture;
  const raw = dragging ? positionAt(x) : index;
  const pos = clamp(raw,0,tabs.length - 1);
  const offset = pos + .105 * Math.tanh(raw - pos);
  const nearest = Math.round(pos);
  lens.style.setProperty('--dock-drag-offset', offset * 100 + '%');
  const lift = 5 * Math.tanh((y - (top + bottom)/2) / 38);
  const stretch = 1.07 + Math.min(.09, Math.abs(velocity)*.05);
  lens.style.setProperty('--lens-y',lift+'px');
  lens.style.setProperty('--lens-stretch',stretch);
  if (!stillGlass.matches) {
    refract(offset,lift,stretch);
    const travel = pos / (tabs.length - 1);
    const tilt = clamp((y - top)/(bottom - top) - .5,-.5,.5);
    const direction = (travel - .5) * 1.8 + tilt*.65 + Math.tanh(velocity)*.32;
    lens.style.setProperty('--glint', clamp(50 + direction*34,12,88) + '%');
  }
  tabs.forEach((tab,i) => tab.classList.toggle('is-preview',i === nearest));
}

dock.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0 || gesture) return;
  suppressClick = false;
  const tab = event.target.closest('.dock-item[data-view]');
  if (!touchDock.matches || !tabs.includes(tab)) return;
  // SVG geometry may be unavailable until the login screen is dismissed.
  optics ??= tabs.map(tab=>prepareIcon(tab.querySelector('.dock-icon'),tab.dataset.view));
  const track = dock.getBoundingClientRect();
  const {clientX:x,clientY:y,pointerId:id} = event;
  gesture = {
    id, tab, index:tabs.indexOf(tab), startX:x, x, y,
    left:track.left + dock.clientLeft + lens.offsetLeft, width:(dock.clientWidth - 2 * lens.offsetLeft)/tabs.length, top:track.top, bottom:track.bottom,
    time:event.timeStamp, velocity:0, dragging:false
  };
  const iconBox = tab.querySelector('.dock-icon').getBoundingClientRect();
  gesture.iconY = iconBox.top+iconBox.height/2-(track.top+track.bottom)/2;
  setupLensMap(dockMap,gesture.width,66);
  tab.setPointerCapture(id);
  dock.classList.add('is-pressed');
  paintLens();
});

dock.addEventListener('pointermove', event => {
  if (gesture?.id !== event.pointerId) return;
  const {clientX:x,clientY:y,timeStamp:time} = event;
  if (!gesture.dragging && Math.abs(x - gesture.startX) >= 4) {
    gesture.dragging = true;
    dock.classList.add('is-dragging');
  }
  const speed = (x - gesture.x) / Math.max(8,time - gesture.time);
  Object.assign(gesture,{x,y,time,velocity:gesture.velocity*.4+speed*.6});
  if (!frame) frame = requestAnimationFrame(paintLens);
});

dock.addEventListener('pointerup', event => {
  if (gesture?.id !== event.pointerId) return;
  const cancel = event.clientY < gesture.top - 48 || event.clientY > gesture.bottom + 48;
  const dragged = gesture.dragging || Math.abs(event.clientX - gesture.startX) >= 4;
  const target = tabs[clamp(Math.round(positionAt(event.clientX)),0,tabs.length - 1)];
  suppressClick = dragged || cancel;
  finishDockDrag();
  // A normal tap still uses the browser click. Only a scrub needs retargeting.
  if (dragged && !cancel) target.click();
});

for (const type of ['pointercancel','lostpointercapture']) {
  dock.addEventListener(type, event => {
    if (gesture?.id === event.pointerId) finishDockDrag();
  });
}
dock.addEventListener('click', event => {
  if (suppressClick && event.isTrusted && event.detail > 0) {
    suppressClick = false;
    event.stopImmediatePropagation();
  }
}, {capture:true});
window.addEventListener('blur',finishDockDrag);
window.addEventListener('resize',finishDockDrag);
touchDock.addEventListener('change',finishDockDrag);

// Keep header controls native: no pointer capture or cancellation of taps.
const header = document.querySelector('#top-nav .top-bar');
const headerIcons = new WeakMap();
let contact;
function moveHeaderLight(event) {
  if (!contact || contact.id !== event.pointerId) return;
  const {box,icons} = contact;
  const x = clamp(event.clientX-box.left,0,box.width);
  const y = clamp(event.clientY-box.top,0,box.height);
  header.style.setProperty('--light-x',x+'px');
  header.style.setProperty('--light-y',y+'px');
  for (const icon of icons) {
    icon.draw((icon.x-x)*icon.scale,(icon.y-y)*icon.scale,34*icon.scale,30*icon.scale);
  }
  if (headerMap && !reducedEffects.matches) {
    const {field,warp}=headerMap;
    field.setAttribute('x',x-34);
    field.setAttribute('y',y-30);
    warp.setAttribute('scale',filterScale);
  }
}
function releaseHeader(event) {
  if (!contact || (event.pointerId != null && event.pointerId !== contact.id)) return;
  for (const icon of contact.icons) icon.draw();
  headerMap?.warp.setAttribute('scale',0);
  header.classList.remove('touch-lit');
  contact=null;
}
header.addEventListener('pointerdown', event=>{
  if (!touchDock.matches || stillGlass.matches || !event.isPrimary || event.button!==0 || event.target.closest('select')) return;
  releaseHeader({});
  const box=header.getBoundingClientRect();
  const icons=[];
  for (const svg of header.querySelectorAll('.tide-find svg,.mobile-settings svg,.mobile-theme-toggle svg')) {
    const r=svg.getBoundingClientRect();
    if (!r.width || svg.viewBox.baseVal.width!==24 || ![...svg.children].every(node=>node.getTotalLength)) continue;
    if (!headerIcons.has(svg)) headerIcons.set(svg,prepareIcon(svg));
    icons.push({draw:headerIcons.get(svg),scale:24/r.width,x:r.left-box.left+r.width/2,y:r.top-box.top+r.height/2});
  }
  contact={id:event.pointerId,box,icons};
  setupLensMap(headerMap,68,60);
  if (headerMap) {
    headerMap.field.setAttribute('width',68);
    headerMap.field.setAttribute('height',60);
  }
  header.classList.add('touch-lit');
  moveHeaderLight(event);
});
header.addEventListener('pointermove',moveHeaderLight);
for (const type of ['pointerup','pointercancel','blur','resize']) window.addEventListener(type,releaseHeader);
header.addEventListener('pointerleave',releaseHeader);
header.addEventListener('click',releaseHeader,true);
