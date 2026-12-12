import test from 'node:test';
import assert from 'node:assert/strict';
import {poolRows,day7Window,measureDay7,summarize,HOUR,classifyTrades,weightedSpread} from '../model.mjs';
const p={created:1};
const [start,end]=day7Window(p.created);
const v=(hour,vol)=>[hour,1,1,1,1,vol];
const zeroes=()=>Array.from({length:24},(_,i)=>v(start+i*HOUR,0));
test('window starts at the next whole UTC hour plus 7 days',()=>{assert.equal(start,169*HOUR);assert.equal(end-start,24*HOUR)});
test('the full 24-hour window must have elapsed',()=>assert.equal(measureDay7(p,[v(start,100)],end-1).state,'pending'));
test('window edges and duplicate candles are not double counted',()=>assert.deepEqual(measureDay7(p,[v(start-3600,999),v(start,60),v(start,60),v(end-3600,40),v(end,999),...zeroes()],end),{state:'active',volume:100,start,end}));
test('positive, zero and missing observations are different',()=>{
  assert.equal(measureDay7(p,zeroes(),end).state,'below');
  assert.equal(measureDay7(p,[v(start,null),...zeroes().slice(1)],end).state,'unknown');
  assert.equal(measureDay7(p,[v(start-3600,100)],end).state,'unknown');
  assert.equal(measureDay7(p,null,end).volume,null);
});
test('pool inventory validates addresses and distinguishes zero reserve from missing',()=>{
  const address='A9BzEsALfayQEPsmsShTED2jpTBcTq3BA2xWWiKswzKX';
  const item={attributes:{address,pool_created_at:'2026-12-12T11:35:02Z',reserve_in_usd:'0'}};
  const output=poolRows([item,item,{attributes:{...item.attributes,address:'javascript:'}}]);
  assert.equal(output.length,1);assert.equal(output[0].reserveNow,0);assert.equal(output[0].volume24h,null);
});
test('low n is hidden; unknown does not dilute measured rate',()=>{
  const row=(state)=>({dex:'test',day7:{state}});
  assert.equal(summarize([row('active'),row('unknown')])[0].rate,null);
  assert.deepEqual(summarize(['active','active','below','below','below','unknown','pending'].map(row))[0],
    {dex:'test',total:7,active:2,below:3,unknown:1,pending:1,measured:5,noIndexed:0,rate:null});
});

test('confirmed empty range needs launch-hour evidence',()=>{
  const empty={complete:true,count:0,usd:0};
  assert.equal(classifyTrades(empty,{count:1},start,end).state,'noIndexed');
  assert.equal(classifyTrades(empty,{count:0},start,end).state,'unknown');
  assert.equal(classifyTrades({complete:false,count:120,usd:200},null,start,end).state,'unknown');
});
test('trade window applies the USD threshold',()=>{
  assert.equal(classifyTrades({complete:true,count:2,usd:100},null,start,end).state,'active');
  assert.equal(classifyTrades({complete:true,count:2,usd:99.99},null,start,end).state,'below');
});
test('deterministically spreads picks over observed stratum',()=>{
 const options=Array.from({length:30},(_,created)=>({created,address:String(created)}));
 assert.deepEqual(weightedSpread(options.reverse(),3).map(x=>x.created),[5,15,25]);
});
test('known no-indexed is in measured denominator but unknown is not',()=>{
 const states=['active','active',...Array(10).fill('noIndexed'),'unknown'];
 const [g]=summarize(states.map(state=>({dex:'x',day7:{state}})));
 assert.equal(g.rate,2/12);assert.equal(g.measured,12);
});
