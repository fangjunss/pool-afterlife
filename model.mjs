export const HOUR = 3600;
export const THRESHOLD = 100;
export const ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const numeric = (v) => (typeof v === 'number' || typeof v === 'string' && v.trim() !== '') &&
  Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : null;

export function poolRows(items) {
  const byAddress = new Map();
  for (const item of items) {
    const a = item?.attributes;
    if (!a || !ADDRESS.test(a.address) || byAddress.has(a.address)) continue;
    const created = Date.parse(a.pool_created_at) / 1000;
    if (!Number.isFinite(created)) continue;
    byAddress.set(a.address, {address:a.address, name:String(a.name ?? 'Unnamed pool'),
      dex:String(item.relationships?.dex?.data?.id ?? 'Unreported DEX'),
      created, reserveNow:numeric(a.reserve_in_usd), volume24h:numeric(a.volume_usd?.h24)});
  }
  return [...byAddress.values()];
}

export function day7Window(created) {
  const start = Math.ceil(created / HOUR) * HOUR + 168 * HOUR;
  return [start, start + 24*HOUR];
}

export function measureDay7(pool, candles, asOf, threshold = THRESHOLD) {
  const [start,end] = day7Window(pool.created);
  if (asOf < end) return {state:'pending', volume:null, start, end};
  if (!Array.isArray(candles) || !candles.length) return {state:'unknown', volume:null, start, end};
  const seen = new Set();
  let volume=0;
  let observed=0;
  for (const c of candles) {
    const [t,,,,,v] = Array.isArray(c) ? c : [];
    if (!Number.isInteger(t) || t%HOUR !== 0 || t >= end || numeric(v) === null || seen.has(t)) continue;
    seen.add(t);
    if (t < start) continue;
    observed++;
    volume += Number(v);
  }
  if (observed !== 24) {
    // Require every in-window hour, including provider-confirmed empty intervals.
    return {state:'unknown', volume:null, start, end};
  }
  return {state:volume >= threshold ? 'active' : 'below', volume, start, end};
}

export function summarize(rows) {
  const groups = new Map();
  for (const row of rows) {
    const s = groups.get(row.dex) ?? {dex:row.dex,total:0,active:0,below:0,noIndexed:0,unknown:0,pending:0};
    s.total++;
    s[row.day7.state]++;
    groups.set(row.dex,s);
  }
  return [...groups.values()].map((s) => {
    const measured = s.active + s.below + s.noIndexed;
    return {...s, measured, rate:measured < 12 ? null : s.active / measured};
  }).sort((a,b) => b.total-a.total || a.dex.localeCompare(b.dex));
}

export const DEXES=['pump-fun','pumpswap','meteora-damm-v2','meteora-dbc','raydium','orca'];
export function weightedSpread(items,max) {
  const ordered=[...items].sort((a,b)=>a.created-b.created||a.address.localeCompare(b.address));
  if(ordered.length<=max)return ordered;
  return Array.from({length:max},(_,i)=>ordered[Math.floor((i+.5)*ordered.length/max)]);
}
export function classifyTrades(day,early,start,end) {
  if(!day?.complete) return {state:'unknown',volume:null,start,end,source:'trades-range',reason:day?.error??'incomplete'};
  if(day.count===0 && !early?.count) return {state:'unknown',volume:null,start,end,source:'trades-range',reason:'no-launch-control'};
  return {state:day.count===0?'noIndexed':day.usd>=THRESHOLD?'active':'below',volume:day.usd,
    start,end,source:'trades-range',tradeCount:day.count,launchObserved:day.count===0?true:null};
}
