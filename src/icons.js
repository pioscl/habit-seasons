import {HABIT_ART,PAINT} from './habit-icons.js';

// The active tab fills the same silhouette, to avoid shifting the icon or label.
const calendar='<rect x="3" y="4.7" width="18" height="16.5" rx="4" class="surface"/><path d="M7.6 2.3v4.1m8.8-4.1v4.1"/>';
const notebook='<rect x="4" y="2.7" width="16.8" height="18.7" rx="3.4" class="surface"/><path d="M2.3 7h3.2m-3.2 5h3.2m-3.2 5h3.2"/>';
export const UI_ICON_PATHS={
 today:calendar+'<path class="inset" d="M8.2 13.3 11 16l5.2-5.2" stroke-width="2.2"/>',
 templates:notebook+'<path class="inset" d="M9.4 8.2h7.2m-7.2 4h4.2"/>',
 goals:'<path class="surface" d="M17.4 6.6a9.05 9.05 0 1 0 2 3.3"/><path class="inset" d="M14.5 9.5a4.65 4.65 0 1 0 1.9 3.3M11 13l6.5-6.5"/><path fill="currentColor" stroke="none" d="M16 8V5l4-4v3h3l-4 4z"/>',
 gift:'<rect class="surface" x="2.5" y="8" width="19" height="4.7" rx="1.6"/><path class="surface" d="M4.1 12.8v5.6a2.8 2.8 0 0 0 2.8 2.8h10.2a2.8 2.8 0 0 0 2.8-2.8v-5.6z"/><path class="inset" d="M12 9v11.5M4.3 12.6h15.4"/><path d="M12 8C3.5 8 4 2.4 7.7 2.4c2.8 0 4.3 5.6 4.3 5.6Zm0 0c8.5 0 8-5.6 4.3-5.6C13.5 2.4 12 8 12 8Z"/>',
 history:'<path d="M3 4.1v4.8h4.8M3.2 8.7a9.2 9.2 0 1 1 .2 7.1"/><path d="M12 7.5v5l3.5 2.1" stroke-width="2"/>',
 plus:'<path d="M12 4.4v15.2M4.4 12h15.2"/>',
 check:'<path d="m4.8 12.6 4.5 4.5 9.9-10.2"/>',
 close:'<path d="m5.7 5.7 12.6 12.6m0-12.6L5.7 18.3"/>',
 repeat:'<path d="M12 12C9.6 8.7 8.2 7 6 7a5 5 0 0 0 0 10c2.2 0 3.6-1.7 6-5s3.8-5 6-5a5 5 0 0 1 0 10c-2.2 0-3.6-1.7-6-5Z" stroke-width="2.35"/>',
 once:'<circle cx="12" cy="12" r="9.4" stroke-width="2"/><path d="m10 9 2.6-1.7v9.3" stroke-width="2.25"/>',
 coin:'<g stroke="none"><circle cx="12" cy="12" r="10.35" fill="#f9d781"/><circle cx="12" cy="12" r="8.4" fill="#e9a52d"/><path d="M12 4.7c1.2 4.7 2.6 6.1 7 7.3-4.4 1.2-5.8 2.6-7 7.3-1.2-4.7-2.6-6.1-7-7.3 4.4-1.2 5.8-2.6 7-7.3" fill="#fff8db"/></g>',
 edit:'<path d="m14.9 5.3 3.8 3.8M4.6 15.5 16.7 3.4a2.7 2.7 0 0 1 3.9 3.9L8.5 19.4 3 21z"/>',
 arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',
 sort:'<path d="M4.5 4v16m-3-3 3 3 3-3M10 5h11m-11 5h8m-8 5h5m-5 5h2"/>',
 'chevron-left':'<path d="m14.5 6-6 6 6 6"/>',
 'chevron-right':'<path d="m9.5 6 6 6-6 6"/>',
 calendar:calendar+'<path d="M3 9h18M7.8 13.3h.1m4-.1h.1m4 0h.1m-8.3 3.5h.1m4 0h.1"/>',
 settings:'<path d="M9.5 3.2q.2-1 1.4-1h2.2q1.2 0 1.4 1l.4 1.5 2.2 1.2 1.5-.4q1.1-.4 1.7.6l1.2 2.1q.5 1-.3 1.8l-1.1 1v2l1.1 1q.8.8.3 1.8l-1.2 2.1q-.6 1-1.7.6l-1.5-.4-2.2 1.2-.4 1.5q-.2 1-1.4 1h-2.2q-1.2 0-1.4-1l-.4-1.5-2.2-1.2-1.5.4q-1.1.4-1.7-.6l-1.2-2.1q-.5-1 .3-1.8l1.1-1v-2l-1.1-1q-.8-.8-.3-1.8l1.2-2.1q.6-1 1.7-.6l1.5.4 2.2-1.2z"/><circle cx="12" cy="12" r="3.7"/>',
 lock:'<rect x="4.5" y="10" width="15" height="11" rx="3"/><path d="M7.6 10V7a4.4 4.4 0 0 1 8.8 0v3M12 14v2.7"/>',
 more:'<g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="1.75"/><circle cx="12" cy="12" r="1.75"/><circle cx="19" cy="12" r="1.75"/></g>'
};
export function renderIcon(name){
 const art=HABIT_ART[name];
 let attrs='class="app-icon" fill="none" stroke="currentColor" stroke-width="1.8"';
 if(art){
  const [hue,tint,deep]=PAINT[art[0]];
  attrs=`class="app-icon pictogram" style="--hue:${hue};--light:${tint};--dark:${deep}" stroke="none" fill="currentColor"`;
 }
 const paths=art?art[1]:(UI_ICON_PATHS[name]||UI_ICON_PATHS.today);
 return `<svg ${attrs} viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths}</svg>`;
}

export function iconChoices(selected,groups,labels){
 const index=groups.findIndex(group=>group.icons.includes(selected));
 const active=Math.max(index,0);
 // A retired icon stays selected only for this edit. Picking any visible radio replaces it.
 const retained=index<0&&Object.hasOwn(labels,selected)?`<input hidden type="radio" name="icon" value="${selected}" checked>`:'';
 const option=key=>`<label><input type="radio" name="icon" value="${key}" aria-label="${labels[key]}" ${selected===key?'checked':''} required>
  <span>${renderIcon(key)}${labels[key]}</span></label>`;
 return `${retained}<div class="icon-categories" role="group" aria-label="图标分类">${groups.map(({name},i)=>
  `<button type="button" data-action="icon-category" data-id="${i}" aria-pressed="${i===active}">${name}</button>`).join('')}</div>
  ${groups.map(({icons},i)=>`<div class="icon-picker" data-icon-group="${i}" ${i===active?'':'hidden'}>${icons.map(option).join('')}</div>`).join('')}`;
}
export function showIconGroup(root,id){
 for(const group of root.querySelectorAll('[data-icon-group]'))group.hidden=group.dataset.iconGroup!==id;
 for(const button of root.querySelectorAll('[data-action="icon-category"]'))button.setAttribute('aria-pressed',String(button.dataset.id===id));
}

// Only bind this to new entries. Clicking the current suggestion counts as a choice too.
export function bindIconSuggestions(form,suggest){
 let manual=false;
 form.addEventListener('click',e=>{
  if(e.target.name==='icon')manual=true;
 });
 (form.elements.namedItem('title')||form.elements.name).addEventListener('input',e=>{
  if(manual)return;
  const next=suggest(e.target.value);
  const radio=form.querySelector(`input[name="icon"][value="${next}"]`);
  if(radio.checked)return;
  radio.checked=true;
  showIconGroup(form,radio.closest('[data-icon-group]').dataset.iconGroup);
  radio.dispatchEvent(new Event('change',{bubbles:true}));
 });
}
