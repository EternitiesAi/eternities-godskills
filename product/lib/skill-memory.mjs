// Per-host observations are local ranking hints. They never amend the release,
// qualify an activation policy, or attest that an artifact was successful.
import {createHash, randomUUID} from 'node:crypto';
import {lstat, mkdir, open, readFile, rename, unlink} from 'node:fs/promises';
import {dirname, isAbsolute, join, relative, resolve, sep} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';

const check = (ok, message) => { if (!ok) throw new Error(message); };
const hex = value => typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);
export const profileLabel = value => typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_.:+@/-]{0,159}$/.test(value);
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const schema = 'godskills-skill-observations-v1';
const MAX_BYTES = 16 * 1024 * 1024;

export const LESSON_CODES = Object.freeze([
  'confirm-inputs', 'check-permissions', 'pin-dependencies', 'inspect-reference',
  'preview-first', 'preserve-format', 'smallest-change', 'compare-baseline',
  'run-regression-test', 'review-diff', 'verify-artifact', 'cite-primary-sources',
  'reconcile-effects', 'show-example', 'summarize-decisions', 'check-tool-availability',
]);

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object')
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
  return value;
}

export function stableDigest(value) {
  return createHash('sha256').update(JSON.stringify(canonical(value))).digest('hex');
}

export function checkObject(value, keys, name) {
  check(value && typeof value === 'object' && !Array.isArray(value) &&
    [Object.prototype, null].includes(Object.getPrototypeOf(value)) &&
    Object.keys(value).every(key => keys.includes(key)), 'Invalid ' + name + ' or unexpected field');
}

export function checkBudget(value) {
  check(Number.isInteger(value) && value >= 1 && value <= 1000000, 'Budget must be an integer from 1 to 1000000');
  return value;
}

function names(values = [], ordered = false) {
  check(Array.isArray(values) && values.length <= 2000 && new Set(values).size === values.length &&
    Array.from(values).every(profileLabel), 'Invalid or duplicate profile identifiers');
  return ordered ? [...values] : [...values].sort();
}

export function normalizeSkillProfile(input = {}) {
  const identityKeys = ['user', 'agent', 'project', 'version', 'model', 'hostVersion'];
  checkObject(input, [...identityKeys, 'tools', 'runtimes', 'budget', 'allowUpstream', 'prefer', 'exclude', 'preferences'], 'host profile');
  const profile = {};
  for (const key of identityKeys) {
    if (input[key] === undefined) continue;
    check(profileLabel(input[key]), 'Invalid profile ' + key);
    profile[key] = input[key];
  }
  for (const key of ['tools', 'runtimes', 'prefer', 'exclude']) profile[key] = names(input[key]);
  profile.budget = checkBudget(input.budget === undefined ? 1000000 : input.budget);
  profile.allowUpstream = input.allowUpstream === undefined ? true : input.allowUpstream;
  check(typeof profile.allowUpstream === 'boolean', 'Invalid allowUpstream policy');
  const prefs = input.preferences === undefined ? {} : input.preferences;
  checkObject(prefs, ['language', 'units', 'output', 'tools'], 'host preferences');
  profile.preferences = {};
  for (const key of ['language', 'units', 'output']) {
    if (prefs[key] === undefined) continue;
    check(profileLabel(prefs[key]) && prefs[key].length <= 64, 'Invalid ' + key + ' preference');
    profile.preferences[key] = prefs[key];
  }
  if (prefs.tools !== undefined) profile.preferences.tools = names(prefs.tools, true);
  return profile;
}

export function profileIdentity(input) {
  const profile = normalizeSkillProfile(input);
  const {user, agent, project} = profile;
  return {
    scopeId: user && agent && project ? stableDigest([user, agent, project]) : null,
    profileId: stableDigest(profile),
  };
}

// No free-form task, transcript or user-supplied numeric score. The optional
// host-reviewed workflow note stays in history and never enters a route.
const eventFields = ['eventId', 'id', 'version', 'taskType', 'outcome', 'lesson', 'workflow', 'evidenceSha256'];
const outcomes = new Map([['helpful', 4], ['unhelpful', -4], ['blocked', -2], ['neutral', 0]]);
function observation(input, profileId) {
  checkObject(input, eventFields, 'observation');
  const {eventId, id, version, taskType, outcome, lesson, workflow, evidenceSha256} = input;
  check(profileLabel(eventId) && profileLabel(id) && hex(version) && hex(profileId), 'Invalid observation identity or version');
  check(outcomes.has(outcome), 'Unknown observation outcome');
  if (taskType !== undefined) check(profileLabel(taskType), 'Invalid observation task type');
  if (lesson !== undefined) check(LESSON_CODES.includes(lesson), 'Unknown lesson code');
  if (evidenceSha256 !== undefined) check(hex(evidenceSha256), 'Invalid observation evidence digest');
  if (workflow !== undefined) {
    check(typeof workflow === 'string' && workflow.trim() && workflow.length <= 320 &&
      !/[\p{C}\p{Zl}\p{Zp}]/u.test(workflow) &&
      !/(?:\b(?:authorization|password|api[_ -]?key|secret|access[_ -]?token)\s*[:=]|-----BEGIN|\b(?:sk-|ghp_)[\w-]{12,})/i.test(workflow),
    'Workflow must be one short reviewed line without credentials');
  }
  const event = {profileId};
  for (const field of eventFields) if (input[field] !== undefined) event[field] = input[field];
  return {...event, revision: stableDigest(event)};
}

function validateState(state, scopeId) {
  checkObject(state, ['schema', 'scopeId', 'events', 'forgotten', 'digest'], 'memory file');
  const {digest, ...unsigned} = state;
  check(state.schema === schema && state.scopeId === scopeId && Array.isArray(state.events) &&
    Array.isArray(state.forgotten) && state.forgotten.every(hex) && digest === stableDigest(unsigned),
  'Invalid memory digest or scope');
  const ids = new Set(state.forgotten), evidence = new Set();
  for (const {profileId, revision, ...input} of state.events) {
    check(observation(input, profileId).revision === revision, 'Invalid observation revision');
    const key = stableDigest(input.eventId);
    check(!ids.has(key), 'Duplicate or forgotten event ID');
    ids.add(key);
    if (input.evidenceSha256) {
      const key = stableDigest([input.id, input.evidenceSha256]);
      check(!evidence.has(key), 'Duplicate evidence for this skill');
      evidence.add(key);
    }
  }
  return unsigned;
}

export async function rejectLinkedPath(path) {
  for (let part = resolve(path); ; part = dirname(part)) {
    const stat = await lstat(part).catch(error => {
      if (error.code !== 'ENOENT') throw error;
    });
    check(!stat?.isSymbolicLink(), 'Linked path rejected');
    if (dirname(part) === part) return;
  }
}

async function privateStat(path, directory) {
  const stat = await lstat(path).catch(error => {
    if (error.code !== 'ENOENT') throw error;
  });
  if (!stat) return null;
  check(directory ? stat.isDirectory() : stat.isFile() && stat.nlink === 1, 'Invalid or linked memory path');
  if (process.platform !== 'win32')
    check((stat.mode & 0o077) === 0 && stat.uid === process.getuid(), 'Memory permissions must be private to this host user');
  return stat;
}

async function writeState(file, state) {
  const data = JSON.stringify({...state, digest: stableDigest(state)}) + '\n';
  check(Buffer.byteLength(data) <= MAX_BYTES, 'Memory capacity exceeded');
  const temp = file + '.' + randomUUID() + '.tmp';
  const handle = await open(temp, 'wx', 0o600);
  try {
    try {
      await handle.writeFile(data);
      await handle.sync();
    } finally { await handle.close(); }
    await rename(temp, file);
  } catch (error) {
    await unlink(temp).catch(() => {});
    throw error;
  }
}

async function withLock(dir, update) {
  const lock = join(dir, 'observations.lock');
  let handle;
  for (let attempt = 0; !handle; attempt++) {
    try { handle = await open(lock, 'wx', 0o600); }
    catch (error) {
      if (error.code !== 'EEXIST') throw error;
      check(attempt < 100, 'Memory busy. Check for a live writer before recovering a stale lock.');
      await delay(20);
    }
  }
  try { return await update(); }
  finally { await handle.close(); await unlink(lock); }
}

// A pattern is a follow-up for review. Count observations, never executions.
function recurringPatterns(events) {
  const groups = new Map();
  for (const {eventId, id, version, taskType = null, outcome, lesson = null, active} of events) {
    if (!active) continue;
    const group = {id, version, taskType, outcome, lesson};
    const key = stableDigest(group);
    const value = groups.get(key) ?? {...group, occurrences: 0, eventIds: [],
      signal: outcome === 'neutral' ? 'frequent-use' : outcome === 'helpful' ? 'consider-reuse' : 'review-gap'};
    value.occurrences++;
    value.eventIds.push(eventId);
    groups.set(key, value);
  }
  return [...groups.values()].filter(row => row.occurrences >= 2);
}

export async function openSkillMemory({root, memoryDir, profile, lookup, admissible}) {
  const {scopeId, profileId} = profileIdentity(profile);
  let dir, file;
  if (memoryDir !== undefined) {
    check(scopeId && profile.version, 'Memory requires user, agent, project and profile version');
    check(typeof memoryDir === 'string' && isAbsolute(memoryDir), 'Memory requires an absolute directory');
    dir = resolve(memoryDir, scopeId);
    const rel = relative(root, dir);
    check(isAbsolute(rel) || rel === '..' || rel.startsWith('..' + sep), 'Memory must be outside the product');
    file = join(dir, 'observations.json');
    await rejectLinkedPath(dir);
  }

  async function read() {
    const empty = {schema, scopeId, events: [], forgotten: []};
    if (!dir) return empty;
    await rejectLinkedPath(dir);
    if (!await privateStat(dir, true)) return empty;
    const stat = await privateStat(file, false);
    if (!stat) return empty;
    check(stat.size <= MAX_BYTES, 'Invalid memory size');
    return validateState(JSON.parse(await readFile(file, 'utf8')), scopeId);
  }

  async function mutate(action, input) {
    check(dir, 'Memory disabled. Supply a private host directory.');
    const correcting = action === 'correct', forgetting = action === 'forget';
    checkObject(input, forgetting ? ['eventId'] : correcting ? [...eventFields, 'expectedRevision'] : eventFields, action);
    const {expectedRevision, ...fields} = input;
    const {eventId} = fields;
    check(profileLabel(eventId), 'Invalid event ID');
    if (expectedRevision !== undefined) check(hex(expectedRevision), 'Invalid expected revision');
    const event = forgetting ? null : observation(fields, profileId);
    if (event) {
      const skill = lookup(event.id);
      check(skill && skill.version === event.version, 'Unknown skill or stale skill version');
      check(!event.taskType || skill.taskTypes.includes(event.taskType), 'Task type is outside this skill');
      check(event.outcome === 'blocked' || admissible(skill), 'Skill unavailable for this host profile');
    }
    await rejectLinkedPath(dir);
    await mkdir(dir, {recursive: true, mode: 0o700});
    await privateStat(dir, true);
    return withLock(dir, async () => {
      const state = await read();
      const index = state.events.findIndex(row => row.eventId === eventId);
      const prior = state.events[index], key = stableDigest(eventId);
      if (forgetting) {
        if (!prior) return {status: 'unchanged'};
        state.events.splice(index, 1);
        state.forgotten.push(key);
        state.forgotten.sort();
      } else {
        check(!state.forgotten.includes(key), 'Forgotten event ID cannot be replayed');
        if (prior?.revision === event.revision) return {status: 'unchanged', revision: prior.revision};
        if (correcting) {
          check(prior && prior.profileId === profileId && prior.id === event.id && prior.version === event.version,
            'Cannot correct an absent event or change its profile or skill');
          check(expectedRevision === undefined || prior.revision === expectedRevision, 'Stale correction revision');
          state.events[index] = event;
        } else {
          check(!prior, 'Event ID already exists. Use correct to replace an observation.');
          state.events.push(event);
        }
        state.events.sort((a, b) => compare(a.eventId, b.eventId));
        validateState({...state, digest: stableDigest(state)}, scopeId);
      }
      await writeState(file, state);
      return forgetting ? {status: 'forgotten'} : {status: correcting ? 'corrected' : 'recorded', revision: event.revision};
    });
  }

  async function history() {
    const state = await read();
    const events = state.events.map(row => ({...row, active:
      row.profileId === profileId && lookup(row.id)?.version === row.version}));
    return {schema, profileId, events, patterns: recurringPatterns(events)};
  }

  async function signals(taskType) {
    const result = new Map();
    for (const event of (await read()).events) {
      if (event.profileId !== profileId || lookup(event.id)?.version !== event.version ||
        (event.taskType && event.taskType !== taskType)) continue;
      const signal = result.get(event.id) ?? {score: 0, lessons: []};
      signal.score += outcomes.get(event.outcome);
      if (event.lesson && !signal.lessons.includes(event.lesson)) signal.lessons.push(event.lesson);
      result.set(event.id, signal);
    }
    for (const value of result.values()) {
      value.score = Math.max(-12, Math.min(12, value.score));
      value.lessons.sort();
    }
    return result;
  }

  return {scopeId, profileId, history, signals,
    observe: input => mutate('observe', input),
    correct: input => mutate('correct', input),
    forget: input => mutate('forget', input)};
}
