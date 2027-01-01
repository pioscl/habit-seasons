import {bindSheet,countBalance} from './motion.js';
import {createHabitLibrary,nextPeriod} from './habit-library.js';
import {createFolds,revealRow} from './list-controls.js';
import {GOAL_ICONS,GOAL_ICON_GROUPS,suggestGoalIcon} from './habit-icons.js';
import {LOCAL_DATA_KEY,HABIT_VIEW_KEY,clearStoredData} from './local-data.js';
import {dateField,initDatePickers,syncDateFields,closeDatePicker,validateDateFields} from './date-picker.js';
import {createGoalUI} from './goal-ui.js';
import {createActivityUI} from './activity-ui.js';
import {bindSwipeNavigation} from './swipe-navigation.js';
import {renderCycleCalendar,cycleCalendarNavigation,formatWeekProgress} from './cycle-calendar.js';
import {cycleCheckInCounts} from './habit-math.js';
import {deleteCycle,deleteTemplate,habitDeletionImpact} from './model.js';
import {quickHabitCycles,sundayBackfillSummary} from './today-view.js';
import {HABIT_ICON_GROUPS} from './habit-icons.js';
import {STORED_REWARD_ICONS,REWARD_ICON_GROUPS,suggestRewardIcon,rewardIconKey} from './reward-icons.js';
import {renderIcon,iconChoices,showIconGroup,bindIconSuggestions} from './icons.js';
import {HABIT_ICONS,upgrade,canBackfill,backfillCheckIn,weekStart,weekProgress,todayPlan,dayPlanSummary,today,parseDate,shiftDate,monthEnd,daysBetween,expected,scheduled,balance,earnedPoints,initialState,validate,uid,startCycle,checkIn,undoCheckIn,finishCycle,redeem,isOneTimeReward,rewardAvailable,rewardRedeemed,rewardExhausted,saveReward,archiveReward,deleteReward,dateValid,frequencyValid,requiredCheckins,cycleOutcome,checkInReward,undoCheckInCost,weeklyAwards,cyclePoints} from './model.js';
export const icon=renderIcon;
const KEY=LOCAL_DATA_KEY;
const VIEW_KEY=HABIT_VIEW_KEY;
function readHabitView(){try{return localStorage.getItem(VIEW_KEY)==='detail'?'detail':'quick'}catch{return 'quick'}}
let habitView=readHabitView();
const folds=createFolds();
let state,storageError='',lastRaw=null,page='home',rewardTab='shop';
let pendingHabitDeletion=null;
let cycleCalendarView=null;
let backdropPress=null;
const el=document.querySelector('#app'),dialog=document.querySelector('#dialog');
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=d=>d.replaceAll('-','.');
const cycleNote=c=>c.note?.trim()?`<span class="cycle-note">${esc(c.note)}</span>`:'';
const difficulty={easy:'轻松',medium:'适中',hard:'挑战'};
const schedule=c=>c.frequency.type==='daily'?'每天':c.frequency.type==='weekly'?`每周 ${c.frequency.times} 次`:`每周${[1,2,3,4,5,6,0].filter(d=>c.frequency.days.includes(d)).map(d=>['日','一','二','三','四','五','六'][d]).join('、')}`;
const count=c=>state.checkins.filter(x=>x.cycleId===c.id).length;
function cyclePlanProgress(c){
 const {recorded,counted}=cycleCheckInCounts(state,c);
 const planned=expected(c);
 const percent=counted/Math.max(planned,1)*100;
 // Long cycles should not read 0% after a check-in or 100% before the end.
 const rate=Number(percent.toFixed(percent<0.1||percent>99.9?2:1));
 return {recorded,counted,planned,extra:recorded-counted,rate};
}
const cycleStatus=c=>({active:'进行中',completed:'已达标',failed:'未达标',ended:'提前结束'}[c.status]);
const thresholdText=c=>c.completionThreshold===null?'不设最低打卡次数，到期归档时视为达标':`本期达标要求 ${c.completionThreshold}% · 至少完成 ${requiredCheckins(c)} / ${expected(c)} 次`;
const cycleNum=c=>state.cycles.filter(x=>x.templateId===c.templateId).findIndex(x=>x.id===c.id)+1;

function load({initialize=true}={}){try{lastRaw=localStorage.getItem(KEY);state=lastRaw?upgrade(JSON.parse(lastRaw)):initialState();if(!lastRaw&&initialize){localStorage.setItem(KEY,JSON.stringify(state));lastRaw=localStorage.getItem(KEY)}storageError=''}catch(e){state=initialState();storageError='本地数据无法读取或浏览器禁止存储。已有数据不会被覆盖；请先导出原始数据，或导入有效备份。'}}
function commit(fn,{replace=false,afterSave}={}){
 if(storageError&&!replace)throw new Error('本地数据暂不可用，请先到数据与设置恢复备份。');
 const raw=localStorage.getItem(KEY);
 if(!replace&&raw!==lastRaw){
  const previous=state;
  load({initialize:false});
  render();
  syncDraft(previous);
  throw new Error('另一个页面更新了数据，请核对后再提交。');
 }
 const next=structuredClone(state),result=fn(next);
 next.revision=(state.revision||0)+1;
 validate(next);
 const serialized=JSON.stringify(next);
 try{localStorage.setItem(KEY,serialized)}
 catch{throw new Error('保存失败，设备空间不足或浏览器禁止存储。本次操作未生效。')}
 const previous=replace?null:balance(state);
 state=next;lastRaw=serialized;storageError='';
 if(replace)resetLists();
 afterSave?.();
 render();
 if(!replace)queueMicrotask(()=>{if(state===next)countBalance(el,previous,balance(next))});
 return result;
}
let toastTimer;
// A quiet receipt for a meaningful, successfully saved outcome. It uses the
// existing live region, never takes focus, and is not replayed when rendering.
function paintStatus(node,msg,receipt){
 node.classList.toggle('achievement-receipt',!!receipt);
 node.replaceChildren();
 if(!receipt){node.textContent=msg;return}
 const art=document.createElement('span');
 art.className='receipt-art';art.setAttribute('aria-hidden','true');
 if(receipt.art){
  art.innerHTML=icon(receipt.art);
 }else{
  const mark=document.createElement('img');
  mark.src='./icon.svg';mark.alt='';mark.width=28;mark.height=28;
  art.append(mark);
 }
 const copy=document.createElement('span');copy.className='receipt-copy';
 const title=document.createElement('strong');title.textContent=receipt.title;
 const detail=document.createElement('span');detail.textContent=msg;
 copy.append(title);
 if(msg)copy.append(document.createTextNode(' '),detail);
 node.append(art,copy);
}
function toast(msg,receipt=null){
 const inline=dialog.open&&dialog.querySelector('.dialog-status');
 if(inline){paintStatus(inline,msg,receipt);return}
 const t=document.querySelector('#toast');
 paintStatus(t,msg,receipt);t.classList.add('show');clearTimeout(toastTimer);
 toastTimer=setTimeout(()=>{t.classList.remove('show')},receipt?4200:3500);
}
function modal(title,body,{art,caption,tool}={}){
 pendingHabitDeletion=null;backdropPress=null;closeDatePicker();
 document.querySelector('#toast').classList.remove('show');
 dialog.classList.remove('habit-record','habit-delete-confirmation');
 const heading=`<h2 id="dialog-title" tabindex="-1" autofocus>${esc(title)}</h2>`;
 const controls=art?(tool??`<button type="button" class="detail-more" data-action="detail-options" aria-label="更多操作" aria-expanded="false" aria-controls="detail-options" title="更多操作">${icon('more')}</button>`):'';
 dialog.innerHTML=`<div class="modal-head${art?' detail-head':''}">
  ${art?`<span class="detail-art">${icon(art)}</span>${heading}<div class="detail-caption">${caption}</div>${controls}`:heading}
  <button class="close" data-action="close" aria-label="关闭">${icon('close')}</button>
 </div><div class="modal-body">${body}<div class="error" role="alert" id="form-error"></div></div>`;
 const form=dialog.querySelector('form[data-goal-form],form[data-activity-form],#reward-form,#template-form,#start-form');
 if(form)compactForm(form);
 dialog.querySelector('.period-action,.detail-outcome')?.insertAdjacentHTML('afterend','<div class="dialog-status" role="status"></div>');
 if(!dialog.open)dialog.showModal();
 // Keep the initial focus inside the sheet without highlighting a button or opening the keyboard.
 const titleElement=dialog.querySelector('#dialog-title');
 if(document.activeElement!==titleElement)titleElement.focus({preventScroll:true});
 dialog.scrollTop=0;syncDateFields(dialog);
}
function toggleDetailOptions(){
 const panel=dialog.querySelector('#detail-options');
 const toggle=dialog.querySelector('.detail-more');
 panel.hidden=!panel.hidden;
 toggle.setAttribute('aria-expanded',String(!panel.hidden));
 toggle.title=panel.hidden?'更多操作':'收起操作';
 dialog.scrollTop=0;
}
function close(){pendingHabitDeletion=null;cycleCalendarView=null;backdropPress=null;closeDatePicker();dialog.close()}
const habitIcon=t=>`<span class="habit-icon">${icon(t.icon)}</span>`;
function empty(title,text='',button=''){
 const symbol=({gift:'gift',history:'history',home:'today',templates:'templates',goals:'goals'})[page]||'today';
 return `<div class="empty">${icon(symbol)}<h3>${title}</h3>${text?`<p>${text}</p>`:''}${button}</div>`;
}
const addAction=(action,label,style='text-btn page-action')=>`<button class="${style}" data-action="${action}" aria-label="${label}" title="${label}" aria-haspopup="dialog">${icon('plus')}${style.includes('page-action')?'':label}</button>`;
function head(title,sub='',action=''){
 const amount=balance(state);
 const wallet=page==='gift'?`<div class="wallet-summary"><span class="sr-only">可用积分</span>${icon('coin')}<strong>${amount.toLocaleString()}<small>分</small></strong></div>`:`<button class="wallet-pill" data-page="gift" aria-label="可用积分 ${amount}，查看奖励">${icon('coin')}<b>${amount.toLocaleString()}</b></button>`;
 return `<header class="page-head"><div><h1>${title}</h1>${sub?`<p class="sub">${sub}</p>`:''}</div>
 <div class="page-actions">${wallet}<button class="topbar-settings" data-page="settings" aria-label="数据与设置" ${page==='settings'?'aria-current="page"':''}>${icon('settings')}</button>${action}</div></header>`;
}
function dismiss(){
 const view=cycleCalendarView;
 if(!view?.returnAction){close();return}
 detail(view.cycleId,view.endWeek);
 const button=dialog.querySelector(`[data-action="${view.returnAction}"][data-id="${view.returnId}"]`);
 if(button&&!button.disabled)button.focus();
}
// The native dialog retargets backdrop events to itself, including on iOS.
// Check the bounds as well so the sheet's own blank space and scrollbar are safe.
function onBackdrop(event){
 if(!dialog.open||event.target!==dialog)return false;
 const {left,right,top,bottom}=dialog.getBoundingClientRect();
 return event.clientX<left||event.clientX>=right||event.clientY<top||event.clientY>=bottom;
}
function movedFromBackdrop(event){
 return backdropPress&&Math.hypot(event.clientX-backdropPress.x,event.clientY-backdropPress.y)>12;
}
dialog.addEventListener('pointerdown',event=>{
 backdropPress=event.button===0&&event.isPrimary!==false&&onBackdrop(event)?{x:event.clientX,y:event.clientY}:null;
});
dialog.addEventListener('pointermove',event=>{
 if(movedFromBackdrop(event))backdropPress=null;
});
dialog.addEventListener('pointercancel',()=>{backdropPress=null});
dialog.addEventListener('click',event=>{
 const shouldDismiss=backdropPress&&onBackdrop(event)&&!movedFromBackdrop(event);
 backdropPress=null;
 if(!shouldDismiss)return;
 event.preventDefault();
 event.stopPropagation();
 dismiss();
});
bindSheet(dialog,dismiss);
dialog.addEventListener('cancel',event=>{event.preventDefault();dismiss()});
const daysCN=['日','一','二','三','四','五','六'];
const shortDate=d=>`${+d.slice(5,7)}月${+d.slice(-2)}日`;
const dayName=d=>'周'+daysCN[parseDate(d).getDay()];
let selectedDay=null;
// Snapshot check-in IDs at entry. A new check-in (including a re-check after
// undo) stays in its original row until the next visit to today's list.
let todayVisit=null;

function weekStrip(date,now){
 const monday=weekStart(now);
 const totals=new Map();
 for(const x of state.checkins)totals.set(x.date,(totals.get(x.date)||0)+1);
 const dates=Array.from({length:7},(_,i)=>shiftDate(monday,i));
 const count=dates.reduce((sum,date)=>sum+(totals.get(date)||0),0);
 return `<div class="week-strip" role="group" aria-label="本周共打卡 ${count} 次，选择日期查看或补卡">
  ${dates.map(d=>`<button data-action="select-day" data-id="${d}" aria-pressed="${date===d}" ${d===now?'aria-current="date"':''}
  aria-label="${shortDate(d)}${dayName(d)}，${d>now?'查看计划':`打卡 ${totals.get(d)||0} 次${d<now?'，查看和补卡':''}`}" class="${d>now?'future':''} ${totals.has(d)?'has-logs':''}">
  <span>${d===now?'今':daysCN[parseDate(d).getDay()]}</span><b>${+d.slice(-2)}</b></button>`).join('')}
 </div>`;
}

function home(){
 const active=state.cycles.filter(c=>c.status==='active'),now=today();
 const date=selectedDay&&weekStart(selectedDay)===weekStart(now)?selectedDay:now;
 const isToday=date===now;
 const title=`<time datetime="${date}">${shortDate(date)}</time><span class="weekday">${dayName(date)}</span>`;
 const top=head(title,'',!isToday?`<button class="text-btn" data-action="select-day" data-id="${now}">今天</button>`:active.length?addAction('add-habit','添加习惯'):'');
 if(!active.length){
  const existing=state.templates.some(t=>!t.archived);
  return {key:date,header:top,content:empty(existing?'暂无进行中的习惯':'还没有习惯',existing?'选择一个已有习惯开始新一期，或新建习惯。':'设置名称和频率后，就可以打卡。',addAction('add-habit',existing?'添加习惯':'新建习惯','btn'))};
 }
 const strip=weekStrip(date,now);
 if(!isToday)return {key:date,header:top+strip,content:otherDay(date,now)};
 const entering=todayVisit?.date!==now;
 const checked=state.checkins.filter(x=>x.date===now);
 if(entering)todayVisit={date:now,ids:new Set(checked.map(x=>x.id))};
 const completedIds=new Set(checked.filter(x=>todayVisit.ids.has(x.id)).map(x=>x.cycleId));
 const completed=active.filter(c=>completedIds.has(c.id));
 const visible=habitView==='quick'?quickHabitCycles(state,now):active;
 const inList=visible.filter(c=>!completedIds.has(c.id));
 const shown=new Set(visible.map(c=>c.id));
 const met=habitView==='quick'?active.filter(c=>!shown.has(c.id)&&!completedIds.has(c.id)):[];
 const summary=dayPlanSummary(state,active,now);
 const grouped={required:[],behind:[],optional:[],met:[],expired:[],rest:[],future:[]};
 for(const c of inList)grouped[cycleToday(c).kind].push(c);
 const labels={required:'今日必做',behind:'本周需补卡',optional:'今日可选',met:'本周已达标，可继续打卡',rest:'今天休息',future:'尚未开始',expired:'待归档'};
 const renderList=rows=>`<ul class="habit-list">${rows.map(habitRow).join('')}</ul>`;
 const cleared=summary.required>0&&summary.completedRequired===summary.required;
 const segments=summary.required>0&&summary.required<=8
  ?Array.from({length:summary.required},(_,i)=>`<i class="step ${i<summary.completedRequired?'filled':''}"></i>`).join('')
  :summary.required?`<i style="width:${summary.completedRequired*100/summary.required}%"></i>`:'';
 const tally=cleared
  ?`<h2 class="required-complete">${icon('check')}必做已完成 <span class="tally">${summary.completedRequired} / ${summary.required}</span></h2>`
  :summary.required?`<h2>今日必做 <span class="tally">${summary.completedRequired} / ${summary.required}</span><span class="mini-progress" aria-hidden="true">${segments}</span></h2>`
  :'今天没有必做项';
 const group=kind=>{
  const rows=grouped[kind];
  if(!rows.length)return '';
  return `<section class="habit-group ${kind}" aria-label="${labels[kind]}">${kind==='required'?'':`<h2>${labels[kind]}</h2>`}${renderList(rows)}</section>`;
 };
 const actionable=group('required')+group('behind')+group('optional')+group('met');
 const later=group('expired')+group('rest')+group('future');
 const fold=(key,title,rows)=>{
  if(!rows.length)return '';
  const expanded=!entering&&el.querySelector('#'+key)?.open;
  return `<details class="quick-completed-group" id="${key}" ${expanded?'open':''}>
   <summary>${icon('chevron-right')}${title} <span>${rows.length} 项</span></summary>${renderList(rows)}</details>`;
 };
 const finished=fold('today-done','今日已打卡',completed);
 const start=weekStart(now),checks=habitView==='detail'?state.checkins.filter(x=>x.date>=start&&x.date<=now).length:0;
 const folded=habitView==='quick'?fold('week-met','本周已达标',met):`<p class="week-summary">本周打卡 ${checks} 次</p>`;
 const header=`${top}${strip}
 <div class="list-tools"><div class="habit-section-title">${tally}</div>${habitViewSwitch()}</div>`;
 return {key:date+habitView,header,content:actionable+sundayReview()+later+finished+folded};
}

function otherDay(date,now){
 const past=date<now;
 const rows=state.cycles.filter(c=>scheduled(c,date)&&(!c.endedAt||c.endedAt>=date));
 const done=new Set(state.checkins.filter(x=>x.date===date).map(x=>x.cycleId));
 const missing=new Set(rows.filter(c=>canBackfill(state,c,date)));
 const title=past?`已打卡 ${done.size} 次`:'当日计划';
 const hint=past?(missing.size?'只补记已完成的习惯，补卡后无法撤销。':'这一天没有可补卡的习惯。'):'到了当天就可以打卡。';
 return `<section class="other-day"><h2>${title}</h2><p class="sub">${hint}</p><ul class="habit-list">
 ${rows.map(c=>{
  const available=missing.has(c);
  const status=done.has(c.id)?'已打卡':past?'未打卡':c.frequency.type==='weekly'?'可安排':'计划执行';
  return `<li class="habit-row"><div class="row-open">${habitIcon(c.snapshot)}<span class="copy"><strong>${esc(c.snapshot.name)}</strong><small>${schedule(c)}</small></span></div>
  ${available?`<button class="text-btn row-action" data-action="backfill" data-id="${c.id}/${date}" aria-label="补卡，${shortDate(date)}的${esc(c.snapshot.name)}">补卡</button>`:`<span class="sub past-status">${done.has(c.id)?icon('check'):''}${status}</span>`}</li>`;
 }).join('')}</ul>${rows.length?'':'<p class="sub">当天没有安排。</p>'}</section>`;
}
function sundayReview(){
 const review=sundayBackfillSummary(state);
 if(!review?.total)return '';
 return `<details class="sunday-review" ${el.querySelector('.sunday-review')?.open?'open':''}>
 <summary>${icon('chevron-right')}回顾本周 · ${review.items.length} 项可补记，共 ${review.total} 次</summary>
 <p class="sub">只补记已完成的习惯，最晚本周日。补卡不能撤销。</p>
 ${review.items.map(item=>{
  const c=state.cycles.find(c=>c.id===item.cycleId);
  return `<button class="row review-link" data-action="review-backfill" data-id="${c.id}"><span>${esc(c.snapshot.name)}</span><small>补 ${item.count} 次 ${icon('chevron-right')}</small></button>`;
 }).join('')}</details>`;
}
function habitViewSwitch(){
 return `<div class="habit-view-switch" role="group" aria-label="习惯显示方式">${[['quick','简洁'],['detail','详细']].map(([value,label])=>`<button data-action="habit-view" data-id="${value}" aria-pressed="${habitView===value}">${label}</button>`).join('')}</div>`;
}
const todayLabels={required:'今日必做',optional:'今日可选',behind:'本周需补卡',met:'本周已达标',rest:'今日休息',future:'尚未开始',expired:'待归档',inactive:'已归档'};
function cycleToday(c){
 const plan=todayPlan(state,c);
 return {...plan,due:plan.actionable,status:plan.done?'今日已打卡':todayLabels[plan.kind]};
}
function weeklyLabel({done,target}){
 if(!target)return '本周无安排';
 const extra=done>target?` · 额外 ${done-target} 次`:'';
 return `本周 ${Math.min(done,target)} / ${target} 次${extra}`;
}
function todayExplanation(c,activity){
 if(c.frequency.type!=='weekly')return '';
 if(activity.kind==='behind')return `本周剩余执行日不足，至少还需补卡 ${activity.shortfall} 次。`;
 if(activity.done||!activity.remaining||!activity.due)return '';
 return activity.kind==='required'?'本周剩余每个执行日都需打卡，才能达标。':'';
}
function threshold(c,counted){
 const required=requiredCheckins(c)
 if(required===null)return ''
 const left=required-counted
 return `<span class="${left<=0?'logged':''}">${left<=0?'本期已达标':`距本期达标还差 ${left} 次`}</span>`
}
function tick(c){return c.completionThreshold===null?'':`<b class="limit" aria-hidden="true" style="left:${100*requiredCheckins(c)/Math.max(expected(c),1)}%"></b>`}
function habitRow(c){
 const a=cycleToday(c),week=a.week,verbose=habitView==='detail';
 const achieved=week.target>0&&week.done>=week.target;
 const weekText=c.frequency.type==='weekly'?weeklyLabel(week):week.target?`本周 ${formatWeekProgress(week)}${week.done>week.target?'':' 次'}`:'本周无安排';
 const expired=a.kind==='expired';
 let info=weekText;
 if(a.kind==='future')info=`${shortDate(c.startDate)}开始`;
 if(expired){
  const {counted,planned}=cyclePlanProgress(c);
  info=`${shortDate(c.endDate)}到期 · 本期 ${counted} / ${planned} 次`;
 }
 const control=a.due?`<button class="check" role="checkbox" aria-checked="${a.done}" data-action="${a.done?'undo':'check'}" data-id="${c.id}" aria-label="${a.done?'撤销':'完成'}今日${esc(c.snapshot.name)}，${a.status}" title="${a.done?'撤销打卡':'打卡'}"><span>${a.done?icon('check'):''}</span></button>`:'';
 let more='';
 if(verbose){
  const {counted,planned,rate}=cyclePlanProgress(c),note=todayExplanation(c,a);
  more=`<div class="row-detail">${note?`<p>${note}</p>`:''}<div class="row"><span>本期 ${counted} / ${planned} 次</span>${threshold(c,counted)||`<span>${rate}%</span>`}</div>
   <div class="progress" role="progressbar" aria-label="${esc(c.snapshot.name)}计划完成率" aria-valuenow="${rate}" aria-valuemin="0" aria-valuemax="100"><i style="width:${rate}%"></i>${tick(c)}</div>
   ${weeklyBonusNote(c)}</div>`;
 }
 const note=c.note?.trim();
 if(!verbose&&a.kind==='required'&&c.frequency.type!=='weekly')info='';
 const inlineNote=note&&!verbose&&note.length<=14&&!note.includes('\n')&&!!info;
 if(verbose&&expired)info=shortDate(c.endDate)+'到期';
 const expiring=verbose&&!expired&&a.kind!=='future'&&daysBetween(c.endDate,today())<=7;
 const secondary=verbose?[info,expiring?(c.endDate===today()?'今天到期':shortDate(c.endDate)+'到期'):'','+'+c.snapshot.points+' 分 / 次'].filter(Boolean).join(' · '):info;
 return `<li class="habit-row ${a.done?'done':''} ${verbose?'verbose':''}">
 <button class="row-open" data-action="detail" data-id="${c.id}" aria-label="查看${esc(c.snapshot.name)}详情，${expired?'去归档':a.status}${secondary?'，'+secondary:''}${note?'，'+esc(note):''}">
 ${habitIcon(c.snapshot)}<span class="copy"><strong>${esc(c.snapshot.name)}</strong>${inlineNote?'':cycleNote(c)}
 ${secondary?`<small${achieved&&!expired?' class="logged"':''}>${inlineNote?`<span class="inline-note">${esc(note)} · </span>`:''}${secondary}${a.kind==='behind'&&!verbose?` · 需补 ${a.shortfall} 次`:''}</small>`:''}</span>
 ${!verbose&&a.due?`<span class="desktop-schedule">${schedule(c)}</span>`:''}${expired?'<span class="row-action">去归档</span>':a.due?'':icon('chevron-right')}</button>${control}${more}</li>`;
}
function tabs(options){
 return `<div class="section-tabs">${options.map(([action,label,current])=>`<button data-action="${action}" class="${current?'selected':''}" aria-pressed="${current}">${label}</button>`).join('')}</div>`;
}
function addHabit(){
 const ready=state.templates.filter(t=>!t.archived&&!state.cycles.some(c=>c.templateId===t.id&&c.status==='active'));
 if(!ready.length){startForm();return}
 modal('添加习惯',`<div class="row template-choices"><h3>开始新一期</h3>${addAction('new-and-start','新建习惯','text-btn')}</div>
 ${ready.map(t=>`<button class="row-open template-choice" data-action="start" data-id="${t.id}">${habitIcon(t)}<span class="copy"><strong>${esc(t.name)}</strong></span>${icon('chevron-right')}</button>`).join('')}`);
}
const rewardIcon=r=>`<span class="habit-icon">${icon(rewardIconKey(r))}</span>`;
const hiddenReward=r=>r.archived&&!rewardExhausted(state,r);
const rewardNumber=new Intl.NumberFormat('zh-CN');
function rewardCost(cost,redeemed=false){
 return `<span class="reward-cost">${icon('coin')}<span class="sr-only">${redeemed?'兑换消耗':'需要'} </span><span class="cost-number">${rewardNumber.format(cost)}</span><span class="sr-only"> 分</span></span>`;
}
function rewardRow(r,points){
 const short=r.cost-points;
 return `<li class="habit-row reward-row verbose">
  <button type="button" class="row-open" data-action="edit-reward" data-id="${r.id}" aria-haspopup="dialog" title="编辑奖励">
   <span class="sr-only">编辑奖励</span>${rewardIcon(r)}
   <span class="copy"><strong>${esc(r.name)}</strong>
    <small class="reward-meta">${rewardCost(r.cost)}
     ${isOneTimeReward(r)?'<span class="reward-once">仅一次</span>':'<span class="sr-only">可重复兑换</span>'}
    </small>
   </span>
   ${short>0?`<span class="sub reward-short">还差 <span>${rewardNumber.format(short)} 分</span></span>`:''}
  </button>
  ${short>0?'':`<button type="button" class="text-btn" data-action="redeem" data-id="${r.id}" aria-label="兑换${esc(r.name)}" aria-haspopup="dialog"><span>兑换</span></button>`}
 </li>`;
}
function redemptionRow(record){
 const at=new Date(record.redeemedAt),now=new Date();
 const day=at.toLocaleDateString('zh-CN',{year:at.getFullYear()===now.getFullYear()?undefined:'numeric',month:'long',day:'numeric'});
 return `<li class="habit-row redemption verbose"><div class="row-open">${rewardIcon(record)}
  <span class="copy"><strong>${esc(record.name)}</strong><small><time datetime="${esc(record.redeemedAt)}">${day}</time></small></span></div>
  ${rewardCost(record.cost,true)}</li>`;
}
function rewards(){
 const past=rewardTab==='history';
 const available=past?[]:state.rewards.filter(r=>rewardAvailable(state,r));
 const spent=past?state.redemptions.reduce((sum,r)=>sum+r.cost,0):0;
 const points=balance(state);
 const rows=past?[...state.redemptions].reverse().map(redemptionRow):available.map(r=>rewardRow(r,points));
 const list=rows.length?`<ul class="habit-list reward-list">${rows.join('')}</ul>`:past?empty('暂无兑换记录'):empty('暂无可兑换的奖励','',addAction('edit-reward','新建奖励','btn'));
 const header=`${head('奖励','',past||available.length?addAction('edit-reward','新建奖励'):'')}
 ${tabs([['reward-shop','待兑换',!past],['reward-history','兑换记录',past]])}`;
 const totals=past?`<p class="wallet-totals">累计获得 ${earnedPoints(state).toLocaleString()} 分 · 已使用 ${spent.toLocaleString()} 分</p>`:'';
 const content=`${totals}${list}${!past&&state.rewards.some(hiddenReward)?'<button class="text-btn" data-action="archived-rewards">查看已收起的奖励</button>':''}`;
 return {key:rewardTab,header,content};
}
function archivedRewards(){
 modal('已收起的奖励',state.rewards.filter(hiddenReward).map(r=>`<div class="history-row">
  <span class="archived-reward">${rewardIcon(r)}${esc(r.name)}</span>
  <div class="row">${rewardRedeemed(state,r.id)?'':`<button class="btn danger" data-action="delete-reward" data-id="${r.id}">删除</button>`}
   <button class="btn secondary" data-action="restore-reward" data-id="${r.id}">恢复</button>
  </div></div>`).join(''));
}
function history(){
 const header=head('记录','',state.activities.length?addAction('activity-new','新建事项'):'');
 return {key:'activities',header,content:activityUI.renderList()};
}
function historyRow(c){
 const {recorded,rate}=cyclePlanProgress(c);
 const status=c.status!=='active'?cycleStatus(c):today()>c.endDate?'待归档':today()<c.startDate?'即将开始':'进行中';
 return `<button class="row-open history-link" data-action="detail" data-id="${c.id}">${habitIcon(c.snapshot)}
 <span class="copy"><strong>${esc(c.snapshot.name)} <small>第 ${cycleNum(c)} 期</small></strong>${cycleNote(c)}<small>${fmt(c.startDate)} – ${fmt(c.endDate)}</small><small>${status} · 打卡 ${recorded} 次${c.endedAt?` · ${fmt(c.endedAt)} 归档`:''}</small></span>
 <span class="rate">${rate}%</span>${icon('chevron-right')}</button>`;
}
function settings(){
 return `${head('数据与设置')}
 <p class="settings-info">记录只保存在当前浏览器，不会跨设备同步。更换设备或清理浏览器前，请先备份。</p>
 <div class="settings-row"><div><h3>导出备份</h3><p>${state.lastExportAt?`上次导出 ${new Date(state.lastExportAt).toLocaleString('zh-CN')}`:'将全部记录保存为 JSON 文件。'}</p></div><button class="btn outline" data-action="export">导出</button></div>
 <div class="settings-row"><div><h3>从备份恢复</h3><p>校验并确认后，将覆盖当前数据。</p></div><button class="btn outline" data-action="import">导入</button><input id="import-file" type="file" accept=".json,application/json" hidden></div>
 <details class="install-help"><summary>添加到手机主屏幕</summary><p>iPhone 在 Safari 的分享菜单中选择「添加到主屏幕」。Android 在浏览器菜单中选择「安装应用」或「添加到主屏幕」。首次联网打开后可离线使用。</p></details>
 <div class="settings-row settings-danger"><div><h3>清除本地数据</h3><p>删除全部记录与显示偏好，无法撤销。</p></div><button class="btn danger" data-action="clear-data">清除</button></div>
 <p class="hint">Habit Seasons · 数据格式 v4</p>`;
}
function render({resetScroll=false}={}){
 const nav=[['home','今日'],['templates','习惯'],['goals','目标'],['gift','奖励'],['history','记录']];
 if(resetScroll||page!=='home'||(selectedDay&&selectedDay!==today()))todayVisit=null;
 const view={home,templates:library.renderPage,goals:goalUI.renderPage,gift:rewards,history}[page];
 const list=view?.();
 const key=list?`${page}-${list.key}`:'';
 // Rebuilding a list after a check-in or edit should keep its position.
 const previous=el.querySelector('.page-list');
 const offset=!resetScroll&&previous?.dataset.list===key?previous.scrollTop:0;
 const body=list?`<div class="list-header">${list.header}</div>
 <div class="page-list" data-list="${key}" role="region" aria-label="${nav.find(([id])=>id===page)[1]}列表" tabindex="0">${list.content}</div>`:settings();
 el.classList.toggle('list-page',!!list&&!storageError);
 el.innerHTML=`<div class="topbar"><div class="bar-inner">
 <span class="wordmark"><img src="./icon.svg" alt="" width="28" height="28">Habit Seasons</span>
 <nav class="nav" aria-label="主导航">${nav.map(([id,n])=>`<button data-page="${id}" ${page===id?'aria-current="page"':''}>${icon(id==='home'?'today':id)}<span>${n}</span></button>`).join('')}</nav>
 </div></div>
 <main class="main">${storageError?`<div class="storage-alert" role="alert"><p>${esc(storageError)}</p><button class="text-btn" data-action="export">导出原始数据</button></div>`:''}${body}</main>`;
 if(offset)el.querySelector('.page-list').scrollTop=offset;
}

function choiceField(name,title,options,value,kind=''){
 return `<fieldset class="choice-field ${kind}"><legend>${title}</legend><div class="choice-options">${options.map(([v,label])=>`<label><input type="radio" name="${name}" value="${v}" ${String(value)===String(v)?'checked':''} required><span>${label}</span></label>`).join('')}</div></fieldset>`;
}
function iconPicker(selected,label='习惯图标',groups=HABIT_ICON_GROUPS,labels=HABIT_ICONS){
 return `<fieldset class="icon-field"><legend>${esc(label)}
  <span id="selected-icon" aria-hidden="true">${icon(selected)}</span><span data-icon-name>${labels[selected]}</span></legend>
 ${iconChoices(selected,groups,labels)}</fieldset>`;
}
function compactForm(form){
 const header=dialog.querySelector('.modal-head');
 const submit=form.querySelector('button[type="submit"]');
 const actions=submit.parentElement;
 submit.setAttribute('form',form.id);
 const start=form.id==='start-form';
 if(!start){
  submit.className='text-btn';
  const labels={'goal-mode-form':'切换','activity-item-form':'保存','activity-date-form':'保存'};
  submit.textContent=labels[form.id]??(form.dataset.id?'保存':'创建');
  header.append(submit);
 }
 const cancel=header.querySelector('.close');
 const back=actions.querySelector('[data-action="goal-detail"],[data-action="activity-detail"]');
 const returnToDetail=back&&dialog.open;
 if(returnToDetail){
  cancel.dataset.action=back.dataset.action;
  cancel.dataset.id=back.dataset.id;
 }
 back?.remove();
 cancel.textContent=returnToDetail?'返回':'取消';
 cancel.setAttribute('aria-label',cancel.textContent);
 header.prepend(cancel);
 header.classList.add('compact-head');
 if(!actions.children.length)actions.remove();
 if(form.id==='goal-icon-form')return;
 const picker=form.querySelector('.icon-field');
 if(!picker)return;
 const title=form.querySelector('#goal-title,#name');
 const label=form.querySelector('label[for="'+title.id+'"]');
 title.setAttribute('aria-label',label.textContent);
 label.remove();
 const row=document.createElement('div');
 row.className='title-entry';
 title.before(row);
 const button=document.createElement('button');
 button.type='button';
 button.className='pick-art';
 button.append(picker.querySelector('#selected-icon'),picker.querySelector('[data-icon-name]'));
 button.setAttribute('aria-controls','art-options');
 button.setAttribute('aria-label','选择图标');
 picker.id='art-options';
 row.append(button);
 if(start){
  const field=document.createElement('div');
  field.className='name-field';
  field.append(label,title);
  row.append(field);
 }else row.append(title);
 row.after(picker);
 function toggle(open){
  button.setAttribute('aria-expanded',String(open));
  picker.hidden=!open;
 }
 toggle(false);
 button.onclick=()=>toggle(picker.hidden);
 const goal=form.id==='goal-create-form',reward=form.id==='reward-form';
 const records=goal?state.goals:reward?state.rewards:state.templates;
 const recent=new Set();
 for(let i=records.length-1;i>=0&&recent.size<8;i--){
  if(records[i].icon)recent.add(records[i].icon);
 }
 const strip=document.createElement('div');
 strip.className='recent-art';
 strip.setAttribute('role','group');
 strip.setAttribute('aria-label','最近使用');
 for(const key of recent){
  const radio=[...picker.querySelectorAll('.icon-picker input')].find(input=>input.value===key);
  if(!radio)continue;
  const item=document.createElement('button');
  item.type='button';
  item.setAttribute('aria-label',radio.getAttribute('aria-label'));
  item.innerHTML=icon(key);
  item.onclick=()=>{showIconGroup(form,radio.closest('[data-icon-group]').dataset.iconGroup);radio.click()};
  strip.append(item);
 }
 if(strip.children.length)picker.querySelector('legend').after(strip);
 picker.addEventListener('click',event=>{
  if(event.target.name==='icon'){toggle(false);button.focus({preventScroll:true})}
 });
 if(!form.dataset.id)bindIconSuggestions(form,reward?suggestRewardIcon:goal?suggestGoalIcon:
  name=>Object.keys(HABIT_ICONS).find(key=>name.includes(HABIT_ICONS[key]))|| (form.id==='start-form'?'leaf':'home'));
}
function templateForm(id){
 const t=state.templates.find(t=>t.id===id);
 if(!t)throw new Error('习惯不存在。');
 modal('编辑习惯',`<form id="template-form" data-id="${id||''}">
 <label for="name">习惯名称</label><input id="name" name="name" required maxlength="60" placeholder="例如，晚饭后散步" value="${esc(t.name)}">
 ${iconPicker(t.icon)}
 ${choiceField('difficulty','难度',Object.entries(difficulty),t.difficulty,'segmented')}
 <label for="points">默认单次积分</label><input id="points" name="points" type="number" min="1" max="1000" required value="${t.points}">
 <p class="form-note">可自定义积分。修改默认设置不会改变已有周期。</p>
 <div class="modal-actions"><button class="btn" type="submit">保存设置</button></div>
 <details class="extra"><summary>管理习惯</summary>
  <p class="form-note">停用后不能开启新一期，未归档的本期仍可继续。</p>
  <div class="management-row">
   <button type="button" data-action="${t.archived?'restore-template':'archive-template'}" data-id="${id}">${t.archived?'恢复习惯':'停用习惯'}</button>
   <button class="remove-link" type="button" data-action="delete-template" data-id="${id}">删除习惯</button>
  </div>
 </details></form>`)
}
function frequencyFields(frequency={type:'daily'}){return `${choiceField('frequency','执行频率',[['daily','每天'],['weekdays','指定星期'],['weekly','每周次数']],frequency.type,'segmented')}
 <div id="weekday-fields" ${frequency.type==='weekdays'?'':'hidden'}><fieldset class="choice-field"><legend>选择执行日</legend><div class="days">${[1,2,3,4,5,6,0].map(d=>`<label><input type="checkbox" name="day" value="${d}" ${(frequency.days??[1,3,5]).includes(d)?'checked':''}><span>${['日','一','二','三','四','五','六'][d]}</span></label>`).join('')}</div></fieldset></div>
 <div id="weekly-fields" ${frequency.type==='weekly'?'':'hidden'}>${choiceField('times','每周目标次数',[1,2,3,4,5,6,7].map(n=>[n,String(n)]),frequency.times??3,'number-choices')}<p class="form-note">每周一重置，每天最多一次。超出周目标的打卡有积分，但不计入本期进度。</p></div>`}
function readFrequency(data){const type=data.get('frequency');return type==='weekly'?{type,times:Number(data.get('times'))}:type==='weekdays'?{type,days:data.getAll('day').map(Number)}:{type}}
function readCycleRules(data){return {points:Number(data.get('cyclePoints')),completionThreshold:Number(data.get('completionThreshold')),weeklyBonusPoints:data.get('weeklyBonusEnabled')?Number(data.get('weeklyBonusPoints')):0}}
function updateStartPreview(){
 const form=dialog.querySelector('#start-form');if(!form)return;
 const data=new FormData(form),frequency=readFrequency(data),startDate=data.get('startDate'),endDate=data.get('endDate'),rules=readCycleRules(data),preview=form.querySelector('#cycle-plan-preview');
 const now=today();
 form.elements.startDate.min=weekStart(now);
 form.elements.endDate.min=startDate>now?startDate:now;
 const length=form.querySelector('[name="duration"]:checked+span').textContent;
 const from=startDate===now?'今天':dateValid(startDate)?shortDate(startDate):'待选';
 form.querySelector('[data-period]').textContent=`${from}起，${length}`;
 const validRules=['cyclePoints','completionThreshold','weeklyBonusPoints'].every(name=>form.elements[name].validity.valid);
 const bonus=rules.weeklyBonusPoints?` · 周奖 ${rules.weeklyBonusPoints} 分`:'';
 form.querySelector('[data-rules]').textContent=validRules
  ?`每次 ${rules.points} 分 · 本期达标 ${rules.completionThreshold}%${bonus}`:'请检查积分和达标比例';
 form.querySelector('[data-note]').textContent=data.get('note').trim()?'已填写':'选填';
 if(!frequencyValid(frequency)){preview.textContent='请至少选择一个执行日。';return}
 if(!dateValid(startDate)||startDate<form.elements.startDate.min||!dateValid(endDate)||endDate<form.elements.endDate.min||daysBetween(endDate,startDate)>3660){preview.textContent='请检查起止日期，周期最长 10 年。';return}
 if(!validRules){preview.textContent='请检查积分与达标规则。';return}
 const plan={startDate,endDate,frequency,...rules},total=expected(plan);
 preview.textContent=total?`${fmt(startDate)} – ${fmt(endDate)}，本期计划 ${total} 次，至少完成 ${requiredCheckins(plan)} 次达标。`:'这段时间没有执行日，请调整日期或频率。';
}
function startForm(id){
 const t=id?state.templates.find(t=>t.id===id):null;
 if(id&&(!t||t.archived))throw new Error('习惯不存在或已停用。');
 const periods=id?state.cycles.filter(c=>c.templateId===id):[];
 const last=periods.at(-1);
 const plan=nextPeriod(last,today());
 const points=last?.snapshot.points??t?.points??10;
 const bonus=last?.weeklyBonusPoints??0;
 const fields=t?`<div class="row-open">${habitIcon(t)}<span class="copy"><strong>${esc(t.name)}</strong><small>第 ${periods.length+1} 期${last?' · 已沿用上期规则，可调整':''}</small></span></div>`:`<label for="name">习惯名称</label><input id="name" name="name" required maxlength="60" placeholder="例如，阅读 20 分钟" autofocus>`;
 modal(t?'开始新一期':'新建习惯',`<form id="start-form" data-id="${id||''}">
 ${fields}${t?'':iconPicker('leaf')}${frequencyFields(last?.frequency)}
 <details class="extra period-settings"><summary>本期时间<span class="sub" data-period></span></summary>
 ${choiceField('duration','持续时间',[['1','1 个月'],['4','4 个月'],['6','6 个月'],['12','1 年'],['custom','自定义']],plan.duration,'duration-choices')}
 <div class="date-pair"><div><label for="start-date-trigger">开始日期</label>${dateField({id:"start-date",name:"startDate",min:weekStart(today()),value:today(),required:true,label:"开始日期"})}</div>
 <div><label for="end-date-trigger">结束日期（含当天）</label>${dateField({id:"end-date",name:"endDate",min:today(),value:plan.end,required:true,label:"结束日期"})}</div></div>
 </details>
 <details class="extra"><summary>积分与达标规则<span class="sub" data-rules></span></summary>
 ${t?'':choiceField('difficulty','难度',Object.entries(difficulty),'medium','segmented')}
 <div class="field-row"><div><label for="cycle-points">单次积分</label><input id="cycle-points" name="cyclePoints" type="number" min="1" max="1000" step="1" required value="${points}"></div><div><label for="completion-threshold">本期达标比例（%）</label><input id="completion-threshold" name="completionThreshold" type="number" min="1" max="100" step="1" required value="${last?.completionThreshold??90}"></div></div>
 ${t&&points!==t.points?`<button type="button" class="text-btn" data-action="use-default" data-id="${id}">改用默认积分 · ${t.points} 分</button>`:''}
 <label class="cycle-bonus-toggle"><span>每周达标奖励</span><input id="weekly-bonus-enabled" name="weeklyBonusEnabled" type="checkbox" role="switch" ${bonus?'checked':''}></label>
 <div id="weekly-bonus-fields" ${bonus?'':'hidden'}><label for="weekly-bonus-points">每周额外积分</label><input id="weekly-bonus-points" name="weeklyBonusPoints" type="number" min="1" max="1000000" step="1" required ${bonus?'':'disabled'} value="${bonus||points}"></div></details>
 <details class="extra"><summary>本期备注<span class="sub" data-note></span></summary>
 <textarea class="cycle-note-input" id="cycle-note" name="note" aria-label="本期备注" rows="2" maxlength="200" placeholder="例如，晚上 11 点半前睡觉"></textarea></details>
 <p class="form-note"><span id="cycle-plan-preview" aria-live="polite"></span>开始后，日期、频率和积分规则固定。</p>
 <div class="start-submit"><button class="btn" type="submit">${t?'开始本期':'创建并开始'}</button>
 ${t?'':'<button class="text-btn" type="button" data-action="save-later" title="仅保存名称、图标、难度和默认积分">仅存入习惯库</button>'}</div>${t?'':'<p class="save-hint">存入习惯库仅保留名称、图标、难度和单次积分。</p>'}</form>`);updateStartPreview();
}

function weeklyBonusNote(c){
 if(!c.weeklyBonusPoints)return '';
 const week=weekProgress(state,c),awarded=week.target>0&&week.done>=week.target;
 return `<p class="cycle-bonus-note ${awarded?'week-achieved':''}">${week.target===0?'周达标奖励':awarded?'本周奖励已获得':'本周达标额外'} +${c.weeklyBonusPoints} 分</p>`;
}
function cycleRuleDetails(c){
 const awards=weeklyAwards(state,c.id);
 return `<p class="cycle-rule-note">${thresholdText(c)}${c.weeklyBonusPoints?`<br>每周达标额外 +${c.weeklyBonusPoints} 分，已获得 ${awards.reduce((sum,x)=>sum+x.points,0)} 分。`:''}</p>${awards.length?`<details class="cycle-awards"><summary>周达标奖励 · ${awards.length} 周</summary>${[...awards].reverse().map(a=>`<div class="row sub"><span>${fmt(a.weekStart)} 所在周</span><span>+${a.points} 分</span></div>`).join('')}</details>`:''}`;
}
function periodAction(c,activity){
 const payoff=(label,amount)=>`<div class="detail-payoff">${label}<strong>${icon('coin')}${amount.toLocaleString()}<span class="sr-only"> 分</span></strong></div>`;
 if(c.status!=='active'){
  const active=state.cycles.find(x=>x.templateId===c.templateId&&x.status==='active');
  const archived=state.templates.find(t=>t.id===c.templateId)?.archived;
  const action=active?`<button class="text-btn" data-action="detail" data-id="${active.id}">查看本期${icon('chevron-right')}</button>`:
   archived?'':`<button class="btn detail-cta" data-action="start-again" data-id="${c.templateId}">${icon('plus')}开始新一期</button>`;
  return payoff('本期已获',cyclePoints(state,c))+action;
 }
 if(activity.kind==='expired')return `${payoff('本期已获',cyclePoints(state,c))}<button class="btn detail-cta" data-action="finish-completed" data-id="${c.id}">${icon('check')}结束并归档</button>`;
 if(activity.done)return `<span class="detail-done">${icon('check')}今日已打卡</span><button class="text-btn" data-action="record-undo" data-id="${c.id}">撤销</button>`;
 if(!activity.due)return `<span class="sub">${activity.status}</span>${payoff('每次',c.snapshot.points)}`;
 return `${payoff('本次可获',checkInReward(state,c).total)}<button class="btn detail-cta" data-action="record-check" data-id="${c.id}">${icon('check')}${activity.kind==='met'?'继续打卡':'今日打卡'}</button>`;
}
function periodManagement(c){
 if(c.status!=='active')return '';
 const now=today();
 return `<div class="management-row">
  ${now>=c.startDate&&now<c.endDate?`<button data-action="finish-ended" data-id="${c.id}">提前结束</button>`:''}
  ${now===c.endDate?`<button data-action="finish-completed" data-id="${c.id}">结束并归档</button>`:''}
  <button class="remove-link" data-action="delete-cycle" data-id="${c.id}">删除本期</button>
 </div>`;
}

function backfillCalendar(c,open){
 const now=today(),monday=weekStart(now),week=weekProgress(state,c,now);
 const achieved=c.frequency.type==='weekly'&&week.target>0&&week.done>=week.target;
 const days=Array.from({length:7},(_,i)=>{
  const date=shiftDate(monday,i);
  const hit=state.checkins.some(x=>x.cycleId===c.id&&x.date===date);
  return {date,hit,available:canBackfill(state,c,date)};
 });
 const label=achieved?'补记':'补卡';
 const buttons=days.map(({date,hit,available},i)=>{
  const status=hit?'已完成':date===now?'今天':date>now?'未到':!scheduled(c,date)?'非执行日':available?(achieved?'可补记额外打卡':'可补卡'):'不可补卡';
  return `<button class="backfill-day ${hit?'hit':''}" data-action="backfill" data-id="${c.id}/${date}" ${available?'':'disabled'} aria-label="${fmt(date)}，${status}"><span>周${['一','二','三','四','五','六','日'][i]}</span><strong>${+date.slice(5,7)}.${+date.slice(-2)}</strong><small>${hit?'已完成':available?label:date===now?'今天':'—'}</small></button>`;
 }).join('');
 if(!days.some(day=>day.available))return '';
 const note=achieved?'本周已达标，可补记额外次数。补卡不能撤销。':'只补记已完成的日期，补卡后无法撤销。';
 return `<details class="backfill-section sheet-fold" ${open?'open':''}><summary>本周补卡</summary><p>${note}</p><div class="backfill-week">${buttons}</div></details>`;
}

function confirmArchive(id,early=false){
 const c=state.cycles.find(c=>c.id===id);
 if(!early&&today()<c.endDate)throw new Error('尚未到达结束日期。');
 const monday=weekStart(today());
 const remaining=Array.from({length:6},(_,i)=>shiftDate(monday,i)).filter(day=>canBackfill(state,c,day)).length;
 const notice=remaining?`<p class="archive-note">本周还有 ${remaining} 个日期可补卡。结束后无法补卡。</p>
  <button class="text-btn" data-action="review-backfill" data-id="${id}">去补卡 ${icon('chevron-right')}</button>`:'<p>结束后不能继续打卡或补卡。</p>';
 const remove=early&&count(c)===0;
 let summary;
 if(early){
  summary=remove?'这一期还没有打卡，结束后将直接删除，不留下历史记录。习惯会保留。':'已有打卡和积分保留。这一期记为「提前结束」，不计入达标周期。';
 }else{
  const result=cycleOutcome(state,c),progress=cyclePlanProgress(c);
  summary=`本期进度 ${progress.counted} / ${progress.planned} 次（${progress.rate}%）。${progress.extra?`另有 ${progress.extra} 次额外打卡。`:''}${thresholdText(c)}。</p>
   <p>归档结果：${result==='completed'?'已达标':'未达标'}。已获积分保留。`;
 }
 modal(early?'提前结束这一期？':'结束并归档这一期？',`<p>${summary}</p>${notice}
  <div class="modal-actions"><button class="btn secondary" data-action="close">取消</button>
  <button class="btn${remove?' danger':''}" data-action="${early?'confirm-ended':'confirm-completed'}" data-id="${id}">${remove?'结束并删除':early?'结束并归档':'确认归档'}</button></div>`);
}
function reviewBackfill(id){
 detail(id);
 const section=dialog.querySelector('.backfill-section');
 if(section)section.open=true;
 section?.scrollIntoView?.({block:'start'});
 section?.querySelector('.backfill-day:not(:disabled)')?.focus({preventScroll:true});
}
function periodProgress(c,activity,{counted,planned,rate}){
 if(!planned)return '<span class="sub">本期无计划执行日</span>';
 const elapsed=c.status==='active'?expected(c,today()):0;
 const showPace=elapsed>0&&elapsed<planned;
 const label=showPace?(c.frequency.type==='weekly'?'本期进度 · 截至本周':'本期进度 · 截至今天'):'本期总进度';
 const target=showPace?elapsed:planned;
 const note=showPace?(counted===target?'跟上计划':activity.kind==='rest'?'今天休息':''):`${rate}%`;
 return `<span class="sub">${label}</span>
  <div class="row period-amount"><span><strong>${counted} / ${target}</strong> 次</span>${note?`<b>${note}</b>`:''}</div>
  <div class="progress" role="progressbar" aria-label="${label}" aria-valuenow="${counted}" aria-valuemin="0" aria-valuemax="${target}" aria-valuetext="计入进度 ${counted} 次，计划 ${target} 次"><i style="width:${counted*100/target}%"></i></div>
  ${showPace?`<div class="row full-period"><span>本期总进度</span><span>${counted} / ${planned} 次 · ${rate}%</span></div>`:''}
 ${c.completionThreshold!==null&&c.status==='active'?`<div class="row full-period"><span>本期达标线 ${requiredCheckins(c)} 次</span>${threshold(c,counted)}</div>`:''}`;
}
function detail(id,calendarWeek=null){
 const c=state.cycles.find(c=>c.id===id);
 const logs=state.checkins.filter(x=>x.cycleId===id).sort((a,b)=>a.date.localeCompare(b.date));
 const isActive=c.status==='active';
 const activity=cycleToday(c),planNote=todayExplanation(c,activity);
 const progress=cyclePlanProgress(c);
 const context=(c.endedAt?`归档于 ${fmt(c.endedAt)}，截至${c.frequency.type==='weekly'?'归档当周':'归档日'}计划 ${expected(c,c.endedAt)} 次。`:'')+
  (progress.extra?`实际打卡 ${logs.length} 次（含额外 ${progress.extra} 次）。`:'');
 const calendarOpen=calendarWeek&&(dialog.querySelector('.record-calendar')?.open??cycleCalendarView?.calendarOpen);
 const backfillOpen=calendarWeek&&(dialog.querySelector('.backfill-section')?.open??cycleCalendarView?.backfillOpen);
 const status=activity.kind==='expired'?'待归档':activity.kind==='future'?'即将开始':isActive&&today()===c.endDate?'今日到期':cycleStatus(c);
 const range=`${fmt(c.startDate)} – ${fmt(c.endDate)}`;
 modal(c.snapshot.name,`
  <div class="period-summary">
   ${cycleNote(c)}
   ${periodProgress(c,activity,progress)}
   <div class="row sub"><span>${range}</span><span>${status}</span></div>
   ${isActive&&c.frequency.type==='weekly'&&activity.due?`<p class="habit-plan-note">${weeklyLabel(activity.week)}</p>`:''}
   ${planNote&&isActive?`<p class="habit-plan-note">${planNote}</p>`:''}
   <div class="row period-action">${periodAction(c,activity)}</div>
  </div>
  <div id="detail-options" hidden>
   <div class="row period-rules"><span>${difficulty[c.snapshot.difficulty]} · 每次 ${c.snapshot.points} 分</span><span>已获 ${cyclePoints(state,c)} 分</span></div>
   ${context?`<p class="record-context">${context}</p>`:''}
   ${cycleRuleDetails(c)}
   ${periodManagement(c)}
  </div>
  ${isActive?backfillCalendar(c,backfillOpen):''}
  <details class="record-calendar sheet-fold" ${calendarOpen?'open':''}>
   <summary>打卡记录 <span class="sub">${logs.length} 次</span></summary>
   ${renderCycleCalendar(state,c,today(),calendarWeek)}
   ${logs.length?`<details class="record-entries"><summary>全部 ${logs.length} 次记录</summary><div class="record-logs">${[...logs].reverse().map(x=>`<div class="row sub"><span>${fmt(x.date)}</span><span>+${x.points} 分</span></div>`).join('')}</div></details>`:''}
  </details>`,{art:c.snapshot.icon||'leaf',caption:`<span>第 ${cycleNum(c)} 期</span><span>${schedule(c)}</span>`});
 dialog.classList.add('habit-record');
 cycleCalendarView={cycleId:id,endWeek:cycleCalendarNavigation(c,today(),calendarWeek).endWeek};
}

function moveCycleCalendar(id,direction){
 if(!dialog.open||!dialog.classList.contains('habit-record')||cycleCalendarView?.cycleId!==id)return;
 const cycle=state.cycles.find(c=>c.id===id);
 if(!cycle)throw new Error('这一期不存在，请重新打开详情。');
 const navigation=cycleCalendarNavigation(cycle,today(),cycleCalendarView.endWeek);
 const target=direction<0?navigation.previousWeek:direction>0?navigation.nextWeek:navigation.currentWeek;
 if(!target||target===navigation.endWeek)return;
 const scrollTop=dialog.scrollTop;
 detail(id,target);
 const action=direction<0?'previous':direction>0?'next':'current';
 const button=dialog.querySelector(`[data-action="cycle-calendar-${action}"]`);
 (button&&!button.disabled?button:dialog.querySelector('.cycle-calendar-range')).focus({preventScroll:true});
 dialog.scrollTop=scrollTop;
}

function rewardForm(id){
 const r=id?state.rewards.find(x=>x.id===id):{name:'',cost:300,oneTime:false};
 if(!r)throw new Error('奖励不存在。');
 const used=id&&rewardRedeemed(state,id);
 if(used&&isOneTimeReward(r))throw new Error('已兑换的一次性奖励不能修改。');
 const mode=used?`<div class="reward-mode-note" id="reward-mode-note">
   ${icon('repeat')}<span>可重复兑换</span><span>修改不影响历史记录</span>
  </div>`:
  choiceField('redemptionMode','兑换方式',[['repeat',icon('repeat')+'可重复'],['once',icon('once')+'仅一次']],isOneTimeReward(r)?'once':'repeat','segmented');
 const manage=used?`<button type="button" class="btn secondary" data-action="archive-reward" data-id="${id}">收起奖励</button>`:
  `<button type="button" class="btn danger" data-action="delete-reward" data-id="${id}">删除奖励</button>`;
 modal(id?'编辑奖励':'新建奖励',`<form id="reward-form" data-id="${id||''}">
  <label for="name">奖励名称</label>
  <input id="name" name="name" required maxlength="60" placeholder="例如，100 元购物卡" value="${esc(r.name)}">
  ${iconPicker(rewardIconKey(r),'奖励图标',REWARD_ICON_GROUPS,STORED_REWARD_ICONS)}
  <div class="field-row reward-terms">
   <div><label for="cost">兑换所需积分</label>
    <input type="number" id="cost" name="cost" inputmode="numeric" min="1" max="1000000" required value="${r.cost}"${used?' aria-describedby="reward-mode-note"':''}>
   </div>
   ${mode}
  </div>
  <div class="modal-actions">${id?manage:''}
   <button class="btn" type="submit">${id?'保存奖励':'创建奖励'}</button>
  </div>
 </form>`);

}
function confirmRedemption(id){
 const r=state.rewards.find(r=>r.id===id);
 if(!rewardAvailable(state,r))throw new Error('这个奖励已不可兑换。');
 const once=isOneTimeReward(r);
 const note=once?'仅可兑换一次，兑换后移入兑换记录':'可重复兑换';
 confirm(`兑换「${r.name}」？`,`扣除 ${r.cost.toLocaleString()} 分，兑换后余额 ${(balance(state)-r.cost).toLocaleString()} 分。<span class="reward-note">${icon(once?'once':'repeat')}${note}</span>`,'confirm-redeem',id,'确认兑换');
}
function redeemConfirmed(id){
 // Consume the confirmation even if another tab changed the price or balance.
 if(!dialog.open)return;
 close();
 const record=commit(s=>redeem(s,id));
 toast(`扣除 ${record.cost.toLocaleString()} 分 · 余额 ${balance(state).toLocaleString()} 分`,{
  title:`已兑换「${record.name}」`,art:rewardIconKey(record)
 });
}
function confirm(title,body,action,id,label='确认',disabled=false){
 modal(title,`<p>${body}</p><div class="modal-actions"><button class="btn secondary" data-action="close">取消</button><button class="btn" data-action="${action}" data-id="${id}" ${disabled?'disabled':''}>${label}</button></div>`);
}
function rememberRecord(action,key){
 if(!dialog.open||!dialog.classList.contains('habit-record'))return;
 cycleCalendarView.calendarOpen=dialog.querySelector('.record-calendar').open;
 cycleCalendarView.backfillOpen=dialog.querySelector('.backfill-section')?.open;
 cycleCalendarView.returnAction=action;
 cycleCalendarView.returnId=key;
}
function confirmUndo(id){
 const c=state.cycles.find(c=>c.id===id);
 const cost=undoCheckInCost(state,c),available=balance(state);
 const bonus=cost-c.snapshot.points;
 const impact=`移除「${esc(c.snapshot.name)}」今天的打卡，扣回 ${cost} 分${bonus?`（含周达标奖励 ${bonus} 分）`:''}。`;
 const remaining=available<cost?`当前余额 ${available} 分，还差 ${cost-available} 分才能撤销。`:`撤销后剩余 ${available-cost} 分。`;
 rememberRecord('record-undo',id);
 confirm('撤销今天的打卡？',impact+remaining,'confirm-undo',id,'撤销打卡',available<cost);
}
function allRequiredDone(s){
 const {required,completedRequired}=dayPlanSummary(s);
 return required>0&&completedRequired===required;
}
function checkinBefore(c,date){
 return {week:weekProgress(state,c,date),counted:cycleCheckInCounts(state,c).counted,todayDone:allRequiredDone(state)};
}
function checkinReceipt(c,before,date,points,allowToday=false){
 const required=requiredCheckins(c),after=cycleCheckInCounts(state,c).counted;
 const periodMet=required!==null&&before.counted<required&&after>=required;
 const weekMet=before.week.target>0&&before.week.done<before.week.target&&weekProgress(state,c,date).done>=before.week.target;
 const todayMet=allowToday&&!before.todayDone&&allRequiredDone(state);
 // At most one heading: period achievement outranks a weekly or daily one.
 if(periodMet)return {title:'本期已达标'};
 if(weekMet&&(c.frequency.type==='weekly'||points>c.snapshot.points))return {title:'本周已达标'};
 return todayMet?{title:'今日必做已完成'}:null;
}
function markToday(id,fromRecord=false){
 const c=state.cycles.find(c=>c.id===id),date=today();
 if(!c)throw new Error('本期不存在，请重新打开详情。');
 const before=checkinBefore(c,date);
 const filled=el.querySelectorAll('.mini-progress .filled').length;
 const cleared=el.querySelector('.required-complete');
 const points=commit(s=>checkIn(s,id));
 if(fromRecord)detail(id,cycleCalendarView.endWeek);
 else{
  const control=el.querySelector(`[data-action="undo"][data-id="${id}"]`);
  control?.classList.add('just-checked');
  el.querySelectorAll('.mini-progress .filled')[filled]?.classList.add('new-step');
  if(!cleared)el.querySelector('.required-complete')?.classList.add('just-cleared');
  control?.focus({preventScroll:true});
 }
 const bonus=points-c.snapshot.points;
 const receipt=checkinReceipt(c,before,date,points,true);
 toast(`${fromRecord&&!receipt?'':c.snapshot.name+' '}已打卡，+${points} 分${bonus?`（含周达标奖励 ${bonus} 分）`:''}`,receipt);
}
function confirmHabitDeletion(kind,id){
 const impact=habitDeletionImpact(state,kind,id),isTemplate=kind==='template';
 const record=isTemplate?state.templates.find(t=>t.id===id):state.cycles.find(c=>c.id===id);
 const name=isTemplate?record.name:record.snapshot.name;
 const scope=isTemplate?`将永久删除「${esc(name)}」，以及它的全部 ${impact.cycleCount} 期记录（含进行中与已归档）。`:`将永久删除「${esc(name)}」第 ${cycleNum(record)} 期（${fmt(record.startDate)} — ${fmt(record.endDate)}）。习惯和其他期数会保留。`;
 modal(isTemplate?'删除这个习惯？':'删除正在进行的这一期？',`<p>${scope}</p><p>同时删除 ${impact.checkinCount} 次打卡，扣回 ${impact.points} 分（含已获得的周奖励）。删除后无法撤销。</p><p>${impact.balanceAfter<0?`当前余额 ${balance(state)} 分，不足以扣回积分，暂时无法删除。`:`删除后可用积分 ${impact.balanceAfter} 分。`}</p><div class="modal-actions"><button class="btn secondary" data-action="close">取消</button><button class="btn danger" data-action="confirm-delete-habit" data-id="${id}" ${impact.balanceAfter<0?'disabled':''}>${isTemplate?'删除习惯及全部记录':'确认删除本期'}</button></div>`);
 pendingHabitDeletion={kind,id,raw:lastRaw};
 dialog.classList.add('habit-delete-confirmation');
 dialog.querySelector('.modal-actions [data-action="close"]').focus();
}
function deleteConfirmedHabit(id){
 const pending=pendingHabitDeletion;
 if(!pending||pending.id!==id)throw new Error('请重新打开删除确认。');
 if(lastRaw!==pending.raw||localStorage.getItem(KEY)!==pending.raw){
  load();render();close();toast('记录已更新，请重新打开删除确认。');return;
 }
 const impact=commit(s=>pending.kind==='template'?deleteTemplate(s,id):deleteCycle(s,id));
 close();toast(`${pending.kind==='template'?'习惯及其全部记录':'本期记录'}已删除，扣回 ${impact.points} 分`);
}
function clearDataConfirmation(){
 modal('清除本地数据？',`<p>将删除当前浏览器中的全部习惯、周期、目标、打卡、积分、奖励及生活事项及其记录，并重置显示偏好。</p><p>清除后无法撤销。已导出的备份文件仍可用于恢复。</p><button class="text-btn" data-action="export">先导出备份 ${icon('arrow')}</button><div class="modal-actions"><button class="btn secondary" data-action="close">取消</button><button class="btn danger" data-action="confirm-clear-data">确认清除</button></div>`);
}
function clearLocalData(){
 try{clearStoredData(localStorage,lastRaw)}catch(error){
  if(error.code==='LOCAL_DATA_CHANGED'){load({initialize:false});close();render();toast(error.message);return}
  throw new Error('清除失败，浏览器暂不允许删除本地数据，请重试。');
 }
 state=initialState();lastRaw=null;storageError='';pendingImport=null;
 selectedDay=null;habitView='quick';rewardTab='shop';resetLists();page='home';
 close();render();window.scrollTo(0,0);toast('本地数据已清除');
}
function download(content,filename){const url=URL.createObjectURL(new Blob([content],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
let pendingImport=null;
const goalUI=createGoalUI({folds,getState:()=>state,commit,modal,close,toast,esc,icon,iconPicker:key=>iconPicker(key,'目标图标',GOAL_ICON_GROUPS,GOAL_ICONS),choiceField,head,render,navigate:()=>{page='goals'},confirm});
const activityUI=createActivityUI({getState:()=>state,folds,commit,modal,close,toast,esc,icon,empty,addAction});
const library=createHabitLibrary({getState:()=>state,folds,head,tabs,addAction,historyRow,modal,close,empty,esc,schedule,fmt,render});
function resetLists(){
 todayVisit=null;
 library.reset();
 folds.reset();
 activityUI.resetOrder();
 goalUI.resetView();
}
const actions={
 'toggle-section':key=>folds.toggle(key),
 'detail-options':toggleDetailOptions,
 'select-day':day=>{
  if(!dateValid(day)||weekStart(day)!==weekStart(today()))return;
  if(day===today())todayVisit=null;
  selectedDay=day===today()?null:day;render();
  el.querySelector('.week-strip [aria-pressed="true"]')?.focus({preventScroll:true});
 },
 'save-later':confirmSaveLater,
 'save-confirm':saveLater,
 'save-back':()=>{cancelSaveLater();dialog.querySelector('[data-action="save-later"]').focus()},

 'use-default':id=>{dialog.querySelector('#cycle-points').value=state.templates.find(t=>t.id===id).points;updateStartPreview()},
 'add-habit':addHabit,'new-and-start':()=>startForm(),
 'clear-data':clearDataConfirmation,'confirm-clear-data':clearLocalData,
 'review-backfill':reviewBackfill,
 'cycle-calendar-previous':id=>moveCycleCalendar(id,-1),
 'cycle-calendar-next':id=>moveCycleCalendar(id,1),
 'cycle-calendar-current':id=>moveCycleCalendar(id,0),
 'record-check':id=>markToday(id,true),
 'record-undo':confirmUndo,
 'habit-view':view=>{if(!['detail','quick'].includes(view))return;habitView=view;try{localStorage.setItem(VIEW_KEY,view)}catch{}render();document.querySelector('.habit-view-switch [aria-pressed="true"]')?.focus({preventScroll:true})},
 'icon-category':id=>showIconGroup(dialog,id),
 close:dismiss, 'edit-template':templateForm,start:startForm,detail,'edit-reward':rewardForm,
 'reward-shop':()=>{rewardTab='shop';render()},'reward-history':()=>{rewardTab='history';render()},
 check:markToday,
 backfill:key=>{const [id,date]=key.split('/'),c=state.cycles.find(c=>c.id===id);if(!canBackfill(state,c,date))throw new Error('该日期当前不可补卡，请重新打开详情。');const reward=checkInReward(state,c,date);
  rememberRecord('backfill',key);
  confirm('补上这一天？',`${esc(c.snapshot.name)} · ${fmt(date)}，确认后获得 ${reward.total} 分${reward.bonus?`（含周奖励 ${reward.bonus}）`:''}。补卡后无法撤销。`,'confirm-backfill',key,'确认补卡')},
 'confirm-backfill':key=>{
  const [id,date]=key.split('/'),c=state.cycles.find(c=>c.id===id);
  if(!c)throw new Error('本期不存在，请重新打开详情。');
  const before=checkinBefore(c,date);
  const points=commit(s=>backfillCheckIn(s,id,date));
  if(cycleCalendarView?.cycleId===id)detail(id,cycleCalendarView.endWeek);
  else close();
  const receipt=checkinReceipt(c,before,date,points);
  toast(`已补记 ${shortDate(date)}（${dayName(date)}），+${points} 分`,receipt);
 },
 undo:confirmUndo,
 'confirm-undo':id=>{
  const cost=commit(s=>undoCheckIn(s,id));
  if(cycleCalendarView?.cycleId===id)detail(id,cycleCalendarView.endWeek);
  else{
   close();
   const control=el.querySelector(`[data-action="check"][data-id="${id}"]`);
   const weekly=control?.closest('#week-met');
   if(weekly)weekly.open=true;
   control?.focus({preventScroll:true});
   control?.scrollIntoView?.({block:'nearest'});
  }
  toast(`已撤销今日打卡，扣回 ${cost} 分`);
 },
 'archive-template':id=>{commit(s=>{s.templates.find(t=>t.id===id).archived=true});close();toast('习惯已停用，本期和历史记录保留')},
 'restore-template':id=>{commit(s=>{s.templates.find(t=>t.id===id).archived=false});close();toast('习惯已恢复')},
 'delete-template':id=>confirmHabitDeletion('template',id),
 'delete-cycle':id=>confirmHabitDeletion('cycle',id),
 'confirm-delete-habit':deleteConfirmedHabit,
 'delete-reward':id=>{const r=state.rewards.find(r=>r.id===id);if(!r)throw new Error('奖励不存在。');if(rewardRedeemed(state,id))throw new Error('已兑换的奖励需保留记录，不能删除。');confirm('删除这个奖励？',`「${esc(r.name)}」将被永久删除，无法恢复。不会扣除积分。`,'confirm-delete-reward',id,'确认删除')},
 'confirm-delete-reward':id=>{commit(s=>deleteReward(s,id));close();toast('奖励已删除')},
 'restore-reward':id=>{commit(s=>archiveReward(s,id,false));close();toast('奖励已恢复到待兑换')},
 'archive-reward':id=>{commit(s=>archiveReward(s,id));close();toast('奖励已收起，兑换记录保留')},
 'archived-rewards':archivedRewards,
 'start-again':id=>{const t=state.templates.find(t=>t.id===id);if(t.archived)throw new Error('请先在习惯库中恢复这个习惯。');const c=state.cycles.find(c=>c.templateId===id&&c.status==='active');if(c){detail(c.id);return}startForm(id)},
 'finish-ended':id=>confirmArchive(id,true),
 'finish-completed':confirmArchive,
 'confirm-ended':id=>{const result=commit(s=>finishCycle(s,id,'ended'));if(result==='deleted')close();else detail(id);toast(result==='deleted'?'未执行的这一期已删除，习惯仍保留':'已归档，可在「习惯」的「往期」中查看')},
 'confirm-completed':id=>{
  const result=commit(s=>finishCycle(s,id,'completed'));
  detail(id);
  if(result==='completed'){
   const c=state.cycles.find(c=>c.id===id),{counted,planned}=cyclePlanProgress(c);
   if(counted)toast(`本期进度 ${counted} / ${planned} 次 · 已获 ${cyclePoints(state,c)} 分`,{title:'本期达标 · 已归档'});
   else toast('这一期已归档，可在「习惯」的「往期」中查看');
  }else toast('这一期未达标，记录和积分已保留');
 },
 redeem:confirmRedemption,'confirm-redeem':redeemConfirmed,
 export:()=>{if(storageError){download(lastRaw||localStorage.getItem(KEY)||'{}',`一期-原始数据-${today()}.json`);return}const copy=structuredClone(state);copy.lastExportAt=new Date().toISOString();download(JSON.stringify(copy,null,2),`一期-备份-${today()}.json`);commit(s=>{s.lastExportAt=copy.lastExportAt});toast('已导出，请妥善保存备份文件')},
 import:()=>document.querySelector('#import-file').click(),
 'confirm-import':()=>{if(!pendingImport)throw new Error('请重新选择备份文件。');validate(pendingImport);commit(s=>{for(const k of Object.keys(s))delete s[k];Object.assign(s,structuredClone(pendingImport))},{replace:true});pendingImport=null;close();toast('备份已恢复')}
};
Object.assign(actions,goalUI.actions,activityUI.actions,library.actions);

function templateFields(data,points){
 const name=data.get('name').trim();
 if(!name)throw new Error('请填写习惯名称。');
 return {name,icon:data.get('icon'),difficulty:data.get('difficulty'),points};
}

function confirmSaveLater(){
 const form=dialog.querySelector('#start-form')
 if(!form||form.dataset.id||form.dataset.conflict||!form.elements.name.reportValidity()||!form.elements.cyclePoints.reportValidity())return
 const data=new FormData(form)
 if(!data.get('name').trim())throw new Error('请先填写习惯名称。')
 const defaults=nextPeriod(null,today());
 const changed=[
  data.get('frequency')!=='daily'&&'执行频率',
  (data.get('startDate')!==today()||data.get('endDate')!==defaults.end)&&'本期时间',
  Number(data.get('completionThreshold'))!==90&&'达标比例',
  data.get('weeklyBonusEnabled')&&'周奖励',
  data.get('note').trim()&&'备注'
 ].filter(Boolean);
 if(!changed.length)return saveLater()
 const row=form.querySelector('.start-submit')
 row.hidden=true
 row.insertAdjacentHTML('afterend',`<div class="save-question" role="group" aria-label="确认仅存入习惯库"><strong>仅保存习惯的基本设置？</strong><p>会保留名称、图标、难度和单次积分。你修改的${changed.join('、')}不会保存。</p><div class="row"><button type="button" class="text-btn" data-action="save-back">返回修改</button><button type="button" class="btn" data-action="save-confirm">仅存入习惯库</button></div></div>`)
 form.querySelector('.save-question').scrollIntoView?.({block:'nearest'})
 form.querySelector('[data-action="save-back"]').focus({preventScroll:true})
}
function cancelSaveLater(){
 const question=dialog.querySelector('.save-question');
 if(!question)return;
 question.remove();
 dialog.querySelector('.start-submit').hidden=false;
}
dialog.addEventListener('input',cancelSaveLater);
dialog.addEventListener('change',cancelSaveLater);
function saveLater(){
 const form=dialog.querySelector('#start-form');
 if(!form||form.dataset.id||form.dataset.conflict)return;
 const points=form.elements.cyclePoints;
 if(!form.elements.name.reportValidity()||!points.reportValidity())return;
 const fields=templateFields(new FormData(form),Number(points.value));
 const id=uid();
 commit(s=>s.templates.push({id,...fields,archived:false}));
 close();library.reset();page='templates';folds.set('ready',true);render();
 revealRow('template-history',id);
 toast('已存入习惯库，开始时再设置周期和频率');
}

function saveAndStart(data,id){
 const rules=readCycleRules(data),startDate=data.get('startDate');
 // The first cycle and its new template must succeed or fail together.
 const created=commit(s=>{
  const templateId=id||uid();
  if(!id)s.templates.push({id:templateId,...templateFields(data,rules.points),archived:false});
  return startCycle(s,templateId,startDate,data.get('endDate'),readFrequency(data),{...rules,note:data.get('note')||''});
 });
 if(page!=='home'||selectedDay){
  selectedDay=null;
  page='home';
  render();
 }
 revealRow('detail',created.id);
 toast(startDate>today()?'已添加，按计划日期开始':'已开始本期');
}

document.addEventListener('click',e=>{
 const button=e.target.closest('button');
 if(!button||button.disabled)return;
 const {page:destination,action,id}=button.dataset;
 if(destination){
  document.querySelector('#toast').classList.remove('show');
  selectedDay=null;
  if(button.classList.contains('wallet-pill'))rewardTab='shop';
  activityUI.resetOrder();
  goalUI.resetRows();
  folds.reset();
  page=destination;
  render({resetScroll:true});
  window.scrollTo(0,0);
  return;
 }
 if(!actions[action])return;
 try{actions[action](id)}
 catch(err){
  if(dialog.open)document.querySelector('#form-error').textContent=err.message;
  else toast(err.message);
 }
});
document.addEventListener('invalid',event=>{
 const details=event.target.closest('details');
 if(details)details.open=true;
},true);
document.addEventListener('submit',e=>{
 const form=e.target;
 if(!form.matches('[data-goal-form],[data-activity-form],#template-form,#start-form,#reward-form'))return;
 e.preventDefault();
 if(form.dataset.conflict||form.querySelector('.save-question')||!validateDateFields(form))return;
 try{
  if(form.matches('[data-goal-form]'))return goalUI.submit(form);
  if(form.matches('[data-activity-form]'))return activityUI.submit(form);
  const data=new FormData(form),id=form.dataset.id;
  if(form.id==='template-form'){
   const fields=templateFields(data,Number(data.get('points')));
   commit(s=>Object.assign(s.templates.find(t=>t.id===id),fields));
   toast('默认设置已保存');
  }else if(form.id==='start-form'){
   saveAndStart(data,id);
  }else{
   const fields={name:data.get('name').trim(),icon:data.get('icon'),cost:Number(data.get('cost'))};
   if(data.has('redemptionMode'))fields.oneTime=data.get('redemptionMode')==='once';
   const saved=commit(s=>saveReward(s,fields,id||null));
   if(rewardTab!=='shop'){rewardTab='shop';render()}
   if(!id)revealRow('edit-reward',saved.id);
   toast(id?'奖励已保存':'新奖励已创建');
  }
  close();
 }catch(err){
  if(form.dataset.conflict)return;
  const error=document.querySelector('#form-error');
  error.textContent=err.message;
  error.scrollIntoView?.({block:'nearest'});
 }
});
bindSwipeNavigation(el,dialog);
// WebKit can match :focus-visible on a scroll region during touch scrolling.
document.addEventListener('pointerdown',()=>document.body.classList.remove('keyboard-nav'),true);
document.addEventListener('keydown',()=>document.body.classList.add('keyboard-nav'),true);
document.addEventListener('change',async e=>{
 const field=e.target;
 if(field.name==='frequency'){
  document.querySelector('#weekday-fields').hidden=field.value!=='weekdays';
  document.querySelector('#weekly-fields').hidden=field.value!=='weekly';
 }
 if(field.name==='weeklyBonusEnabled'){
  const input=dialog.querySelector('#weekly-bonus-points');
  dialog.querySelector('#weekly-bonus-fields').hidden=!field.checked;
  input.disabled=!field.checked;
  if(field.checked)input.value=dialog.querySelector('#cycle-points').value;
 }
 if(field.name==='difficulty'){
  const points=dialog.querySelector('#points, #cycle-points');
  if(!points.dataset.custom)points.value={easy:5,medium:10,hard:20}[field.value];
 }
 if(field.name==='duration'||field.id==='start-date'){
  const start=dialog.querySelector('#start-date').value;
  const duration=dialog.querySelector('input[name="duration"]:checked').value;
  const end=dialog.querySelector('#end-date');
  if(start){
   if(duration!=='custom')end.value=monthEnd(start,Number(duration));
  }
 }
 if(field.id==='end-date')dialog.querySelector('input[name="duration"][value="custom"]').checked=true;
 if(field.closest('#start-form'))updateStartPreview();
 if(field.name==='icon'){
  dialog.querySelector('#selected-icon').innerHTML=icon(field.value);
  dialog.querySelector('[data-icon-name]').textContent=field.getAttribute('aria-label');
 }
 if(e.target.id==='import-file'){const file=e.target.files[0];if(!file)return;try{if(file.size>10*1024*1024)throw new Error('文件超过 10 MB，请检查是否为正确的备份。');pendingImport=upgrade(JSON.parse(await file.text()));confirm('恢复这份备份？',`备份含 ${pendingImport.templates.length} 个习惯、${pendingImport.cycles.length} 个习惯周期、${pendingImport.goals.length} 个目标、${pendingImport.checkins.length} 次打卡、${pendingImport.redemptions.length} 次兑换，以及 ${pendingImport.activities.length} 个事项（共 ${pendingImport.activities.reduce((n,item)=>n+item.dates.length,0)} 次记录），可用积分 ${balance(pendingImport)}。当前数据将被替换；请确认已保存当前备份。`,'confirm-import','','替换并恢复')}catch(err){pendingImport=null;toast(err instanceof SyntaxError?'无法读取 JSON，请选择正确的备份文件。':err.message)}e.target.value=''}});
document.addEventListener('input',e=>{
 if(e.target.id==='cycle-points'||e.target.id==='points')e.target.dataset.custom='true';
 if(e.target.closest('#start-form'))updateStartPreview();
});
// Storage events and submit-time revision checks can arrive in either order.
// Keep the same inputs (including the caret), but never save over a changed source.
function syncDraft(previous){
 if(!dialog.open||storageError||!lastRaw)return false;
 const form=dialog.querySelector('#start-form,#template-form,#goal-create-form,#goal-progress-form,#goal-reward-form,#reward-form,#activity-item-form,#activity-date-form');
 if(!form)return false;
 if(form.dataset.conflict)return true;
 const id=form.dataset.id;
 const source=data=>{
  if(form.matches('#goal-progress-form,#goal-reward-form'))return data.goals.find(item=>item.id===id);
  if(form.id==='reward-form')return [data.rewards.find(item=>item.id===id),rewardRedeemed(data,id)];
  if(form.hasAttribute('data-activity-form'))return data.activities.find(item=>item.id===id);
  return data.templates.find(item=>item.id===id);
 };
 const changed=id&&JSON.stringify(source(previous))!==JSON.stringify(source(state));
 const started=form.id==='start-form'&&id&&state.cycles.some(c=>c.templateId===id&&c.status==='active');
 if(!form.querySelector('.sync-note'))form.insertAdjacentHTML('afterbegin','<div class="sync-note sub" role="status"></div>');
 const note=form.querySelector('.sync-note');
 if(changed||started){
  form.dataset.conflict='true';
  dialog.querySelector('button[type="submit"]').disabled=true;
  const cancel=dialog.querySelector('.close');
  cancel.dataset.action='close';
  cancel.textContent='关闭';
  cancel.setAttribute('aria-label','关闭');
  note.textContent='另一页已修改这条记录。请复制要保留的内容，关闭后重新打开。';
  note.scrollIntoView?.({block:'center'});
 }else note.textContent='其他页面的记录已同步，当前填写的内容已保留。';
 return true;
}
window.addEventListener('storage',e=>{
 if(e.key!==KEY)return;
 const previous=state;
 load({initialize:false});
 if(e.newValue===null){selectedDay=null;resetLists()}
 else goalUI.resetRows();
 habitView=readHabitView();
 pendingImport=null;
 render();
 if(e.newValue!==null&&syncDraft(previous))return;
 close();
 toast(e.newValue===null?'本地数据已在另一个页面清除':'记录已与另一个页面同步');
});
let currentDay=today();
function refreshDay(){
 const now=today();
 if(currentDay===now)return;
 currentDay=now;
 activityUI.resetOrder();goalUI.resetRows();
 if(dialog.open&&dialog.querySelector('#start-form')){
  closeDatePicker();
  updateStartPreview();
 }
 selectedDay=null;
 render();
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshDay()});
setInterval(refreshDay,60000);
initDatePickers();load();render();
if(import.meta.env?.PROD&&'serviceWorker'in navigator){
 let waitingWorker=null;
 const offerUpdate=worker=>{waitingWorker=worker;const button=document.createElement('button');button.className='update-app';button.textContent='新版本已就绪 · 点击更新';button.onclick=()=>{if(dialog.open){toast('请先保存或关闭当前表单，再更新。');return}waitingWorker.postMessage({type:'ACTIVATE_UPDATE'})};document.querySelector('.update-app')?.remove();document.body.append(button)};
 navigator.serviceWorker.register('./sw.js').then(reg=>{if(reg.waiting)offerUpdate(reg.waiting);reg.addEventListener('updatefound',()=>{const worker=reg.installing;worker?.addEventListener('statechange',()=>{if(worker.state==='installed'&&navigator.serviceWorker.controller)offerUpdate(worker)})})}).catch(()=>toast('离线缓存暂未启用，请联网重新打开一次。'));
 navigator.serviceWorker.addEventListener('controllerchange',()=>{if(waitingWorker)location.reload()});
}
if(document.modelContext?.registerTool){try{Promise.resolve(document.modelContext.registerTool({name:'get_habit_seasons',title:'查看习惯周期',description:'读取当前习惯周期、计划完成次数、实际打卡次数和可用积分。',inputSchema:{type:'object',properties:{},additionalProperties:false},annotations:{readOnlyHint:true,untrustedContentHint:true},execute(input){if(input&&Object.keys(input).length)throw new Error('不接受参数');return {balance:balance(state),cycles:state.cycles.map(c=>({id:c.id,name:c.snapshot.name,frequency:c.frequency,status:c.status,startDate:c.startDate,endDate:c.endDate,completed:cycleCheckInCounts(state,c).counted,recorded:count(c),planned:expected(c)}))}}})).catch(()=>{})}catch{}}
