import test from 'node:test';
import assert from 'node:assert/strict';
import {setupDOM} from './dom.js';
import {populatedState} from '../fixtures.js';
import {HABIT_ICONS,initialState,parseDate,startCycle,validate} from '../../src/model.js';
import {LOCAL_DATA_KEY,HABIT_VIEW_KEY} from '../../src/local-data.js';

test('today list and quick actions',async t=>{
 t.mock.timers.enable({apis:['Date'],now:parseDate('2026-12-21')});
 const {window,document}=setupDOM(t);
 await import('../../src/app.js');

 const get=selector=>{
  const node=document.querySelector(selector);
  assert.ok(node,'Missing '+selector);
  return node;
 };
 const click=selector=>get(selector).click();
 const action=(name,id)=>click('[data-action="'+name+'"]'+(id?'[data-id="'+id+'"]':''));
 const state=()=>validate(JSON.parse(localStorage.getItem(LOCAL_DATA_KEY)));
 const reset=data=>{
  const raw=JSON.stringify(data);
  localStorage.setItem(LOCAL_DATA_KEY,raw);
  window.dispatchEvent(new window.StorageEvent('storage',{key:LOCAL_DATA_KEY,newValue:raw}));
  click('[data-page="home"]');
 };

 await t.test('create a template and first cycle together, even after a failed save',()=>{
  assert.deepEqual(state(),initialState());
  action('add-habit');
  get('#name').value='晚饭后散步';
  click('[name="duration"][value="1"]');
  click('[name="frequency"][value="weekly"]');
  click('[name="times"][value="2"]');
  click('#start-form details summary');
  assert.equal(document.querySelectorAll('.icon-picker .pictogram').length,Object.keys(HABIT_ICONS).length);
  action('icon-category','1');
  click('.icon-picker:not([hidden]) input[value="walk"]');
  get('#cycle-note').value='带钥匙';
  const failure=t.mock.method(window.Storage.prototype,'setItem',()=>{throw new Error('quota')});
  get('#start-form').requestSubmit();
  failure.mock.restore();
  assert.match(get('#form-error').textContent,/保存失败/);
  assert.deepEqual(state(),initialState());
  get('#start-form').requestSubmit();
  const saved=state();
  assert.equal(saved.revision,1);
  assert.equal(saved.templates.length,1);
  assert.equal(saved.cycles.length,1);
  const cycle=saved.cycles[0];
  assert.equal(cycle.templateId,saved.templates[0].id);
  assert.equal(cycle.snapshot.icon,'walk');
  assert.equal(cycle.note,'带钥匙');
  assert.equal(cycle.endDate,'2027-01-20');
  assert.deepEqual(cycle.frequency,{type:'weekly',times:2});
  assert.match(get('.optional').textContent,/晚饭后散步/);
  action('check',cycle.id);
  assert.equal(get('.wallet-pill b').textContent,'10');
  action('undo',cycle.id);
  action('confirm-undo');
  assert.equal(state().checkins.length,0);
 });

 await t.test('reuse a template without offering one that already has an active cycle',()=>{
  const s=populatedState();
  startCycle(s,s.templates[0].id,'2026-12-21','2026-12-30');
  reset(s);
  action('add-habit');
  assert.equal(document.querySelectorAll('#dialog [data-action="start"]').length,2);
  assert.equal(document.querySelector('#dialog [data-id="'+s.templates[0].id+'"]'),null);
  action('start',s.templates[1].id);
  get('#start-form').requestSubmit();
  assert.deepEqual(state().templates,s.templates);
  assert.equal(state().cycles[1].snapshot.points,20);
  assert.equal(state().cycles[1].templateId,s.templates[1].id);
 });

 await t.test('a saved template can start on Monday earlier this week',()=>{
  t.mock.timers.setTime(+parseDate('2026-12-23'));
  const s=populatedState();
  reset(s);
  action('add-habit');
  action('start',s.templates[0].id);
  assert.equal(get('#start-date').value,'2026-12-23');
  click('#start-date-trigger');
  assert.ok(get('#start-date-calendar [data-date-select="2026-12-20"]').disabled);
  click('#start-date-calendar [data-date-select="2026-12-21"]');
  assert.equal(get('#start-date').value,'2026-12-21');
  assert.equal(get('#end-date').value,'2027-04-20');
  assert.equal(get('#end-date').min,'2026-12-23');
  get('#start-form').requestSubmit();
  assert.equal(state().cycles[0].startDate,'2026-12-21');
  assert.equal(state().checkins.length,0);
  t.mock.timers.setTime(+parseDate('2026-12-21'));
 });

 await t.test('the week strip previews future plans and only saves confirmed backfills',()=>{
  const s=populatedState();
  const cycle=startCycle(s,s.templates[0].id,'2026-12-21','2026-12-30');
  startCycle(s,s.templates[1].id,'2026-12-21','2026-12-30',{type:'weekdays',days:[4]});
  t.mock.timers.setTime(+parseDate('2026-12-23'));
  reset(s);
  assert.equal(document.querySelectorAll('.week-strip button').length,7);
  action('select-day','2026-12-24');
  assert.equal(document.querySelectorAll('.other-day li').length,2);
  assert.equal(document.querySelector('.other-day button'),null);
  action('select-day','2026-12-22');
  assert.equal(document.querySelectorAll('.other-day li').length,1);
  action('backfill',cycle.id+'/2026-12-22');
  action('close');
  assert.deepEqual(state(),s);
  action('backfill',cycle.id+'/2026-12-22');
  action('confirm-backfill');
  assert.equal(get('#dialog').open,false);
  assert.equal(get('.week-strip [aria-pressed="true"]').dataset.id,'2026-12-22');
  assert.equal(document.querySelector('.other-day button'),null);
  assert.equal(state().checkins.length,1);
  assert.equal(state().checkins[0].date,'2026-12-22');
  click('.page-head [data-action="select-day"]');
  assert.equal(get('.week-strip [aria-pressed="true"]').getAttribute('aria-current'),'date');
  assert.match(get('.tally').textContent,/0 \/ 1/);
  action('check',cycle.id);
  assert.match(get('.tally').textContent,/1 \/ 1/);
  assert.equal(get('.wallet-pill b').textContent,'20');
  action('habit-view','detail');
  assert.equal(localStorage.getItem(HABIT_VIEW_KEY),'detail');
  assert.ok(get('.row-detail [role="progressbar"]'));
 });

 await t.test('recording goal progress from the list updates the wallet and redemption history',()=>{
  reset(initialState());
  click('[data-page="goals"]');
  action('goal-new');
  get('#goal-title').value='阅读';
  get('#goal-target').value='50';
  get('#goal-unit').value='页';
  get('#goal-create-form').requestSubmit();
  action('close');
  click('.goal-line [data-action="goal-progress"]');
  get('#goal-progress-value').value='50';
  get('#goal-progress-form').requestSubmit();
  action('close');
  assert.equal(state().goals[0].status,'completed');
  assert.equal(get('.wallet-pill b').textContent,'100');
  click('.wallet-pill');
  action('edit-reward');
  get('#name').value='看电影';
  get('#cost').value='60';
  get('#reward-form').requestSubmit();
  action('redeem');
  assert.equal(state().redemptions.length,0);
  action('confirm-redeem');
  assert.equal(get('.wallet-pill b').textContent,'40');
  action('reward-history');
  assert.match(get('.habit-list').textContent,/看电影/);
  assert.equal(state().redemptions.length,1);
 });
});
