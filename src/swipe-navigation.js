// Use visible controls as the source of truth. A picker never swipes the page behind it.
export function bindSwipeNavigation(root,dialog){
 bindSwipe(root,el=>!dialog.open&&el.closest('.list-page .main')?.querySelector(
  '.week-strip > [aria-pressed="true"], .section-tabs > [aria-pressed="true"]'
 ),()=>!dialog.open,()=>root.querySelector('.page-list'));

 bindSwipe(dialog,el=>{
  const area=el.closest('.icon-picker,.icon-categories');
  if(!area||area.closest('[hidden]'))return;
  return area.closest('fieldset')?.querySelector('.icon-categories [aria-pressed="true"]');
 },()=>dialog.open,button=>button.closest('fieldset').querySelector('.icon-picker:not([hidden])'));
}
function bindSwipe(root,selected,enabled,content){
 let gesture=null;
 const reset=()=>{gesture=null};
 const passive={passive:true};
 root.addEventListener('touchstart',event=>{
  reset();
  if(!enabled()||event.touches.length!==1||event.defaultPrevented)return;
  const current=selected(event.target);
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
  if(dy>=10&&dy>=dx)reset();
 },passive);
 root.addEventListener('touchcancel',reset,passive);
 root.addEventListener('touchend',event=>{
  const start=gesture;
  reset();
  if(!start||!enabled()||event.touches.length||event.defaultPrevented)return;
  const {current,x,y,identifier}=start;
  const touch=event.changedTouches[0];
  if(!current.isConnected||!touch||touch.identifier!==identifier||current.getAttribute('aria-pressed')!=='true')return;
  const dx=touch.clientX-x,dy=touch.clientY-y;
  if(Math.abs(dx)<48||Math.abs(dx)<1.6*Math.abs(dy))return;
  // Do not activate a label under the finger, even at the end of a group.
  if(event.cancelable)event.preventDefault();
  const next=dx<0?current.nextElementSibling:current.previousElementSibling;
  if(!next)return;
  next.click();
  const panel=content(next);
  panel?.classList.remove('swipe-next','swipe-previous');
  panel?.classList.add(dx<0?'swipe-next':'swipe-previous');
 },{passive:false});
}
