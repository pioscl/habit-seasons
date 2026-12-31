import {GOAL_ICONS} from './habit-icons.js';
import {uid,dateValid,today} from './core.js';
import {balance} from './wallet.js';
import {milestoneValue,milestonePaid,quantityUnits,goalProgress,goalEarned,milestoneReached} from './goal-math.js';
export {goalProgress,goalEarned,goalPercent,milestoneReached} from './goal-math.js';
const ensure=(ok,message)=>{if(!ok)throw new Error(message)};
const idValid=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(id);
const textValid=(text,max)=>typeof text==='string'&&text.trim().length>0&&text.length<=max;
const timeValid=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}T/.test(value)&&Number.isFinite(Date.parse(value));
const rewardValid=value=>Number.isSafeInteger(value)&&value>=0&&value<=1000000;
const positive=value=>quantityUnits(value)!==null&&quantityUnits(value)>0;
const iconValid=value=>typeof value==='string'&&Object.hasOwn(GOAL_ICONS,value);
const deadlineValid=value=>value===null||dateValid(value);
const transitions={active:['paused','abandoned'],paused:['active','abandoned'],abandoned:['active'],completed:[]};
function now(){return new Date().toISOString()}
function event(type,at,fields={}){return {id:uid(),type,at,...fields}}
function validList(list,max,message){
 ensure(Array.isArray(list)&&list.length<=max,message);
 const ids=new Set();for(const item of list){ensure(item&&idValid(item.id)&&!ids.has(item.id),message);ids.add(item.id)}
}
function makeMilestone(input){
 ensure(input&&rewardValid(input.points),'里程碑积分须为 0–1,000,000 的整数。');
 const common={id:uid(),points:input.points,firstReachedAt:null};
 if(input.value!==undefined){
  ensure(positive(input.value)&&input.percentage===undefined,'请填写有效的里程碑进度。');
  return {...common,value:input.value,deadline:input.deadline??null,reachedOn:null};
 }
 ensure(positive(input.percentage)&&input.percentage<100&&!input.deadline,'里程碑百分比无效。');
 return {...common,percentage:input.percentage};
}
export function deleteGoal(state,id){
 const index=state.goals.findIndex(g=>g.id===id);
 ensure(index>=0,'目标不存在。');
 const retained=(state.deletedGoalPoints??0)+goalEarned(state.goals[index]);
 ensure(Number.isSafeInteger(retained),'保留积分超出范围。');
 state.deletedGoalPoints=retained;
 state.goals.splice(index,1);
}
export function createGoal(state,fields){
 ensure(fields&&textValid(fields.title,60),'请填写不超过 60 字的目标标题。');
 ensure(fields.mode===undefined||['once','progress'].includes(fields.mode),'完成方式无效。');
 // One-step goals use the existing settlement ledger with one full-value event.
 if(fields.mode==='once')fields={...fields,targetValue:1,unit:'次'};
 ensure(positive(fields.targetValue),'总进度须为正数，最多 6 位小数，上限 10 亿。');
 ensure(textValid(fields.unit,12),'请填写不超过 12 字的单位，如题、页、km。');
 ensure(rewardValid(fields.completionPoints),'完成奖励须为 0–1,000,000 的整数。');
 const deadline=fields.deadline||null;ensure(deadlineValid(deadline),'截止日期无效。');
 ensure(Array.isArray(fields.milestones||[])&&(fields.milestones||[]).length<=50,'最多设置 50 个里程碑。');
 const at=now(),goal={id:uid(),title:fields.title.trim(),icon:fields.icon===undefined?'target':fields.icon,targetValue:fields.targetValue,unit:fields.unit.trim(),completionPoints:fields.completionPoints,deadline,status:'active',createdAt:at,completedAt:null,progressEvents:[],milestones:(fields.milestones||[]).map(makeMilestone),history:[]};
 goal.mode=fields.mode||'progress';
 goal.history.push(event('created',at,{mode:goal.mode,targetValue:goal.targetValue,completionPoints:goal.completionPoints,deadline}));
 validateGoals({goals:[goal]});ensure(state.goals.length<10000,'目标数量已达上限，请先导出备份。');state.goals.push(goal);return goal;
}
function setStatus(goal,status,reason,at){
 if(goal.status===status)return;
 goal.history.push(event('status',at,{from:goal.status,to:status,reason}));
 goal.status=status;goal.completedAt=status==='completed'?at:null;
}
function settle(previous,goal,at){
 const current=goalProgress(goal),target=goal.targetValue;
 ensure(Number.isFinite(current)&&current<=target,'进度不能超过目标总量，请减小本次进度。');
 const changes=[],day=today();
 for(const milestone of goal.milestones){
  const old=previous.milestones.find(m=>m.id===milestone.id);
  const wasReached=!!old&&milestoneReached(previous,old),reached=milestoneReached(goal,milestone);
  if(reached&&!milestone.firstReachedAt)milestone.firstReachedAt=at;
  if(wasReached===reached)continue;
  const legacy=milestone.value===undefined;
  if(!legacy)milestone.reachedOn=reached?day:null;
  const paid=reached?milestonePaid(goal,milestone):milestonePaid(previous,old);
  const threshold=legacy?{percentage:milestone.percentage}:{value:milestone.value,deadline:milestone.deadline,day:milestone.reachedOn};
  changes.push({milestoneId:milestone.id,...threshold,points:milestone.points,action:reached?(paid?'grant':'miss'):(paid?'revoke':'reset')});
 }
 const wasComplete=goalProgress(previous)===previous.targetValue,complete=current===target;
 const completion=wasComplete===complete?null:complete?'grant':'revoke';
 if(complete)setStatus(goal,'completed','progress',at);
 else if(goal.status==='completed')setStatus(goal,'active','progress',at);
 const delta=goalEarned(goal)-goalEarned(previous);
 if(changes.length||completion)goal.history.push(event('rewards',at,{changes,completion,delta}));
 return delta;
}
function updateGoal(state,id,change){
 const index=state.goals.findIndex(g=>g.id===id);ensure(index>=0,'目标不存在。');
 const previous=state.goals[index],goal=structuredClone(previous),at=now();
 change(goal,at);const pointsDelta=settle(previous,goal,at);
 ensure(balance(state)+pointsDelta>=0,`此次修改需扣回 ${-pointsDelta} 积分，当前余额不足。已兑换的积分不能撤回，修改未保存。`);
 validateGoals({goals:[goal]});state.goals[index]=goal;
 return {goalId:id,pointsDelta,status:goal.status};
}
export function canChangeGoalMode(goal){
 return !goal.progressEvents.length&&!goal.milestones.length;
}
export function changeGoalMode(state,id,mode,targetValue,unit){
 return updateGoal(state,id,(goal,at)=>{
  ensure(canChangeGoalMode(goal),'已有进度或里程碑，不能切换完成方式。');
  const from=goal.mode||'progress';
  ensure(['once','progress'].includes(mode)&&mode!==from,'完成方式无效。');
  if(mode==='progress'){
   ensure(positive(targetValue)&&textValid(unit,12),'请填写有效的总进度和单位。');
   goal.targetValue=targetValue;goal.unit=unit.trim();
  }
  goal.mode=mode;
  goal.history.push(event('mode',at,{from,to:mode,targetValue:goal.targetValue}));
 });
}
export function setGoalCompleted(state,id,done){
 return updateGoal(state,id,(goal,at)=>{
  ensure(goal.mode==='once'&&typeof done==='boolean'&&goal.status===(done?'active':'completed'),'当前目标无法执行此操作。');
  const value=goal.targetValue;
  goal.progressEvents=done?[{id:uid(),value,originalValue:value,createdAt:at,edits:[]}]:[];
 });
}
export function addGoalProgress(state,id,value){
 ensure(positive(value),'进度必须为正数，最多 6 位小数。');
 return updateGoal(state,id,(goal,at)=>{
  ensure(goal.mode!=='once','一次完成的目标不支持进度和里程碑。');
  ensure(goal.status==='active','请先恢复目标，再添加进度。');
  ensure(goal.progressEvents.length<100000,'进度记录数量已达上限。');
  goal.progressEvents.push({id:uid(),value,originalValue:value,createdAt:at,edits:[]});
 });
}
export function editGoalProgress(state,id,eventId,value){
 ensure(positive(value),'进度必须为正数，最多 6 位小数。');
 return updateGoal(state,id,(goal,at)=>{
  ensure(goal.mode!=='once','一次完成的目标不支持进度和里程碑。');
  const progress=goal.progressEvents.find(p=>p.id===eventId);ensure(progress,'进度记录不存在。');
  if(progress.value===value)return;
  ensure(progress.edits.length<10000,'该记录的修改次数已达上限。');
  progress.edits.push({from:progress.value,to:value,at});progress.value=value;
 });
}
export function changeGoalStatus(state,id,status){
 return updateGoal(state,id,(goal,at)=>{
  ensure(transitions[goal.status]?.includes(status),'不支持这一状态变更。');setStatus(goal,status,'manual',at);
 });
}
export function changeGoalIcon(state,id,icon){
 ensure(iconValid(icon),'请选择有效的目标图标。');
 return updateGoal(state,id,goal=>{goal.icon=icon});
}
export function changeCompletionPoints(state,id,points){
 ensure(rewardValid(points),'完成奖励须为 0–1,000,000 的整数。');
 return updateGoal(state,id,(goal,at)=>{
  ensure(goal.status!=='completed','已完成的目标不能修改完成奖励。');
  const from=goal.completionPoints;
  if(points===from)return;
  goal.history.push(event('completionPoints',at,{from,to:points}));
  goal.completionPoints=points;
 });
}
export function changeGoalDeadline(state,id,deadline){
 ensure(deadlineValid(deadline),'截止日期无效。');
 return updateGoal(state,id,(goal,at)=>{
  if(goal.deadline===deadline)return;
  goal.history.push(event('deadline',at,{from:goal.deadline,to:deadline}));goal.deadline=deadline;
 });
}
export function saveGoalMilestone(state,id,fields,milestoneId=null){
 const candidate=makeMilestone(fields);
 return updateGoal(state,id,goal=>{
  ensure(goal.mode!=='once','一次完成的目标不支持进度和里程碑。');
  if(milestoneId){
   const milestone=goal.milestones.find(m=>m.id===milestoneId);ensure(milestone,'里程碑不存在。');
   ensure(!milestone.firstReachedAt,'已达成过的里程碑已锁定，不能修改。');
   goal.milestones[goal.milestones.indexOf(milestone)]={...candidate,id:milestone.id};
  }else{ensure(goal.milestones.length<50,'最多设置 50 个里程碑。');goal.milestones.push(candidate)}
 });
}
export function deleteGoalMilestone(state,id,milestoneId){
 return updateGoal(state,id,goal=>{
  const milestone=goal.milestones.find(m=>m.id===milestoneId);ensure(milestone,'里程碑不存在。');
  ensure(!milestone.firstReachedAt,'已达成过的里程碑已锁定，不能删除。');
  goal.milestones=goal.milestones.filter(m=>m.id!==milestoneId);
 });
}
export function validateGoals(state){
 ensure(!Object.hasOwn(state,'deletedGoalPoints')||(Number.isSafeInteger(state.deletedGoalPoints)&&state.deletedGoalPoints>=0),'保留积分无效。');
 validList(state.goals,10000,'目标数据无效。');
 for(const goal of state.goals){
  ensure(!Object.hasOwn(goal,'icon')||iconValid(goal.icon),'目标图标无效。');
  ensure(textValid(goal.title,60)&&textValid(goal.unit,12)&&positive(goal.targetValue)&&rewardValid(goal.completionPoints),'目标标题、总量、单位或积分无效。');
  ensure(Object.hasOwn(transitions,goal.status)&&timeValid(goal.createdAt)&&deadlineValid(goal.deadline),'目标状态或日期无效。');
  validList(goal.progressEvents,100000,'目标进度记录无效。');
  let total=0;
  for(const progress of goal.progressEvents){
   ensure(positive(progress.value)&&positive(progress.originalValue)&&timeValid(progress.createdAt),'进度须为正数，日期须有效。');
   ensure(Array.isArray(progress.edits)&&progress.edits.length<=10000,'进度修改历史无效。');
   let value=progress.originalValue;
   for(const edit of progress.edits){ensure(edit&&edit.from===value&&positive(edit.to)&&timeValid(edit.at),'进度修改历史不连续。');value=edit.to}
   ensure(value===progress.value,'进度与修改历史不一致。');
   total+=quantityUnits(progress.value);ensure(Number.isSafeInteger(total)&&total<=quantityUnits(goal.targetValue),'进度超过目标总量。');
  }
  validList(goal.milestones,50,'目标里程碑无效。');
  if(goal.mode==='once'){
   ensure(!goal.milestones.length&&goal.progressEvents.length<=1&&goal.progressEvents.every(p=>p.value===goal.targetValue&&!p.edits.length),'一次完成目标的记录无效。');
  }
  const percentages=new Set(),thresholds=new Set(),absolute=new Set();
  for(const milestone of goal.milestones){
   ensure(rewardValid(milestone.points),'里程碑积分无效。');
   if(milestone.value!==undefined){
    ensure(milestone.percentage===undefined&&positive(milestone.value)&&milestone.value<goal.targetValue,'里程碑进度须大于 0 且小于目标总量。');
    ensure(deadlineValid(milestone.deadline)&&deadlineValid(milestone.reachedOn)&&(!goal.deadline||!milestone.deadline||milestone.deadline<=goal.deadline),'里程碑截止日期无效或晚于目标截止日期。');
    ensure(!thresholds.has(milestone.value),'里程碑进度不能重复。');
    absolute.add(milestone.value);
   }else{
    ensure(!milestone.deadline&&positive(milestone.percentage)&&milestone.percentage<100&&!percentages.has(milestone.percentage),'里程碑百分比无效或重复。');
    percentages.add(milestone.percentage);
    ensure(!absolute.has(milestoneValue(goal,milestone)),'里程碑进度不能重复。');
   }
   thresholds.add(milestoneValue(goal,milestone));
   ensure(milestone.firstReachedAt===null||timeValid(milestone.firstReachedAt),'里程碑达成日期无效。');
  }
  validList(goal.history,100000,'目标历史无效。');
  const first=goal.history[0];
  ensure(first?.type==='created'&&first.at===goal.createdAt&&positive(first.targetValue)&&rewardValid(first.completionPoints)&&deadlineValid(first.deadline),'目标创建记录无效。');
  let completionPoints=first.completionPoints;
  let mode=first.mode===undefined?'progress':first.mode,target=first.targetValue;
  ensure(['once','progress'].includes(mode),'完成方式无效。');
  let status='active',deadline=first.deadline,completedAt=null,completionPaid=false,rewardTotal=0;
  const crossings=new Map(),awards=new Set(),firstReached=new Map();
  for(const history of goal.history){
   ensure(timeValid(history.at),'目标历史时间无效。');
   if(history===first)continue;
   if(history.type==='mode'){
    ensure(history.from===mode&&history.to===(mode==='once'?'progress':'once')&&positive(history.targetValue)&&(history.to!=='once'||history.targetValue===target)&&status!=='completed'&&!awards.size&&!completionPaid,'完成方式历史无效。');
    mode=history.to;target=history.targetValue;
   }else if(history.type==='status'){
    ensure(history.from===status&&Object.hasOwn(transitions,history.to),'目标状态历史不连续。');
    ensure(history.reason==='manual'?transitions[status].includes(history.to):history.reason==='progress'&&((history.to==='completed'&&status!=='completed')||(status==='completed'&&history.to==='active')),'目标状态变更无效。');
    status=history.to;completedAt=status==='completed'?history.at:null;
   }else if(history.type==='deadline'){
    ensure(history.from===deadline&&deadlineValid(history.to)&&history.to!==deadline,'截止日期历史不连续。');deadline=history.to;
   }else if(history.type==='completionPoints'){
    ensure(history.from===completionPoints&&rewardValid(history.to)&&history.to!==completionPoints,'完成奖励修改历史不连续。');
    ensure(!completionPaid&&status!=='completed','已完成的目标不能修改完成奖励。');
    completionPoints=history.to;
   }else if(history.type==='rewards'){
    ensure(Array.isArray(history.changes)&&history.changes.length<=50&&[null,'grant','revoke'].includes(history.completion),'目标奖励历史无效。');
    let delta=0;const changed=new Set();
    for(const change of history.changes){
     const milestone=goal.milestones.find(m=>m.id===change?.milestoneId);
     ensure(milestone&&!changed.has(milestone.id)&&change.percentage===milestone.percentage&&change.value===milestone.value&&change.deadline===milestone.deadline&&change.points===milestone.points,'已达成里程碑不能改写或删除。');
     const id=milestone.id;
     changed.add(id);
     if(!crossings.has(id)){
      if(milestone.value!==undefined)ensure(dateValid(change.day),'里程碑日期无效。');
      const paid=!milestone.deadline||change.day<=milestone.deadline;
      ensure(change.action===(paid?'grant':'miss'),'里程碑发奖与截止日期不一致。');
      crossings.set(id,change.day);
      if(!firstReached.has(id))firstReached.set(id,history.at);
      if(paid){awards.add(id);delta+=milestone.points}
     }else{
      ensure(change.action===(awards.has(id)?'revoke':'reset'),'里程碑回滚无效。');
      crossings.delete(id);
      if(awards.delete(id))delta-=milestone.points;
     }
    }
    if(history.completion){const grant=history.completion==='grant';ensure(completionPaid!==grant,'完成奖励重复或回滚无效。');completionPaid=grant;delta+=grant?completionPoints:-completionPoints}
    ensure(delta===history.delta&&(history.changes.length>0||history.completion),'目标积分流水不一致。');rewardTotal+=delta;
   }else ensure(false,'目标历史类型无效。');
  }
  ensure(mode===(goal.mode===undefined?'progress':goal.mode)&&target===goal.targetValue,'目标总量或完成方式与历史不一致。');
  ensure(completionPoints===goal.completionPoints,'完成奖励与历史不一致。');
  ensure(status===goal.status&&deadline===goal.deadline&&completedAt===goal.completedAt,'目标信息与历史不一致。');
  const completed=total===quantityUnits(goal.targetValue);
  ensure((goal.status==='completed')===completed&&completionPaid===completed,'目标完成状态或奖励不一致。');
  for(const milestone of goal.milestones){
   ensure(crossings.has(milestone.id)===milestoneReached(goal,milestone)&&(!milestone.value||milestone.reachedOn===(crossings.get(milestone.id)??null)),'里程碑与进度不一致。');
   ensure(awards.has(milestone.id)===milestonePaid(goal,milestone),'里程碑奖励与进度不一致。');
   ensure(milestone.firstReachedAt===(firstReached.get(milestone.id)||null),'里程碑锁定记录无效。');
  }
  ensure(rewardTotal===goalEarned(goal),'目标积分与历史不一致。');
 }
 return state;
}
