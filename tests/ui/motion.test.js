import test from 'node:test';
import assert from 'node:assert/strict';
import {setupDOM} from './dom.js';
import {countBalance,foldRows,moveProgress,bindSheet} from '../../src/motion.js';

test('reduced motion keeps final wallet and fold states immediately',t=>{
 const {window,document}=setupDOM(t);
 window.matchMedia=()=>({matches:false});
 window.requestAnimationFrame=()=>assert.fail('unexpected animation');
 const root=document.querySelector('#app');
 root.innerHTML='<div class="wallet-summary"><strong>15<small>分</small></strong></div>';
 const rows=root.firstChild;
 rows.animate=()=>assert.fail('unexpected fold');
 countBalance(root,5,15);
 assert.equal(rows.textContent,'15分');
 assert.equal(rows.firstChild.children.length,1);
 foldRows(rows,false,true);
 assert.ok(rows.hidden&&rows.inert);
 foldRows(rows,true,true);
 assert.ok(!rows.hidden&&!rows.inert);
});

test('countdown preserves wallet unit and ends on the saved amount',t=>{
 const {window,document}=setupDOM(t);
 window.matchMedia=()=>({matches:true});
 let tick;
 window.requestAnimationFrame=fn=>tick=fn;
 const root=document.querySelector('#app');
 root.innerHTML='<div class="wallet-summary"><strong>30<small>分</small></strong></div>';
 countBalance(root,90,30);
 tick(1);tick(141);
 assert.equal(root.querySelector('[aria-hidden]').textContent,'45');
 tick(281);
 assert.equal(root.textContent,'30分');
});

test('uneven milestone intervals animate in sequence in both directions',t=>{
 const {window,document}=setupDOM(t);
 window.matchMedia=()=>({matches:true});
 document.querySelector('#app').innerHTML='<div class="goal-progress" data-goal-id="a">'+[25,50,25].map(w=>'<span style="width:'+w+'%"><i></i></span>').join('')+'</div>';
 const seq=[];
 document.querySelectorAll('i').forEach((el,i)=>el.animate=(frames,opts)=>seq.push({i,...opts}));
 for(const reverse of [true,false]){
  seq.length=0;
  moveProgress('a',reverse ? .875 : .125,reverse ? .125 : .875);
  seq.sort((a,b)=>a.delay-b.delay);
  assert.deepEqual(seq.map(x=>x.i),reverse?[2,1,0]:[0,1,2]);
  assert.equal(seq[0].delay,0);
  assert.equal(seq[1].delay,seq[0].duration);
  assert.ok(Math.abs(seq[2].delay-(seq[0].duration+seq[1].duration))<1e-8);
 }
});

test('a cancelled fold cannot hide a reopened section',t=>{
 const {window,document}=setupDOM(t);
 window.matchMedia=()=>({matches:true});
 const rows=document.querySelector('#app');
 const calls=[];
 rows.animate=()=>{const a={cancel(){}};calls.push(a);return a};
 rows.getBoundingClientRect=()=>({height:40});
 Object.defineProperty(rows,'scrollHeight',{value:120});
 foldRows(rows,false,true);foldRows(rows,true,true);
 calls[0].onfinish();calls[1].onfinish();
 assert.ok(!rows.hidden&&!rows.inert);
});

test('sheet drag ignores controls, cancellation and short pulls',t=>{
 const {window,document}=setupDOM(t);
 window.matchMedia=()=>({matches:true});
 const sheet=document.querySelector('dialog');
 sheet.innerHTML='<header class="modal-head"><button>保存</button></header>';
 let closed=0;
 bindSheet(sheet,()=>closed++);
 const drag=(target,n,last='pointerup')=>{
  for(const [type,y] of [['pointerdown',1],['pointermove',n],[last,n]]){
   sheet.querySelector(target).dispatchEvent(new window.MouseEvent(type,{bubbles:true,clientY:y}));
  }
 };
 drag('button',160);drag('header',25);drag('header',130,'pointercancel');
 assert.equal(closed,0);
 drag('header',140);
 assert.equal(closed,1);
 assert.equal(sheet.style.getPropertyValue('--pull'),'');
});
