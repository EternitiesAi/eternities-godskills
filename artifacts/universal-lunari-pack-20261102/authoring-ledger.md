# Authoring ledger: universal Lunari pack, 2026-11-02

Author: Claude Opus 5.5 (claude code, lunari one's engineer), on branch `universal/lunari-pack-20261102` from `fa94b32`.
Purpose: dom asked to "further universalize" Godskills so it serves everyone who uses Lunari One. The gap audit is `docs/universal/GAP-AUDIT-20261102.md`.

## What was written

Ten new skill directories under `product/skills/`, each an entrypoint `SKILL.md`, a `skill.json` and one reference file. All prose is original. No warehouse source body, third-party skill pack, template or prompt collection was read or copied for them. No code, scripts or executable content.

| Skill | Category | Method basis | External sources |
| --- | --- | --- | --- |
| weekly-planning-and-life-admin | personal | original; general planning practice | none |
| personal-occasion-writing | writing | original; spoken-pace range labelled a rough common guide | none |
| self-directed-learning-plan | education | original; recall and spacing | Dunlosky et al. 2013 (concept citation, not retrieved) |
| everyday-routine-and-habit-design | personal | original; implementation intentions; health safety routing | Gollwitzer 1999 / Gollwitzer and Sheeran 2006 (concept citation, not retrieved); WHO fact sheet and 2020 guidelines (pointer only, retrieved, hashed) |
| household-money-organisation | finance | original; no budgeting rule adopted | none |
| trip-planning-and-travel-logistics | personal | original | none |
| job-application-materials-and-interview-preparation | personal | original; situation-task-action-result is a public convention with no single owner | none |
| personal-outreach-and-introductions | social | original; follow-up timing labelled a norm | none |
| image-generation-brief-and-iteration | design | original; no tool-specific syntax | none |
| everyday-option-comparison-and-purchase-decision | personal | original; adapts the first-party vendor-evaluation separation of mandatory and weighed criteria | first-party only |

All four public works are recorded in `provenance/public-citations-20261102.jsonl`, not in `provenance/source-ledger.jsonl`: that ledger is reserved for certified warehouse source records (a test binds every row to `artifacts/release-one/source-records.jsonl`). The two WHO pages were retrieved and carry content digests (`extractionMode` `pointer-only`); the two literature works were cited but not retrieved, so they carry no digest rather than an invented one.

## What was not done

- No matched agent exercise, no performance comparison, no user test. The `instruction-reviewed` maturity field is required by the validator; its meaning here is bounded by `review.md`, which records a single independent document review by a separate agent. dom's lunari session review has not happened yet.
- No clinical, financial-regulatory, legal or immigration review of the boundary sections. They route those questions to qualified sources; they were not checked by a professional.
- No existing skill's bytes were changed. A new primary category, `personal`, was added to `product/taxonomy.json`.
- No discovery code was changed.
