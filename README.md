# GODSKILLS

**A complete skill package for capable agents.**

Godskills brings curated `SKILL.md` instructions, their useful references and
helpers, deterministic selection, and private workflow learning into one portable
package. An agent searches metadata, reads the few methods it needs, and retrieves
supporting files only when the task calls for them.

The current package contains **443 methods: 115 native Godskills and 328 curated
upstream skills from 40 repositories**, spanning **22 categories**. The upstream
intake examined **4,742 skill paths across 60 pinned repositories**. The shipped
source packages include **1,109 reference/data files, 59 inert code files, and 67
license/notice files**. These are actual local packages, available offline.

Start with the [agent guide](product/AGENT-LIBRARY.md),
[source curation record](docs/agent-library/source-curation.md), or
[selection and learning design](docs/agent-library/selection-and-learning.md).

## Give an agent the whole package

Clone this development branch and use **Node.js 24+**:

```sh
git clone --branch feat/godskills-renaissance-20261213 https://github.com/EternitiesAi/eternities-godskills.git
cd eternities-godskills
node product/bin/godskills.mjs validate
node product/bin/godskills.mjs library --limit 20
node product/bin/godskills.mjs resolve "design a backward-compatible public API" --budget 6000
node product/bin/godskills.mjs context "design a backward-compatible public API" --format markdown
```

The runtime has no dependency installation, API key or hosted search service.
Plain Markdown remains usable without Node. The full export contains the runtime,
all native and bundled source methods, declared supporting files and notices:

```sh
node product/bin/godskills.mjs export --output /absolute/new/godskills.zip
```

## What an agent actually does

1. **Discover.** Browse metadata or resolve the actual task. The entire source
   library stays on disk; it is not placed in the model's prompt.
2. **Select.** Check declared tools, runtimes, exclusions, available context and
   the host's profile before choosing a method. A missing capability is explicit.
3. **Read.** Load the exact version of a complete `SKILL.md`; follow its declared
   references when useful. Hashes are checked at read time.
4. **Apply.** The agent carries out the procedure with its own tools and existing
   permissions. Godskills does not execute arbitrary imported code.
5. **Learn.** An authenticated host can retain scoped observations and a private
   procedure. Repeated use is recorded separately from reported helpfulness.

Selection is deterministic for the same release, profile, task and observations.
That property does not make model reasoning deterministic or establish that a
method improves every task. Search currently uses offline lexical evidence and
bounded preferences. Exact IDs and category browsing remain available.

## Built from substantial upstream work

The shipped skills include work from Anthropic, OpenAI, Vercel, Google,
Microsoft, Cloudflare, Supabase, Stripe, Netlify, Hugging Face, ElevenLabs,
Firecrawl, Expo, Android, Obra Superpowers and specialist maintainers.

| Area | Examples in the package |
| --- | --- |
| Software and agents | API design, debugging, test design, agent workflows, browser testing, MCP, CI/CD |
| Design and experiences | Interface design, accessibility, mobile patterns, Three.js, Godot, Unity, creative direction |
| Research and data | Literature work, notebooks, statistical methods, data engineering, visual analysis |
| Documents and media | PDF processing, spreadsheet construction, presentation generation, voice and audio workflows |
| Business and communication | Product management, marketing, sales, finance, writing, customer support |
| Personal work | Planning, knowledge organization, learning, continuity and recurring procedures |

Every imported method records its source commit, original path, blob identity,
license evidence, resource hashes, prerequisites, use conditions, exclusions and
an output check. Refinements to source files are disclosed; original provenance
is retained. Sixty source repositories were examined, not the entire internet.
The inventory records why other candidates were held. Imported helper code was
statically screened and packaged as inert text; it has not been execution-qualified.

## Personalization and skill creation

A host profile supplies its user/agent/project scope, actual tools and runtimes,
preferences and context ceiling. Private observations are kept outside the
immutable shared package. Changing model, host or profile version changes the
applicable evidence identity. One user's private learning cannot affect another's
selection.

The private forge supports a Hermes-inspired procedure loop:

```text
completed workflow → find existing methods → prepare a grounded recipe
→ agent authors SKILL.md and useful resources → preserve a draft
→ host reviews an exact version → reuse when relevant → correct or forget
```

The consuming agent provides generation. There is no hidden model service or
fabricated API capability. A draft is not selectable until its exact version is
accepted by the host. Acceptance records a review, not measured efficacy. New
versions require review, and private methods can be revoked or removed.

See [the full profile, CLI and JavaScript guide](product/AGENT-LIBRARY.md).
The [Raven integration record](docs/agent-library/raven-integration.md) describes
the corresponding Lunari backend work and its deployment status.

## Connect through MCP

```sh
node product/bin/godskills.mjs mcp
# Optional host-owned scope, capabilities and private state:
node product/bin/godskills.mjs mcp --profile /absolute/agent.json --state-dir /absolute/private-state
```

Four unified tools cover the complete package: `godskills_library`,
`godskills_resolve`, `godskills_read` and `godskills_context`. Five legacy tools
remain for the native catalog, missions and the earlier source reference
registry. All nine MCP tools are read-only. Private writes and reviews belong
to authenticated host APIs or explicit CLI operations.

See [integration configuration](product/INTEGRATIONS.md).

## Explore the package

```sh
node product/bin/godskills.mjs studio
```

Open **http://127.0.0.1:4321**. Studio provides a native library, bundled source
packages, curated missions, a context tray and source records. The UI is an
inspector for the skill package; agents use the same files through the CLI,
JavaScript API or MCP. Windows also includes `product/Start-Godskills.cmd`.

![Godskills Studio with an ordered context selection](docs/renaissance/studio-desktop.png)

The earlier Renaissance work retained 103 native methods and added twelve native
methods, twelve missions, the portable runtime and Studio. Its 96-entry source
registry remains a historical reference directory; the new 328-skill library
contains the source bodies and supporting files described above.

## Maintain and verify

The intake manifest at `product/library/inventory.json` records pinned sources,
selection decisions and modifications. `scripts/sync-skill-library.py` rebuilds
or checks the reviewed source intake without executing imported helpers. New
upstream revisions require another intake review and a rebuilt release; the
runtime never updates itself from mutable GitHub HEAD.

`check-upstreams.mjs` remains available for the earlier reference registry.
[Maintenance](docs/renaissance/MAINTENANCE.md) describes that separate checker.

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
Windows workspace and source warehouse. See the [current release record](docs/agent-library/RELEASE.md)
for actual validation results and limits, and the [selection and learning design](docs/agent-library/selection-and-learning.md)
for the implemented contracts. The earlier [Renaissance vision](docs/renaissance/VISION.md) remains historical design context.

Source provenance remains attached in each `skill.json`. A public repository or
an observed license label does not grant blanket rights over every referenced
asset. Preserve applicable notices when reusing third-party material.
