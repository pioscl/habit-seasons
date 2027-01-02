import {moveProgress} from './motion.js';
import {GOAL_ICON_GROUPS} from './habit-icons.js';
import {CHECKLIST_SORT_KEY} from './local-data.js';
import {filters,revealRow} from './list-controls.js';
import {dateField} from './date-picker.js';
import {today,daysBetween} from './model.js';
import {SCALE,milestoneValue,milestonePaid,quantityUnits} from './goal-math.js';
import {canChangeGoalMode,changeGoalMode,setGoalCompleted,createGoal,deleteGoal,addGoalProgress,editGoalProgress,changeGoalStatus,changeGoalDeadline,changeCompletionPoints,changeGoalIcon,saveGoalMilestone,deleteGoalMilestone,goalProgress,goalEarned,goalPercent,milestoneReached} from './goal-model.js';
const labels={active:'进行中',paused:'已暂停',abandoned:'已放弃',completed:'已完成'};
const number=value=>new Intl.NumberFormat('zh-CN',{maximumFractionDigits:6}).format(value);
const timestamp=value=>new Date(value).toLocaleString('zh-CN',{year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
const date=value=>value?value.replaceAll('-','.'): '未设置';
const iconOrder=new Map(GOAL_ICON_GROUPS.flatMap(group=>group.icons).map((key,i)=>[key,i]));
const iconRank=goal=>iconOrder.get(goal.icon||'target')??iconOrder.size;
function readChecklistSort(){
 try{return localStorage.getItem(CHECKLIST_SORT_KEY)==='icon'?'icon':'created'}catch{return 'created'}
}
export function createGoalUI({getState,commit,modal,close,toast,esc,icon,iconPicker,choiceField,head,render,navigate,confirm,folds}){
 let tab='current',historyFilter='all',fieldSequence=0,checklistSort=readChecklistSort();
 const justCompleted=new Set();
 const resetRows=()=>justCompleted.clear();
 const getGoal=id=>{const goal=getState().goals.find(g=>g.id===id);if(!goal)throw new Error('目标不存在。');return goal};
 const goalStatus=goal=>`<span class="badge goal-status ${goal.status}">${labels[goal.status]}</span>`;
 function deadlineLabel(goal,justChecked=false){const overdue=(justChecked||goal.status!=='completed')&&goal.deadline&&goal.deadline<today();return goal.deadline?`<span class="goal-deadline ${overdue?'overdue':''}">截止 ${date(goal.deadline)}${overdue?` · 已超期 ${daysBetween(today(),goal.deadline)} 天`:''}</span>`:'<span class="goal-deadline">未设截止日期</span>'}
 function progressBar(goal){
  const total=quantityUnits(goal.targetValue),current=quantityUnits(goalProgress(goal));
  const cuts=[...new Set(goal.milestones.map(m=>quantityUnits(milestoneValue(goal,m))))]
   .filter(n=>n>0&&n<total).sort((a,b)=>a-b);
  // Each segment represents the actual interval, even when milestones are uneven.
  const segments=[...cuts,total].map((end,i)=>{
   const start=i?cuts[i-1]:0;
   const fill=Math.max(0,Math.min(1,(current-start)/(end-start)));
   return `<span class="goal-segment" aria-hidden="true" style="width:${(end-start)*100/total}%"><i style="width:${fill*100}%"></i></span>`;
  }).join('');
  return `<div class="progress goal-progress" data-goal-id="${goal.id}" role="progressbar" aria-label="${esc(goal.title)}完成进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${goalPercent(goal)}" aria-valuetext="${number(goalProgress(goal))} / ${number(goal.targetValue)} ${esc(goal.unit)}">${segments}</div>`;
 }
 function progressAmount(goal){
  return `<div class="goal-amount"><div class="goal-quantity"><strong>${number(goalProgress(goal))}</strong><span>/ ${number(goal.targetValue)} ${esc(goal.unit)}</span></div><b>${number(goalPercent(goal))}%</b></div>`;
 }
 function listTiming(goal){
  if(!goal.deadline)return ''
  const d=daysBetween(goal.deadline,today()),[y,m,n]=goal.deadline.split('-')
  const fixed=(y===today().slice(0,4)?'':y+'年')+Number(m)+'月'+Number(n)+'日截止'
  const text=goal.status!=='active'?fixed:d<0?'已超期 '+(-d)+' 天':d===0?'今天截止':d<=7?'还剩 '+d+' 天':fixed
  return `<span class="goal-deadline ${goal.status==='active'&&d<0?'overdue':goal.status==='active'&&d<=3?'due-soon':''}">${text}</span>`
 }
 function near(goal){
  if(goal.status!=='active')return ''
  const upcoming=goal.milestones.map(m=>milestoneValue(goal,m)).filter(n=>n>goalProgress(goal)).sort((a,b)=>a-b)
  if(!upcoming.length)return ''
  const gap=(quantityUnits(upcoming[0])-quantityUnits(goalProgress(goal)))/SCALE
  return gap/goal.targetValue<=.08||gap===1?`<span class="milestone-hint">距下个里程碑 ${number(gap)} ${esc(goal.unit)}</span>`:''
 }
 function goalRow(goal){
  const once=goal.mode==='once',checked=tab==='current'&&goal.status==='completed';
  const title=esc(goal.title);
  const hint=once?'':near(goal);
  const urgent=goal.deadline&&daysBetween(goal.deadline,today())<=7;
  const secondary=hint&&!urgent?hint:listTiming(goal);
  let action='';
  if(once&&(goal.status==='active'||checked)){
   action=`<button class="check" role="checkbox" aria-checked="${checked}" data-action="${checked?'goal-undo':'goal-complete'}" data-id="${goal.id}" aria-label="${checked?'撤销完成':'完成目标'}${title}"><span>${checked?icon('check'):''}</span></button>`;
  }else if(goal.status==='active'){
   action=`<button class="goal-add-progress" aria-haspopup="dialog" data-action="goal-progress" data-id="${goal.id}" aria-label="为${title}记录进度">${icon('plus')}</button>`;
  }else if(goal.status==='paused'||goal.status==='abandoned'){
   action=`<button class="text-btn" data-action="goal-status" data-id="${goal.id}/active">恢复</button>`;
  }
  return `<article class="goal-line${once?' goal-once':''}${checked?' done':''}">
   <button class="row-open" data-action="goal-detail" data-id="${goal.id}">
    <span class="habit-icon">${icon(goal.icon||'target')}</span><span class="copy">
     <strong>${title}${tab==='history'?goalStatus(goal):''}</strong>
     ${once?listTiming(goal):`<small class="goal-meta"><span>${number(goalProgress(goal))} / ${number(goal.targetValue)} ${esc(goal.unit)}</span>${secondary}</small>`}
    </span>${action?'':icon('chevron-right')}</button>${action}${once?'':progressBar(goal)}</article>`;
 }
 const tabs=[['current','当前'],['history','历史']];
 const historyChoices=[['all','全部'],['completed','已完成'],['abandoned','已放弃']];
 function goalTab(goal){
  return goal.status==='completed'||goal.status==='abandoned'?'history':'current';
 }
 // History follows the latest closure, rather than when the goal was created.
 function historyTime(goal){
  if(goal.status==='completed')return Date.parse(goal.completedAt);
  for(let i=goal.history.length-1;i>=0;i--){
   const event=goal.history[i];
   if(event.type==='status'&&event.to==='abandoned')return Date.parse(event.at);
  }
  return Date.parse(goal.createdAt);
 }
 function renderPage(){
  const all=getState().goals.slice().reverse();
  // Keep the committed row in place through the next tap. History uses the stored status.
  const list=all.filter(goal=>goalTab(goal)===tab||(tab==='current'&&goal.status==='completed'&&goal.mode==='once'&&justCompleted.has(goal.id)));
  const create=(style='text-btn page-action')=>`<button class="${style}" data-action="goal-new" aria-label="新建目标" title="新建目标" aria-haspopup="dialog">${icon('plus')}${style==='btn'?'新建目标':''}</button>`;
  const header=`${head('目标','',tab==='history'||list.length?create():'')}
   <div class="section-tabs" role="group" aria-label="目标列表">${tabs.map(([id,label])=>`<button data-action="goal-tab" data-id="${id}" class="${tab===id?'selected':''}" aria-pressed="${tab===id}">${label}</button>`).join('')}</div>`;
  const rows=goals=>goals.map(goalRow).join('');
  if(tab==='history'){
   const filtered=list.filter(g=>historyFilter==='all'||g.status===historyFilter)
    .map(goal=>({goal,at:historyTime(goal)})).sort((a,b)=>b.at-a.at).map(({goal})=>goal);
   const content=rows(filtered)||`<div class="empty">${icon('goals')}<h3>${list.length?'没有符合条件的目标':'暂无历史目标'}</h3><p>已完成和已放弃的目标会保留在这里。</p></div>`;
   return {key:tab+historyFilter,header:header+filters('goal-filter','目标状态',historyChoices,historyFilter),content};
  }
  const once=list.filter(g=>g.mode==='once'&&g.status!=='paused');
  once.sort((a,b)=>(checklistSort==='icon'?iconRank(a)-iconRank(b):0)||Date.parse(b.createdAt)-Date.parse(a.createdAt));
  const grouped=checklistSort==='icon';
  const sortLabel=grouped?'按图标':'按创建时间',nextSort=grouped?'按创建时间':'按图标';
  const sortButton=`<button class="checklist-sort" data-action="goal-sort-checklist" data-mode="${checklistSort}" aria-label="清单排序：${sortLabel}，切换为${nextSort}" title="切换为${nextSort}">${icon('sort')}${sortLabel}</button>`;
  const progress=list.filter(g=>g.mode!=='once'&&g.status==='active');
  const paused=list.filter(g=>g.status==='paused');
  const checklist=once.length?folds.pinnedSection('checklist','清单',once.filter(g=>g.status==='active').length,rows(once),
   {expanded:!progress.length,accessory:sortButton}):{header:'',content:''};
  const later=paused.length?folds.section('paused','已暂停',paused.length,rows(paused)):'';
  const content=checklist.content+rows(progress)+later||`<div class="empty">${icon('goals')}<h3>暂无当前目标</h3><p>设定累计进度，或添加一次就能完成的清单事项。</p>${create('btn')}</div>`;
  return {key:tab,header:header+checklist.header,content};
 }

 function milestoneRow(){
  const key=++fieldSequence;
  return `<div class="goal-milestone-input" data-goal-milestone-row>
   <div><label for="goal-value-${key}">达到进度 <span data-unit></span></label><input id="goal-value-${key}" name="milestoneValue" type="number" inputmode="decimal" min="0.000001" step="0.000001" required></div>
   <div><label for="goal-points-${key}">奖励积分</label><input id="goal-points-${key}" name="milestonePoints" type="number" inputmode="numeric" min="0" max="1000000" step="1" required value="50"></div>
   <button type="button" class="goal-remove-row" data-action="goal-remove-row" data-id="${key}" aria-label="移除此里程碑" data-goal-row-key="${key}">×</button>
   ${dateField({id:'milestone-date-'+key,name:'milestoneDeadline',label:'里程碑截止日期',placeholder:'截止日期（可选）'})}
  </div>`;
 }
 function syncRows(){
  const form=document.querySelector('#goal-create-form');
  form.querySelector('[data-deadline-note]').hidden=!form.elements.deadline.value;
  const unit=form.elements.unit.value.trim();
  for(const span of form.querySelectorAll('[data-unit]'))span.textContent=unit?'（'+unit+'）':'';
  for(const input of form.querySelectorAll('[name="milestoneDeadline"]'))input.max=form.elements.deadline.value;
  const count=form.querySelectorAll('[data-goal-milestone-row]').length;
  form.querySelector('[data-count]').textContent=count?count+' 个':'未设置';
 }
 function quantityFields(goal){return `<div class="field-row" data-progress-only><div><label for="goal-target">目标总量</label><input id="goal-target" name="targetValue" type="number" inputmode="decimal" min="0.000001" max="1000000000" step="0.000001" required value="${goal?.targetValue??''}" placeholder="100"></div><div><label for="goal-unit">单位</label><input id="goal-unit" name="unit" maxlength="12" required value="${esc(goal?.unit??'')}" placeholder="题 / 页 / km"></div></div>`}
 function modeForm(id){
  const goal=getGoal(id),once=goal.mode==='once';
  if(!canChangeGoalMode(goal))throw new Error('已有进度或里程碑，不能切换完成方式。');
  modal(once?'改为累计进度':'改为清单事项',`<form id="goal-mode-form" data-goal-form data-id="${id}">
   <p>${esc(goal.title)}</p>
   ${once?quantityFields(goal):'<p>切换后可以直接勾选完成，截止日期和完成奖励保持不变。</p>'}
   <input type="hidden" name="mode" value="${once?'progress':'once'}">
   <div class="modal-actions"><button type="button" class="btn secondary" data-action="goal-detail" data-id="${id}">返回</button><button class="btn" type="submit">确认切换</button></div>
  </form>`);
 }
 function createForm(){modal('新建目标',`<form id="goal-create-form" data-goal-form><label for="goal-title">标题</label><input id="goal-title" name="title" maxlength="60" required>${choiceField('goalMode','完成方式',[['progress','累计进度'],['once','清单事项']],'progress','segmented')}${iconPicker('target','目标图标')}${quantityFields()}
   <div class="setting-line"><label for="goal-deadline-trigger">截止日期</label>${dateField({id:"goal-deadline",name:"deadline",label:"截止日期",placeholder:"未设置"})}</div>
   <p class="form-note" data-deadline-note hidden>目标逾期仍可获得完成奖励。</p><div class="setting-line"><label for="goal-completion-points">完成奖励</label><div><input id="goal-completion-points" name="completionPoints" type="number" inputmode="numeric" min="0" max="1000000" step="1" value="100" required> 分</div></div>
   <details class="extra" data-progress-only><summary>里程碑 <span class="sub" data-count>未设置</span></summary>
    <p class="form-note">超过里程碑截止日达成，不发该里程碑奖励。</p>
    <div id="goal-milestone-fields"></div><button type="button" class="text-btn" data-action="goal-add-row">${icon('plus')} 添加里程碑</button>
   </details><div class="modal-actions"><button class="btn" type="submit">创建目标</button></div></form>`);
  const form=document.querySelector('#goal-create-form');
  function syncFields(){
   const once=form.elements.goalMode.value==='once';
   form.elements.title.placeholder=once?'例如，看完一部电影':'例如，冬季跑满 100 公里';
   for(const section of form.querySelectorAll('[data-progress-only]')){
    section.hidden=once;
    for(const input of section.querySelectorAll('input'))input.disabled=once;
   }
  }
  form.addEventListener('change',e=>{if(e.target.name==='goalMode')syncFields();if(e.target.name==='deadline')syncRows()});
  form.elements.unit.addEventListener('input',syncRows);
  syncFields();
 }
 function reveal(id,showRow=false){
  const goal=getGoal(id),next=goalTab(goal);
  if(tab!==next){resetRows();tab=next;showRow=true}
  if(tab==='history'&&historyFilter!==goal.status)historyFilter='all';
  if(showRow&&goal.status==='active'&&goal.mode==='once')folds.set('checklist',true);
  navigate();render();
  if(showRow)revealRow('goal-detail',id);
  detail(id);
 }
 function nextMilestone(goal,milestones){
  if(goal.status!=='active')return '';
  const current=goalProgress(goal);
  const next=milestones.find(m=>milestoneValue(goal,m)>current);
  if(!next)return '';
  const target=milestoneValue(goal,next);
  const expired=next.deadline&&next.deadline<today();
  const reward=expired?'已逾期 · 无奖励':next.points?`+${number(next.points)} 分`:'';
  return `<div class="next-milestone">
   <div class="row"><strong>下个里程碑 · ${number(target)} ${esc(goal.unit)}</strong><b class="${expired?'overdue':'logged'}">${reward}</b></div>
   ${next.deadline?`<small>${date(next.deadline)} 截止</small>`:''}
  </div>`;
 }
 function milestoneView(goal,milestones){
  return milestones.map(m=>{
   const reached=milestoneReached(goal,m),paid=milestonePaid(goal,m);
   const expired=m.deadline&&(reached?!paid:m.deadline<today());
   const status=paid?'已发放':expired?(reached?'逾期达成 · 未发奖':'已逾期 · 无奖励'):m.firstReachedAt?'进度已回退':'尚未达成';
   return `<div class="goal-milestone-row">
    <span class="goal-threshold ${paid?'reached':''}">${number(milestoneValue(goal,m))} ${esc(goal.unit)}</span>
    <div class="goal-milestone-copy"><strong>${expired?'0':'+'+number(m.points)} 分</strong>
     <small>${status}${m.deadline?' · 截止 '+date(m.deadline):''}${m.firstReachedAt?'<br>首次达成 '+timestamp(m.firstReachedAt):''}</small></div>
    ${m.firstReachedAt?icon('lock'):`<button class="text-btn" data-action="goal-edit-milestone" data-id="${goal.id}/${m.id}">编辑</button>`}
   </div>`;
  }).join('');
 }
 function historyRows(goal){
  // Use the amount in effect at each grant or reversal, including older records.
  let points=goal.history[0].completionPoints;
  return goal.history.map(entry=>{
   if(entry.type==='completionPoints')points=entry.to;
   return `<li><span>${esc(historyText(entry,goal,points))}</span><time>${timestamp(entry.at)}</time></li>`;
  }).reverse().join('');
 }
 function historyText(entry,goal,points){
  if(entry.type==='completionPoints')return `完成奖励 ${number(entry.from)} → ${number(entry.to)} 分`;
  if(entry.type==='created')return '创建目标';
  if(entry.type==='mode')return entry.to==='once'?'改为清单事项':'改为累计进度';
  if(entry.type==='status'&&goal.mode==='once'&&entry.reason==='progress')return entry.to==='completed'?'完成目标':'撤销完成';
  if(entry.type==='deadline')return `截止日期：${date(entry.from)} → ${date(entry.to)}`;
  if(entry.type==='status')return `${labels[entry.from]} → ${labels[entry.to]}${entry.reason==='progress'?(entry.to==='completed'?' · 进度达到 100%':' · 修正进度后恢复'):''}`;
  const parts=entry.changes.map(change=>{
   const m=goal.milestones.find(item=>item.id===change.milestoneId);
   const action={grant:'发放 '+change.points+' 分',revoke:'扣回 '+change.points+' 分',miss:'逾期未发奖',reset:'进度回退，积分不变'};
   return number(milestoneValue(goal,m))+' '+esc(goal.unit)+' 里程碑'+action[change.action];
  });
  if(entry.completion)parts.push(`完成奖励${entry.completion==='grant'?'发放':'回滚'} ${number(points)} 分`);
  return parts.join('；');
 }
 function progressDetails(goal,milestones){
  const id=goal.id,events=goal.progressEvents;
  const reached=milestones.filter(m=>milestoneReached(goal,m)).length;
  const latest=events.length?`上次 +${number(events.at(-1).value)} ${esc(goal.unit)}`:'暂无记录';
  return `<details class="sheet-fold"><summary>全部里程碑<span class="sub">${milestones.length?`${reached} / ${milestones.length}`:'未设置'}</span></summary>
   ${milestoneView(goal,milestones)}<button class="text-btn" data-action="goal-edit-milestone" data-id="${id}">${icon('plus')}添加里程碑</button>
  </details>
  <details class="sheet-fold"><summary>进度记录<span class="sub">${latest}</span></summary>${events.length?`<div class="goal-event-list">${[...events].reverse().map((entry,i)=>`<div class="goal-event"><div class="row"><div><strong>+${number(entry.value)} ${esc(goal.unit)}</strong><time>${timestamp(entry.createdAt)}</time></div><button class="text-btn" data-action="goal-edit-progress" data-id="${id}/${entry.id}" aria-label="编辑进度记录 ${events.length-i}">编辑</button></div>${entry.edits.length?`<details class="goal-history"><summary>已修改 ${entry.edits.length} 次</summary><ul>${entry.edits.map(edit=>`<li><span>+${number(edit.from)} → +${number(edit.to)}</span><time>${timestamp(edit.at)}</time></li>`).join('')}</ul></details>`:''}</div>`).join('')}</div>`:'<p class="form-note">暂无进度记录。</p>'}</details>`;
 }
 function goalAction(goal){
  const id=goal.id;
  if(goal.status==='completed')return goal.mode==='once'? `<button class="text-btn" data-action="goal-undo" data-id="${id}">撤销完成</button>`:'';
  if(goal.status!=='active')return `<button class="btn outline detail-cta" data-action="goal-status" data-id="${id}/active">恢复目标</button>`;
  return goal.mode==='once'?
   `<button class="goal-quick-action" data-action="goal-complete" data-id="${id}"><span>${icon('check')}标为完成</span></button>`:
   `<button class="goal-quick-action" data-action="goal-progress" data-id="${id}" aria-haspopup="dialog"><span>${icon('plus')}记进度</span></button>`;
 }
 function goalOptions(goal){
  const id=goal.id,once=goal.mode==='once';
  const deadlineChanges=goal.history.filter(e=>e.type==='deadline');
  return `<div id="detail-options" hidden>
   <button class="goal-option" data-action="goal-icon" data-id="${id}">更换图标${icon('chevron-right')}</button>
   ${canChangeGoalMode(goal)?`<button class="goal-option" data-action="goal-mode" data-id="${id}">改为${once?'累计进度':'清单事项'}${icon('chevron-right')}</button>`:''}
   <button class="goal-option" data-action="goal-deadline" data-id="${id}">截止日期<span class="goal-deadline ${goal.status!=='completed'&&goal.deadline&&goal.deadline<today()?'overdue':''}">${date(goal.deadline)}</span>${icon('chevron-right')}</button>
   ${deadlineChanges.length?`<details class="goal-history"><summary>截止日期历史</summary><ul><li><span>原始截止日期：${date(goal.history[0].deadline)}</span><time>${timestamp(goal.createdAt)}</time></li>${deadlineChanges.map(e=>`<li><span>${date(e.from)} → ${date(e.to)}</span><time>${timestamp(e.at)}</time></li>`).join('')}</ul></details>`:''}
   <details class="goal-history"><summary>目标与积分记录<span class="sub">${goal.history.length}</span></summary>
    <ul>${historyRows(goal)}</ul>
   </details>
   <div class="goal-management">
    ${goal.status==='active'?`<button data-action="goal-status" data-id="${id}/paused">暂停目标</button>`:''}
    ${goal.status==='active'||goal.status==='paused'?`<button data-action="goal-abandon" data-id="${id}">放弃目标</button>`:''}
    <button data-action="goal-delete" data-id="${id}">删除目标</button>
   </div>
  </div>`;
 }
 function detail(id){
  const goal=getGoal(id),once=goal.mode==='once',done=goal.status==='completed';
  const earned=goalEarned(goal);
  const milestones=[...goal.milestones].sort((a,b)=>milestoneValue(goal,a)-milestoneValue(goal,b));
  modal(goal.title,`<div class="goal-detail">
   ${once?'':progressAmount(goal)+progressBar(goal)+nextMilestone(goal,milestones)}
   <div class="row detail-outcome">
    <div class="detail-payoff">
     ${done?`<span>已获积分</span><strong>${icon('coin')}${number(earned)}<span class="sr-only"> 分</span></strong>`:`
     <button type="button" class="edit-goal-reward" data-action="goal-reward" data-id="${id}" aria-label="修改完成奖励，当前 ${number(goal.completionPoints)} 分" aria-haspopup="dialog">
      <span>完成奖励</span><strong>${icon('coin')}${number(goal.completionPoints)}${icon('edit')}</strong>
     </button>
     ${earned?`<small>已获 ${number(earned)} 分</small>`:''}`}
    </div>
    ${goalAction(goal)}
   </div>
   ${goalOptions(goal)}
   ${once?'':progressDetails(goal,milestones)}
  </div>`,{art:goal.icon||'target',caption:`${goalStatus(goal)}${!done&&goal.deadline?deadlineLabel(goal):`<span>${done?timestamp(goal.completedAt):once?'清单事项':'累计进度'}</span>`}`});
 }
 function progressForm(key,editing=false){
  const [id,eventId]=key.split('/'),goal=getGoal(id),entry=editing?goal.progressEvents.find(e=>e.id===eventId):null;
  if(editing&&!entry)throw new Error('进度记录不存在。');
  if(!editing&&goal.status!=='active')throw new Error('请先恢复目标，再添加进度。');
  const max=(quantityUnits(goal.targetValue)-Math.round(goalProgress(goal)*SCALE)+(entry?quantityUnits(entry.value):0))/SCALE;
  const unit=esc(goal.unit),initial=entry?entry.value:max>=1?1:'';
  modal(editing?'修改进度':'增加进度',`<form id="goal-progress-form" data-goal-form data-id="${id}" data-event-id="${entry?.id||''}">
   <div class="progress-context"><strong>${esc(goal.title)}</strong><span>${number(goalProgress(goal))} / ${number(goal.targetValue)} ${unit}</span></div>
   ${entry?`<p>原记录 +${number(entry.value)} ${unit} · ${timestamp(entry.createdAt)}</p>`:''}
   <div class="progress-entry">
    <button type="button" data-step="-1" aria-label="减少 1 ${unit}">−</button>
    <label><span class="sr-only">${editing?'修改记录':'本次增加'}（${unit}）</span>
     <input id="goal-progress-value" name="value" type="number" inputmode="decimal" min="0.000001" max="${max}" step="0.000001" required value="${initial}" placeholder="0" aria-describedby="progress-preview">
     <span aria-hidden="true">${goal.unit.length<=4?unit:''}</span></label>
    <button type="button" data-step="1" aria-label="增加 1 ${unit}">+</button>
   </div>
   <p id="progress-preview" class="form-note" role="status"></p>
   ${editing?'<p class="form-note">修改后重新结算积分；余额不足时不会保存修改。</p>':''}
   <div class="modal-actions"><button type="button" class="btn secondary" data-action="goal-detail" data-id="${id}">返回</button><button class="btn" type="submit">保存</button></div>
  </form>`);
  const input=document.getElementById('goal-progress-value'),form=input.form;
  const preview=form.querySelector('#progress-preview'),steps=form.querySelectorAll('[data-step]');
  const limit=quantityUnits(max);
  function update(){
   input.style.setProperty('--digits',Math.max(1,input.value.length));
   const units=quantityUnits(input.valueAsNumber);
   steps[0].disabled=!(units>SCALE);
   steps[1].disabled=(units===null&&!!input.value)||(units||0)+SCALE>limit;
   if(!units||units>limit){
    preview.textContent=(editing?'最多可填 ':'最多可增加 ')+number(max)+' '+goal.unit;
    return;
   }
   const total=quantityUnits(goal.targetValue)-limit+units;
   const hits=goal.milestones.filter(m=>!milestoneReached(goal,m)&&quantityUnits(milestoneValue(goal,m))<=total);
   const missed=hits.filter(m=>m.deadline&&m.deadline<today());
   const completes=units===limit;
   const status=[hits.length?'达成里程碑'+(missed.length?'（'+missed.length+' 个逾期无奖励）':''):'',completes?(editing?'已达目标':'完成目标'):''].filter(Boolean);
   if(!editing){
    const reward=hits.filter(m=>!missed.includes(m)).reduce((sum,m)=>sum+m.points,0)+(completes?goal.completionPoints:0);
    if(reward>0)status.push('预计 +'+number(reward)+' 分');
   }
   preview.textContent='保存后 '+number(total/SCALE)+' / '+number(goal.targetValue)+' '+goal.unit+(status.length?' · '+status.join(' · '):'');
  }
  for(const button of steps)button.onclick=()=>{
   const units=quantityUnits(input.valueAsNumber)||0;
   input.value=String((units+Number(button.dataset.step)*SCALE)/SCALE);
   input.dispatchEvent(new Event('input',{bubbles:true}));
  };
  input.addEventListener('input',update);
  input.addEventListener('focus',()=>input.select(),{once:true});
  update();
 }
 function rewardForm(id){
  const goal=getGoal(id),current=goal.completionPoints;
  if(goal.status==='completed')throw new Error('已完成的目标不能修改完成奖励。');
  modal('修改完成奖励',`<form id="goal-reward-form" data-goal-form data-id="${id}">
   <p>${esc(goal.title)} · 当前 ${number(current)} 分</p>
   <label for="goal-reward-value">完成奖励（分）</label>
   <input id="goal-reward-value" name="completionPoints" type="number" inputmode="numeric" min="0" max="1000000" step="1" required value="${current}" aria-describedby="goal-reward-note">
   <p class="form-note" id="goal-reward-note" role="status"></p>
   <div class="modal-actions"><button type="button" class="btn secondary" data-action="goal-detail" data-id="${id}">返回</button><button type="submit" class="btn">保存</button></div>
  </form>`);
  const input=document.querySelector('#goal-reward-value'),note=document.querySelector('#goal-reward-note');
  const save=document.querySelector('button[form="goal-reward-form"]');
  function preview(){
   const valid=input.validity.valid;
   save.disabled=!!input.form.dataset.conflict||!valid||input.valueAsNumber===current;
   note.classList.toggle('invalid',!valid);
   note.textContent=valid?'完成目标时发放（逾期也可）。设为 0 分则无完成奖励。'+(goal.milestones.length?' 里程碑奖励不变。':''):'请输入 0 到 1,000,000 之间的整数。';
  }
  input.addEventListener('input',preview);
  preview();
 }
 function iconForm(id){const goal=getGoal(id);modal('更换目标图标',`<form id="goal-icon-form" data-goal-form data-id="${id}"><p>${esc(goal.title)}</p>${iconPicker(goal.icon||'target','目标图标')}<div class="modal-actions"><button type="button" class="btn secondary" data-action="goal-detail" data-id="${id}">返回</button><button class="btn" type="submit">保存图标</button></div></form>`)}
 function deadlineForm(id){const goal=getGoal(id);modal('修改截止日期',`<form id="goal-deadline-form" data-goal-form data-id="${id}"><p>${esc(goal.title)}<br>当前截止日期：${date(goal.deadline)}</p><label for="goal-new-deadline-trigger">新的截止日期</label>${dateField({id:"goal-new-deadline",name:"deadline",value:goal.deadline||"",label:"截止日期",placeholder:"未设截止日期"})}<p class="form-note">留空即取消截止日期。逾期仍可完成目标并获得完成奖励。日期变更会保留记录。</p><div class="modal-actions"><button type="button" class="btn secondary" data-action="goal-detail" data-id="${id}">返回</button><button class="btn" type="submit">保存日期</button></div></form>`)}
 function milestoneForm(key){
  const [id,milestoneId]=key.split('/'),goal=getGoal(id),milestone=milestoneId?goal.milestones.find(m=>m.id===milestoneId):null;
  if(milestoneId&&!milestone)throw new Error('里程碑不存在。');if(milestone?.firstReachedAt)throw new Error('已达成过的里程碑不能修改。');
  modal(milestone?'编辑里程碑':'添加里程碑',`<form id="goal-milestone-form" data-goal-form data-id="${id}" data-milestone-id="${milestone?.id||''}"><p>${esc(goal.title)} · 当前 ${number(goalProgress(goal))} / ${number(goal.targetValue)} ${esc(goal.unit)}</p>
   <label for="goal-milestone-value">达到进度（${esc(goal.unit)}）</label>
   <input id="goal-milestone-value" name="value" type="number" inputmode="decimal" min="0.000001" step="0.000001" required value="${milestone?milestoneValue(goal,milestone):''}">
   <label for="milestone-date-trigger">截止日期（可选）</label>
   ${dateField({id:'milestone-date',name:'deadline',label:'里程碑截止日期',max:goal.deadline||'',value:milestone?.deadline||'',placeholder:'未设置'})}
   <label for="goal-milestone-points">奖励积分</label><input id="goal-milestone-points" name="points" type="number" inputmode="numeric" min="0" max="1000000" step="1" required value="${milestone?.points??50}"><p class="form-note">达成后里程碑不可修改。截止当天达成仍有积分，逾期不发该里程碑奖励。</p><div class="modal-actions"><button type="button" class="btn secondary" data-action="goal-detail" data-id="${id}">返回</button><button class="btn" type="submit">保存里程碑</button></div>${milestone?`<button type="button" class="text-btn goal-delete" data-action="goal-delete-milestone" data-id="${id}/${milestone.id}">删除未达成的里程碑</button>`:''}</form>`);
 }
 function resultMessage(result){return result.status==='completed'?`目标已完成${result.pointsDelta>0?`，+${result.pointsDelta} 分`:''}`:result.pointsDelta>0?`已保存，+${result.pointsDelta} 分`:result.pointsDelta<0?`已保存，扣回 ${-result.pointsDelta} 分`:'已保存'}
 const actions={
  'goal-mode':modeForm,'goal-reward':rewardForm,
  'goal-delete':id=>{
   const goal=getGoal(id);
   confirm('删除目标？',`「${esc(goal.title)}」和所有进度记录将永久删除，无法恢复。保留已获得的 ${number(goalEarned(goal))} 分。`,'goal-confirm-delete',id,'确认删除');
  },
  'goal-confirm-delete':id=>{commit(s=>deleteGoal(s,id));close();toast('目标已删除，已获积分保留')},

  'goal-complete':id=>{
   const result=commit(s=>setGoalCompleted(s,id,true),{afterSave:()=>justCompleted.add(id)});
   if(document.querySelector('#dialog').open)close();
   const control=document.querySelector(`.page-list [data-action="goal-undo"][data-id="${id}"]`);
   control?.classList.add('just-checked');
   control?.focus({preventScroll:true});
   const goal=getGoal(id);
   toast(goal.title+(result.pointsDelta>0?` · +${number(result.pointsDelta)} 分`:''),{title:'清单事项已完成'});
  },
  'goal-undo':id=>confirm('撤销完成？',`「${esc(getGoal(id).title)}」将回到清单，扣回 ${getGoal(id).completionPoints} 分。`,'goal-confirm-undo',id,'撤销完成'),
  'goal-confirm-undo':id=>{commit(s=>setGoalCompleted(s,id,false),{afterSave:()=>justCompleted.delete(id)});close();toast('已撤销完成，目标已回到清单')},
  'goal-sort-checklist':()=>{
   checklistSort=checklistSort==='icon'?'created':'icon';
   try{localStorage.setItem(CHECKLIST_SORT_KEY,checklistSort)}catch{}
   // Explicit reordering reveals the new order, but never changes the fold preference.
   const expanded=document.getElementById('toggle-checklist')?.getAttribute('aria-expanded')==='true';
   render({resetScroll:expanded});
   document.querySelector('[data-action="goal-sort-checklist"]')?.focus({preventScroll:true});
  },
  'goal-tab':value=>{if(tab!==value&&tabs.some(([id])=>id===value)){resetRows();tab=value;render()}},
  'goal-filter':value=>{if(historyChoices.some(([id])=>id===value)){historyFilter=value;render()}},
  'goal-icon':iconForm,'goal-new':createForm,'goal-detail':detail,'goal-progress':key=>progressForm(key),'goal-edit-progress':key=>progressForm(key,true),'goal-deadline':deadlineForm,'goal-edit-milestone':milestoneForm,
  'goal-add-row':()=>{const container=document.querySelector('#goal-milestone-fields');if(container.children.length>=50)throw new Error('最多设置 50 个里程碑。');container.insertAdjacentHTML('beforeend',milestoneRow());syncRows();container.lastElementChild.querySelector('input').focus()},
  'goal-remove-row':key=>{document.querySelector(`[data-goal-row-key="${key}"]`)?.closest('[data-goal-milestone-row]').remove();syncRows()},
  'goal-status':key=>{const [id,status]=key.split('/');commit(s=>changeGoalStatus(s,id,status));reveal(id,status==='active');toast(status==='active'?'目标已恢复':'目标已暂停')},
  'goal-abandon':id=>confirm('放弃这个目标？','原进度、积分和全部历史会保留。之后可以从目标历史中恢复。','goal-confirm-abandon',id,'放弃并保留记录'),
  'goal-confirm-abandon':id=>{commit(s=>changeGoalStatus(s,id,'abandoned'));reveal(id);toast('已移入目标历史，随时可以恢复')},
  'goal-delete-milestone':key=>confirm('删除这个未达成的里程碑？','该里程碑尚未发放积分，删除不会影响现有进度或余额。','goal-confirm-delete-milestone',key,'删除里程碑'),
  'goal-confirm-delete-milestone':key=>{const [id,milestoneId]=key.split('/');commit(s=>deleteGoalMilestone(s,id,milestoneId));detail(id);toast('未达成的里程碑已删除')}
 };
 function submit(form){
  const data=new FormData(form),id=form.dataset.id;
  if(form.id==='goal-mode-form'){
   commit(s=>changeGoalMode(s,id,data.get('mode'),Number(data.get('targetValue')),data.get('unit')));
   reveal(id,true);return;
  }
  if(form.id==='goal-create-form'){
   const mode=data.get('goalMode');
   const milestones=mode==='once'?[]:[...form.querySelectorAll('[data-goal-milestone-row]')].map(row=>({value:Number(row.querySelector('[name="milestoneValue"]').value),deadline:row.querySelector('[name="milestoneDeadline"]').value||null,points:Number(row.querySelector('[name="milestonePoints"]').value)}));
   const goal=commit(s=>createGoal(s,{mode,title:data.get('title').trim(),icon:data.get('icon'),targetValue:Number(data.get('targetValue')),unit:data.get('unit'),completionPoints:Number(data.get('completionPoints')),deadline:data.get('deadline')||null,milestones}));close();tab='current';historyFilter='all';
   if(mode==='once')folds.set('checklist',true)
   navigate();render();revealRow('goal-detail',goal.id)
   document.querySelector(`[data-action="goal-detail"][data-id="${goal.id}"]`)?.closest('article')?.classList.add('added')
   toast(mode==='once'?'已添加到清单':'已创建目标');return;
  }
  if(form.id==='goal-reward-form'){
   const points=form.elements.completionPoints.valueAsNumber;
   commit(s=>changeCompletionPoints(s,id,points));
   detail(id);
   toast('完成奖励已更新');
   return;
  }
  if(form.id==='goal-icon-form'){commit(s=>changeGoalIcon(s,id,data.get('icon')));reveal(id);toast('目标图标已更新');return}
  if(form.id==='goal-progress-form'){
   const before=getGoal(id),value=Number(data.get('value'));
   const result=commit(s=>form.dataset.eventId?editGoalProgress(s,id,form.dataset.eventId,value):addGoalProgress(s,id,value));
   const after=getGoal(id);
   const hits=after.milestones.filter(m=>milestoneReached(after,m)&&!milestoneReached(before,m));
   const missed=hits.filter(m=>!milestonePaid(after,m)).length;
   const message=hits.length?`达成 ${hits.length} 个里程碑${missed?`（${missed} 个逾期未发奖）`:''}，`:'';
   reveal(id);
   moveProgress(id,goalProgress(before)/before.targetValue,goalProgress(after)/after.targetValue);
   const firstHits=hits.filter(m=>!before.milestones.find(old=>old.id===m.id)?.firstReachedAt);
   const completedNow=before.status!=='completed'&&after.status==='completed';
   // Corrections and missed milestone rewards keep their ordinary result text.
   // The receipt only acknowledges new progress; it never rewards a repeated edit.
   if(!form.dataset.eventId&&(completedNow||firstHits.some(m=>milestonePaid(after,m)))){
    const headings=[completedNow?'目标已完成':'',hits.length?`达成 ${hits.length} 个里程碑${missed?`（${missed} 个逾期未发奖）`:''}`:''].filter(Boolean);
    const milestones=hits.length&&hits.length<=3?hits.map(m=>number(milestoneValue(after,m))+' '+after.unit).join('、'):'';
    toast([milestones,result.pointsDelta>0?'+'+number(result.pointsDelta)+' 分':''].filter(Boolean).join(' · '),{title:headings.join(' · ')});
   }else toast(message+resultMessage(result));
   return;
  }
  let result;
  if(form.id==='goal-deadline-form')result=commit(s=>changeGoalDeadline(s,id,data.get('deadline')||null));
  if(form.id==='goal-milestone-form')result=commit(s=>saveGoalMilestone(s,id,{value:Number(data.get('value')),deadline:data.get('deadline')||null,points:Number(data.get('points'))},form.dataset.milestoneId||null));
  reveal(id);toast(resultMessage(result));
 }
 return {renderPage,actions,submit,resetRows,resetView:()=>{resetRows();tab='current';historyFilter='all';fieldSequence=0;checklistSort=readChecklistSort()}};
}
