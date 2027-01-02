import test from 'node:test';
import assert from 'node:assert/strict';
import {setupDOM} from './dom.js';
import {LOCAL_DATA_KEY,CHECKLIST_SORT_KEY,FOLD_KEY} from '../../src/local-data.js';
import {initialState,validate} from '../../src/model.js';
import {createGoal,changeGoalStatus} from '../../src/goal-model.js';

function fixture(t){
 const at=i=>Date.parse('2026-12-31T03:00:00Z')+1000*i;
 t.mock.timers.enable({apis:['Date'],now:at(0)});
 const s=initialState();
 const once=(title,icon,i)=>{t.mock.timers.setTime(at(i));return createGoal(s,{mode:'once',title,icon,completionPoints:10})};
 const readOld=once('第一本书','book',1);
 const tooth=once('预约洗牙','tooth',2);
 const home=once('整理房间','home',3);
 const readNew=once('第二本书','book',4);
 const paused=once('已暂停事项','tooth',5);
 changeGoalStatus(s,paused.id,'paused');
 const progress1=createGoal(s,{title:'旧累计目标',icon:'home',targetValue:10,unit:'次',completionPoints:10});
 t.mock.timers.setTime(at(6));
 const progress2=createGoal(s,{title:'新累计目标',icon:'tooth',targetValue:10,unit:'次',completionPoints:10});
 return {s,readOld,tooth,home,readNew,paused,progress1,progress2,created:[readNew.id,home.id,tooth.id,readOld.id],grouped:[tooth.id,readNew.id,readOld.id,home.id]};
}

async function mount(t,fixture,suffix,preference){
 const {document,window}=setupDOM(t);
 localStorage.setItem(LOCAL_DATA_KEY,JSON.stringify(fixture.s));
 if(preference!==undefined)localStorage.setItem(CHECKLIST_SORT_KEY,preference);
 await import('../../src/app.js?'+suffix);
 const get=q=>{const el=document.querySelector(q);assert.ok(el,q);return el};
 const click=q=>get(q).click();
 const sort=()=>get('[data-action=goal-sort-checklist]');
 const ids=(q='#rows-checklist [data-action=goal-detail]')=>[...document.querySelectorAll(q)].map(el=>el.dataset.id);
 const stored=()=>validate(JSON.parse(localStorage.getItem(LOCAL_DATA_KEY)));
 click('[data-page=goals]');
 return {window,document,get,click,sort,ids,stored};
}

test('checklist sort stays beside the fixed fold, preserves data and reorders only checklist rows',async t=>{
 const f=fixture(t);
 const {document,get,click,sort,ids,stored}=await mount(t,f,'checklist-sort');
 assert.equal(sort().textContent,'按创建时间');
 assert.equal(sort().closest('.list-header')!==null,true);
 assert.equal(sort().closest('#toggle-checklist'),null);
 assert.equal(document.querySelector('.page-list .checklist-sort'),null);
 assert.equal(get('#rows-checklist').hidden,true);
 assert.deepEqual(ids(),f.created);
 const raw=localStorage.getItem(LOCAL_DATA_KEY);
 get('.page-list').scrollTop=72;
 sort().click();
 assert.equal(sort().textContent,'按图标');
 assert.equal(localStorage.getItem(CHECKLIST_SORT_KEY),'icon');
 assert.equal(localStorage.getItem(FOLD_KEY),null);
 assert.equal(get('#rows-checklist').hidden,true);
 assert.equal(get('.page-list').scrollTop,72);
 assert.deepEqual(ids(),f.grouped);
 assert.equal(localStorage.getItem(LOCAL_DATA_KEY),raw);
 assert.deepEqual(ids('.page-list > .goal-line [data-action=goal-detail]'),[f.progress2.id,f.progress1.id]);
 click('#toggle-checklist');
 assert.equal(get('#rows-checklist').hidden,false);
 get('.page-list').scrollTop=92;
 sort().click();
 assert.equal(get('.page-list').scrollTop,0);
 assert.equal(get('#rows-checklist').hidden,false);
 assert.deepEqual(ids(),f.created);
 sort().click();
 const before=ids();
 click(`[data-action=goal-complete][data-id="${f.tooth.id}"]`);
 assert.deepEqual(ids(),before);
 assert.equal(get('#rows-checklist .goal-once .check').getAttribute('aria-checked'),'true');
 assert.equal(stored().goals.find(g=>g.id===f.tooth.id).status,'completed');
 click('[data-action=goal-tab][data-id=history]');
 assert.equal(document.querySelector('.checklist-sort'),null);
 assert.deepEqual(ids('.page-list [data-action=goal-detail]'),[f.tooth.id]);
 click('[data-action=goal-tab][data-id=current]');
 assert.deepEqual(ids(),f.grouped.filter(id=>id!==f.tooth.id));
 assert.equal(sort().textContent,'按图标');
 click('[data-page=home]');click('[data-page=goals]');
 assert.equal(sort().textContent,'按图标');
 assert.deepEqual(ids(),f.grouped.filter(id=>id!==f.tooth.id));
});

test('remembered checklist mode is restored on a fresh app start; new items are revealed in their icon group',async t=>{
 const f=fixture(t);
 const {window,document,get,click,sort,ids,stored}=await mount(t,f,'checklist-sort-reload','icon');
 assert.equal(sort().textContent,'按图标');
 assert.deepEqual(ids(),f.grouped);
 let revealed;
 window.HTMLElement.prototype.scrollIntoView=function(){if(this.dataset.action==='goal-detail')revealed=this.dataset.id};
 click('[data-action=goal-new]');
 click('[name=goalMode][value=once]');
 get('#goal-title').value='新阅读事项';
 const book=get('[name=icon][value=book]');
 book.checked=true;
 get('#goal-create-form').requestSubmit();
 const item=stored().goals.find(g=>g.title==='新阅读事项');
 assert.ok(item);
 assert.equal(item.icon,'book');
 assert.equal(get('#rows-checklist').hidden,false);
 assert.deepEqual(ids(),[f.tooth.id,item.id,f.readNew.id,f.readOld.id,f.home.id]);
 assert.equal(revealed,item.id);
 sort().click();
 assert.equal(localStorage.getItem(CHECKLIST_SORT_KEY),'created');
 assert.deepEqual(ids(),[item.id,...f.created]);
});
