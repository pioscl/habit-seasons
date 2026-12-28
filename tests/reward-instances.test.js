import {populatedState} from './fixtures.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState,deleteReward,startCycle,checkIn,today,balance,upgrade,validate,saveReward,archiveReward,rewardAvailable,rewardRedeemed,redeem} from '../src/model.js';
function funded(){const s=populatedState();s.templates[0].points=1000;const c=startCycle(s,s.templates[0].id,today(),today());checkIn(s,c.id);return s}
function unchanged(s,fn){const before=structuredClone(s);assert.throws(fn);assert.deepEqual(s,before)}
test('a reward can be redeemed once, then becomes read-only and cannot be restored',()=>{
 const s=funded(),r=saveReward(s,{name:'买一本书',cost:100});
 assert.equal(rewardAvailable(s,r),true);redeem(s,r.id);
 assert.equal(balance(s),900);assert.equal(rewardAvailable(s,r),false);assert.equal(rewardRedeemed(s,r.id),true);
 unchanged(s,()=>redeem(s,r.id));
 unchanged(s,()=>saveReward(s,{name:'另一本书',cost:50},r.id));
 unchanged(s,()=>archiveReward(s,r.id));unchanged(s,()=>archiveReward(s,r.id,false));
 assert.deepEqual(upgrade(JSON.parse(JSON.stringify(s))),s);
});
test('new rewards with the same name are independent instances and spend points separately',()=>{
 const s=funded(),first=saveReward(s,{name:'看电影',cost:100});redeem(s,first.id);
 const second=saveReward(s,{name:'看电影',cost:200});
 assert.notEqual(first.id,second.id);assert.equal(rewardAvailable(s,second),true);
 saveReward(s,{name:'看电影',cost:150},second.id);redeem(s,second.id);
 assert.deepEqual(s.redemptions.map(r=>r.cost),[100,150]);assert.equal(balance(s),750);validate(s);
});
test('unredeemed rewards can be edited, put away and restored without spending points',()=>{
 const s=funded(),r=saveReward(s,{name:'  买游戏  ',cost:600});
 assert.equal(r.name,'买游戏');archiveReward(s,r.id);assert.equal(rewardAvailable(s,r),false);
 unchanged(s,()=>redeem(s,r.id));archiveReward(s,r.id,false);
 saveReward(s,{name:'买游戏 DLC',cost:200},r.id);assert.equal(balance(s),1000);
 redeem(s,r.id);assert.equal(s.redemptions[0].name,'买游戏 DLC');assert.equal(balance(s),800);
});
test('legacy repeated redemptions preserve snapshots and balance but cannot be repeated again',()=>{
 const s=funded(),r=s.rewards[0],at=new Date().toISOString();
 s.redemptions=[{id:'old1',rewardId:r.id,name:'买一本书',cost:100,redeemedAt:at},{id:'old2',rewardId:r.id,name:'买两本书',cost:200,redeemedAt:at}];
 r.name='旧模板的新名称';r.cost=500;r.archived=true;
 const before=structuredClone(s),restored=upgrade(JSON.parse(JSON.stringify(s)));
 assert.deepEqual(restored,before);assert.equal(balance(restored),700);
 assert.equal(rewardAvailable(restored,restored.rewards[0]),false);
 assert.equal(rewardAvailable(restored,restored.rewards[1]),true);
 unchanged(restored,()=>redeem(restored,r.id));unchanged(restored,()=>archiveReward(restored,r.id,false));
 const fresh=saveReward(restored,{name:'买一本书',cost:100});redeem(restored,fresh.id);
 assert.equal(balance(restored),600);assert.deepEqual(restored.redemptions.slice(0,2),before.redemptions);validate(restored);
});
test('failed edits and insufficient funds leave instances and redemptions intact',()=>{
 const s=populatedState(),r=s.rewards[0];
 for(const fields of [{name:'',cost:100},{name:'书',cost:0},{name:'书',cost:1.5},{name:'书',cost:1000001}]){
  unchanged(s,()=>saveReward(s,fields));unchanged(s,()=>saveReward(s,fields,r.id));
 }
 unchanged(s,()=>saveReward(s,{name:'书',cost:100},'missing'));
 unchanged(s,()=>redeem(s,r.id));assert.equal(rewardAvailable(s,r),true);
});

test('new installations and round-tripped backups have no pre-created data',()=>{
 const s=initialState();
 for(const key of ['templates','cycles','checkins','rewards','redemptions','goals'])assert.deepEqual(s[key],[]);
 assert.equal(balance(s),0);assert.deepEqual(upgrade(JSON.parse(JSON.stringify(s))),s);
 const r=saveReward(s,{name:'自己的奖励',cost:100});deleteReward(s,r.id);
 assert.deepEqual(upgrade(JSON.parse(JSON.stringify(s))),initialState());
});
test('deleting pending or legacy hidden rewards removes them permanently without changing the wallet',()=>{
 const s=funded(),claimed=saveReward(s,{name:'已兑换',cost:100});redeem(s,claimed.id);
 const history=structuredClone(s.redemptions),startingBalance=balance(s);
 for(const archived of [false,true]){
  const r=saveReward(s,{name:'待删除',cost:200});r.archived=archived;
  deleteReward(s,r.id);assert.equal(s.rewards.some(x=>x.id===r.id),false);
  assert.equal(balance(s),startingBalance);assert.deepEqual(s.redemptions,history);
  const restored=upgrade(JSON.parse(JSON.stringify(s)));
  assert.equal(restored.rewards.some(x=>x.id===r.id),false);
  unchanged(s,()=>redeem(s,r.id));unchanged(s,()=>archiveReward(s,r.id,false));
 }
 assert.equal(s.rewards.some(x=>x.id===claimed.id),true);
 unchanged(s,()=>deleteReward(s,claimed.id));unchanged(s,()=>deleteReward(s,'missing'));validate(s);
});

test('reward edits preserve a manual icon and redemption snapshots keep their own icon',()=>{
 const s=funded(),r=saveReward(s,{name:'购物卡',icon:'bag',cost:90});
 saveReward(s,{name:'50 元购物卡',cost:100},r.id);
 assert.equal(r.icon,'bag');
 saveReward(s,{name:r.name,icon:'giftCard',cost:100},r.id);
 const record=redeem(s,r.id);
 assert.equal(record.icon,'giftCard');
 assert.equal(balance(s),900);
 unchanged(s,()=>saveReward(s,{name:r.name,icon:'film',cost:100},r.id));
 const other=saveReward(s,{name:r.name,icon:'coupon',cost:200});
 redeem(s,other.id);
 assert.deepEqual(s.redemptions.map(x=>x.icon),['giftCard','coupon']);
 assert.equal(balance(s),700);
 assert.deepEqual(upgrade(JSON.parse(JSON.stringify(s))),s);
});

test('unrecognised reward and redemption icons are rejected without spending points',()=>{
 const s=funded(),r=s.rewards[0];
 for(const icon of ['__proto__','unknown','leaf','',null,42,['giftCard']]){
  const fields={name:'购物卡',cost:5,icon};
  unchanged(s,()=>saveReward(s,fields));
  unchanged(s,()=>saveReward(s,fields,r.id));
  const bad=structuredClone(s);
  const record=redeem(bad,r.id);
  record.icon=icon;
  assert.throws(()=>upgrade(bad),/兑换记录/);
  delete record.icon;
  bad.rewards[0].icon=icon;
  assert.throws(()=>upgrade(bad),/奖励设置/);
 }
 assert.equal(balance(s),1000);
});
