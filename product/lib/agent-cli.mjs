import {lstat,readFile} from 'node:fs/promises';
import {isAbsolute} from 'node:path';
import {openAgentRuntime} from './agent-runtime.mjs';
import {openSkillForge} from './skill-forge.mjs';
import {rejectLinkedPath} from './skill-memory.mjs';

export const AGENT_COMMANDS=new Set(['library','resolve','load','context','learn','forge']);
const common=['--profile','--state-dir','--format'];
function options(args,allowed){
  const result={};
  for(let i=0;i<args.length;i+=2){const key=args[i],value=args[i+1];if(!allowed.includes(key)||!value||value.startsWith('--')||Object.hasOwn(result,key))throw new Error('Invalid or duplicate option: '+key);result[key]=value;}
  if(result['--format']&&!['json','markdown'].includes(result['--format']))throw new Error('Use --format json or markdown');
  return result;
}
const integer=value=>{if(value===undefined)return undefined;if(!/^\d+$/.test(value)||!Number.isSafeInteger(Number(value)))throw new Error('Expected a nonnegative integer');return Number(value);};
export async function readHostJson(path,max=262144){
  if(typeof path!=='string'||!isAbsolute(path))throw new Error('Provide an absolute JSON file path');
  await rejectLinkedPath(path);const s=await lstat(path);if(!s.isFile()||s.size>max)throw new Error('Expected a bounded JSON file');
  return JSON.parse(await readFile(path,'utf8'));
}
export async function readHostOptions(opts){
  const profile=opts['--profile']?await readHostJson(opts['--profile']):{};
  const stateDir=opts['--state-dir'];if(stateDir!==undefined&&!isAbsolute(stateDir))throw new Error('State directory must be absolute');
  return {profile,...(stateDir?{stateDir}:{})};
}
const supplied=values=>Object.fromEntries(Object.entries(values).filter(([,v])=>v!==undefined));
const selection=(query,opts)=>supplied({query,ids:opts['--skills']?.split(','),exclude:opts['--exclude']?.split(','),category:opts['--category'],taskType:opts['--task'],need:opts['--need'],budget:integer(opts['--budget']),limit:integer(opts['--limit'])});
function routeMarkdown(route){
  return ['# Godskills selection','',...route.skills.map(s=>'- **'+s.title+'** · '+s.id+' · ~'+s.estimatedTokens+' tokens\n  '+s.reasons.join('; ')),...route.deferred.map(s=>'- Deferred '+s.id+': '+s.reason),'','Selection: '+route.selection.basis,'Estimated entrypoint tokens: '+route.estimatedTokens,'Release: '+route.releaseId,''].join('\n');
}

export async function runAgentCommand(root,command,args){
  args=[...args];
  if(command==='library'){
    const opts=options(args,[...common,'--category','--limit','--offset']);
    const {engine}=await openAgentRuntime(root,await readHostOptions(opts));
    const limit=integer(opts['--limit'])??20,offset=integer(opts['--offset'])??0;
    if(limit<1||limit>100)throw new Error('Library limit must be 1..100');
    const all=engine.skills.filter(s=>!opts['--category']||s.category===opts['--category']);
    const rows=all.slice(offset,offset+limit).map(({id,title,kind,summary,category,estimatedTokens,version,requirements})=>({id,title,kind,summary,category,estimatedTokens,version,requirements}));
    const result={schema:'godskills-library-page-v1',releaseId:engine.releaseId,skillCount:all.length,counts:Object.fromEntries(['native','upstream','private'].map(kind=>[kind,engine.skills.filter(s=>s.kind===kind).length])),skills:rows,...(offset+limit<all.length?{nextOffset:offset+limit}:{})};
    return opts['--format']==='markdown'?['# Agent skill library','',all.length+' methods','',...rows.map(s=>'- **'+s.title+'** ('+s.kind+') · '+s.id+'\n  '+s.summary),''].join('\n'):result;
  }
  if(command==='resolve'||command==='context'){
    const query=args.length&&!args[0].startsWith('--')?args.shift():undefined;
    const opts=options(args,[...common,'--skills','--exclude','--category','--task','--need','--budget','--limit']);
    const {engine}=await openAgentRuntime(root,await readHostOptions(opts));
    const request=selection(query,opts);
    if(command==='resolve'){const route=await engine.route(request);return opts['--format']==='markdown'?routeMarkdown(route):route;}
    const result=await engine.assemble(request);
    return opts['--format']==='markdown'?result.documents.map(d=>'<!-- Godskills '+d.id+' · '+d.version+' · '+d.sha256+' -->\n'+d.content).join('\n\n'):result;
  }
  if(command==='load'){
    const id=args.shift(),opts=options(args,[...common,'--version','--resource','--budget']);
    const {engine}=await openAgentRuntime(root,await readHostOptions(opts));
    const result=await engine.load(supplied({id,version:opts['--version'],resource:opts['--resource'],budget:integer(opts['--budget'])}));
    return opts['--format']==='markdown'?result.content:result;
  }
  if(command==='learn'||command==='forge'){
    const action=args.shift(),opts=options(args,[...common,'--input']);
    if(!opts['--profile']||!opts['--state-dir'])throw new Error('Private operations require an explicit host profile and private state directory');
    const host=await readHostOptions(opts);
    const {engine,forge}=command==='forge'&&action!=='prepare'
      ?{forge:await openSkillForge({root,...host})}
      :await openAgentRuntime(root,host);
    const methods=command==='learn'?{record:engine.observe,correct:engine.correct,forget:engine.forget,history:engine.history}:{prepare:forge.prepare,draft:forge.draft,review:forge.review,list:forge.list,load:forge.load,forget:forge.forget};
    if(!Object.hasOwn(methods,action))throw new Error('Unknown '+command+' action');
    const method=methods[action];
    if(['history','list'].includes(action)){if(opts['--input'])throw new Error('This action takes no input');return method();}
    if(!opts['--input'])throw new Error('Supply --input with an absolute JSON path');
    return method(await readHostJson(opts['--input'],1048576));
  }
  throw new Error('Unknown agent command');
}
