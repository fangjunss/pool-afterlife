import {writeFile,rename,mkdir} from 'node:fs/promises';
import {setTimeout as sleep} from 'node:timers/promises';
import {poolRows,measureDay7,day7Window,HOUR,THRESHOLD,DEXES,weightedSpread,classifyTrades} from './model.mjs';
const key=process.env.CG_PRO_API_KEY?.trim();
const base=key?'https://pro-api.coingecko.com/api/v3/onchain':'https://api.geckoterminal.com/api/v2';
const headers=key?{'x-cg-pro-api-key':key}:{accept:'application/json'};
const pages=Math.max(1,Math.min(3,Math.trunc(Number(process.env.POOL_PAGES))||2));
const cap=Math.max(1,Math.min(12,Math.trunc(Number(process.env.POOL_PER_STRATUM))||6));
const asOf=Math.floor(Date.now()/1000);
let calls=0;
async function get(path,query) {
  const url=new URL(base+path);url.search=new URLSearchParams(query);
  for(let i=0;i<2;i++){
    calls++; const r=await fetch(url,{headers,redirect:'error',signal:AbortSignal.timeout(12000)});
    if(r.ok)return r.json();
    if(i===0&&[429,502,503,504].includes(r.status)){await sleep(2400);continue;}
    throw Error('HTTP '+r.status);
  }
}
async function trades(p,from,to,maxPages){
  let cursor=null,count=0,usd=0;
  const seen=new Set(),seenCursors=new Set();
  try{
    for(let i=0;i<maxPages;i++){
      const b=await get('/networks/solana/pools/'+p.address+'/trades/range',
        {from,to:to-1,per_page:100,include_anomalous:'false',...(cursor?{cursor}:{})});
      if(!Array.isArray(b.data)||!b.meta||!Object.hasOwn(b.meta,'next_cursor'))throw Error('invalid-response');
      for(const t of b.data){
        const a=t.attributes??{},ts=Date.parse(a.block_timestamp)/1000,v=a.volume_in_usd;
        if(!Number.isFinite(ts)||ts<from||ts>=to||typeof t.id!=='string'||!t.id||v==null||v===''||!Number.isFinite(Number(v))||Number(v)<0||a.is_anomalous===true)throw Error('invalid-trade');
        if(seen.has(t.id))continue;
        seen.add(t.id);count++;usd+=Number(v);
      }
      cursor=b.meta.next_cursor;
      if(cursor===null||cursor==='')return {complete:true,count,usd};
      if(typeof cursor!=='string'||seenCursors.has(cursor))throw Error('invalid-cursor');
      seenCursors.add(cursor);
      if(i+1<maxPages)await sleep(250);
    }
    return {complete:false,count,usd,error:'page-cap'};
  }catch(e){return {complete:false,count,usd,error:e.message};}
}
async function snapshot(){
  const strata=[],inventory=new Map(),selected=[];
  if(key){
    for(const dex of DEXES)for(const lower of [193,199,205,211]){
      const upper=lower+6,raw=[];
      let truncated=false;
      for(let page=1;page<=pages;page++){
        const b=await get('/pools/megafilter',{networks:'solana',dexes:dex,pool_created_hour_min:lower,pool_created_hour_max:upper,sort:'pool_created_at_desc',page});
        if(!Array.isArray(b.data))throw Error('Invalid cohort response');
        raw.push(...b.data);
        if(b.data.length<20)break;
        truncated=page===pages;await sleep(220);
      }
      const items=poolRows(raw).filter(p=>p.dex===dex&&p.created>=asOf-upper*HOUR&&p.created<asOf-lower*HOUR&&day7Window(p.created)[1]<=asOf);
      for(const p of items)inventory.set(p.address,p);
      const picks=weightedSpread(items,cap);
      selected.push(...picks);
      strata.push({dex,ageFromHours:lower,ageToHours:upper,captured:items.length,selected:picks.length,truncated});
    }
  } else {
    for(let page=1;page<=pages;page++){
       const b=await get('/networks/solana/new_pools',{page});
       if(!Array.isArray(b.data))throw Error('Invalid discovery response');
       for(const p of poolRows(b.data))if(p.created<=asOf)inventory.set(p.address,p);
       if(b.data.length<20)break;await sleep(2300);
    }
    selected.push(...inventory.values());
  }
  if(!selected.length)throw Error('No eligible Solana pools; snapshot unchanged');
  const rows=new Array(selected.length);
  let cursor=0;
  await Promise.all(Array.from({length:key?4:1},async ()=>{
    for(;;){
      const i=cursor++,p=selected[i];if(!p)return;
      let day7=measureDay7(p,null,asOf);
      if(key){
        const [start,end]=day7Window(p.created);
        const day=await trades(p,start,end,8);
        const early=day.complete&&day.count===0?await trades(p,Math.floor(p.created),Math.floor(p.created)+HOUR,1):null;
        day7=classifyTrades(day,early,start,end);
      }
      rows[i]={...p,day7};
      if(key)await sleep(240);
    }
  }));
  if(key&&rows.every(r=>r.day7.state==='unknown'))throw Error('No measurable historical pool; snapshot unchanged');
  const output={schema:2,asOf,provider:key?'CoinGecko Onchain API':'CoinGecko / GeckoTerminal API',mode:key?'historical-cohort':'recent-only',
    threshold:THRESHOLD,eligibleCount:inventory.size,selectedCount:rows.length,strata,rows};
  await mkdir('public',{recursive:true});
  await writeFile('public/snapshot.json.tmp',JSON.stringify(output,null,2)+'\n');
  await rename('public/snapshot.json.tmp','public/snapshot.json');
  console.log(JSON.stringify({mode:output.mode,calls,pools:rows.length,strata:strata.length,states:Object.fromEntries(['active','below','noIndexed','unknown','pending'].map(k=>[k,rows.filter(r=>r.day7.state===k).length]))}));
}
try{await snapshot()}catch(e){console.error('Refresh failed: '+e.message);process.exitCode=1;}
