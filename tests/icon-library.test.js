import test from 'node:test';
import assert from 'node:assert/strict';
import {HABIT_ICONS,HABIT_ICON_GROUPS} from '../src/habit-icons.js';
import {REWARD_ICONS,REWARD_ICON_GROUPS,rewardIconKey,suggestRewardIcon} from '../src/reward-icons.js';
import {UI_ICON_PATHS,renderIcon} from '../src/icons.js';
import {createGoal} from '../src/goal-model.js';
import {initialState,startCycle,today,uid,upgrade,saveReward} from '../src/model.js';

test('pickers have distinct, labelled art and preserve every original habit key',()=>{
 for(const [groups,labels,count,perGroup] of [[HABIT_ICON_GROUPS,HABIT_ICONS,72,12],[REWARD_ICON_GROUPS,REWARD_ICONS,40,8]]){
  const keys=groups.flatMap(group=>group.icons);
  assert.equal(keys.length,count);
  assert.ok(groups.every(group=>group.icons.length===perGroup));
  assert.deepEqual(keys,Object.keys(labels));
  assert.equal(new Set(keys.map(renderIcon)).size,count);
  for(const key of keys){
   assert.ok(labels[key]);
   assert.ok(!Object.hasOwn(UI_ICON_PATHS,key));
   assert.match(renderIcon(key),/class="app-icon pictogram"/);
   assert.doesNotMatch(renderIcon(key),/undefined|NaN/);
  }
 }
 const legacy='leaf water moon sun heart calm pill tooth run dumbbell bike walk swim stretch ball mountain book pencil code language music palette camera brain home coffee meal fruit clean plant pet wallet target timer phone journal smile people globe briefcase';
 for(const key of legacy.split(' '))assert.ok(Object.hasOwn(HABIT_ICONS,key),key);
 assert.equal(REWARD_ICON_GROUPS[0].name,'购物');
 assert.ok(REWARD_ICON_GROUPS[0].icons.includes('giftCard'));
 assert.equal(REWARD_ICONS.giftCard,'购物卡');
});

test('all selectable icons survive template, cycle, goal and reward backups',()=>{
 const s=initialState();
 for(const [icon,name] of Object.entries(HABIT_ICONS)){
  const id=uid();
  s.templates.push({id,name,icon,difficulty:'easy',points:10,archived:false});
  assert.equal(startCycle(s,id,today(),today()).snapshot.icon,icon);
  assert.equal(createGoal(s,{title:name,icon,unit:'次',targetValue:1,completionPoints:0}).icon,icon);
 }
 for(const [icon,name] of Object.entries(REWARD_ICONS)){
  assert.equal(saveReward(s,{icon,name,cost:100}).icon,icon);
 }
 assert.deepEqual(upgrade(JSON.parse(JSON.stringify(s))),s);
});

test('cards take precedence over products and legacy rendering does not modify data',()=>{
 for(const [name,icon] of Object.entries({
  '100 元购物卡':'giftCard','游戏礼品卡':'giftCard','京东 E 卡':'giftCard','咖啡储值卡':'giftCard',
  '咖啡代金券':'coupon','咖啡':'coffee','看一场电影':'film','音乐会门票':'ticket','周末泡温泉':'bath','新奖励':'present'
 })){
  const legacy={name};
  assert.equal(suggestRewardIcon(name),icon,name);
  assert.equal(rewardIconKey(legacy),icon);
  assert.deepEqual(legacy,{name});
 }
 assert.equal(rewardIconKey({name:'购物卡',icon:'bag'}),'bag');
});
