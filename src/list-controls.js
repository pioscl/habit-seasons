import {foldRows} from './motion.js';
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
  foldRows(document.getElementById('rows-'+key),open,manual);
 }
 function sectionParts(key,label,count,{expanded=false,accessory=''}={}){
  const stored=preferences()[key];
  const open=overrides.get(key)??(typeof stored==='boolean'?stored:expanded);
  const heading=`<div class="section-heading"><h2><button id="toggle-${key}" data-action="toggle-section" data-id="${key}" aria-expanded="${open}" aria-controls="rows-${key}">
    ${renderIcon('chevron-right')}${label}<span>${count}</span></button></h2>${accessory}</div>`;
  return {open,heading};
 }
 function section(key,label,count,body,options){
  const {open,heading}=sectionParts(key,label,count,options);
  return `<section class="list-section" aria-labelledby="toggle-${key}">
   ${heading}<div id="rows-${key}" ${open?'':'hidden'}>${body}</div></section>`;
 }
 // Put the control in the fixed list header and only the items in the scrolling list.
 function pinnedSection(key,label,count,body,options){
  const {open,heading}=sectionParts(key,label,count,options);
  return {header:`<div class="pinned-section-heading">${heading}</div>`,
   content:`<section class="list-section pinned-section-rows" id="rows-${key}" aria-labelledby="toggle-${key}" ${open?'':'hidden'}>${body}</section>`};
 }
 return {section,pinnedSection,set,reset:()=>overrides.clear(),toggle(key){
  const button=document.getElementById('toggle-'+key);
  const open=button.getAttribute('aria-expanded')!=='true';
  set(key,open,true);
  // Opening a pinned section from farther down the list should reveal its first row.
  if(open&&button.closest('.pinned-section-heading'))document.getElementById('rows-'+key).closest('.page-list').scrollTop=0;
 }};
}

export function filters(action,label,choices,selected){
 return `<div class="list-filters" role="group" aria-label="${label}">${choices.map(([value,name])=>
  `<button data-action="${action}" data-id="${value}" aria-pressed="${value===selected}">${name}</button>`).join('')}</div>`;
}
export function revealRow(action,id){
 document.querySelector(`.page-list [data-action="${action}"][data-id="${id}"]`)?.scrollIntoView?.({block:'nearest'});
}
