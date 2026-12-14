import {strict as assert} from 'node:assert';
import {spawnSync} from 'node:child_process';
import {existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const command = join(root, 'scripts', 'sync-skill-library.py');
const python = ['python3', 'python'].find(bin =>
  spawnSync(bin, ['-I', '-c', 'import sys; assert sys.version_info >= (3, 10)']).status === 0);
const options = {skip: !python && 'Maintenance importer needs Python 3.10+ only'};
const run = (...args) => spawnSync(python, ['-I', ...args], {cwd:root, encoding:'utf8', maxBuffer:8_000_000});

test('export returns only the editable pin and curation inputs, without body text', options, () => {
  const result = run(command, '--export');
  assert.equal(result.status, 0, result.stderr);
  const selection = JSON.parse(result.stdout);
  const cards = JSON.parse(readFileSync(join(root, 'product/library/index.json'))).skills;
  assert.equal(selection.schema, 'godskills-library-selection-v1');
  const inputs = selection.sources.flatMap(s => s.skills);
  assert.equal(inputs.length, cards.length);
  assert.deepEqual(inputs.map(x => x.id).sort(), cards.map(c => c.id).sort());
  assert.ok(inputs.every(row => !row.resources && !row.entrypointSha256 && !row.content && !row.body));
});

// Python's stdlib writes synthetic PAX archives. No real archive or source
// script is needed to exercise the importer's file selection and rejection.
const fixture = String.raw`
import io, pathlib, sys, tarfile
where, mode = pathlib.Path(sys.argv[1]), sys.argv[2]
with tarfile.open(where / "probe-tools.tar.gz", "w:gz", format=tarfile.PAX_FORMAT,
                  pax_headers={"comment": ("b" if mode == "wrong" else "a") * 40}) as archive:
    def add(path, data, link=False):
        t = tarfile.TarInfo("root/" + path)
        t.size = len(data)
        if link:
            t.type, t.linkname, t.size = tarfile.SYMTYPE, "../../outside.txt", 0
        archive.addfile(t, io.BytesIO(data))
    license_bytes = pathlib.Path("product/library/sources/addyosmani-agent-skills/LICENSE").read_bytes()
    add("LICENSE", license_bytes)
    add("skills/demo/SKILL.md", b"---\nname: demo\ndescription: Test method\n---\n# Method\n" + b"Testing only. " * 100)
    add("skills/demo/scripts/read.py", b"raise RuntimeError('must never execute')\n")
    add("skills/demo/evals/ignore.json", b"ignored fixture")
    add("skills/demo/references/data.md", b"ordinary reference")
    if mode == "link": add("skills/demo/link.md", b"", True)
    if mode == "escape": add("skills/demo/../../../outside.md", b"unsafe")
    if mode == "case": add("skills/demo/references/DATA.md", b"duplicate")
    if mode == "hook": add("skills/demo/hooks/post.sh", b"must not ship")
    if mode == "secret": add("skills/demo/.env", b"private")
    if mode == "binary": add("skills/demo/invalid.md", b"\x00")
    if mode == "license": add("skills/demo/LICENSE", b"Restricted use only.")
    if mode == "package": add("skills/demo/package.json", b'{"scripts":{"postinstall":"echo no"}}')
`;

test('staging is isolated, explicit, reproducible and rejects malformed or restricted inputs', options, t => {
  const temp = mkdtempSync(join(tmpdir(), 'godskills-curation-'));
  t.after(() => rmSync(temp, {recursive:true, force:true}));
  const pin = {
    id:'probe-tools', repository:'probe/tools', commit:'a'.repeat(40),
    committedAt:'2026-01-01T00:00:00Z', checkedAt:'2026-01-01T00:00:00Z',
    skills:[{
      path:'skills/demo/SKILL.md', id:'source-probe-tools-demo', title:'Demo',
      summary:'Test.', triggers:['test'], antiTriggers:[], category:'engineering', taskTypes:['verify'],
      requirements:{tools:[], runtimes:['python']}, verification:'Check that the fixture is complete.'
    }]
  };
  const selection = join(temp, 'selection.json');
  writeFileSync(selection, JSON.stringify({schema:'godskills-library-selection-v1', sources:[pin]}));
  const make = mode => {
    const built = run('-c', fixture, temp, mode);
    assert.equal(built.status, 0, built.stderr);
  };
  const stage = output => run(command, '--selection', selection, '--cache', temp, '--stage', output);
  make('ok');
  const first = join(temp, 'first'), second = join(temp, 'second');
  const firstResult = stage(first);
  assert.equal(firstResult.status, 0, firstResult.stderr);
  assert.equal(stage(second).status, 0);
  assert.equal(stage(first).status, 1);
  assert.deepEqual(readFileSync(join(first, 'index.json')), readFileSync(join(second, 'index.json')));
  const [card] = JSON.parse(readFileSync(join(first, 'index.json'))).skills;
  assert.equal(card.resources.length, 2);
  assert.ok(card.resources.some(x => x.path.endsWith('scripts/read.py') && x.type === 'code'));
  for (const mode of ['wrong', 'link', 'escape', 'case', 'hook', 'secret', 'binary', 'license', 'package']) {
    make(mode);
    const output = join(temp, mode);
    const result = stage(output);
    assert.notEqual(result.status, 0, mode + ' unexpectedly staged');
    assert.equal(existsSync(output), false, mode);
  }
  assert.equal(existsSync(join(temp, 'outside.md')), false);
});
