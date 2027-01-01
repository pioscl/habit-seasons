import test from 'node:test';
import assert from 'node:assert/strict';
import {populatedState} from './fixtures.js';
import {
 initialState,validate,upgrade,balance,checkIn,startCycle,today,shiftDate,parseDate,
 createActivity,editActivity,saveActivityDate,removeActivityDate,deleteActivity,archiveActivity
} from '../src/model.js';

test('activity history follows calendar dates, independent of habit frequency and wallet',t=>{
 t.mock.timers.enable({apis:['Date'],now:parseDate('2025-01-01')});
 const s=populatedState();
 const cycle=startCycle(s,s.templates[0].id,today(),today());
 checkIn(s,cycle.id);
 const before=structuredClone(s);
 const item=createActivity(s,' 换被套 ','2024-12-10','bedding');
 assert.equal(item.name,'换被套');
 saveActivityDate(s,item.id);
 saveActivityDate(s,item.id,'2024-02-29');
 saveActivityDate(s,item.id,'2024-12-31');
 assert.deepEqual(item.dates,['2025-01-01','2024-12-31','2024-12-10','2024-02-29']);
 saveActivityDate(s,item.id,'2024-11-23','2025-01-01');
 assert.deepEqual(item.dates,['2024-12-31','2024-12-10','2024-11-23','2024-02-29']);
 removeActivityDate(s,item.id,'2024-12-31');
 editActivity(s,item.id,'换床单','home');
 assert.equal(item.dates[0],'2024-12-10');
 assert.equal(item.name,'换床单');
 assert.equal(item.icon,'home');
 assert.deepEqual(upgrade(JSON.parse(JSON.stringify(s))),s);
 assert.equal(balance(s),balance(before));
 deleteActivity(s,item.id);
 assert.deepEqual(s,before);
});

test('invalid dates, duplicates and missing records do not mutate state',()=>{
 const s=initialState(),a=createActivity(s,'洗鞋子'),b=createActivity(s,'拖地');
 const previous=shiftDate(today(),-1),future=shiftDate(today(),1);
 saveActivityDate(s,a.id,previous);
 const before=structuredClone(s);
 for(const attempt of [
  ()=>createActivity(s,'    '),()=>createActivity(s,'a'.repeat(61)),
  ()=>createActivity(s,' 洗鞋子 '),()=>createActivity(s,'洗杯子',future),
  ()=>editActivity(s,b.id,a.name,'home'),()=>editActivity(s,a.id,'鞋子','constructor'),
  ()=>saveActivityDate(s,a.id),()=>saveActivityDate(s,a.id,previous,today()),
  ()=>saveActivityDate(s,a.id,'2023-02-29'),()=>saveActivityDate(s,a.id,future),
  ()=>saveActivityDate(s,a.id,previous,'2000-01-01'),
  ()=>removeActivityDate(s,b.id,previous),()=>deleteActivity(s,'missing')
 ]){
  assert.throws(attempt);
  assert.deepEqual(s,before);
 }
 removeActivityDate(s,b.id,today());
 assert.deepEqual(b.dates,[]);
 validate(s);
 saveActivityDate(s,b.id);
 assert.deepEqual(s,before);
});

test('pre-feature v4 backup is upgraded without changing the input, bad activity backups are rejected',()=>{
 const old=populatedState();
 delete old.activities;
 const upgraded=upgrade(old);
 assert.equal('activities' in old,false);
 assert.deepEqual(upgraded,{...old,activities:[]});
 const item=createActivity(upgraded,'换牙刷');
 for(const activities of [null,{},[null],[item,item],[item,{...item,id:'other'}],
  ...[{id:'"invalid'},{name:' '},{icon:'invalid'},{dates:null},{dates:['2026-02-30']},
   {dates:[shiftDate(today(),1)]},{dates:[today(),today()]},{dates:[shiftDate(today(),-1),today()]}]
   .map(invalid=>[{...item,...invalid}])]){
  assert.throws(()=>upgrade({...upgraded,activities}));
 }
});


test('archive and restore retain the entire history and reserve the name',()=>{
 const s=initialState(),item=createActivity(s,'旧房电费',shiftDate(today(),-20),'powerBill');
 saveActivityDate(s,item.id,shiftDate(today(),-3));
 const dates=[...item.dates],points=balance(s);
 delete item.archived; // legacy v4 data
 assert.doesNotThrow(()=>validate(s));
 archiveActivity(s,item.id);
 assert.equal(item.archived,true);
 assert.deepEqual(item.dates,dates);
 assert.deepEqual(upgrade(JSON.parse(JSON.stringify(s))),s);
 for(const action of [
  ()=>createActivity(s,item.name),()=>saveActivityDate(s,item.id),
  ()=>saveActivityDate(s,item.id,shiftDate(today(),-2),dates[0]),
  ()=>editActivity(s,item.id,'新名称','home'),()=>removeActivityDate(s,item.id,dates[1]),
  ()=>archiveActivity(s,item.id,'false')
 ])assert.throws(action);
 assert.deepEqual(item.dates,dates);
 assert.throws(()=>upgrade({...s,activities:[{...item,archived:null}]}));
 archiveActivity(s,item.id,false);
 saveActivityDate(s,item.id);
 assert.deepEqual(item.dates,[today(),...dates]);
 assert.equal(balance(s),points);
 archiveActivity(s,item.id);
 deleteActivity(s,item.id);
 assert.equal(s.activities.length,0);
});
