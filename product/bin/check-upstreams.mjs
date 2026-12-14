#!/usr/bin/env node
import {fileURLToPath} from 'node:url';
import {openWorkbench} from '../lib/workbench.mjs';
import {checkUpstreams} from '../lib/upstream-check.mjs';

try{
  const args=process.argv.slice(2);let sourceId,deep=false;
  if(args.length===1&&args[0]==='--help'){
    process.stdout.write('Usage: node bin/check-upstreams.mjs [--source SOURCE_ID] [--deep]\nRead-only GitHub identity check, at most 50 public API requests per run. Use --source with --deep for focused entrypoint comparisons. Unchecked entries and network errors produce a nonzero exit. No credentials, import, installation, execution or background scheduler.\n');
  }else{
    for(let i=0;i<args.length;i++){
      if(args[i]==='--deep'&&!deep)deep=true;
      else if(args[i]==='--source'&&sourceId===undefined&&args[i+1]&&!args[i+1].startsWith('--'))sourceId=args[++i];
      else throw new Error('Unknown or duplicate option. Use --help.');
    }
    const board=await openWorkbench(fileURLToPath(new URL('../',import.meta.url)));
    if(!board.sources)throw new Error('This product has no upstream registry.');
    const report=await checkUpstreams(board.sources,{sourceId,deep});
    process.stdout.write(JSON.stringify(report,null,2)+'\n');
    if(report.errors||report.incompleteSources)process.exitCode=1;
  }
}catch(error){process.stderr.write(JSON.stringify({error:error.message})+'\n');process.exitCode=1;}
