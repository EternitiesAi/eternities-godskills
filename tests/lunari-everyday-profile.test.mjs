import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const json=async rel=>JSON.parse(await readFile(new URL(`../${rel}`,import.meta.url),'utf8'));
const profile=await json('profiles/lunari-one-everyday.surface.json');
const catalog=await json('product/catalog.json');
const ids=new Set(catalog.skills.map(s=>s.id));
const audit=await readFile(new URL('../docs/universal/REDISTRIBUTION-AUDIT-20261102.md',import.meta.url),'utf8');

test('lunari everyday profile names only real catalog skills, once each, with a reason',()=>{
  const all=[...profile.surface,...profile.pendingRightsCheck];
  assert.equal(new Set(all.map(x=>x.id)).size,all.length);
  for(const item of all){
    assert.ok(ids.has(item.id),`unknown skill ${item.id}`);
    assert.ok(typeof item.reason==='string'&&item.reason.length>10,`missing reason ${item.id}`);
  }
});

test('the surface profile activates nothing and names no machine destination',()=>{
  assert.equal(profile.schema,'eternities-godskills-surface-profile-v1');
  assert.ok(!('destinationRoot' in profile)&&!('skills' in profile));
  assert.match(profile.notAnInstallLock,/grants no authority/);
});

test('every profiled skill has a redistribution verdict and held skills are not surfaced',()=>{
  const verdicts=new Map([...audit.matchAll(/^\| `([a-z0-9-]+)` \| ([^|]+) \|/gm)].map(m=>[m[1],m[2].trim()]));
  for(const {id} of profile.surface){
    const verdict=verdicts.get(id);
    assert.ok(verdict,`no verdict for ${id}`);
    assert.ok(/^(clear|needs attribution, attached)$/.test(verdict),`${id} surfaced with verdict ${verdict}`);
  }
  for(const {id} of profile.pendingRightsCheck)assert.equal(verdicts.get(id),'exclude until checked');
});
