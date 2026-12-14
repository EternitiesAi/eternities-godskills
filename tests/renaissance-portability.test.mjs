import test from 'node:test';
import assert from 'node:assert/strict';
import {cp, mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {buildProduct, installProduct, rollbackInstall, verifyProduct} from '../product/lib/product.mjs';
import {bundleProduct} from '../product/lib/archive.mjs';
import {openWorkbench} from '../product/lib/workbench.mjs';

const hash = bytes => createHash('sha256').update(bytes).digest('hex');

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'godskills-subset-'));
  t.after(() => rm(root, {recursive: true, force: true}));
  const pack = join(root, 'pack');
  for (const directory of ['bin', 'lib']) {
    await cp(new URL('../product/' + directory, import.meta.url), join(pack, directory), {recursive: true});
  }
  for (const id of ['alpha', 'beta', 'gamma']) {
    const folder = join(pack, 'skills', id);
    await mkdir(join(folder, 'references'), {recursive: true});
    await writeFile(join(folder, 'SKILL.md'), [
      '---', 'name: ' + id, 'description: Review ' + id, '---', '',
      '# ' + id.toUpperCase(), '', 'Read the [optional reference](references/card.md).',
      'Résumé · 東京 · ' + id, '',
    ].join('\n'));
    await writeFile(join(folder, 'references/card.md'), 'Optional content for ' + id + '\n');
    await writeFile(join(folder, 'skill.json'), JSON.stringify({
      id, category: 'research', summary: 'Review ' + id,
      triggers: ['review ' + id], antiTriggers: ['skip ' + id], taskTypes: ['verify'],
      related: id === 'alpha' ? ['beta'] : [], resources: ['references/card.md'],
      maturity: id === 'alpha' ? 'authored' : 'instruction-reviewed',
      provenance: [{kind: 'original', source: 'fixture', note: 'Local test only'}],
    }));
  }
  const release = await buildProduct(pack);
  const cli = (...args) => spawnSync(process.execPath, [join(pack, 'bin/godskills.mjs'), ...args],
    {cwd: root, encoding: 'utf8', env: {SystemRoot: process.env.SystemRoot ?? '', PATH: ''}});
  const target = {skillsDir: join(root, 'host'), runtimeDir: join(root, 'runtime'), backupDir: join(root, 'backup')};
  return {root, pack, release, cli, target};
}

// Decode local headers independently from the exporter, which uses stored ZIP32.
function filesIn(bytes) {
  let offset = 0;
  const files = new Map();
  while (bytes.readUInt32LE(offset) === 0x04034b50) {
    assert.equal(bytes.readUInt16LE(offset + 8), 0);
    const length = bytes.readUInt32LE(offset + 18);
    const nameLength = bytes.readUInt16LE(offset + 26);
    const start = offset + 30 + nameLength + bytes.readUInt16LE(offset + 28);
    const name = bytes.subarray(offset + 30, offset + 30 + nameLength).toString();
    assert.ok(!files.has(name));
    files.set(name, bytes.subarray(start, start + length));
    offset = start + length;
  }
  assert.equal(bytes.readUInt32LE(offset), 0x02014b50);
  assert.equal(bytes.readUInt16LE(bytes.length - 12), files.size);
  return files;
}

test('the offline CLI works with a standalone pack, no registry, no installed dependencies and no host paths', async t => {
  const {pack, cli} = await fixture(t);
  const first = await readFile(join(pack, 'skills/gamma/SKILL.md'), 'utf8');
  const last = await readFile(join(pack, 'skills/alpha/SKILL.md'), 'utf8');
  assert.equal(cli('inspect', 'gamma', '--format', 'markdown').stdout, first);
  const chosen = cli('plan', '--skills', 'gamma,alpha', '--format', 'markdown');
  assert.equal(chosen.status, 0, chosen.stderr);
  assert.equal(chosen.stdout, first + last);
  const data = JSON.parse(cli('plan', '--skills', 'gamma,alpha').stdout);
  assert.equal(data.estimatedTokens, [first, last].reduce((sum, text) => sum + Math.ceil(Buffer.byteLength(text) / 4), 0));
  assert.equal(data.skills[1].maturity, 'authored');
  const tiny = cli('plan', '--skills', 'alpha', '--budget', '1', '--format', 'markdown');
  assert.equal(tiny.stdout, '');
  assert.match(tiny.stderr, /Deferred alpha/);
  assert.equal(JSON.parse(cli('sources', 'alpha').stdout).provenance[0].source, 'fixture');
  assert.match(cli('sources', 'alpha', '--format', 'markdown').stdout, /Local test only/);
  assert.deepEqual(JSON.parse(cli('missions').stdout).missions, []);
  assert.match(cli('--help').stdout, /bundle/);
  for (const args of [
    ['plan'], ['plan', '--skills', 'alpha,,gamma'], ['plan', '--skills', 'alpha', '--skills', 'beta'],
    ['plan', 'alpha', '--format', 'shell'], ['plan', '--skills', '../beta'], ['plan', 'x', '--budget', '1e4'],
    ['plan', '--mission', 'not-here'], ['mcp', '--port', '1'], ['studio', '--host', '0.0.0.0'],
  ]) {
    const run = cli(...args);
    assert.notEqual(run.status, 0, args.join(' '));
    assert.equal(run.stdout, '');
    assert.ok(JSON.parse(run.stderr).error);
  }
});

test('bundles preserve exact selected files and order without unrelated, upstream or private task material', async t => {
  const {root, pack, cli, release} = await fixture(t);
  const output = join(root, 'focused.zip'), second = join(root, 'copy.zip');
  const query = 'Private organization name 42';
  const result = cli('bundle', query, '--skills', 'gamma,alpha', '--output', output);
  assert.equal(result.status, 0, result.stderr);
  const receipt = JSON.parse(result.stdout), bytes = await readFile(output);
  assert.equal(receipt.archiveSha256, hash(bytes));
  assert.equal(receipt.releaseId, release.releaseId);
  assert.ok(!bytes.includes(query));
  const unpacked = filesIn(bytes);
  const manifest = JSON.parse(unpacked.get('godskills/PLAN.json'));
  const expected = Object.entries(release.files).filter(([path]) => /^skills\/(alpha|gamma)\//.test(path));
  assert.deepEqual(manifest.skills.map(item => item.id), ['gamma', 'alpha']);
  assert.equal(manifest.sourceReleaseId, release.releaseId);
  assert.deepEqual(manifest.files, Object.fromEntries(expected));
  assert.equal(unpacked.size, expected.length + 2);
  assert.ok(unpacked.has('godskills/GUIDE.md'));
  for (const [path, digest] of expected) assert.equal(hash(unpacked.get('godskills/' + path)), digest);
  const input = {ids: ['gamma', 'alpha']};
  await bundleProduct(pack, second, input);
  assert.deepEqual(await readFile(second), bytes);
  await assert.rejects(bundleProduct(pack, output, input), /exist/i);
  assert.deepEqual(await readFile(output), bytes);
  await assert.rejects(bundleProduct(pack, join(pack, '..escape.zip'), input), /outside/);
  await assert.rejects(bundleProduct(pack, 'relative.zip', input), /absolute/);
  const linked = join(root, 'linked');
  await symlink(pack, linked, process.platform === 'win32' ? 'junction' : 'dir');
  await assert.rejects(bundleProduct(pack, join(linked, 'linked.zip'), input), /link/i);
  await assert.rejects(bundleProduct(pack, join(root, 'empty.zip'), {...input, budget: 1}), /Empty/);
  assert.ok(!(await readdir(root)).includes('empty.zip'));
});

test('selective install and rollback preserve unselected IDs, reject receipt edits and retain the verified full runtime', async t => {
  const {pack, cli, target, release} = await fixture(t);
  for (const id of ['alpha', 'beta']) {
    await mkdir(join(target.skillsDir, id), {recursive: true});
    await writeFile(join(target.skillsDir, id, 'mine.md'), 'original ' + id);
  }
  const args = ['--skills-dir', target.skillsDir, '--runtime-dir', target.runtimeDir, '--backup-dir', target.backupDir];
  const run = cli('install', ...args, '--skills', 'gamma,alpha');
  assert.equal(run.status, 0, run.stderr);
  const {ids, skillCount, receiptPath} = JSON.parse(run.stdout);
  assert.deepEqual(ids, ['gamma', 'alpha']);
  assert.equal(skillCount, 2);
  assert.equal((await verifyProduct(target.runtimeDir)).releaseId, release.releaseId);
  assert.deepEqual(await readdir(join(target.skillsDir, 'beta')), ['mine.md']);
  assert.deepEqual(await readdir(join(target.backupDir, 'previous-skills')), ['alpha']);
  assert.deepEqual(await readFile(join(target.skillsDir, 'alpha/references/card.md')), await readFile(join(pack, 'skills/alpha/references/card.md')));
  const original = await readFile(receiptPath);
  const receipt = JSON.parse(original);
  receipt.completed.pop();
  await writeFile(receiptPath, JSON.stringify(receipt));
  await assert.rejects(rollbackInstall(receiptPath), /installed IDs/);
  await writeFile(receiptPath, original);
  await rollbackInstall(receiptPath);
  assert.deepEqual((await readdir(target.skillsDir)).sort(), ['alpha', 'beta']);
  assert.equal(await readFile(join(target.skillsDir, 'alpha/mine.md'), 'utf8'), 'original alpha');
  assert.equal(await readFile(join(target.skillsDir, 'beta/mine.md'), 'utf8'), 'original beta');
});

test('failed subset validation is read-only and changed on-disk skills cannot poison an open snapshot', async t => {
  const {root, pack, target} = await fixture(t);
  for (const ids of [[], ['alpha', 'alpha'], ['../alpha'], ['unknown'], null, 'alpha']) {
    await assert.rejects(installProduct(pack, {...target, ids}), /skill ID/);
  }
  await assert.rejects(installProduct(pack, {...target, skillsDir: join(pack, '..hidden'), ids: ['alpha']}), /overlap/);
  assert.deepEqual(await readdir(root), ['pack']);
  const board = await openWorkbench(pack);
  const original = board.inspect('alpha').content;
  await writeFile(join(pack, 'skills/alpha/SKILL.md'), 'changed');
  assert.equal(board.inspect('alpha').content, original);
  assert.equal(board.render(board.plan({ids: ['alpha']})), original);
  await assert.rejects(openWorkbench(pack), /changed/);
  await assert.rejects(bundleProduct(pack, join(root, 'invalid.zip'), {ids: ['alpha']}), /changed/);
  assert.deepEqual(await readdir(root), ['pack']);
});
