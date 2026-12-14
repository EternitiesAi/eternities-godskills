# Godskills Renaissance: product direction

Prepared December 13, 2026, America/Chicago.

## The product we are building

Godskills should make an agent more capable at the moment a difficult decision
arrives. A user describes the result they want. The system finds a few useful
methods, shows their origins and requirements, and prepares exactly the context
needed for the next phase. The result travels between an ordinary coding agent,
a desktop assistant, a creative tool and a Lunari agent without assuming one
model provider.

The central product question is not how many skills can fit in the repository.
It is whether a person or agent can find the right method, understand its limits,
use it without losing the task, and carry the result forward. Collection size
still matters for coverage, but selection and usefulness determine the experience.

The original Godskills already had substantial work behind it: 103 portable
methods, carefully separated source research, a deterministic CLI, byte-level
integrity, and installation with recovery. The newest canonical and installed
copies on the author's workstation matched GitHub commit
`bda1e3dfb2f7281506360d32501530985ee42289`, dated November 2. The front-page release
narrative still pointed to an older 93-skill package. Renaissance builds on the
actual current source and preserves the unfinished research record.

## What this edition implements

### A visible library

Studio provides a local interface over the real verified catalog. A person can
search a task, browse domains, open complete instructions, inspect provenance,
and explore relationships. The same information is available without a browser
through the CLI and MCP.

The visual direction is a precise, quiet instrument: obsidian, warm ivory,
muted gold, generous typography and a capability constellation. Visual richness
comes from making the relationships legible. It should invite exploration while
keeping a concrete task a single interaction away.

### Missions as useful starting points

Twelve missions connect methods around recognizable outcomes: shipping a
product, implementing a design, integrating an agent, reviewing skills,
repairing an incident, researching a brief, building a game world, producing
a campaign, testing a market, auditing data, carrying a long project and making
a career move.

A mission gives a suggested sequence and explains each phase. It can be
shortened, rearranged or ignored according to the task. It is not an autonomous
workflow engine. This avoids turning a five-minute edit into a mandatory
multi-agent ceremony while still supporting substantial projects.

### Context as a resource

The composer presents an estimated instruction cost before selection. It
keeps complete entrypoints and reports anything deferred. A user can export the
selected Markdown or a deterministic bundle containing the complete skill
folders and references.

The initial estimate is deliberately simple: UTF-8 entrypoint bytes divided by
four, rounded up per skill. It is not a tokenizer guarantee and excludes
references, host instructions and tool results. A future provider-specific
tokenizer can refine this without changing the selection contract.

### A source observatory

The upstream directory contains 96 selected skill entrypoints across 34
repositories. Each entry records a repository revision, a path, a Git blob
identity, a rewritten summary, prerequisites and license observations. Entries
remain source references until a deliberate review establishes what to adopt.

That distinction protects the product's coherence. An upstream repository can
be excellent for a particular workflow while depending on a specific CLI,
account, renderer or plugin. Its skill is not automatically portable, and its
scripts need not be executed simply because a catalog entry exists.

An on-demand checker compares current GitHub identities with the snapshot. A
changed repository head is not automatically a changed selected skill; deep
checks identify selected entrypoint changes. Neither result accounts for every
resource or dependency. Accepting an update remains a complete folder decision.

### A common agent interface

The local MCP process exposes discovery, inspection, missions, plan composition
and source metadata. Resource reads include the catalog, missions, source
registry, skill entrypoints and declared references. The server supports the modern 2026-07-28 protocol and
the 2025-11-25 initialization path for compatible clients.

This gives a Lunari agent or another MCP host a concrete way to retrieve useful
Godskills material. It does not require the host to ingest the entire library.
Hosted delivery, authentication and tenant isolation belong to a later service
integration; the current process is local stdio.

### New craft where the library had gaps

Twelve new original methods address skill intake and updates, MCP contracts,
context budgets, parallel-agent integration, design-token migrations, Figma
component implementation, visual regression, React data and rendering flow,
multiformat video, readable captions, source reconciliation and replay after
uncertain tool results.

Each is a compact entrypoint with optional deeper material and explicit task
fit. They carry an `authored` state. Structural validation is useful, but does
not become evidence that a method improves agent outcomes. The original
instruction-reviewed methods retain their existing evidence scope.

## What should make Godskills exceptional over time

### Evidence from real work

The most important next investment is a small, repeatable evaluation system.
Choose realistic tasks with a source artifact, an expected kind of deliverable,
and a rubric created independently of the tested skill. Compare ordinary host
behavior with the same host and a selected skill, keeping time, tools and model
configuration comparable. Record usefulness, correctness, effort, context cost
and unnecessary process.

For frontend skills, the result should be an actual interface inspected at
relevant screen sizes. For incident recovery, it should be a repair that
survives an adversarial replay. For research, it should be a defensible answer
with claims traceable to the supplied evidence. Attractive descriptions and
passing schema tests are not substitutes for those results.

Start with 20 task pairs across five high-value missions. Retain negative and
inconclusive results. Use them to retire weak instructions, shorten verbose
methods and identify where the host already performs well without extra text.
This is a proposed evaluation stage, not a claim that those comparisons ran.

### A skill graph with a practical purpose

The current graph visualizes declared relationships. Later, distinguish
prerequisite knowledge, complementary methods, alternatives, specializations,
resource dependencies and tool requirements. These relationships should improve
selection and explain why two methods belong together.

Avoid implying a learned causal capability graph until observations support
it. A simple, understandable relation that helps choose the next method is
more useful than an impressive-looking score with no empirical meaning.

### Portable skill packages

A next package format can identify the core entrypoint, optional references,
deterministic tools, required external capabilities, tested host adapters,
license notices and exact content hashes. An agent should be able to inspect
the capability requirement before installation and keep its preferred tools.

The current selective bundle and backed-up installer establish the delivery
path. A signed release envelope and reproducible host adapters can build on
that. Hash consistency alone does not authenticate the publisher; signing is
an independent layer worth implementing once release distribution is stable.

### Personal and team overlays

Users need a way to keep their preferences, project conventions and preferred
methods without forking the shared library. A future overlay should store only
explicit local choices: pinned revisions, favorite missions, approved tools,
project constraints and task-specific notes. It should preserve a clean
separation between an upstream method and a personal customization.

The first useful version is a small project-level lockfile and curated pack,
followed by team sharing with visibility and ownership controls. It should not
mine private conversations or infer lasting personal rules without a clear
request. The current Studio's local selection is deliberately lightweight.

### A creative studio connection

For Lunari and Prisms, Godskills can supply the craft layer: visual direction,
scene composition, motion timing, audio finish, accessibility and release
quality. The creative application supplies renderers and artifacts. A user
asks for a result, the host retrieves a compact method, and the tool returns
an editable artifact that can be inspected and refined.

This should preserve artistic freedom. The instructions help with difficult
constraints and overlooked failure modes; they should not force every design
into a generic template. A strong style brief, actual rendered review and
targeted iteration matter more than a growing number of named agents.

## Development priorities after this edition

| Priority | Deliverable | Acceptance signal |
| --- | --- | --- |
| 1 | Independent mission evaluation | Recorded task pairs, retained failures, reproducible rubrics |
| 2 | Broader license-resolved integrations | Exact folder inventory, notices, tool requirements and reviewed adaptation |
| 3 | Project pack lockfiles | Reproducible install, intentional updates and recoverable overrides |
| 4 | Lunari MCP connection | Real host discovery, selective retrieval and an artifact-producing task |
| 5 | Signed distribution | Reproducible release identity plus independently verifiable publisher signature |
| 6 | Hosted collaboration | Authentication, tenant isolation, permissions and observable service limits |

Renaissance delivers the local discovery, composition, source tracking and
agent-access foundation. The next stages should earn broader claims through
use, measured outcomes and careful integration.
