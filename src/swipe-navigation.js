// Use the visible buttons as the source of truth for order, limits and actions.
export function bindSwipeNavigation(root,dialog){
 let gesture=null;
 const reset=()=>{gesture=null};
 const passive={passive:true};

 root.addEventListener('touchstart',event=>{
  reset();
  if(dialog.open||event.touches.length!==1||event.defaultPrevented)return;
  const main=event.target.closest('.list-page .main');
  const current=main?.querySelector('.week-strip > [aria-pressed="true"], .section-tabs > [aria-pressed="true"]');
  if(!current)return;
  const {clientX:x,clientY:y,identifier}=event.touches[0];
  // Leave screen-edge swipes to the browser and OS.
  if(x<24||x>window.innerWidth-24)return;
  gesture={current,x,y,identifier};
 },passive);

 root.addEventListener('touchmove',event=>{
  if(!gesture)return;
  const touch=event.touches[0];
  if(event.touches.length!==1||touch.identifier!==gesture.identifier)return reset();
  const dx=Math.abs(touch.clientX-gesture.x),dy=Math.abs(touch.clientY-gesture.y);
  // Once a vertical scroll begins it cannot turn into a tab change.
  if(dy>=10&&dy>=dx)reset();
 },passive);
 root.addEventListener('touchcancel',reset,passive);

 root.addEventListener('touchend',event=>{
  if(!gesture)return;
  const {current,x,y,identifier}=gesture;
  reset();
  if(dialog.open||!current.isConnected||event.defaultPrevented||event.touches.length)return;
  const touch=event.changedTouches[0];
  if(!touch||touch.identifier!==identifier)return;
  const dx=touch.clientX-x,dy=touch.clientY-y;
  if(Math.abs(dx)<48||Math.abs(dx)<1.6*Math.abs(dy))return;

  // Suppress the tap on the original row even when already at the end.
  if(event.cancelable)event.preventDefault();
  const next=dx<0?current.nextElementSibling:current.previousElementSibling;
  if(!next)return;
  next.click();
  root.querySelector('.page-list')?.classList.add(dx<0?'swipe-next':'swipe-previous');
 },{passive:false});
}
