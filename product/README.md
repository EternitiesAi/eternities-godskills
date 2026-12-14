# Eternities Godskills

A portable library of practical methods for AI agents: engineering, research,
design, science, games, writing, operations, marketing, audio, and more.

## Renaissance: explore, compose and connect

This edition includes 115 native skills, 12 curated missions, and a pinned
directory of 96 selected upstream skills from 34 repositories. The directory
contains metadata and source links; those upstream bodies are not installed.

Run `node bin/godskills.mjs studio` and open `http://127.0.0.1:4321` for the local
Studio. Search the library, inspect entrypoints and provenance, explore the
capability map, choose mission phases, and export a context selection. Windows
users can also open `Start-Godskills.cmd`. The Studio needs Node 24+ and no build
step, dependency installation, account, API key or network connection.

```text
node bin/godskills.mjs missions
node bin/godskills.mjs plan --mission ship-product --budget 6000
node bin/godskills.mjs plan "repair a duplicate payment after a timeout" --format markdown
node bin/godskills.mjs inspect tool-call-replay-and-recovery --format markdown
node bin/godskills.mjs bundle --mission design-to-code --budget 8000 --output <new-absolute-zip-path>
node bin/godskills.mjs sources --query "design"
node bin/godskills.mjs mcp
```

A plan selects complete entrypoints, preserves requested ordering, and reports
items deferred by its budget, filters or limit. Its token estimate is UTF-8 bytes
divided by four, rounded up per entrypoint; references and host context are extra.
Selection is a proposal to check, not authorization to run tools. A bundle keeps
the full selected skill directories, references, plan and usage guide.

The [integration guide](INTEGRATIONS.md) documents the MCP tools, resource reads,
both supported protocol revisions, and the local Studio API.

To check a source online without changing any local product file, run:

```text
node bin/check-upstreams.mjs --source cloudflare-skills --deep
```

The command reads GitHub identity metadata. It does not install source material.
`sources` reports the shipped observation snapshot; it does not fetch updates.

## Start here

1. Start with [the short capability map](START-HERE.md), browse one domain, or search for the current task. The [full skill directory](INDEX.md) and [selected smaller-method directory](METHODS.v1.md) are available when needed; do not load the whole catalog by default.
2. Decide whether a skill adds value to the actual action; ordinary competence
   is the right route for simple requests. Pick the smallest useful skill, not
   one triggered merely by domain vocabulary or a slash command.
3. Read its `skills/<id>/SKILL.md`. Open only the references needed for that task.
4. Apply the method within the user's request and the host's permissions. Related
   skills are suggestions, not mandatory dependency chains.

Use the skill to supply the missing method, not to replace capable judgment.
For a small task, apply the relevant decision or check directly; do not manufacture
a plan, ledger, reviewer chain or checkpoint report. For consequential work, expand
only the parts needed to manage its actual uncertainty and effects. Keep a
specialist's non-obvious failure checks even when its surrounding process can be
shortened. Read another skill only when the next decision needs a different method;
handoffs need the result, unresolved issue and relevant artifacts, not the full
conversation. [Composition examples](RECIPES.md) show these boundaries in practice.

Markdown is the product's baseline interface. It requires no API, vector database,
network connection, installation script, special computer layout, or AI provider.
Copy this entire folder anywhere, including a blank workspace. A coding agent can
read it immediately. The skills are equally usable outside Codex and Godagents.

Without Node, give the agent this folder and ask it to use `START-HERE.md`. To expose
skills through a host's native loader, copy the desired directories from `skills/`
to that host's documented skill location, retaining their references. Preserve
any existing versions first. The automated installer below is an optional safer
way to make and verify those backups.

## Optional offline tools

For concrete applications, [three runnable method examples](examples/README.md)
cover shared-capacity diagnosis, onboarding cohort measurement and interrupted
animation state. They are optional, dependency-free illustrations with tests;
ordinary Markdown skill use does not require running them.

With Node.js 24 or newer, no dependency installation is needed:

```text
node bin/godskills.mjs validate
node bin/godskills.mjs browse
node bin/godskills.mjs browse --category engineering
node bin/godskills.mjs inspect api-contract-design-and-evolution
node bin/godskills.mjs search "test audio DSP discontinuities" --limit 3
node bin/godskills.mjs search "release readiness" --task verify
node bin/godskills.mjs search "Say hello to the robotics team" --need none
node bin/godskills.mjs route "Analyze the supplied report only; do not discover connected data" --input-scope supplied-only --connected-purpose none --discovery prohibited
```

Search returns a few candidates with match reasons, not a selection or permission
to act. It uses weighted terms and bounded lexical profiles, not a general semantic
classifier. Scores are not confidence values and need not descend across request
priority tiers. Read the complete selected entrypoint and check the actual task.

`browse` lists compact category counts, or one category's skill summaries and
exclusions in pages of five. Follow `nextOffset` with `--offset N`; use
`--limit 1..20` for a different category-page size. `inspect ID` returns the exact complete entrypoint with optional
reference pointers. It does not return those reference bodies or automatically
include related skills. Integrity validation still reads files throughout the
pack; selective output is a model-context benefit, not metadata-only disk I/O.
Category membership is organizational, not a restriction
on cross-domain usefulness. Unknown IDs/categories fail explicitly rather than
silently choosing a different method. Both commands are read-only and verify
the pack before returning results.

Use `--need none` when the host established that no specialist method is needed;
it returns no suggestions. `specialist` and the default `unknown` still require
applicability review. A lexical hit never authorizes connected-source access.
The optional `route` command holds that subroute until explicit task facts support
consideration; supplied-only scope or a discovery prohibition rejects it while
local analysis stays available. No command selects, activates or calls a provider.

No match means use ordinary competence, refine the query or browse a category—not
invent a capability or load the library. The [selected method directory](METHODS.v1.md)
can locate a narrower bundled method. Its status and exact evidence bindings are
separate from skill-level maturity. Read [discovery details](DISCOVERY.md) only when
integrating these tools or diagnosing retrieval, exclusions and evidence status.

## Thinking, expression and continuity

The library also offers focused methods for calibrating a writing voice,
developing imaginative concepts, understanding interpersonal dialogue,
retaining task-critical memory, auditing completeness and carrying long-horizon
work across interruptions. They are selected for an actual need, not loaded as a
mandatory personality or reasoning stack. See [composition examples](RECIPES.md).

These methods do not create clinical expertise, unlimited recall, a background
runner or a guarantee of creative quality. [Host capabilities](HOST-CAPABILITIES.md)
explains how portable guidance can coexist with a host's native skills and tools.

## Hand the pack to another computer

Copy this folder, or use the optional verified export:

```text
node bin/godskills.mjs export --output <new-absolute-archive-path>
```

The destination's parent directory must already exist, and the archive must be
outside this pack. Export refuses existing files and linked output paths. It
verifies all declared content before creating a standard ZIP containing only
the standalone `godskills/` folder, including its catalog, methods, resources,
CLI and release manifest. Selected historical method-review receipts, reports
and bounded supporting data are included as optional evidence. The source
warehouse and the rest of the development checkout are not included. Stored
entries and fixed timestamps make identical pack bytes
produce identical archive bytes across checkout locations.

Save the returned `archiveSha256` and `releaseId` through a trusted channel.
On the receiving computer, verify the archive SHA-256, extract it using a normal
ZIP utility, and open `godskills/README.md`. With Node, run
`node godskills/bin/godskills.mjs validate` before installation. Hashes establish
consistency with the received manifest, not publisher authenticity. Markdown
use still needs no Node. Export never installs or activates skills.

## Install into an agent's skill directory

Supply three separate absolute paths on the same filesystem volume. The source
pack may be on another volume. Replace the example placeholders with the
host's actual directories. The runtime directory holds a standalone copy of the
pack; the skill directory exposes entrypoints to the agent's normal loader.

```text
node bin/godskills.mjs install --skills-dir <absolute-skills-directory> --runtime-dir <absolute-pack-directory> --backup-dir <new-absolute-backup-directory>
```

The installer verifies bytes before changing anything. It replaces only IDs
present in this pack, preserves unrelated directories, and moves previous
versions into the named backup. It writes a durable installation journal and
verifies the installed files. It does not edit global agent instructions, enable
tasks, install dependencies, call providers, or alter model settings. An existing
backup directory is refused. Do not run concurrent installers against one target.
Automated installation exposes all skills in this pack by default. Add
`--skills id-one,id-two` to install only an explicit subset; complete referenced
resources are retained and the runtime keeps the full verified pack for discovery.
The manual folder-copy path also remains available.
An existing runtime directory must already be an intact Godskills pack; the
installer will not replace an unrelated folder or a modified runtime snapshot.

To undo a completed installation:

```text
node bin/godskills.mjs rollback --receipt <absolute-backup-directory>/install-receipt.json
```

Rollback refuses if installed skills or backups changed after installation. No
material files are deleted: replaced and rolled-back versions remain recoverable.
An interrupted journal requires inspection; it is not silently treated as a
completed transaction. Skill catalogs cached by an agent may require a new task
or application reload. File installation alone does not prove UI discovery.

## What the evidence means

- **Authored:** a new first-party method with source provenance and package
  validation, awaiting a separately recorded instruction review. This is the
  initial state of the twelve Renaissance additions.
- **Instruction-reviewed:** the established skill route has been rewritten and
  reviewed for its documented scope. This is the default skill-level maturity
  label of this release. A method explicitly marked DRAFT remains a proposal
  until separately reviewed and accepted. Bundling a DRAFT reference does not
  upgrade it; it does not imply automatic selection, source rights, or
  operational validation.
- **Independently document-reviewed method:** a versioned method-directory row
  records later review of exact guidance while its original body may retain the
  DRAFT label. Read the row's scope and execution/outcome axis together. This does
  not qualify performance, grant rights, or confer that status on other methods.
- **Package-tested:** executable tests check catalog behavior, portable paths,
  byte identity, installation and rollback. These test software, not expertise.
- **Agent exercise:** an actual agent uses a fixed skill snapshot on a recorded
  task. Results apply to that task and configuration only.
- **Performance-qualified:** requires independent matched comparisons with
  predeclared quality and resource criteria. This release does not claim that
  status for every skill, or claim to outperform a raw model universally.

Historical routing fixtures, self-declared expected results, corpus size, and
popularity do not demonstrate better agent performance. The thousands of source
skills are research inputs, not thousands of silently activated instructions.
See [corpus scope](CORPUS-SCOPE.md) for the distinction between acquired, grouped,
reviewed, distilled, and unresolved material.

## Host integration contract

The catalog uses machine-independent IDs and ordered `skills/<id>/SKILL.md`
entrypoints with SHA-256 hashes. `release.json` binds the shipped file set;
identity excludes checkout paths and timestamps. A hash proves consistency with
the manifest, not publisher authenticity. Distribute through a trusted channel or
pin a separately obtained release ID when authenticity matters.

Discovery, eligibility, selection, and activation are separate operations.
Search returns metadata. Inspection and composition can return complete
entrypoints. Results carry `authority: none` and `activation: none`. The host
applies its own risk and resource policies. A match score grants no permission.
Legacy Godagents protocols and frozen receipts retain their original scope.

`skill.json` retains provenance relationships. Independent rewriting does not
automatically remove upstream obligations. Do not redistribute upstream source
packs as if they were first-party work. Retain applicable notices for any actual
third-party material you add.

Provenance strings identify authoring history; they are not files the receiving
agent must locate or read. Only the selected entrypoint and its declared bundled
resources are needed to use a method. A new computer does not need the source
repositories, private development history, or a matching author workstation.
