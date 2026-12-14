import {resolve} from 'node:path';
import {once} from 'node:events';
import {StringDecoder} from 'node:string_decoder';
import {openWorkbench} from './workbench.mjs';
import {openAgentRuntime} from './agent-runtime.mjs';
import {normalizeSkillProfile} from './skill-memory.mjs';

export const MCP_VERSIONS = Object.freeze(['2026-07-28','2025-11-25']);
const serverInfo = Object.freeze({name:'eternities-godskills',title:'Godskills',version:'0.4.0'});
const capabilities = Object.freeze({tools:{},resources:{},prompts:{}});
const instruction = 'Use godskills_resolve for a small eligible selection across native, bundled upstream and approved private skills, then godskills_read for exact instructions and declared resources. godskills_context combines those steps within a context budget. The host supplies capabilities and private scope; tool arguments cannot change them. No source code is downloaded or executed. Legacy discovery tools cover the native catalog only.';
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const validId = value => typeof value === 'string' || (Number.isSafeInteger(value));
const rpcError = (code,message,data) => Object.assign(new Error(message),{rpcCode:code,data});
const requireObject = (value,label) => { if (!isObject(value)) throw rpcError(-32602,`${label} must be an object.`); };
const checkKeys = (value,keys) => { if (Object.keys(value).some(key => !keys.includes(key))) throw rpcError(-32602,'Unknown argument.'); };
const annotations = {readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false};
const properties = {
  query:{type:'string',minLength:1,maxLength:4096,description:'The actual task, in ordinary language.'},
  id:{type:'string',description:'Exact Godskills ID.'},
  limit:{type:'integer',minimum:1,maximum:20},
  category:{type:'string'},
  taskType:{type:'string'},
  need:{type:'string',enum:['none','specialist','unknown']},
  mission:{type:'string',description:'A mission ID from godskills_missions.'},
  ids:{type:'array',items:{type:'string'},maxItems:20,uniqueItems:true},
  exclude:{type:'array',items:{type:'string'},maxItems:100,uniqueItems:true},
  offset:{type:'integer',minimum:0,maximum:1000000},
  version:{type:'string',minLength:64,maxLength:64,description:'Exact version from a selection receipt.'},
  resource:{type:'string',minLength:1,maxLength:1024,description:'Exact declared resource path returned by selection or reading the entrypoint.'},
  budget:{type:'integer',minimum:1,maximum:1000000,description:'Estimated entrypoint tokens. Estimates use UTF-8 bytes divided by four; references and wrapper text are additional.'}
};
const tool = (name,title,description,keys,required=[]) => ({name,title,description,annotations:{...annotations},inputSchema:{type:'object',properties:Object.fromEntries(keys.map(key=>[key,properties[key]])),required,additionalProperties:false}});
export const MCP_TOOLS = Object.freeze([
  tool('godskills_library','Browse the full skill package','Page through metadata for native, bundled upstream and approved private skills. Capabilities are checked when resolving or reading.',['category','limit','offset']),
  tool('godskills_resolve','Select eligible skills','Select the smallest relevant set using host capabilities, context budget and scoped preferences. Returns versions, reasons, deferred skills and resource paths; no skill bodies.',['query','ids','exclude','budget','limit','need','category','taskType']),
  tool('godskills_read','Read selected instructions','Read one exact skill or declared supporting file after checking the host capabilities and its content hash.',['id','version','resource','budget'],['id']),
  tool('godskills_context','Assemble agent context','Select eligible methods and return their complete entrypoints once, with a structured receipt. Supporting resources stay lazy.',['query','ids','exclude','budget','limit','need','category','taskType']),
  tool('godskills_inspect','Read a skill','Return a complete local skill with exact provenance and reference pointers.',['id'],['id']),
  tool('godskills_missions','Browse missions','List curated combinations for outcomes such as shipping a product, a research brief, or a video campaign.',[]),
  tool('godskills_plan','Compose a skill plan','Plan a task, mission, or explicitly ordered skill selection within an estimated context budget. Return complete selected entrypoints as Markdown. Nothing is installed or executed.',['query','mission','ids','budget','limit','need','category','taskType']),
  tool('godskills_search','Find useful methods','Return a small shortlist using offline lexical discovery, with match reasons and exclusions. A score is not a confidence estimate.',['query','limit','category','taskType','need'],['query']),
  tool('godskills_sources','Inspect upstream sources','Return pinned upstream source metadata, observed licensing, and last-check dates. This operation uses the shipped snapshot, without fetching GitHub.',['id'])
]);

function validateArguments(name,args) {
  requireObject(args,'Tool arguments');
  const definition = MCP_TOOLS.find(item => item.name === name);
  if (!definition) throw rpcError(-32602,'Unknown tool.');
  checkKeys(args,Object.keys(definition.inputSchema.properties));
  for (const key of definition.inputSchema.required) if (!Object.hasOwn(args,key)) throw rpcError(-32602,`Missing ${key}.`);
  for (const [key,value] of Object.entries(args)) {
    const spec = properties[key];
    if (spec.type === 'string' && (typeof value !== 'string' || value.length > (spec.maxLength ?? 200) || (spec.minLength && value.trim().length < spec.minLength))) throw rpcError(-32602,`Invalid ${key}.`);
    if (spec.type === 'integer' && (!Number.isInteger(value) || value < spec.minimum || value > spec.maximum)) throw rpcError(-32602,`Invalid ${key}.`);
    if (spec.enum && !spec.enum.includes(value)) throw rpcError(-32602,`Invalid ${key}.`);
    if (spec.type === 'array' && (!Array.isArray(value) || value.length > spec.maxItems || value.some(item=>typeof item!=='string'||item.length>200) || new Set(value).size !== value.length)) throw rpcError(-32602,`Invalid ${key}.`);
  }
}

/** Protocol core, kept separate from stdio so both protocol eras can be tested. */
export async function createMcpHandler({root,profile={},stateDir}={}) {
  if (!root) throw new Error('An explicit product root is required.');
  profile=normalizeSkillProfile(structuredClone(profile));
  root = resolve(root);
  const board = await openWorkbench(root);
  const release = board.release;
  const runtime = () => openAgentRuntime(root,{profile,stateDir,release,catalog:board.catalog});
  const libraryPage = (engine,args={}) => {
    const all=engine.skills.filter(skill=>!args.category||skill.category===args.category);
    const offset=args.offset??0,limit=args.limit??20;
    return {releaseId:engine.releaseId,skillCount:all.length,counts:Object.fromEntries(['native','upstream','private'].map(kind=>[kind,engine.skills.filter(s=>s.kind===kind).length])),skills:all.slice(offset,offset+limit).map(({id,title,kind,summary,category,estimatedTokens,version,requirements})=>({id,title,kind,summary,category,estimatedTokens,version,requirements})),...(offset+limit<all.length?{nextOffset:offset+limit}:{})};
  };
  let legacyInitialized = false;
  const complete = (result,modern,cache=false) => modern ? {...result,resultType:'complete',_meta:{...(result._meta??{}),'io.modelcontextprotocol/serverInfo':serverInfo},...(cache?{ttlMs:300000,cacheScope:'private'}:{})} : result;
  const resources = [
    {uri:'godskills://library',name:'agent-library',title:'Full agent skill library, first page',mimeType:'application/json'},
    {uri:'godskills://catalog',name:'catalog',title:'Godskills catalog',mimeType:'application/json'},
    {uri:'godskills://missions',name:'missions',title:'Curated missions',mimeType:'application/json'},
    {uri:'godskills://sources',name:'sources',title:'Pinned upstream sources',mimeType:'application/json'},
    ...board.catalog.skills.map(skill => ({uri:`godskills://skill/${skill.id}`,name:skill.id,title:skill.title??skill.id,description:skill.summary,mimeType:'text/markdown'}))
  ];
  async function readResource(uri) {
    if (typeof uri !== 'string' || uri.length > 1024) throw rpcError(-32602,'Invalid resource URI.');
    if(uri==='godskills://library')return {uri,mimeType:'application/json',text:JSON.stringify(libraryPage((await runtime()).engine),null,2)};
    const method=/^godskills:\/\/method\/([a-z][a-z0-9]*(?:-[a-z0-9]+)*)(?:\/(.+))?$/.exec(uri);
    if(method){
      const {engine}=await runtime();
      const loaded=await engine.load({id:method[1],...(method[2]?{resource:decodeURIComponent(method[2])}:{})});
      return {uri,mimeType:loaded.path.endsWith('.json')?'application/json':'text/plain',text:loaded.content};
    }
    if (uri === 'godskills://catalog') return {uri,mimeType:'application/json',text:JSON.stringify(board.catalog,null,2)};
    if (uri === 'godskills://sources') return {uri,mimeType:'application/json',text:JSON.stringify(board.sources,null,2)};
    if (uri === 'godskills://missions') return {uri,mimeType:'application/json',text:JSON.stringify(board.missions,null,2)};
    const match = /^godskills:\/\/skill\/([a-z][a-z0-9]*(?:-[a-z0-9]+)*)(?:\/([a-zA-Z0-9._/-]+))?$/.exec(uri);
    if (!match) throw rpcError(-32002,'Unknown resource.');
    const skill = board.catalog.skills.find(item => item.id === match[1]);
    if (!skill) throw rpcError(-32002,'Unknown skill resource.');
    if (!match[2]) return {uri,mimeType:'text/markdown',text:(await (await runtime()).engine.load({id:skill.id})).content};
    const path = `skills/${skill.id}/${match[2]}`;
    const resource = skill.resources.find(item => item.path === path);
    if (!resource || !release.files[path] || match[2].split('/').some(part=>!part||part==='.'||part==='..')) throw rpcError(-32002,'Unknown bundled reference.');
    const document=await (await runtime()).engine.load({id:skill.id,resource:path});
    return {uri,mimeType:path.endsWith('.json')?'application/json':'text/markdown',text:document.content};
  }
  return async function handle(message) {
    const id = isObject(message) && validId(message.id) ? message.id : null;
    try {
      if (!isObject(message) || message.jsonrpc !== '2.0' || typeof message.method !== 'string' || (Object.hasOwn(message,'id')&&!validId(message.id))) throw rpcError(-32600,'Invalid JSON-RPC request.');
      // Notifications never receive responses, including unsupported notifications.
      if (!Object.hasOwn(message,'id')) return null;
      const params = message.params ?? {};
      requireObject(params,'Parameters');
      const meta = params._meta;
      if (meta !== undefined) requireObject(meta,'Request metadata');
      const requested = meta?.['io.modelcontextprotocol/protocolVersion'];
      const modern = message.method === 'server/discover' || (isObject(meta) && Object.keys(meta).some(key=>key.startsWith('io.modelcontextprotocol/')));
      if (modern) {
        if (typeof requested !== 'string' || !requested) throw rpcError(-32602,'Modern requests require a string protocolVersion.');
        if (requested !== MCP_VERSIONS[0]) throw rpcError(-32022,'Unsupported protocol version',{supported:[MCP_VERSIONS[0]],requested});
        requireObject(meta['io.modelcontextprotocol/clientCapabilities'],'Client capabilities');
        const identity=meta['io.modelcontextprotocol/clientInfo'];
        if(identity!==undefined&&(!isObject(identity)||typeof identity.name!=='string'||typeof identity.version!=='string'))throw rpcError(-32602,'Invalid client identity.');
      }
      let result;
      let cache = false;
      if (message.method === 'initialize' && !modern) {
        if (legacyInitialized) throw rpcError(-32600,'This process has already initialized its legacy session.');
        if (typeof params.protocolVersion !== 'string') throw rpcError(-32602,'Missing protocolVersion.');
        requireObject(params.capabilities,'Client capabilities');
        requireObject(params.clientInfo,'Client identity');
        if(typeof params.clientInfo.name!=='string'||typeof params.clientInfo.version!=='string')throw rpcError(-32602,'Invalid client identity.');
        legacyInitialized = true;
        result = {protocolVersion:MCP_VERSIONS[1],capabilities,serverInfo,instructions:instruction};
      } else {
        if (!modern && !legacyInitialized) throw rpcError(-32002,'Initialize with 2025-11-25, or send 2026-07-28 request metadata.');
        if (message.method === 'server/discover' && modern) {
          result = {supportedVersions:[...MCP_VERSIONS],capabilities,instructions:instruction};cache=true;
        } else if (message.method === 'ping' && !modern) result = {};
        else if (message.method === 'tools/list') {
          if (params.cursor !== undefined) throw rpcError(-32602,'No further tool page.');
          result = {tools:MCP_TOOLS};cache=true;
        } else if (message.method === 'tools/call') {
          validateArguments(params.name,params.arguments??{});
          const args = params.arguments??{};
          let data,text;
          try {
            if(['godskills_library','godskills_resolve','godskills_read','godskills_context'].includes(params.name)){
              const {engine}=await runtime();
              if(params.name==='godskills_library')data=libraryPage(engine,args);
              if(params.name==='godskills_resolve')data=await engine.route(args);
              if(params.name==='godskills_read'){const {content,...metadata}=await engine.load(args);data=metadata;text=content;}
              if(params.name==='godskills_context'){
                const assembled=await engine.assemble(args);data={receipt:assembled.receipt,documents:assembled.documents.map(({content,...metadata})=>metadata)};
                text=assembled.documents.map(document=>'<!-- Godskills '+document.id+' · '+document.version+' · '+document.sha256+' -->\n'+document.content).join('\n\n')||'No eligible specialist entrypoint was selected. See the selection receipt.';
              }
            }
            if (params.name === 'godskills_search') { const {query,...opts}=args;data=board.search(query,opts); }
            if (params.name === 'godskills_inspect') {
              const document=await (await runtime()).engine.load({id:args.id});
              const {content,...metadata}=board.inspect(args.id);data=metadata;text=document.content;
            }
            if (params.name === 'godskills_missions') data={releaseId:board.releaseId,missions:board.missions};
            if (params.name === 'godskills_sources') {
              data=board.sourceReport(args.id);
              if(args.id===undefined)data={...data,sources:data.sources.map(source=>({id:source.id,repository:source.repository,summary:source.summary,skillCount:source.skills.length,license:source.license.spdx,checkedAt:source.checkedAt,freshness:source.freshness})),fullRegistryResource:'godskills://sources',guidance:'Pass one source ID for pinned skill paths and license details, or read godskills://sources for the complete snapshot.'};
            }
            if (params.name === 'godskills_plan') {
              data=board.plan({...args,budget:Math.min(args.budget??6000,profile.budget)});
              const {engine}=await runtime();
              for(const skill of data.skills)await engine.load({id:skill.id,budget:data.budget});
              text=board.render(data)||'No skill entrypoints were selected. See the structured selection reason.';
            }
            result={content:[{type:'text',text:text??JSON.stringify(data,null,2)}],structuredContent:data,isError:false};
          } catch (error) { result={content:[{type:'text',text:error.message}],isError:true}; }
        } else if (message.method === 'resources/list') {
          const cursor=params.cursor??'0';
          if (typeof cursor!=='string'||!/^\d+$/.test(cursor)) throw rpcError(-32602,'Invalid cursor.');
          const offset=Number(cursor);
          if (!Number.isSafeInteger(offset)||offset>=resources.length) throw rpcError(-32602,'Invalid cursor.');
          result={resources:resources.slice(offset,offset+40),...(offset+40<resources.length?{nextCursor:String(offset+40)}:{})};cache=true;
        } else if (message.method === 'resources/read') { result={contents:[await readResource(params.uri)]};cache=typeof params.uri==='string'&&!params.uri.startsWith('godskills://method/')&&params.uri!=='godskills://library'; }
        else if (message.method === 'resources/templates/list') {
          if (params.cursor!==undefined) throw rpcError(-32602,'No further template page.');
          result={resourceTemplates:[{uriTemplate:'godskills://method/{id}',name:'agent-method',title:'Eligible complete agent skill',mimeType:'text/markdown'},{uriTemplate:'godskills://method/{id}/{+path}',name:'agent-reference',title:'Declared native, upstream or private resource',mimeType:'text/plain'},{uriTemplate:'godskills://skill/{id}',name:'skill',title:'Complete native skill entrypoint',mimeType:'text/markdown'},{uriTemplate:'godskills://skill/{id}/{+path}',name:'reference',title:'A declared bundled native reference',mimeType:'text/markdown'}]};cache=true;
        } else if (message.method === 'prompts/list') {
          if (params.cursor!==undefined) throw rpcError(-32602,'No further prompt page.');
          result={prompts:[{name:'godskills-task',title:'Plan a task with Godskills',description:'Find the smallest useful skill selection for a task.',arguments:[{name:'task',description:'The actual task',required:true},{name:'budget',description:'Estimated token budget, default 6000',required:false}]}]};cache=true;
        } else if (message.method === 'prompts/get') {
          if (params.name!=='godskills-task') throw rpcError(-32602,'Unknown prompt.');
          const args=params.arguments??{};requireObject(args,'Prompt arguments');checkKeys(args,['task','budget']);
          if (typeof args.task!=='string'||!args.task.trim()||args.task.length>4096) throw rpcError(-32602,'Invalid task.');
          if(args.budget!==undefined&&(typeof args.budget!=='string'||!/^\d{1,7}$/.test(args.budget)))throw rpcError(-32602,'Budget must be a decimal integer string.');
          const {engine}=await runtime();
          const plan=await engine.assemble({query:args.task,budget:args.budget===undefined?6000:Number(args.budget)});
          const guidance=plan.documents.length?plan.documents.map(d=>d.content).join('\n\n'):'No specialist entrypoint was selected. Use ordinary competence or clarify the task if needed.';
          result={description:'A proposed context selection. Confirm task fit and use the host’s existing permissions.',messages:[{role:'user',content:{type:'text',text:`Task:\n${args.task}\n\nSelected Godskills guidance:\n${guidance}`}}]};
        } else throw rpcError(-32601,'Method not found.');
      }
      return {jsonrpc:'2.0',id,result:complete(result,modern,cache)};
    } catch (error) {
      return {jsonrpc:'2.0',id,error:{code:error.rpcCode??-32602,message:error.message,...(error.data?{data:error.data}:{})}};
    }
  };
}

/** Newline-delimited stdio only. No shell execution or outbound network access. */
export async function serveMcp({root,profile={},stateDir,input=process.stdin,output=process.stdout}={}) {
  const handle=await createMcpHandler({root,profile,stateDir});
  const decoder=new StringDecoder('utf8');
  const MAX_FRAME=65536;
  let buffer='',dropping=false;
  const write=async value=>{if(value&&!output.write(JSON.stringify(value)+'\n'))await once(output,'drain');};
  const invalid=async (code,message)=>write({jsonrpc:'2.0',id:null,error:{code,message}});
  async function consume(text) {
    for (const part of text.split(/(?<=\n)/)) {
      const ended=part.endsWith('\n');
      if (dropping) { if(ended)dropping=false;continue; }
      buffer+=part;
      if(Buffer.byteLength(buffer,'utf8')>MAX_FRAME){buffer='';dropping=!ended;await invalid(-32600,'Message exceeds 65536 bytes.');continue;}
      if(!ended)continue;
      const line=buffer.trim();buffer='';
      if(!line)continue;
      let message;
      try {message=JSON.parse(line);} catch {await invalid(-32700,'Parse error.');continue;}
      await write(await handle(message));
    }
  }
  for await (const chunk of input) await consume(typeof chunk==='string'?chunk:decoder.write(chunk));
  const tail=decoder.end();if(tail)await consume(tail);
  if(buffer.trim()&&!dropping)await invalid(-32700,'Incomplete newline-delimited message at end of input.');
}
