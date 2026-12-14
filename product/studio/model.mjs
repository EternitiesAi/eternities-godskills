// Local metadata filtering is intentionally separate from the runtime's task planner.
export const maxSkills = 20;
export const defaultBudget = 6000;
export const maxBudget = 1_000_000;
export const number = n => n.toLocaleString('en-US');
export const label = slug => slug[0].toUpperCase() + slug.slice(1).replaceAll('-', ' ');
export const unique = items => [...new Set(items)].sort();
export const count = (n, unit) => `${number(n)} ${unit}${n === 1 ? '' : 's'}`;

const featured = [
  'eternities-forge', 'figma-component-implementation', 'agent-context-budgeting',
  'eternities-athena', 'mcp-tool-contract-and-conformance', 'multiformat-video-adaptation',
  'research-source-reconciliation', 'eternities-muse', 'product-discovery-and-prioritization',
  'eternities-arcadia', 'eternities-oracle', 'eternities-architect'
];

function normalize(text) {
  return text.toLowerCase().normalize('NFKD').replace(/\p{Mark}/gu, '')
    .replace(/[^\p{Letter}\p{Number}]+/gu, ' ').trim();
}

export function matches(texts, query) {
  const terms = normalize(query);
  if (!terms) return !query.trim();
  const haystack = normalize(texts.join(' '));
  return terms.split(' ').every(term => haystack.includes(term));
}

export function library(skills, {query = '', category = '', task = '', sort = 'featured'} = {}) {
  const terms = normalize(query);
  const key = s => {
    if (terms) {
      const title = normalize(s.title);
      if (terms === normalize(s.id) || terms === title) return -3;
      if (title.includes(terms)) return -2;
      if (matches([title, s.id], terms)) return -1;
    }
    const index = featured.indexOf(s.id);
    return index < 0 ? featured.length : index;
  };
  const order = {
    featured: (a, b) => key(a) - key(b),
    name: () => 0,
    cost: (a, b) => a.estimatedTokens - b.estimatedTokens
  };
  return skills.filter(s =>
    (!category || s.category === category) && (!task || s.taskTypes.includes(task)) &&
    matches([s.title, s.id, s.summary, s.category, ...s.taskTypes, ...s.triggers], query)
  ).sort((a, b) => order[sort](a,b) || a.title.localeCompare(b.title, 'en'));
}

// Each skill pair counts once even if both entrypoints suggest one another.
export function atlas(skills, focus) {
  const byId = new Map(skills.map(s => [s.id, s.category]));
  const pairs = new Set();
  const strength = new Map();
  for (const s of skills) {
    for (const other of [...s.related, s.specializes]) {
      const category = byId.get(other);
      if (!category || s.category === category || (s.category !== focus && category !== focus)) continue;
      const key = [s.id, other].sort().join('/');
      if (pairs.has(key)) continue;
      pairs.add(key);
      const target = s.category === focus ? category : s.category;
      strength.set(target, (strength.get(target) || 0) + 1);
    }
  }
  return [...strength].sort(([a,x], [b,y]) => y - x || a.localeCompare(b, 'en'));
}

export function preview(skills, budget) {
  let tokens = 0;
  const deferred = new Set();
  for (const skill of skills) {
    if (tokens + skill.estimatedTokens > budget) deferred.add(skill.id);
    else tokens += skill.estimatedTokens;
  }
  return {tokens, deferred};
}

export function command(ids, budget) {
  // Only catalog slugs and integer budgets ever reach the shell snippet.
  if (!Array.isArray(ids) || !ids.length || ids.length > maxSkills || new Set(ids).size !== ids.length
      || !ids.every(id => typeof id === 'string' && /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(id))
      || !Number.isSafeInteger(budget) || budget < 1 || budget > maxBudget) {
    throw new Error('Invalid skills or token budget.');
  }
  return `node bin/godskills.mjs plan --skills ${ids.join(',')} --budget ${budget} --format markdown`;
}

export function pinnedLink(source, entry) {
  if (!/^[0-9a-f]{40}$/.test(source.commit) || !/^[\w.-]+\/[\w.-]+$/.test(source.repository)) return null;
  try {
    const url = new URL(entry.url);
    const prefix = `/${source.repository}/blob/${source.commit}/`;
    if (url.origin === 'https://github.com' && !url.username && !url.password &&
        url.pathname.startsWith(prefix) && url.pathname.length > prefix.length) return url.href;
  } catch { /* Missing or malformed source metadata remains inert. */ }
  return null;
}
