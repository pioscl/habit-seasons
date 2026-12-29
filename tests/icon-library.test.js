import test from 'node:test';
import assert from 'node:assert/strict';
import {GOAL_ICONS,GOAL_ICON_GROUPS,HABIT_ICONS,HABIT_ICON_GROUPS} from '../src/habit-icons.js';
import {REWARD_ICONS,REWARD_ICON_GROUPS,rewardIconKey,suggestRewardIcon} from '../src/reward-icons.js';
import {UI_ICON_PATHS,renderIcon} from '../src/icons.js';
import {createGoal} from '../src/goal-model.js';
import {initialState,startCycle,today,uid,upgrade,saveReward} from '../src/model.js';

test('pickers have distinct, labelled art and preserve every original habit key',()=>{
 for(const [groups,labels,count] of [[GOAL_ICON_GROUPS,GOAL_ICONS,105],[HABIT_ICON_GROUPS,HABIT_ICONS,73],[REWARD_ICON_GROUPS,REWARD_ICONS,60]]){
  const keys=groups.flatMap(group=>group.icons);
  assert.equal(keys.length,count);
  assert.ok(groups.every(group=>group.icons.length>0));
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
 assert.deepEqual(REWARD_ICON_GROUPS.map(g=>[g.name,g.icons.length]),[['购物',20],['美食',20],['娱乐',20]]);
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
  '咖啡代金券':'coffee','咖啡':'coffee','看一场电影':'film','音乐会门票':'ticket','周末泡温泉':'present','新奖励':'present',
  '周末去吃烤鱼':'grilledFish','烧烤代金券':'skewer','抽一个盲盒':'blindBox','买张黑胶唱片':'vinyl',
  '买美术馆门票':'museum','玩一局桌游':'dice','去游乐园抓娃娃':'ferrisWheel','音乐剧门票':'ticket',
  '续费音乐会员':'music','城市周边游':'plane','买演唱会周边':'merch'
 })){
  const legacy={name};
  assert.equal(suggestRewardIcon(name),icon,name);
  assert.equal(rewardIconKey(legacy),icon);
  assert.deepEqual(legacy,{name});
 }
 assert.equal(rewardIconKey({name:'购物卡',icon:'bag'}),'bag');
});

test('skip passes and furnishings replace coupons and shopping bags in the picker',()=>{
 const shopping=REWARD_ICON_GROUPS.find(g=>g.name==='购物').icons;
 assert.deepEqual(shopping.slice(0,5).map(key=>REWARD_ICONS[key]),['礼盒','购物卡','豁免卡','零花钱','家居']);
 for(const key of ['coupon','bag']){
  assert.ok(!Object.hasOwn(REWARD_ICONS,key));
  assert.equal(rewardIconKey({name:'豁免卡',icon:key}),key);
 }
 for(const [name,expected] of Object.entries({
  '免一次打卡':'skipPass','跳过一次打卡':'skipPass','游泳打卡豁免卡':'skipPass','免打卡一天':'skipPass',
  '换一套床品':'homeGoods','买点小家具':'homeGoods','宜家床头柜':'homeGoods','无印良品被套':'homeGoods',
  'MUJI 枕套':'homeGoods','家居购物卡':'giftCard','宜家收纳盒':'smallGoods','优惠券':'present','购物袋':'present'
 }))assert.equal(suggestRewardIcon(name),expected,name);
});

test('small goods replace cosmetics in shopping and store names defer to specific rewards',()=>{
 assert.ok(REWARD_ICON_GROUPS.find(g=>g.name==='购物').icons.includes('smallGoods'));
 assert.equal(REWARD_ICONS.smallGoods,'小物件');
 assert.ok(!Object.hasOwn(REWARD_ICONS,'lipstick'));
 assert.equal(rewardIconKey({name:'口红',icon:'lipstick'}),'lipstick');
 for(const [name,expected] of Object.entries({
  'muji':'smallGoods','逛无印良品':'smallGoods','名创优品':'smallGoods','名创':'smallGoods',
  'MINISO':'smallGoods','宜家':'smallGoods','IKEA':'smallGoods','买个收纳盒':'smallGoods',
  '咖啡杯':'smallGoods','钥匙扣':'smallGoods','MUJI 文具':'stationery','名创盲盒':'blindBox',
  '宜家购物卡':'giftCard','宜家吃冰淇淋':'iceCream','彩妆':'present','口红':'present'
 }))assert.equal(suggestRewardIcon(name),expected,name);
});

test('podcasts and live streams replace claw games and puzzles in rewards only',()=>{
 const entertainment=REWARD_ICON_GROUPS.find(g=>g.name==='娱乐').icons;
 for(const key of ['liveStream','podcast'])assert.ok(entertainment.includes(key));
 for(const key of ['claw','puzzle'])assert.ok(!Object.hasOwn(REWARD_ICONS,key));
 assert.equal(HABIT_ICONS.puzzle,'拼图');
 for(const [name,expected] of Object.entries({
  '听一期播客':'podcast','小宇宙会员':'podcast','Apple Podcasts':'podcast','看游戏直播':'liveStream',
  '演唱会直播':'liveStream','Live Stream':'liveStream','直播间购物卡':'giftCard','播客优惠券':'podcast',
  '拼图':'present','抓娃娃':'present','夹娃娃':'present','娃娃机':'present','买个娃娃':'teddy'
 }))assert.equal(suggestRewardIcon(name),expected,name);
});

test('rides, outdoor gear and web fiction have their own suggestions',()=>{
 for(const [text,key] of Object.entries({
  '下班打车回家':'taxi','叫辆车':'taxi','打个车':'taxi','约一辆网约车':'taxi','打车优惠券':'taxi',
  '一件冲锋衣':'outdoorGear','买个登山包':'outdoorGear','新徒步鞋':'outdoorGear','登山杖':'outdoorGear',
  '露营装备':'outdoorGear','户外用品':'outdoorGear','买睡袋':'outdoorGear','户外装备购物卡':'giftCard',
  '买双新鞋':'sneaker','日常背包':'handbag','户外徒步':'present','野餐':'present','去公园':'present',
  '看一小时网文':'webNovel','买书币':'webNovel','手机追更':'webNovel','解锁付费章节':'webNovel',
  '看网络小说':'webNovel','买一本小说':'book','买书':'book','网文充值卡':'giftCard'
 }))assert.equal(suggestRewardIcon(text),key,text);
 assert.notEqual(renderIcon('car'),renderIcon('taxi'));
 assert.ok(REWARD_ICON_GROUPS.find(g=>g.name==='购物').icons.includes('outdoorGear'));
 assert.notEqual(renderIcon('mountain'),renderIcon('outdoorGear'));
 assert.notEqual(renderIcon('book'),renderIcon('webNovel'));
});

test('reward labels suggest their own art, while outdoor activities remain available for earning points',()=>{
 for(const [key,name] of Object.entries(REWARD_ICONS))assert.equal(suggestRewardIcon(name),key,name);
 for(const name of ['徒步','露营','骑行','自驾','游泳','探索'])assert.ok(Object.values(HABIT_ICONS).includes(name),name);
 for(const name of ['徒步','露营','骑行','自驾','游泳','探索','理发','美甲','泡澡','追剧','爬山','剪头发','看剧','SPA','度假','酒店','放空','住一晚民宿','发呆','户外活动','郊游','踏青']){
  assert.ok(!Object.values(REWARD_ICONS).includes(name),name);
  assert.equal(suggestRewardIcon(name),'present',name);
 }
});
