import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setupDOM} from './dom.js';
import {populatedState} from '../fixtures.js';
import {LOCAL_DATA_KEY} from '../../src/local-data.js';
import {startCycle,today,saveReward,createActivity} from '../../src/model.js';
import {createGoal} from '../../src/goal-model.js';

test('main tabs keep controls outside the scroll area and restore only the same list',async t=>{
 const {document}=setupDOM(t);
 const s=populatedState();
 startCycle(s,s.templates[0].id,today(),today());
 createGoal(s,{title:'阅读',targetValue:20,unit:'页',completionPoints:1});
 createActivity(s,'换被套');
 saveReward(s,{name:'一杯咖啡',cost:5});
 localStorage.setItem(LOCAL_DATA_KEY,JSON.stringify(s));
 await import('../../src/app.js');

 const get=selector=>{const node=document.querySelector(selector);assert.ok(node,selector);return node};
 const page=name=>get('.nav [data-page="'+name+'"]').click();
 const act=name=>get('[data-action="'+name+'"]').click();
 const list=()=>get('.page-list');
 await t.test('subtabs without a create button retain the action row height',()=>{
  const style=document.createElement('style');
  style.textContent=readFileSync(new URL('../../src/style.css',import.meta.url),'utf8');
  document.head.append(style);
  const minHeight=selector=>document.defaultView.getComputedStyle(get(selector)).minHeight;
  for(const [name,first,...others] of [['templates','templates-active','history-cycles']]){
   page(name);
   const actionHeight=minHeight('.page-head .page-action');
   assert.ok(parseFloat(actionHeight)>0);
   for(const tab of others){
    act(tab);
    assert.equal(document.querySelector('.page-head .page-action'),null);
    assert.equal(minHeight('.list-header .page-head'),actionHeight,tab);
   }
   act(first);
   get('.page-head .page-action');
  }
  style.remove();
 });
 for(const [name,row] of [['home','.habit-row'],['templates','.habit-row'],['goals','.goal-line'],['history','.activity-list'],['gift','.habit-row']]){
  page(name);
  get('.list-header .page-head');
  if(name==='history')assert.equal(document.querySelector('.section-tabs'),null);
  else get('.list-header '+(name==='home'?'.week-strip':'.section-tabs'));
  get('.page-list '+row);
  assert.equal(list().scrollTop,0);
  list().dispatchEvent(new document.defaultView.KeyboardEvent('keydown',{key:'Tab'}));
  assert.ok(document.body.classList.contains('keyboard-nav'));
  list().dispatchEvent(new document.defaultView.Event('pointerdown'));
  assert.ok(!document.body.classList.contains('keyboard-nav'));
  list().scrollTop=120;
  if(name==='home'){
   get('.list-header .list-tools');
   act('check');
   assert.equal(list().scrollTop,120);
  }
 }
 get('.list-header .wallet-summary');
 act('redeem');act('confirm-redeem');
 assert.equal(list().scrollTop,120);
 act('reward-history');
 assert.equal(list().scrollTop,0);
 assert.match(list().textContent,/一杯咖啡/);
 list().scrollTop=100;
 act('reward-shop');
 assert.equal(list().scrollTop,0);
 list().scrollTop=60;
 page('gift');
 assert.equal(list().scrollTop,0);
 get('.topbar-settings').click();
 assert.equal(document.querySelector('.list-page, .page-list'),null);
});
