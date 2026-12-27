import test from 'node:test';
import assert from 'node:assert/strict';
import {ACTIVITY_ICON_GROUPS,ACTIVITY_ICONS,suggestActivityIcon} from '../src/activity-icons.js';
import {HABIT_ART,HABIT_ICONS} from '../src/habit-icons.js';
import {renderIcon} from '../src/icons.js';
import {initialState,createActivity,upgrade} from '../src/model.js';

test('activity groups have distinct artwork, round-trip all identifiers and preserve the existing pickers',()=>{
 const keys=ACTIVITY_ICON_GROUPS.flatMap(group=>group.icons);
 assert.equal(keys.length,40);
 assert.equal(new Set(keys).size,40);
 assert.deepEqual(Object.keys(ACTIVITY_ICONS),keys);
 assert.equal(new Set(keys.map(renderIcon)).size,keys.length);
 assert.ok(ACTIVITY_ICON_GROUPS.every(group=>group.icons.length===8));
 assert.equal(Object.keys(HABIT_ICONS).length,40);
 for(const key of ['home','bedding','vacuum','sneaker','clean','plant','scissors','pet','tooth','water','coffee','bike']){
  assert.ok(keys.includes(key),'legacy icon '+key);
 }
 const s=initialState();
 for(const key of keys){
  assert.ok(Object.hasOwn(HABIT_ART,key));
  assert.match(renderIcon(key),/class="app-icon pictogram"/);
  assert.doesNotMatch(renderIcon(key),/undefined|NaN/);
  createActivity(s,ACTIVITY_ICONS[key],undefined,key);
 }
 assert.deepEqual(upgrade(JSON.parse(JSON.stringify(s))),s);
});

test('keyword suggestions distinguish the thing being cleaned from the action',()=>{
 for(const [name,key] of Object.entries({
  '换被套':'bedding','换枕套':'pillow','洗了扫地机器人':'vacuum','洗了鞋子':'sneaker',
  '清洁洗衣机':'washer','洗衣服':'shirt','擦洗空调':'aircon','换空调滤网':'filter',
  '清洗窗帘':'curtain','擦窗户':'windowPane','更换刷头':'toothbrush','洗牙':'tooth',
  '换电池':'battery','读完一本小说':'home','':'home'
 }))assert.equal(suggestActivityIcon(name),key,name);
});
