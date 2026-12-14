#!/usr/bin/env node
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';

// Portable product checks, independent of historical Windows source warehouses.
// The original full repository command remains available as npm test.
const patterns=[
  'tests/product-*.test.mjs',
  'tests/renaissance-*.test.mjs',
  'tests/agent-skill-*.test.mjs',
  'tests/skill-library*.test.mjs',
  'tests/universal-product.test.mjs',
  'tests/cohesive-*.test.mjs',
  'tests/usefulness-*.test.mjs',
  'tests/lunari-everyday-profile.test.mjs',
  'tests/conditional-method-regression.test.mjs',
  'product/**/*.test.mjs',
];
const child=spawn(process.execPath,['--test',...patterns],{cwd:fileURLToPath(new URL('../',import.meta.url)),stdio:'inherit'});
child.on('error',error=>{process.stderr.write(error.message+'\n');process.exitCode=1;});
child.on('exit',(code,signal)=>{process.exitCode=signal?1:code??1;});
