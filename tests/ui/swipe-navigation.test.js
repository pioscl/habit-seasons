import test from 'node:test';
import assert from 'node:assert/strict';
import {setupDOM} from './dom.js';
import {populatedState} from '../fixtures.js';
import {LOCAL_DATA_KEY} from '../../src/local-data.js';
import {parseDate,startCycle,createActivity} from '../../src/model.js';

test('touch navigation uses the existing date and subtab controls',async t=>{
 t.mock.timers.enable({apis:['Date'],now:parseDate('2026-12-30')});
 const {window,document}=setupDOM(t);
 window.innerWidth=390;
 const state=populatedState();
 startCycle(state,state.templates[0].id,'2026-12-28','2027-01-08');
 createActivity(state,'换被套','2026-12-27');
 const raw=JSON.stringify(state);
 localStorage.setItem(LOCAL_DATA_KEY,raw);
 await import('../../src/app.js');
 const get=q=>{const el=document.querySelector(q);assert.ok(el,q);return el};
 const page=name=>get('.nav [data-page="'+name+'"]').click();
 const active=()=>get('.section-tabs .selected').textContent;
 const date=()=>get('.week-strip [aria-pressed="true"]').dataset.id;
 const point=(clientX,clientY=300,identifier=1)=>({clientX,clientY,identifier});
 function touch(el,type,...points){
  const touches=type==='touchend'||type==='touchcancel'?[]:points;
  const event=new window.TouchEvent(type,{touches,changedTouches:points,bubbles:true,cancelable:true});
  el.dispatchEvent(event);
  return event.defaultPrevented;
 }
 function swipe(selector,dx,dy=0,x=195){
  const el=get(selector);
  touch(el,'touchstart',point(x));
  assert.equal(touch(el,'touchmove',point(x+dx,300+dy)),false);
  return touch(el,'touchend',point(x+dx,300+dy));
 }

 await t.test('one day per swipe, within the current week even across New Year',()=>{
  assert.equal(swipe('[data-action="check"]',-110),true);
  assert.equal(date(),'2026-12-31');
  assert.equal(document.querySelector('.other-day button'),null);
  swipe('.week-strip b',-100);
  assert.equal(date(),'2027-01-01');
  swipe('.page-list',120);
  assert.equal(date(),'2026-12-31');
  get('.page-head [data-action="select-day"]').click();
  swipe('.list-header',90);
  assert.equal(date(),'2026-12-29');
  swipe('[data-action="backfill"]',90);
  assert.equal(date(),'2026-12-28');
  assert.equal(swipe('.page-list',90),true);
  assert.equal(date(),'2026-12-28');
  get('.week-strip button:last-child').click();
  swipe('.page-list',-100);
  assert.equal(date(),'2027-01-03');
  assert.equal(get('#dialog').open,false);
  assert.equal(localStorage.getItem(LOCAL_DATA_KEY),raw);
 });

 await t.test('the three subtab groups respect order and stop at both ends',()=>{
  for(const [name,...tabs] of [['templates','习惯库','往期'],['goals','当前','历史'],['gift','待兑换','兑换记录']]){
   page(name);
   assert.equal(active(),tabs[0]);
   for(const next of tabs.slice(1)){
    get('.page-list').scrollTop=80;
    swipe('.page-list',-100,14);
    assert.equal(active(),next);
    assert.equal(get('.page-list').scrollTop,0);
   }
   swipe('.section-tabs .selected',-110);
   assert.equal(active(),tabs.at(-1));
   for(const previous of tabs.slice(0,-1).reverse()){
    swipe('.section-tabs',100);
    assert.equal(active(),previous);
   }
   swipe('.page-list',100);
   assert.equal(active(),tabs[0]);
   assert.equal(get('.nav [aria-current]').dataset.page,name);
  }
 });

 await t.test('normal taps, vertical scrolling, edge gestures and dialogs remain independent',()=>{
  page('gift');
  assert.equal(swipe('.reward-row .row-open',-110),true);
  assert.equal(active(),'兑换记录');
  assert.equal(get('#dialog').open,false);
  page('history');
  for(const [dx,dy,x] of [[0,0],[28,0],[-85,70],[-40,130],[-120,0,380]]){
   assert.equal(swipe('.page-list',dx,dy,x),false);
  }
  assert.equal(swipe('.nav button',-130),false);
  assert.equal(document.querySelector('.section-tabs'),null);
  get('.activity-list .row-open').click();
  assert.ok(get('#dialog').open);
  assert.equal(swipe('.modal-body',-120),false);
  assert.equal(swipe('.page-list',-120),false);
  get('#dialog .close').click();
  assert.equal(document.querySelector('.section-tabs'),null);
  assert.equal(swipe('.activity-list',-120),false);
  assert.match(get('main').textContent,/换被套/);
  assert.equal(localStorage.getItem(LOCAL_DATA_KEY),raw);
 });

 await t.test('cancelled gestures, multiple fingers and vertical starts never switch tabs',()=>{
  page('templates');
  const list=get('.page-list');
  for(const [event,...points] of [['touchcancel',point(195)],['touchstart',point(195),point(100,300,2)],['touchmove',point(193,324)]]){
   touch(list,'touchstart',point(195));
   touch(list,event,...points);
   assert.equal(touch(list,'touchend',point(80)),false);
   assert.equal(active(),'习惯库');
  }
  touch(list,'touchstart',point(195));
  assert.equal(touch(list,'touchend',point(80,300,2)),false);
  get('.topbar-settings').click();
  assert.equal(swipe('.main',-120),false);
  assert.ok(get('.topbar-settings[aria-current]'));
 });

 await t.test('swiping picker grids and category buttons only changes the visible icons',()=>{
  for(const [name,open,picker] of [
   ['home','add-habit','.pick-art'],['goals','goal-new','.pick-art'],
   ['gift','edit-reward','.pick-art'],['history','activity-new','.activity-art summary']
  ]){
   page(name);
   get('main [data-action="'+open+'"]').click();
   if(name==='home')get('[data-action="new-and-start"]').click();
   get(picker).click();
   const group=()=>get('.icon-categories [aria-pressed=true]').dataset.id;
   const value=()=>get('[name=icon]:checked').value;
   const original=value(),main=get('main').innerHTML;
   const grid='.icon-picker:not([hidden]) label span svg';
   get('.icon-categories button').click();
   assert.equal(swipe(grid,100),true);
   assert.equal(group(),'0');
   assert.equal(swipe(grid,-98,8),true);
   assert.equal(group(),'1');
   assert.equal(get('.icon-picker:not([hidden])').dataset.iconGroup,'1');
   assert.equal(swipe(grid,-10,120),false);
   assert.equal(swipe(grid,-100,3,20),false);
   assert.equal(group(),'1');
   assert.equal(swipe('.icon-categories [aria-pressed=true]',95),true);
   assert.equal(group(),'0');
   get('.icon-categories button:last-child').click();
   const last=group();
   assert.ok(swipe(grid,-110));
   assert.equal(group(),last);
   assert.equal(value(),original);
   assert.equal(get('main').innerHTML,main);
   assert.equal(get('#dialog').open,true);
   get('#dialog .close').click();
  }
  assert.equal(localStorage.getItem(LOCAL_DATA_KEY),raw);
 });
});
