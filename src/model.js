export const VERSION=4;
import {HABIT_ICONS} from './habit-icons.js';
import {ACTIVITY_ICONS} from './activity-icons.js';
import {REWARD_ICONS,STORED_REWARD_ICONS,rewardIconKey} from './reward-icons.js';
export {HABIT_ICONS};
import {uid,today,parseDate,dateValid} from './core.js';
export {uid,today,parseDate,dateValid};
import {balance} from './wallet.js';
export {balance,earnedPoints} from './wallet.js';
import {validateGoals} from './goal-model.js';
import {shiftDate,monthEnd,daysBetween,weekStart,scheduled,weeklyTarget,weekProgress,todayPlan,dayPlanSummary,canCheckIn,canBackfill,expected,requiredCheckins,cycleOutcome,checkInReward,undoCheckInCost,weeklyAwards,cyclePoints} from './habit-math.js';
export {shiftDate,monthEnd,daysBetween,weekStart,scheduled,weeklyTarget,weekProgress,todayPlan,dayPlanSummary,canCheckIn,canBackfill,expected,requiredCheckins,cycleOutcome,checkInReward,undoCheckInCost,weeklyAwards,cyclePoints};
export function initialState(){return{schemaVersion:VERSION,revision:0,templates:[],cycles:[],checkins:[],rewards:[],redemptions:[],goals:[],activities:[],lastExportAt:null}}
const ensure=(ok,msg)=>{if(!ok)throw new Error(msg)};
const nameValid=s=>typeof s==='string'&&s.trim().length>0&&s.length<=60;
const int=(v,min=0,max=1000000)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const daysValid=days=>Array.isArray(days)&&days.length>0&&days.length<=7&&new Set(days).size===days.length&&days.every(d=>int(d,0,6));
function snapshotValid(t){return t&&nameValid(t.name)&&typeof t.icon==='string'&&Object.hasOwn(HABIT_ICONS,t.icon)&&['easy','medium','hard'].includes(t.difficulty)&&int(t.points,1,1000)&&!Object.hasOwn(t,'days')}
const rewardIconValid=(r,icons=STORED_REWARD_ICONS)=>!Object.hasOwn(r,'icon')||(typeof r.icon==='string'&&Object.hasOwn(icons,r.icon));
const rewardModeValid=r=>!Object.hasOwn(r,'oneTime')||typeof r.oneTime==='boolean';
export function frequencyValid(f){return !!f&&(f.type==='daily'||(f.type==='weekdays'&&daysValid(f.days))||(f.type==='weekly'&&int(f.times,1,7)))}
export function upgrade(input){
 const s=structuredClone(input);
 if(s?.schemaVersion===1){
  ensure(Array.isArray(s.templates)&&Array.isArray(s.cycles),'旧版备份无效。');
  for(const t of s.templates){ensure(t&&daysValid(t.days),'旧版模板频率无效。');delete t.days;}
  for(const c of s.cycles){ensure(c?.snapshot&&daysValid(c.snapshot.days),'旧版周期频率无效。');c.frequency=c.snapshot.days.length===7?{type:'daily'}:{type:'weekdays',days:[...c.snapshot.days]};delete c.snapshot.days;}
  s.schemaVersion=2;
 }
 if(s?.schemaVersion===2){s.goals=[];s.schemaVersion=3;}
 if(s?.schemaVersion===3){
  ensure(Array.isArray(s.cycles),'旧版周期无效。');
  for(const c of s.cycles){ensure(c&&typeof c==='object','旧版周期无效。');c.weeklyBonusPoints=0;c.completionThreshold=null;}
  s.schemaVersion=VERSION;
 }
 // Older v4 snapshots predate the optional list of unscheduled activities.
 if(s?.schemaVersion===VERSION&&!Object.hasOwn(s,'activities'))s.activities=[];
 return validate(s);
}
export function validate(s){
 ensure(s&&s.schemaVersion===VERSION,'备份版本不支持，请选择一期导出的 JSON 文件。');
 ensure(int(s.revision),'数据版本无效。');
 for(const k of ['templates','cycles','checkins','rewards','redemptions','activities']){ensure(Array.isArray(s[k])&&s[k].length<=100000,`备份中的 ${k} 无效。`);const ids=new Set();for(const v of s[k]){ensure(v&&typeof v.id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(v.id)&&!ids.has(v.id),'备份中存在无效或重复的记录。');ids.add(v.id)}}
 for(const t of s.templates)ensure(snapshotValid(t)&&!Object.hasOwn(t,'frequency')&&typeof t.archived==='boolean','习惯模板设置无效。');
 const ts=new Set(s.templates.map(t=>t.id)),cs=new Map(),active=new Set();
 for(const c of s.cycles){
  ensure(ts.has(c.templateId)&&snapshotValid(c.snapshot)&&frequencyValid(c.frequency)&&dateValid(c.startDate)&&dateValid(c.endDate)&&c.startDate<=c.endDate&&daysBetween(c.endDate,c.startDate)<=3660,'周期日期或模板关联无效。');
  ensure(int(c.weeklyBonusPoints)&&((c.completionThreshold===null&&c.weeklyBonusPoints===0)||int(c.completionThreshold,1,100)),'周期积分或达标比例无效。');
  ensure(c.note===undefined||(typeof c.note==='string'&&c.note.length<=200),'本期备注最多 200 字。');
  ensure(['active','completed','failed','ended'].includes(c.status),'周期状态无效。');
  if(c.status==='active'){ensure(c.endedAt===null&&!active.has(c.templateId),'同一习惯存在多个未归档的周期。');active.add(c.templateId)}
  else{ensure(dateValid(c.endedAt)&&c.endedAt>=c.startDate,'周期结束日期无效。');if(['completed','failed'].includes(c.status))ensure(c.endedAt>=c.endDate,'尚未到期的周期不能结算。')}
  cs.set(c.id,c);
 }
 const checkKeys=new Set(),now=today();
 validateActivities(s.activities,now);
 for(const event of s.checkins){
  const cycle=cs.get(event.cycleId),key=`${event.cycleId}/${event.date}`;
  ensure(cycle&&dateValid(event.date)&&scheduled(cycle,event.date)&&event.date<=now&&(cycle.status==='active'||event.date<=cycle.endedAt)&&event.points===cycle.snapshot.points&&!checkKeys.has(key),'打卡记录日期、积分或关联无效。');
  checkKeys.add(key);
 }
 for(const c of s.cycles)if(['completed','failed'].includes(c.status))ensure(c.status===cycleOutcome(s,c),'周期结果与达标比例不一致。');
 const rewards=new Map();
 for(const r of s.rewards){
  ensure(nameValid(r.name)&&int(r.cost,1)&&rewardIconValid(r)&&rewardModeValid(r)&&typeof r.archived==='boolean','奖励设置无效。');
  rewards.set(r.id,r);
 }
 const usedOnce=new Set();
 for(const record of s.redemptions){
  const reward=rewards.get(record.rewardId);
  ensure(reward&&nameValid(record.name)&&int(record.cost,1)&&rewardIconValid(record)&&typeof record.redeemedAt==='string'&&Number.isFinite(Date.parse(record.redeemedAt)),'兑换记录无效。');
  // Older backups without a mode can contain several historical redemptions.
  if(reward.oneTime===true){
   ensure(!usedOnce.has(reward.id),'一次性奖励不能有多条兑换记录。');
   usedOnce.add(reward.id);
  }
 }
 validateGoals(s);
 ensure(Number.isSafeInteger(balance(s))&&balance(s)>=0,'备份中的积分余额不能为负数。');
 ensure(s.lastExportAt===null||(typeof s.lastExportAt==='string'&&Number.isFinite(Date.parse(s.lastExportAt))),'备份时间无效。');return s;
}

// Unscheduled activities keep only local calendar dates, newest first.
// Backfilling an older date cannot displace a more recent occurrence.
const activityIconValid=icon=>typeof icon==='string'&&Object.hasOwn(ACTIVITY_ICONS,icon);
function validateActivities(items,now){
 const names=new Set();
 for(const item of items){
  ensure(nameValid(item.name)&&item.name===item.name.trim()&&!names.has(item.name),'事项名称无效或重复。');
  names.add(item.name);
  // Legacy v4 activity records without a flag remain active.
  ensure(!Object.hasOwn(item,'archived')||typeof item.archived==='boolean','事项归档状态无效。');
  ensure(activityIconValid(item.icon)&&Array.isArray(item.dates)&&item.dates.length<=100000,'事项图标或记录无效。');
  for(const [i,date] of item.dates.entries()){
   ensure(dateValid(date)&&date<=now&&(!i||date<item.dates[i-1]),'事项日期无效，请按日期从新到旧排列且不要重复。');
  }
 }
}
export function activityById(s,id){
 const item=s.activities.find(item=>item.id===id);
 ensure(item,'事项不存在。');
 return item;
}
function activityFields(s,name,icon,id){
 ensure(nameValid(name),'请填写不超过 60 字的事项名称。');
 ensure(activityIconValid(icon),'请选择有效的事项图标。');
 const trimmed=name.trim();
 const duplicate=s.activities.find(item=>item.id!==id&&item.name===trimmed);
 ensure(!duplicate,duplicate?.archived?'已有同名的归档事项，请先恢复。':'已有同名事项，请在原事项中记录。');
 return {name:trimmed,icon};
}
function checkActivityDate(date){
 ensure(dateValid(date)&&date<=today(),'请选择今天或更早的日期。');
}
export function createActivity(s,name,date=today(),icon='home'){
 const fields=activityFields(s,name,icon);
 checkActivityDate(date);
 const item={id:uid(),...fields,dates:[date],archived:false};
 s.activities.push(item);
 return item;
}
export function archiveActivity(s,id,archived=true){
 const item=activityById(s,id);
 ensure(typeof archived==='boolean','事项归档状态无效。');
 item.archived=archived;
 return item;
}
function activeActivity(s,id){
 const item=activityById(s,id);
 ensure(!item.archived,'事项已归档，请先恢复。');
 return item;
}
export function editActivity(s,id,name,icon){
 Object.assign(activeActivity(s,id),activityFields(s,name,icon,id));
}
export function saveActivityDate(s,id,date=today(),previous=null){
 const item=activeActivity(s,id);
 checkActivityDate(date);
 ensure(previous===null||item.dates.includes(previous),'原记录已不存在。');
 if(date===previous)return;
 ensure(!item.dates.includes(date),'这一天已经记过了。');
 const dates=item.dates.filter(d=>d!==previous);
 const pos=dates.findIndex(d=>d<date);
 dates.splice(pos<0?dates.length:pos,0,date);
 item.dates=dates;
}
export function removeActivityDate(s,id,date){
 const {dates}=activeActivity(s,id);
 const index=dates.indexOf(date);
 ensure(index!==-1,'这条记录已不存在。');
 dates.splice(index,1);
}
export function deleteActivity(s,id){
 const index=s.activities.findIndex(item=>item.id===id);
 ensure(index!==-1,'事项不存在。');
 s.activities.splice(index,1);
}
export function startCycle(s,templateId,startDate,endDate,frequency={type:'daily'},rules={}){
 const t=s.templates.find(x=>x.id===templateId);ensure(t&&!t.archived,'习惯不存在或已停用。');
 ensure(!s.cycles.some(c=>c.templateId===templateId&&c.status==='active'),'这个习惯已有进行中的一期。');
 const current=today();
 ensure(dateValid(startDate)&&startDate>=weekStart(current),'开始日期最早可选本周一。');
 ensure(dateValid(endDate)&&endDate>=current&&endDate>=startDate&&daysBetween(endDate,startDate)<=3660,'请选择有效的开始和结束日期（最长 10 年）。');
 ensure(frequencyValid(frequency),'请选择有效的执行频率。');
 ensure(rules&&typeof rules==='object','本期规则无效。');
 const {points=t.points,weeklyBonusPoints=0,completionThreshold=90,note=''}=rules;
 ensure(int(points,1,1000)&&int(weeklyBonusPoints)&&int(completionThreshold,1,100),'单次积分需为 1–1,000，周奖励为 0–1,000,000，达标比例为 1–100 的整数。');
 ensure(typeof note==='string'&&note.trim().length<=200,'本期备注最多 200 字。');
 const c={id:uid(),templateId,frequency:structuredClone(frequency),snapshot:{name:t.name,icon:t.icon,difficulty:t.difficulty,points},note:note.trim(),weeklyBonusPoints,completionThreshold,startDate,endDate,status:'active',endedAt:null};
 ensure(expected(c)>0,'这段时间没有安排执行日，请延长周期。');s.cycles.push(c);return c;
}
function recordCheckIn(s,cycleId,date){
 const c=s.cycles.find(c=>c.id===cycleId);
 ensure(c?.status==='active'&&dateValid(date)&&scheduled(c,date),'这一天不是进行中周期的执行日。');
 ensure(canCheckIn(s,c,date),'这一天已经完成过了。');
 const reward=checkInReward(s,c,date);
 s.checkins.push({id:uid(),cycleId,date,points:c.snapshot.points});return reward.total;
}
export function checkIn(s,cycleId,date=today()){
 ensure(date===today(),'过去的日期请使用本周补打卡。');return recordCheckIn(s,cycleId,date);
}
export function backfillCheckIn(s,cycleId,date){
 const now=today();
 ensure(dateValid(date)&&date>=weekStart(now)&&date<now,'只能补本周一至昨天的打卡。');
 return recordCheckIn(s,cycleId,date);
}
export function undoCheckIn(s,cycleId){
 const c=s.cycles.find(c=>c.id===cycleId),i=s.checkins.findIndex(x=>x.cycleId===cycleId&&x.date===today());
 ensure(c?.status==='active'&&i>=0,'只能撤销进行中周期的今日打卡。');
 const cost=undoCheckInCost(s,c);ensure(balance(s)>=cost,'撤销需扣回本次积分及受影响的周奖励，当前余额不足。');
 s.checkins.splice(i,1);return cost;
}
export function finishCycle(s,id,status){
 const c=s.cycles.find(c=>c.id===id);ensure(c?.status==='active','这一期已经结束。');ensure(c.startDate<=today(),'这一期尚未开始。');
 ensure(['completed','ended'].includes(status),'结束状态无效。');ensure(status!=='completed'||today()>=c.endDate,'到达结束日期后才可结算归档；现在可以提前结束。');
 if(status==='ended'&&!s.checkins.some(x=>x.cycleId===id)){s.cycles=s.cycles.filter(x=>x.id!==id);return 'deleted'}
 c.status=status==='completed'?cycleOutcome(s,c):'ended';c.endedAt=today();return c.status;
}
function habitDeletionCycles(s,kind,id){
 if(kind==='template'){
  ensure(s.templates.some(t=>t.id===id),'习惯不存在。');
  return s.cycles.filter(c=>c.templateId===id);
 }
 ensure(kind==='cycle','删除类型无效。');
 const cycle=s.cycles.find(c=>c.id===id);
 ensure(cycle,'这一期不存在。');
 ensure(cycle.status==='active','只能删除进行中的一期。');
 return [cycle];
}
export function habitDeletionImpact(s,kind,id){
 const ids=new Set(habitDeletionCycles(s,kind,id).map(c=>c.id));
 const checkins=s.checkins.filter(event=>ids.has(event.cycleId));
 const points=checkins.reduce((sum,event)=>sum+event.points,0)+weeklyAwards(s).filter(award=>ids.has(award.cycleId)).reduce((sum,award)=>sum+award.points,0);
 return {cycleCount:ids.size,checkinCount:checkins.length,points,balanceAfter:balance(s)-points};
}
function deleteHabitData(s,kind,id){
 const impact=habitDeletionImpact(s,kind,id);
 ensure(impact.balanceAfter>=0,`删除需扣回 ${impact.points} 积分，当前余额不足，记录未删除。`);
 const ids=new Set(habitDeletionCycles(s,kind,id).map(c=>c.id));
 s.checkins=s.checkins.filter(event=>!ids.has(event.cycleId));
 s.cycles=s.cycles.filter(c=>!ids.has(c.id));
 if(kind==='template')s.templates=s.templates.filter(t=>t.id!==id);
 return impact;
}
export function deleteCycle(s,id){return deleteHabitData(s,'cycle',id)}
export function deleteTemplate(s,id){return deleteHabitData(s,'template',id)}
// Missing oneTime is the legacy, single-use setting. New rewards always store a boolean.
export function isOneTimeReward(reward){return reward.oneTime!==false}
export function rewardRedeemed(s,id){return s.redemptions.some(record=>record.rewardId===id)}
export function rewardExhausted(s,reward){return isOneTimeReward(reward)&&rewardRedeemed(s,reward.id)}
export function rewardAvailable(s,reward){return !!reward&&!reward.archived&&!rewardExhausted(s,reward)}
export function saveReward(s,fields,id=null){
 ensure(fields&&nameValid(fields.name)&&int(fields.cost,1),'请填写不超过 60 字的奖励名称和 1–1,000,000 的整数积分。');
 const reward=id?s.rewards.find(r=>r.id===id):null;
 ensure(!id||reward,'奖励不存在。');
 ensure(rewardIconValid(fields,REWARD_ICONS)||(reward?.icon&&fields.icon===reward.icon),'请选择有效的奖励图标。');
 ensure(rewardModeValid(fields),'请选择有效的兑换方式。');
 if(reward){
  if(rewardRedeemed(s,id)){
   ensure(!isOneTimeReward(reward),'已兑换的一次性奖励不能修改。');
   ensure(!fields.oneTime,'首次兑换后不能更改兑换方式。');
  }
  reward.oneTime=fields.oneTime??isOneTimeReward(reward);
  reward.icon=fields.icon??rewardIconKey(reward);
  reward.name=fields.name.trim();reward.cost=fields.cost;return reward;
 }
 ensure(s.rewards.length<100000,'奖励数量已达上限。');
 const created={id:uid(),name:fields.name.trim(),icon:rewardIconKey(fields),cost:fields.cost,oneTime:fields.oneTime??false,archived:false};
 s.rewards.push(created);return created;
}
export function deleteReward(s,id){
 const index=s.rewards.findIndex(r=>r.id===id);ensure(index>=0,'奖励不存在。');
 ensure(!rewardRedeemed(s,id),'已兑换的奖励需保留记录，不能删除。');
 s.rewards.splice(index,1);
}
export function archiveReward(s,id,archived=true){
 const reward=s.rewards.find(r=>r.id===id);ensure(reward&&typeof archived==='boolean','奖励不存在或状态无效。');
 ensure(!rewardExhausted(s,reward),'已兑换的一次性奖励仅保留在兑换记录中。');
 reward.archived=archived;return reward;
}
export function redeem(s,id){
 const r=s.rewards.find(r=>r.id===id);ensure(r,'奖励不存在。');
 ensure(!rewardExhausted(s,r),'这个一次性奖励已经兑换过了。');
 ensure(!r.archived,'奖励已收起，请先恢复。');
 ensure(balance(s)>=r.cost,'积分还不够，再积累一点。');
 const record={id:uid(),rewardId:id,name:r.name,icon:rewardIconKey(r),cost:r.cost,redeemedAt:new Date().toISOString()};
 s.redemptions.push(record);return record;
}
