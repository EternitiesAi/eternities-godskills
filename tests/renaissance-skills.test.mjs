import test, {before} from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {inspectSkillFrontmatter} from '../product/lib/skill-frontmatter.mjs';
import {openWorkbench} from '../product/lib/workbench.mjs';
import {readReleaseFile} from '../product/lib/product.mjs';

const root = fileURLToPath(new URL('../product/', import.meta.url));
let board;
before(async () => { board = await openWorkbench(root); });

// Authored regression examples for discovery, separate from live execution
// and independent evaluations of how well a skill completes its task.
const requests = {
  "agent-skill-intake-and-update": "Can I trust this third-party agent skill update if SKILL.md stayed the same but its helper scripts changed?",
  "agent-context-budgeting": "My agent keeps running out of tokens before verification. How can I trim tool results and preserve the critical constraints?",
  "parallel-agent-integration": "Two coding agents worked in separate worktrees and both passed their own tests. How do we integrate and check them together?",
  "mcp-tool-contract-and-conformance": "Our MCP connector lists a tool but the client rejects its structured output. Test the server contract.",
  "tool-call-replay-and-recovery": "An agent lost the response after creating an export. How can it retry without duplicating the job?",
  "design-token-migration": "Replace our hard-coded palette with semantic theme variables across light and dark mode.",
  "figma-component-implementation": "Turn the selected Figma instance into an existing React component with the right variant props.",
  "responsive-visual-regression": "After a CSS update the Save button disappears at one tablet width. Compare screenshots and find the broken breakpoint.",
  "react-render-and-data-flow": "This React search screen sometimes shows results from the previous query and renders twice.",
  "multiformat-video-adaptation": "Make square and vertical versions of the same landscape product demo without clipping the graphics.",
  "caption-timing-and-readability": "The SRT subtitles drift after my edit. Resync them and fix awkward line breaks.",
  "research-source-reconciliation": "Two reports quote different numbers from the same announcement. Trace the claims and explain the disagreement."
};

test('specialists are discoverable by name and by a plain-language task', () => {
  for (const [id, query] of Object.entries(requests)) {
    assert.equal(board.search(id).results[0]?.id, id);
    assert.equal(board.search(query).results[0]?.id, id, query);
    const plan = board.plan({query, limit:1, budget:1400});
    assert.deepEqual(plan.skills.map(skill => skill.id), [id], query);
    assert.equal(plan.authority, 'none');
    assert.equal(plan.activation, 'none');
    const {content, skill} = board.inspect(id);
    assert.equal(board.render(plan), content);
    assert.equal(inspectSkillFrontmatter(content, id).name, id);
    assert.ok(skill.antiTriggers.length > 0);
    const excluded = board.plan({ids:[id], query:skill.antiTriggers[0]});
    assert.equal(excluded.skills.length, 0, id);
  }
});

test('specialists keep examples separate and link to exact upstream files', async () => {
  const urls = new Set(board.sources.sources.flatMap(source => source.skills.map(skill => skill.url)));
  for (const id of Object.keys(requests)) {
    const {content, skill, provenance} = board.inspect(id);
    assert.ok(['authored', 'instruction-reviewed'].includes(skill.maturity));
    assert.equal(skill.resources.length >= 1, true);
    assert.ok(content.includes('](references/methods.md)'), id);
    const path = 'skills/' + id + '/references/methods.md';
    assert.ok(skill.resources.some(file => file.path === path), id);
    const methods = String(await readReleaseFile(root, board.release, path));
    assert.match(methods, /^## /m, id);
    assert.ok(provenance.some(item => item.kind === 'authoring'), id);
    const inspiration = provenance.filter(item => item.kind === 'pattern-reference');
    assert.ok(inspiration.length >= 2, id);
    for (const item of inspiration) assert.ok(urls.has(item.source), item.source);
    const linked = board.sourceReport(id);
    assert.deepEqual(new Set(linked.sources.flatMap(source => source.skills.map(row => row.url))),
      new Set(inspiration.map(item => item.source)), id);
    for (const item of provenance.filter(item => item.kind === 'specification')) {
      assert.match(item.source, /^https:\/\/github\.com\/[^/]+\/[^/]+\/blob\/[a-f0-9]{40}\//u);
    }
  }
});

test('the source catalog preserves path and licensing distinctions across publishers', () => {
  const byRepo = new Map(board.sources.sources.map(source => [source.repository, source]));
  for (const source of byRepo.values()) {
    assert.deepEqual([...new Set(source.skills.map(skill => skill.category))].sort(),
      [...source.categories].sort(), source.repository);
    assert.ok(Date.parse(source.committedAt) <= Date.parse(source.checkedAt), source.repository);
    for (const skill of source.skills) {
      assert.ok(skill.license.notes.trim().length, skill.url);
      if (!skill.license.spdx) assert.equal(skill.license.redistribution, 'reference-only', skill.url);
      if (skill.license.redistribution === 'review') assert.ok(skill.license.url && skill.license.spdx, skill.url);
    }
  }
  // A directory basename is insufficient to look up the declared identity.
  const react = byRepo.get('vercel-labs/agent-skills').skills.find(skill => skill.name === 'vercel-react-best-practices');
  assert.equal(react.path, 'skills/react-best-practices/SKILL.md');
  const similarlyNamed = ['openai/plugins', 'cloudflare/skills'].map(repo =>
    byRepo.get(repo).skills.find(skill => skill.name === 'agents-sdk').url);
  assert.notEqual(...similarlyNamed);
  assert.equal(byRepo.get('anthropics/skills').license.spdx, null);
  assert.ok(byRepo.get('anthropics/skills').skills.every(skill => skill.license.path.endsWith('/LICENSE.txt')));
});

test('worked examples include a parsable tool contract and ordered caption cues', async () => {
  const example = async (id, language) => {
    const text = String(await readReleaseFile(root, board.release, 'skills/' + id + '/references/methods.md'));
    const snippet = text.split('```' + language + '\n')[1]?.split('\n```')[0];
    assert.ok(snippet, id);
    return snippet;
  };
  const tool = JSON.parse(await example('mcp-tool-contract-and-conformance', 'json'));
  assert.deepEqual(tool.inputSchema.required, ['exportId']);
  assert.deepEqual(tool.outputSchema.required, ['state']);
  assert.equal(tool.outputSchema.additionalProperties, false);
  assert.ok(tool.outputSchema.properties.state.enum.includes('running'));

  const captions = await example('caption-timing-and-readability', 'text');
  const [header, ...cues] = captions.split('\n\n');
  assert.equal(header, 'WEBVTT');
  assert.equal(cues.length, 2);
  let priorEnd = 0;
  for (const cue of cues) {
    const times = /^00:00:(\d{2}\.\d{3}) --> 00:00:(\d{2}\.\d{3})\n\S/.exec(cue);
    assert.ok(times, cue);
    assert.ok(Number(times[1]) >= priorEnd && Number(times[2]) > Number(times[1]));
    priorEnd = Number(times[2]);
  }
});
