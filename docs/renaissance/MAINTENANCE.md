# Keep Godskills current

The portable product is the maintained user surface. Existing history, source
quarry records and pinned tests stay intact when current content changes.

## Check the upstream snapshot

```sh
node product/bin/godskills.mjs validate
node product/bin/godskills.mjs sources
node product/bin/check-upstreams.mjs
node product/bin/check-upstreams.mjs --source cloudflare-skills --deep
```

The check reads public GitHub REST endpoints with bounded concurrency and
timeouts. It accepts no credentials, performs only GET requests, follows no
redirects, and writes its report to standard output. Redirected, inaccessible
or rate-limited repositories remain visible as errors. A failed check is not
evidence that the pinned revision is still current.

Each run allows at most 50 public API requests. Use an explicit `--source` for
deep checks. If the budget runs out, remaining records are marked `not-checked`,
the report names incomplete sources, and the command exits nonzero. A run can
also encounter GitHub's shared public rate limit before this local budget.

The default comparison covers repository heads. `--deep` additionally compares
the selected entrypoint blobs at the observed new head. It does not download or
execute scripts and does not modify the registry. A head change can be unrelated
to a selected skill. A stable entrypoint can still have changed dependencies.

## Accept a source revision

1. Inspect the complete selected skill folder at the proposed immutable commit.
   Record changed references, executable scripts, data dependencies and assets.
2. Inspect the actual applicable license and required notices. Keep ambiguous
   or restricted material reference-only. Preserve the exact evidence URL.
3. Review instructions as external content. Decide which ideas belong in a
   portable method and which require a particular host or tool.
4. Preserve the old revision in version history. Update `commit`, `committedAt`,
   `checkedAt`, skill `blobSha`, immutable URLs, license observations and notes.
5. If modifying a native method, record its provenance and review state in
   `skill.json`. Do not inherit an upstream quality claim as local evidence.

## Add or revise a native method

Start with a specific gap and compare nearby owners. Prefer deepening an
existing skill when it already owns the task. New skills use a matching
lowercase directory and `name` frontmatter, a clear trigger description, concise
instructions, optional local references, metadata and provenance.

Use `authored` before independent instruction review. Use `instruction-reviewed`
only when a recorded review actually covers the relevant bytes and scope.
Neither maturity state establishes measured utility or superior model behavior.
Examples and executable resources should include meaningful acceptance checks.

## Build and verify

```sh
node product/bin/godskills.mjs build
node product/bin/godskills.mjs validate
node scripts/test-product.mjs
```

`build` derives the catalog and content manifest. Preserve historical fixtures;
introduce named, digest-bound additions when membership changes rather than
rewriting older golden results. Run the full historical suite when the original
source workspace is available. Record environment-dependent failures separately
from current product regressions.

Before release, verify a copied pack outside the checkout, export it twice and
compare identities, test a selective install plus rollback in temporary paths,
and exercise the Studio's main flows at desktop and mobile sizes. Test both MCP
protocol revisions and a real host when making host compatibility claims.

## Deliver without losing local work

Commit and push the reviewed changes. On an existing workstation, preserve
untracked material and unrelated native skills. Use a fresh backup destination
with the verified installer. Record the installed release ID and receipt path.
Check the installed runtime after the transfer. If a local runtime has changed,
use a separate destination and resolve the local edits before replacement.

The upstream checker is intentionally on demand. A later scheduled maintenance
task should produce a reviewable change report or pull request, with explicit
ownership of the schedule. It should never convert a moved upstream branch
into an automatic installation.
