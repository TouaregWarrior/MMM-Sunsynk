const NodeHelper = require('node_helper');
const calculateDaily = require('./daily');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
// Only allow known diagnostic phrases; never echo arbitrary server content.
function diagnostic(x) {
 const code = String(x?.code ?? x?.error ?? 'unknown');
 const safeCode = /^(?:-?\d{1,8}|invalid_grant|invalid_request|unauthorized_client|access_denied|invalid_client|server_error)$/.test(code) ? code : 'unknown';
 const msg = String(x?.msg ?? x?.message ?? x?.error_description ?? '').toLowerCase();
 const categories = [/password|credential/, /captcha|verification/, /encrypt|decrypt|rsa|public key/, /region/, /locked|disabled/, /too many|rate limit/, /username|account|user not/, /client|grant/, /parameter|invalid request/];
 const names = ['password/credentials','verification required','encryption/key','region','account locked/disabled','rate limit','account/username','client/grant','request parameters'];
 const matched = categories.findIndex(r=>r.test(msg));
 return 'API code '+safeCode+'; '+(matched<0?'message withheld (unrecognised)':names[matched]);
}
module.exports = NodeHelper.create({
 start(){this.jobs=new Map();},
 socketNotificationReceived(n,c){if(n!=='SUNSYNK_START'||this.jobs.has(c.id))return; const job={c,token:null,plant:null,fail:0};this.jobs.set(c.id,job);this.poll(job);},
 async request(j,url,body){
 const endpoint=url.split('?')[0]; const label=(body?'POST ':'GET ')+j.base+endpoint;
 if(j.c.debug) console.log('[MMM-Sunsynk] '+label);
 let r; try {r=await fetch(j.base+url,{method:body?'POST':'GET',redirect:'error',headers:{Accept:'application/json','Content-Type':'application/json;charset=UTF-8',Origin:j.base.includes('inteless')?'https://pv.inteless.com':'https://www.sunsynk.net',Referer:j.base.includes('inteless')?'https://pv.inteless.com/':'https://www.sunsynk.net/','Accept-Language':'en-GB,en;q=0.9',...(j.token?{Authorization:'Bearer '+j.token}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(20000)});}catch{throw new Error(label+' network failure');}
 let x;try{x=await r.json();}catch{throw new Error(label+' HTTP '+r.status+' non-JSON response');}
 if(!r.ok){const e=new Error(label+' HTTP '+r.status+'; '+diagnostic(x));e.status=r.status;throw e;}
 if(x.success===false||(x.code!==undefined&&!['0','200'].includes(String(x.code))))throw new Error(label+' HTTP '+r.status+'; '+diagnostic(x));
 if(j.c.debug)console.log('[MMM-Sunsynk] '+endpoint+' OK');return x.data??x;
 },
 async login(j,a){
 const method=j.c.authMethod||'rsa'; if(!['auto','rsa','legacy'].includes(method))throw new Error('Invalid authMethod');
 const payload={username:a.username,password:a.password,grant_type:'password',client_id:'csp-web'};
 let t;
 if(method!=='legacy'){
 const nonce=Date.now(),source=j.base.includes('inteless')?'elinter':'sunsynk';
 const sign=crypto.createHash('md5').update(`nonce=${nonce}&source=${source}POWER_VIEW`).digest('hex');
 const key=await this.request(j,'/anonymous/publicKey?'+new URLSearchParams({nonce,source,sign}));
 const raw=typeof key==='string'?key:key?.publicKey??key?.key;
 if(typeof raw!=='string')throw new Error('Unexpected public key response');
 const clean=raw.trim(); const pem=clean.includes('BEGIN ')?clean:'-----BEGIN PUBLIC KEY-----\n'+clean.replace(/\s/g,'')+'\n-----END PUBLIC KEY-----';
 const parsed=crypto.createPublicKey(pem);
 if(j.c.debug)console.log('[MMM-Sunsynk] RSA key accepted; bits='+parsed.asymmetricKeyDetails?.modulusLength);
 const password=crypto.publicEncrypt({key:parsed,padding:crypto.constants.RSA_PKCS1_PADDING},Buffer.from(a.password)).toString('base64');
 const tokenNonce=Date.now();
 const tokenSign=crypto.createHash('md5').update(`nonce=${tokenNonce}&source=sunsynk${raw.slice(0,10)}`).digest('hex');
 if(j.c.debug)console.log('[MMM-Sunsynk] Signed RSA login payload prepared (nonce and sign included)');
 t=await this.request(j,'/oauth/token/new',{...payload,password,source,nonce:tokenNonce,sign:tokenSign});
 
 }
 if(method==='legacy')t=await this.request(j,'/oauth/token',payload);
 j.token=t.access_token;if(!j.token)throw new Error('Login returned no access token');j.expiry=Date.now()+Math.max(30,(Number(t.expires_in)||1800)-60)*1000;console.log('[MMM-Sunsynk] Authentication successful');
 },
 async poll(j){const c=j.c;let delay=Math.max(60000,Number(c.updateInterval)||300000);try{if(c.demoMode){this.sendSocketNotification('SUNSYNK_DATA',{id:c.id,data:{solar:642,grid:1280,battery:523,home:2350,soc:76,generator:0},daily:{home:12.60,solar:8.42,imported:4.20,exported:0.84,charged:5.10,discharged:4.70,selfSufficiency:75,estimated:true,sources:{solar:4.75,battery:4.70,grid:3.15}},at:Date.now(),demo:true});}else{
 const p=path.join(os.homedir(),'.config','mmm-sunsynk','credentials.json');const a=JSON.parse(fs.readFileSync(p,'utf8'));const region=c.apiRegion||'sunsynk';const hosts={sunsynk:'https://api.sunsynk.net',inteless:'https://pv.inteless.com'};if(!Object.hasOwn(hosts,region))throw new Error('Invalid apiRegion');j.base=hosts[region];
 if(typeof a.username!=='string'||typeof a.password!=='string'||!a.username||!a.password)throw new Error('Missing username or password');
 if(!j.token||Date.now()>j.expiry){j.token=null;await this.login(j,a);}
 if(!j.plant){if(c.plantId||a.plantId)j.plant=String(c.plantId||a.plantId);else{const plants=await this.request(j,'/api/v1/plants?page=1&limit=20');const list=plants.infos??plants.records??plants;if(!Array.isArray(list)||!list.length)throw new Error('No plants found');if(list.length!==1)throw new Error('Multiple plants: set plantId in credentials');j.plant=String(list[0].id);}}
 if(c.debug)console.log('[MMM-Sunsynk] Plant selected');
 const date=new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const part=k=>date.find(x=>x.type===k).value;const day=`${part('year')}-${part('month')}-${part('day')}`;
 const f=await this.request(j,'/api/v1/plant/energy/'+encodeURIComponent(j.plant)+'/flow?date='+day);
 const num=k=>f[k]!==null&&f[k]!==undefined&&f[k]!==''&&Number.isFinite(Number(f[k]))?Number(f[k]):null;
 const directed=(v,out,inward)=>v===null?null:out===true&&inward!==true?Math.abs(v):inward===true&&out!==true?-Math.abs(v):v;
 const data={solar:num('pvPower'),grid:directed(num('gridOrMeterPower'),f.gridTo,f.toGrid),battery:directed(num('battPower'),f.batTo,f.toBat),home:num('loadOrEpsPower'),soc:num('soc'),generator:num('genPower')};
 if([data.solar,data.grid,data.battery,data.home].every(v=>v===null))throw new Error('Unrecognised energy flow response');
 if(c.debug)console.log('[MMM-Sunsynk] Live energy flow received');
 if(j.dailyDay!==day){j.daily=null;j.dailyDay=day;j.dailyAttempt=0;}
 if(c.displayMode!=="flow"&&(c.showDailySummary!==false||c.showConsumptionBreakdown!==false)&&Date.now()-(j.dailyAttempt||0)>=Math.max(60000,Number(c.dailyUpdateInterval)||300000)){
  j.dailyAttempt=Date.now();
  try {const id=encodeURIComponent(j.plant);const history=await this.request(j,`/api/v1/plant/energy/${id}/day?lan=en&date=${day}&id=${id}`);const statePath=path.join(os.homedir(),'.config','mmm-sunsynk','origin-'+crypto.createHash('sha256').update(j.base+':'+j.plant).digest('hex').slice(0,20)+'.json');
 let saved={};try{saved=JSON.parse(fs.readFileSync(statePath,'utf8'));}catch{}
 const yesterday=new Date(day+'T12:00:00Z');yesterday.setUTCDate(yesterday.getUTCDate()-1);const prev=yesterday.toISOString().slice(0,10);
 // Recover previous-day origin once per day, even after an overnight shutdown.
 if(j.originBackfillDay!==day){
  j.originBackfillDay=day;
  try{const previous=await this.request(j,`/api/v1/plant/energy/${id}/day?lan=en&date=${prev}&id=${id}`);const result=calculateDaily(previous,c,saved[prev]?.start || null);if(result.through==='23:55'&&!result.partial)saved[prev]={mix:result.mix,through:result.through,start:saved[prev]?.start||null};}catch(e){if(c.debug)console.log('[MMM-Sunsynk] Previous-day origin unavailable: '+e.message);}
  j.previousOrigin=saved[prev]||null;
 }
 j.daily=calculateDaily(history,c,j.previousOrigin);
 try{const tmp=statePath+'.tmp';fs.writeFileSync(tmp,JSON.stringify({[prev]:saved[prev],[day]:{mix:j.daily.mix,through:j.daily.through,start:j.previousOrigin?{mix:j.previousOrigin.mix,through:j.previousOrigin.through}:null}}),{mode:0o600});fs.renameSync(tmp,statePath);}catch{console.warn('[MMM-Sunsynk] Battery origin state not saved');}
 j.dailyError=false;
 try{const totals=await this.request(j,`/api/v1/plant/${id}/realtime?id=${id}`);if(typeof totals.etoday==='number'&&totals.etoday>=0)j.daily.solar=totals.etoday;}catch(e){if(e.status===401||e.status===403)j.token=null;}
 if(c.debug)console.log('[MMM-Sunsynk] Daily statistics calculated; interpolated gaps: '+j.daily.interpolated+'; incomplete: '+j.daily.partial+'; self-sufficiency: '+JSON.stringify(j.daily.selfRange||null));}
  catch(e){j.dailyError=true;if(e.status===401||e.status===403)j.token=null;console.warn('[MMM-Sunsynk] Daily history unavailable: '+e.message);}
 }
 this.sendSocketNotification('SUNSYNK_DATA',{id:c.id,data,daily:j.daily||{},dailyError:j.dailyError,at:Date.now()});}j.fail=0;
 }catch(e){if(e.status===401||e.status===403)j.token=null;j.fail++;delay=Math.min(3600000,Math.max(delay,60000)*Math.pow(2,Math.min(j.fail,5)));this.sendSocketNotification('SUNSYNK_ERROR',{id:c.id,error:e.code==='ENOENT'?'Credentials file missing':e.message.replace(/https?:\/\/\S+/g,'[URL]')});console.warn('[MMM-Sunsynk] Fetch failed:',e.code==='ENOENT'?'Credentials file missing':e.message);}
 j.timer=setTimeout(()=>this.poll(j),delay);},
 stop(){for(const j of this.jobs.values())clearTimeout(j.timer);}
});
