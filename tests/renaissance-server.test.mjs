import test from 'node:test';
import assert from 'node:assert/strict';
import {request} from 'node:http';
import {fileURLToPath} from 'node:url';
import {startStudio} from '../product/lib/server.mjs';

const root=fileURLToPath(new URL('../product/',import.meta.url));
function raw(url,options={}) {
  return new Promise((resolve,reject)=>{
    const req=request(url,options,res=>{const chunks=[];res.on('data',chunk=>chunks.push(chunk));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,text:Buffer.concat(chunks).toString()}));});
    req.on('error',reject);req.end(options.body);
  });
}
test('Studio serves verified real catalog, skills, missions, search and composition',async t=>{
  const studio=await startStudio({root,port:0});t.after(()=>studio.close());
  const home=await raw(studio.url);
  assert.equal(home.status,200);assert.match(home.text,/Godskills/i);
  assert.match(home.headers['content-security-policy'],/frame-ancestors 'none'/);
  const data=JSON.parse((await raw(studio.url+'/api/catalog')).text);
  assert.equal(data.releaseId,studio.releaseId);assert.ok(data.skills.length>=103);
  const item=data.skills.find(skill=>skill.id==='api-contract-design-and-evolution');
  assert.ok(item.estimatedTokens>0);
  const inspection=JSON.parse((await raw(studio.url+'/api/skill/'+item.id)).text);
  assert.match(inspection.content,/^---\s*\n/);assert.ok(inspection.provenance.length);
  const missions=JSON.parse((await raw(studio.url+'/api/packs')).text);
  assert.ok(missions.missions.length>=8);assert.deepEqual(missions.missions,missions.packs);
  const search=JSON.parse((await raw(studio.url+'/api/search?q=API%20contract&limit=3')).text);
  assert.ok(search.results.some(skill=>skill.id===item.id));
  const selection=await raw(studio.url+'/api/plan',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({ids:[item.id],budget:10000})});
  assert.equal(selection.status,200);
  const plan=JSON.parse(selection.text);assert.equal(plan.skills[0].id,item.id);assert.ok(plan.markdown.includes(inspection.content));
  assert.equal(plan.authority,'none');assert.equal(plan.activation,'none');
});
test('Studio rejects remote binding, host rebinding, cross-origin calls and arbitrary file paths',async t=>{
  await assert.rejects(()=>startStudio({root,host:'0.0.0.0',port:0}),/loopback/);
  const studio=await startStudio({root,port:0});t.after(()=>studio.close());
  assert.equal((await raw(studio.url,{headers:{host:'evil.example'}})).status,403);
  assert.equal((await raw(studio.url+'/api/catalog',{headers:{origin:'https://evil.example'}})).status,403);
  assert.equal((await raw(studio.url+'/api/catalog',{headers:{'sec-fetch-site':'cross-site'}})).status,403);
  for(const path of ['/package.json','/release.json','/skills/api-contract-design-and-evolution/SKILL.md','/api/skill/..%2F..%2Fpackage.json']) {
    assert.ok([400,404].includes((await raw(studio.url+path)).status));
  }
  assert.equal((await raw(studio.url+'/api/plan',{method:'POST',headers:{'content-type':'text/plain'},body:'{}'})).status,415);
  assert.equal((await raw(studio.url+'/api/catalog',{method:'DELETE'})).status,405);
  assert.equal((await raw(studio.url+'/api/skill/no-such-skill')).status,404);
});
test('Studio enforces bounded JSON input and validates options',async t=>{
  const studio=await startStudio({root,port:0});t.after(()=>studio.close());
  const post=body=>raw(studio.url+'/api/plan',{method:'POST',headers:{'content-type':'application/json'},body});
  assert.equal((await post('{')).status,400);
  assert.equal((await post('[]')).status,400);
  assert.equal((await post(JSON.stringify({execute:'shell'}))).status,400);
  assert.equal((await post(JSON.stringify({ids:['unknown'],budget:6000}))).status,400);
  assert.equal((await post(JSON.stringify({query:'x'.repeat(33000)}))).status,413);
  const head=await raw(studio.url,{method:'HEAD'});assert.equal(head.status,200);assert.equal(head.text,'');
});
