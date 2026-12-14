# Agent Library release — 13 December 2026

The shared package now contains **443 methods**: the 115 native Godskills and
328 curated upstream skills from 40 repositories. This release changes the
agent package, retrieval and private workflow machinery. Studio is its local
inspector.

## Published identities

| Item | Identity |
| --- | --- |
| Package commit | `20beed30ea1d9b3295148fc468d997ed3a7e98fc` |
| Package Git tree | `1aebe8411e7648c6c6919467f1a88185fe29069f` |
| Product release SHA-256 | `033794917f8c7027ed67cc3be61b4ce7ffde62c71e941ecf29e7db0c634c8a94` |
| Manifest entries | 2,023, excluding `release.json` itself |
| Source intake | 4,742 paths / 4,378 distinct entrypoint bodies across 60 repositories |
| Bundled methods | 328 source + 115 native |
| Source companions | 1,109 distinct reference/data files, 59 code/template helpers, 67 license/notice files |

The GitHub tree exactly matches the tested local index. Documentation added
after that commit does not change the product release. The immutable package
is available under [the pinned product tree](https://github.com/EternitiesAi/eternities-godskills/tree/20beed30ea1d9b3295148fc468d997ed3a7e98fc/product).

## What is implemented

- Complete source folders retain declared resources and applicable notices.
  Curated metadata adds distinguishing task triggers, exclusions, prerequisites
  and output checks. Fifty-one modifications in sixteen source folders are
  recorded, including changes to eleven entrypoints.
- `library`, `resolve`, `load` and `context` cover native, bundled upstream and
  approved private methods. The MCP server exposes corresponding read-only
  tools. Legacy native content reads obey the same host exclusions and budgets.
- The resolver checks eligibility before clipping the candidate set, binds
  versions to metadata and resources, returns stable receipts, and loads exact
  full documents with on-demand references. Source bodies remain on disk until
  requested.
- Host profiles and private observations support scoped, bounded preferences.
  Neutral use is distinct from reported helpfulness. Feedback can be corrected
  or forgotten, and cannot create unrelated task matches.
- The private forge supports preparation, actual `SKILL.md`/resource folders,
  idempotent generation through a host callback, exact-version review, revision,
  revocation and removal. Drafts remain inactive until accepted by the host.
- Studio's Packages tab searches and inspects the bundled sources, requirements,
  provenance, resource text and license evidence. The native tray and missions
  preserve their original scope.
- The companion Lunari backend integration uses the existing authenticated turn,
  tools, project and memory settings. Its Node 24 image recipe pins this exact
  package. See [Raven integration](raven-integration.md) for its distinct rollout
  boundary.

## Verification

| Check | Result |
| --- | --- |
| Linux portable suite, Node 24.24.0 | **571 passed, 0 failed, 1 skipped** / 572 |
| Windows portable suite, Node 24.18.0 | **570 passed, 0 failed, 2 skipped** / 572 |
| Focused agent/source/MCP tests | **48 passed, 0 failed, 0 skipped** |
| Full repository, current Linux checkout | **2,151 passed, 44 failed, 2 skipped** / 2,197 |
| Untouched original baseline, same Linux environment | **2,077 passed, 44 failed, 2 skipped** / 2,123 |
| New failing names relative to original baseline | **0**; the complete sets of 44 names are identical |
| Companion Raven host/image checks | **428 passed, 0 failed, 0 skipped** |

The additional Windows skip is a POSIX-specific linked-storage/permissions
check. The inherited full-suite failures concern historical workspace/source
warehouse and receipt assumptions; this release does not claim that suite is
green. The [machine-readable record](validation.json) includes the failing names
and captured log digests.

Curation replay reproduced all shipped source bytes and both manifests from the
pinned archives. Runtime exercises read all 443 entrypoints and 1,331 declared
reference links with hash checks. Chromium exercises covered the Packages tab
at widths from 320 to 1,440 pixels, resource/license inspection as inert text,
native tray preservation and absence of remote requests. Title and trigger
probes are development sanity checks, not an independent retrieval benchmark.

The Windows installation was updated with a fresh rollback backup. The installed
pack validated, its running Studio reported 115 native + 328 bundled methods,
and a source entrypoint returned its expected hash. The backup receipt digest is
recorded in `validation.json`. No private workflow observations were seeded from
personal data during installation.

## Practical limits

The survey is broad, not exhaustive. One additional scientific-skills archive
exceeded its transfer limit and is absent from the totals. Held paths include
repeated bodies, examples, unresolved or out-of-scope licensing, host coupling,
additional review needs and editorial exclusions. See the
[curation record](source-curation.md) and shipped inventory for exact counts.

Imported helper code was screened and retained as inert text. It was not run or
execution-qualified. No result here demonstrates universal model improvement,
expertise in every domain or that every upstream instruction is correct.

Selection is offline lexical retrieval with explicit context cues and bounded
preferences. It is reproducible for fixed inputs, not arbitrary semantic
understanding or deterministic model execution. Source updates remain a reviewed
intake operation; no unattended crawler or automatic promotion job was enabled.

Raven's integration has been tested against a scripted provider and the real
published package. Its exact Git checkout and pre-import verification steps ran
successfully. A complete Docker image build, real provider exercise and live
production deployment were not performed. Private learning requires persistent
host storage; owner review APIs are implemented, while review controls in the
Lunari client remain separate work.
