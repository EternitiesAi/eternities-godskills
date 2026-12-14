import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {cp,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {buildProduct} from '../product/lib/product.mjs';
import {startStudio} from '../product/lib/server.mjs';

const product = fileURLToPath(new URL('../product/',import.meta.url));
const hash = data => createHash('sha256').update(data).digest('hex');

test('Studio inspects source packages independently of native planning',async t => {
  // Keep mutation tests off the real pack. Never import or run an upstream helper.
  const root = await mkdtemp(join(tmpdir(),'godskills-packages-'));
  t.after(() => rm(root,{recursive:true,force:true}));
  await cp(product,root,{recursive:true});
  const release = await buildProduct(root);
  const studio = await startStudio({root,port:0});
  t.after(() => studio.close());
  const request = (path,options) => fetch(studio.url+path,options);
  const json = async path => {
    const response = await request(path);
    assert.equal(response.status,200,path);
    assert.match(response.headers.get('content-type'),/^application\/json/);
    assert.equal(response.headers.get('x-content-type-options'),'nosniff');
    const result = await response.json();
    assert.equal(result.releaseId,release.releaseId);
    return result;
  };
  const library = await json('/api/library');
  const card = library.skills.find(s => s.resources.some(r => r.path.endsWith('.html')));
  const html = card.resources.find(r => r.path.endsWith('.html'));
  const url = '/api/method/'+card.id;
  const resource = path => url+'?resource='+encodeURIComponent(path);

  await t.test('metadata, counts and native scope are explicit',async () => {
    assert.match(await (await request('/')).text(),/href="#packages"/);
    const source = await (await request('/studio.mjs')).text();
    assert.doesNotMatch(source,/innerHTML|insertAdjacentHTML|document\.write/);
    const native = await json('/api/catalog');
    const health = await json('/api/health');
    assert.equal(health.skillCount,health.nativeCount);
    assert.equal(health.nativeCount,native.skills.length);
    assert.equal(health.libraryCount,library.skills.length);
    assert.equal(health.totalCount,native.skills.length+library.skills.length);
    assert.equal(library.execution,'none');
    assert.ok(library.skills.every(s => !('content' in s) && s.review.execution === 'untested'));
    assert.ok(!native.skills.some(s => s.kind === 'upstream'));
    assert.equal((await request('/api/plan',{method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({ids:[card.id]})})).status,400);
  });

  await t.test('entrypoint, HTML resource and license are inert verified text',async () => {
    const license = card.source.license;
    for (const [path,file] of [[url,{path:card.entrypoint,sha256:card.entrypointSha256}],
      [resource(html.path),html],[url+'?notice='+encodeURIComponent(license.path),license]]) {
      const data = await json(path);
      assert.equal(data.id,card.id);
      assert.equal(data.path,file.path);
      assert.equal(data.sha256,file.sha256);
      assert.equal(hash(data.content),data.sha256);
      assert.equal(data.content,await readFile(join(root,file.path),'utf8'));
      for (const key of ['activation','authority','execution']) assert.equal(data[key],'none');
    }
  });

  await t.test('unknown, repeated, cross-package and traversal requests cannot read other files',async () => {
    const unrelated = library.skills.find(s => s.source.id !== card.source.id && s.resources.length);
    for (const path of ['/api/method/source-missing','/api/method/%2e%2e%2Fcatalog.json',
      resource(unrelated.resources[0].path),resource('catalog.json'),resource(card.entrypoint),
      resource('../'+html.path),resource(''),resource(html.path)+'&resource='+encodeURIComponent(html.path),
      url+'?notice='+encodeURIComponent(html.path),url+'?execute=1','/'+html.path]) {
      assert.ok([400,404].includes((await request(path)).status),path);
    }
    assert.equal((await request(url,{method:'POST'})).status,405);
    assert.equal((await request(url,{headers:{origin:'https://example.org'}})).status,403);
  });

  await t.test('post-start edits fail on the next requested file',async () => {
    await writeFile(join(root,html.path),'changed after verification');
    assert.equal((await request(resource(html.path))).status,409);
    assert.equal((await request(url)).status,200);
    await writeFile(join(root,card.entrypoint),'changed after verification');
    assert.equal((await request(url)).status,409);
  });
});
