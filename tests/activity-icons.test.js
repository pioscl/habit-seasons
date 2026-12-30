import test from 'node:test';
import assert from 'node:assert/strict';
import {ACTIVITY_ICON_GROUPS,ACTIVITY_ICONS,suggestActivityIcon} from '../src/activity-icons.js';
import {HABIT_ART} from '../src/habit-icons.js';
import {renderIcon} from '../src/icons.js';
import {initialState,createActivity,upgrade} from '../src/model.js';

test('activity groups have distinct artwork, round-trip all identifiers and preserve the existing pickers',()=>{
 const keys=ACTIVITY_ICON_GROUPS.flatMap(group=>group.icons);
 assert.equal(keys.length,48);
 assert.equal(new Set(keys).size,keys.length);
 assert.deepEqual(Object.keys(ACTIVITY_ICONS),keys);
 assert.equal(new Set(keys.map(renderIcon)).size,keys.length);
 assert.ok(ACTIVITY_ICON_GROUPS.every(group=>group.icons.length===8));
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

test('payment names suggest bill icons without taking over household activities',()=>{
 const bills=ACTIVITY_ICON_GROUPS.find(group=>group.name==='缴费');
 assert.deepEqual(bills.icons.map(key=>ACTIVITY_ICONS[key]),['水费','电费','燃气费','话费','宽带费','物业费','供暖费','房租']);
 for(const key of bills.icons)assert.equal(suggestActivityIcon('交'+ACTIVITY_ICONS[key]),key);
 for(const [name,key] of Object.entries({
  '缴纳自来水费':'waterBill','电表充值':'powerBill','买天然气':'gasBill','燃气充值':'gasBill',
  '交煤气费':'gasBill','手机话费充值':'phoneBill','宽带续费':'broadbandBill','交网费':'broadbandBill',
  '物业管理费':'propertyBill','交取暖费':'heatingBill','支付房租':'rentBill',
  '喝水':'water','换电池':'battery','清洁燃气灶':'spray','维修水龙头':'wrench'
 }))assert.equal(suggestActivityIcon(name),key,name);
});

test('keyword suggestions distinguish the thing being cleaned from the action',()=>{
 for(const [name,key] of Object.entries({
  '换被套':'bedding','换枕套':'pillow','洗了扫地机器人':'vacuum','洗了鞋子':'sneaker',
  '清洁洗衣机':'washer','洗衣服':'shirt','擦洗空调':'aircon','换空调滤网':'filter',
  '清洗窗帘':'curtain','擦窗户':'windowPane','更换刷头':'toothbrush','洗牙':'tooth',
  '换电池':'battery','读完一本小说':'home','':'home'
 }))assert.equal(suggestActivityIcon(name),key,name);
});
