import {today,monthEnd,shiftDate,daysBetween} from './model.js';
import {filters} from './list-controls.js';
import {renderIcon as icon} from './icons.js';

const groups=[
 ['expired','待归档'],['active','进行中'],['future','即将开始'],['ready','可开始'],['inactive','已停用']
];
const results=[['all','全部'],['completed','已达标'],['failed','未达标'],['ended','提前结束']];

function groupBy(items,key){
 const map=new Map();
 for(const item of items){
  const id=key(item);
  if(!map.has(id))map.set(id,[]);
  map.get(id).push(item);
 }
 return map;
}

export function groupFor(template,cycle,now){
 if(!cycle)return template.archived?'inactive':'ready';
 if(cycle.endDate<now)return 'expired';
 return cycle.startDate>now?'future':'active';
}

// Keep a calendar preset when the previous dates match it, otherwise preserve the custom day count.
export function nextPeriod(previous,start){
 const months=previous?[1,4,6,12].find(n=>monthEnd(previous.startDate,n)===previous.endDate):4;
 const days=months?null:daysBetween(previous.endDate,previous.startDate);
 return {duration:months?String(months):'custom',end:months?monthEnd(start,months):shiftDate(start,days)};
}

export function createHabitLibrary({getState,folds,head,tabs,addAction,historyRow,modal,close,empty,esc,schedule,fmt,render}){
 let past=false,qualified=false,result='all';
 function reset(){past=false;qualified=false;result='all'}
 function libraryRow({template:t,cycles,current,completed},group){
  let info=cycles.length?`共 ${cycles.length} 期 · 达标 ${completed} 期`:'尚未开始';
  let action=t.archived?['restore-template',t.id,'恢复']:['start',t.id,cycles.length?'开始新一期':'开始第一期'];
  if(current){
   const when=group==='expired'?fmt(current.endDate)+' 到期':group==='future'?fmt(current.startDate)+' 开始':schedule(current);
   info=`第 ${cycles.indexOf(current)+1} 期 · ${when}${t.archived?' · 已停用续期':''}`;
   if(qualified)info+=` · 达标 ${completed} 期`;
   action=['detail',current.id,group==='expired'?'去归档':group==='future'?'查看计划':'本期'];
  }
  let control=`<button class="text-btn" data-action="${action[0]}" data-id="${action[1]}">${action[2]}</button>`;
  if(group==='active'){
   const end=current.endDate,d=daysBetween(end,today());
   const date=d<=90||end.slice(0,4)===today().slice(0,4)?Number(end.slice(5,7))+'月'+Number(end.slice(-2))+'日':end.replaceAll('-','.');
   const label=d===0?'今天到期':d===1?'明天到期':d<=7?d+' 天后到期':date+'到期';
   control=`<button class="cycle-link ${d<=3?'due-soon':''}" data-action="detail" data-id="${current.id}" aria-label="查看${esc(t.name)}本期，${fmt(end)}到期"><span>${label}</span>${icon('chevron-right')}</button>`;
  }
  return `<li class="habit-row">
   <button class="row-open" data-action="template-history" data-id="${t.id}" aria-label="${esc(t.name)}，${info}，查看习惯详情">
    <span class="habit-icon">${icon(t.icon)}</span><span class="copy"><strong>${esc(t.name)}</strong><small>${info}</small></span></button>
   ${control}</li>`;
 }
 function library(header){
  const {templates,cycles}=getState(),now=today();
  if(!templates.length)return {key:'empty',header,content:empty('还没有习惯','新建习惯后，可以立即开始或留待以后。',addAction('new-and-start','新建习惯','btn'))};
  const byHabit=groupBy(cycles,c=>c.templateId);
  const lists=new Map(groups.map(([key])=>[key,[]]));
  for(const template of templates){
   const periods=byHabit.get(template.id)??[];
   const completed=periods.filter(c=>c.status==='completed').length;
   if(qualified&&!completed)continue;
   const current=periods.find(c=>c.status==='active');
   const group=groupFor(template,current,now);
   lists.get(group).push(libraryRow({template,cycles:periods,current,completed},group));
  }
  const content=groups.map(([key,label])=>{
   const rows=lists.get(key);
   return rows.length?folds.section(key,label,rows.length,`<ul class="habit-list">${rows.join('')}</ul>`,{expanded:key!=='inactive'}):'';
  }).join('');
  return {key:'library-'+qualified,header,
   content:content||empty('还没有达标并归档的习惯')};
 }
 function archive(header){
  const state=getState();
  const closed=state.cycles.filter(c=>c.status!=='active').reverse().sort((a,b)=>b.endedAt.localeCompare(a.endedAt));
  const complete=closed.filter(c=>c.status==='completed');
  const ids=new Set(complete.map(c=>c.templateId));
  const metrics=`<div class="metrics"><div><span>达标周期</span><strong>${complete.length}</strong></div><div><span>达标习惯</span><strong>${ids.size}</strong></div><div><span>全部打卡</span><strong>${state.checkins.length}</strong></div></div>`;
  const shown=closed.filter(c=>result==='all'||c.status===result);
  const years=groupBy(shown,c=>c.endedAt.slice(0,4));
  const content=[...years].map(([year,cycles])=>`<section class="year-group"><h2>${year} 年</h2>${cycles.map(historyRow).join('')}</section>`).join('');
  return {key:'archive-'+result,header:header+metrics+filters('period-filter','归档结果',results,result),
   content:content||empty(closed.length?'没有符合条件的周期':'暂无已归档的周期','习惯归档后，可以在这里查看每一期的记录。')};
 }
 function renderPage(){
  const title=head('习惯','',!past&&getState().templates.length?addAction('new-and-start','新建习惯'):'');
  const navigation=tabs([['templates-active','习惯库',!past],['history-cycles','往期',past]]);
  if(past)return archive(title+navigation);
  if(!getState().templates.length)return library(title+navigation);
  const filter=`<button class="filter-button" data-action="choose-filter" aria-haspopup="dialog" aria-label="筛选习惯" aria-pressed="${qualified}">${qualified?'曾经达标':''}<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M3 7h4m5 0h9M3 17h9m5 0h4"/><circle cx="9.5" cy="7" r="2.5"/><circle cx="14.5" cy="17" r="2.5"/></svg></button>`
  return library(title+`<div class="library-tabs">${navigation}${filter}</div>`);
 }
 function detail(id){
  const state=getState(),t=state.templates.find(t=>t.id===id);
  const cycles=state.cycles.filter(c=>c.templateId===id).reverse();
  const current=cycles.find(c=>c.status==='active');
  const previous=cycles.filter(c=>c!==current);
  const ids=new Set(cycles.map(c=>c.id));
  const total=state.checkins.filter(x=>ids.has(x.cycleId)).length;
  const completed=previous.filter(c=>c.status==='completed').length;
  const settings=`<button class="row-open habit-defaults" data-action="edit-template" data-id="${id}"><span class="copy"><strong>默认设置</strong><small>每次 ${t.points} 分 · 编辑与管理习惯</small></span>${icon('chevron-right')}</button>`;
  const fallback=t.archived?'':`<button class="btn detail-cta" data-action="start" data-id="${id}">${icon('plus')}${cycles.length?'开始新一期':'开始第一期'}</button>`;
  modal(t.name,`<div class="template-history">
   ${t.archived?`<p>已停用，${current?'本期仍可继续，':''}恢复后可开启新一期。</p><button class="text-btn" data-action="restore-template" data-id="${id}">恢复习惯</button>`:''}
   ${current?`<h3>本期</h3>${historyRow(current)}`:fallback}
   ${settings}
   ${previous.length?`<h3>各期历程</h3>${previous.map(historyRow).join('')}`:''}</div>`,{
    art:t.icon,caption:`<span>共 ${cycles.length} 期</span><span>达标 ${completed} 期</span><span>打卡 ${total} 次</span>`,
    tool:`<button class="detail-edit" data-action="edit-template" data-id="${id}" aria-label="编辑习惯" title="编辑习惯">${icon('edit')}</button>`
   });
 }
 return {renderPage,reset,actions:{
  'templates-active':()=>{past=false;render()},
  'history-cycles':()=>{past=true;render()},
  'period-filter':id=>{if(results.some(([key])=>key===id)){result=id;render()}},
  'choose-filter':()=>modal('筛选习惯',`<div class="filter-choices">${[['all','全部习惯'],['qualified','曾经达标']].map(([id,n])=>`<button class="row" data-action="library-filter" data-id="${id}" aria-pressed="${(id==='qualified')===qualified}">${n}${(id==='qualified')===qualified?icon('check'):''}</button>`).join('')}</div>`),
  'library-filter':id=>{qualified=id==='qualified';close();render()},
  'template-history':detail
 }};
}
