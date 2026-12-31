import test from 'node:test';
import assert from 'node:assert/strict';
import {setupDOM} from './dom.js';
import {LOCAL_DATA_KEY} from '../../src/local-data.js';
import {balance,validate} from '../../src/model.js';

test('habit, goal and reward icon pickers',async t=>{
 const {window,document}=setupDOM(t);
 await import('../../src/app.js');
 const state=()=>validate(JSON.parse(localStorage.getItem(LOCAL_DATA_KEY)));
 const get=s=>{const el=document.querySelector(s);assert.ok(el,s);return el};
 const page=name=>get('.nav [data-page="'+name+'"]').click();
 const act=name=>get('[data-action="'+name+'"]').click();
 const submit=()=>get('#dialog form').requestSubmit();
 const type=name=>{
  const field=get('#name');
  field.value=name;
  field.dispatchEvent(new window.Event('input',{bubbles:true}));
 };
 const tab=name=>[...document.querySelectorAll('.icon-categories button')].find(b=>b.textContent===name).click();
 const pick=key=>get('.icon-picker:not([hidden]) input[value="'+key+'"]+span').click();
 function selected(key,label,group){
  const input=get('.icon-picker:not([hidden]) input:checked');
  assert.equal(input.value,key);
  assert.equal(input.getAttribute('aria-label'),label);
  assert.equal(get('[data-icon-name]').textContent,label);
  assert.equal(get('.icon-categories [aria-pressed=true]').textContent,group);
  assert.equal(get('#selected-icon svg').outerHTML,input.nextElementSibling.querySelector('svg').outerHTML);
 }

 await t.test('new exercise icons persist, and editing a template leaves its active snapshot alone',()=>{
  act('add-habit');type('椭圆机 20 分钟');
  get('#start-form .pick-art').click();tab('运动');pick('elliptical');
  selected('elliptical','椭圆机','运动');submit();
  act('check');
  page('templates');
  assert.equal(document.querySelector('.habit-row .small-icon'),null);
  act('template-history');get('.detail-edit[data-action="edit-template"]').click();
  selected('elliptical','椭圆机','运动');pick('yoga');submit();
  assert.equal(state().templates[0].icon,'yoga');
  assert.equal(state().cycles[0].snapshot.icon,'elliptical');
 });

 await t.test('a goal can use new study artwork on creation and change its category later',()=>{
  page('goals');act('goal-new');
  get('#goal-title').value='口语练习';get('#goal-target').value='30';get('#goal-unit').value='次';
  tab('学习');pick('mic');selected('mic','口语','学习');submit();
  assert.equal(state().goals[0].icon,'mic');
  act('goal-detail');act('detail-options');act('goal-icon');selected('mic','口语','学习');
  tab('成长');pick('trophy');submit();
  assert.equal(state().goals[0].icon,'trophy');
  act('close');
 });

 await t.test('a gift card can be found immediately, edited, and redeemed with its chosen artwork',()=>{
  page('gift');act('edit-reward');
  selected('present','礼盒','购物');
  assert.equal(get('.icon-picker:not([hidden]) label:nth-child(2)').textContent.trim(),'购物卡');
  type('咖啡');selected('coffee','咖啡','美食');
  type('咖啡购物卡');selected('giftCard','购物卡','购物');
  const art=get('#selected-icon svg').outerHTML;
  get('#cost').value='5';submit();
  assert.equal(state().rewards[0].icon,'giftCard');
  assert.equal(get('.habit-row .habit-icon svg').outerHTML,art);
  get('.row-open[data-action="edit-reward"]').click();
  type('一杯咖啡');selected('giftCard','购物卡','购物');
  tab('购物');pick('skipPass');submit();
  assert.equal(state().rewards[0].icon,'skipPass');
  get('.row-open[data-action="edit-reward"]').click();
  selected('skipPass','豁免卡','购物');
  pick('giftCard');type('电影礼物');selected('giftCard','购物卡','购物');submit();
  const before=balance(state());
  act('redeem');act('confirm-redeem');act('reward-history');
  assert.equal(balance(state()),before-5);
  assert.equal(state().redemptions[0].icon,'giftCard');
  assert.equal(get('.habit-row .habit-icon svg').outerHTML,art);
  assert.equal(document.querySelector('.habit-row [data-action="edit-reward"]'),null);
 });

 await t.test('explicit choices win, including tapping the current suggestion before renaming',()=>{
  act('edit-reward');type('礼品卡');pick('giftCard');type('看电影');
  selected('giftCard','购物卡','购物');
  tab('美食');pick('cake');type('购物卡');
  selected('cake','蛋糕','美食');submit();
  assert.equal(state().rewards.at(-1).icon,'cake');
  act('edit-reward');type('看一场电影');
  selected('film','电影','娱乐');
  act('close');
 });

 await t.test('new rewards suggest specific purchases and treats, and changing tabs preserves a manual choice',()=>{
  act('edit-reward');
  assert.equal(document.querySelectorAll('#reward-form .icon-picker label').length,60);
  assert.equal(document.querySelector('[name="icon"][value="mountain"]'),null);
  assert.equal(document.querySelector('[name="icon"][value="claw"],[name="icon"][value="puzzle"]'),null);
  assert.equal(document.querySelector('[name="icon"][value="lipstick"]'),null);
  assert.equal(document.querySelector('[name="icon"][value="bag"],[name="icon"][value="coupon"]'),null);
  type('豁免一次打卡');selected('skipPass','豁免卡','购物');
  type('宜家床头柜');selected('homeGoods','家居','购物');
  type('MUJI 收纳盒');selected('smallGoods','小物件','购物');
  type('宜家购物卡');selected('giftCard','购物卡','购物');
  type('听一期播客');selected('podcast','播客','娱乐');
  type('看演唱会直播');selected('liveStream','直播','娱乐');
  type('徒步');selected('present','礼盒','购物');
  type('下班打车回家');selected('taxi','打车','娱乐');
  type('买一个登山包');selected('outdoorGear','户外装备','购物');
  type('登山');selected('present','礼盒','购物');
  type('演唱会周边');selected('merch','周边','娱乐');
  type('充值书币');selected('webNovel','网文','娱乐');
  type('酒店');selected('present','礼盒','购物');
  type('周末吃烤鱼');selected('grilledFish','烤鱼','美食');
  type('开一个盲盒');selected('blindBox','盲盒','购物');
  type('美术馆看展');selected('museum','看展','娱乐');
  pick('dice');type('电影票');selected('dice','桌游','娱乐');
  tab('美食');submit();
  assert.equal(state().rewards.at(-1).icon,'dice');
 });

 await t.test('an older icon is visible in the edit summary but absent from the choices',()=>{
  const before=state();
  before.rewards[0].icon='tent';
  const raw=JSON.stringify(before);
  localStorage.setItem(LOCAL_DATA_KEY,raw);
  window.dispatchEvent(new window.StorageEvent('storage',{key:LOCAL_DATA_KEY,newValue:raw}));
  const edit=()=>get('.row-open[data-action="edit-reward"]').click();
  edit();
  assert.equal(get('[data-icon-name]').textContent,'露营');
  assert.equal(get('.icon-categories [aria-pressed=true]').textContent,'购物');
  assert.equal(document.querySelector('.icon-picker input[value="tent"]'),null);
  type('改名');submit();
  assert.equal(get('#dialog').open,false);
  assert.equal(state().rewards[0].name,'改名');
  assert.equal(state().rewards[0].icon,'tent');
  edit();tab('美食');pick('sushi');submit();
  assert.equal(state().rewards[0].icon,'sushi');
  assert.deepEqual(state().redemptions,before.redemptions);
 });
});
