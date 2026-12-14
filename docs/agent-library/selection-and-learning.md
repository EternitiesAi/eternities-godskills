# Selecting skills and learning from a workflow

Godskills can answer a small question before the agent acts. Which available
method fits this task, this host and this context budget? The host can use the
answer, narrow the task or continue without a specialist. A route never runs a
helper, installs a dependency, schedules work or authorizes an external action.

The Node.js modules work offline with the packaged files. An agent that reads
Markdown directly can still open a single `SKILL.md` and its references.

## Start with one task

Run the example as an ES module from the repository root with Node.js 24 or
later. It reads a native method and prints the identifiers and disclosure cost.
It creates no user state.

```js
import {resolve} from 'node:path'
import {openSkillEngine} from './product/lib/skill-engine.mjs'

const root = resolve('product')
const engine = await openSkillEngine(root)
const request = {query: 'Investigate a crash after upgrading the app', budget: 3500}
const receipt = await engine.route(request)
console.log(receipt.selection, receipt.routeId)

const card = receipt.skills[0]
if (card) {
  const {id, version} = card
  const doc = await engine.load({id, version, budget: receipt.budget})
  console.log(doc.path, doc.sha256, doc.bytes, doc.estimatedTokens)
  // Give the agent the complete doc.content as guidance for this task.
  // Use card.resources only if the method needs another document.
}
```

For a single call, `await engine.assemble(request)` returns
`{receipt, documents}`. Each document is a separate entrypoint. The engine
doesn't concatenate methods or load their references. Direct entrypoint loads
also return `requirements` and `resources`. An upstream result carries a
`source` pointer with the pinned repository, commit, source path, license and
recorded changes. A host that needs one
reference passes its **exact** `card.resources[i].path` to
`engine.load({id, version, resource: path, budget: remaining})`. Charge the
actual `estimatedTokens` of each returned document against the turn's remaining
budget. Skip the call at zero. Each load enforces its own ceiling. The host owns
the total across independent calls, retries and parallel tools.

## Decide what to offer the agent

1. Authenticate the user, agent and project before constructing a profile. Take
   tool capabilities from the live host. Treat a missing capability as unavailable.
2. Route the ordinary request. Supply `need: 'none'` for work that should stay
   with the host. A narrowly bounded literal operation or explicit request to
   clarify first can also produce `abstain`.
3. Check the selected card against the actual intended output. The lexical
   matcher recognizes finite task phrases and exclusions. It cannot establish
   subtle intent, legal rights, live credentials or safe execution.
4. Load the exact selected version. A tool adapter should remember which IDs
   it offered in this turn and accept only those IDs and their declared
   resources. Direct `load` by ID is an independent host operation. It has no
   prior request from which to infer task exclusions.
5. Verify the work through actual host observations. Record a reported outcome
   only when the host has a valid reason to retain it.

| Request field | Behavior |
| --- | --- |
| `query` | Ordinary task of 1–4096 characters. A whole known ID pins that skill. |
| `ids` | Ordered list of 1–20 distinct IDs. Preserves order, never adds substitutes. A supplied query can still exclude a pin. |
| `exclude`, `category`, `taskType` | Narrow eligibility. Task type also narrows learned feedback. |
| `need` | `unknown` by default. `specialist` allows narrower lexical evidence. `none` abstains even on pins. |
| `limit` | 1–20. The default is one suggestion or up to 20 ordered pins. With a higher limit, compound tasks can add distinct complementary matches. |
| `budget` | 1–1,000,000 estimated tokens, default 6,000 for a route. The host's lower ceiling always wins. |

The engine reads the native catalog and, when shipped, the upstream index.
Native entrypoint sizes come from filesystem metadata or a verified workbench.
Upstream guidance requires screened content, recorded license evidence and
declared capabilities. Treat all upstream material, including code resources,
as untrusted text. The host decides whether its use is permitted.

The full lexical candidate list is considered before clipping. The engine
honors host exclusions, missing tools and runtimes, task filters, negative
triggers and any declared compatibility constraints. A skill that exceeds the
remaining budget is deferred intact. A later, smaller match can fit. Explicit
pins receive the same checks. For automatic suggestions the engine also
checks a limited set of explicit format conversions and named runtimes.
When the publisher name appears in the title and every trigger, automatic
selection requires that platform in the live request. A request for a general
implementation plan can therefore reach an engineering method without
assuming the user wants a particular payment provider. Style words alone
such as “polite” and “friendly” supply too little evidence for a specialist.
An absent compatibility declaration establishes no evidence of interoperability.

For automatic matches the existing exact-name and corroborated-activity
priorities come first. Small preference and feedback adjustments influence the
lexical ranking only after a match qualifies. Lower entrypoint cost and then
ascending ID break score ties. The engine retains the existing English
request-scoping and task vocabulary. Read `reasons` and `deferred` to diagnose
an imperfect match. A score cannot be interpreted as a probability.

## Bind preferences to a host

The following example continues with the same `root`. The identifiers stand
for stable opaque values from the host's authenticated session. Replace them
with actual host bindings. Use a private absolute storage location outside the
release and any shared project checkout.

```js
import {homedir} from 'node:os'
import {join} from 'node:path'
import {openSkillForge} from './product/lib/skill-forge.mjs'

const profile = {
  user: 'u-148', agent: 'writer', project: 'p-52', version: '3',
  model: 'model-a', hostVersion: 'host-12',
  tools: ['read-file'], runtimes: [], allowUpstream: true, budget: 4200,
  prefer: ['eternities-logos'], exclude: [],
  preferences: {language: 'fr-CA', units: 'metric', output: 'markdown', tools: ['read-file']}
}
const memoryDir = join(homedir(), '.local', 'state', 'godskills')
const base = await openSkillEngine(root, {profile, memoryDir})
const forge = await openSkillForge({root, stateDir: memoryDir, profile, engine: base})
const scoped = await openSkillEngine(root, {
  profile, memoryDir, privateSkills: await forge.privateSkills()
})
```

Only the trusted host supplies these options. Do not merge a model's JSON,
a project document or a route request into them. In particular, keep the storage
location, profile, private candidates, release pin and writes outside the model
tool schema. Without a profile, tools and runtimes default to empty lists and
screened upstream guidance is eligible. Set `allowUpstream: false` for a host
that excludes it. Without `memoryDir` there are no observation writes.

- `tools` and `runtimes` are exact capability labels. An installed executable
  alone does not establish that an agent can use it.
- `preferences` returns explicit language, units, output and ordered tool hints
  to the scoped host. Preferred tools never expand available tools.
- `prefer` adds a small ranking hint for listed skill IDs. `exclude` always wins.
- `user`, `agent`, `project` and `version` are required for persistent memory
  and private skills. Use opaque string identifiers up to 160 characters.
  `model` and `hostVersion` are optional. Set them for hosts with changing
  models or environments. Bump `version` when a policy or material task
  definition changes.
- `scopeId` hashes the user, agent and project tuple. `profileId` hashes the
  normalized full profile. A profile change retires old feedback from ranking
  and invalidates private approvals for the new context. Scoped history still
  exposes inactive records for inspection or deletion.

## Record an observation and review it

A route or a read creates **no** observation on its own. A host may retain a
neutral use after an actual read. The following function takes the returned
document and a stable event ID generated by the host. Reuse that ID on retry.

```js
async function rememberRead(doc, eventId) {
  return scoped.observe({eventId, id: doc.id, version: doc.version, outcome: 'neutral'})
}

async function applyFeedback(event, outcome, lesson) {
  const {eventId, id, version, taskType, revision, evidenceSha256} = event
  return scoped.correct({
    eventId, id, version, taskType, outcome, lesson, evidenceSha256,
    expectedRevision: revision
  })
}
```

Call `applyFeedback` only for an observed correction or explicit feedback from
the authenticated owner. For example, a person who had to restore formatting
could report `unhelpful` with `preserve-format`. Obtain the active event and
current revision from `await scoped.history()`. A correction replaces the
record, so supply any existing optional fields you want to retain. Pass
`expectedRevision` to reject stale edits. Identical retries return `unchanged`.
A second observation with that event ID and different data is rejected.

| Retained field | Interpretation |
| --- | --- |
| `id`, `version`, `eventId` | Exact skill and host observation. The version binds the method, routing metadata and referenced file digests. |
| `outcome` | Reported `helpful` (+4), `unhelpful` (−4), `blocked` (−2) or `neutral` (0). A read supplies no quality evidence. |
| `taskType` | Optional. If supplied, only a request naming that exact task type can use this signal. |
| `lesson` | Optional code from `LESSON_CODES` in `skill-memory.mjs`, such as `verify-artifact` or `check-tool-availability`. Eligible codes appear on scoped cards. |
| `workflow` | Optional host-reviewed observation of at most 320 characters on one line. Only host history exposes the text. Keep prompts, secrets, customer details and transcripts out. |
| `evidenceSha256` | Optional lowercase SHA-256 of an observation record. Reusing the same evidence for another event on that skill is rejected. The host retains the underlying evidence. |

Reported feedback is capped at ±12 points per match. A preferred ID adds 8.
The combined adjustment is capped at 20% of the lexical score and 20 points.
No feedback grants a capability or promotes a method. Changed versions of a
method or one of its resources invalidate the old signals.

### When a workflow repeats

`history().patterns` groups at least two active reports with the same skill,
version, task type, outcome and lesson. Each pattern identifies its source
events. Frequent neutral uses yield `frequent-use`, helpful repeats yield
`consider-reuse`, and blocked or unhelpful repeats yield `review-gap`.

Inspect the matching events with the owner. A recurring issue might call for a
missing input, a capability fix or a more specific method. For a reusable
procedure, pass a short approved account to
`forge.prepare({task, workflow, constraints})`. The host can author the
candidate through `forge.draft` or supply its own callback to `forge.generate`.
Keep private observations out of calls to an external generator unless the
owner approves that disclosure.

Only a host review of the exact candidate version can make it available through
`forge.privateSkills()`. Reopen the engine with a fresh approved snapshot
after a review, rejection or deletion. Existing instances retain their original
private snapshot. For revocation, discard those instances and any cached offers.
Private entrypoints and references are returned as text. They are never
written to the public skill catalog.

Use the same profile for the engine and forge. Generation retries bind each
host request ID to its task and profile. For a revised task or different
profile, issue a new ID. Inspect `forge.list()` for versions and reference
pointers. Use `forge.load({id, version})` to inspect a particular candidate.
Private entrypoints are bounded at 65,536 UTF-8 bytes, each text resource at
131,072 bytes, and the complete method at 1 MiB of content.

### Correct, forget and recover

`await scoped.forget({eventId})` removes the observation and its lesson from
the scope. A digest of the ID blocks replay of the forgotten event. A repeated
forget is harmless. Stored drafts, external logs and backups have separate
lifecycles. Delete a generated candidate separately via
`forge.forget({id, version})` if it should also be removed.

If an approved entrypoint or reference has changed on disk, open
`openSkillForge({root, stateDir: memoryDir, profile})` directly.
`forge.list()` flags an unreadable version with `integrity: 'unavailable'`.
The authenticated owner can revoke it with
`forge.review({id, version, decision: 'reject', reviewedBy})` or delete it
by its exact ID and version. A damaged version cannot be approved. Retrying
an interrupted deletion completes the same scoped removal.

The observation file lives at `<memoryDir>/<scopeId>/observations.json`.
It contains private plaintext. On POSIX systems the scope directory and
records require owner-only access. On Windows use a private directory with
appropriate host ACLs. Writes use an exclusive lock, a synced temporary file
and an atomic rename. A corrupt state, linked path or excessive file size
(16 MiB limit) stops the operation. Preserve the original for investigation.
After a crash, confirm there is no active writer before removing a stale
`observations.lock`. A digest detects accidental corruption. Someone able to
rewrite the host's private files can also rewrite their digests.

## Replay and verification

A receipt includes the release, profile, request and route digests, selected
versions, reasons, skipped counts, budget and estimated cost. It omits the raw
task and workflow notes. For brevity, ordinary routes return up to eight
individual deferrals. Pins report each deferral. Estimates use each document's
UTF-8 byte count divided by four and rounded up, excluding wrappers and receipt
metadata. Measure actual model tokens separately.

Preserve the approved release and supply its independently trusted digest as
`expectedReleaseId` if pinning a deployment. The engine checks the manifest's
self-digest and index hashes, and verifies selected files again on load. Use
`verifyProduct` at installation to check the entire release. A previously
verified workbench can supply `release` and `catalog` for faster startup.
These checks do not authenticate a publisher on their own.

Replay the same request against the same release, profile, approved private
snapshot and effective observations to compare `routeId` and document hashes.
A host that needs the original request for replay must retain it under its own
privacy rules. Determinism applies to selection and the disclosed bytes. Model
output, tool behavior and quality require separate observation.

Run the engine and authoring tests from the repository root with
`node --test tests/agent-skill-engine.test.mjs tests/agent-skill-forge.test.mjs`.
