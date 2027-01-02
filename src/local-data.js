export const LOCAL_DATA_KEY='habit-seasons-v1';
export const HABIT_VIEW_KEY='habit-seasons-habit-view';

export const FOLD_KEY='habit-seasons-folds';
export const CHECKLIST_SORT_KEY='habit-seasons-checklist-sort';

// Delete only this app's keys. Other same-origin storage may belong to other apps.
export function clearStoredData(storage,expectedRaw){
 const current=storage.getItem(LOCAL_DATA_KEY);
 if(current!==expectedRaw){
  const error=new Error('另一个页面更新了数据，请重新确认清除。');
  error.code='LOCAL_DATA_CHANGED';
  throw error;
 }
 const previous=[HABIT_VIEW_KEY,FOLD_KEY,CHECKLIST_SORT_KEY].map(key=>[key,storage.getItem(key)]);
 try{
  for(const [key] of previous)storage.removeItem(key);
  storage.removeItem(LOCAL_DATA_KEY);
 }catch(error){
  // Keep the main record intact if deletion fails, and restore its preferences.
  for(const [key,value] of previous)if(value!==null)try{storage.setItem(key,value)}catch{}
  throw error;
 }
}
