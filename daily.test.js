const test=require('node:test');const assert=require('node:assert/strict');const daily=require('./daily');
const sample=(values)=>({infos:Object.entries(values).map(([label,value])=>({label,unit:label==='SOC'?'%':'W',records:[{time:'00:00',value},{time:'00:05',value}]}))});
test('grid charging excluded from household grid share',()=>{const d=daily(sample({PV:0,Battery:-2000,Load:1000,Grid:3000}));assert.equal(d.charged,1/6);assert.equal(d.sources.grid,d.home);assert.equal(d.selfSufficiency,0);});
test('battery discharge supplies home',()=>{const d=daily(sample({PV:500,Battery:500,Load:1000,Grid:0}));assert.equal(d.selfSufficiency,null);assert.deepEqual(d.selfRange.map(Math.round),[50,100]);});
test('missing history rejected',()=>assert.throws(()=>daily({infos:[]})));
test('known grid-origin battery is not self-sufficient',()=>{const d=daily(sample({PV:0,Battery:500,Load:500,Grid:0,SOC:50}),{batteryCapacityKWh:5},{through:'23:55',mix:{solar:0,unknown:0}});assert.equal(d.selfSufficiency,0);});
test('isolated gap interpolated',()=>{const p=sample({PV:500,Battery:0,Load:1000,Grid:500});for(const s of p.infos)s.records[1].time='00:10';const d=daily(p);assert.equal(d.interpolated,1);assert.equal(d.partial,false);assert.ok(Math.abs(d.selfSufficiency-50)<1e-9);});
test('long gap remains incomplete',()=>{const p=sample({PV:500,Battery:0,Load:1000,Grid:500});for(const s of p.infos)s.records.push({time:'00:20',value:s.records[0].value});const d=daily(p);assert.equal(d.partial,true);assert.equal(d.selfSufficiency,null);});
