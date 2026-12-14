import {validateRegistry} from './sources.mjs';

/** Compare remote GitHub identities with the shipped registry. Never import or execute content. */
export async function checkUpstreams(registry,{sourceId,deep=false,concurrency=3,timeoutMs=10000,maxRequests=50,fetchImpl=globalThis.fetch,checkedAt=new Date().toISOString()}={}) {
  validateRegistry(registry);
  if (!Number.isInteger(concurrency)||concurrency<1||concurrency>6) throw new Error('Concurrency must be 1..6.');
  if (!Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>30000) throw new Error('Timeout must be 1..30000 ms.');
  if (!Number.isFinite(Date.parse(checkedAt))) throw new Error('Invalid check timestamp.');
  if (typeof deep!=='boolean') throw new Error('deep must be a boolean.');
  if (!Number.isInteger(maxRequests)||maxRequests<1||maxRequests>50) throw new Error('Request limit must be 1..50.');
  const sources=registry.sources.filter(source=>sourceId===undefined||source.id===sourceId);
  if(!sources.length)throw new Error('Unknown source ID.');
  let requests=0;
  const get=async url=>{
    if(requests>=maxRequests)throw Object.assign(new Error(`Request budget of ${maxRequests} reached; choose a source for a focused check.`),{budget:true});
    requests++;
    const response=await fetchImpl(url,{method:'GET',headers:{Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','User-Agent':'Eternities-Godskills-upstream-check'},redirect:'error',signal:AbortSignal.timeout(timeoutMs)});
    if(!response.ok)throw Object.assign(new Error(`GitHub returned HTTP ${response.status}.`),{status:response.status});
    return response.json();
  };
  const results=new Array(sources.length);let cursor=0;
  await Promise.all(Array.from({length:Math.min(concurrency,sources.length)},async()=>{
    while(cursor<sources.length){
      const index=cursor++,source=sources[index];
      try{
        const commits=await get(`https://api.github.com/repos/${source.repository}/commits?per_page=1`);
        const head=commits[0];
        if(!head||!/^[a-f0-9]{40}$/.test(head.sha))throw new Error('GitHub did not return a commit identity.');
        const result={id:source.id,repository:source.repository,pinnedCommit:source.commit,headCommit:head.sha,status:head.sha===source.commit?'unchanged':'head-changed',committedAt:head.commit?.committer?.date??null,compareUrl:`${source.url}/compare/${source.commit}...${head.sha}`,skills:[]};
        if(deep){
          for(const skill of source.skills){
            try{
              const file=await get(`https://api.github.com/repos/${source.repository}/contents/${skill.path.split('/').map(encodeURIComponent).join('/')}?ref=${head.sha}`);
              if(file.type!=='file'||!/^[a-f0-9]{40}$/.test(file.sha))throw new Error('Selected path is no longer a regular GitHub file.');
              result.skills.push({id:skill.id,path:skill.path,pinnedBlob:skill.blobSha,headBlob:file.sha,status:file.sha===skill.blobSha?'unchanged':'changed'});
            }catch(error){result.skills.push({id:skill.id,path:skill.path,pinnedBlob:skill.blobSha,status:error.budget?'not-checked':error.status===404?'missing':'error',error:error.message});}
          }
        }
        results[index]=result;
      }catch(error){results[index]={id:source.id,repository:source.repository,pinnedCommit:source.commit,status:error.budget?'not-checked':'error',error:error.message};}
    }
  }));
  return {schema:'godskills-upstream-check-v1',checkedAt,registryCheckedAt:registry.checkedAt,scope:deep?'repository-head-and-selected-skill-blobs':'repository-head',sourceCount:results.length,requests,requestLimit:maxRequests,incompleteSources:results.filter(row=>row.status==='not-checked'||row.skills?.some(skill=>skill.status==='not-checked')).length,changedSources:results.filter(row=>row.status==='head-changed').length,errors:results.filter(row=>row.status==='error'||row.skills?.some(skill=>skill.status==='error')).length,changedSkills:deep?results.flatMap(row=>row.skills??[]).filter(row=>['changed','missing'].includes(row.status)).length:null,sources:results,guidance:'A moved repository head may not change a selected skill. A changed SKILL.md does not account for its references, scripts, notices or dependencies. Review the complete folder and applicable licenses before accepting an update. This command changed no product files. Checks are limited to 50 public API requests per run; not-checked entries remain unresolved.'};
}
