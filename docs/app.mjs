import {summarize,ADDRESS} from './model.mjs';
const el=(id)=>document.getElementById(id);
const make=(tag,content,cls)=>{
  const n=document.createElement(tag);
  if(content!==undefined) n.textContent=content;
  if(cls) n.className=cls;
  return n;
};
const usd=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0});
const money=(v)=>v===null?'—':usd.format(v);
const date=(v)=>new Date(v*1000).toISOString().replace('T',' ').slice(0,16);
const states={active:'Active',below:'Traded under $100',noIndexed:'No indexed swaps',unknown:'Unknown',pending:'Pending'};
async function run(){
  const exhibit=el('exhibit');
  const r=exhibit?null:await fetch('./snapshot.json',{cache:'no-store'});
  if(r&&!r.ok) throw Error('Snapshot not found');
  const s=exhibit?JSON.parse(exhibit.textContent):await r.json();
  if(s.schema!==2 || !Array.isArray(s.rows) || !s.rows.length || !Number.isFinite(s.asOf)) throw Error('Invalid snapshot');
  const groups=summarize(s.rows);
  const byState=(state)=>s.rows.filter(x=>x.day7.state===state).length;
  const historic=s.mode==='historical-cohort';
  const measured=byState('active')+byState('below')+byState('noIndexed');
  el('source').textContent=s.provider+' · captured '+date(s.asOf)+' UTC';
  el('mode').textContent=historic?
    'Historical cohort · '+s.selectedCount+' sampled / '+s.eligibleCount+' captured eligible across '+s.strata.filter(x=>x.selected).length+' non-empty age × DEX groups':
    'Recent discovery sample only · no mature day-7 cohort in this snapshot.';
  const cards=historic?[[s.rows.length,'Sampled pools'],[measured,'Measured at day 7'],[byState('active'),'At least $100 traded'],[byState('noIndexed'),'No indexed swaps']]:
    [[s.rows.length,'Recent pools'],[groups.length,'DEXs represented'],[byState('pending'),'Awaiting day 7'],['—','Day-7 rate']];
  for(const [value,label] of cards){
    const n=make('div',undefined,'card'); n.append(make('b',value),make('span',label)); el('metrics').append(n);
  }
  el('comparison-note').textContent=historic?'Sample rate = active / measured (not a DEX ranking). No-indexed and unknown are separate.':
    'A CoinGecko historical cohort is required to compare day-7 activity. The discovery snapshot below is real data, not a simulated history.';
  if(historic) for(const g of groups){
    const group=make('div',undefined,'group');
    const top=make('div',undefined,'group-head');
    top.append(make('strong',g.dex),make('span',g.rate===null?'Rate not shown':Math.round(g.rate*100)+'% active'));
    const p=make('progress');p.max=Math.max(1,g.measured);p.value=g.active;
    p.setAttribute('aria-label',g.active+' active out of '+g.measured+' measured for '+g.dex);
    group.append(top,p,make('small',g.active+' active · '+g.below+' traded below threshold · '+g.noIndexed+' no indexed · '+g.unknown+' unknown · '+g.pending+' pending · '+g.measured+'/'+g.total+' measured'));
    el('groups').append(group);
  }
  for(const g of groups){const o=make('option',g.dex);o.value=g.dex;el('dex').append(o);}
  function render(){
    const rows=s.rows.filter(p=>!el('dex').value || p.dex===el('dex').value);
    el('rows').replaceChildren(...rows.map(p=>{
      const tr=make('tr'); const td=make('td');
      if(ADDRESS.test(p.address)){
        const a=make('a',p.name);a.href='https://www.geckoterminal.com/solana/pools/'+p.address;td.append(a);
      }else td.textContent=p.name;
      tr.append(td,...[p.dex,date(p.created),...(s.publicExhibit?[]:[money(p.reserveNow),money(p.volume24h)]),
        states[p.day7.state]+(p.day7.volume===null?'':' · '+money(p.day7.volume))].map(x=>make('td',x)));
      return tr;
    }));
  }
  el('dex').addEventListener('change',render);render();el('app').hidden=false;
}
run().catch(()=>{el('source').textContent='No snapshot available. Run npm run refresh, then reload.';});
