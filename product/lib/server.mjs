import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve, join, extname} from 'node:path';
import {createHash} from 'node:crypto';
import {openWorkbench} from './workbench.mjs';
import {readReleaseFile} from './product.mjs';

const assets = new Set(['index.html','studio.css','studio.mjs','model.mjs','atlas.mjs','mark.svg']);
const types = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.svg':'image/svg+xml'};
const MAX_BODY = 32768;
const fail = (status,message) => Object.assign(new Error(message),{status});
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);

async function bodyOf(request) {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers['content-type'] ?? '')) throw fail(415,'Send application/json.');
  if (request.headers['content-encoding'] && request.headers['content-encoding'] !== 'identity') throw fail(415,'Compressed request bodies are unsupported.');
  if (Number(request.headers['content-length'] ?? 0) > MAX_BODY) throw fail(413,'Request is too large.');
  let length = 0;
  const chunks = [];
  for await (const chunk of request) {
    length += chunk.length;
    if (length > MAX_BODY) throw fail(413,'Request is too large.');
    chunks.push(chunk);
  }
  let result;
  try { result = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw fail(400,'Invalid JSON.'); }
  if (!object(result)) throw fail(400,'Expected a JSON object.');
  const allowed = new Set(['query','mission','ids','budget','limit','need','category','taskType']);
  if (Object.keys(result).some(key => !allowed.has(key))) throw fail(400,'Unknown plan option.');
  return result;
}

/** A local, read-only interface over one verified, immutable content snapshot. */
export async function startStudio({root,port=4321,host='127.0.0.1'}={}) {
  if (!root) throw new Error('An explicit product root is required.');
  if (host !== '127.0.0.1' && host !== '::1') throw new Error('Studio only binds to a loopback address.');
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('Port must be an integer from 0 to 65535.');
  root = resolve(root);
  const board = await openWorkbench(root);
  const release = board.release;
  const library = Object.hasOwn(release.files,'library/index.json')
    ? JSON.parse(await readReleaseFile(root,release,'library/index.json')) : {skills:[]};
  const methods = new Map(library.skills.map(card => [card.id,card]));
  const readOnly = {releaseId:board.releaseId,authority:'none',activation:'none',execution:'none'};
  const cachedAssets = new Map();
  for (const file of assets) {
    const key = `studio/${file}`;
    if (!release.files[key]) continue;
    const bytes = await readFile(join(root,key));
    if (createHash('sha256').update(bytes).digest('hex') !== release.files[key]) throw new Error(`Studio asset changed after verification: ${file}`);
    cachedAssets.set(file,bytes);
  }
  if (!cachedAssets.has('index.html')) throw new Error('This pack does not include Godskills Studio.');
  let allowedHosts;
  const server = createServer(async (request,response) => {
    const headers = {
      'X-Content-Type-Options':'nosniff',
      'Referrer-Policy':'no-referrer',
      'Cache-Control':'no-store',
      'Cross-Origin-Resource-Policy':'same-origin',
      'X-Frame-Options':'DENY',
      'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'"
    };
    const send = (status,body,type='application/json; charset=utf-8') => {
      const bytes = Buffer.isBuffer(body) ? body : Buffer.from(type.startsWith('application/json') ? JSON.stringify(body) : body);
      response.writeHead(status,{...headers,'Content-Type':type,'Content-Length':bytes.length});
      response.end(request.method === 'HEAD' ? undefined : bytes);
    };
    try {
      const authority = request.headers.host;
      if (!allowedHosts?.has(authority)) throw fail(403,'Unrecognized local host.');
      const origin = request.headers.origin;
      if (origin && ![...allowedHosts].some(value => origin === `http://${value}`)) throw fail(403,'Cross-origin requests are not permitted.');
      if (request.headers['sec-fetch-site'] === 'cross-site') throw fail(403,'Cross-site requests are not permitted.');
      if (!['GET','HEAD','POST'].includes(request.method)) throw fail(405,'Method is not supported.');
      const url = new URL(request.url,`http://${authority}`);
      if (url.origin !== `http://${authority}`) throw fail(400,'Only local request targets are supported.');
      if (request.method === 'POST') {
        if (url.pathname !== '/api/plan') throw fail(405,'This endpoint is read-only.');
        const plan = board.plan(await bodyOf(request));
        return send(200,{...plan,markdown:board.render(plan)});
      }
      if (url.pathname === '/api/catalog') return send(200,{...board.catalog,releaseId:board.releaseId,missions:board.missions,sources:board.sources});
      if (url.pathname === '/api/health') {
        const nativeCount = board.catalog.skills.length, libraryCount = methods.size;
        return send(200,{status:'ready',releaseId:board.releaseId,skillCount:nativeCount,
          nativeCount,libraryCount,totalCount:nativeCount+libraryCount});
      }
      if (url.pathname === '/api/library') return send(200,{...library,...readOnly});
      if (url.pathname.startsWith('/api/method/')) {
        const id = url.pathname.slice('/api/method/'.length);
        if (!/^source-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) throw fail(400,'Invalid package ID.');
        const card = methods.get(id);
        if (!card) throw fail(404,'Unknown package.');
        // Choose only from this card's bindings. Never use a request path as a filename.
        const params = [...url.searchParams];
        if (params.length > 1) throw fail(400,'Choose a single file.');
        let file = {path:card.entrypoint,sha256:card.entrypointSha256,type:'entrypoint'};
        if (params.length) {
          const [[key,path]] = params;
          if (key === 'resource') file = card.resources.find(item => item.path === path);
          else if (key === 'notice') file = [card.source.license,...card.source.notices].find(item => item.path === path);
          else throw fail(400,'Unknown package option.');
          if (!file) throw fail(404,'File is not declared by this method.');
        }
        if (release.files[file.path] !== file.sha256) throw fail(409,'Package digest mismatch.');
        let content;
        try { content = (await readReleaseFile(root,release,file.path)).toString('utf8'); }
        catch { throw fail(409,'Package file changed or is unavailable. Verify the release.'); }
        return send(200,{...readOnly,id,path:file.path,sha256:file.sha256,type:file.type || 'notice',content});
      }
      if (url.pathname === '/api/packs' || url.pathname === '/api/missions') return send(200,{releaseId:board.releaseId,missions:board.missions,packs:board.missions});
      if (url.pathname === '/api/sources') return send(200,board.sources);
      if (url.pathname === '/api/search') {
        const query = url.searchParams.get('q') ?? '';
        const opts = {limit:Number(url.searchParams.get('limit') ?? 12)};
        if (url.searchParams.has('category')) opts.category = url.searchParams.get('category');
        if (url.searchParams.has('task')) opts.taskType = url.searchParams.get('task');
        return send(200,board.search(query,opts));
      }
      if (url.pathname.startsWith('/api/skill/')) {
        const id = url.pathname.slice('/api/skill/'.length);
        if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(id)) throw fail(400,'Invalid skill ID.');
        if (!board.catalog.skills.some(skill => skill.id === id)) throw fail(404,'Unknown skill.');
        return send(200,board.inspect(id));
      }
      const asset = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
      if (!assets.has(asset) || !cachedAssets.has(asset)) throw fail(404,'Not found.');
      return send(200,cachedAssets.get(asset),types[extname(asset)]);
    } catch (error) {
      if (!response.headersSent) send(error.status ?? 400,{error:error.status ? error.message : 'Invalid request: '+error.message});
      else response.end();
    }
  });
  server.requestTimeout = 10000;
  server.headersTimeout = 10000;
  server.keepAliveTimeout = 1000;
  await new Promise((resolveStart,reject) => {
    server.once('error',reject);
    server.listen(port,host,() => { server.off('error',reject); resolveStart(); });
  });
  const actualPort = server.address().port;
  allowedHosts = new Set([`127.0.0.1:${actualPort}`,`localhost:${actualPort}`,`[::1]:${actualPort}`]);
  const url = `http://${host === '::1' ? '[::1]' : host}:${actualPort}`;
  const close = () => new Promise((done,reject) => { server.close(error => error ? reject(error) : done()); server.closeIdleConnections(); });
  return {server,url,close,releaseId:board.releaseId};
}
