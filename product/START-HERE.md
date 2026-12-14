# Use Godskills for the task

Godskills contains 115 native methods and 328 complete curated source skills.
Read the [agent library guide](AGENT-LIBRARY.md) for the whole package,
host profiles, exact-version loading, and private workflow learning.

With Node.js 24+, start here:

```sh
node bin/godskills.mjs library --limit 20
node bin/godskills.mjs resolve "the actual task" --budget 6000
node bin/godskills.mjs load EXACT_SKILL_ID --version EXACT_VERSION
```

The MCP equivalents are `godskills_library`, `godskills_resolve`,
`godskills_read`, and `godskills_context`. Supply real capabilities through the
host profile. Open complete instructions only after checking the match, then
load useful supporting files by their declared paths. A small working set is
the default. `--need none` intentionally selects no method.

Without Node, use `library/index.json` to locate source entrypoints and follow
their relative references. The native Markdown directory below is also usable.
Keep a source folder's license and notices when copying it.

## Native library navigation

For a visual starting point, run `node bin/godskills.mjs studio` and open
`http://127.0.0.1:4321`. To discover Godskills from an agent, use the local MCP
process in [the integration guide](INTEGRATIONS.md). Both use this same pack.

Godskills is a portable capability library, not a mandatory personality or a
reason to turn every request into a project. For a simple task, ordinary agent
competence may be enough. Otherwise pick the smallest method that helps.

## Find your area

These are navigation links, not a required reading list. Open one relevant
section of the [full directory](INDEX.md), then its selected `SKILL.md`:

| Work | Directory sections |
| --- | --- |
| Build, debug, integrate and ship | [Engineering](INDEX.md#engineering), [automation](INDEX.md#automation), [release](INDEX.md#release), [security](INDEX.md#security) |
| Run and improve a business | [Business](INDEX.md#business), [finance](INDEX.md#finance), [marketing](INDEX.md#marketing), [legal](INDEX.md#legal) |
| Make experiences and communicate | [Design](INDEX.md#design), [games](INDEX.md#games), [audio and video](INDEX.md#audio), [writing](INDEX.md#writing), [social](INDEX.md#social) |
| Investigate, analyze and teach | [Research](INDEX.md#research), [science](INDEX.md#science), [data](INDEX.md#data), [models](INDEX.md#models), [education](INDEX.md#education), [agriculture](INDEX.md#agriculture) |
| Everyday life | [Personal](INDEX.md#personal) (planning, routines, trips, job applications, choosing what to buy), plus everyday methods filed under [writing](INDEX.md#writing), [social](INDEX.md#social), [finance](INDEX.md#finance), [education](INDEX.md#education) and [design](INDEX.md#design) |
| Retain context and finish work | [Memory](INDEX.md#memory), [agent workflows](INDEX.md#agent-workflows) |

Categories are primary filing locations, not strict capability boundaries.
Some tasks cross them. Search or follow a relevant relation when a different
method is needed; do not load a whole domain or all related skills by default.

## Optional command-line path

From this folder, with Node.js 24+ and no dependencies or API:

```text
node bin/godskills.mjs browse
node bin/godskills.mjs browse --category business
node bin/godskills.mjs search "compare suppliers before a contract renewal" --limit 3
node bin/godskills.mjs inspect vendor-evaluation-and-exit-planning
node bin/godskills.mjs missions
node bin/godskills.mjs plan --mission ship-product --budget 6000
```

Use `browse` for a broad area and `search` for the actual operation and artifact,
such as comparing suppliers before renewal. A one-word search is topic navigation;
its candidates can overlap. Search ranks lexical evidence, not confidence or
permission. If a result misses the task, try a more specific capability question,
browse its category, or inspect a known exact ID. An empty shortlist does not
prove that no useful method exists.

`browse` lists domains and counts; a category returns five skill summaries and
exclusions at a time. If `nextOffset` is a number, repeat the category command
with `--offset` set to that number. `--limit 1..20` changes the page size.
`inspect` returns one complete entrypoint and pointers to its
optional references, not their bodies. Validation reads pack files for integrity;
only the selected content is returned to the agent.
Without Node, the Markdown links above are sufficient.

For multi-phase work, a mission supplies a suggested sequence. `plan` returns
complete chosen entrypoints within an estimated entrypoint-token budget and
names any deferred skills. Select and adapt the useful phases. A mission does
not require that every task use every phase.

When the host already knows that ordinary competence is enough, it can pass
`--need none` to either `search` or `route`; both return an empty shortlist.
For example, `node bin/godskills.mjs search "Say thanks to the data team" --need none`
does not manufacture an analytics workflow. The default `unknown` returns
candidates for review, and `--need specialist` still requires checking task fit.

## Apply selectively

Read the complete selected entrypoint. Check its use/no-use conditions against
the actual request. Open only the references needed for the next decision.
Use the host's native tools and skills where they supply execution details.
Neither a search hit nor an inspected method grants permission or activates work.

Related skills can help with a later phase; they are not dependency chains.
See [composition examples](RECIPES.md) if the task really spans several phases.
For installation, export and evidence limits, read the [product guide](README.md).
