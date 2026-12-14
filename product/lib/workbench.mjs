import {resolve} from 'node:path';
import {readReleaseFile, searchCatalog, selectSkills, verifyProduct} from './product.mjs';
import {inspectionRecord} from './navigation.mjs';
import {availableMissions} from './missions.mjs';
import {registryPath, sourceReport, validateRegistry} from './sources.mjs';

const check = (condition, message) => { if (!condition) throw new Error(message); };
const normalize = value => value.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
const options = new Set(['query', 'mission', 'ids', 'budget', 'limit', 'need', 'category', 'taskType']);
const estimator = 'ceil(UTF-8 entrypoint bytes / 4) per skill, excluding optional references';

// The server, CLI and MCP all consume the same verified snapshot. Do not allow
// a later request to change the content, provenance or budget of another one.
function freeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

function validateFilters(catalog, {category, taskType}) {
  if (category !== undefined) check(catalog.skills.some(item => item.category === category), 'Unknown category');
  if (taskType !== undefined) check(catalog.skills.some(item => item.taskTypes.includes(taskType)), 'Unknown task type');
}

// Keep additional guidance only when it explains more of the request.
// The search API still returns alternatives for callers wanting broader recall.
const genericActions = new Set('build create design check audit test tests verify plan write review generate split'.split(' '));
function complementarySteps(results, query) {
  const steps = [], covered = new Set();
  const compound = /\b(?:and|then|also|plus)\b|[;,]/i.test(query);
  for (const candidate of results) {
    const {id, reasons, matchedTerms, score} = candidate;
    const distinct = matchedTerms.filter(term => !genericActions.has(term) && !covered.has(term));
    const taskMatch = reasons.some(reason => /^(?:Exact skill name|Lexical intent|Related task wording|Phrase match)/.test(reason));
    if (!taskMatch && !distinct.length) continue;
    if (steps.length && !taskMatch && (distinct.length < (compound ? 1 : 2) || score < results[0].score * 0.4)) continue;
    steps.push({id, phase: steps.length ? 'Complement' : 'Primary', reason: reasons.join(' · ')});
    matchedTerms.forEach(term => covered.add(term));
    if (reasons.includes('Exact skill name')) break;
  }
  return steps;
}

function compose(board, input) {
  check(input && typeof input === 'object' && !Array.isArray(input) &&
    Object.keys(input).every(key => options.has(key)), 'Invalid plan options');
  const {query, mission, ids, budget = 6000, need = 'unknown', category, taskType} = input;
  const explicit = mission !== undefined || ids !== undefined;
  const limit = input.limit === undefined ? (explicit ? 20 : 3) : input.limit;
  check(query !== undefined || explicit, 'Supply a task, mission or skill IDs');
  check(mission === undefined || ids === undefined, 'Choose a mission or ordered skill IDs');
  check(Number.isInteger(budget) && budget >= 1 && budget <= 1000000, 'Budget must be an integer from 1 to 1000000');
  check(Number.isInteger(limit) && limit >= 1 && limit <= 20, 'Limit must be an integer from 1 to 20');
  check(['unknown', 'specialist', 'none'].includes(need), 'Invalid specialist need');
  validateFilters(board.catalog, input);

  let steps;
  if (mission !== undefined) {
    const recipe = board.missions.find(entry => entry.id === mission);
    check(recipe, 'Unknown mission ID');
    steps = recipe.steps;
  } else if (ids !== undefined) {
    check(Array.isArray(ids) && ids.length <= 20, 'Supply 1 to 20 skill IDs');
    steps = selectSkills(board.catalog, ids).map(({id}) => ({
      id, phase: 'Requested', reason: 'Included by explicit skill ID',
    }));
  }

  // A supplied task can narrow a named plan. It cannot silently add methods.
  const search = query === undefined ? null : board.search(query, {limit: 20, need, category, taskType});
  const abstention = need === 'none' ? 'host-supplied-no-need' : search?.abstentionReason;
  if (!steps) steps = complementarySteps(search.results, query);
  const skills = [], deferred = [];
  let estimatedTokens = 0;
  for (const {id, phase, reason} of abstention ? [] : steps) {
    const skill = board.catalog.skills.find(item => item.id === id);
    const {title, entrypoint, entrypointSha256, summary, maturity, antiTriggers} = skill;
    const cost = skill.estimatedTokens;
    const excluded = (category && category !== skill.category) || (taskType && !skill.taskTypes.includes(taskType)) ||
      (query && antiTriggers.some(phrase => normalize(query).includes(normalize(phrase))));
    const skipped = excluded ? 'exclusion' : skills.length >= limit ? 'limit' :
      estimatedTokens + cost > budget ? 'budget' : null;
    if (skipped) {
      deferred.push({id, title, estimatedTokens: cost, reason: skipped});
      continue;
    }
    estimatedTokens += cost;
    skills.push({id, title, category: skill.category, summary, maturity, entrypoint, entrypointSha256,
      antiTriggers, estimatedTokens: cost, phase, reason});
  }
  const basis = abstention ?? (skills.length
    ? (mission ? 'curated-mission' : ids ? 'explicit-skill-ids' : search.selection.basis)
    : (deferred.some(step => step.reason === 'budget') ? 'insufficient-budget' : 'no-matching-skills'));
  return freeze({
    schema: 'eternities-godskills-plan-v1', releaseId: board.releaseId, authority: 'none', activation: 'none',
    selection: {state: skills.length ? 'review-required' : 'abstain', basis},
    query: query ?? null, mission: mission ?? null, budget, limit, estimator, estimatedTokens,
    remainingTokens: budget - estimatedTokens, skills, deferred,
  });
}

export async function openWorkbench(root) {
  root = resolve(root);
  const release = await verifyProduct(root);
  const load = path => readReleaseFile(root, release, path);
  const catalog = JSON.parse(await load('catalog.json'));
  const bodies = new Map();
  for (const skill of catalog.skills) {
    const [bytes, metadata] = await Promise.all([
      load(skill.entrypoint), load('skills/' + skill.id + '/skill.json'),
    ]);
    const content = bytes.toString('utf8');
    const title = /^# +([^\r\n]+)/m.exec(content)?.[1]?.trim() || skill.id;
    Object.assign(skill, {title, bytes: bytes.length, estimatedTokens: Math.ceil(bytes.length / 4),
      provenance: JSON.parse(metadata).provenance});
    bodies.set(skill.id, content);
  }
  const sources = Object.hasOwn(release.files, registryPath)
    ? validateRegistry(JSON.parse(await load(registryPath)))
    : {schema: 'godskills-upstream-registry-v1', checkedAt: null, sources: []};
  const plans = new WeakSet();
  const board = {
    release, releaseId: release.releaseId, catalog, sources,
    missions: availableMissions(catalog.skills),
    search(query, filters = {}) {
      validateFilters(catalog, filters);
      return searchCatalog(catalog, query, {...filters, ranking: 'context'});
    },
    inspect(id) {
      const [skill] = selectSkills(catalog, [id]);
      const record = inspectionRecord(skill, bodies.get(id));
      return {...record, skill, provenance: skill.provenance, releaseId: release.releaseId};
    },
    sourceReport(id, filters) {
      return sourceReport(board, id, filters);
    },
    plan(input) {
      const plan = compose(board, input);
      plans.add(plan);
      return plan;
    },
    render(plan) {
      check(plans.has(plan), 'Render a plan created by this verified snapshot');
      return plan.skills.map(({id}) => bodies.get(id)).join('');
    },
  };
  return freeze(board);
}
