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
 const coin=get('.wallet-pill svg').outerHTML;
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
 const price=(cost,label)=>{
  const value=get('.habit-row .reward-cost');
  assert.equal(value.querySelector('.cost-number').textContent,String(cost));
  assert.equal(value.textContent,'需要 '+cost+' 分');
  const once=label==='仅限一次';
  const mark=get('.reward-meta > '+(once?'.reward-once':'.sr-only'));
  assert.equal(mark.textContent,once?'仅一次':label);
  assert.equal(get('.reward-meta').querySelectorAll('.reward-once').length,once?1:0);
  assert.equal(value.querySelector('svg').outerHTML,coin);
 };

 await t.test('row content edits the correct reward and only the separate redeem button opens confirmation',()=>{
  const s=funded();
  const coffee=saveReward(s,{name:'咖啡',cost:50});
  const pass=saveReward(s,{name:'购物卡',cost:200});
  reset(s);
  const row=get('.reward-row');
  assert.equal(row.querySelector('.small-icon'),null);
  assert.equal(row.querySelectorAll('button').length,2);
  for(const selector of ['.habit-icon svg','strong','.reward-cost svg','.cost-number','.row-open']){
   get('.reward-row '+selector).dispatchEvent(new window.MouseEvent('click',{bubbles:true}));
   assert.equal(get('#reward-form').dataset.id,coffee.id);
   assert.equal(document.querySelector('[data-action="confirm-redeem"]'),null);
   act('close');
  }
  get('.reward-row .sub').click();
  assert.equal(get('#reward-form').dataset.id,pass.id);
  act('close');
  get('.reward-row > [data-action="redeem"]').click();
  assert.equal(document.querySelector('#reward-form'),null);
  get('[data-action="confirm-redeem"]');
  act('close');
  assert.deepEqual(state(),s);
 });

 await t.test('costs stay below the reward name and separate from the redeem action or shortfall',()=>{
  const s=funded();
  saveReward(s,{name:'冰淇淋',cost:5});
  saveReward(s,{name:'蛋糕',cost:100,oneTime:true});
  saveReward(s,{name:'假日户外装备购物卡',cost:1500});
  reset(s);
  const shop=get('.reward-list');
  assert.equal(shop.querySelectorAll('.copy > strong + .reward-meta > .reward-cost').length,3);
  assert.deepEqual([...shop.querySelectorAll('.cost-number')].map(el=>el.textContent),['5','100','1,500']);
  assert.equal(shop.querySelectorAll('.reward-cost svg').length,3);
  assert.equal(shop.querySelectorAll('.reward-meta > .reward-once').length,1);
  assert.equal(shop.querySelectorAll('[data-action="redeem"]').length,2);
  assert.equal(get('.reward-short').textContent,'还差 1,400 分');
  assert.equal(get('.reward-short').closest('.reward-row').querySelector('[data-action="redeem"]'),null);
  act('redeem');act('confirm-redeem');
  assert.equal(get('.reward-short').textContent,'还差 5 分');
  assert.equal(get('.reward-short').closest('.reward-row').querySelector('.reward-meta .cost-number').textContent,'100');
  act('reward-history');
  assert.equal(get('.redemption > .reward-cost .cost-number').textContent,'5');
  assert.equal(get('.redemption .reward-cost svg').outerHTML,coin);
 });

 await t.test('default stays available, each confirmation spends exactly once, and history keeps the price',()=>{
  reset(funded());act('edit-reward');
  assert.equal(mode(),'repeat');
  assert.equal(get('#cost').hasAttribute('aria-describedby'),false);
  const art=get('[name="redemptionMode"]:checked+span svg').outerHTML;
  save('购物卡',40);
  assert.equal(state().rewards[0].oneTime,false);
  price(40,'可重复兑换');
  act('redeem');assert.match(get('#dialog').textContent,/可重复兑换/);assert.match(get('#dialog').textContent,/兑换后余额 60 分/);
  assert.equal(get('.reward-note svg').outerHTML,art);act('close');
  assert.equal(balance(state()),100);
  act('redeem');
  const confirm=get('[data-action="confirm-redeem"]');
  confirm.click();confirm.click();
  assert.equal(state().redemptions.length,1);
  assert.equal(balance(state()),60);
  assert.ok(get('.habit-row [data-action="redeem"]'));
  edit();
  assert.equal(document.querySelector('[name="redemptionMode"]'),null);
  const note=get('.reward-terms .reward-mode-note');
  assert.equal(get('#cost').getAttribute('aria-describedby'),note.id);
  assert.deepEqual([...note.querySelectorAll('span')].map(line=>line.textContent),['可重复兑换','修改不影响历史记录']);
  assert.equal(document.querySelector('[data-action="delete-reward"]'),null);
  save('新购物卡',50);
  act('redeem');act('confirm-redeem');
  assert.equal(balance(state()),10);
  assert.equal(get('.wallet-summary strong').textContent,'10分');
  assert.match(get('.habit-row').textContent,/还差 40 分/);
  assert.equal(document.querySelector('main [data-action="redeem"]'),null);
  assert.deepEqual(state().redemptions.map(r=>[r.name,r.cost]),[['购物卡',40],['新购物卡',50]]);
  act('reward-history');
  assert.match(get('.wallet-totals').textContent,/累计获得 100 分 · 已使用 90 分/);
  const rows=document.querySelectorAll('.habit-row');
  assert.equal(rows.length,2);
  assert.ok(rows[0].querySelector('.redemption .reward-cost svg'));
  const stamp=rows[0].querySelector('time[datetime]');
  assert.equal(stamp.dateTime,state().redemptions[1].redeemedAt);
  assert.match(stamp.textContent,/^\d+月\d+日$/);
  assert.doesNotMatch(rows[0].textContent,/−50/);
  assert.match(rows[0].textContent,/新购物卡.*兑换消耗 50 分/s);
  assert.match(rows[1].textContent,/购物卡.*兑换消耗 40 分/s);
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
  reset(funded());act('edit-reward');select('once');
  const art=get('[name="redemptionMode"]:checked+span svg').outerHTML;
  assert.notEqual(art,get('[value="repeat"]+span svg').outerHTML);
  save('耳机',50);
  assert.equal(state().rewards[0].oneTime,true);
  price(50,'仅限一次');
  edit();assert.equal(mode(),'once');act('close');
  act('redeem');assert.match(get('#dialog').textContent,/仅可兑换一次，兑换后移入兑换记录/);
  assert.equal(get('.reward-note svg').outerHTML,art);act('confirm-redeem');
  assert.equal(document.querySelector('main .habit-row'),null);
  act('reward-history');assert.match(get('.habit-row').textContent,/耳机/);
  act('edit-reward');assert.equal(mode(),'repeat');act('close');
 });

 await t.test('old rewards remain one-time until explicitly switched and old redemptions stay hidden',()=>{
  const s=funded();
  s.rewards.push({id:'pending',name:'电影',cost:20,archived:false},{id:'past',name:'晚饭',cost:10,archived:false});
  redeem(s,'past');reset(s);
  assert.equal(document.querySelectorAll('main .habit-row').length,1);
  assert.equal(get('.habit-row strong').textContent,'电影');
  price(20,'仅限一次');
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
  price(80,'可重复兑换');
  act('redeem');act('confirm-redeem');
  assert.equal(balance(state()),20);
 });
});
