import {readFile, lstat} from 'node:fs/promises';
import {resolve, join, dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {once} from 'node:events';
import {StringDecoder} from 'node:string_decoder';
import {openWorkbench} from './workbench.mjs';

export const MCP_VERSIONS = Object.freeze(['2026-07-28','2025-11-25']);
const serverInfo = Object.freeze({name:'eternities-godskills',title:'Godskills',version:'0.3.0'});
const capabilities = Object.freeze({tools:{},resources:{},prompts:{}});
const instruction = 'Discover useful methods, inspect a complete skill, and compose a small context-budgeted selection. Results are guidance, not authority to execute. Upstream entries are references and are never downloaded or run by this server.';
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
  budget:{type:'integer',minimum:1,maximum:1000000,description:'Estimated entrypoint tokens. Estimates use UTF-8 bytes divided by four; references and wrapper text are additional.'}
};
const tool = (name,title,description,keys,required=[]) => ({name,title,description,annotations:{...annotations},inputSchema:{type:'object',properties:Object.fromEntries(keys.map(key=>[key,properties[key]])),required,additionalProperties:false}});
export const MCP_TOOLS = Object.freeze([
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
export async function createMcpHandler({root}={}) {
  if (!root) throw new Error('An explicit product root is required.');
  root = resolve(root);
  const board = await openWorkbench(root);
  const release = board.release;
  let legacyInitialized = false;
  const complete = (result,modern,cache=false) => modern ? {...result,resultType:'complete',_meta:{...(result._meta??{}),'io.modelcontextprotocol/serverInfo':serverInfo},...(cache?{ttlMs:300000,cacheScope:'private'}:{})} : result;
  const resources = [
    {uri:'godskills://catalog',name:'catalog',title:'Godskills catalog',mimeType:'application/json'},
    {uri:'godskills://missions',name:'missions',title:'Curated missions',mimeType:'application/json'},
    {uri:'godskills://sources',name:'sources',title:'Pinned upstream sources',mimeType:'application/json'},
    ...board.catalog.skills.map(skill => ({uri:`godskills://skill/${skill.id}`,name:skill.id,title:skill.title??skill.id,description:skill.summary,mimeType:'text/markdown'}))
  ];
  async function readResource(uri) {
    if (typeof uri !== 'string' || uri.length > 1024) throw rpcError(-32602,'Invalid resource URI.');
    if (uri === 'godskills://catalog') return {uri,mimeType:'application/json',text:JSON.stringify(board.catalog,null,2)};
    if (uri === 'godskills://sources') return {uri,mimeType:'application/json',text:JSON.stringify(board.sources,null,2)};
    if (uri === 'godskills://missions') return {uri,mimeType:'application/json',text:JSON.stringify(board.missions,null,2)};
    const match = /^godskills:\/\/skill\/([a-z][a-z0-9]*(?:-[a-z0-9]+)*)(?:\/([a-zA-Z0-9._/-]+))?$/.exec(uri);
    if (!match) throw rpcError(-32002,'Unknown resource.');
    const skill = board.catalog.skills.find(item => item.id === match[1]);
    if (!skill) throw rpcError(-32002,'Unknown skill resource.');
    if (!match[2]) return {uri,mimeType:'text/markdown',text:board.inspect(skill.id).content};
    const path = `skills/${skill.id}/${match[2]}`;
    const resource = skill.resources.find(item => item.path === path);
    if (!resource || !release.files[path] || match[2].split('/').some(part=>!part||part==='.'||part==='..')) throw rpcError(-32002,'Unknown bundled reference.');
    const file = join(root,path);
    for (let current=file;;current=dirname(current)) {
      if ((await lstat(current)).isSymbolicLink()) throw new Error('Linked resource path rejected.');
      if (dirname(current) === current) break;
    }
    const bytes = await readFile(file);
    if (createHash('sha256').update(bytes).digest('hex') !== resource.sha256) throw new Error('Bundled reference changed after verification.');
    return {uri,mimeType:path.endsWith('.json')?'application/json':'text/markdown',text:bytes.toString('utf8')};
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
            if (params.name === 'godskills_search') { const {query,...opts}=args;data=board.search(query,opts); }
            if (params.name === 'godskills_inspect') {const {content,...metadata}=board.inspect(args.id);data=metadata;text=content;}
            if (params.name === 'godskills_missions') data={releaseId:board.releaseId,missions:board.missions};
            if (params.name === 'godskills_sources') {
              data=board.sourceReport(args.id);
              if(args.id===undefined)data={...data,sources:data.sources.map(source=>({id:source.id,repository:source.repository,summary:source.summary,skillCount:source.skills.length,license:source.license.spdx,checkedAt:source.checkedAt,freshness:source.freshness})),fullRegistryResource:'godskills://sources',guidance:'Pass one source ID for pinned skill paths and license details, or read godskills://sources for the complete snapshot.'};
            }
            if (params.name === 'godskills_plan') {data=board.plan(args);text=board.render(data)||'No skill entrypoints were selected. See the structured selection reason.';}
            result={content:[{type:'text',text:text??JSON.stringify(data,null,2)}],structuredContent:data,isError:false};
          } catch (error) { result={content:[{type:'text',text:error.message}],isError:true}; }
        } else if (message.method === 'resources/list') {
          const cursor=params.cursor??'0';
          if (typeof cursor!=='string'||!/^\d+$/.test(cursor)) throw rpcError(-32602,'Invalid cursor.');
          const offset=Number(cursor);
          if (!Number.isSafeInteger(offset)||offset>=resources.length) throw rpcError(-32602,'Invalid cursor.');
          result={resources:resources.slice(offset,offset+40),...(offset+40<resources.length?{nextCursor:String(offset+40)}:{})};cache=true;
        } else if (message.method === 'resources/read') { result={contents:[await readResource(params.uri)]};cache=true; }
        else if (message.method === 'resources/templates/list') {
          if (params.cursor!==undefined) throw rpcError(-32602,'No further template page.');
          result={resourceTemplates:[{uriTemplate:'godskills://skill/{id}',name:'skill',title:'Complete skill entrypoint',mimeType:'text/markdown'},{uriTemplate:'godskills://skill/{id}/{+path}',name:'reference',title:'A declared bundled reference',mimeType:'text/markdown'}]};cache=true;
        } else if (message.method === 'prompts/list') {
          if (params.cursor!==undefined) throw rpcError(-32602,'No further prompt page.');
          result={prompts:[{name:'godskills-task',title:'Plan a task with Godskills',description:'Find the smallest useful skill selection for a task.',arguments:[{name:'task',description:'The actual task',required:true},{name:'budget',description:'Estimated token budget, default 6000',required:false}]}]};cache=true;
        } else if (message.method === 'prompts/get') {
          if (params.name!=='godskills-task') throw rpcError(-32602,'Unknown prompt.');
          const args=params.arguments??{};requireObject(args,'Prompt arguments');checkKeys(args,['task','budget']);
          if (typeof args.task!=='string'||!args.task.trim()||args.task.length>4096) throw rpcError(-32602,'Invalid task.');
          if(args.budget!==undefined&&(typeof args.budget!=='string'||!/^\d{1,7}$/.test(args.budget)))throw rpcError(-32602,'Budget must be a decimal integer string.');
          const plan=board.plan({query:args.task,budget:args.budget===undefined?6000:Number(args.budget)});
          const guidance=plan.skills.length?board.render(plan):'No specialist entrypoint was selected. Use ordinary competence or clarify the task if needed.';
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
export async function serveMcp({root,input=process.stdin,output=process.stdout}={}) {
  const handle=await createMcpHandler({root});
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
