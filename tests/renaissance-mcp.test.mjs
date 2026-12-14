import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable,Writable} from 'node:stream';
import {fileURLToPath} from 'node:url';
import {createMcpHandler,serveMcp,MCP_TOOLS} from '../product/lib/mcp.mjs';

const root=fileURLToPath(new URL('../product/',import.meta.url));
const modern=(id,method,params={})=>({jsonrpc:'2.0',id,method,params:{...params,_meta:{'io.modelcontextprotocol/protocolVersion':'2026-07-28','io.modelcontextprotocol/clientCapabilities':{}}}});
test('MCP supports modern discovery without initialize and explicitly rejects unsupported revisions',async()=>{
  const handler=await createMcpHandler({root});
  const found=await handler(modern(1,'server/discover'));
  assert.equal(found.result.resultType,'complete');assert.ok(found.result.supportedVersions.includes('2026-07-28'));
  assert.ok(found.result.capabilities.tools);assert.ok(found.result._meta['io.modelcontextprotocol/serverInfo']);
  const req=modern(2,'tools/list');req.params._meta['io.modelcontextprotocol/protocolVersion']='1900-01-01';
  const wrong=await handler(req);assert.equal(wrong.error.code,-32022);assert.equal(wrong.error.data.requested,'1900-01-01');
  const missing=modern(3,'tools/list');delete missing.params._meta['io.modelcontextprotocol/clientCapabilities'];
  assert.equal((await handler(missing)).error.code,-32602);
  const noVersion=modern(3,'server/discover');delete noVersion.params._meta['io.modelcontextprotocol/protocolVersion'];
  assert.equal((await handler(noVersion)).error.code,-32602);
  const malformedVersion=modern(3,'server/discover');malformedVersion.params._meta['io.modelcontextprotocol/protocolVersion']=123;
  assert.equal((await handler(malformedVersion)).error.code,-32602);
  assert.equal((await handler({jsonrpc:'2.0',id:3,method:'tools/list',params:{_meta:[]}})).error.code,-32602);
  const list=await handler(modern(4,'tools/list'));assert.equal(list.result.tools.length,5);
  assert.ok(list.result.tools.every(tool=>tool.annotations.readOnlyHint && !tool.annotations.openWorldHint));
});
test('MCP legacy initialization coexists with stateless modern calls',async()=>{
  const handler=await createMcpHandler({root});
  const call={jsonrpc:'2.0',id:1,method:'tools/list'};
  assert.equal((await handler(call)).error.code,-32002);
  const initialized=await handler({jsonrpc:'2.0',id:2,method:'initialize',params:{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'test',version:'1'}}});
  assert.equal(initialized.result.protocolVersion,'2025-11-25');assert.equal(initialized.result.resultType,undefined);
  assert.equal(await handler({jsonrpc:'2.0',method:'notifications/initialized'}),null);
  assert.equal((await handler(call)).result.tools.length,MCP_TOOLS.length);
  assert.equal((await handler(modern(3,'server/discover'))).result.resultType,'complete');
  assert.deepEqual((await handler({jsonrpc:'2.0',id:4,method:'ping'})).result,{});
});
test('MCP delivers actual content, bounded plans and declared references without arbitrary file reads',async()=>{
  const handler=await createMcpHandler({root});
  const id='api-contract-design-and-evolution';
  const inspect=await handler(modern(1,'tools/call',{name:'godskills_inspect',arguments:{id}}));
  assert.equal(inspect.result.isError,false);assert.match(inspect.result.content[0].text,/^---\s*\n/);
  assert.equal(inspect.result.structuredContent.content,undefined);
  const plan=await handler(modern(2,'tools/call',{name:'godskills_plan',arguments:{ids:[id],budget:10000}}));
  assert.equal(plan.result.structuredContent.skills[0].id,id);assert.ok(plan.result.content[0].text.includes(inspect.result.content[0].text));
  assert.equal(plan.result.structuredContent.markdown,undefined);
  const resource=await handler(modern(3,'resources/read',{uri:`godskills://skill/${id}`}));
  assert.equal(resource.result.contents[0].text,inspect.result.content[0].text);
  const reference=await handler(modern(4,'resources/read',{uri:`godskills://skill/${id}/references/methods.md`}));
  assert.ok(reference.result.contents[0].text.length>100);
  const templates=await handler(modern(4,'resources/templates/list'));
  const template=templates.result.resourceTemplates.find(item=>item.name==='reference').uriTemplate;
  const expanded=template.replace('{id}',encodeURIComponent(id)).replace('{+path}',encodeURI('references/methods.md'));
  assert.equal((await handler(modern(4,'resources/read',{uri:expanded}))).result.contents[0].text,reference.result.contents[0].text);
  for (const uri of ['file:///etc/passwd',`godskills://skill/${id}/../../release.json`,`godskills://skill/${id}/skill.json`]) {
    assert.equal((await handler(modern(5,'resources/read',{uri}))).error.code,-32002);
  }
  assert.equal((await handler(modern(6,'tools/call',{name:'godskills_search',arguments:{query:'API',execute:true}}))).error.code,-32602);
  assert.equal((await handler(modern(7,'tools/call',{name:'godskills_plan',arguments:{ids:[id],budget:0}}))).error.code,-32602);
  assert.equal((await handler(modern(8,'tools/call',{name:'godskills_inspect',arguments:{id:'missing'}}))).result.isError,true);
});
test('MCP resource pagination is deterministic and task prompts return real guidance',async()=>{
  const handler=await createMcpHandler({root});
  let cursor,uris=[];
  do {
    const page=await handler(modern(1,'resources/list',cursor?{cursor}:{}));
    uris.push(...page.result.resources.map(item=>item.uri));cursor=page.result.nextCursor;
  } while(cursor);
  assert.ok(uris.length>=106);assert.equal(new Set(uris).size,uris.length);
  assert.equal((await handler(modern(2,'resources/list',{cursor:'-2'}))).error.code,-32602);
  const prompts=await handler(modern(3,'prompts/list'));assert.equal(prompts.result.prompts[0].name,'godskills-task');
  const overview=await handler(modern(3,'tools/call',{name:'godskills_sources',arguments:{}}));
  assert.ok(overview.result.structuredContent.sourceCount>=30);
  assert.ok(overview.result.structuredContent.sources.every(source=>source.skills===undefined&&source.skillCount>0));
  assert.equal(overview.result.structuredContent.fullRegistryResource,'godskills://sources');
  const result=await handler(modern(4,'prompts/get',{name:'godskills-task',arguments:{task:'design an API contract',budget:'6000'}}));
  assert.ok(result.result.messages[0].content.text.length>100);
  assert.ok(result.result.messages[0].content.text.includes('Task:\ndesign an API contract'));
  const small=await handler(modern(4,'prompts/get',{name:'godskills-task',arguments:{task:'say hello',budget:'1'}}));
  assert.ok(small.result.messages[0].content.text.includes('say hello'));
  assert.equal((await handler(modern(4,'prompts/get',{name:'godskills-task',arguments:{task:'say hello',budget:true}}))).error.code,-32602);
  assert.equal((await handler(modern(5,'not-a-method'))).error.code,-32601);
  assert.equal((await handler([])).error.code,-32600);
});
test('stdio emits only JSON-RPC, recovers after malformed and oversized frames, and exits at EOF',async()=>{
  const lines=[JSON.stringify(modern(1,'server/discover')),'{bad',JSON.stringify({jsonrpc:'2.0',method:'notifications/cancelled',params:{requestId:1}}),'x'.repeat(65537),JSON.stringify(modern(2,'tools/list'))];
  let output='';
  const sink=new Writable({write(chunk,encoding,done){output+=chunk.toString();done();}});
  await serveMcp({root,input:Readable.from([Buffer.from(lines.join('\n')+'\n')]),output:sink});
  const responses=output.trim().split('\n').map(JSON.parse);
  assert.equal(responses.length,4);assert.equal(responses[0].id,1);assert.equal(responses[1].error.code,-32700);assert.equal(responses[2].error.code,-32600);assert.equal(responses[3].id,2);
});
