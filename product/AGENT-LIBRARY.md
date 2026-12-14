# Godskills for agents

The complete package contains 115 native methods and 328 curated source skills.
The source library retains useful references, templates, inspectable helpers and
license notices. A separate private layer holds procedures authored for one
user, agent and project. The shared package stays immutable.

## Discover, select, read

From this product directory, using Node.js 24 or later:

```sh
node bin/godskills.mjs library --limit 20
node bin/godskills.mjs library --category marketing --limit 20
node bin/godskills.mjs resolve "plan a customer onboarding experiment" --budget 6000
node bin/godskills.mjs context "plan a customer onboarding experiment" --format markdown
node bin/godskills.mjs load EXACT_ID --version EXACT_VERSION
node bin/godskills.mjs load EXACT_ID --version EXACT_VERSION --resource EXACT_DECLARED_PATH
```

`library` returns metadata in stable ID order. Follow `nextOffset` with
`--offset`. `resolve` returns a receipt with the release identity, profile
identity, selected versions, reasons, context estimates and deferred methods.
Automatic selection defaults to one method; request `--limit` for compound tasks.
`--skills ID,ID` requests an ordered set, still subject to eligibility and budget.
`--need none` intentionally chooses none.

`load` returns a complete document and checks its digest. An entrypoint larger
than the available budget is deferred intact. References are loaded one at a
time, by an exact declared path, with their own hash and budget checks.
`context` combines selection and entrypoint reads, leaving references lazy.

Estimates are `ceil(UTF-8 bytes / 4)` per document. Reserve separate context for
the task, wrappers, tool results, additional references and model output. This
estimate is not the provider's tokenizer. The runtime does not truncate a method
and silently present the fragment as complete.

## Tell the runtime what the host can actually do

An optional host-owned JSON profile describes capability availability and
preferences. The following is an illustrative profile, not an assertion that
these tools are installed in every environment:

```json
{
  "user": "user-123",
  "agent": "raven",
  "project": "project-456",
  "version": "1",
  "model": "configured-model",
  "hostVersion": "lunari-1",
  "tools": ["web", "browser", "git"],
  "runtimes": ["node", "javascript"],
  "budget": 6000,
  "allowUpstream": true,
  "prefer": [],
  "exclude": [],
  "preferences": {"language": "en", "units": "metric", "output": "concise"}
}
```

```sh
node bin/godskills.mjs resolve "the actual task" --profile /absolute/agent.json
node bin/godskills.mjs mcp --profile /absolute/agent.json --state-dir /absolute/private-godskills
```

The host must map capabilities to services or runtimes it really offers. Names
are explicit, such as `browser`, `web`, `python`, `pypdf`, `android-sdk`, `xcode`,
`elevenlabs`, or `supabase`; declaring `web` does not imply every web service.
The index contains the authoritative requirements for each bundled method.
An empty capability list can still use methods that require no special tool.

A capability declaration checks availability. It does not grant permission to
run a tool, send a message, access an account or spend money. A pinned skill ID
cannot bypass missing capabilities, an exclusion or the profile's budget.

Preferences and past observations only bias already relevant candidates within
bounded limits. They cannot invent a task match. Selection uses lexical cues,
not an embedding model or a claim to understand every request. A host can browse
by category, inspect a known method or clarify the task when matching misses.

## Private observations

Persistent observations require `user`, `agent`, `project` and `version`, plus an
explicit private state directory outside the product. Each scope is derived
from all three identity labels. The model, host version, capabilities, policy and
preferences bind the profile identity. Changing that profile makes old outcome
signals inapplicable to the new configuration.

The host can record a bounded event after a real use:

```json
{
  "eventId": "turn-123-use-1",
  "id": "EXACT_SKILL_ID",
  "version": "EXACT_VERSION_SHA256",
  "taskType": "communicate",
  "outcome": "helpful",
  "lesson": "cite-primary-sources",
  "workflow": "The weekly brief needs source dates beside material claims."
}
```

```sh
node bin/godskills.mjs learn record --input /absolute/event.json --profile /absolute/agent.json --state-dir /absolute/private-godskills
node bin/godskills.mjs learn history --profile /absolute/agent.json --state-dir /absolute/private-godskills
node bin/godskills.mjs learn correct --input /absolute/correction.json --profile /absolute/agent.json --state-dir /absolute/private-godskills
node bin/godskills.mjs learn forget --input /absolute/event-id.json --profile /absolute/agent.json --state-dir /absolute/private-godskills
```

Outcomes are `neutral`, `helpful`, `unhelpful` or `blocked`. A read is neutral;
reported helpfulness is not measured success. Use a unique event identity for
idempotent retries. `correct` may include `expectedRevision` to reject stale
edits; `forget` takes `{ "eventId": "turn-123-use-1" }`.

Workflow notes are short, host-reviewed private data. They never enter selection
receipts or MCP context automatically. Only recognized lesson codes can be
returned in a selection. Notes and skill files are not encrypted by Godskills;
the host owns access control, storage encryption, backups and retention.

## Generate a reusable private procedure

The forge is provider-neutral. It prepares a recipe, and the host's existing
agent authors the actual Markdown and supporting resources. It does not call an
unconfigured model or synthesize success claims from a log.

```sh
node bin/godskills.mjs forge prepare --input /absolute/prepare.json --profile /absolute/agent.json --state-dir /absolute/private-godskills
node bin/godskills.mjs forge draft --input /absolute/draft.json --profile /absolute/agent.json --state-dir /absolute/private-godskills
node bin/godskills.mjs forge list --profile /absolute/agent.json --state-dir /absolute/private-godskills
node bin/godskills.mjs forge review --input /absolute/review.json --profile /absolute/agent.json --state-dir /absolute/private-godskills
```

Preparation input contains `task`, and optional `workflow`, `examples` and
`constraints`. It returns nearby existing methods and an authoring recipe.
Prefer extending an existing private procedure when it covers the learning.
Capture a reusable class of task, meaningful prerequisites, verification and
failure recovery. Avoid a diary, one file per session or copied transcripts.

A draft contains `requestId`, `task`, `markdown`, optional `metadata`, and optional
`resources: [{ "path": "references/checks.md", "content": "..." }]`.
The Markdown frontmatter needs a `private-` name and a useful description.
Metadata can specify `title`, `category`, `triggers`, `antiTriggers`, `taskTypes`
and `requirements: { "tools": [], "runtimes": [] }`.

Drafts become real private folders with `SKILL.md`, references and a version
record. All body and resource hashes bind that version. A host review input is:

```json
{
  "id": "private-weekly-project-brief",
  "version": "EXACT_DRAFT_VERSION_SHA256",
  "decision": "accept",
  "reviewedBy": "authenticated-user-123"
}
```

`accept` checks the exact bytes, current profile and available capabilities. It
makes that version eligible in the private scope. `reject` revokes it. Changing
any procedure or helper creates a new version needing review. Review records
permission to reuse a procedure; it does not certify efficacy.

`forge load` takes `id`, `version`, and optionally the private relative resource
path. `forge forget` takes `id` and `version` and removes that candidate's stored
content. Request tombstones prevent an old retry from recreating forgotten
material. Revocation and deletion remain available when a body is damaged; a
changed body cannot be accepted or executed as its old reviewed version.

No write/review tool is exposed through the generic MCP server. A hosting product
must authenticate the user and derive reviewer/scope identity server-side.

## JavaScript host interface

```js
import {openAgentRuntime} from './lib/agent-runtime.mjs';

const {engine, forge} = await openAgentRuntime(productRoot, {
  profile: trustedServerProfile,
  stateDir: privateStateDirectory,
  expectedReleaseId: trustedReleaseId,
});
const {receipt, documents} = await engine.assemble({query: task, budget: 6000});
// Pass the selected complete documents to your existing agent/tool loop.
```

Reopen for each authenticated request or turn. The engine is a snapshot; a new
snapshot applies a newly reviewed, revoked or forgotten private method.
Retaining an old engine forever would retain its old approved private bytes.
The package never derives user scope from model-controlled tool arguments.

`openSkillForge({root, stateDir, profile})` can be opened directly for private
listing, rejection and deletion without loading approved bodies. This permits
repair when an approved file has drifted. For `prepare`, pass the corresponding
scoped engine. A supplied `generator` callback also enables `forge.generate()`;
the host implements generation and retries retain the request identity.

The expected release pin is external trust. The manifest's self-digest checks
consistency but cannot prove who published it. Runtime modules should be loaded
only from the trusted deployed package. The Lunari image integration verifies
a pinned package before importing it.

## Content, execution and updates

Source packages remain under `library/sources/<source-id>/<original-path>`.
Relative resources retain their source layout. `library/index.json` adds curated
triggers, exclusions, tool/runtime requirements and verification suggestions.
`library/inventory.json` records the survey, held candidates and modifications.
License and notice files ship beside the corresponding sources.

Imported helpers are available to inspect, but no helper executes during intake,
selection, installation or a read. An agent may use a helper only after checking
its dependencies, fit and host permission. The current intake marks imported
execution as `untested`. Runtime regression tests do not qualify those helpers.

Updates create another reviewed immutable package. Private learning lives
outside it, so a package upgrade does not rewrite user procedure history.
Automatic source downloading, automatic model training, embedding search and
unattended promotion of generated skills are not part of this implementation.
