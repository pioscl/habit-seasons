import test from 'node:test';
import assert from 'node:assert/strict';
import {setupDOM} from './dom.js';
import {LOCAL_DATA_KEY} from '../../src/local-data.js';
import {validate,parseDate,initialState} from '../../src/model.js';

test('last occurrence in the records page',async t=>{
 t.mock.timers.enable({apis:['Date'],now:parseDate('2026-12-27')});
 const {window,document}=setupDOM(t);
 const old=initialState();
 delete old.activities;
 localStorage.setItem(LOCAL_DATA_KEY,JSON.stringify(old));
 await import('../../src/app.js');
 const get=selector=>{
  const el=document.querySelector(selector);
  assert.ok(el,selector);
  return el;
 };
 const click=selector=>get(selector).click();
 const action=name=>click('[data-action="'+name+'"]');
 const state=()=>validate(JSON.parse(localStorage.getItem(LOCAL_DATA_KEY)));
 const submit=()=>get('[data-activity-form]').requestSubmit();
 const page=name=>click('[data-page="'+name+'"]');
 const dialog=get('#dialog');
 const moveDate=date=>{
  click('.date-trigger');
  click('.date-day[data-date-select="'+date+'"]');
 };

 await t.test('records open directly; creating an item records a chosen past date with an icon',()=>{
  assert.equal(document.querySelectorAll('.nav button').length,5);
  page('history');
  assert.equal(get('h1').textContent,'记录');
  assert.equal(document.querySelector('.section-tabs'),null);
  assert.match(get('main').textContent,/上次是什么时候/);
  action('activity-new');
  get('#activity-name').value='换被套';
  moveDate('2026-12-12');
  click('.activity-art summary');click('[name="icon"][value="bedding"]');
  submit();
  assert.equal(state().activities[0].icon,'bedding');
  assert.equal(get('.activity-since').textContent,'15 天前');
  assert.match(get('.activity-list .row-open').getAttribute('aria-label'),/12月12日/);
  assert.equal(get('.activity-list time').dateTime,'2026-12-12');
  assert.equal(get('.wallet-pill b').textContent,'0');
  page('home');assert.doesNotMatch(get('main').textContent,/换被套/);
  page('history');
 });

 await t.test('one tap logs today; undo requires confirmation and restores the previous date',()=>{
  action('activity-today');
  assert.equal(get('.today-saved').textContent,'今天已记录');
  assert.equal(document.querySelector('.activity-since'),null);
  assert.match(get('#toast').textContent,/距上次 15 天/);
  assert.deepEqual(state().checkins,[]);
  assert.equal(document.querySelector('[data-action="activity-today"]'),null);
  action('activity-undo');click('.modal-actions .secondary');
  assert.equal(state().activities[0].dates.length,2);
  action('activity-undo');action('activity-confirm-delete');
  assert.equal(get('.activity-since').textContent,'15 天前');
 });

 await t.test('backfill, edit and delete rebuild the intervals; future and duplicate dates are blocked',()=>{
  action('activity-detail');action('activity-backfill');
  click('.date-trigger');
  assert.ok(get('[data-date-select="2026-12-27"]').disabled);
  click('[data-date-select="2026-12-03"]');submit();
  assert.match(get('.activity-log').textContent,/间隔 9 天/);
  assert.equal(get('.activity-since').textContent,'15 天前');
  action('activity-change-date');moveDate('2026-12-03');
  assert.ok(get('[form="activity-date-form"][type="submit"]').disabled);
  assert.match(get('#form-error').textContent,/当天已有记录/);
  moveDate('2026-12-23');
  assert.equal(get('[form="activity-date-form"][type="submit"]').disabled,false);
  submit();
  assert.match(get('.activity-log').textContent,/间隔 20 天/);
  assert.equal(get('.activity-since').textContent,'4 天前');
  action('activity-change-date');action('activity-delete-date');action('activity-confirm-delete');
  assert.deepEqual(state().activities[0].dates,['2026-12-03']);
  action('activity-change-date');action('activity-delete-date');action('activity-confirm-delete');
  assert.deepEqual(state().activities[0].dates,[]);
  assert.match(get('.activity-list').textContent,/尚未记录/);
  click('#dialog [data-action="activity-today"]');
  assert.equal(dialog.open,false);
 });

 await t.test('midnight refreshes the list, edits escape text, longest gap comes first',()=>{
  t.mock.timers.setTime(+parseDate('2026-12-28'));
  Object.defineProperty(document,'hidden',{value:false,configurable:true});
  document.dispatchEvent(new window.Event('visibilitychange'));
  assert.equal(get('.activity-since').textContent,'昨天');
  action('activity-detail');action('activity-backfill');
  assert.equal(get('#activity-date').value,'2026-12-26');
  click('.compact-head [data-action="activity-detail"]');
  assert.ok(get('.activity-log'));action('close');
  action('activity-new');get('#activity-name').value='洗鞋子';moveDate('2026-12-05');submit();
  assert.equal(get('.activity-list strong').textContent,'洗鞋子');
  action('activity-detail');assert.ok(get('#detail-options').hidden);action('detail-options');action('activity-edit');
  get('#activity-name').value='<img src=x>';submit();action('close');
  assert.equal(get('.activity-list strong').textContent,'<img src=x>');
  assert.equal(document.querySelector('.activity-list img'),null);
 });

 await t.test('failed storage cannot create a ghost record; backup/restore and clear include activities',async()=>{
  const before=state();
  const failure=t.mock.method(window.Storage.prototype,'setItem',()=>{throw new Error('quota')});
  action('activity-today');failure.mock.restore();
  assert.match(get('#toast').textContent,/保存失败/);
  assert.deepEqual(state(),before);
  let exported;
  t.mock.method(URL,'createObjectURL',blob=>{exported=blob;return 'blob:test'});
  t.mock.method(URL,'revokeObjectURL',()=>{});
  t.mock.method(window.HTMLAnchorElement.prototype,'click',()=>{});
  page('settings');action('export');
  assert.deepEqual(JSON.parse(await exported.text()).activities,before.activities);
  action('clear-data');action('confirm-clear-data');
  assert.equal(localStorage.getItem(LOCAL_DATA_KEY),null);
  page('settings');
  const input=get('#import-file');
  Object.defineProperty(input,'files',{value:[exported]});
  input.dispatchEvent(new window.Event('change',{bubbles:true}));
  await new Promise(resolve=>setImmediate(resolve));
  assert.match(dialog.textContent,/2 个事项/);action('confirm-import');
  assert.deepEqual(state().activities,before.activities);
  page('history');action('activity-detail');action('detail-options');action('activity-delete');
  assert.match(dialog.textContent,/全部 1 次/);
  action('activity-confirm-delete');assert.equal(state().activities.length,1);
 });
});
