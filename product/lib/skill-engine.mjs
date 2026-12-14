// A portable host chooses what to disclose. No route, pin, observation or
// document gives the caller permission to execute code or use a host tool.
import {createHash} from 'node:crypto';
import {lstat, readFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {rankCatalog, readReleaseFile} from './product.mjs';
import {affirmativeRequestClauses} from './request-scope.mjs';
import {lexicalSelectionBoundary} from './selection-boundary.mjs';
import {
  checkBudget, checkObject, normalizeSkillProfile, openSkillMemory,
  profileIdentity, profileLabel, rejectLinkedPath, stableDigest,
} from './skill-memory.mjs';

const check = (ok, message) => { if (!ok) throw new Error(message); };
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const hex = text => typeof text === 'string' && /^[a-f0-9]{64}$/.test(text);
const slug = text => typeof text === 'string' && text.length <= 160 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(text);
const tokens = bytes => Math.ceil(bytes / 4);
const normalize = text => (text.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).join(' ');
const joinDottedWords = text => text.replace(/(?<=\p{L})\.(?=\p{L})/gu, '');
const estimator = 'ceil(UTF-8 bytes / 4) per document, excluding wrappers';
const policy = {authority: 'none', activation: 'none', execution: 'none'};
const libraryPath = 'library/index.json';

function freeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

function identifiers(list, label, max = 2000, valid = slug) {
  check(Array.isArray(list) && list.length <= max && Array.from(list).every(valid) &&
    new Set(list).size === list.length, 'Invalid or duplicate ' + label);
  return [...list];
}

function validateCard(card, version = stableDigest(card)) {
  check(slug(card.id) && slug(card.category) && typeof card.title === 'string' && card.title.trim() &&
    typeof card.summary === 'string' && card.summary.trim() && hex(card.entrypointSha256),
  'Invalid skill metadata');
  for (const key of ['taskTypes', 'triggers', 'antiTriggers']) {
    const list = card[key];
    check(Array.isArray(list) && (key === 'antiTriggers' || list.length) &&
      list.every(term => typeof term === 'string' && term.trim()), 'Invalid ' + key + ' metadata');
  }
  checkObject(card.requirements, ['tools', 'runtimes'], 'skill requirements');
  for (const key of ['tools', 'runtimes']) identifiers(card.requirements[key], key, 2000, profileLabel);
  for (const key of ['compatibleWith', 'conflictsWith'])
    if (card[key] !== undefined) identifiers(card[key], key);
  check(Number.isSafeInteger(card.bytes) && card.bytes > 0 && card.estimatedTokens === tokens(card.bytes),
    'Invalid entrypoint size');
  return freeze({...card, version});
}

// The host supplies the release trust root. A self-digest alone cannot prove
// publisher identity. Read only index bytes here and recheck bodies on demand.
async function readIndexes(root, {release, expectedReleaseId, catalog}) {
  if (!release) {
    const path = join(root, 'release.json');
    await rejectLinkedPath(path);
    check((await lstat(path)).isFile(), 'Invalid release manifest');
    release = JSON.parse(await readFile(path, 'utf8'));
  }
  check(release.schema === 'eternities-godskills-release-v1' && release.files &&
    sha256(JSON.stringify(release.files, null, 2) + '\n') === release.releaseId,
  'Release identity mismatch');
  if (expectedReleaseId !== undefined) check(release.releaseId === expectedReleaseId, 'Unexpected release ID');
  const read = async path => JSON.parse(await readReleaseFile(root, release, path));
  const native = await read('catalog.json');
  check(native.schema === 'eternities-godskills-catalog-v1' && Array.isArray(native.skills) &&
    native.skills.length === release.skillCount, 'Invalid native skill index');
  const library = Object.hasOwn(release.files, libraryPath) ? await read(libraryPath) : null;
  if (library) check(library.schema === 'godskills-agent-library-v1' && library.authority === 'none' &&
    library.activation === 'none' && Array.isArray(library.skills), 'Invalid upstream skill index');

  // A preverified workbench can supply native sizes. Never accept its optional
  // provenance or other enrichment as replacement routing metadata.
  const cached = new Map((catalog?.skills ?? []).map(card => [card.id, card]));
  function verifyFile(path, digest, prefix) {
    check(typeof path === 'string' && path.startsWith(prefix) && !/[\\:\x00-\x1f]/.test(path) &&
      path.split('/').every(part => part && part !== '.' && part !== '..') &&
      hex(digest) && Object.hasOwn(release.files, path) && release.files[path] === digest,
    'Skill path or digest does not match release');
  }
  async function cardFor(item, kind) {
    const {id, entrypoint, entrypointSha256, resources} = item;
    check(slug(id) && Array.isArray(resources), 'Invalid release skill');
    let prefix, bytes;
    if (kind === 'native') {
      prefix = 'skills/' + id + '/';
      check(entrypoint === prefix + 'SKILL.md', 'Invalid native entrypoint');
      const snapshot = cached.get(id);
      if (snapshot?.entrypointSha256 === entrypointSha256 && snapshot?.bytes) bytes = snapshot.bytes;
      else {
        const path = join(root, entrypoint);
        await rejectLinkedPath(path);
        const stat = await lstat(path);
        check(stat.isFile(), 'Invalid native entrypoint file');
        bytes = stat.size;
      }
    } else {
      check(item.kind === 'upstream' && slug(item.source?.id) && id.startsWith('source-' + item.source.id + '-') &&
        item.requirements && entrypoint.endsWith('/SKILL.md'), 'Invalid upstream identity or requirements');
      prefix = 'library/sources/' + item.source.id + '/';
      bytes = item.bytes;
    }
    verifyFile(entrypoint, entrypointSha256, prefix);
    const seen = new Set([entrypoint]);
    for (const {path, sha256} of resources) {
      verifyFile(path, sha256, prefix);
      check(!seen.has(path), 'Duplicate resource path');
      seen.add(path);
    }
    return validateCard({...item, kind, title: item.title ?? id.replaceAll('-', ' '), bytes,
      estimatedTokens: item.estimatedTokens ?? tokens(bytes),
      requirements: item.requirements ?? {tools: [], runtimes: []}});
  }
  const local = await Promise.all(native.skills.map(item => cardFor(item, 'native')));
  const upstream = await Promise.all((library?.skills ?? []).map(item => cardFor(item, 'upstream')));
  return {release, cards: [...local, ...upstream]};
}

function privateCard(input, identity, bodies) {
  const {id, content, entrypointSha256, scopeId, profileId, review, title, summary,
    category, triggers, antiTriggers, taskTypes, requirements, resources = []} = input;
  check(scopeId && scopeId === identity.scopeId && profileId === identity.profileId &&
    review === 'approved' && slug(id) && id.startsWith('private-'), 'Unapproved or out-of-scope private skill');
  check(typeof content === 'string' && sha256(content) === entrypointSha256, 'Private skill digest mismatch');
  check(Array.isArray(resources), 'Invalid private skill resources');
  const core = {id, title, summary, category, triggers, antiTriggers, taskTypes, requirements};
  const version = stableDigest({...core, scopeId, profileId, entrypointSha256,
    resources: resources.map(({path, sha256}) => ({path, sha256}))});
  check(input.version === version, 'Private skill version mismatch');
  const bytes = Buffer.byteLength(content), prefix = 'private/' + id + '/';
  bodies.set(prefix + 'SKILL.md', content);
  const refs = resources.map(({path, content, sha256: digest}) => {
    check(typeof path === 'string' && !/[\\:\x00-\x1f]/.test(path) &&
      path.split('/').every(part => part && part !== '.' && part !== '..') &&
      !bodies.has(prefix + path), 'Invalid private resource path');
    check(typeof content === 'string' && sha256(content) === digest, 'Private resource digest mismatch');
    bodies.set(prefix + path, content);
    return {path: prefix + path, sha256: digest};
  });
  return validateCard({
    ...core, kind: 'private', entrypoint: prefix + 'SKILL.md', entrypointSha256, resources: refs,
    bytes, estimatedTokens: tokens(bytes), review, maturity: 'host-approved',
  }, version);
}

function hostBlock(skill, profile) {
  if (profile.exclude.includes(skill.id)) return {reason: 'profile-excluded'};
  if (skill.kind === 'upstream') {
    if (!profile.allowUpstream) return {reason: 'upstream-disabled'};
    if (skill.review?.content !== 'screened' || skill.review?.license !== 'evidence-recorded')
      return {reason: 'upstream-review-required'};
  }
  const tools = skill.requirements.tools.filter(name => !profile.tools.includes(name));
  const runtimes = skill.requirements.runtimes.filter(name => !profile.runtimes.includes(name));
  if (tools.length || runtimes.length) return {reason: 'missing-capabilities', missing: {tools, runtimes}};
  return null;
}

function inconsistent(left, right) {
  return left.conflictsWith?.includes(right.id) ||
    (left.compatibleWith !== undefined && !left.compatibleWith.includes(right.id));
}

// A term shared by the publisher name, title and every trigger is a narrow
// platform cue. Having web access alone cannot establish that platform.
function platformCue(skill) {
  if (skill.kind !== 'upstream' || !skill.source.repository) return;
  const owner = normalize(skill.source.repository.split('/')[0]);
  if (owner && [skill.title, ...skill.triggers].every(value =>
    (' ' + normalize(value) + ' ').includes(' ' + owner + ' '))) return owner;
}

function rejection(skill, request, selected, profile, cues) {
  const blocked = hostBlock(skill, profile);
  if (blocked) return blocked;
  if (request.exclude.includes(skill.id)) return {reason: 'request-excluded'};
  if (request.category && request.category !== skill.category) return {reason: 'category'};
  if (request.taskType && !skill.taskTypes.includes(request.taskType)) return {reason: 'task-type'};
  if (request.query) {
    if (skill.antiTriggers.some(term => cues.text.includes(' ' + normalize(term) + ' '))) return {reason: 'anti-trigger'};
    const platform = !request.ids && platformCue(skill);
    if (platform && !(' ' + cues.live + ' ').includes(' ' + platform + ' ')) return {reason: 'platform-not-requested'};
    if (cues.runtime || cues.target) {
      const words = normalize([skill.title, skill.summary, ...skill.triggers].join(' ')).split(' ');
      if (cues.runtime && skill.requirements.runtimes.length && !skill.requirements.runtimes.includes(cues.runtime) &&
        !words.includes(cues.runtime)) return {reason: 'runtime-mismatch'};
      if (cues.target && !words.includes(cues.target) && !words.includes(cues.target + 's')) return {reason: 'output-format'};
    }
  }
  if (!request.ids && (skill.explicitOnly || skill.id === 'eternities-pantheon')) return {reason: 'explicit-only'};
  const conflict = selected.find(other => inconsistent(skill, other) || inconsistent(other, skill));
  if (conflict) return {reason: 'conflict', with: conflict.id};
  return null;
}

// Dotted names such as Three.js are one concept. Matching "three" and "JS"
// in unrelated parts of a financial method would invent a second task cue.
// Apply narrow, positive runtime and file-conversion hints to automatic matches.
function taskCues({query, ids}, runtimes) {
  const text = query && ' ' + normalize(query) + ' ';
  if (ids) return {text};
  const live = normalize(affirmativeRequestClauses(query).map(joinDottedWords).join(' '));
  const runtime = [...live.matchAll(/\b(?:in|using|with|via) ([a-z0-9]+)\b/g)]
    .map(match => match[1]).find(word => runtimes.has(word));
  const target = /\b(?:convert|turn|transform|export|save|render)\b(?: \w+){0,12} (?:to|into|as) (?:an? )?(csv|tsv|pdf|xlsx?|docx?|pptx?|png|svg|html|json|yaml|markdown|mp4|webm|wav|mp3)\b/.exec(live)?.[1];
  const repair = /\b(?:fix|repair)\b.*\b(?:broken|fails|failing|not working)\b/.test(live);
  const lexical = joinDottedWords(query);
  const hint = ' debug';
  const plan = /\b(?:implementation plan(?:ning)?|plan(?:ning)? (?:the |an )?implementation)\b/.test(live);
  return {text, live, runtime, target, plan, query: repair && lexical.length + hint.length <= 4096 ? lexical + hint : lexical};
}

function parseRequest(input, byId, profile) {
  checkObject(input, ['query', 'ids', 'exclude', 'category', 'taskType', 'need', 'budget', 'limit'], 'skill request');
  const {query, category, taskType, need = 'unknown', exclude = []} = input;
  if (query !== undefined) check(typeof query === 'string' && query.trim() && query.length <= 4096, 'Invalid query');
  let ids;
  if (input.ids !== undefined) {
    ids = identifiers(input.ids, 'skill IDs', 20);
    check(ids.length && ids.every(id => byId.has(id)), 'Empty or unknown skill IDs');
  } else {
    check(query, 'Supply a task or exact skill IDs');
    const name = query.trim().toLowerCase().replace(/^\//, '');
    if (byId.has(name)) ids = [name];
  }
  if (category !== undefined) check(slug(category) && [...byId.values()].some(skill => skill.category === category), 'Unknown category');
  if (taskType !== undefined) check(slug(taskType) && [...byId.values()].some(skill => skill.taskTypes.includes(taskType)), 'Unknown task type');
  check(['unknown', 'none', 'specialist'].includes(need), 'Invalid specialist need');
  const limit = input.limit === undefined ? (ids ? 20 : 1) : input.limit;
  check(Number.isInteger(limit) && limit >= 1 && limit <= 20, 'Limit must be an integer from 1 to 20');
  const budget = Math.min(profile.budget, checkBudget(input.budget === undefined ? 6000 : input.budget));
  return {query, ids, category, taskType, budget, limit, need, exclude: identifiers(exclude, 'exclusions').sort()};
}

// Keep the existing corroborated task order above profile hints. A weak word
// overlap cannot be made sufficient by accumulating feedback.
const fillers = new Set('about their it old into get give very find also want been would could one some here there when where have has each well'.split(' '));
const generic = new Set(('build create design check audit test tests verify plan write review generate split fix broken make ' +
  'use run work data tool tools source skill skills file files code help new good issue project turn text ' +
  'polite friendly simple brief formal informal casual concise short').split(' '));
const taskAction = /\b(?:write|draft|create|build|generate|prepare|design|format|edit|rewrite|transform|convert|turn|implement|review|repair|audit|fix|debug|check|analy[sz]e|test|compare)\b/;
function rankMatches(catalog, request, profile, signals, cues) {
  if (request.ids) return request.ids.map(id => ({id, score: null, reasons: ['Exact skill ID'], terms: []}));
  const {results} = rankCatalog(catalog, cues.query, {ranking: 'context'});
  const {live} = cues;
  const matches = [];
  for (const row of results) {
    const matched = row.matchedTerms.filter(term => !fillers.has(term));
    const terms = matched.filter(term => !generic.has(term));
    const {exact, intent, contextual, priority} = row.match;
    const planning = cues.plan && row.category === 'engineering' && row.taskTypes.includes('plan') &&
      /\bplanning\b/i.test(row.summary) && /\bimplementation\b/i.test(row.summary);
    const strong = exact || intent || contextual || planning;
    const singleCue = request.need === 'specialist' || !live.includes(' ') ||
      (taskAction.test(live) && row.score >= 35);
    if (!strong && (!terms.length || (matched.length < 2 && !singleCue))) continue;
    const preferred = profile.prefer.includes(row.id) ? 8 : 0;
    const learned = signals.get(row.id)?.score ?? 0;
    const lexical = row.score + (planning ? 60 : 0);
    const bound = Math.min(20, lexical * 0.2);
    const bias = Math.max(-bound, Math.min(bound, preferred + learned));
    const reasons = [...row.reasons];
    if (planning) reasons.push('Engineering implementation planning');
    if (preferred) reasons.push('Host preference');
    if (learned) reasons.push(learned > 0 ? 'Positive reported feedback' : 'Negative reported feedback');
    matches.push({id: row.id, terms, priority, strong, reasons, estimatedTokens: row.estimatedTokens,
      score: Math.round((lexical + bias) * 1000) / 1000});
  }
  return matches.sort((a, b) => b.priority - a.priority || b.score - a.score ||
    a.estimatedTokens - b.estimatedTokens || compare(a.id, b.id));
}

function provenance(skill) {
  if (skill.kind !== 'upstream') return {};
  const {id, repository, commit, path, url, license, modifications} = skill.source;
  return {source: {id, repository, commit, path, url, license, modifications}};
}

function entryMetadata(skill) {
  return {requirements: skill.requirements, resources: skill.resources.map(({path, sha256, bytes, type}) =>
    ({path, sha256, ...(bytes === undefined ? {} : {bytes}), ...(type ? {type} : {})}))};
}

function selectedCard(skill, match, signal) {
  const {id, version, kind, title, category, summary, taskTypes, entrypoint, entrypointSha256,
    maturity, review, verification, estimatedTokens, bytes} = skill;
  return {id, version, kind, title, category, summary, taskTypes, entrypoint, entrypointSha256,
    ...entryMetadata(skill), ...provenance(skill), maturity, ...(review ? {review} : {}), ...(verification ? {verification} : {}),
    estimatedTokens, bytes, score: match.score, reasons: match.reasons, lessons: signal?.lessons ?? []};
}

export async function openSkillEngine(root, options = {}) {
  checkObject(options, ['profile', 'release', 'catalog', 'memoryDir', 'expectedReleaseId', 'privateSkills'], 'engine options');
  root = resolve(root);
  const snapshot = structuredClone(options);
  const profile = normalizeSkillProfile(snapshot.profile);
  const {cards, release} = await readIndexes(root, snapshot);
  const {releaseId} = release;
  const bodies = new Map();
  if (snapshot.privateSkills !== undefined) {
    check(Array.isArray(snapshot.privateSkills), 'Invalid private skills');
    const identity = profileIdentity(profile);
    check(!snapshot.privateSkills.length || (identity.scopeId && profile.version), 'Private skills need a scoped profile version');
    for (const input of snapshot.privateSkills) cards.push(privateCard(input, identity, bodies));
  }
  const skills = freeze(cards.sort((a, b) => compare(a.id, b.id)));
  const byId = new Map(skills.map(skill => [skill.id, skill]));
  check(byId.size === skills.length, 'Duplicate skill ID');
  const memory = await openSkillMemory({root, memoryDir: snapshot.memoryDir, profile,
    lookup: id => byId.get(id), admissible: skill => !hostBlock(skill, profile)});
  const {profileId, scopeId, observe, correct, forget, history} = memory;
  // Keep anti-triggered matches visible as explicit rejections. The gate below
  // applies to suggestions and pins alike, before budget or count clipping.
  const runtimes = new Set(skills.flatMap(skill => skill.requirements.runtimes));
  const catalog = {schema: 'eternities-godskills-catalog-v1',
    skills: skills.map(skill => ({...skill, title: joinDottedWords(skill.title), summary: joinDottedWords(skill.summary),
      triggers: skill.triggers.map(joinDottedWords), antiTriggers: []}))};

  async function route(input) {
    const request = parseRequest(input, byId, profile);
    const {budget, limit, query, ids} = request;
    const abstention = request.need === 'none' ? 'host-supplied-no-need' : query && lexicalSelectionBoundary(query);
    const signals = abstention ? new Map() : await memory.signals(request.taskType);
    const cues = taskCues(request, runtimes);
    const matches = abstention ? [] : rankMatches(catalog, request, profile, signals, cues);
    const selected = [], deferred = [], covered = new Set(), chosen = [], skipped = {};
    const compound = /\b(?:and|then|also|plus)\b|[;,]/i.test(query ?? '');
    let estimatedTokens = 0;
    for (const match of matches) {
      const skill = byId.get(match.id);
      let reason = rejection(skill, request, chosen, profile, cues);
      if (!reason && selected.length >= limit) reason = {reason: 'limit'};
      if (!reason && !ids && selected.length && (!compound || !match.terms.some(term => !covered.has(term)) ||
        (!match.strong && match.score < selected[0].score * 0.5))) reason = {reason: 'overlap'};
      if (!reason && estimatedTokens + skill.estimatedTokens > budget) reason = {reason: 'budget', estimatedTokens: skill.estimatedTokens};
      if (reason) {
        skipped[reason.reason] = (skipped[reason.reason] ?? 0) + 1;
        if (ids || deferred.length < 8) deferred.push({id: skill.id, ...reason});
        continue;
      }
      match.terms.forEach(term => covered.add(term));
      estimatedTokens += skill.estimatedTokens;
      selected.push(selectedCard(skill, match, signals.get(skill.id)));
      chosen.push(skill);
    }
    const basis = abstention || (selected.length ? (ids ? 'explicit-skill-ids' : 'eligible-task-match') :
      skipped.budget ? 'insufficient-budget' :
      deferred.length ? 'no-eligible-skill' : 'no-matching-skills');
    const receipt = {
      schema: 'godskills-skill-route-v1', ...policy, releaseId, profileId, requestId: stableDigest(request),
      selection: {state: selected.length ? 'selected' : 'abstain', basis},
      preferences: profile.preferences, skills: selected, deferred, skipped, candidateCount: matches.length,
      limit, budget, estimator, estimatedTokens, remainingTokens: budget - estimatedTokens,
    };
    return freeze({...receipt, routeId: stableDigest(receipt)});
  }

  async function load(input) {
    checkObject(input, ['id', 'version', 'resource', 'budget'], 'skill load request');
    const {id, version, resource, budget = profile.budget} = input;
    const skill = byId.get(id);
    check(skill, 'Unknown skill ID');
    check(version === undefined || version === skill.version, 'Stale skill version');
    const blocked = hostBlock(skill, profile);
    check(!blocked, 'Skill unavailable: ' + blocked?.reason);
    const cap = Math.min(checkBudget(budget), profile.budget);
    const entry = resource === undefined;
    const file = entry ? {path: skill.entrypoint, sha256: skill.entrypointSha256, type: 'entrypoint'} :
      skill.resources.find(item => item.path === resource);
    check(file, 'Resource not declared by this skill');
    let data;
    if (skill.kind === 'private') data = Buffer.from(bodies.get(file.path));
    else {
      const path = join(root, file.path);
      await rejectLinkedPath(path);
      const stat = await lstat(path);
      check(stat.isFile(), 'Only regular files can be disclosed');
      check(tokens(stat.size) <= cap, 'Document exceeds context budget');
      data = await readReleaseFile(root, release, file.path);
    }
    check(sha256(data) === file.sha256 && (!entry || data.length === skill.bytes), 'Document digest or size changed');
    const estimatedTokens = tokens(data.length);
    check(estimatedTokens <= cap, 'Document exceeds context budget');
    const content = data.toString('utf8');
    check(Buffer.from(content).equals(data) && !content.includes('\0'), 'Only UTF-8 documents can be disclosed');
    return freeze({schema: 'godskills-skill-document-v1', ...policy, releaseId, id, version: skill.version, kind: skill.kind,
      ...(entry ? entryMetadata(skill) : {}), ...provenance(skill),
      type: file.type ?? 'reference', path: file.path, sha256: file.sha256, bytes: data.length, content, estimator, estimatedTokens});
  }

  async function assemble(input) {
    const receipt = await route(input);
    const documents = [];
    for (const {id, version, estimatedTokens} of receipt.skills)
      documents.push(await load({id, version, budget: estimatedTokens}));
    return freeze({receipt, documents});
  }

  return freeze({releaseId, profileId, scopeId, skills, route, load, assemble, observe, correct, forget, history});
}
