// State and accessible values always commit first. Replaced views need no cleanup.
const motion=()=>window.matchMedia?.('(prefers-reduced-motion: no-preference)')?.matches;
const ease='cubic-bezier(.22,.75,.25,1)';

export function countBalance(root,previous,next){
 if(previous===next||!motion()||!window.requestAnimationFrame)return;
 const display=root.querySelector('.wallet-pill b,.wallet-summary strong');
 if(!display)return;
 const final=display.firstChild;
 const roll=document.createElement('span');
 roll.setAttribute('aria-hidden','true');
 roll.textContent=previous.toLocaleString();
 const value=document.createElement('span');
 value.className='sr-only';
 final.replaceWith(value,roll);
 value.append(final);
 let start;
 function frame(time){
  if(!roll.isConnected)return;
  start??=time;
  const t=Math.min(1,(time-start)/280);
  if(t===1||!motion()){roll.remove();value.replaceWith(final);return}
  roll.textContent=Math.round(next+(previous-next)*(1-t)**2).toLocaleString();
  window.requestAnimationFrame(frame);
 }
 window.requestAnimationFrame(frame);
}

// Animate only the traveled interval. Each segment runs in its own time slot,
// including on edits that cross several milestones backwards.
export function moveProgress(id,from,to){
 if(from===to||!motion())return;
 const duration=260+Math.abs(to-from)*220;
 for(const bar of document.querySelectorAll('.goal-progress')){
  if(bar.dataset.goalId!==id)continue;
  let start=0;
  for(const segment of bar.children){
   const width=parseFloat(segment.style.width)/100;
   const local=value=>Math.min(1,Math.max(0,(value-start)/width));
   const a=local(from),b=local(to);
   if(a!==b){
    const delay=duration*(start+a*width-from)/(to-from);
    const length=duration*Math.abs((b-a)*width/(to-from));
    const frames=[a,b].map(scale=>({width:'100%',transformOrigin:'left',transform:'scaleX('+scale+')'}));
    segment.firstElementChild.animate?.(frames,{duration:length,delay:Math.max(0,delay),fill:'backwards'});
   }
   start+=width;
  }
 }
}

const active=new WeakMap();
export function foldRows(rows,open,manual){
 const current=rows.getBoundingClientRect().height;
 const old=active.get(rows);
 old?.cancel();
 active.delete(rows);
 rows.inert=!open;
 if(!manual||!motion()||!rows.animate){rows.hidden=!open;return}
 rows.hidden=false;
 const height=open?rows.scrollHeight:0;
 if(current===height){rows.hidden=!open;return}
 const anim=rows.animate([current,height].map(n=>({height:n+'px',overflow:'hidden'})),
  {duration:open?210:150,easing:ease,fill:'both'});
 active.set(rows,anim);
 anim.onfinish=()=>{
  if(active.get(rows)!==anim)return;
  active.delete(rows);
  rows.hidden=!open;
  anim.cancel();
 };
}

export function bindSheet(dialog,dismiss){
 let drag;
 function reset(){
  drag=null;
  dialog.classList.remove('dragging');
  dialog.style.removeProperty('--pull');
 }
 dialog.addEventListener('pointerdown',e=>{
  if(drag||e.button!==0||e.isPrimary===false||!window.matchMedia?.('(max-width:760px)').matches)return;
  const head=e.target.closest('.modal-head');
  if(!head||e.target.closest('button,input,select,textarea,a'))return;
  drag={id:e.pointerId,y:e.clientY,x:e.clientX,head};
  head.setPointerCapture?.(e.pointerId);
 });
 dialog.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const dy=e.clientY-drag.y;
  if(!drag.started){
   if(Math.abs(dy)<6)return;
   if(dy<0||Math.abs(e.clientX-drag.x)>dy){reset();return}
   drag.started=true;
   dialog.classList.add('dragging');
  }
  dialog.style.setProperty('--pull',Math.max(0,dy)+'px');
 });
 dialog.addEventListener('pointerup',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const close=drag.started&&e.clientY-drag.y>=Math.max(52,Math.min(100,dialog.offsetHeight*.25));
  reset();
  if(close)dismiss();
 });
 for(const type of ['pointercancel','lostpointercapture'])dialog.addEventListener(type,e=>{
  if(drag&&drag.id===e.pointerId)reset();
 });
 dialog.addEventListener('close',reset);
}
