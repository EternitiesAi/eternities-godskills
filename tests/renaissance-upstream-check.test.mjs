import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {checkUpstreams} from '../product/lib/upstream-check.mjs';

const registry=JSON.parse(await readFile(new URL('../product/upstream/registry.json',import.meta.url)));
test('upstream checks only use read-only GitHub URLs and distinguish head movement from changed skill bodies',async()=>{
  const source=registry.sources[0],requests=[];
  const report=await checkUpstreams(registry,{sourceId:source.id,deep:true,fetchImpl:async(url,opts)=>{
    requests.push([url,opts]);assert.equal(new URL(url).origin,'https://api.github.com');assert.equal(opts.method,'GET');assert.equal(opts.redirect,'error');
    if(url.includes('/commits?'))return {ok:true,json:async()=>[{sha:'a'.repeat(40),commit:{committer:{date:'2026-12-14T00:00:00Z'}}}]};
    const skill=source.skills.find(skill=>url.includes('/contents/'+skill.path.split('/').map(encodeURIComponent).join('/')));
    assert.ok(skill);return {ok:true,json:async()=>({type:'file',sha:skill===source.skills[0]?'b'.repeat(40):skill.blobSha})};
  }});
  assert.equal(report.sourceCount,1);assert.equal(report.changedSources,1);assert.equal(report.changedSkills,1);assert.equal(report.errors,0);assert.equal(requests.length,source.skills.length+1);
  assert.ok(requests.every(([,opts])=>!Object.hasOwn(opts.headers,'Authorization')));
});
test('upstream errors stay visible and do not mutate the pinned registry',async()=>{
  const source=registry.sources[0],before=JSON.stringify(registry);
  const rateLimit=await checkUpstreams(registry,{sourceId:source.id,fetchImpl:async()=>({ok:false,status:403})});
  assert.equal(rateLimit.errors,1);assert.equal(rateLimit.sources[0].status,'error');assert.match(rateLimit.sources[0].error,/403/);
  assert.equal(JSON.stringify(registry),before);
  const missing=await checkUpstreams(registry,{sourceId:source.id,deep:true,fetchImpl:async url=>url.includes('/commits?')?{ok:true,json:async()=>[{sha:source.commit}]}:{ok:false,status:404}});
  assert.equal(missing.changedSkills,source.skills.length);assert.ok(missing.sources[0].skills.every(skill=>skill.status==='missing'));
  await assert.rejects(()=>checkUpstreams(registry,{sourceId:'unknown'}),/Unknown source/);
  await assert.rejects(()=>checkUpstreams(registry,{concurrency:20}),/Concurrency/);
});
test('deep checks respect a public request budget and expose unresolved entries',async()=>{
  const source=registry.sources[0];let requests=0;
  const report=await checkUpstreams(registry,{sourceId:source.id,deep:true,maxRequests:2,fetchImpl:async url=>{
    requests++;
    return url.includes('/commits?')?{ok:true,json:async()=>[{sha:source.commit}]}:{ok:true,json:async()=>({type:'file',sha:source.skills[0].blobSha})};
  }});
  assert.equal(requests,2);assert.equal(report.requests,2);assert.equal(report.incompleteSources,1);
  assert.ok(report.sources[0].skills.some(skill=>skill.status==='not-checked'));
});
