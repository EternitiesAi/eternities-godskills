# Checks run, 2026-11-01/02 (Windows, Node v24.18.0)

| Check | Result |
| --- | --- |
| `npm test` on the unchanged worktree at `fa94b32` (baseline) | tests 2120, pass 2118, fail 0, skipped 2 |
| `npm test` after the first integration | 12 failures: historical projections (the catalog grew), four discovery regressions caused by the new skills' wording, and the certified source-ledger test (public citations do not belong there) |
| `npm test` on the final branch | tests 2123, pass 2121, fail 0, skipped 2 (three new profile tests included) |
| `node product/bin/godskills.mjs validate` | verified-content, 103 skills, releaseId `06e4a5814daf0be3b6f394aa01319c023915a293fa1138d1ca37a14a10758e7d` at the time of this record |
| `export`, then unzip outside the repository and `validate` the relocated copy | verified-content, 103 skills, same releaseId; archive SHA-256 `60133748cb6d837d39d5ebdd9dbb28b9062d6dacd467dbb26487c970f367e807` (archive kept outside the repository, not published) |

## How the failures were resolved

- Historical gold: a new named addition fixture, `tests/helpers/universal-lunari-pack-20261102-v1.json`, pins the ten new catalog records by value; the historical projection removes exactly those before the older comparisons. No older fixture or gold changed. The release-count assertion now adds the declared ten.
- Discovery regressions: new-skill trigger wording changed and one new skill was renamed (see `review.md`, changes after the review). No existing skill's metadata and no discovery code changed.
- One protected test query changed: `'days job'` became `'days anyway'` in the isolated-cue test, because "job" is now a real metadata term. The replacement returns nothing on both the old and new catalogs. This is a change to an existing test and is called out for review.
- Public citations moved to `provenance/public-citations-20261102.jsonl`.

Not run: a matched agent comparison, any live model call, installation into an agent's skill directory, or a Linux/WSL relocated export.
