import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chmod, link, mkdir, mkdtemp, readFile, readdir, rm, stat, symlink, unlink, writeFile} from 'node:fs/promises';
import {openSkillEngine} from '../product/lib/skill-engine.mjs';
import {profileIdentity, stableDigest} from '../product/lib/skill-memory.mjs';

const product = fileURLToPath(new URL('../product/', import.meta.url));
const sha = value => createHash('sha256').update(value).digest('hex');
const formatted = data => JSON.stringify(data, null, 2) + '\n';
const profile = {user: 'member-alice', agent: 'agent-north', project: 'observatory', version: '2', model: 'alpha', hostVersion: '14.4'};
const requirements = {tools: ['spectrometer'], runtimes: ['python']};
const capable = {...profile, ...requirements};
const bare = {tools: [], runtimes: []};
const query = 'calibrate quasar spectra';
const text = 'Observe a reference exposure and check the instrument response.\n';
const ref = 'Confirm the plate scale.\n';
const metadata = {
  title: 'Spectral calibration', summary: 'Align exposures.', category: 'science',
  taskTypes: ['verify'], triggers: [query], antiTriggers: ['unverified calibration claims'],
};

async function fixture(t) {
  const base = await mkdtemp(join(tmpdir(), 'godskills-engine-'));
  t.after(() => rm(base, {recursive: true, force: true}));
  const root = join(base, 'pack'), memoryDir = join(base, 'memory');
  const files = {}, native = [], upstream = [];
  async function write(path, content) {
    const name = join(root, path);
    await mkdir(dirname(name), {recursive: true});
    await writeFile(name, content);
    return files[path] = sha(content);
  }
  async function add(id, overrides = {}, body = text) {
    const external = id.startsWith('source-');
    const prefix = external ? 'library/sources/lab/' + id + '/' : 'skills/' + id + '/';
    const entrypoint = prefix + 'SKILL.md', path = prefix + 'references/check.md';
    const entrypointSha256 = await write(entrypoint, body);
    const resources = [{path, sha256: await write(path, ref)}];
    const card = {id, ...metadata, entrypoint, entrypointSha256, resources, related: [], maturity: 'authored'};
    if (external) {
      const bytes = Buffer.byteLength(body);
      Object.assign(card, {kind: 'upstream', maturity: 'upstream-screened', requirements, bytes,
        estimatedTokens: Math.ceil(bytes / 4), source: {id: 'lab', commit: 'a'.repeat(40)},
        review: {content: 'screened', license: 'evidence-recorded', execution: 'untested'}});
    }
    Object.assign(card, overrides);
    (external ? upstream : native).push(card);
    return card;
  }
  async function seal() {
    const envelope = {authority: 'none', activation: 'none'};
    await write('catalog.json', formatted({schema: 'eternities-godskills-catalog-v1', ...envelope, skills: native}));
    if (upstream.length) await write('library/index.json', formatted({schema: 'godskills-agent-library-v1', ...envelope, skills: upstream}));
    const release = {schema: 'eternities-godskills-release-v1', releaseId: sha(formatted(files)), skillCount: native.length, files};
    await writeFile(join(root, 'release.json'), formatted(release));
    return structuredClone(release);
  }
  const engine = (overrides = {}) => openSkillEngine(root, {profile, memoryDir, ...overrides});
  return {root, memoryDir, write, add, seal, engine};
}

const selected = receipt => receipt.skills.map(skill => skill.id);
const eventFor = (skill, overrides = {}) => ({id: skill.id, version: skill.version,
  eventId: 'review-1', outcome: 'helpful', lesson: 'verify-artifact', ...overrides});

test('native task discovery, exclusions, cold references and deterministic receipts use the shipped catalog', async () => {
  const engine = await openSkillEngine(product, {profile: {allowUpstream: false}});
  for (const [task, id] of [
    ['Do not build a website. Fix a crash.', 'eternities-phoenix'],
    ['write an article', 'eternities-logos'],
    ['design a landing page', 'eternities-muse'],
    ['Analyze the supplied CSV only', 'eternities-atlas'],
    ['check website performance', 'web-performance-optimization'],
  ]) {
    const receipt = await engine.route({query: task});
    assert.deepEqual(selected(receipt), [id], task);
    assert.deepEqual(await engine.route({query: task}), receipt);
    assert.equal(receipt.authority, 'none');
    assert.equal(receipt.activation, 'none');
    assert(!JSON.stringify(receipt).includes(task));
    assert.equal(receipt.skills[0].content, undefined);
  }
  assert.deepEqual(selected(await engine.route({query: 'Plan a user interview and write an article', limit: 3})),
    ['user-research-and-usability-study', 'eternities-logos']);
  for (const task of ['What is an API?', 'Do not debug a crash', 'qxyzzzx', 'Count the letters in the literal text "API" and give only the number']) {
    assert.equal((await engine.route({query: task})).selection.state, 'abstain');
  }
  const id = 'eternities-architect';
  const {receipt, documents} = await engine.assemble({query: id});
  assert.equal(receipt.selection.basis, 'explicit-skill-ids');
  assert.equal(documents.length, 1);
  assert.equal(documents[0].sha256, sha(documents[0].content));
  assert.equal(documents[0].estimatedTokens, receipt.estimatedTokens);
  assert.equal(documents[0].execution, 'none');
  assert.throws(() => { receipt.skills[0].version = 'forged'; }, TypeError);
  await assert.rejects(engine.observe(eventFor(receipt.skills[0])), /disabled/);
});

test('capabilities are gated before shortlisting and unavailable pins never substitute a different skill', async t => {
  const f = await fixture(t);
  await f.add('local');
  // More than the public 20-result cap. The local fallback has no title bonus.
  for (let i = 0; i < 23; i++) await f.add('source-lab-q' + i, {title: query});
  await f.seal();
  const id = 'source-lab-q0', engine = await f.engine();
  const decision = await engine.route({query});
  assert.equal(decision.candidateCount, 24);
  assert.deepEqual(selected(decision), ['local']);
  assert.deepEqual(decision.deferred[0], {id, reason: 'missing-capabilities', missing: requirements});
  for (const input of [{query: id}, {ids: [id]}, {ids: [id], query}]) {
    const pin = await engine.route(input);
    assert.equal(pin.selection.state, 'abstain');
    assert.deepEqual(pin.deferred, [{id, reason: 'missing-capabilities', missing: requirements}]);
  }
  await assert.rejects(engine.load({id}), /missing-capabilities/);
  const subject = engine.skills.find(skill => skill.id === id);
  await assert.rejects(engine.observe(eventFor(subject)), /unavailable/);
  const partial = await f.engine({profile: {...profile, tools: requirements.tools}});
  assert.deepEqual((await partial.route({ids: [id]})).deferred[0].missing, {tools: [], runtimes: ['python']});
  const allowed = await f.engine({profile: capable});
  assert.deepEqual(selected(await allowed.route({query})), [id]);
  const denied = await f.engine({profile: {...capable, allowUpstream: false, prefer: [id]}});
  assert.equal((await denied.route({query: id})).deferred[0].reason, 'upstream-disabled');
  await assert.rejects(denied.load({id}), /upstream-disabled/);
});

test('pins respect anti-triggers, conflicts in either direction, request and host exclusions, costs and filters', async t => {
  const f = await fixture(t);
  await f.add('alpha', {conflictsWith: ['beta']});
  await f.add('beta');
  await f.add('gamma', {category: 'writing', taskTypes: ['create']}, 'Costs less.');
  await f.seal();
  const engine = await f.engine({profile: {...profile, budget: 100}});
  for (const ids of [['alpha', 'beta'], ['beta', 'alpha']]) {
    const receipt = await engine.route({ids, budget: 300});
    assert.equal(receipt.budget, 100);
    assert.deepEqual(selected(receipt), [ids[0]]);
    assert.deepEqual(receipt.deferred, [{id: ids[1], reason: 'conflict', with: ids[0]}]);
  }
  const ids = ['alpha'];
  for (const [options, reason] of [
    [{exclude: ids}, 'request-excluded'], [{category: 'writing'}, 'category'],
    [{taskType: 'create'}, 'task-type'], [{query: 'Unverified CALIBRATION-claims!'}, 'anti-trigger'],
  ]) assert.equal((await engine.route({ids, ...options})).deferred[0].reason, reason);
  const excluded = await f.engine({profile: {...profile, exclude: ids, prefer: ids}});
  assert.equal((await excluded.route({ids})).deferred[0].reason, 'profile-excluded');
  await assert.rejects(excluded.load({id: ids[0]}), /profile-excluded/);
  assert.equal((await engine.route({ids, need: 'none'})).selection.basis, 'host-supplied-no-need');
  assert.equal((await engine.route({ids, budget: 1})).selection.basis, 'insufficient-budget');
  const {receipt, documents} = await engine.assemble({ids: ['alpha', 'gamma'], budget: 3});
  assert.deepEqual(selected(receipt), ['gamma']);
  assert.equal(receipt.remainingTokens, 0);
  assert.deepEqual(documents.map(doc => doc.content), ['Costs less.']);
  await assert.rejects(engine.load({id: 'gamma', budget: 2}), /budget/);
});

test('closed task and disclosure schemas cannot override trusted host state', async t => {
  const f = await fixture(t);
  await f.add('alpha');
  await f.seal();
  const engine = await f.engine();
  for (const input of [
    {}, null, {query: 1}, {query: ' '}, {query, budget: null}, {query, limit: 0},
    {ids: []}, {ids: ['alpha', 'alpha']}, {ids: ['unknown']}, {ids: ['../alpha']},
    {query, tools: ['spectrometer']}, {query, memoryDir: f.root}, {query, profile: capable},
    {query, privateSkills: []}, {query, eventId: 'abc'}, {query, authority: 'allow'},
  ]) await assert.rejects(engine.route(input), undefined, JSON.stringify(input));
  await assert.rejects(engine.load({id: 'alpha', profile: capable}), /unexpected field/);
  await assert.rejects(engine.load({id: 'alpha', version: sha('old')}), /Stale/);
  await assert.rejects(f.engine({profile: {...profile, tools: 'tool'}}), /identifiers/);
  await assert.rejects(f.engine({profile: {user: 'alice'}}), /requires user/);
  await assert.rejects(f.engine({memoryDir: f.root}), /outside/);
  await assert.rejects(f.engine({memoryDir: 'local'}), /absolute/);
  await assert.rejects(stat(f.memoryDir), {code: 'ENOENT'});
});

test('only declared selected UTF-8 data loads, with release, entrypoint and resource hashes checked independently', async t => {
  const f = await fixture(t);
  const local = await f.add('alpha');
  const source = await f.add('source-lab-beta', {requirements: bare}, 'An entry with π and 🌅.\n');
  const code = 'library/sources/lab/shared/script.py', content = 'raise RuntimeError("never execute")\n';
  source.resources.push({path: code, type: 'code', sha256: await f.write(code, content)});
  const release = await f.seal();
  await assert.rejects(f.engine({expectedReleaseId: sha('other')}), /Unexpected release/);
  const path = join(f.root, source.entrypoint);
  const original = await readFile(path);
  await unlink(path); // Metadata discovery never opens an upstream body.
  const engine = await f.engine({expectedReleaseId: release.releaseId});
  const id = source.id;
  assert.deepEqual(selected(await engine.route({ids: [id]})), [id]);
  await assert.rejects(engine.load({id}), {code: 'ENOENT'});
  await writeFile(path, original);
  const body = await engine.load({id});
  assert.deepEqual(body.requirements, bare);
  assert.deepEqual(body.resources, source.resources);
  assert.equal(body.source.commit, source.source.commit);
  assert.deepEqual((await engine.route({ids: [id]})).skills[0].source, body.source);
  assert.equal(body.bytes, original.length);
  assert.equal(body.estimatedTokens, Math.ceil(original.length / 4));
  assert.equal(body.content, original.toString());
  const helper = await engine.load({id, resource: code});
  assert.equal(helper.resources, undefined);
  assert.equal(helper.requirements, undefined);
  assert.equal(helper.content, content);
  assert.equal(helper.type, 'code');
  assert.equal(helper.execution, 'none');
  for (const resource of [local.resources[0].path, '../release.json', source.entrypoint, '/etc/passwd', 'constructor'])
    await assert.rejects(engine.load({id, resource}), /not declared/);
  await writeFile(join(f.root, code), 'changed');
  await assert.rejects(engine.load({id, resource: code}), /changed/);
  assert.equal((await engine.assemble({ids: [id]})).documents.length, 1); // unrequested resources remain cold
  await writeFile(path, 'x'.repeat(original.length));
  await assert.rejects(engine.assemble({ids: [id]}), /changed/);
  if (process.platform !== 'win32') {
    await unlink(path);
    await symlink(join(f.root, local.entrypoint), path);
    await assert.rejects(engine.load({id}), /Linked/);
  }
  await writeFile(join(f.root, 'library/index.json'), '{}');
  await assert.rejects(f.engine(), /changed/);
});

test('bad index paths, conflicting card digests, duplicate identities and unscreened sources fail closed', async t => {
  const f = await fixture(t);
  const item = await f.add('source-lab-z', {requirements: bare});
  const resource = item.resources[0];
  const saved = {...resource};
  resource.path = 'library/sources/lab/../../escape';
  await f.seal();
  await assert.rejects(f.engine(), /digest/);
  resource.path = saved.path;
  resource.sha256 = sha('incorrect');
  await f.seal();
  await assert.rejects(f.engine(), /digest/);
  resource.sha256 = saved.sha256;
  item.review.content = 'unreviewed';
  await f.seal();
  const engine = await f.engine();
  assert.equal((await engine.route({query: item.id})).deferred[0].reason, 'upstream-review-required');
  await assert.rejects(engine.load({id: item.id}), /upstream-review-required/);
  await f.add(item.id);
  await f.seal();
  await assert.rejects(f.engine(), /Duplicate skill ID/);
});

test('actual feedback can change a tie, never manufacture relevance, and can be corrected or forgotten', async t => {
  const f = await fixture(t);
  await f.add('beta');
  await f.add('alpha');
  await f.seal();
  const engine = await f.engine();
  const before = await engine.route({query});
  assert.deepEqual(selected(before), ['alpha']);
  const [alpha, beta] = engine.skills;
  const preferences = {language: 'fr-CA', units: 'metric', output: 'markdown', tools: ['chart']};
  const pref = await f.engine({profile: {...profile, prefer: ['beta'], preferences}});
  const pinned = await pref.route({ids: ['alpha', 'beta']});
  assert.deepEqual(selected(pinned), ['alpha', 'beta']);
  assert.deepEqual(pinned.preferences, preferences);
  assert.deepEqual(selected(await pref.route({query})), ['beta']);
  assert.deepEqual(selected(await pref.route({query: 'qxyzzzx'})), []);
  const workflow = 'Check calibration using a reference plate before requesting another run.';
  const event = eventFor(beta, {workflow, evidenceSha256: sha('host observation')});
  const first = await engine.observe(event);
  assert.equal(first.status, 'recorded');
  assert.equal((await engine.observe(event)).status, 'unchanged');
  const after = await (await f.engine()).route({query});
  assert.deepEqual(selected(after), ['beta']);
  assert.deepEqual(after.skills[0].lessons, ['verify-artifact']);
  assert.equal(after.activation, 'none');
  assert.equal(after.skills[0].maturity, 'authored');
  assert.notEqual(after.routeId, before.routeId);
  for (const value of [workflow, event.eventId, event.evidenceSha256, profile.user, profile.agent, profile.project])
    assert(!JSON.stringify(after).includes(value));
  assert.equal((await engine.history()).events[0].workflow, workflow);
  assert.deepEqual(selected(await engine.route({query: 'qxyzzzx'})), []);
  assert.deepEqual(selected(await engine.route({query, exclude: ['beta']})), ['alpha']);
  assert.deepEqual(selected(await engine.route({query: 'unverified calibration claims', ids: [beta.id]})), []);
  await assert.rejects(engine.observe({...event, outcome: 'unhelpful'}), /already exists/);
  await assert.rejects(engine.observe({...event, eventId: 'copy'}), /Duplicate evidence/);
  await assert.rejects(engine.correct({...event, id: alpha.id, version: alpha.version}), /change/);
  const replacement = eventFor(beta, {outcome: 'unhelpful', expectedRevision: first.revision, lesson: 'compare-baseline'});
  assert.equal((await engine.correct(replacement)).status, 'corrected');
  assert.equal((await engine.correct(replacement)).status, 'unchanged');
  await assert.rejects(engine.correct({...event, expectedRevision: first.revision}), /Stale/);
  assert.deepEqual(selected(await engine.route({query})), ['alpha']);
  const target = {eventId: event.eventId};
  assert.equal((await engine.forget(target)).status, 'forgotten');
  assert.equal((await engine.forget(target)).status, 'unchanged');
  assert.deepEqual((await engine.history()).events, []);
  assert.deepEqual(await engine.route({query}), before);
  await assert.rejects(engine.observe(event), /Forgotten/);
  const file = await readFile(join(f.memoryDir, engine.scopeId, 'observations.json'), 'utf8');
  for (const value of [workflow, event.eventId, event.evidenceSha256, 'compare-baseline', beta.id]) assert(!file.includes(value));
});

test('scope identity isolates users, agents and projects, profile and resource changes invalidate old observations', async t => {
  const f = await fixture(t);
  await f.add('alpha');
  const item = await f.add('beta');
  await f.seal();
  const engine = await f.engine();
  const event = eventFor(engine.skills[1], {taskType: 'verify'});
  await engine.observe(event);
  assert.deepEqual(selected(await engine.route({query})), ['alpha']); // no task type, no scoped signal
  const request = {query, taskType: 'verify'};
  assert.deepEqual(selected(await engine.route(request)), ['beta']);
  for (const key of ['user', 'agent', 'project', 'version', 'model', 'hostVersion', 'tools', 'preferences']) {
    const value = key === 'tools' ? ['new-tool'] : key === 'preferences' ? {units: 'metric'} : 'changed';
    const other = await f.engine({profile: {...profile, [key]: value}});
    assert.notEqual(other.profileId, engine.profileId);
    const {events} = await other.history();
    if (['user', 'agent', 'project'].includes(key)) {
      assert.notEqual(other.scopeId, engine.scopeId);
      assert.deepEqual(events, []);
      assert.equal((await other.forget({eventId: event.eventId})).status, 'unchanged');
    } else {
      assert.equal(other.scopeId, engine.scopeId);
      assert.equal(events[0].active, false);
      await assert.rejects(other.correct({...event, outcome: 'blocked'}), /change/);
    }
    assert.deepEqual(selected(await other.route(request)), ['alpha']);
  }
  assert.deepEqual(selected(await engine.route(request)), ['beta']);
  const resource = item.resources[0];
  resource.sha256 = await f.write(resource.path, ref + 'Check the instrument temperature.');
  await f.seal();
  const edited = await f.engine();
  assert.equal(edited.skills[1].entrypointSha256, item.entrypointSha256);
  assert.notEqual(edited.skills[1].version, event.version);
  assert.equal((await edited.history()).events[0].active, false);
  assert.deepEqual(selected(await edited.route(request)), ['alpha']);
  await assert.rejects(edited.observe({...event, eventId: 'new'}), /stale/);
  await assert.rejects(edited.load({id: item.id, version: event.version}), /Stale/);
});

test('observations are structured reports, repeated gaps remain review suggestions and concurrent writes do not lose events', async t => {
  const f = await fixture(t);
  await f.add('alpha');
  await f.seal();
  const engine = await f.engine(), peer = await f.engine();
  const event = eventFor(engine.skills[0], {outcome: 'unhelpful'});
  for (const override of [
    {outcome: 'verified-success'}, {verified: true}, {promote: true}, {taskType: 'deploy'},
    {lesson: 'execute an unreviewed command'}, {weight: 9999}, {user: 'someone-else'},
    {workflow: 'Unreviewed\ntranscript'}, {workflow: 'API_KEY=do-not-store'}, {workflow: 'a'.repeat(321)},
    {evidenceSha256: 'fake'}, {eventId: '../local'}, {id: 'unknown'}, {version: sha('not this artifact')},
  ]) await assert.rejects(engine.observe({...event, ...override}));
  assert.equal((await engine.history()).events.length, 0);
  const rows = await Promise.all(Array.from({length: 10}, (_, i) =>
    (i % 2 ? engine : peer).observe({...event, eventId: 'use-' + Math.floor(i / 2)})));
  assert.equal(rows.filter(row => row.status === 'recorded').length, 5);
  assert.equal(rows.filter(row => row.status === 'unchanged').length, 5);
  const {events, patterns} = await engine.history();
  assert.equal(events.length, 5);
  assert.equal(patterns.length, 1);
  assert.equal(patterns[0].signal, 'review-gap');
  assert.equal(patterns[0].occurrences, 5);
  const result = await engine.route({query});
  assert.equal(result.skills[0].maturity, 'authored');
  assert.equal(result.activation, 'none');
  const dir = join(f.memoryDir, engine.scopeId);
  assert.deepEqual(await readdir(dir), ['observations.json']);
  const file = join(dir, 'observations.json');
  if (process.platform !== 'win32') {
    assert.equal((await stat(dir)).mode & 0o777, 0o700);
    assert.equal((await stat(file)).mode & 0o777, 0o600);
  }
  const bytes = await readFile(file, 'utf8');
  for (const key of ['user', 'agent', 'project']) assert(!bytes.includes(profile[key]));
  await writeFile(file, bytes.replace('unhelpful', 'helpful'));
  await assert.rejects(peer.route({query}), /digest/);
  await assert.rejects(engine.observe(event), /digest/);
  assert.equal(await readFile(file, 'utf8'), bytes.replace('unhelpful', 'helpful'));
});

test('memory rejects linked storage, linked records and public permissions', {skip: process.platform === 'win32'}, async t => {
  const f = await fixture(t);
  await f.add('alpha');
  await f.seal();
  await symlink(f.root, f.memoryDir);
  await assert.rejects(f.engine(), /Linked/);
  await unlink(f.memoryDir);
  const engine = await f.engine();
  const event = eventFor(engine.skills[0]);
  await engine.observe(event);
  const dir = join(f.memoryDir, engine.scopeId);
  const file = join(dir, 'observations.json'), other = join(f.memoryDir, 'copy.json');
  await chmod(file, 0o644);
  await assert.rejects(engine.history(), /private/);
  await chmod(file, 0o600);
  await link(file, other);
  await assert.rejects(engine.history(), /linked/);
  await unlink(file);
  await symlink(other, file);
  await assert.rejects(engine.forget({eventId: event.eventId}), /linked/);
  assert.equal(JSON.parse(await readFile(other)).events.length, 1);
});

test('host-approved private skills are scoped and pin the entire reviewed workflow, including resources', async t => {
  const f = await fixture(t);
  await f.add('alpha');
  await f.seal();
  const path = 'references/checks.md';
  const core = {id: 'private-aurora', ...metadata, requirements: bare, ...profileIdentity(profile),
    entrypointSha256: sha(text), resources: [{path, sha256: sha(ref)}]};
  const input = {...core, content: text, review: 'approved', version: stableDigest(core),
    resources: [{...core.resources[0], content: ref}]};
  const engine = await f.engine({privateSkills: [input]});
  assert.equal(engine.skills[1].version, input.version);
  assert.equal(engine.skills[1].content, undefined);
  assert(!JSON.stringify(engine.skills).includes(ref.trim()));
  const body = await engine.load({id: core.id, version: input.version});
  assert.equal(body.content, text);
  const pointer = engine.skills[1].resources[0].path;
  assert.equal((await engine.load({id: core.id, resource: pointer})).content, ref);
  await assert.rejects(engine.load({id: core.id, resource: path}), /not declared/);
  await assert.rejects(f.engine({privateSkills: [input], profile: {...profile, user: 'member-bob'}}), /scope/);
  await assert.rejects(f.engine({privateSkills: [input], profile: {...profile, version: '3'}}), /scope/);
  for (const change of [
    {review: 'draft'}, {content: 'changed'}, {title: 'changed'}, {requirements},
    {resources: [{path, content: ref + 'changed', sha256: sha(ref)}]},
    {resources: [{path: '../escape', content: ref, sha256: sha(ref)}], version: undefined},
  ]) await assert.rejects(f.engine({privateSkills: [{...input, ...change}]}));
  assert.equal((await f.engine()).skills.length, 1);
  await assert.rejects(engine.route({ids: [core.id], privateSkills: [input]}), /unexpected field/);
});

test('neutral uses suggest review without rewarding usage, and only reviewed forge methods enter a fresh engine', async t => {
  const {openSkillForge} = await import('../product/lib/skill-forge.mjs');
  const f = await fixture(t);
  await f.add('alpha');
  await f.add('beta');
  await f.seal();
  const host = {...profile, tools: ['lab:instrument']};
  const engine = await f.engine({profile: host});
  const before = await engine.route({query});
  const beta = engine.skills[1];
  await engine.load({id: beta.id, version: beta.version});
  assert.deepEqual((await engine.history()).events, []);
  for (const eventId of ['turn-1', 'turn-2'])
    await engine.observe({id: beta.id, version: beta.version, eventId, outcome: 'neutral'});
  assert.deepEqual(await engine.route({query}), before);
  const {patterns: [pattern]} = await engine.history();
  assert.equal(pattern.signal, 'frequent-use');
  assert.deepEqual(pattern.eventIds, ['turn-1', 'turn-2']);
  const task = 'Compare weekly telescope calibration readings';
  const forge = await openSkillForge({root: f.root, stateDir: f.memoryDir, profile: host, engine});
  const request = await forge.prepare({task, workflow: 'Inspect the weekly readings before comparing exposures.'});
  assert.equal(request.task, task);
  const markdown = [
    '---', 'name: private-weekly-calibration',
    'description: Compare weekly telescope calibration readings against a recorded reference exposure and report differences.',
    '---', '', '# Weekly calibration', '',
    'Collect the reference exposure and compare this week’s values in the same units.',
    'Check the instrument identity and observation times. Stop and report a missing baseline instead of guessing it.',
  ].join('\n');
  const draft = await forge.draft({task, requestId: 'method-1', markdown,
    metadata: {triggers: [task], requirements: {tools: ['lab:instrument'], runtimes: []}},
    resources: [{path: 'references/scale.md', content: ref}]});
  assert.deepEqual(await forge.privateSkills(), []);
  const key = {id: draft.id, version: draft.version};
  await forge.review({...key, reviewedBy: 'reviewer-1', decision: 'accept'});
  const approved = await f.engine({profile: host, privateSkills: await forge.privateSkills()});
  const {receipt, documents} = await approved.assemble({query: task});
  assert.deepEqual(selected(receipt), [key.id]);
  assert.equal(documents[0].content, markdown);
  assert.equal(documents[0].version, key.version);
  assert.equal((await approved.load({...key, resource: receipt.skills[0].resources[0].path})).content, ref);
  assert.deepEqual((await approved.history()).patterns, [pattern]);
  await forge.review({...key, reviewedBy: 'reviewer-1', decision: 'reject'});
  const refreshed = await f.engine({profile: host, privateSkills: await forge.privateSkills()});
  await assert.rejects(refreshed.load(key), /Unknown/);
});

test('automatic routing preserves dotted names, named runtimes and the requested conversion format', async t => {
  const f = await fixture(t);
  await f.add('source-lab-three-statement', {title: 'Three Statement Model', triggers: ['three statement reports using Office JS'],
    summary: 'Review the three statements in Office JS.', requirements: bare});
  await f.add('source-lab-shaders', {title: 'Three.js Shaders', triggers: ['custom shaders in Three.js'], requirements: bare});
  await f.add('source-lab-helm', {title: 'Helm Chart', triggers: ['create a chart'], requirements: {tools: [], runtimes: ['bash']}});
  await f.add('source-lab-plot', {title: 'Data Visualization', triggers: ['create a chart'], requirements: {tools: [], runtimes: ['python']}});
  await f.add('source-lab-markdown', {title: 'Markdown', triggers: ['convert a markdown file'], requirements: bare});
  await f.add('source-lab-pdf', {title: 'PDF', triggers: ['convert a markdown file to PDF'], requirements: {tools: ['pdf'], runtimes: []}});
  await f.seal();
  const engine = await f.engine({profile: {...profile, runtimes: ['bash', 'python']}});
  const scene = await engine.route({query: 'Render a scene using Three.js with custom shaders and shadows'});
  assert.deepEqual(selected(scene), ['source-lab-shaders']);
  assert(!scene.deferred.some(x => x.id === 'source-lab-three-statement'));
  const chart = await engine.route({query: 'Create a chart in Python'});
  assert.deepEqual(selected(chart), ['source-lab-plot']);
  assert.equal(chart.skipped['runtime-mismatch'], 1);
  const pdf = await engine.route({query: 'Convert a Markdown file to PDF'});
  assert.equal(pdf.selection.state, 'abstain');
  assert.equal(pdf.skipped['output-format'], 1);
  assert.equal(pdf.skipped['missing-capabilities'], 1);
});

test('generic engineering plans, named provider work and simple greetings stay distinct', async () => {
  const engine = await openSkillEngine(product, {profile: {tools: ['web']}});
  const provider = 'source-stripe-ai-stripe-implementation-planner';
  const generic = await engine.route({query: 'Please write an implementation plan before any coding', limit: 2});
  assert.deepEqual(selected(generic), ['eternities-forge']);
  assert(generic.deferred.some(item => item.id === provider && item.reason === 'platform-not-requested'));
  assert.deepEqual(selected(await engine.route({query: 'Write an implementation plan for Stripe Billing before coding'})), [provider]);
  assert.deepEqual(selected(await engine.route({query: 'Write a polite hello'})), []);
  assert.deepEqual(selected(await engine.route({query: 'Write a friendly greeting'})), []);
  assert.deepEqual(selected(await engine.route({query: 'Send my colleague a brief introduction'})), ['personal-outreach-and-introductions']);
});
