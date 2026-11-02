# Redistribution audit: the Lunari everyday profile, 2026-11-02

Shipping skills inside Lunari One to every user is distribution, not personal use. This audit checks each of the 27 skills named in `profiles/lunari-one-everyday.surface.json` against what its own `skill.json` provenance records, `provenance/source-ledger.jsonl`, `provenance/public-citations-20261102.jsonl`, and the repository's recorded source decisions. It is not legal advice or a legal clearance; it is a record of what the evidence in this repository shows, with doubt resolved towards exclusion.

## Rules used

- **clear:** first-party writing only, or public works cited as concepts with no copied text. Methods and ideas are not what licences protect; copied prose, templates and code are.
- **needs attribution, attached:** a third-party skill source informed the method as a pattern, no prose was copied, the source's licence is recorded as permissive (MIT or Apache-2.0) in the skill metadata or the repository's recorded source decisions, and the shipped `skill.json` names the source repository, commit and path. Attribution travels with the skill because `skill.json` ships inside every skill directory.
- **exclude until checked:** any source the metadata records as licence unknown or unresolved, share-alike, only a "licence hint", or still held for rights review. These stay in the pack and remain findable, but Lunari One should not surface them to everyone until the hold is closed.

The upstream source packs themselves are never redistributed; only the independently written skill directories are.

## Verdicts

| Skill | Verdict | Basis |
| --- | --- | --- |
| `weekly-planning-and-life-admin` | clear | original, first-party (this branch) |
| `personal-occasion-writing` | clear | original, first-party (this branch) |
| `self-directed-learning-plan` | clear | original; Dunlosky et al. 2013 cited as a concept, named in the reference file, no text copied |
| `everyday-routine-and-habit-design` | clear | original; Gollwitzer cited as a concept; WHO pages are pointers only, no WHO text restated |
| `household-money-organisation` | clear | original, first-party (this branch) |
| `trip-planning-and-travel-logistics` | clear | original, first-party (this branch) |
| `job-application-materials-and-interview-preparation` | clear | original; situation-task-action-result is an unowned public convention |
| `personal-outreach-and-introductions` | clear | original, first-party (this branch) |
| `image-generation-brief-and-iteration` | clear | original, first-party (this branch) |
| `everyday-option-comparison-and-purchase-decision` | clear | original; adapts a first-party method (vendor evaluation) |
| `interpersonal-understanding-and-dialogue` | clear | provenance lists only first-party product skills |
| `voice-style-calibration` | clear | first-party authoring ledgers; the 10-15 lane-a ledger states no acquired-source prose or warehouse bodies |
| `imaginative-concept-development` | clear | same first-party authoring ledger as voice calibration |
| `eternities-oracle` | clear | rewritten from the historical first-party skill |
| `eternities-orpheus` | clear | rewritten from the historical first-party skill; lane-a addition first-party |
| `jurisdiction-aware-contract-review` | clear | the one inspected source was rejected as method evidence; the method is original |
| `venture-falsification-and-planning` | clear | rewritten from the historical first-party skill |
| `narrative-structure-and-revision` | needs attribution, attached | pattern sources msitarzewski/agency-agents (MIT, named in skill.json) and haowjy/creative-writing-skills (Apache-2.0 root licence, no NOTICE file, recorded in `artifacts/qualification/cohesive-product-20261015/lane-d/SOURCE-DECISIONS.md`); skill.json names both with commit and path. Gap: skill.json does not name the Apache-2.0 licence for haowjy |
| `eternities-beacon` | needs attribution, attached | pattern sources jeremylongworth-source/AgentSkills (MIT in skill.json), cloutdesk/agents (MIT, recorded in the lane-d source decisions), coreyhaines31/marketingskills (MIT in skill.json). Gap: skill.json does not name MIT for cloutdesk |
| `pricing-and-packaging-experimentation` | needs attribution, attached | pattern source alirezarezvani/claude-skills, MIT named in skill.json |
| `customer-support-triage-and-resolution` | needs attribution, attached | pattern source anthropics/knowledge-work-plugins, Apache-2.0 root notice named in skill.json |
| `cashflow-forecast-scenario-integrity` | needs attribution, attached | pattern source GAJETOso/financeskills, MIT named in skill.json; two official US government pages cited as references |
| `eternities-logos` | exclude until checked | a bundled DRAFT conditional method draws on "six distinct conversion-router source identities" that its own metadata says "remain separately held for rights and access review"; the EvoScientist/EvoSkills pattern source also records rights holds as nonterminal |
| `eternities-athena` | exclude until checked | its conditional reference's pattern source (Owl-Listener/designer-skills) records "rights/access and historical context holds remain unresolved" |
| `eternities-chorus` | exclude until checked | one pattern source, easedup/educator-skills, is recorded "License unresolved" |
| `evidence-linked-learning-design` | exclude until checked | pattern sources include GarethManning/education-agent-skills under a CC-BY-SA-4.0 root notice (share-alike) and easedup/educator-skills, licence unresolved; ynulihao/AgentSkillOS rights unreviewed |
| `scene-continuity-and-coverage` | exclude until checked | both pattern sources (62656456/ai-film-skills, ilkaydemiralay/vision_art_creator) carry only a "license hint", not an observed notice |

## Counts

- clear: 17 (the 10 new skills and 7 existing)
- needs attribution, attached: 5
- exclude until checked: 5 (kept out of the profile's `surface` list, listed under `pendingRightsCheck`)

## What would move the excluded five

- For each held source, read its pinned licence file and decide whether the pattern use needs anything. If a held source cannot be cleared, the conditional reference that used it can be removed or rewritten without it in a new reviewed version; the rest of the skill may then be clear. That is a change to an existing skill and needs its own review.
- The two attribution gaps (haowjy's Apache-2.0, cloutdesk's MIT) are one-line additions to existing `skill.json` notes. They were not made here, because this branch leaves existing skill bytes unchanged.

## Limits

- This audit read the shipped metadata and the repository's recorded source decisions. It did not re-read upstream licence files in the warehouse, and it did not check embedded third-party assets inside upstream packs.
- "Clear" for first-party skills assumes the earlier authoring ledgers are accurate; their own reviews are separate evidence.
- The WHO pages may carry a non-commercial share-alike licence; nothing from them is reproduced, only linked, so the verdict does not depend on it. If a later version quotes WHO guidance, check its licence first.
