import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {openWorkbench} from '../product/lib/workbench.mjs';
import {atlas, command, library, maxBudget, pinnedLink, preview} from '../product/studio/model.mjs';

const root = fileURLToPath(new URL('../product/', import.meta.url));
const board = await openWorkbench(root);
const skills = board.catalog.skills;

test('Studio lists every local skill, prioritizes exact names and combines filters', () => {
  assert.deepEqual(new Set(library(skills).map(s => s.id)), new Set(skills.map(s => s.id)));
  const options = {query:'Accessibility audit', category:'design', task:'verify'};
  const results = library(skills, options);
  assert.equal(results[0].id, 'accessibility-audit-and-remediation');
  assert.ok(results.every(s => s.category === 'design' && s.taskTypes.includes('verify')));
  assert.deepEqual(library(skills, {query:'not-a-real-skill-xyz'}), []);
  const costs = library(skills, {sort:'cost'}).map(s => s.estimatedTokens);
  assert.deepEqual(costs, [...costs].sort((a,b) => a-b));
});

test('tray predictions match ordered runtime exports for every mission and boundary budget', () => {
  const entries = new Map(skills.map(s => [s.id,s]));
  for (const mission of board.missions) {
    const ids = mission.steps.map(step => step.id);
    const ordered = ids.map(id => entries.get(id));
    for (const budget of [1, ordered[0].estimatedTokens, mission.estimatedTokens-1, mission.estimatedTokens, maxBudget]) {
      const plan = board.plan({ids,budget});
      const {tokens,deferred} = preview(ordered,budget);
      assert.equal(tokens, plan.estimatedTokens);
      assert.deepEqual([...deferred], plan.deferred.map(s => s.id));
      assert.deepEqual(ids.filter(id => !deferred.has(id)), plan.skills.map(s => s.id));
    }
  }
});

test('atlas counts real cross-category pairs once, including one-way specialization', () => {
  const rows = [
    {id:'one',category:'design',related:['two','three'],specializes:'two'},
    {id:'two',category:'engineering',related:['one']},
    {id:'three',category:'design',related:[],specializes:'two'},
    {id:'four',category:'data',related:['one']}
  ];
  assert.deepEqual(atlas(rows,'design'),[['engineering',2],['data',1]]);
  assert.deepEqual(atlas(rows,'engineering'),[['design',2]]);
});

test('copyable commands preserve explicit order and accept only distinct skill slugs and bounded integer budgets', () => {
  assert.equal(command(['zeta','alpha-2'],100),
    'node bin/godskills.mjs plan --skills zeta,alpha-2 --budget 100 --format markdown');
  for (const ids of [[],['x','x'],['x | echo'],['x,y'],['a\nb'],['--skills'],[null]]) {
    assert.throws(() => command(ids,6000));
  }
  for (const budget of [0,1.1,maxBudget+1,'6000']) assert.throws(() => command(['alpha'],budget));
});

test('Studio links target original repository and revision, including license evidence', () => {
  for (const source of board.sources.sources) {
    for (const item of source.skills) {
      assert.equal(pinnedLink(source,item),item.url);
      assert.equal(pinnedLink(source,item.license),item.license.url);
      assert.equal(pinnedLink(source,{url:item.url.replace(source.commit,'main')}),null);
      assert.equal(pinnedLink(source,{url:item.url.replace('github.com','github.com.invalid')}),null);
      assert.equal(pinnedLink(source,{url:'javascript:alert(1)'}),null);
    }
  }
});
