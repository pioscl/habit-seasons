import test from 'node:test';
import assert from 'node:assert/strict';
import {setupDOM} from './dom.js';
import {populatedState} from '../fixtures.js';
import {LOCAL_DATA_KEY} from '../../src/local-data.js';
import {balance,checkIn,redeem,saveReward,startCycle,today,validate} from '../../src/model.js';

function funded(){
 const s=populatedState();
 s.templates[0].points=100;
 checkIn(s,startCycle(s,s.templates[0].id,today(),today()).id);
 s.rewards=[];
 return s;
}

test('reward redemption modes',async t=>{
 const {document,window}=setupDOM(t);
 await import('../../src/app.js');
 const get=selector=>{const node=document.querySelector(selector);assert.ok(node,selector);return node};
 const act=name=>get('[data-action="'+name+'"]').click();
 const state=()=>validate(JSON.parse(localStorage.getItem(LOCAL_DATA_KEY)));
 const reset=s=>{
  const raw=JSON.stringify(s);
  localStorage.setItem(LOCAL_DATA_KEY,raw);
  window.dispatchEvent(new window.StorageEvent('storage',{key:LOCAL_DATA_KEY,newValue:raw}));
  get('.nav [data-page="gift"]').click();
  act('reward-shop');
 };
 const mode=()=>get('[name="redemptionMode"]:checked').value;
 const select=value=>get('[name="redemptionMode"][value="'+value+'"]+span').click();
 const save=(name,cost)=>{
  get('#name').value=name;
  get('#cost').value=String(cost);
  get('#reward-form').requestSubmit();
  assert.equal(get('#dialog').open,false);
 };
 const edit=()=>get('main .habit-row [data-action="edit-reward"]').click();

 await t.test('default stays available, each confirmation spends exactly once, and history keeps the price',()=>{
  reset(funded());act('edit-reward');
  assert.equal(mode(),'repeat');
  save('购物卡',40);
  assert.equal(state().rewards[0].oneTime,false);
  assert.match(get('.habit-row').textContent,/可重复/);
  act('redeem');assert.match(get('#dialog').textContent,/可重复兑换/);act('close');
  assert.equal(balance(state()),100);
  act('redeem');
  const confirm=get('[data-action="confirm-redeem"]');
  confirm.click();confirm.click();
  assert.equal(state().redemptions.length,1);
  assert.equal(balance(state()),60);
  assert.ok(get('.habit-row [data-action="redeem"]'));
  edit();
  assert.equal(document.querySelector('[name="redemptionMode"]'),null);
  assert.equal(document.querySelector('[data-action="delete-reward"]'),null);
  save('新购物卡',50);
  act('redeem');act('confirm-redeem');
  assert.equal(balance(state()),10);
  assert.equal(get('.wallet-pill b').textContent,'10');
  assert.match(get('.habit-row').textContent,/还差 40 分/);
  assert.equal(document.querySelector('main [data-action="redeem"]'),null);
  assert.deepEqual(state().redemptions.map(r=>[r.name,r.cost]),[['购物卡',40],['新购物卡',50]]);
  act('reward-history');
  const rows=document.querySelectorAll('.habit-row');
  assert.equal(rows.length,2);
  assert.match(rows[0].textContent,/新购物卡.*−50 分/s);
  assert.match(rows[1].textContent,/购物卡.*−40 分/s);
 });

 await t.test('a repeatable reward with history can be hidden and restored without losing records',()=>{
  const s=funded(),reward=saveReward(s,{name:'咖啡',cost:20});
  redeem(s,reward.id);reset(s);
  edit();act('archive-reward');
  assert.equal(document.querySelector('main .habit-row'),null);
  act('archived-rewards');
  assert.equal(document.querySelector('[data-action="delete-reward"]'),null);
  act('restore-reward');
  assert.deepEqual(state().redemptions,s.redemptions);
  act('redeem');act('confirm-redeem');
  assert.equal(balance(state()),60);
 });

 await t.test('one-time selection persists on edit, disappears after use, and never changes the next default',()=>{
  reset(funded());act('edit-reward');select('once');save('耳机',50);
  assert.equal(state().rewards[0].oneTime,true);
  edit();assert.equal(mode(),'once');act('close');
  act('redeem');assert.match(get('#dialog').textContent,/一次性奖励/);act('confirm-redeem');
  assert.equal(document.querySelector('main .habit-row'),null);
  act('reward-history');assert.match(get('.habit-row').textContent,/耳机/);
  act('edit-reward');assert.equal(mode(),'repeat');act('close');
 });

 await t.test('old rewards remain one-time until explicitly switched and old redemptions stay hidden',()=>{
  const s=funded();
  s.rewards.push({id:'pending',name:'电影',cost:20,archived:false},{id:'past',name:'晚饭',cost:10,archived:false});
  redeem(s,'past');reset(s);
  assert.equal(document.querySelectorAll('main .habit-row').length,1);
  assert.match(get('.habit-row').textContent,/电影.*一次性/s);
  edit();assert.equal(mode(),'once');select('repeat');save('电影',20);
  act('redeem');act('confirm-redeem');
  reset(state());act('redeem');act('confirm-redeem');
  assert.equal(state().redemptions.length,3);
  assert.equal(balance(state()),50);
 });

 await t.test('a changed price in another tab invalidates the open confirmation',()=>{
  const s=funded(),r=saveReward(s,{name:'蛋糕',cost:20});
  reset(s);act('redeem');
  saveReward(s,{name:r.name,cost:80},r.id);
  localStorage.setItem(LOCAL_DATA_KEY,JSON.stringify(s));
  act('confirm-redeem');
  assert.equal(get('#dialog').open,false);
  assert.equal(state().redemptions.length,0);
  assert.match(get('.habit-row').textContent,/80 积分/);
  act('redeem');act('confirm-redeem');
  assert.equal(balance(state()),20);
 });
});
