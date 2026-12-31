import test from 'node:test';
import assert from 'node:assert/strict';
import {setupDOM} from './dom.js';
import {LOCAL_DATA_KEY,HABIT_VIEW_KEY} from '../../src/local-data.js';
import {initialState,parseDate,startCycle,checkIn,uid,validate} from '../../src/model.js';
import {createGoal,addGoalProgress} from '../../src/goal-model.js';
import {populatedState} from '../fixtures.js';

test('polished overview keeps actions and dates accurate',async t=>{
 t.mock.timers.enable({apis:['Date'],now:parseDate('2026-12-31')});
 const {document,window}=setupDOM(t);
 const s=populatedState();
 const [a,b,c]=s.templates.map((template,i)=>startCycle(s,template.id,'2026-12-31',['2027-01-02','2027-01-20','2026-12-31'][i]));
 checkIn(s,a.id);
 const goal=(title,deadline)=>{
  const g=createGoal(s,{title,targetValue:24,unit:'本',completionPoints:100,deadline,milestones:[{value:12,points:20}]});
  addGoalProgress(s,g.id,11);
  return g;
 };
 const far=goal('读书','2027-03-16'),soon=goal('近期阅读','2027-01-03'),past=goal('过期阅读','2026-12-30');
 localStorage.setItem(LOCAL_DATA_KEY,JSON.stringify(validate(s)));
 localStorage.setItem(HABIT_VIEW_KEY,'quick');
 await import('../../src/app.js');
 const get=q=>{const el=document.querySelector(q);assert.ok(el,q);return el};
 const page=name=>get('.nav [data-page="'+name+'"]').click();
 const control=(name,id)=>get('[data-action="'+name+'"]'+(id?'[data-id="'+id+'"]':''));
 const steps=()=>[...document.querySelectorAll('.mini-progress .step')].map(el=>el.classList.contains('filled'));
 assert.equal(get('.tally').textContent,'1 / 3');
 assert.deepEqual(steps(),[true,false,false]);
 assert.equal(get('#today-done').open,false);
 control('check',b.id).click();assert.deepEqual(steps(),[true,true,false]);
 control('check',c.id).click();
 assert.match(get('.required-complete').textContent,/必做已完成 3 \/ 3/);
 assert.equal(get('.required .check[data-id="'+c.id+'"]').dataset.action,'undo');
 assert.equal(get('#today-done').open,false);
 page('home');
 assert.equal(document.querySelectorAll('#today-done .check').length,3);
 assert.equal(get('#today-done').open,false);
 get('#today-done summary').click();control('undo',c.id).click();control('confirm-undo').click();
 assert.deepEqual(steps(),[true,true,false]);
 assert.equal(get('.required .check').dataset.id,c.id);
 page('templates');
 const entry=id=>get('.cycle-link[data-id="'+id+'"]');
 assert.match(entry(a.id).textContent,/2 天后到期/);
 assert.ok(entry(a.id).classList.contains('due-soon'));
 assert.match(entry(b.id).textContent,/1月20日到期/);
 assert.ok(!entry(b.id).classList.contains('due-soon'));
 assert.match(entry(c.id).textContent,/今天到期/);
 entry(a.id).click();assert.match(get('#dialog-title').textContent,new RegExp(s.templates[0].name));
 control('close').click();
 page('goals');
 const row=id=>get('.goal-line [data-action=goal-detail][data-id="'+id+'"]').closest('.goal-line');
 assert.match(row(far.id).querySelector('.goal-meta').textContent,/距下个里程碑 1 本/);
 assert.equal(row(far.id).querySelector('.goal-deadline'),null);
 assert.match(row(soon.id).querySelector('.goal-deadline.due-soon').textContent,/还剩 3 天/);
 assert.equal(row(soon.id).querySelector('.milestone-hint'),null);
 assert.match(row(past.id).querySelector('.goal-deadline.overdue').textContent,/已超期 1 天/);
 row(far.id).querySelector('[data-action=goal-detail]').click();
 assert.match(get('#dialog').textContent,/2027\.03\.16/);
 control('close').click();

 // Keep the large and empty lists compact without losing their counts.
 const many=initialState();
 for(let i=0;i<9;i++){
  const template={...s.templates[0],id:uid(),name:'习惯 '+i};
  many.templates.push(template);
  startCycle(many,template.id,'2026-12-31','2027-01-02');
 }
 const sync=data=>{
  const raw=JSON.stringify(validate(data));
  localStorage.setItem(LOCAL_DATA_KEY,raw);
  window.dispatchEvent(new window.StorageEvent('storage',{key:LOCAL_DATA_KEY,newValue:raw}));
  page('home');
 };
 sync(many);
 assert.equal(get('.tally').textContent,'0 / 9');
 assert.equal(document.querySelectorAll('.mini-progress .step').length,0);
 assert.equal(get('.mini-progress i').style.width,'0%');
});
