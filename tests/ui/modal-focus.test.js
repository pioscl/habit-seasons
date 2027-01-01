import test from 'node:test';
import assert from 'node:assert/strict';
import {setupDOM} from './dom.js';
import {LOCAL_DATA_KEY} from '../../src/local-data.js';
import {populatedState} from '../fixtures.js';

test('dialogs initially focus their heading, leaving the close button keyboard accessible',async t=>{
 const {document}=setupDOM(t);
 localStorage.setItem(LOCAL_DATA_KEY,JSON.stringify(populatedState()));
 await import('../../src/app.js');
 const dialog=document.querySelector('#dialog');
 const click=selector=>{
  const button=document.querySelector(selector);
  assert.ok(button,selector);
  button.click();
 };
 const action=name=>click('[data-action="'+name+'"]');
 const page=name=>click('.nav [data-page="'+name+'"]');
 function check(title){
  assert.ok(dialog.open);
  const heading=dialog.querySelector('#dialog-title');
  assert.equal(heading.textContent,title);
  assert.equal(heading.tabIndex,-1);
  assert.ok(heading.hasAttribute('autofocus'));
  assert.equal(document.activeElement,heading);
  const close=dialog.querySelector('.modal-head .close');
  assert.equal(close.tabIndex,0);
  assert.equal(close.getAttribute('aria-label'),close.closest('.compact-head')?'取消':'关闭');
  close.focus();
  assert.equal(document.activeElement,close);
 }
 page('goals');action('goal-new');check('新建目标');action('close');
 assert.equal(dialog.open,false);
 page('gift');action('edit-reward');check('新建奖励');action('close');
 page('history');action('activity-new');check('新建事项');action('close');
 page('home');action('add-habit');check('添加习惯');
 // Opening a new form from an already-open dialog must also reset focus.
 action('new-and-start');check('新建习惯');action('close');
 assert.equal(dialog.open,false);
});

test('a backdrop tap dismisses the progress sheet without committing or closing from inside',async t=>{
 const {document,window}=setupDOM(t);
 const {createGoal}=await import('../../src/goal-model.js');
 const s=populatedState();
 createGoal(s,{title:'阅读',targetValue:18,unit:'讲',completionPoints:100});
 localStorage.setItem(LOCAL_DATA_KEY,JSON.stringify(s));
 await import('../../src/app.js?backdrop');
 const get=selector=>{const el=document.querySelector(selector);assert.ok(el,selector);return el};
 const dialog=get('#dialog');
 get('.nav [data-page=goals]').click();
 const open=()=>get('.goal-add-progress').click();
 const event=(type,target,x,y,button=0)=>target.dispatchEvent(new window.MouseEvent(type,{bubbles:true,cancelable:true,clientX:x,clientY:y,button}));
 const tap=(target,x,y,button=0)=>{
  event('pointerdown',target,x,y,button);
  event('pointerup',target,x,y,button);
  event('click',target,x,y,button);
 };
 const before=localStorage.getItem(LOCAL_DATA_KEY);
 t.mock.method(dialog,'getBoundingClientRect',()=>({left:0,right:400,top:500,bottom:850}));
 open();
 get('#goal-progress-value').value='3';
 tap(get('.modal-body'),100,620);
 tap(dialog,100,820);
 assert.ok(dialog.open);
 assert.equal(get('#goal-progress-value').value,'3');

 // Starting in the form and releasing over the backdrop is not a tap.
 event('pointerdown',get('.modal-body'),100,620);
 event('click',dialog,100,300);
 assert.ok(dialog.open);
 // Dragging over the backdrop, a canceled touch, or a secondary click must not close.
 event('pointerdown',dialog,100,100);
 event('pointermove',dialog,100,150);
 event('click',dialog,100,100);
 assert.ok(dialog.open);
 event('pointerdown',dialog,100,300);
 event('pointercancel',dialog,100,300);
 event('click',dialog,100,300);
 assert.ok(dialog.open);
 tap(dialog,100,300,2);
 assert.ok(dialog.open);
 tap(dialog,100,300);
 assert.equal(dialog.open,false);
 assert.equal(localStorage.getItem(LOCAL_DATA_KEY),before);
 open();
 assert.equal(get('#goal-progress-value').value,'1');
 // Desktop dialogs also support clicking the backdrop to either side.
 t.mock.method(dialog,'getBoundingClientRect',()=>({left:100,right:500,top:100,bottom:600}));
 tap(dialog,550,300);
 assert.equal(dialog.open,false);
 open();
 get('.modal-head .close').click();
 assert.equal(dialog.open,false);
 assert.equal(localStorage.getItem(LOCAL_DATA_KEY),before);
});
