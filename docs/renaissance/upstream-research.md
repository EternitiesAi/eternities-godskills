# Where the new workflows came from

The [source registry](../../product/upstream/registry.json) records **96 selected skill files from 34 public GitHub repositories**. The snapshot closed at 03:01:57 UTC on 14 December 2026, the evening of 13 December in Chicago. It is a fixed comparison point. A new commit tomorrow will leave the shipped methods unchanged.

The 12 new Godskills procedures are original work. Each has an entrypoint for the immediate decision, a separate worked example and a provenance record linking to the exact upstream material that informed it. All 12 start at `authored`. Discovery checks exercise retrieval. Claims about better task outcomes would require a separate evaluation.

## Follow a task back to its evidence

Run these from the repository root. The first three commands work offline.

```sh
node product/bin/godskills.mjs search "The SRT subtitles drift after an edit" --format markdown
node product/bin/godskills.mjs sources caption-timing-and-readability --format markdown
node product/bin/godskills.mjs sources --query "React" --format markdown
```

For the subtitle example, compare [word timing and speaker metadata](https://github.com/elevenlabs/skills/blob/19f67eb4da5a6f66466f2f57baf01909d137241f/speech-to-text/SKILL.md) with [caption grouping in Remotion](https://github.com/remotion-dev/skills/blob/95b307d6c8b2de01548b5c8f8a1e396c18c83bbd/skills/remotion-captions/SKILL.md). The local [timing exercise](../../product/skills/caption-timing-and-readability/references/methods.md) adds a diagnostic that distinguishes a constant offset from a clock error or an edit. Fixing the wrong one can move previously correct captions out of sync.

| Task | Start here | Exercise |
| --- | --- | --- |
| Review a skill upgrade | [Skill intake](../../product/skills/agent-skill-intake-and-update/SKILL.md) | An unchanged entrypoint hides a helper that now uploads reports |
| Build a connector | [MCP contracts](../../product/skills/mcp-tool-contract-and-conformance/SKILL.md) | A status lookup must respect caller scope and the declared output |
| Finish inside a context limit | [Context budgeting](../../product/skills/agent-context-budgeting/SKILL.md) | A proposed build log exceeds the available input allowance |
| Combine parallel changes | [Agent integration](../../product/skills/parallel-agent-integration/SKILL.md) | Both parts pass in isolation but disagree on a status |
| Recover an uncertain write | [Tool replay](../../product/skills/tool-call-replay-and-recovery/SKILL.md) | An export was queued before its receipt arrived |
| Replace style literals | [Token migration](../../product/skills/design-token-migration/SKILL.md) | One light-theme color represents two different dark-theme roles |
| Implement a selected design | [Figma components](../../product/skills/figma-component-implementation/SKILL.md) | A clickable notification also has an independent dismiss action |
| Fix a vanished control | [Visual regression](../../product/skills/responsive-visual-regression/SKILL.md) | Save disappears at one container width |
| Diagnose a slow or stale view | [React data flow](../../product/skills/react-render-and-data-flow/SKILL.md) | Earlier results arrive after a newer query |
| Deliver multiple aspect ratios | [Video adaptation](../../product/skills/multiformat-video-adaptation/SKILL.md) | One vertical crop cannot preserve both the action and its result |
| Repair subtitle drift | [Caption timing](../../product/skills/caption-timing-and-readability/SKILL.md) | Two lines straddle a removed interval |
| Verify a disputed claim | [Research reconciliation](../../product/skills/research-source-reconciliation/SKILL.md) | A syndicated report repeats the only original announcement |

## How the snapshot was selected

Selection favored a concrete task, a publisher with relevant implementation experience, inspectable files, a distinct contribution and enough evidence to trace a revision. Vendor collections explain their own interfaces. Community collections contribute portable techniques. A repository’s popularity and the freshness of unrelated commits say little about a specific method’s effectiveness. This sample deliberately omits many overlapping copies, experimental folders, fixtures and tools tied to internal accounts.

Each entry has one primary category. The largest groups are engineering (25), design (18), audio and video (10), research (9) and automation (8). The other 26 span agent workflows, release engineering, business, data, marketing, models, security and writing. The list includes links to publishers’ original workflows, some of which require network access, installed tools or paid services. The `requires` field describes likely prerequisites for the named task. It is an editorial guide, separate from any runtime permission or exhaustive dependency list.

1. Read repository identity, archive state and the current default-branch commit from public GitHub metadata. Record the full commit and its committer timestamp. Review each immutable [Git tree](https://docs.github.com/en/rest/git/trees) for candidate entrypoints and nearby license files.
2. Select an actual workflow path. Fetch the candidate at the pinned revision and compare the GitHub file response’s blob identity with the object at that path in the tree. All 96 selected files matched. Check the frontmatter name independently of the directory name. Inspect relevant terms and notices at the same revision.
3. Write original task summaries and record evidence locations. Keep one source ID per repository and distinct paths per source. Keep the commit, checked date and commit date separate. The date applies to the repository head, which may be newer than the selected file’s last change.
4. Retain only source metadata in the registry. No upstream helper, hook, credential, binary or prompt body is installed or evaluated by opening a registry record. This was a source inspection. It did not run or certify external workflows.

### Why the exact path matters

- The [older OpenAI skill catalog](https://github.com/openai/skills/blob/49f948faa9258a0c61caceaf225e179651397431/README.md) points to [OpenAI Plugins](https://github.com/openai/plugins/blob/31d70cc1dabdeb08f4e12e9b2209de4d262e7f96/README.md). The current selections use that successor. The [OpenAI](https://github.com/openai/plugins/blob/31d70cc1dabdeb08f4e12e9b2209de4d262e7f96/plugins/openai-developers/skills/agents-sdk/SKILL.md) and [Cloudflare](https://github.com/cloudflare/skills/blob/a1a43d22585ad23bc4e51dc45dd70be030315939/skills/agents-sdk/SKILL.md) entries called `agents-sdk` address different runtimes.
- Vercel’s [React performance file](https://github.com/vercel-labs/agent-skills/blob/18e8440f8e9eebe072fe1617bf19af957e942a97/skills/react-best-practices/SKILL.md) sits in a shorter directory than its declared name. [Stitch](https://github.com/google-labs-code/stitch-skills/blob/953d8f86cb1d19517afc93350e376b56778ee73e/plugins/stitch-build/skills/react-components/SKILL.md) has plugin-scoped names. These are recorded as found. They are external identifiers, independent of the naming rules for native Godskills.
- [Expo](https://github.com/expo/skills/blob/6ec5639dbb9c75b2e5ee89ff7f0b2c1c0bae9f1f/plugins/expo/skills/expo-animation/SKILL.md) places workflows under a plugin. [ElevenLabs](https://github.com/elevenlabs/skills/blob/19f67eb4da5a6f66466f2f57baf01909d137241f/music/SKILL.md) uses a top-level directory per task. Searching only a root `skills/*` path misses both.
- The [Agent Skills format](https://github.com/agentskills/agentskills/blob/83021e2be457a9b6679148719c1f6074f0ad975e/docs/specification.mdx) governs file organization and progressive loading. The [beta MCP Skills extension](https://github.com/modelcontextprotocol/ext-skills/blob/c040fe23ec084fbb540390f994a50c8c75e72f7b/specification/beta/skills.mdx) describes a separate distribution mechanism. A server exposing ordinary tools and resources does not imply extension support. Consult the [versioned MCP protocol](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/f440e1ea5997b8d47a736435652f99ccb7b5eeed/docs/specification/2026-07-28/basic/index.mdx) and [tool definitions](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/f440e1ea5997b8d47a736435652f99ccb7b5eeed/docs/specification/2026-07-28/server/tools.mdx) when testing a host.

## Rights and update decisions

The snapshot marks 77 selected entries `review` and 19 `reference-only`. Both remain references. A review flag means an observed notice can guide a rights check. A reference-only flag highlights unresolved scope, missing text or special terms. Neither flag grants rights to redistribute code, media, branding or other assets.

| Example | Evidence and handling |
| --- | --- |
| Anthropic | [Skill-local license](https://github.com/anthropics/skills/blob/c82f95bc9d46711013adb11f692bcd915f559ce0/skills/frontend-design/LICENSE.txt). Check individual files because terms vary across the repository. |
| Figma | [README](https://github.com/figma/mcp-server-guide/blob/68e6bc05f47ab860cb320d422a264e9a119f7c81/README.md) directs users to Figma Developer Terms, including for the beta skills. |
| Vercel | [README](https://github.com/vercel-labs/agent-skills/blob/18e8440f8e9eebe072fe1617bf19af957e942a97/README.md) declares MIT. The snapshot did not identify a complete root license notice. |
| MCP TypeScript SDK | [Transition notice](https://github.com/modelcontextprotocol/typescript-sdk/blob/afbf9de8303246c7af7a60fa5baa5c85fe6e20db/LICENSE) distinguishes earlier contributions, new code and documentation. |
| Remotion | No root or selected local license file was identified for the chosen skill paths. Check software, content and asset terms separately. |

To compare a specific upstream with the saved snapshot, use the separate networked command.

```sh
node product/bin/check-upstreams.mjs --source anthropics-skills --deep
```

A repository-level check takes one GitHub request per source. Deep checks also examine each selected entrypoint. Comparing all 34 heads and 96 entrypoints individually would take 130 requests across one or more runs. If a run stops at its request budget, check the remaining sources separately. [GitHub’s unauthenticated allowance](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api) is shared by originating IP, so prefer targeted comparisons and treat rate limits as incomplete evidence.

A changed head merits inspection. An unchanged entrypoint can still reference a changed helper. Before accepting a revision, compare the complete package, review notices and permissions, and rerun the affected local examples. If the new revision changes which material informed a native method, update its provenance and account for any previous pinned references in version history. Follow [maintenance and release checks](MAINTENANCE.md) before publishing.
