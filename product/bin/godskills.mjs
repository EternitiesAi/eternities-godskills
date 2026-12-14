#!/usr/bin/env node
import {fileURLToPath} from 'node:url';
import {buildProduct, verifyProduct, readReleaseFile, routeTask, installProduct, rollbackInstall} from '../lib/product.mjs';
import {exportProduct, bundleProduct} from '../lib/archive.mjs';
import {browseCatalog} from '../lib/navigation.mjs';
import {openWorkbench} from '../lib/workbench.mjs';
import {AGENT_COMMANDS,runAgentCommand,readHostOptions} from '../lib/agent-cli.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const help = `Godskills   ·   Portable methods for agents   ·   Node.js 24+

  node bin/godskills.mjs COMMAND [options]

Discover
  browse    [--category NAME [--limit 1..20] [--offset N]]
  search    "task" [--category NAME] [--task TYPE] [--limit 1..20] [--need MODE]
  inspect   SKILL_ID
  sources   [SOURCE_ID | SKILL_ID] [--query TEXT] [--as-of YYYY-MM-DD] [--max-age DAYS]
  missions

Agent library (native, bundled upstream and approved private methods)
  library   [--category NAME] [--limit 1..100] [--offset N]
  resolve   ["task"] [--skills ID,ID] [--budget 6000] [--limit 1..20]
  load      SKILL_ID [--version SHA256] [--resource EXACT_PATH] [--budget N]
  context   <same options as resolve>   Return selected complete instructions
  These commands accept --profile ABS_JSON and --state-dir PRIVATE_ABS_DIR.
  resolve/context also accept --exclude ID,ID, --category, --task and --need.

Private workflow learning (requires --profile and --state-dir)
  learn     record|correct|forget --input ABS_JSON
  learn     history
  forge     prepare|draft|review|load|forget --input ABS_JSON
  forge     list
  Generation is performed by the consuming agent; prepare supplies the recipe,
  draft preserves exact SKILL.md bytes, and review is a separate host decision.

Compose
  plan      ["task"] [--mission ID | --skills ID,ID] [--budget 6000] [--limit 1..20]
  bundle    <same plan options> --output NEW_ABSOLUTE_ZIP_PATH

  Discover commands and plan accept --format json (default) or --format markdown.
  A Markdown plan returns complete SKILL.md bodies only. JSON lists exclusions,
  deferred entries and estimates using four UTF-8 bytes per token.
  Plans also accept --need none|specialist|unknown and --category or --task.

Integrate
  studio    [--port 4321]   Local, read-only Studio
  mcp       [--profile ABS_JSON] [--state-dir PRIVATE_ABS_DIR] Read-only stdio
  route     "task" [--limit 1..20] [--need none|specialist|unknown]
            [--input-scope supplied-only|sufficient|missing-input|open|unknown]
            [--connected-purpose none|inventory|fill-missing|named-run|unknown]
            [--discovery prohibited|not-prohibited|unknown]

Manage
  validate
  build                     Regenerate the pack manifest after local authoring
  export    --output NEW_ABSOLUTE_ZIP_PATH
  install   --skills-dir ABS --runtime-dir ABS --backup-dir NEW_ABS [--skills ID,ID]
  rollback  --receipt ABS

Try
  node bin/godskills.mjs plan --mission ship-product --budget 6000
  node bin/godskills.mjs search "design a landing page" --format markdown

No command above fetches third-party code. To compare pinned metadata online,
run node bin/check-upstreams.mjs --help for the separate GitHub checker.
`;

function options(args, allowed) {
  const parsed = {};
  for (let n = 0; n < args.length; n += 2) {
    const key = args[n], value = args[n + 1];
    if (!allowed.includes(key) || !value || value.startsWith('--') || Object.hasOwn(parsed, key)) {
      throw new Error('Invalid or duplicate option: ' + key);
    }
    parsed[key] = value;
  }
  if (parsed['--format'] && !['json', 'markdown'].includes(parsed['--format'])) {
    throw new Error('Use --format json or --format markdown');
  }
  return parsed;
}

function integer(value) {
  if (value === undefined) return undefined;
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value))) throw new Error('Expected an unsigned integer');
  return Number(value);
}

function display(opts, data, markdown) {
  return opts['--format'] === 'markdown' ? markdown() : data;
}

function describeSources(report) {
  const lines = ['# Sources', '', report.guidance, '',
    report.sourceCount + ' repositories · ' + report.skillCount + ' external methods · ' +
    report.reviewDue + ' due for review as of ' + report.asOf, ''];
  if (report.skillId) {
    lines.push('## Local provenance · ' + report.skillId, '');
    for (const entry of report.provenance) lines.push('- **' + entry.kind + '** — ' + entry.source, '  ' + entry.note);
    lines.push('');
  }
  for (const source of report.sources) {
    lines.push('## ' + source.repository + ' · ' + source.id, '', source.summary, '',
      'Checked ' + source.checkedAt + ' · ' + source.freshness + ' · ' + source.commit, '');
    for (const skill of source.skills) {
      lines.push('- [' + skill.name + '](' + skill.url + ') · ' + (skill.license.spdx ?? 'license unknown') +
        ' · ' + skill.license.redistribution + ' — ' + skill.summary);
    }
    lines.push('');
  }
  return lines.join('\n');
}

async function main([command, ...args]) {
  if ([undefined, 'help', '-h', '--help'].includes(command) && !args.length) return help;
  if (AGENT_COMMANDS.has(command)) return runAgentCommand(root,command,args);
  if (command === 'build' && !args.length) return buildProduct(root);
  if (command === 'validate' && !args.length) {
    const release = await verifyProduct(root);
    const {releaseId,skillCount}=release;
    const librarySkillCount=Object.hasOwn(release.files,'library/index.json')?JSON.parse(await readReleaseFile(root,release,'library/index.json')).skills.length:0;
    return {status: 'verified-content', releaseId, skillCount, librarySkillCount, totalMethods:skillCount+librarySkillCount};
  }
  if (command === 'studio') {
    const opts = options(args, ['--port']);
    const {startStudio} = await import('../lib/server.mjs');
    const studio = await startStudio({root, port: integer(opts['--port'])});
    process.stderr.write('Godskills Studio   ' + studio.url + '\n');
    return;
  }
  if (command === 'mcp') {
    const opts = options(args,['--profile','--state-dir']);
    const {serveMcp} = await import('../lib/mcp.mjs');
    await serveMcp({root,...await readHostOptions(opts)});
    return;
  }
  if (command === 'browse') {
    const opts = options(args, ['--category', '--limit', '--offset', '--format']);
    const board = await openWorkbench(root);
    const result = browseCatalog(board.catalog, {
      category: opts['--category'], limit: integer(opts['--limit']), offset: integer(opts['--offset']),
    });
    return display(opts, result, () => {
      const rows = result.categories?.map(row => '- ' + row.category + ' · ' + row.skillCount)
        ?? result.skills.map(row => '- **' + row.id + '** — ' + row.summary);
      if (result.nextOffset != null) rows.push('', 'Next page with --offset ' + result.nextOffset);
      return ['# ' + (result.category ?? 'Categories') + ' · ' + result.skillCount + ' skills', '', ...rows, ''].join('\n');
    });
  }
  if (command === 'inspect') {
    const id = args.shift(), opts = options(args, ['--format']);
    const result = (await openWorkbench(root)).inspect(id);
    return display(opts, result, () => result.content);
  }
  if (command === 'missions') {
    const opts = options(args, ['--format']);
    const {releaseId, missions} = await openWorkbench(root);
    return display(opts, {releaseId, authority: 'none', activation: 'none', missions}, () => missions.map(mission =>
      ['## ' + mission.title + ' · ' + mission.id, '', mission.description,
        'Estimate of ' + mission.estimatedTokens + ' tokens', '',
        ...mission.steps.map(({phase, id, reason}) => '- **' + phase + '** · ' + id + ' — ' + reason), ''].join('\n')
    ).join('\n'));
  }
  if (command === 'sources') {
    const id = args.length && !args[0].startsWith('--') ? args.shift() : undefined;
    const opts = options(args, ['--query', '--format', '--as-of', '--max-age']);
    const result = (await openWorkbench(root)).sourceReport(id, {
      query: opts['--query'], asOf: opts['--as-of'], maxAgeDays: integer(opts['--max-age']),
    });
    return display(opts, result, () => describeSources(result));
  }
  if (command === 'search') {
    const query = args.shift(), opts = options(args, ['--limit', '--category', '--task', '--need', '--format']);
    const result = (await openWorkbench(root)).search(query, {
      limit: integer(opts['--limit']), category: opts['--category'], taskType: opts['--task'], need: opts['--need'],
    });
    return display(opts, result, () => result.results.length ? result.results.map(row =>
      ['## ' + row.title + ' · ' + row.id, '', row.summary, '',
        'Estimate of ' + row.estimatedTokens + ' tokens · ' + row.maturity,
        ...row.reasons.map(reason => '- ' + reason), '',
        'Check exclusions — ' + row.antiTriggers.join(' · '), ''].join('\n')
    ).join('\n') : (result.abstentionReason ?? 'No matching skills') + '\n');
  }
  if (command === 'route') {
    const query = args.shift();
    const opts = options(args, ['--limit', '--input-scope', '--connected-purpose', '--discovery', '--need']);
    const board = await openWorkbench(root);
    return routeTask(board.catalog, query, {
      need: opts['--need'] ?? 'unknown',
      inputScope: opts['--input-scope'] ?? 'unknown',
      connectedPurpose: opts['--connected-purpose'] ?? 'unknown',
      discovery: opts['--discovery'] ?? 'unknown',
    }, {limit: integer(opts['--limit']), ranking: 'context'});
  }
  if (command === 'plan' || command === 'bundle') {
    const query = args.length && !args[0].startsWith('--') ? args.shift() : undefined;
    const opts = options(args, ['--limit', '--category', '--task', '--need', '--budget', '--mission', '--skills',
      command === 'bundle' ? '--output' : '--format']);
    const input = {
      query, ids: opts['--skills']?.split(','), mission: opts['--mission'], budget: integer(opts['--budget']),
      limit: integer(opts['--limit']), category: opts['--category'], taskType: opts['--task'], need: opts['--need'],
    };
    if (command === 'bundle') return bundleProduct(root, opts['--output'], input);
    const board = await openWorkbench(root);
    const plan = board.plan(input);
    return display(opts, plan, () => {
      if (!plan.skills.length) process.stderr.write('No methods included — ' + plan.selection.basis + '\n');
      for (const entry of plan.deferred) process.stderr.write('Deferred ' + entry.id + ' — ' + entry.reason + '\n');
      return board.render(plan);
    });
  }
  if (command === 'export') {
    const opts = options(args, ['--output']);
    return exportProduct(root, opts['--output']);
  }
  if (command === 'install') {
    const opts = options(args, ['--skills-dir', '--runtime-dir', '--backup-dir', '--skills']);
    return installProduct(root, {
      skillsDir: opts['--skills-dir'], runtimeDir: opts['--runtime-dir'], backupDir: opts['--backup-dir'],
      ids: opts['--skills']?.split(','),
    });
  }
  if (command === 'rollback') {
    const opts = options(args, ['--receipt']);
    if (!opts['--receipt']) throw new Error('Missing --receipt');
    return rollbackInstall(opts['--receipt']);
  }
  throw new Error('Unknown command or invalid arguments. Run godskills.mjs --help for usage.');
}

try {
  const result = await main(process.argv.slice(2));
  if (result !== undefined) process.stdout.write(typeof result === 'string' ? result : JSON.stringify(result, null, 2) + '\n');
} catch (error) {
  process.stderr.write(JSON.stringify({error: error.message}) + '\n');
  process.exitCode = 1;
}
