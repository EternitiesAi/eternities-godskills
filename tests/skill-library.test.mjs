// Source bytes are inspected as inert data. No dynamic imports, commands,
// YAML processing or markup rendering ever come from an included skill.
import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
import {lstatSync, readFileSync, readdirSync} from 'node:fs';
import {join, posix} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const product = fileURLToPath(new URL('../product/', import.meta.url));
const read = path => readFileSync(join(product, path));
const json = path => JSON.parse(read(path));
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const blob = data => createHash('sha1').update('blob ' + data.length + '\0').update(data).digest('hex');
const index = json('library/index.json');
const {sources, totals, dispositions} = json('library/inventory.json');
const taxonomy = json('taxonomy.json');
const byId = new Map(sources.map(item => [item.id, item]));
const {skills} = index;
const code = new Set(['.js', '.mjs', '.ts', '.tsx', '.sh', '.py', '.ipynb', '.html']);

test('source survey counts distinct SKILL.md bodies separately from paths and held candidates', () => {
  assert.equal(byId.size, sources.length);
  assert.equal(totals.repositories, sources.length);
  assert.equal(totals.bundledRepositories, sources.filter(source => source.bundled).length);
  assert.equal(totals.bundled, skills.length);
  const counts = Object.fromEntries(Object.keys(dispositions).map(key => [key, 0]));
  for (const source of sources) {
    assert.match(source.commit, /^[a-f0-9]{40}$/);
    assert.match(source.bodyListSha256, /^[a-f0-9]{64}$/);
    assert.ok(Number.isFinite(Date.parse(source.checkedAt)));
    const paths = skills.filter(c => source.id === c.source.id).map(c => c.source.path);
    assert.equal(paths.length, source.bundled);
    for (const [reason, held] of Object.entries(source.held)) {
      assert.ok(dispositions[reason]);
      assert.ok(held.every(path => /(?:^|\/)SKILL\.md$/.test(path)));
      counts[reason] += held.length;
      paths.push(...held);
    }
    assert.equal(paths.length, source.inspected, source.repository);
    assert.equal(new Set(paths).size, paths.length, source.repository);
  }
  assert.deepEqual(counts, totals.heldByReason);
  assert.equal(totals.held, Object.values(counts).reduce((a,b) => a+b, 0));
  assert.equal(totals.inspected, totals.bundled + totals.held);
  assert.equal(totals.distinctBodies, totals.inspected - counts.duplicate);
});

test('individually selected methods give agents intent, boundaries, requirements, and a result check', () => {
  assert.equal(index.schema, 'godskills-agent-library-v1');
  for (const key of ['activation', 'authority', 'execution']) assert.equal(index[key], 'none');
  assert.deepEqual(new Set(skills.map(c => c.category)), new Set(taxonomy.categories));
  for (const key of ['id', 'entrypoint', 'entrypointSha256', 'verification']) {
    assert.equal(new Set(skills.map(c => c[key])).size, skills.length, key);
  }
  assert.equal(new Set(skills.map(c => c.source.blobSha)).size, skills.length);
  for (const c of skills) {
    assert.equal(c.kind, 'upstream');
    assert.equal(c.maturity, 'upstream-screened');
    assert.deepEqual(c.review, {license:'evidence-recorded', content:'screened', execution:'untested'});
    assert.match(c.id, /^source-[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.ok(c.id.startsWith('source-' + c.source.id + '-'));
    assert.ok(c.title && c.summary && c.verification.length > 20, c.id);
    assert.ok(c.triggers.length > 1 && c.antiTriggers.length && c.taskTypes.length, c.id);
    assert.ok(c.taskTypes.every(task => taxonomy.taskTypes.includes(task)), c.id);
    assert.equal(c.estimatedTokens, Math.ceil(c.bytes / 4));
    for (const key of ['tools', 'runtimes']) {
      const requirements = c.requirements[key];
      assert.equal(new Set(requirements).size, requirements.length);
      assert.ok(requirements.every(value => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)));
    }
  }
});

test('all shipped bodies, code, references and notices have exact hashes and provenance', () => {
  const files = new Set(), codes = new Set(), refs = new Set();
  let totalBytes = 0;
  for (const c of skills) {
    const {source} = c, original = byId.get(source.id);
    const prefix = 'library/sources/' + source.id + '/';
    assert.equal(source.repository, original.repository);
    assert.equal(source.commit, original.commit);
    assert.equal(source.url, 'https://github.com/' + original.repository + '/blob/' + source.commit + '/' + source.path);
    assert.equal(c.entrypoint, prefix + source.path);
    assert.ok(['MIT', 'Apache-2.0', 'ISC'].includes(source.license.spdx));
    assert.ok(source.license.url.includes('/blob/' + source.commit + '/'));
    const changed = new Map(source.modifications.map(m => [prefix + m.path, m]));
    const records = [
      {path:c.entrypoint, sha256:c.entrypointSha256, bytes:c.bytes, blobSha:source.blobSha},
      ...c.resources, source.license, ...source.notices
    ];
    assert.equal(new Set(records.map(r => r.path)).size, records.length, c.id);
    for (const r of records) {
      assert.ok(r.path.startsWith(prefix) && posix.normalize(r.path) === r.path, r.path);
      assert.doesNotMatch(r.path, /[\\:]|(?:^|\/)(?:hooks|node_modules|evals?|evaluations|tests?|\.git|\.env)(?:\/|$)/i);
      const stat = lstatSync(join(product, r.path));
      assert.ok(stat.isFile() && !stat.isSymbolicLink());
      if (process.platform !== 'win32') assert.equal(stat.mode & 0o111, 0, r.path);
      const data = read(r.path);
      assert.equal(r.bytes, data.length, r.path);
      assert.equal(digest(data), r.sha256, r.path);
      const text = new TextDecoder('utf-8', {fatal:true}).decode(data);
      assert.doesNotMatch(text, /\0|[\u202A-\u202E\u2066-\u2069]/u);
      if (r.type) {
        assert.equal(r.type, code.has(posix.extname(r.path)) ? 'code' : 'reference');
        (r.type === 'code' ? codes : refs).add(r.path);
      }
      if (r.origin === 'local-notice') {
        assert.match(text, /MIT License[\s\S]+Permission is hereby granted/);
      } else if (changed.has(r.path)) {
        const item = changed.get(r.path);
        assert.ok(item.reason && text.includes('Modified by Godskills. ' + item.reason));
        assert.match(item.originalSha256, /^[a-f0-9]{64}$/);
        assert.notEqual(item.originalSha256, r.sha256);
        assert.notEqual(r.blobSha, blob(data));
        changed.delete(r.path);
      } else {
        assert.equal(blob(data), r.blobSha, r.path);
      }
      if (!files.has(r.path)) totalBytes += data.length;
      files.add(r.path);
    }
    assert.equal(changed.size, 0);
    const edit = source.modifications.find(m => m.path === source.path);
    assert.equal(source.sha256, edit?.originalSha256 ?? c.entrypointSha256);
    const body = read(c.entrypoint).toString();
    const [, header, ...rest] = body.split(/^---\s*$/m);
    assert.match(header, /^name:/m);
    assert.match(header, /^description:/m);
    assert.ok(rest.join('').trim().length > 750, c.id);
  }
  function walk(folder) {
    return readdirSync(join(product, folder), {withFileTypes:true}).flatMap(e => {
      assert.ok(!e.isSymbolicLink());
      const path = folder + '/' + e.name;
      return e.isDirectory() ? walk(path) : [path];
    });
  }
  assert.deepEqual(new Set(walk('library/sources')), files);
  assert.equal(files.size, totals.packagedFiles);
  assert.equal(codes.size, totals.codeResources);
  assert.equal(refs.size, totals.referenceResources);
  assert.equal(totalBytes, totals.packagedBytes);
});

test('local Markdown document links resolve within the same pinned repository', () => {
  const checked = new Set();
  for (const card of skills) {
    const prefix = 'library/sources/' + card.source.id + '/';
    for (const path of [card.entrypoint, ...card.resources.map(r => r.path)]) {
      if (!path.endsWith('.md') || checked.has(path)) continue;
      checked.add(path);
      const body = read(path).toString().replace(/^```[^\n]*\n[\s\S]*?^```/gm, '');
      for (const [, target] of body.matchAll(/\]\(<?([^\s#>)]+\.(?:md|py|sh|js|mjs|txt|json|ipynb|xml))(?=[#>\s)])/g)) {
        if (/^\w+:/.test(target)) continue;
        const resolved = posix.join(posix.dirname(path), decodeURIComponent(target));
        assert.ok(resolved.startsWith(prefix), path + ' → ' + target);
        assert.ok(lstatSync(join(product, resolved)).isFile(), path + ' → ' + target);
      }
    }
  }
});

test('high-value methods include the actual companions their instructions depend on', () => {
  const expect = (id, ...paths) => {
    const c = skills.find(s => s.id === 'source-' + id);
    assert.ok(c, id);
    for (const p of paths) assert.ok(c.resources.some(r => r.path.endsWith('/' + p)), id + ' missing ' + p);
  };
  expect('anthropics-skills-pdf', 'FORMS.md', 'REFERENCE.md', 'scripts/fill_fillable_fields.py');
  expect('anthropics-knowledge-work-plugins-design-handoff', 'design/CONNECTORS.md');
  expect('openai-skills-jupyter-notebook', 'scripts/new_notebook.py', 'assets/tutorial-template.ipynb');
  expect('minimax-ai-skills-minimax-xlsx', 'templates/minimal_xlsx/_rels/.rels', 'scripts/formula_check.py');
  expect('wshobson-agents-pptx-quality-gates', 'pptx-reference-deck-analysis/scripts/validate_package.py');
  expect('vercel-labs-agent-skills-react-best-practices', 'rules/async-defer-await.md');
  expect('mattpocock-skills-tdd', 'tests.md', 'mocking.md');
  expect('minimax-ai-skills-shader-dev', 'techniques/domain-warping.md');
  expect('obra-superpowers-systematic-debugging', 'root-cause-tracing.md', 'find-polluter.sh');
  expect('vercel-labs-agent-browser-agent-browser', 'references/trust-boundaries.md');
  const modified = read('library/sources/minimax-ai-skills/skills/minimax-xlsx/scripts/xlsx_unpack.py').toString();
  assert.match(modified, /os\.makedirs\(output_dir, exist_ok=False\)/);
  assert.doesNotMatch(modified, /shutil\.rmtree\(output_dir\)\s*\n/);
});
