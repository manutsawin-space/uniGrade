// Keep the fallback dock and the enhanced glass dock in sync.
export function visibleMobileTabs(dock){
  return [...dock.querySelectorAll('.dock-item[data-view]')].filter(tab=>tab.dataset.mobileVisible===undefined?!['settings','assistant'].includes(tab.dataset.view):tab.dataset.mobileVisible==='true');
}
