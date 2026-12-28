(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.SOCRegionalDegradationEngine=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const PERIOD_MS=900000,STALE_MS=1800000,BASELINE_COUNT=4;
const METRICS={traffic:'Total Traffic(Byte)',tcp:'TCP Connection Success Rate (Included RST)(%)',e2e:'E2E Delay(ms)',dlLoss:'Downlink TCP Packet Loss Rate(%)',ulLoss:'Uplink TCP Packet Loss Rate(%)'};
const num=v=>v===null||v===undefined||String(v).trim()===''?null:(Number.isFinite(Number(v))?Number(v):null);
const median=a=>{if(!a.length)return null;const s=a.slice().sort((x,y)=>x-y),m=Math.floor(s.length/2);return s.length%2?s[m]:(s[m-1]+s[m])/2;};
const locKey=r=>['CIRCLE','REGION','BRANCH','KABUPATEN'].map(k=>String(r[k]??'').trim().toUpperCase()||'(KOSONG)').join('¦');
function timeOf(r){const t=r.dt instanceof Date?r.dt.getTime():new Date(r.dt||r['15 Minutes']).getTime();return Number.isFinite(t)?Math.floor(t/PERIOD_MS)*PERIOD_MS:null;}
function isBad(k,v,b){if(v===null||b===null)return false;if(k==='traffic'||k==='tcp')return b>0&&(b-v)/b>=.1;if(k==='e2e')return b>0&&(v-b)/b>=.2;if(k==='dlLoss'||k==='ulLoss')return b>0?(v-b)/b>=.1:v>=.1;return false;}
function analyzeLocation(entries,latest){const hist=Object.fromEntries(Object.keys(METRICS).map(k=>[k,[]])),streak=Object.fromEntries(Object.keys(METRICS).map(k=>[k,0]));let prev=null,last=null;
 for(const e of entries){const contiguous=prev!==null&&e.time-prev===PERIOD_MS;if(!contiguous)Object.keys(streak).forEach(k=>streak[k]=0);const bases={},flags=[];
  Object.keys(METRICS).forEach(k=>{const h=hist[k].slice(-4);bases[k]=h.length===4?median(h):null;if(isBad(k,e.values[k],bases[k])){flags.push(k);streak[k]=contiguous?streak[k]+1:1;}else{streak[k]=0;if(e.values[k]!==null)hist[k].push(e.values[k]);}});
  last={...e,streak:{...streak},bases,flags};prev=e.time;
 }
 const sufficient=Object.keys(METRICS).some(k=>last.bases[k]!==null),duration={};Object.keys(METRICS).forEach(k=>duration[k]=last.streak[k]||0);
 const badMetrics=Object.keys(METRICS).filter(k=>duration[k]>0),longest=Math.max(0,...Object.values(duration));
 return {key:locKey(last.row),row:last.row,latestTime:last.time,stale:latest-last.time>STALE_MS,sufficientBaseline:sufficient,badMetrics,durationByMetric:duration,longest,impacted:badMetrics.some(k=>duration[k]>=2),flags:last.flags};
}
function summarize(items,name,kind){const valid=items.filter(x=>!x.stale&&x.sufficientBaseline),stale=items.filter(x=>x.stale).length,insufficient=items.length-valid.length-stale,impacted=valid.filter(x=>x.impacted),impactPct=valid.length?impacted.length/valid.length*100:0,counts={};
 Object.keys(METRICS).forEach(k=>counts[k]=valid.filter(x=>x.durationByMetric[k]>=2).length);
 const grouped={traffic:counts.traffic,tcp:counts.tcp,e2e:counts.e2e,packetLoss:Math.max(counts.dlLoss,counts.ulLoss)},badMetricTypes=Object.keys(grouped).filter(k=>grouped[k]>0),longest=valid.reduce((m,x)=>Math.max(m,x.longest),0),pathA=badMetricTypes.length>=2,pathB=valid.length>0&&impactPct>=10;
 let status='MAINTAIN',level=0,triggerReason='Tidak ada anomali terkonfirmasi.';
 if(!valid.length){status=items.length&&stale===items.length?'STALE DATA':'INSUFFICIENT DATA';level=-1;triggerReason='Tidak ada lokasi valid dengan baseline yang cukup.';}
 else if(pathA||pathB){status='DEGRADED';level=2;triggerReason=[pathA?'≥2 jenis KPI bermasalah selama ≥30 menit':'',pathB?'Impact ≥10% lokasi valid selama ≥30 menit':''].filter(Boolean).join(' · ');}
 else if(valid.some(x=>x.longest>=2)){status='UNDER MONITORING';level=1;triggerReason='Anomali berlangsung ≥30 menit, tetapi belum memenuhi kriteria DEGRADED.';}
 else if(valid.some(x=>x.longest===1)){status='INITIAL';triggerReason='Anomali baru terdeteksi pada satu periode 15 menit.';}
 return {name,kind,validLocations:valid.length,impactedLocations:impacted.length,impactPct,badMetricTypes,longestDurationMinutes:longest*15,staleLocations:stale,insufficientBaseline:insufficient,triggerReason,status,level,lastValidData:valid.length?Math.max(...valid.map(x=>x.latestTime)):null};
}
function analyze(rows,options={}){const staleMs=Number.isFinite(options.staleMs)?options.staleMs:STALE_MS,latest=rows.reduce((m,r)=>{const t=timeOf(r);return t===null?m:Math.max(m,t);},-Infinity);if(!Number.isFinite(latest))return{globalLatest:null,locations:[],regions:[],branches:[]};
 const dedup=new Map();rows.forEach(r=>{const t=timeOf(r);if(t===null)return;const key=locKey(r)+'¦'+t,pop=Object.values(METRICS).filter(c=>num(r[c])!==null).length,old=dedup.get(key);if(!old||pop>old.pop)dedup.set(key,{r,t,pop});});
 const groups=new Map();dedup.forEach(x=>{const k=locKey(x.r);if(!groups.has(k))groups.set(k,[]);groups.get(k).push({time:x.t,row:x.r,values:Object.fromEntries(Object.entries(METRICS).map(([k,c])=>[k,num(x.r[c])]))});});
 const locations=[...groups.values()].map(a=>{a.sort((x,y)=>x.time-y.time);const x=analyzeLocation(a,latest);x.stale=latest-x.latestTime>staleMs;return x;});
 const regionGroupName=value=>{const v=String(value||'').toUpperCase();if(/SUMATERA/.test(v))return'Sumatera';if(/JAWA|JAVA|JAKARTA/.test(v))return'Jawa';if(/KALIMANTAN/.test(v))return'Kalimantan';if(/SULAWESI/.test(v))return'Sulawesi';if(/BALI NUSRA/.test(v))return'Bali & Nusa Tenggara';if(/MAPA|PAPUA/.test(v))return'Papua';return'';};
 const regions=['Sumatera','Jawa','Kalimantan','Sulawesi','Bali & Nusa Tenggara','Papua'].map(n=>summarize(locations.filter(x=>regionGroupName(x.row.REGION)===n),n,'REGION')).filter(x=>x.validLocations||x.staleLocations||x.insufficientBaseline);
 const keys=[...new Set(locations.map(x=>regionGroupName(x.row.REGION)+'¦'+String(x.row.BRANCH||'').trim()).filter(k=>!k.startsWith('¦')))].sort();
 const branches=keys.map(k=>{const [region,branch]=k.split('¦');return {...summarize(locations.filter(x=>regionGroupName(x.row.REGION)===region&&String(x.row.BRANCH||'').trim()===branch),branch||'(Branch kosong)','BRANCH'),region};});
 return{globalLatest:latest,locations,regions,branches};
}
return{analyze,median,isBad,PERIOD_MS,STALE_MS,BASELINE_COUNT,METRICS};
});