'use strict';
// Interpolate isolated missing samples; never extrapolate or bridge larger gaps.
module.exports = function daily(payload, config={}, prior=null) {
 const series = new Map();
 for(const s of payload.infos || []) {
  if(!['W','%'].includes(s.unit)) continue;
  const points=new Map();
  for(const r of s.records || []) {
   if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(r.time)||r.value==null||String(r.value).trim()==='') continue;
   const [h,m]=r.time.split(':').map(Number),v=Number(r.value);
   if(Number.isFinite(v)) points.set(h*60+m,v);
  }
  series.set(s.label || s.name,points);
 }
 const names=['PV','Battery','Load','Grid'];
 if(names.some(n=>!series.has(n))) throw new Error('Missing historical power series');
 let interpolated=0;
 const allNames=[...names,...["SOC","Generator"].filter(n=>series.has(n))];
 const endCommon=Math.min(...names.map(n=>Math.max(...series.get(n).keys())));
 for(let t=5;t<endCommon;t+=5){
  const missing=allNames.filter(n=>!series.get(n).has(t));
  if(missing.length && missing.every(n=>series.get(n).has(t-5)&&series.get(n).has(t+5)) && allNames.every(n=>series.get(n).has(t-5)&&series.get(n).has(t+5))){
   for(const n of missing){const m=series.get(n);m.set(t,(m.get(t-5)+m.get(t+5))/2);}
   interpolated++;t+=5;
  }
 }
 const out={interpolated,home:0,solar:0,imported:0,exported:0,charged:0,discharged:0,sources:{solar:0,battery:0,grid:0,generator:0,unknown:0},estimated:true};
 let intervals=0, last=0, solarBattery=0, unknownBattery=0;
 const capacity=Math.max(0,Number(config.batteryCapacityKWh)||0);
 let mix=prior && prior.through==='23:55' ? prior.mix : {solar:0,unknown:1};
 if(!mix || !Number.isFinite(mix.solar)||!Number.isFinite(mix.unknown)) mix={solar:0,unknown:1};

 const end=Math.min(...names.map(n=>Math.max(...series.get(n).keys())));
 for(let t=0;t<end;t+=5){
  if(!names.every(n=>series.get(n).has(t)&&series.get(n).has(t+5))) {mix={solar:0,unknown:1};continue;}
  intervals++;last=t+5;
  for(const minute of [t,t+5]){
   const get=n=>series.get(n)?.get(minute)??0;
   const p=Math.max(0,get('PV')), b=get('Battery')*(config.reverseBattery?-1:1),g=get('Grid')*(config.reverseGrid?-1:1),h=Math.max(0,get('Load')),gen=Math.max(0,get('Generator')), f=5/120000;
   out.home+=h*f;out.solar+=p*f;out.imported+=Math.max(0,g)*f;out.exported+=Math.max(0,-g)*f;out.charged+=Math.max(0,-b)*f;out.discharged+=Math.max(0,b)*f;
   // Allocate grid to charging first; allocate remaining supply to load proportionally.
   const grid=Math.max(0,g), charge=Math.max(0,-b), gridLoad=Math.max(0,grid-charge), solarLoad=Math.max(0,p-Math.max(0,charge-grid)-Math.max(0,-g));
   const supply={solar:solarLoad,battery:Math.max(0,b),grid:gridLoad,generator:gen};const total=Object.values(supply).reduce((a,v)=>a+v,0), scale=total>0?Math.min(1,h/total):0;
   for(const k of Object.keys(supply))out.sources[k]+=supply[k]*scale*f;
   out.sources.unknown+=Math.max(0,h-total)*f;
   const soc=series.get('SOC')?.get(minute);
   if(!capacity || !Number.isFinite(soc)||soc<0||soc>100) mix={solar:0,unknown:1};
   if(soc===0) mix={solar:0,unknown:0};
   if(charge>0 && capacity && Number.isFinite(soc)) {
    const stored=capacity*soc/100, added=charge*f;
    // Simultaneous grid and PV charging is ambiguous; bound the solar fraction.
    const low=Math.max(0,charge-grid-gen), high=Math.min(charge,p);
    const denom=stored+added;
    if(denom>0) mix={solar:(stored*mix.solar+added*Math.min(low,high)/charge)/denom,unknown:(stored*mix.unknown+added*Math.max(0,high-low)/charge)/denom};
   }
   solarBattery+=supply.battery*scale*f*mix.solar;
   unknownBattery+=supply.battery*scale*f*mix.unknown;
  }
 }
 if(!intervals)throw new Error('Not enough historical readings');
 out.partial=intervals*5!==end;out.through=`${String(Math.floor(last/60)).padStart(2,'0')}:${String(last%60).padStart(2,'0')}`;
 out.mix=mix;
 out.selfSufficiency=null;
 if(out.home>0&&!out.partial){const lo=100*(out.sources.solar+solarBattery)/out.home, hi=Math.min(100,lo+100*(unknownBattery+out.sources.unknown)/out.home);out.selfRange=[lo,hi];if(hi-lo<0.5)out.selfSufficiency=lo;}

 return out;
};
