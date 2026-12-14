import {readFile,lstat} from 'node:fs/promises';
import {join} from 'node:path';

const check=(condition,message)=>{if(!condition)throw new Error('Agent library: '+message);};
const slug=value=>typeof value==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
const digest=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const gitDigest=value=>typeof value==='string'&&/^[a-f0-9]{40}$/.test(value);
const safePath=path=>typeof path==='string'&&!/[\\:\x00-\x1f]/.test(path)&&path.split('/').every(part=>part&&part!=='.'&&part!=='..');

// Called only after the product inventory has checked portable paths and links.
// This validates relationships that individual file hashes cannot establish.
export async function inspectAgentLibrary(root,files){
  const hasIndex=Object.hasOwn(files,'library/index.json');
  if(!hasIndex){check(!Object.keys(files).some(path=>path.startsWith('library/')),'missing library index');return null;}
  const index=JSON.parse(await readFile(join(root,'library/index.json'),'utf8'));
  check(index.schema==='godskills-agent-library-v1'&&index.authority==='none'&&index.activation==='none'&&Array.isArray(index.skills),'invalid index');
  const ids=new Set(),entrypoints=new Set();
  function binding(row,prefix){
    check(row&&safePath(row.path)&&row.path.startsWith(prefix)&&digest(row.sha256)&&files[row.path]===row.sha256,'unbound file or license: '+row?.path);
  }
  function sourceUrl(url,source,path){
    let parsed;try{parsed=new URL(url);}catch{check(false,'invalid source URL');}
    check(parsed.protocol==='https:'&&parsed.hostname==='github.com'&&!parsed.username&&!parsed.password&&!parsed.search&&!parsed.hash&&decodeURIComponent(parsed.pathname)==='/'+source.repository+'/blob/'+source.commit+'/'+path,'source URL must pin the recorded file and commit');
  }
  for(const skill of index.skills){
    check(slug(skill.id)&&!ids.has(skill.id)&&slug(skill.category),'duplicate or invalid skill ID/category');ids.add(skill.id);
    check(typeof skill.title==='string'&&skill.title.trim()&&typeof skill.summary==='string'&&skill.summary.trim(),'missing discovery metadata');
    for(const key of ['triggers','antiTriggers','taskTypes'])check(Array.isArray(skill[key])&&(key==='antiTriggers'||skill[key].length)&&skill[key].every(text=>typeof text==='string'&&text.trim()),'invalid '+key);
    check(skill.kind==='upstream'&&skill.review?.license==='evidence-recorded'&&skill.review?.content==='screened'&&skill.review?.execution==='untested','invalid review state');
    const source=skill.source;
    check(source&&slug(source.id)&&/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(source.repository)&&gitDigest(source.commit)&&gitDigest(source.blobSha)&&safePath(source.path),'invalid source identity');
    check(skill.id.startsWith('source-'+source.id+'-'),'skill ID must include source namespace');
    const prefix='library/sources/'+source.id+'/';
    check(skill.entrypoint===prefix+source.path&&skill.entrypoint.endsWith('/SKILL.md'),'entrypoint must retain its source path');
    binding({path:skill.entrypoint,sha256:skill.entrypointSha256},prefix);
    check(!entrypoints.has(skill.entrypoint),'duplicate entrypoint');entrypoints.add(skill.entrypoint);
    const stat=await lstat(join(root,skill.entrypoint));
    check(stat.isFile()&&Number.isSafeInteger(skill.bytes)&&skill.bytes===stat.size&&skill.estimatedTokens===Math.ceil(stat.size/4),'incorrect entrypoint size');
    check(Array.isArray(skill.resources),'missing resources');
    const seen=new Set([skill.entrypoint]);
    for(const row of skill.resources){binding(row,prefix);check(!seen.has(row.path),'duplicate declared resource');seen.add(row.path);}
    binding(source.license,prefix);check(typeof source.license.spdx==='string'&&source.license.spdx.trim(),'missing recorded license');
    sourceUrl(source.url,source,source.path);sourceUrl(source.license.url,source,source.license.path.slice(prefix.length));
    check(Array.isArray(source.notices),'missing notices inventory');
    for(const row of source.notices)binding(row,prefix);
    const requirements=skill.requirements;
    check(requirements&&Object.keys(requirements).every(key=>['tools','runtimes'].includes(key)),'invalid requirements');
    for(const key of ['tools','runtimes'])check(Array.isArray(requirements[key])&&requirements[key].every(value=>typeof value==='string'&&value.length>0)&&new Set(requirements[key]).size===requirements[key].length,'invalid '+key+' requirements');
  }
  return index;
}
