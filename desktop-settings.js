// Desktop-only settings workspace. Move existing nodes, never clone controls or data.
export const INLINE_SETTINGS_IDS=new Set(['settings-profile-page','settings-account-page','settings-reg-page','settings-term-page','settings-theme','settings-nav-page','settings-hide-grades','settings-data-page','settings-help-page','pwa-install-modal']);
export function createDesktopSettings({root,content,nav,media,onMode,onBack,activate,doc=document}){
 let enabled=false, selected=null, previous=null;
 const entries=[...nav.querySelectorAll('[data-settings-target]')];
 function mark(id){
   entries.forEach(b=>{if(b.dataset.settingsTarget===id)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
 }
 function close(id=selected?.id){
   if(!selected||selected.id!==id)return false;
   const {panel,anchor,box,role,modal}=selected;
   if(panel.contains(doc.activeElement))doc.activeElement.blur();
   panel.hidden=true;panel.inert=true;panel.setAttribute('aria-hidden','true');panel.classList.remove('desktop-settings-inline','open');
   if(role===null)box.removeAttribute('role');else box.setAttribute('role',role);
   if(modal===null)box.removeAttribute('aria-modal');else box.setAttribute('aria-modal',modal);
   anchor.replaceWith(panel);selected=null;content.hidden=true;root.classList.remove('settings-detail-active');mark(null);
   if(enabled&&media.matches&&entries.find(b=>b.dataset.settingsTarget===id)?.getClientRects().length)entries.find(b=>b.dataset.settingsTarget===id).focus({preventScroll:true});
   return true;
 }
 function open(panel){
   if(!enabled||!media.matches||!INLINE_SETTINGS_IDS.has(panel.id))return false;
   if(selected?.id===panel.id)return true;
   close();
   const anchor=doc.createComment('Desktop settings original location');panel.before(anchor);
   const box=panel.querySelector('.modal-box');selected={id:panel.id,panel,anchor,box,role:box.getAttribute('role'),modal:box.getAttribute('aria-modal')};
   content.append(panel);content.hidden=false;root.classList.add('settings-detail-active');
   panel.classList.add('desktop-settings-inline','open');panel.hidden=false;panel.inert=false;panel.setAttribute('aria-hidden','false');
   box.setAttribute('role','region');box.removeAttribute('aria-modal');mark(panel.id);
   const heading=box.querySelector('.modal-title');
   if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}
   return true;
 }
 function sync(view,returnRoute){
   const next=media.matches&&view==='settings';
   if(next===enabled)return false;
   if(next)previous=returnRoute;
   enabled=next;
   if(!next)close();
   root.classList.toggle('desktop-settings-mode',next);nav.hidden=!next;
   onMode(next);return next;
 }
 nav.querySelector('[data-settings-back]').addEventListener('click',()=>onBack(previous));
 nav.querySelector('[data-settings-search]')?.addEventListener('click',()=>{close();mark(null);doc.getElementById('settings-search')?.focus();});
 for(const b of entries)b.addEventListener('click',()=>activate(b.dataset.settingsTarget));
 return {sync,open,close,get current(){return selected?.id||null;},get enabled(){return enabled;}};
}
