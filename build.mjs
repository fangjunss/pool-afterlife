import {readFile,writeFile,copyFile,mkdir} from 'node:fs/promises';
const r=await readFile('public/snapshot.json','utf8');
const s=JSON.parse(r);
if(s.schema!==2||s.mode!=='historical-cohort'||!s.rows.some(x=>x.day7.state!=='unknown'))throw Error('No verified historical snapshot');
const released={schema:s.schema,mode:s.mode,asOf:s.asOf,provider:s.provider,
  threshold:s.threshold,eligibleCount:s.eligibleCount,selectedCount:s.selectedCount,strata:s.strata,publicExhibit:true,
  rows:s.rows.map(p=>({address:p.address,name:p.address.slice(0,6)+'…'+p.address.slice(-5),dex:p.dex,created:p.created,
    reserveNow:null,volume24h:null,day7:{state:p.day7.state,volume:null,start:p.day7.start,end:p.day7.end}}))};
const html=await readFile('public/index.html','utf8');
const exhibit=html.replace(/<a href="snapshot\.json" download>Download snapshot JSON<\/a>/,'')
  .replace('<th>Reserve at capture</th><th>24h volume at capture</th>','')
  .replace('<script type="module"', '<script id="exhibit" type="application/json">'+JSON.stringify(released).replaceAll('<','\\u003c')+'</script><script type="module"');
await mkdir('dist',{recursive:true});
await writeFile('dist/index.html',exhibit);
for(const name of ['app.mjs','style.css'])await copyFile('public/'+name,'dist/'+name);
await copyFile('model.mjs','dist/model.mjs');
console.log('Static exhibit ready in dist/ (no raw dataset, Key, volume or reserve fields).');
