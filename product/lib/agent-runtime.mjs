import {openSkillEngine} from './skill-engine.mjs';
import {openSkillForge} from './skill-forge.mjs';
import {normalizeSkillProfile} from './skill-memory.mjs';

// Construct per authenticated host scope. Reopen for a new turn or request so
// revoked private methods are not retained in a long-lived serving snapshot.
export async function openAgentRuntime(root,{profile={},stateDir,expectedReleaseId,release,catalog}={}) {
  profile=normalizeSkillProfile(structuredClone(profile));
  const options={profile,...(expectedReleaseId!==undefined?{expectedReleaseId}:{}),...(release?{release}:{}),...(catalog?{catalog}:{})};
  let forge;
  if(stateDir!==undefined){
    forge=await openSkillForge({root,stateDir,profile});
    options.memoryDir=stateDir;options.privateSkills=await forge.privateSkills();
  }
  const engine=await openSkillEngine(root,options);
  if(forge)forge=await openSkillForge({root,stateDir,profile,engine});
  return {engine,forge};
}
