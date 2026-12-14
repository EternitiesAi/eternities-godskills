import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {openWorkbench} from '../product/lib/workbench.mjs';
import {validateRegistry} from '../product/lib/sources.mjs';

const root = fileURLToPath(new URL('../product/', import.meta.url));
const board = await openWorkbench(root);
const entries = board.catalog.skills;
const byId = id => entries.find(item => item.id === id);

test('every curated mission resolves ordered, unique local entrypoints within the stated estimate', () => {
  assert.equal(board.missions.length, 12);
  assert.equal(new Set(board.missions.map(item => item.id)).size, board.missions.length);
  for (const mission of board.missions) {
    const plan = board.plan({mission: mission.id, budget: mission.estimatedTokens});
    assert.deepEqual(plan.skills.map(item => item.id), mission.steps.map(step => step.id));
    assert.equal(new Set(plan.skills.map(item => item.id)).size, mission.steps.length);
    assert.equal(plan.estimatedTokens, mission.estimatedTokens);
    assert.equal(plan.remainingTokens, 0);
    assert.equal(plan.authority, 'none');
    assert.equal(plan.activation, 'none');
    assert.equal(plan.selection.state, 'review-required');
    assert.ok(plan.skills.every(step => step.reason && step.phase));
    const content = plan.skills.map(item => board.inspect(item.id).content).join('');
    assert.equal(board.render(plan), content);
    assert.ok(Math.ceil(Buffer.byteLength(content) / 4) <= plan.budget);
  }
});

test('explicit IDs preserve order, skip oversized entries and never truncate or expand references', async () => {
  const [small, middle, large] = [...entries].sort((a, b) => a.estimatedTokens - b.estimatedTokens)
    .filter((_, index) => [0, Math.floor(entries.length / 2), entries.length - 1].includes(index));
  const ids = [large.id, middle.id, small.id];
  const budget = middle.estimatedTokens + small.estimatedTokens;
  const plan = board.plan({ids, budget: middle.estimatedTokens});
  assert.deepEqual(plan.skills.map(step => step.id), [middle.id]);
  assert.deepEqual(plan.deferred.map(step => step.id), [large.id, small.id]);
  assert.ok(plan.deferred.every(step => step.reason === 'budget'));
  assert.equal(board.render(plan), await readFile(join(root, middle.entrypoint), 'utf8'));
  assert.equal(middle.bytes, Buffer.byteLength(board.render(plan)));
  assert.equal(middle.estimatedTokens, Math.ceil(middle.bytes / 4));
  const both = board.plan({ids: ids.slice(1), budget});
  assert.equal(both.remainingTokens, 0);
  assert.deepEqual(both.skills.map(step => step.id), ids.slice(1));
  assert.equal(board.plan({ids, limit: 1}).deferred[0].reason, 'limit');
  const empty = board.plan({ids, budget: 1});
  assert.equal(board.render(empty), '');
  assert.equal(empty.selection.basis, 'insufficient-budget');
});

test('plans keep host need and literal exclusions even when IDs were requested explicitly', () => {
  const id = 'api-contract-design-and-evolution';
  for (const input of [{ids: [id]}, {query: id}, {mission: 'ship-product'}]) {
    const plan = board.plan({...input, need: 'none'});
    assert.equal(plan.selection.state, 'abstain');
    assert.deepEqual(plan.skills, []);
  }
  const excluded = board.plan({ids: [id], query: byId(id).antiTriggers[0]});
  assert.equal(excluded.skills.length, 0);
  assert.equal(excluded.deferred[0].reason, 'exclusion');
  const limited = 'Count the letters in the literal text "API" and give only the number';
  assert.equal(board.plan({ids: [id], query: limited}).selection.state, 'abstain');
  assert.equal(board.plan({query: 'zzqqxv qxzzh'}).selection.basis, 'no-matching-skills');
  assert.equal(board.plan({ids: [id], category: 'games'}).skills.length, 0);
});

test('plans reject malformed input, path traversal, duplicates and tampered results', () => {
  const id = entries[0].id;
  for (const input of [
    {}, null, {query: ''}, {query: 'x'.repeat(4097)}, {mission: 'unknown'}, {query: 1},
    {ids: []}, {ids: [id, id]}, {ids: entries.slice(0, 21).map(skill => skill.id)},
    {ids: ['../x']}, {ids: [null]}, {ids: ['not-a-method']}, {ids: [id], mission: 'ship-product'},
    {ids: [id], limit: 0}, {ids: [id], limit: 21}, {ids: [id], limit: 1.5},
    {ids: [id], need: false}, {ids: [id], budget: 0}, {ids: [id], budget: 1000001},
    {query: id, budget: '5000'}, {query: id, taskType: ''}, {query: id, category: 'nope'},
    {query: id, run: true}, {query: id, budget: null},
  ]) assert.throws(() => board.plan(input), JSON.stringify(input));
  const plan = board.plan({ids: [id]});
  assert.throws(() => board.render({...plan, budget: 1}), /verified snapshot/);
  assert.throws(() => { plan.skills.length = 0; }, TypeError);
  assert.throws(() => { entries[0].title = 'changed'; }, TypeError);
  assert.throws(() => { board.sources.sources[0].commit = 'changed'; }, TypeError);
  assert.throws(() => board.inspect('../README.md'), /Invalid skill ID/);
});

// Authored regression cases for common phrases, not a measured accuracy claim.
test('contextual search handles short requests, compound tasks, exact names and negative clauses', () => {
  for (const [query, id] of [
    ['fix a crash', 'eternities-phoenix'],
    ['debugging flaky tests', 'eternities-phoenix'],
    ['design a landing page', 'eternities-muse'],
    ['make a polished website', 'eternities-muse'],
    ['analyze the attached CSV only', 'eternities-atlas'],
    ['review the latest GitHub skills', 'agent-skill-intake-and-update'],
    ['compose an essay', 'eternities-logos'],
    ['repair a duplicate payment after a timeout', 'eternities-phoenix'],
    ['Investigate a missing mobile alert after broker acceptance; reconcile durable send state, retry, and acknowledgement without analyzing shortlist selection.', 'eternities-daedalus'],
    ['Retry a tool invocation with lost acknowledgment and duplicate-write protection', 'tool-call-replay-and-recovery'],
    ['write a business plan', 'venture-falsification-and-planning'],
    ['family vacation to Japan', 'trip-planning-and-travel-logistics'],
    ['design a reliable MCP connector', 'mcp-tool-contract-and-conformance'],
    ['what can you do?', 'eternities-omnibus'],
    ['my React app is slow', 'react-render-and-data-flow'],
    ['test audio DSP discontinuities', 'audio-dsp-integrity-review'],
    ['Do not build a website. Fix a crash.', 'eternities-phoenix'],
    ['ＦＩＸ a crash', 'eternities-phoenix'],
    ['/eternities-arcadia', 'eternities-arcadia'],
    ['Eternities Muse', 'eternities-muse'],
  ]) {
    const result = board.search(query, {limit: 1});
    assert.equal(result.results[0]?.id, id, query);
    assert.ok(result.results[0].reasons.length);
    assert.equal(result.authority, 'none');
    assert.equal(result.activation, 'none');
  }
  const first = board.plan({query: 'Plan a user interview and write an article'});
  assert.deepEqual(first.skills.map(item => item.id), ['user-research-and-usability-study', 'eternities-logos']);
  assert.deepEqual(board.plan({query: 'test audio DSP discontinuities'}).skills.map(item => item.id), ['audio-dsp-integrity-review']);
  assert.equal(board.search('Do not debug a crash').results.length, 0);
  assert.equal(board.search('Do not make a website').results.length, 0);
  assert.ok(board.search('web design', {category: 'engineering'}).results.every(item => item.category === 'engineering'));
  assert.equal(board.search('website', {need: 'none'}).selection.state, 'abstain');
});

test('the registry stays separate from local skills and binds only exact pinned provenance URLs', () => {
  const source = board.sources.sources[0];
  const asOf = source.checkedAt.slice(0, 10);
  const current = board.sourceReport(source.id, {asOf, maxAgeDays: 0});
  assert.equal(current.sourceCount, 1);
  assert.equal(current.sources[0].ageDays, 0);
  assert.equal(current.sources[0].freshness, 'within-window');
  assert.equal(board.sourceReport(source.id, {asOf: '2099-01-01'}).reviewDue, 1);
  assert.equal(board.sourceReport(source.id, {asOf: '2000-01-01'}).sources[0].freshness, 'future-observation');
  const local = board.inspect('agent-skill-intake-and-update');
  const report = board.sourceReport(local.skill.id);
  assert.deepEqual(report.provenance, local.provenance);
  assert.deepEqual(report.sources.flatMap(row => row.skills.map(skill => skill.url)).sort(),
    local.provenance.filter(row => row.kind === 'pattern-reference').map(row => row.source).sort());
  assert.ok(report.skillCount > 0);
  assert.ok(board.sourceReport(undefined, {query: 'design'}).skillCount > 0);
  assert.equal(board.sourceReport(undefined, {query: 'zzqqxv qxzzh'}).skillCount, 0);
  assert.throws(() => board.sourceReport('unknown-repository'), /Unknown/);
  assert.throws(() => board.sourceReport(undefined, {asOf: '2026-02-30'}), /YYYY-MM-DD/);
  assert.throws(() => board.sourceReport(undefined, {maxAgeDays: -1}), /age/);
  assert.throws(() => board.plan({ids: [source.id]}), /Unknown skill/);
});

test('registry validation rejects invalid origins, path escapes, mutable pins and duplicate records', () => {
  for (const change of [
    source => { source.url = 'https://evil.example/' + source.repository; },
    source => { source.commit = 'main'; },
    source => { source.license.redistribution = 'approved'; },
    source => { source.license.url = 'javascript:run()'; },
    source => { source.checkedAt = '2026-02-29'; },
    source => { source.skills[0].blobSha = 'HEAD'; },
    source => { source.skills[0].url = source.url + '/blob/main/' + source.skills[0].path; },
    source => { source.skills[0].path = '../SKILL.md'; source.skills[0].url = source.url + '/blob/' + source.commit + '/../SKILL.md'; },
    source => { source.skills.push(source.skills[0]); },
  ]) {
    const registry = structuredClone(board.sources);
    change(registry.sources[0]);
    assert.throws(() => validateRegistry(registry), /Invalid/);
  }
});
