import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {runAgentCommand} from '../product/lib/agent-cli.mjs';
import {openSkillForge} from '../product/lib/skill-forge.mjs';
import {createMcpHandler} from '../product/lib/mcp.mjs';

const root=fileURLToPath(new URL('../product/',import.meta.url));
const modern=(id,method,params={})=>({jsonrpc:'2.0',id,method,params:{...params,_meta:{'io.modelcontextprotocol/protocolVersion':'2026-07-28','io.modelcontextprotocol/clientCapabilities':{}}}});
const invoke=(handler,name,args)=>handler(modern(1,'tools/call',{name,arguments:args}));
const source='source-addyosmani-agent-skills-api-and-interface-design';

test('unified CLI and MCP read complete bundled source instructions and stable selection receipts',async()=>{
 const page=await runAgentCommand(root,'library',['--category','engineering','--limit','100']);
 assert.equal(page.counts.native,115);assert.equal(page.counts.upstream,328);assert.ok(page.skills.some(s=>s.id===source));
 const route=await runAgentCommand(root,'resolve',['--skills',source,'--budget','10000']);
 assert.equal(route.skills[0].id,source);
 const handler=await createMcpHandler({root});
 const selected=(await invoke(handler,'godskills_resolve',{ids:[source],budget:10000})).result.structuredContent;
 assert.deepEqual(selected,route);
 const read=(await invoke(handler,'godskills_read',{id:source,version:selected.skills[0].version})).result;
 assert.equal(read.isError,false);assert.match(read.content[0].text,/^---\s*\n/);
 assert.equal(read.structuredContent.content,undefined);
 const context=(await invoke(handler,'godskills_context',{ids:[source],budget:10000})).result;
 assert.equal(context.structuredContent.documents[0].content,undefined);
 assert.equal(context.content[0].text.split(read.content[0].text).length,2);
 assert.equal((await invoke(handler,'godskills_read',{id:source,version:'0'.repeat(64)})).result.isError,true);
 assert.equal((await invoke(handler,'godskills_read',{id:source,resource:'../../release.json'})).result.isError,true);
 assert.equal((await invoke(handler,'godskills_resolve',{ids:[source],profile:{tools:['anything']}})).error.code,-32602);
 const page2=(await invoke(handler,'godskills_library',{limit:20})).result.structuredContent;
 assert.equal(page2.counts.upstream,328);assert.equal(page2.nextOffset,20);
});

test('MCP host scope sees approval then revocation without restart; CLI can repair a drifted private skill',async t=>{
 const stateDir=await mkdtemp(join(tmpdir(),'godskills-interfaces-'));t.after(()=>rm(stateDir,{recursive:true,force:true}));
 const profile={user:'test-user',agent:'raven',project:'test-project',version:'1',tools:[],runtimes:[]};
 const profilePath=join(stateDir,'profile.json');await writeFile(profilePath,JSON.stringify(profile));
 const forge=await openSkillForge({root,stateDir,profile});
 const handler=await createMcpHandler({root,stateDir,profile});
 const markdown='---\nname: private-evidence-weekly-brief\ndescription: Compile the weekly project brief with source dates and unresolved questions.\n---\n\n# Weekly brief\n\nRead the selected project notes and check the reporting window. Separate completed work from plans. Keep material claims linked to their sources and show unresolved discrepancies. Summarize the next action, owner and date. Verify the brief against the selected notes before delivery.\n';
 const c=await forge.draft({requestId:'turn-1',task:'Write the weekly project evidence brief',markdown});
 assert.equal((await invoke(handler,'godskills_read',{id:c.id})).result.isError,true);
 await forge.review({id:c.id,version:c.version,decision:'accept',reviewedBy:'test-user'});
 assert.equal((await invoke(handler,'godskills_read',{id:c.id})).result.content[0].text,markdown);
 const outsider=await createMcpHandler({root,stateDir,profile:{...profile,user:'another-user'}});
 assert.equal((await invoke(outsider,'godskills_read',{id:c.id})).result.isError,true);
 await forge.review({id:c.id,version:c.version,decision:'reject',reviewedBy:'test-user'});
 assert.equal((await invoke(handler,'godskills_read',{id:c.id})).result.isError,true);
 await forge.review({id:c.id,version:c.version,decision:'accept',reviewedBy:'test-user'});
 await writeFile(c.path,markdown+'\nUnexpected drift.');
 const input=join(stateDir,'forget.json');await writeFile(input,JSON.stringify({id:c.id,version:c.version}));
 const args=['--profile',profilePath,'--state-dir',stateDir];
 assert.equal((await runAgentCommand(root,'forge',['forget','--input',input,...args])).status,'forgotten');
 assert.equal((await forge.list()).skills.length,0);
 await assert.rejects(runAgentCommand(root,'forge',['toString',...args]),/Unknown forge action/);
});

test('legacy MCP body paths cannot bypass a fixed host profile, budget or release pin',async()=>{
 const id='eternities-architect';
 const profile={exclude:[id],budget:1};
 const pending=createMcpHandler({root,profile});
 profile.exclude.length=0;profile.budget=100000;
 const handler=await pending;
 for(const name of ['godskills_read','godskills_inspect'])assert.equal((await invoke(handler,name,{id})).result.isError,true);
 const planned=(await invoke(handler,'godskills_plan',{ids:[id],budget:100000})).result;
 assert.equal(planned.isError,false);assert.equal(planned.structuredContent.skills.length,0);
 for(const uri of ['godskills://skill/'+id,'godskills://method/'+id])assert.ok((await handler(modern(1,'resources/read',{uri}))).error);
 const excluded=await createMcpHandler({root,profile:{exclude:[id]}});
 assert.equal((await invoke(excluded,'godskills_plan',{ids:[id]})).result.isError,true);
 const {openAgentRuntime}=await import('../product/lib/agent-runtime.mjs');
 await assert.rejects(openAgentRuntime(root,{expectedReleaseId:''}),/Unexpected release ID/);
 const mutable={exclude:[id]};const opening=openAgentRuntime(root,{profile:mutable});mutable.exclude.length=0;
 await assert.rejects((await opening).engine.load({id}),/unavailable/);
});
