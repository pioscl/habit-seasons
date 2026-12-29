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
