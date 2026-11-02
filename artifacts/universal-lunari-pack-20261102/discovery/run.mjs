// usage: node run.mjs <packRoot> <queries.json> <out.json>
import {readFile,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
const [root,qf,out]=process.argv.slice(2);
const qs=JSON.parse(await readFile(qf,'utf8'));const rows=[];
for(const {q,ok} of qs){
  const r=JSON.parse(execFileSync(process.execPath,[`${root}/bin/godskills.mjs`,'search',q,'--limit','3'],{encoding:'utf8'}));
  const top=r.results.map(x=>x.id);const hit=ok?top.some(id=>ok.includes(id)):null;
  rows.push({q,ok,top,hit});
}
await writeFile(out,JSON.stringify(rows,null,1));
for(const r of rows)console.log(`${r.hit===null?'?':r.hit?'HIT ':'MISS'} | ${r.q} | ${r.top.join(', ')||'(none)'}`);
console.log(`hits ${rows.filter(r=>r.hit).length}/${rows.length}`);
