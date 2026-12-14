# GODSKILLS

**The craft behind capable agents.**

Godskills turns a large library of practical methods into a small, useful working
set for the task in front of you. Explore it visually, compose a mission, export
the complete skills you need, or let an agent discover them through MCP.

The Renaissance edition combines **115 native skills**, **12 curated missions**,
and a **96-skill upstream directory from 34 GitHub repositories**. Native methods
cover engineering, design, research, games, media, business, learning, everyday
life and long-running work. Upstream records link to exact source revisions;
they are distinct from the bundled native skills.

## Open Godskills Studio

Clone the repository, then run with **Node.js 24+**:

```sh
git clone --branch feat/godskills-renaissance-20261213 https://github.com/EternitiesAi/eternities-godskills.git
cd eternities-godskills
node product/bin/godskills.mjs studio
```

Open **http://127.0.0.1:4321**. The Studio and portable runtime need no dependency
installation, API key, model subscription, or build step. They work offline.
On Windows, you can also double-click `product/Start-Godskills.cmd`.

![Godskills Studio with an ordered context selection](docs/renaissance/studio-desktop.png)

### A working library, ready to explore

- **Library:** Search real skill metadata, browse domains, inspect complete
  entrypoints and provenance, and follow relationships between methods.
- **Missions:** Start with an outcome—ship a product, build a playable world,
  produce a campaign, investigate an incident—and select useful phases.
- **Context composer:** Keep an ordered selection, see estimated entrypoint
  size, and export the actual chosen instructions. Skills that do not fit are
  reported rather than silently truncated.
- **Capability map:** Explore the structure of the native library and open a
  skill from its relationships.
- **Sources:** Explore 34 upstream repositories, selected skill paths, observed
  licenses and exact pinned revisions. Checking a source is different from
  qualifying its behavior or licensing its redistribution.

Studio reads a verified snapshot and binds only to the local computer. It does
not run the skills, execute source scripts, or edit your projects.

## Give an agent a better working set

```sh
# Find and read one method.
node product/bin/godskills.mjs search "preserve clients while changing our API" --limit 3
node product/bin/godskills.mjs inspect api-contract-design-and-evolution --format markdown

# Browse curated missions and compose a bounded selection.
node product/bin/godskills.mjs missions
node product/bin/godskills.mjs plan --mission ship-product --budget 6000
node product/bin/godskills.mjs plan "design a reliable MCP connector" --budget 4000 --format markdown

# Inspect the source snapshot and check a chosen upstream for changes.
node product/bin/godskills.mjs sources --query "design"
node product/bin/check-upstreams.mjs --source cloudflare-skills --deep

# Verify every file in the portable pack.
node product/bin/godskills.mjs validate
```

Search explains its matches. It is offline lexical retrieval, not a hosted
semantic model. Plans propose a working set; the agent still checks task fit.
Token estimates use UTF-8 entrypoint bytes divided by four. Provider tokenizers,
references, tool results and surrounding prompts consume additional context.

Markdown remains the baseline interface. Without Node, give an agent
[START-HERE.md](product/START-HERE.md), then let it read only the relevant skills
and references. There is no compulsory personality, slash command or companion
agent chain.

## Connect through MCP

Launch the stdio server with:

```sh
node product/bin/godskills.mjs mcp
```

It exposes five read-only tools: `godskills_search`, `godskills_inspect`,
`godskills_missions`, `godskills_plan` and `godskills_sources`, plus resource
reading and a task prompt. It supports **MCP 2026-07-28** request metadata and
**2025-11-25** initialization for compatible older clients. The process never
downloads upstream content or runs a skill.

See the [integration guide](product/INTEGRATIONS.md) for process configuration,
resource URIs, protocol behavior and the current limits. This edition includes a
stdio server; a hosted HTTP service is a separate deployment.

## Take exactly what you need

Create a deterministic bundle of selected local skill folders:

```sh
node product/bin/godskills.mjs bundle --mission design-to-code --budget 8000 --output /absolute/new/design-pack.zip
```

The complete portable pack also supports verified export, installation with
backups, and rollback. Installation can select particular IDs with `--skills`.
See [portable usage and installation](product/README.md).

## What is new in Renaissance

The existing 103 native methods are retained. Twelve new methods address:

| Area | New methods |
| --- | --- |
| Agent systems | Skill intake and updates; context budgeting; parallel-agent integration; tool-call replay and recovery |
| Connectors | MCP contracts, protocol negotiation and conformance |
| Design and frontend | Design-token migration; Figma component implementation; responsive visual regression; React rendering and data flow |
| Media | Multiformat video adaptation; caption timing and readability |
| Research | Source reconciliation with provenance and conflict handling |

New methods carry the **authored** maturity state until separately reviewed.
The existing **instruction-reviewed** status records an instruction review; it
does not imply measured performance improvement. Runtime tests verify software
behavior and integrity, not the general effectiveness of a method.

The source directory includes official and specialist work from Anthropic,
OpenAI Plugins, Figma, Cloudflare, Stripe, Supabase, Vercel, Remotion and selected
independent maintainers. Original Godskills methods and source metadata are
bundled; referenced third-party skill bodies are not silently redistributed.
Exact scope and evidence are in the [source research](docs/renaissance/upstream-research.md).

## Keep it current

`check-upstreams.mjs` compares a pinned repository revision with its current
default-branch head. `--deep` also compares the selected `SKILL.md` blobs. It
reports changes without editing the registry, importing files, or installing
anything. References, scripts, dependencies and license changes still need a
complete folder review before accepting a new revision.

This is an on-demand maintenance command. No background scheduler is enabled.
See [maintenance](docs/renaissance/MAINTENANCE.md) for the update and release loop.

## Development

The portable product lives under `product/`. The older root `skills/`, runtime,
source quarry and historical receipts remain available for pinned consumers.
They are research and compatibility material, not a second recommended pack.

```sh
npm ci --ignore-scripts
node scripts/test-product.mjs
```

The product test command exercises the current portable surface. The full
historical suite remains `npm test`; some legacy checks require the original
Windows workspace and source warehouse. See the [release notes](docs/renaissance/RELEASE.md)
for actual validation results and limits, and the [product vision](docs/renaissance/VISION.md)
for implemented features and the next development stages.

Source provenance remains attached in each `skill.json`. A public repository or
an observed license label does not grant blanket rights over every referenced
asset. Preserve applicable notices when reusing third-party material.
