import test from 'node:test';
import assert from 'node:assert/strict';
import {setupDOM} from './dom.js';
import {populatedState} from '../fixtures.js';
import {initialState,startCycle,parseDate,today,checkIn,finishCycle,validate,uid} from '../../src/model.js';
import {LOCAL_DATA_KEY} from '../../src/local-data.js';
import {nextPeriod} from '../../src/habit-library.js';

async function setup(t,s,key){
 const {document,window}=setupDOM(t);
 localStorage.setItem(LOCAL_DATA_KEY,JSON.stringify(validate(s)));
 await import('../../src/app.js?library-'+key);
 const get=selector=>{const el=document.querySelector(selector);assert.ok(el,selector);return el};
 const action=(name,id,scope='')=>get(scope+' [data-action="'+name+'"]'+(id?'[data-id="'+id+'"]':'')).click();
 const page=name=>get('.nav [data-page="'+name+'"]').click();
 const data=()=>validate(JSON.parse(localStorage.getItem(LOCAL_DATA_KEY)));
 page('templates');
 return {document,window,get,action,page,data};
}

test('one habit row per template, unarchived cycles outrank a disabled template',async t=>{
 t.mock.timers.enable({apis:['Date'],now:parseDate('2026-12-30')});
 const s=populatedState(),[a,b,c]=s.templates;
 const d={...a,id:uid(),name:'早睡'},e={...d,id:uid(),name:'听力',archived:true};
 s.templates.push(d,e);
 for(let i=0;i<2;i++){
  const old=startCycle(s,a.id,today(),today());
  checkIn(s,old.id);finishCycle(s,old.id,'completed');
 }
 const expired=startCycle(s,b.id,today(),today());
 const failed=startCycle(s,c.id,today(),today());finishCycle(s,failed.id,'completed');
 const ended=startCycle(s,d.id,today(),'2027-02-01');checkIn(s,ended.id);finishCycle(s,ended.id,'ended');
 t.mock.timers.setTime(+parseDate('2026-12-31'));
 startCycle(s,a.id,today(),'2027-01-20');a.archived=true;
 startCycle(s,c.id,'2027-01-02','2027-01-07');
 const {document,get,action,data}=await setup(t,s,'groups');
 assert.deepEqual([...document.querySelectorAll('.section-heading h2 button')].map(b=>b.dataset.id),
  ['expired','active','future','ready','inactive']);
 assert.equal(document.querySelectorAll('main .habit-row').length,5);
 assert.equal(get('#rows-inactive').hidden,true);
 assert.equal(get('#rows-inactive .row-open').dataset.id,e.id);
 assert.equal(get('#rows-active .row-open').dataset.id,a.id);
 assert.equal(get('#rows-expired [data-action=detail]').dataset.id,expired.id);
 action('library-filter');
 assert.equal(get('#dialog').open,false);
 assert.equal(document.querySelectorAll('main .habit-row').length,1);
 action('template-history',a.id);
 assert.match(get('#dialog').textContent,/达标 2 期/);
 assert.ok(get('#dialog [data-action=restore-template]'));
 assert.equal(document.querySelector('#dialog [data-action=start]'),null);
 action('close');
 action('history-cycles');
 assert.deepEqual([...document.querySelectorAll('.metrics strong')].map(x=>x.textContent),['2','1','3']);
 for(const [key,count] of [['completed',2],['failed',1],['ended',1],['all',4]]){
  action('period-filter',key);
  assert.equal(document.querySelectorAll('main .history-link').length,count);
 }
 action('period-filter','failed');get('.page-list').scrollTop=55;
 action('detail',failed.id);action('close');
 assert.equal(get('.list-filters [aria-pressed=true]').dataset.id,'failed');
 assert.equal(get('.page-list').scrollTop,55);
 action('templates-active');
 assert.match(get('.filter-button[aria-pressed=true]').textContent,/曾经达标/);
 action('library-filter');
 assert.equal(document.querySelectorAll('main .habit-row').length,5);
 assert.deepEqual(data(),s);
});
test('saving only the template warns about discarded cycle settings and allows returning',async t=>{
 const {get,action,data}=await setup(t,initialState(),'template-confirm');
 action('new-and-start');
 get('#name').value='游泳';get('#cycle-note').value='带泳镜';
 action('save-later');
 assert.match(get('.save-question').textContent,/备注/);
 get('#start-form').requestSubmit();
 assert.equal(data().templates.length,0);
 action('save-back');
 assert.equal(get('#cycle-note').value,'带泳镜');
 action('save-later');action('save-confirm');
 assert.equal(data().templates.length,1);
 assert.equal(data().cycles.length,0);
});

test('same creation form, save for later, re-use default points and edit only future settings',async t=>{
 const {get,action,data,page,window}=await setup(t,initialState(),'new');
 action('new-and-start');
 get('#name').value='游泳';get('#cycle-points').value=17;
 const failure=t.mock.method(window.Storage.prototype,'setItem',()=>{throw Error('quota')});
 action('save-later');failure.mock.restore();
 assert.equal(get('#name').value,'游泳');
 assert.equal(data().templates.length,0);
 action('save-later');
 assert.equal(data().cycles.length,0);
 assert.ok(!get('#rows-ready').hidden);
 action('start',data().templates[0].id);
 assert.equal(get('#cycle-points').value,'17');
 get('#start-form').requestSubmit();
 assert.equal(data().cycles.length,1);
 assert.equal(get('.nav [aria-current]').dataset.page,'home');
 page('templates');action('template-history');action('edit-template');
 get('#name').value='游泳训练';get('#template-form').requestSubmit();
 assert.equal(data().cycles[0].snapshot.name,'游泳');
 assert.equal(data().templates[0].name,'游泳训练');
 action('new-and-start');get('#name').value='步行';get('#start-form').requestSubmit();
 assert.equal(data().cycles.length,2);
 assert.equal(data().templates.length,2);
});
test('archive warns before losing a valid backfill, then offers the same editable weekly rules',async t=>{
 t.mock.timers.enable({apis:['Date'],now:parseDate('2026-12-28')});
 const s=populatedState(),id=s.templates[0].id;
 const old=startCycle(s,id,today(),'2026-12-29',{type:'weekly',times:2},{points:13,weeklyBonusPoints:8,completionThreshold:80,note:'旧备注'});
 checkIn(s,old.id);
 t.mock.timers.setTime(+parseDate('2026-12-30'));
 const {get,action,data,document}=await setup(t,s,'archive');
 action('detail',old.id);action('finish-completed');
 assert.match(get('#dialog').textContent,/未达标.*1 个日期可补卡/s);
 action('review-backfill');
 assert.equal(get('.backfill-section').open,true);
 action('backfill',old.id+'/2026-12-29');action('confirm-backfill');
 action('finish-completed');
 assert.equal(document.querySelector('#dialog [data-action=review-backfill]'),null);
 action('confirm-completed');
 assert.equal(data().cycles[0].status,'completed');
 action('start-again');
 assert.equal(get('#start-form').elements.frequency.value,'weekly');
 assert.equal(get('#weekly-fields').hidden,false);
 assert.equal(get('#start-form').elements.times.value,'2');
 assert.equal(get('#cycle-points').value,'13');
 assert.equal(get('#completion-threshold').value,'80');
 assert.equal(get('#weekly-bonus-points').value,'8');
 assert.equal(get('#weekly-bonus-points').disabled,false);
 assert.equal(get('#cycle-note').value,'');
 assert.equal(get('#end-date').value,'2026-12-31');
 action('use-default');get('#start-form').requestSubmit();
 const next=data().cycles[1];
 assert.equal(next.snapshot.points,10);
 assert.equal(next.weeklyBonusPoints,8);
 assert.deepEqual(next.frequency,old.frequency);
 assert.equal(data().cycles[0].snapshot.points,13);
});
test('calendar presets keep the month count while custom periods keep the number of days',()=>{
 assert.deepEqual(nextPeriod({startDate:'2026-10-01',endDate:'2026-10-31'},'2027-02-01'),{duration:'1',end:'2027-02-28'});
 assert.deepEqual(nextPeriod({startDate:'2026-10-01',endDate:'2026-10-10'},'2027-02-25'),{duration:'custom',end:'2027-03-06'});
});
