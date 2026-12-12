Module.register('MMM-Sunsynk', {
 defaults: {
  // Plant Configuration
  apiRegion: "sunsynk",
  plantId: null,
  authMethod: "rsa",
  batteryCapacityKWh: null,
  showGenerator: false,
  reverseBattery: false,
  reverseGrid: false,

  // General Display Settings
  header: "Sunsynk Energy Flow",
  width: '350px',
  displayMode: "detailed",
  useColour: true,
  showUpdateTime: true,

  // Daily Statistics
  showConsumptionBreakdown: true,
  showDailySummary: true,
  showStatisticsFooter: false,

  // Refresh Intervals (milliseconds)
  updateInterval: 60000, // 1 minute
  dailyUpdateInterval: 300000, // 5 minutes

  // Animation Settings
  animateFlow: true,
  animationSpeed: 2,
  variableAnimationSpeed: true,

  // Power Flow Thresholds (watts)
  solarThresholds: [500,2000,4000],
  gridImportThresholds: [500,2000,5000],
  gridExportThresholds: [500,2000,4000],
  batteryChargeThresholds: [500,2000,3000],
  batteryDischargeThresholds: [500,2000,3000],
  homeThresholds: [500,2000,5000],
  generatorThresholds: [500,2000,5000],

  // Development and Diagnostics
  debug: false,
  demoMode: false,
 },
 getStyles(){return ['MMM-Sunsynk.css'];},
 start(){this.sendSocketNotification('SUNSYNK_START',{id:this.identifier,displayMode:this.config.displayMode,batteryCapacityKWh:this.config.batteryCapacityKWh,updateInterval:this.config.updateInterval,demoMode:this.config.demoMode,apiRegion:this.config.apiRegion,plantId:this.config.plantId,authMethod:this.config.authMethod,debug:this.config.debug,dailyUpdateInterval:this.config.dailyUpdateInterval,reverseBattery:this.config.reverseBattery,reverseGrid:this.config.reverseGrid,showDailySummary:this.config.showDailySummary,showConsumptionBreakdown:this.config.showConsumptionBreakdown});},
 socketNotificationReceived(n,p){if(p.id!==this.identifier)return;if(n==='SUNSYNK_DATA'){this.reading=p;this.error=null;}else if(n==='SUNSYNK_ERROR')this.error=p.error;else return;this.updateDom();},
 getHeader(){const c=this.config;const header=typeof this.data?.header==='string'?this.data.header:(typeof c.header==='string'?c.header:'Sunsynk Energy Flow');if(!header.trim())return '';const stamp=this.reading?.at;return header+(stamp&&c.showUpdateTime?' ('+new Date(stamp).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false})+')':'');},
 getDom(){const c=this.config,r=this.reading,root=document.createElement('div');root.className='sunsynk'+(c.useColour?'':' mono');root.style.width=c.width;const add=(tag,cls,t,parent=root)=>{const e=document.createElement(tag);e.className=cls;e.textContent=t;parent.append(e);return e;};const host=document.getElementById(this.identifier);if(host){host.style.width=c.width;host.style.maxWidth='100%';}if(!r){add('div','status',this.error||'Connecting to Sunsynk…');return root;}
 const d={...r.data};if(c.reverseBattery&&d.battery!==null)d.battery*=-1;if(c.reverseGrid&&d.grid!==null)d.grid*=-1;
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox',`0 0 360 ${c.showGenerator?190:150}`);root.append(svg);const el=(tag,a,t,parent=svg)=>{const e=document.createElementNS(svg.namespaceURI,tag);for(const [k,v] of Object.entries(a))e.setAttribute(k,v);if(t!==undefined)e.textContent=t;parent.append(e);return e;};const path=(p,stroke='#bbb',w=1.4)=>el('path',{d:p,fill:'none',stroke,'stroke-width':w,'stroke-linejoin':'round','stroke-linecap':'round'});const txt=(x,y,t,size=12,fill='#bbb')=>el('text',{x,y,fill,'font-size':size},t);const watts=v=>!Number.isFinite(v)?'—':Math.abs(v)<1000?Math.round(Math.abs(v))+' W':(Math.abs(v)/1000).toFixed(Math.abs(v)>=100? (Math.abs(v)>=100000?0:2):2)+' kW';const green='#81c784',amber='#e5bc60',blue='#64b5f6',purple='#e47d7d',teal='#4db6ac';const palettes={solar:['#518557','#58965d','#81c784','#56ed65'],gridImport:['#e6a0a0','#e47d7d','#ed5555','#ff3030'],gridExport:['#49834a','#65ae59','#83d96a','#a0f77a'],batteryCharge:['#47799e','#498dc0','#64b5f6','#57caff'],batteryDischarge:['#967b43','#b38d3d','#e5bc60','#ffda42'],home:['#777777','#aaaaaa','#dddddd','#ffffff'],generator:['#777777','#aaaaaa','#dddddd','#ffffff']};
 const level=(key,v)=>{const defaults=this.defaults?.[key+'Thresholds']||({solar:[500,2000,4000],gridExport:[500,2000,4000],batteryCharge:[500,2000,3000],batteryDischarge:[500,2000,3000]}[key]||[500,2000,5000]);const t=c[key+'Thresholds'];const valid=Array.isArray(t)&&t.length===3&&t.every((n,i)=>Number.isFinite(n)&&n>0&&(!i||n>t[i-1]));return (valid?t:defaults).filter(n=>Math.abs(v)>=n).length;};
 const colour=(key,v)=>palettes[key][level(key,v)];const gridKey=d.grid<0?'gridExport':'gridImport',batteryKey=d.battery<0?'batteryCharge':'batteryDischarge';const gridColour=colour(gridKey,d.grid),batteryColour=colour(batteryKey,d.battery);
 const flow=(p,v,key,reverse=false)=>{const active=Number.isFinite(v)&&Math.abs(v)>0&&!this.error;const col=colour(key,v);const line=path(p,active?col:'#444',1.5);if(!active)return;const g=el('g',{});el('path',{d:'M-8 -4L-4 0L-8 4 M-2 -4L2 0L-2 4',stroke:col,fill:'none','stroke-width':1.7,transform:reverse?'rotate(180)':''},undefined,g);if(c.animateFlow){const factor=c.variableAnimationSpeed?[1.6,1,.75,.55][level(key,v)]:1;el('animateMotion',{path:p,dur:Math.max(.5,(Number(c.animationSpeed)||2)*factor)+'s',repeatCount:'indefinite',rotate:'auto',keyPoints:reverse?'1;0':'0;1',keyTimes:'0;1',calcMode:'linear'},undefined,g);}else{const mid=line.getPointAtLength(line.getTotalLength()/2);const next=line.getPointAtLength(line.getTotalLength()/2+.1);g.setAttribute('transform',`translate(${mid.x} ${mid.y}) rotate(${Math.atan2(next.y-mid.y,next.x-mid.x)*180/Math.PI})`);}};
 flow('M24 49 V55 Q24 62 34 62 H151',d.solar,'solar');flow('M334 49 V55 Q334 62 324 62 H209',d.grid,gridKey,d.grid<0);flow('M24 99 V90 Q24 79 34 79 H151',d.battery,batteryKey,d.battery<0);flow('M209 79 H324 Q334 79 334 90 V99',d.home,'home');
 el('circle',{cx:24,cy:13,r:8,fill:'none',stroke:green});path('M24 2V0 M12 6L8 2 M36 6L40 2 M10 19H38L46 40H2Z M6 29H42 M20 19L17 40 M29 19L32 40 M24 40V46');path('M334 3L316 46 M334 3L352 46 M324 23H344 M317 14H351L334 3Z M311 31H357L334 19Z M324 23L346 40 M344 23L322 40 M322 40L352 46 M346 40L316 46');el('rect',{x:158,y:45,width:44,height:55,rx:5,fill:'none',stroke:'#bbb'});el('circle',{cx:180,cy:61,r:8,fill:'none',stroke:'#bbb'});path('M164 75H196V94H164Z M164 100V105 M174 100V105 M186 100V105 M196 100V105');txt(161,117,'Inverter',9);el('rect',{x:11,y:105,width:27,height:40,rx:3,fill:'none',stroke:'#bbb'});path('M18 105V101H31V105');if(Number.isFinite(d.soc)){const h=32*Math.max(0,Math.min(100,d.soc))/100;el('rect',{x:15,y:141-h,width:19,height:h,fill:green,rx:1});}path('M309 120L334 99L359 120 M314 116V145H354V116 M329 145V129H339V145');
 const reading=(x,y,label,v,col)=>{txt(x,y,label,11);const t=watts(v);txt(x,y+17,t,t.length>9?11:14,Number.isFinite(v)&&v!==0?col:'#888');};reading(54,14,'Solar',d.solar,colour('solar',d.solar));reading(224,14,'Grid',d.grid,gridColour);reading(54,111,'Battery',d.battery,batteryColour);reading(224,111,'Home',d.home,colour('home',d.home));txt(54,143,Number.isFinite(d.soc)?d.soc+'%':'—',12,green);if(c.showGenerator){flow('M180 145 V124',d.generator,'generator');reading(195,160,'Generator',d.generator,teal);}
 const daily=r.daily||{}, compact=c.displayMode==='compact';const kwh=v=>Number.isFinite(v)?v.toFixed(2)+' kWh':'—';
 if(c.displayMode!=='flow'){
 if(c.showConsumptionBreakdown){const h=add('div','section','');add('span','','Consumption today',h);add('strong','',kwh(daily.home),h);const bar=document.createElement('div');bar.className='bar';const legend=document.createElement('div');legend.className='compact-legend';
 for(const [key,name,col] of [['solar','Solar',green],['battery','Battery',amber],['grid','Grid',purple],['generator','Generator',teal],['unknown','Unallocated','#888']]){const v=daily.sources?.[key];if((key==='generator'||key==='unknown')&&(!Number.isFinite(v)||v<0.005))continue;const pct=Number.isFinite(v)&&daily.home>0?v/daily.home*100:null; if(compact){const item=add('span','',name+' '+(pct===null?'—':Math.round(pct)+'%'),legend);item.style.color=col;}else{const row=add('div','source','');add('span','',name,row);const val=add('span','',kwh(v),row);val.style.color=col;add('span','percent',pct===null?'—':pct.toFixed(1)+'%',row);}if(pct!==null){const seg=add('span','','',bar);seg.style.width=pct+'%';seg.style.background=col;}}
 if(bar.children.length)root.append(bar);if(compact)root.append(legend);}
 if(c.showDailySummary){const s=add('div','summary'+(compact?' compact-summary':''),'');for(const [key,name,col] of [['solar','Generated',green],['imported','Imported',purple],['exported','Exported','#83d96a'],['charged','Charged',blue],['discharged','Discharged',amber],['selfSufficiency','Self-sufficient',green]]){if(compact&&['charged','discharged'].includes(key))continue;const cell=add('div','','',s);add('span','',name,cell);let value=kwh(daily[key]);if(key==='selfSufficiency')value=Number.isFinite(daily[key])?'~'+daily[key].toFixed(1)+'%':Array.isArray(daily.selfRange)?Math.floor(daily.selfRange[0])+'–'+Math.ceil(daily.selfRange[1])+'%':'—';const v=add('strong','',value,cell);v.style.color=col;}}
 if(c.showStatisticsFooter&&(c.showDailySummary||c.showConsumptionBreakdown))add('div','status',daily.estimated?'Estimated'+(daily.through?' · '+daily.through:'')+(daily.interpolated?' · '+daily.interpolated+' gap'+(daily.interpolated===1?'':'s')+' estimated':'')+(daily.partial?' · incomplete':'')+(r.dailyError?' · stale':''):'Daily data unavailable');}
 if(this.error||r.demo)add('div','status',this.error?'Stale: '+this.error:'Demo data');return root;}
});
