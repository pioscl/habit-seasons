import {renderIcon} from './icons.js';
import {FOLD_KEY} from './local-data.js';

function preferences(){
 try{
  const saved=JSON.parse(localStorage.getItem(FOLD_KEY));
  if(saved&&typeof saved==='object'&&!Array.isArray(saved))return saved;
 }catch{}
 return {};
}

// Automatic reveals (creation, restore) last for the visit and never overwrite a manual choice.
export function createFolds(){
 const overrides=new Map();
 function set(key,open,manual=false){
  overrides.set(key,open);
  if(manual){
   try{localStorage.setItem(FOLD_KEY,JSON.stringify({...preferences(),[key]:open}))}catch{}
  }
  const control=document.getElementById('toggle-'+key);
  if(!control)return;
  control.setAttribute('aria-expanded',String(open));
  document.getElementById('rows-'+key).hidden=!open;
 }
 function section(key,label,count,body,{expanded=false,action=''}={}){
  const stored=preferences()[key];
  const open=overrides.get(key)??(typeof stored==='boolean'?stored:expanded);
  return `<section class="list-section" aria-labelledby="toggle-${key}">
   <div class="section-heading"><h2><button id="toggle-${key}" data-action="toggle-section" data-id="${key}" aria-expanded="${open}" aria-controls="rows-${key}">
    ${renderIcon('chevron-right')}${label}<span>${count}</span></button></h2>${action}</div>
   <div id="rows-${key}" ${open?'':'hidden'}>${body}</div></section>`;
 }
 return {section,set,reset:()=>overrides.clear(),toggle(key){
  const button=document.getElementById('toggle-'+key);
  set(key,button.getAttribute('aria-expanded')!=='true',true);
 }};
}

export function filters(action,label,choices,selected){
 return `<div class="list-filters" role="group" aria-label="${label}">${choices.map(([value,name])=>
  `<button data-action="${action}" data-id="${value}" aria-pressed="${value===selected}">${name}</button>`).join('')}</div>`;
}
export function revealRow(action,id){
 document.querySelector(`.page-list [data-action="${action}"][data-id="${id}"]`)?.scrollIntoView?.({block:'nearest'});
}
