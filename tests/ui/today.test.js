import test from 'node:test';
import assert from 'node:assert/strict';
import {setupDOM} from './dom.js';
import {populatedState} from '../fixtures.js';
import {HABIT_ICONS,initialState,parseDate,startCycle,checkIn,redeem,validate} from '../../src/model.js';
import {createGoal,addGoalProgress} from '../../src/goal-model.js';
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
 const sync=data=>{
  const raw=JSON.stringify(data);
  localStorage.setItem(LOCAL_DATA_KEY,raw);
  window.dispatchEvent(new window.StorageEvent('storage',{key:LOCAL_DATA_KEY,newValue:raw}));
 };
 const reset=data=>{
  sync(data);
  click('[data-page="home"]');
 };

 await t.test('create a template and first cycle together, even after a failed save',()=>{
  assert.deepEqual(state(),initialState());
  action('add-habit');
  get('#name').value='晚饭后散步';
  assert.equal(document.querySelectorAll('#start-form details[open]').length,0);
  assert.match(get('[data-period]').textContent,/今天起，4 个月/);
  assert.match(get('[data-rules]').textContent,/每次 10 分 · 达标率 90%/);
  assert.equal(get('.start-submit button').textContent,'创建并开始');
  click('.period-settings summary');
  click('[name="duration"][value="1"]');
  assert.match(get('#cycle-plan-preview').textContent,/共 31 次，完成 28 次达标/);
  click('[name="frequency"][value="weekly"]');
  click('[name="times"][value="2"]');
  click('#start-form details:last-of-type summary');
  click('.pick-art');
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

 await t.test('checking a weekly target preserves row order, keyboard focus and the subject of the second tap',()=>{
  const data=populatedState();
  const [a,b]=data.templates.slice(0,2).map(t=>startCycle(data,t.id,'2026-12-23','2027-01-30',{type:'weekly',times:1},{weeklyBonusPoints:25}));
  localStorage.setItem(HABIT_VIEW_KEY,'quick');
  reset(data);
  const controls=()=>[...document.querySelectorAll('.optional .check')];
  controls()[0].click();
  assert.deepEqual(controls().map(c=>c.dataset.id),[a.id,b.id]);
  assert.equal(document.activeElement,controls()[0]);
  assert.match(get('#toast').textContent,/轻断食.*35 分.*周达标奖励 25 分/);
  controls()[0].click();
  assert.match(get('#dialog').textContent,/轻断食.*扣回 35 分/);
  assert.deepEqual(state().checkins.map(c=>c.cycleId),[a.id]);
  action('confirm-undo');
  assert.equal(document.activeElement,controls()[0]);
  assert.equal(state().checkins.length,0);
 });

 await t.test('undo explains a shortfall including the weekly bonus before confirmation',()=>{
  const data=populatedState();
  const c=startCycle(data,data.templates[0].id,'2026-12-23','2026-12-23',{type:'daily'},{weeklyBonusPoints:25});
  checkIn(data,c.id);
  data.rewards[0].cost=20;
  redeem(data,data.rewards[0].id);
  reset(data);
  assert.match(get('.tally').textContent,/1 \/ 1/);
  action('undo',c.id);
  assert.equal(get('[data-action=confirm-undo]').disabled,true);
  assert.match(get('#dialog').textContent,/扣回 35 分.*余额 15 分.*还差 20 分/);
  action('close');
  assert.deepEqual(state(),data);
 });

 await t.test('a completed expired cycle can be archived and restarted without hunting through history',()=>{
  const data=populatedState();
  t.mock.timers.setTime(+parseDate('2026-12-22'));
  const c=startCycle(data,data.templates[0].id,'2026-12-22','2026-12-22');
  checkIn(data,c.id);
  t.mock.timers.setTime(+parseDate('2026-12-23'));
  reset(data);
  assert.match(get('.expired').textContent,/去归档/);
  action('detail',c.id);
  action('finish-completed');
  assert.equal(state().cycles[0].status,'active');
  action('confirm-completed');
  assert.equal(state().cycles[0].status,'completed');
  assert.ok(get('#dialog').open);
  action('start-again');
  assert.equal(get('#start-form').dataset.id,c.templateId);
  action('close');
  click('[data-page=templates]');action('history-cycles');
  assert.match(get('.history-link').textContent,/2026\.12\.22 – 2026\.12\.22.*2026\.12\.23 归档/);
 });

 await t.test('a separate tab checking in preserves a new draft and a manually adjusted reward',()=>{
  const data=populatedState();
  const c=startCycle(data,data.templates[0].id,'2026-12-23','2027-12-22');
  reset(data);
  action('add-habit');action('new-and-start');
  const field=get('#name');
  field.value='读书';
  get('#cycle-points').value=32;
  get('#cycle-points').dispatchEvent(new window.Event('input',{bubbles:true}));
  click('[name=difficulty][value=hard]');
  field.focus();
  checkIn(data,c.id);
  sync(data);
  assert.equal(document.activeElement,field);
  assert.equal(field.value,'读书');
  assert.match(get('[data-rules]').textContent,/32 分/);
  get('#start-form').requestSubmit();
  assert.equal(state().checkins[0].cycleId,c.id);
  assert.equal(state().cycles[1].snapshot.points,32);
  action('detail',c.id);
  assert.match(get('.period-summary').textContent,/截至今天\s*1 \/ 1 次.*跟上计划/);
  assert.match(get('.full-period').textContent,/1 \/ 365 次 · 0.3%/);
  action('close');
 });

 await t.test('a changed source keeps the draft readable but cannot be overwritten, even before the storage event',()=>{
  const data=populatedState();
  reset(data);action('add-habit');action('start',data.templates[0].id);
  const form=get('#start-form'),note=get('#cycle-note');
  note.value='睡前 15 分钟';
  data.templates[0].name='另一页修改的习惯';
  localStorage.setItem(LOCAL_DATA_KEY,JSON.stringify(data));
  form.requestSubmit();
  assert.equal(get('.start-submit button').disabled,true);
  sync(data);
  assert.equal(get('#cycle-note'),note);
  assert.equal(note.value,'睡前 15 分钟');
  assert.match(get('.sync-note').textContent,/另一页已修改/);
  form.requestSubmit();
  assert.deepEqual(state(),data);
  action('close');
 });

 await t.test('next milestone uses exact quantities, advances on the deadline and discloses expired rewards',()=>{
  const data=initialState();
  const goal=createGoal(data,{title:'跑步',targetValue:10,unit:'公里',completionPoints:100,deadline:'2027-01-31',
   milestones:[{value:1,points:30,deadline:'2026-12-22'},{value:0.3,points:15,deadline:'2026-12-23'}]});
  addGoalProgress(data,goal.id,0.1);
  reset(data);click('[data-page=goals]');action('goal-detail');
  assert.equal(get('#detail-options').hidden,true);
  assert.equal(get('.goal-detail .sheet-fold').closest('[hidden]'),null);
  assert.match(get('.detail-caption').textContent,/2027.01.31/);
  assert.match(get('.next-milestone').textContent,/0.3 公里.*\+15 分\s*还差 0.2 公里/);
  click('#dialog [data-action=goal-progress]');
  get('#goal-progress-value').value='0.2';
  get('#goal-progress-form').requestSubmit();
  assert.match(get('.dialog-status').textContent,/达成 1 个里程碑.*\+15 分/);
  assert.match(get('.next-milestone').textContent,/1 公里.*已逾期.*无奖励/);
  assert.doesNotMatch(get('.next-milestone').textContent,/30 分/);
  click('#dialog [data-action=goal-progress]');
  get('#goal-progress-value').value='0.7';
  get('#goal-progress-form').requestSubmit();
  assert.match(get('.dialog-status').textContent,/逾期未发奖/);
  assert.equal(get('.wallet-pill b').textContent,'15');
  assert.equal(document.querySelector('.next-milestone'),null);
  action('close');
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
