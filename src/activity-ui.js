import {revealRow} from './list-controls.js';
import {ACTIVITY_ICONS,ACTIVITY_ICON_GROUPS,suggestActivityIcon} from './activity-icons.js';
import {iconChoices,bindIconSuggestions} from './icons.js';
import {dateField} from './date-picker.js';
import {
 activityById,createActivity,editActivity,saveActivityDate,removeActivityDate,deleteActivity,archiveActivity,
 today,shiftDate,daysBetween,parseDate
} from './model.js';

function calendarLabel(date,now){
 const year=date.slice(0,4)===now.slice(0,4)?'':date.slice(0,4)+'年';
 return `${year}${+date.slice(5,7)}月${+date.slice(-2)}日 周${'日一二三四五六'[parseDate(date).getDay()]}`;
}
function elapsed(date,now){
 if(!date)return '暂无记录';
 const days=daysBetween(now,date);
 return days===0?'今天':days===1?'昨天':`${days} 天前`;
}
function latestMissingDay(dates,yesterday){
 let day=yesterday;
 for(const date of dates){
  if(date<day)break;
  if(date===day)day=shiftDate(day,-1);
 }
 return day;
}

export function createActivityUI({getState,folds,commit,modal,close,toast,esc,icon,empty,addAction}){
 const get=id=>activityById(getState(),id);

 // Keep the order for this visit, even when recording today changes the sort key.
 let order=null;
 function resetOrder(){order=null}
 function renderList(){
  const items=getState().activities,active=items.filter(item=>!item.archived),archived=items.filter(item=>item.archived);
  if(!items.length)return empty('上次是什么时候？','换被套、洗鞋子，做完记一次，下次就能看到隔了几天。',addAction('activity-new','新建事项','btn'));
  const now=today();
  const rows=[...active].sort((a,b)=>order
   ?(order.get(a.id)??active.length)-(order.get(b.id)??active.length)
   :(a.dates[0]||'').localeCompare(b.dates[0]||''));
  order=new Map(rows.map((item,index)=>[item.id,index]));
  const row=(item,stored=false)=>{
   const {id,dates}=item,date=dates[0],name=esc(item.name),done=date===now;
   const when=elapsed(date,now),exact=date?calendarLabel(date,now):'尚未记录';
   const subtitle=stored?`共 ${dates.length} 次${date?' · '+exact:''}`:done?`<span class="today-saved">${icon('check')}今天已记录</span>`:date?
    `<time class="activity-since" datetime="${date}">${when}</time>`:exact;
   return `<li>
    <button class="row-open" data-action="activity-detail" data-id="${id}" aria-haspopup="dialog" aria-label="${name}，${stored?'已归档，'+subtitle+'，查看历史记录':(date?when+'，'+exact:exact)+'，查看记录和补记'}">
     <span class="habit-icon">${icon(item.icon)}</span>
     <span class="copy"><strong>${name}</strong><small>${subtitle}</small></span>
    </button>
    ${stored?`<button class="activity-quick" data-action="activity-restore" data-id="${id}" aria-label="恢复${name}"><span>恢复</span></button>`:
     `<button class="activity-quick" data-action="${done?'activity-undo':'activity-today'}" data-id="${id}" aria-label="${done?'撤销'+name+'今天的记录':'记录今天'+name}"><span>${done?'撤销':'记今天'}</span></button>`}
   </li>`;
  };
  const list=rows.length?`<ul class="activity-list" aria-label="生活事项">${rows.map(item=>row(item)).join('')}</ul>`:
   '<p class="activity-empty-current">暂无进行中的事项</p>';
  const archive=archived.length?folds.section('archived-activities','已归档',archived.length,
   `<ul class="activity-list archived-activity-list" aria-label="已归档事项">${[...archived].sort((a,b)=>(b.dates[0]||'').localeCompare(a.dates[0]||'')).map(item=>row(item,true)).join('')}</ul>`,{expanded:false}):'';
  return list+archive;
 }

 function itemForm(id){
  const item=id?get(id):null,selected=item?.icon||'home';
  modal(item?'编辑事项':'新建事项',`<form id="activity-item-form" data-activity-form="item" data-id="${id||''}">
   <label for="activity-name">事项名称</label>
   <input id="activity-name" name="name" maxlength="60" autocomplete="off" required placeholder="例如，换被套" value="${esc(item?.name||'')}">
   ${item?'':dateInput('上次做的日期',today(),today())}
   <details class="activity-art"><summary>事项图标<span id="selected-icon">${icon(selected)}</span><span class="activity-icon-name" data-icon-name>${ACTIVITY_ICONS[selected]}</span></summary>
    <fieldset aria-label="事项图标">${iconChoices(selected,ACTIVITY_ICON_GROUPS,ACTIVITY_ICONS)}</fieldset>
   </details>
   <div class="modal-actions">
    ${item?`<button type="button" data-action="activity-detail" data-id="${id}">返回</button>`:''}
    <button type="submit" class="btn">${item?'保存修改':'保存记录'}</button>
   </div>
  </form>`);
  if(!item)bindIconSuggestions(document.querySelector('[data-activity-form="item"]'),suggestActivityIcon);
 }

 function dateInput(label,value,max){
  return `<label for="activity-date-trigger">${label}</label>${dateField({id:'activity-date',name:'date',label,value,max,required:true})}`;
 }

 function detail(id){
  const item=get(id),{dates,archived}=item,now=today();
  const logs=dates.map((date,i)=>{
   const previous=dates[i+1];
   if(archived)return `<li><div class="archived-log-row"><time datetime="${date}">${calendarLabel(date,now)}</time><small>${previous?'间隔 '+daysBetween(date,previous)+' 天':'首次记录'}</small></div></li>`;
   return `<li><button data-action="activity-change-date" data-id="${id}/${date}" aria-label="修改或删除 ${calendarLabel(date,now)} 的记录">
    <time datetime="${date}">${calendarLabel(date,now)}</time>
    <small>${previous?'间隔 '+daysBetween(date,previous)+' 天':'首次记录'}</small>${icon('chevron-right')}
   </button></li>`;
  });
  const recent=logs.slice(0,3).join('');
  modal(item.name,`<div class="row detail-outcome">
    ${archived?`<button class="text-btn" data-action="activity-restore" data-id="${id}">恢复记录</button>`:`<button class="text-btn" data-action="activity-backfill" data-id="${id}">${icon('calendar')}补记</button>
    ${dates[0]===now?`<span class="detail-done">${icon('check')}今天已记录</span>`:`<button class="btn detail-cta" data-action="activity-today" data-id="${id}">${icon('check')}记今天</button>`}`}
   </div>
   <div id="detail-options" hidden>
    <div class="management-row">
     ${archived?'':`<button data-action="activity-edit" data-id="${id}">编辑事项</button>
     <button data-action="activity-archive" data-id="${id}">归档事项</button>`}
     <button class="remove-link" data-action="activity-delete" data-id="${id}">删除事项</button>
    </div>
   </div>
   ${recent?`<ul class="activity-log">${recent}</ul>`:''}
   ${logs.length>3?`<details class="sheet-fold"><summary>更早记录 <span class="sub">${logs.length-3} 次</span></summary><ul class="activity-log">${logs.slice(3).join('')}</ul></details>`:''}`,
   {art:item.icon,caption:`${archived?'<span>已归档</span>':''}<span>${dates.length?'共 '+dates.length+' 次':'暂无记录'}</span>`});
 }

 function setArchived(id,archived){
  commit(s=>archiveActivity(s,id,archived));
  close();
  if(archived)document.querySelector('#toggle-archived-activities')?.focus({preventScroll:true});
  else revealRow('activity-detail',id);
  toast(archived?'事项已归档，历史记录已保留':'事项已恢复');
 }

 function dateForm(key){
  const [id,previous]=key.split('/'),item=get(id);
  const max=previous?today():shiftDate(today(),-1);
  const value=previous||latestMissingDay(item.dates,max);
  const title=previous?'修改记录日期':'补记事项';
  modal(title,`<form id="activity-date-form" data-activity-form="date" data-id="${id}" data-previous="${previous||''}">
   <p>${esc(item.name)}</p>
   ${dateInput('完成事项的日期',value,max)}
   <div class="modal-actions">
    <button type="button" data-action="activity-detail" data-id="${id}">返回</button>
    ${previous?`<button type="button" class="remove-link" data-action="activity-delete-date" data-id="${key}">删除这次</button>`:''}
    <button class="btn" type="submit">${previous?'保存修改':'保存补记'}</button>
   </div>
  </form>`);
  const input=document.querySelector('#activity-date');
  input.addEventListener('change',()=>{
   const duplicate=input.value!==previous&&item.dates.includes(input.value);
   document.querySelector('#form-error').textContent=duplicate?'当天已有记录，每项每天只记一次。请选择其他日期。':'';
   document.querySelector('[form="activity-date-form"][type="submit"]').disabled=duplicate;
  });
 }

 function recordToday(id){
  const item=get(id),now=today(),previous=item.dates[0];
  commit(s=>saveActivityDate(s,id,now));
  close();
  document.querySelector(`[data-action="activity-undo"][data-id="${id}"]`)?.focus({preventScroll:true});
  toast(`已记录「${item.name}」${previous?'，距上次 '+daysBetween(now,previous)+' 天':''}`);
 }

 function confirmDelete(key,undo=false){
  const [id,date]=key.split('/'),item=get(id);
  const title=undo?'撤销今天的记录？':date?'删除这次记录？':'删除事项？';
  const content=date?`将移除「${esc(item.name)}」在 ${calendarLabel(date,today())} 的记录，保留事项和其他日期。`:`将删除「${esc(item.name)}」和全部 ${item.dates.length} 次记录，无法撤销。`;
  const cancel=undo?'close':date?'activity-change-date':'activity-detail';
  modal(title,`<p>${content}</p><div class="modal-actions">
   <button class="btn secondary" data-action="${cancel}" data-id="${key}">取消</button>
   <button class="btn danger" data-action="activity-confirm-delete" data-id="${key}">${undo?'确认撤销':'确认删除'}</button>
  </div>`);
  // A failed commit may refresh state from another tab. Never reuse an old confirmation.
  confirmRemoval=()=>{
   if(get(id)!==item)throw new Error('记录已更新，请重新确认。');
   commit(s=>date?removeActivityDate(s,id,date):deleteActivity(s,id));
   if(date&&!undo)detail(id);
   else {close();toast(undo?'已撤销今天的记录':'事项已删除')}
  };
  document.querySelector('#dialog .modal-actions .secondary').focus();
 }

 function submit(form){
  const {id,previous,activityForm}=form.dataset,data=new FormData(form);
  const name=data.get('name'),date=data.get('date'),art=data.get('icon');
  if(activityForm==='date'){
   commit(s=>saveActivityDate(s,id,date,previous||null));
   detail(id);
  }else if(id){
   commit(s=>editActivity(s,id,name,art));
   detail(id);
  }else{
   const item=commit(s=>createActivity(s,name,date,art),{afterSave:resetOrder});
   close();
   revealRow('activity-detail',item.id);
   toast(`已记录「${item.name}」`);
  }
 }

 let confirmRemoval;
 const actions={
  'activity-new':itemForm,'activity-edit':itemForm,'activity-detail':detail,
  'activity-today':recordToday,'activity-undo':id=>confirmDelete(id+'/'+today(),true),
  'activity-backfill':dateForm,'activity-change-date':dateForm,
  'activity-archive':id=>setArchived(id,true),'activity-restore':id=>setArchived(id,false),
  'activity-delete':confirmDelete,'activity-delete-date':confirmDelete,
  'activity-confirm-delete':()=>confirmRemoval()
 };
 return {renderList,actions,submit,resetOrder};
}
