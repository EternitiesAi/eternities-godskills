import {readFile} from 'node:fs/promises';
import {join} from 'node:path';

export const registryPath = 'upstream/registry.json';

const check = (condition, message) => { if (!condition) throw new Error(message); };
const text = value => typeof value === 'string' && value.trim() && !/[\x00-\x1f\x7f]/u.test(value);
const slug = value => text(value) && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
const gitHash = value => text(value) && /^[a-f0-9]{40}$/.test(value);
const repoPath = value => text(value) && value.split('/').every(segment =>
  segment && !['.', '..'].includes(segment) && !/[\\%?#]/u.test(segment));

function timestamp(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?$/.test(value)) return false;
  const day = value.slice(0, 10);
  return Number.isFinite(Date.parse(value)) && new Date(day).toISOString().slice(0, 10) === day;
}

function matchesBlob(url, source, path) {
  if (!repoPath(path) || !text(url)) return false;
  const base = source.url + '/blob/' + source.commit + '/';
  return url === base + path || url === base + path.split('/').map(encodeURIComponent).join('/');
}

function checkLicense(license, source) {
  check(license && text(license.notes) && (license.spdx === null || text(license.spdx)) &&
    (license.redistribution === 'reference-only' || (license.spdx && license.path)) &&
    ['reference-only', 'review'].includes(license.redistribution) &&
    ((license.path === null && license.url === null) || matchesBlob(license.url, source, license.path)),
  'Invalid license evidence for ' + source.repository);
}

// Registry metadata is evidence for a human review. Do not follow its URLs,
// resolve paths on the local filesystem, run scripts or treat it as a catalog.
export function validateRegistry(registry) {
  check(registry?.schema === 'godskills-upstream-registry-v1' && timestamp(registry.checkedAt) &&
    Array.isArray(registry.sources) && registry.sources.length, 'Invalid upstream registry');
  const repositories = new Set(), ids = new Set();
  for (const source of registry.sources) {
    check(slug(source?.id) && !ids.has(source.id), 'Invalid or duplicate upstream source ID');
    ids.add(source.id);
    check(text(source.repository) && /^[a-zA-Z0-9-]+\/[a-zA-Z0-9._-]+$/.test(source.repository) &&
      repoPath(source.repository) && !repositories.has(source.repository.toLowerCase()) &&
      source.url === 'https://github.com/' + source.repository, 'Invalid or duplicate upstream repository');
    repositories.add(source.repository.toLowerCase());
    check(gitHash(source.commit) && timestamp(source.committedAt) && timestamp(source.checkedAt),
      'Invalid upstream revision for ' + source.id);
    check(text(source.summary) && Array.isArray(source.categories) && source.categories.every(text) &&
      new Set(source.categories).size === source.categories.length &&
      Array.isArray(source.skills) && source.skills.length, 'Invalid upstream metadata for ' + source.id);
    checkLicense(source.license, source);

    const paths = new Set(), skillIds = new Set();
    for (const skill of source.skills) {
      check(slug(skill?.id) && !skillIds.has(skill.id) && text(skill.name) && text(skill.summary) &&
        text(skill.category) && source.categories.includes(skill.category) && Array.isArray(skill.requires) && skill.requires.every(text),
      'Invalid or duplicate upstream skill for ' + source.id);
      check(gitHash(skill.blobSha) && matchesBlob(skill.url, source, skill.path) &&
        /(?:^|\/)SKILL\.md$/.test(skill.path) && !paths.has(skill.path),
      'Invalid or duplicate upstream skill location for ' + source.id + '/' + skill.id);
      checkLicense(skill.license, source);
      paths.add(skill.path);
      skillIds.add(skill.id);
    }
  }
  return registry;
}

export async function inspectRegistry(root) {
  let bytes;
  try { bytes = await readFile(join(root, registryPath)); }
  catch (error) {
    if (error.code === 'ENOENT') return null; // Older releases and independent packs.
    throw error;
  }
  return validateRegistry(JSON.parse(bytes));
}

const utcDay = value => new Date(value).toISOString().slice(0, 10);
const normalize = text => text.normalize('NFKC').toLowerCase();

// Compare observation dates, never source commit dates. An unchanged old
// commit may have been checked today. No result implies live head freshness.
export function sourceReport({sources, releaseId, catalog}, id, {
  asOf = utcDay(Date.now()), maxAgeDays = 30, query,
} = {}) {
  check(timestamp(asOf) && asOf.length === 10, 'Expected asOf date in YYYY-MM-DD format');
  check(Number.isSafeInteger(maxAgeDays) && maxAgeDays >= 0 && maxAgeDays <= 36500, 'Invalid maximum age in days');
  check(id === undefined || slug(id), 'Invalid source or skill ID');
  check(query === undefined || (text(query) && query.length <= 4096), 'Invalid source query');
  const local = catalog.skills.find(skill => skill.id === id);
  const entries = sources?.sources ?? [];
  check(!id || local || entries.some(source => source.id === id), 'Unknown source or skill ID');
  const terms = query === undefined ? [] : normalize(query.trim()).split(/\s+/u);
  const provenance = new Set(local?.provenance.map(record => record.source));

  const matches = [];
  for (const source of entries) {
    if (id && !local && source.id !== id) continue;
    const skills = source.skills.filter(skill => {
      if (local && !provenance.has(skill.url)) return false;
      const haystack = normalize([source.repository, skill.name, skill.id, skill.path, skill.category,
        skill.summary, skill.license.spdx, ...skill.requires].join(' '));
      return terms.every(term => haystack.includes(term));
    });
    if (!skills.length) continue;
    const ageDays = (Date.parse(asOf) - Date.parse(utcDay(source.checkedAt))) / 86400000;
    const freshness = ageDays < 0 ? 'future-observation' : ageDays > maxAgeDays ? 'review-due' : 'within-window';
    matches.push({...source, ageDays, freshness, skills});
  }
  return {
    schema: 'eternities-godskills-source-report-v1', releaseId, authority: 'none', activation: 'none',
    checkedAt: sources?.checkedAt ?? null, asOf, maxAgeDays, query: query ?? null,
    ...(local ? {skillId: local.id, provenance: local.provenance} : {}),
    sourceCount: matches.length, skillCount: matches.reduce((count, source) => count + source.skills.length, 0),
    reviewDue: matches.filter(source => source.freshness === 'review-due').length,
    sources: matches,
    guidance: 'Age measures the offline observation only. Check upstream changes, licenses and tool permissions before reuse.',
  };
}
