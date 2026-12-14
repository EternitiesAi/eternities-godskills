import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, readFile, writeFile, rm, stat, symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openSkillForge} from '../product/lib/skill-forge.mjs';
import {stableDigest} from '../product/lib/skill-memory.mjs';

const profile={user:'user-a',agent:'raven',project:'weekly-work',version:'1',model:'model-a',tools:['read-file'],runtimes:['node']};
const markdown=`---\nname: private-weekly-evidence-brief\ndescription: Prepare a weekly evidence brief from the selected project notes, preserving source dates and unresolved conflicts.\n---\n\n# Weekly evidence brief\n\nRead only the selected project notes and the stated reporting window. Separate observed results from plans. Group completed work, open decisions and next actions. Link each material claim to its source; disclose any conflicting figures. Produce a concise brief in the user's stated language. Verify dates and links before delivery, and stop if the requested project scope is unresolved.\n`;
const metadata={category:'writing',triggers:['prepare the weekly project evidence brief'],antiTriggers:['write a fictional story'],taskTypes:['communicate','verify'],requirements:{tools:['read-file'],runtimes:[]}};
const input={requestId:'turn-01',task:'Prepare the recurring weekly evidence brief',markdown,metadata,resources:[{path:'references/checks.md',content:'# Review\n\nCheck reporting dates, source identity, disagreements and the next owner.\n'}]};
async function fixture(t,extra={}){
 const base=await mkdtemp(join(tmpdir(),'godskills-forge-'));t.after(()=>rm(base,{recursive:true,force:true}));
 const root=join(base,'product'),stateDir=join(base,'private');await mkdir(root);
 return {base,root,stateDir,forge:await openSkillForge({root,stateDir,profile,...extra})};
}

test('drafts are real private skill packages, idempotent, and inactive until exact review',async t=>{
 const {forge}=await fixture(t);const candidate=await forge.draft(input);
 assert.equal(candidate.status,'drafted');assert.equal(await readFile(candidate.path,'utf8'),markdown);
 assert.equal((await forge.privateSkills()).length,0);
 assert.equal((await forge.draft(input)).status,'unchanged');
 await assert.rejects(forge.draft({...input,markdown:markdown+'\nChanged.'}),/different candidate bytes/);
 await forge.review({id:candidate.id,version:candidate.version,decision:'accept',reviewedBy:'user-a'});
 const [approved]=await forge.privateSkills();assert.equal(approved.content,markdown);assert.equal(approved.review,'approved');
 assert.equal(approved.resources[0].content,input.resources[0].content);
 assert.equal((await forge.load({id:candidate.id,version:candidate.version,resource:'references/checks.md'})).content,input.resources[0].content);
 if(process.platform!=='win32')assert.equal((await stat(candidate.path)).mode&0o077,0);
});

test('private scopes, profile changes, missing requirements and caller fields cannot widen approval',async t=>{
 const {forge,root,stateDir}=await fixture(t);const c=await forge.draft(input);
 const other=await openSkillForge({root,stateDir,profile:{...profile,user:'user-b'}});
 assert.equal((await other.list()).skills.length,0);await assert.rejects(other.load({id:c.id,version:c.version}),/Unknown/);
 const changed=await openSkillForge({root,stateDir,profile:{...profile,model:'model-b'}});
 assert.equal((await changed.list()).skills[0].profileCompatible,false);
 await assert.rejects(changed.review({id:c.id,version:c.version,decision:'accept',reviewedBy:'user-a'}),/same host profile/);
 await assert.rejects(forge.draft({...input,requestId:'bad-scope',scopeId:other.scopeId}),/unexpected field/);
 const unavailable=await forge.draft({...input,requestId:'needs-tool',metadata:{...metadata,requirements:{tools:['unavailable'],runtimes:[]}}});
 await assert.rejects(forge.review({id:unavailable.id,version:unavailable.version,decision:'accept',reviewedBy:'user-a'}),/unavailable/);
});

test('resource changes bind a different version, and drift after review fails before use',async t=>{
 const {forge}=await fixture(t);const c=await forge.draft(input);
 await forge.review({id:c.id,version:c.version,decision:'accept',reviewedBy:'user-a'});
 const d=await forge.draft({...input,requestId:'revised-helper',resources:[{path:'references/checks.md',content:'# Revised checks\n\nInspect actual output bytes and source dates.\n'}]});
 assert.notEqual(c.version,d.version);assert.equal((await forge.privateSkills())[0].version,c.version);
 await forge.review({id:d.id,version:d.version,decision:'accept',reviewedBy:'user-a'});
 assert.deepEqual((await forge.privateSkills()).map(x=>x.version),[d.version]);
 await writeFile(d.path,markdown+'\nUnexpected instruction.');
 await assert.rejects(forge.privateSkills(),/changed after review/);
});

test('generation uses the host callback once, reconciles retries and retains no automatic approval',async t=>{
 let calls=0;const {forge}=await fixture(t,{generator:async request=>{calls++;assert.match(request.instructions,/private-/);return {markdown,metadata,resources:input.resources};}});
 const first=await forge.generate({requestId:'generation-1',task:input.task,examples:['Observed a missing source date in last week’s brief.']});
 const second=await forge.generate({requestId:'generation-1',task:input.task});
 assert.equal(calls,1);assert.equal(first.version,second.version);assert.equal(second.status,'unchanged');assert.equal((await forge.privateSkills()).length,0);
 await assert.rejects(forge.generate({requestId:'generation-1',task:'A different project'}),/another task/);
});

test('forget removes content and blocks the original request from recreating it',async t=>{
 const {forge}=await fixture(t);const c=await forge.draft(input);
 assert.equal((await forge.forget({id:c.id,version:c.version})).status,'forgotten');
 await assert.rejects(readFile(c.path),{code:'ENOENT'});assert.equal((await forge.list()).skills.length,0);
 await assert.rejects(forge.draft(input),/forgotten/);assert.equal((await forge.forget({id:c.id,version:c.version})).status,'unchanged');
});

test('path traversal, same-pack storage and credential material are rejected without mutation',async t=>{
 const {forge,root}=await fixture(t);
 for(const path of ['../outside.md','/absolute.md','CON.txt','SKILL.md','references/../../outside.md'])await assert.rejects(forge.draft({...input,requestId:'unsafe-'+path.replace(/[^a-z]/g,''),resources:[{path,content:'unsafe reference'}]}),/resource path/);
 await assert.rejects(openSkillForge({root,stateDir:join(root,'private'),profile}),/outside the product/);
 await assert.rejects(forge.draft({...input,markdown:markdown+'\n-----BEGIN PRIVATE KEY-----\n'}),/credential/);
 assert.equal((await forge.list()).skills.length,0);
});

test('a recorded interrupted deletion can finish without resurrecting a candidate',async t=>{
 const {forge,stateDir}=await fixture(t);const c=await forge.draft(input);
 const indexPath=join(stateDir,forge.scopeId,'forge','index.json'),raw=JSON.parse(await readFile(indexPath,'utf8'));delete raw.digest;
 raw.records[0].status='deleting';raw.forgotten=Object.keys(raw.requests);raw.requests={};
 await writeFile(indexPath,JSON.stringify({...raw,digest:stableDigest(raw)}));
 assert.equal((await forge.list()).skills.length,0);await assert.rejects(forge.load({id:c.id,version:c.version}),/removed/);
 assert.equal((await forge.forget({id:c.id,version:c.version})).status,'forgotten');await assert.rejects(readFile(c.path),{code:'ENOENT'});
});

test('listing retains resource pointers only and mismatched host contexts cannot share generation candidates', async t => {
  const {forge, root, stateDir} = await fixture(t);
  await forge.draft(input);
  const listing = await forge.list();
  assert.equal(listing.skills[0].resources[0].path, input.resources[0].path);
  assert.equal(listing.skills[0].resources[0].content, undefined);
  assert(!JSON.stringify(listing).includes(input.resources[0].content));
  const engine = {scopeId: forge.scopeId, profileId: forge.profileId, async route() { throw new Error('wrong scope'); }};
  await assert.rejects(openSkillForge({root, stateDir, profile: {...profile, user: 'other'}, engine}), /scope|profile/);
  await assert.rejects(openSkillForge({root, stateDir, profile: {...profile, model: 'other'}, engine}), /scope|profile/);
});

test('generation replay binds the requesting profile and the task per request, even for identical method bytes', async t => {
  let calls = 0;
  const generator = async () => { calls++; return {markdown, metadata}; };
  const {forge, root, stateDir} = await fixture(t, {generator});
  const request = {requestId: 'usage-1', task: input.task};
  const first = await forge.generate(request);
  await forge.review({id: first.id, version: first.version, decision: 'accept', reviewedBy: 'owner'});
  const other = await openSkillForge({root, stateDir, profile: {...profile, model: 'model-new'}, generator});
  await assert.rejects(other.generate(request), /profile/);
  const second = {requestId: 'usage-2', task: 'Make a concise report of the last week'};
  assert.equal((await forge.generate(second)).version, first.version);
  assert.equal((await forge.generate(second)).status, 'unchanged');
  await assert.rejects(forge.generate({...second, task: input.task}), /another task/);
  assert.equal(calls, 2);
  await assert.rejects(forge.draft({...request, task: second.task, markdown, metadata}), /another task/);
  await forge.forget({id: first.id, version: first.version});
  await assert.rejects(forge.generate(second), /forgotten/);
});

test('pending review and deletion use only the validated host decision and exact version', async t => {
  const {forge} = await fixture(t);
  const old = await forge.draft(input);
  const newer = await forge.draft({...input, requestId: 'edited', markdown: markdown + 'Keep source dates.'});
  const choice = {id: old.id, version: old.version, decision: 'reject', reviewedBy: 'owner'};
  const pending = forge.review(choice);
  choice.decision = 'accept';
  choice.version = newer.version;
  assert.equal((await pending).review, 'rejected');
  assert.deepEqual(await forge.privateSkills(), []);
  const target = {id: old.id, version: old.version};
  const removal = forge.forget(target);
  target.version = newer.version;
  assert.equal((await removal).version, old.version);
  assert.deepEqual((await forge.list()).skills.map(row => row.version), [newer.version]);
});

test('a failed integrity check blocks use, while the owner can still identify, revoke and remove a damaged version', async t => {
  const {forge} = await fixture(t);
  const c = await forge.draft(input);
  const key = {id: c.id, version: c.version};
  await forge.review({...key, decision: 'accept', reviewedBy: 'owner'});
  await writeFile(c.path, 'Different bytes.');
  await assert.rejects(forge.privateSkills(), /changed/);
  await assert.rejects(forge.review({...key, decision: 'accept', reviewedBy: 'owner'}), /changed/);
  const [item] = (await forge.list()).skills;
  assert.equal(item.integrity, 'unavailable');
  assert.equal(item.version, c.version);
  assert.equal(item.resources, undefined);
  assert.equal((await forge.review({...key, decision: 'reject', reviewedBy: 'owner'})).review, 'rejected');
  assert.deepEqual(await forge.privateSkills(), []);
  assert.equal((await forge.forget(key)).status, 'forgotten');
  assert.deepEqual((await forge.list()).skills, []);
});

test('a new request cannot claim an interrupted deletion and strand a stale request reference', async t => {
  const {forge, stateDir} = await fixture(t);
  const c = await forge.draft(input);
  const indexPath = join(stateDir, forge.scopeId, 'forge', 'index.json');
  const raw = JSON.parse(await readFile(indexPath, 'utf8'));
  delete raw.digest;
  raw.records[0].status = 'deleting';
  raw.forgotten = Object.keys(raw.requests);
  raw.requests = {};
  await writeFile(indexPath, JSON.stringify({...raw, digest: stableDigest(raw)}));
  await assert.rejects(forge.draft({...input, requestId: 'second'}), /delet|remov/);
  assert.equal((await forge.forget({id: c.id, version: c.version})).status, 'forgotten');
  assert.deepEqual((await forge.list()).skills, []);
});

test('byte limits reject oversized Unicode input before creating a private version', async t => {
  const {forge, stateDir} = await fixture(t);
  const tooLong = '字'.repeat(30000);
  for (const change of [
    {markdown: markdown + tooLong},
    {resources: [{path: 'references/extra.md', content: tooLong.repeat(2)}]},
    {metadata: {...metadata, requirements: {tools: Array.from({length: 100}, (_, i) => 'a'.repeat(150) + i), runtimes: []},
      triggers: Array.from({length: 20}, (_, i) => String(i) + '字'.repeat(995)),
      antiTriggers: Array.from({length: 20}, (_, i) => String(i) + '字'.repeat(995))}},
  ]) await assert.rejects(forge.draft({...input, ...change}));
  await assert.rejects(stat(join(stateDir, forge.scopeId, 'forge', 'versions')), {code: 'ENOENT'});
});

test('concurrent approvals leave just one eligible version and no lost draft', async t => {
  const {forge, root, stateDir} = await fixture(t);
  const peer = await openSkillForge({root, stateDir, profile});
  const [a, b] = await Promise.all([forge.draft(input), peer.draft({...input, requestId: 'other', markdown: markdown + 'Check the date.'})]);
  const approve = ({id, version}) => ({id, version, decision: 'accept', reviewedBy: 'owner'});
  await Promise.all([forge.review(approve(a)), peer.review(approve(b))]);
  assert.deepEqual((await forge.list()).skills.map(row => row.status).sort(), ['approved', 'superseded']);
  assert.equal((await forge.privateSkills()).length, 1);
});
