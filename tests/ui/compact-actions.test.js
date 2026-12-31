import test from 'node:test';
import assert from 'node:assert/strict';
import {setupDOM} from './dom.js';
import {populatedState} from '../fixtures.js';
import {LOCAL_DATA_KEY} from '../../src/local-data.js';
import {startCycle,parseDate,today,shiftDate,createActivity,saveActivityDate} from '../../src/model.js';

test('compact actions preserve same-day check-in, archiving and template access',async t=>{
 t.mock.timers.enable({apis:['Date'],now:parseDate('2026-12-30')});
 const {document}=setupDOM(t),state=populatedState(),template=state.templates[0];
 startCycle(state,template.id,today(),today());
 const item=createActivity(state,'换被套',today());
 for(const offset of [-7,-14,-21])saveActivityDate(state,item.id,shiftDate(today(),offset));
 localStorage.setItem(LOCAL_DATA_KEY,JSON.stringify(state));
 await import('../../src/app.js');
 const get=q=>{const el=document.querySelector(q);assert.ok(el,q);return el};
 const act=(name,scope='#dialog')=>get(scope+' [data-action="'+name+'"]').click();
 const saved=()=>JSON.parse(localStorage.getItem(LOCAL_DATA_KEY));

 await t.test('daily actions stay outside the collapsed management panel',()=>{
  act('detail','main');
  assert.ok(get('#detail-options').hidden);
  assert.equal(get('.record-calendar').open,false);
  assert.ok(!get('.period-action [data-action=record-check]').closest('[hidden]'));
  act('record-check');
  assert.equal(saved().checkins.length,1);
  assert.ok(get('#detail-options').hidden);
  act('detail-options');
  assert.ok(!get('#detail-options').hidden);
  act('finish-completed');
  assert.equal(saved().cycles[0].status,'active');
  act('confirm-completed');
  assert.equal(saved().cycles[0].status,'completed');
 });

 await t.test('template actions remain available from each period history and on unused templates',()=>{
  get('.nav [data-page=templates]').click();
  assert.equal(get('.habit-row').querySelectorAll('button').length,2);
  act('template-history','main');
  act('edit-template');
  assert.equal(get('#template-form .extra').open,false);
  get('#template-form .extra summary').click();act('archive-template');
  assert.ok(saved().templates[0].archived);
  get('#toggle-inactive').click();act('restore-template','#rows-inactive');
  assert.equal(saved().templates[0].archived,false);
  act('templates-active','main');
  get('[data-action=template-history][data-id="'+state.templates[1].id+'"]').click();act('edit-template');
  assert.equal(get('#template-form').dataset.id,state.templates[1].id);
  act('close');
 });

 await t.test('earlier dates are reachable and editing a date returns to the same item',()=>{
  get('.nav [data-page=history]').click();act('activity-detail','main');
  assert.equal(document.querySelectorAll('#dialog .modal-body > .activity-log li').length,3);
  assert.equal(get('#dialog .sheet-fold').open,false);
  get('.sheet-fold summary').click();
  act('activity-change-date','#dialog .sheet-fold');
  assert.equal(get('#activity-date').value,shiftDate(today(),-21));
  get('.compact-head [type=submit]').click();
  assert.equal(get('#dialog-title').textContent,'换被套');
  assert.deepEqual(saved().activities,state.activities);
 });
});
