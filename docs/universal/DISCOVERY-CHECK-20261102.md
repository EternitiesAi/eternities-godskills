# Discovery check: everyday phrasings, 2026-11-02

**Question:** does the pack's offline search (`node product/bin/godskills.mjs search "<request>" --limit 3`) put a fitting skill in its top three for requests ordinary people type, before and after the ten new skills?
**Discovery code was not changed.** Only skill metadata was added. The method is the pack's own `offline-lexical-intent-phrases-v4`.
**Evidence:** `artifacts/universal-lunari-pack-20261102/discovery/` holds the queries, the runner (`run.mjs`), and every top-three result as JSON.

## Two sets, and why they mean different things

- **Visible set (20 phrasings).** Written by the author, with an acceptable-skill list fixed per query before the new skills were written. The author then wrote the new skills' triggers knowing these phrasings, so the "after" figure on this set is contaminated: it shows the triggers cover what the author had in mind, not that discovery generalises.
- **Sealed held-out set (10 phrasings).** Written by a separate Claude Haiku 5.5 agent that was told the life areas but not the skill names, and was forbidden to read the repository. It returned only the file's SHA-256 (`6c1483626b74c7bbabdd8d04e0f38b85ff3492e36ac9ce00e8c86f3a9be4becd`, matched at use). The author did not read the queries until all skill metadata, the review repairs and the profile were final, and changed nothing after. This set is the fairer measure. The brief asked for five held out; ten were used.

**A disclosed change after the held-out run.** The first held-out run (`heldout-after.json`) used the metadata as reviewed. The full test suite then showed that the new skills displaced existing methods on four protected discovery tests, so the author changed trigger wording, moved the bare word "learn" from the learning plan's triggers to its summary, and renamed `personal-outreach-and-follow-up` to `personal-outreach-and-introductions`. Those changes were driven by the existing tests, not by the held-out queries, but they were made after the held-out results had been seen. Both sets were rerun on the final metadata (`after-final.json`, `heldout-after-final.json`): every top-three hit and miss below is unchanged, with the outreach skill under its new id.

Hit rule: the top three contains a skill whose documented scope fits the request. For the held-out set the rule was applied by the author after the runs, to the before and after results together.

## Results

| Set | Before (main `fa94b32`, 93 skills) | After (this branch, 103 skills) |
| --- | ---: | ---: |
| Visible, 20 | 2 / 20 | 18 / 20 (contaminated, see above) |
| Sealed held-out, 10 | 0 / 10 | 7 / 10 |

### Held-out, query by query

| Request (abridged) | Before top 3 | After top 3 | After |
| --- | --- | --- | --- |
| week is a mess, forgetting the bins and the dentist, lay out seven days | vendor-evaluation, agora, hephaestus | weekly-planning, household-money, self-directed-learning | hit |
| something to say at my dad's 70th, nothing cheesy | (none) | (none) | miss |
| start speaking spanish before we go away, no classes, at home | experiment-artifact-lineage, beacon, narrative | experiment-artifact-lineage, trip-planning, beacon | miss |
| bed at 2am, sleep earlier, how do i wind down | atlas, beacon, learning-design | routine-and-habit, household-money, weekly-planning | hit |
| too many direct debits and subscriptions, never know what's due | agora, chorus, customer-support | weekly-planning, household-money, outreach | hit |
| four days free in may with my sister, somewhere warm, not too pricey | audio-dsp, memory-retention, experiment-artifact-lineage | weekly-planning, audio-dsp, memory-retention | miss |
| out of work a year, last job stacking shelves, need to look like i can do office work | experiment-artifact-lineage, product-discovery, counterbalanced-evaluation | job-application, experiment-artifact-lineage, household-money | hit |
| old college mate, ask him to put in a word at his firm | workbook, narrative, agricultural | outreach (introductions), workbook, narrative | hit |
| picture of my dog as a knight, old oil painting, gold frame | (none) | occasion-writing, image-generation, outreach | hit |
| buy a second hand car outright or lease a new one | parametric-design, app-store, localization | option-comparison, parametric-design, self-directed-learning | hit |

### Misses and what they show

- **"something to say at my dad's 70th"** returns nothing before and after: none of its terms matched any skill metadata, while the occasion skill is indexed under "speech" and "toast". Lexical search cannot infer that "something to say at" means a speech.
- **"start speaking spanish ... no classes"** misses the learning skill because the request never says "learn" or "teach myself"; the top results matched incidental words, and "go away" pulled in trip planning.
- **"four days free ... somewhere warm"** misses trip planning because it never says trip, holiday or travel.
- **Visible-set misses on existing skills:** "talk to my roommate about the dishes without a fight" does not reach `interpersonal-understanding-and-dialogue`, and "what should i charge for my freelance design work" does not reach `pricing-and-packaging-experimentation`, before or after. Those are gaps in existing skills' triggers, left unchanged on this branch.

## Side effects kept on the record

- **New noise.** The new skills share everyday words ("my", "every", "plan", "fix"), so they appear in each other's results and in unrelated ones: household money is ranked second for the sleep request, image generation third for "my landing page isn't converting". Ranks two and three are noisier than before for everyday wording.
- **One ranking shift on an existing hit.** "help me write the first chapter of my fantasy novel" had `narrative-structure-and-revision` first before and third after (behind `eternities-logos` and `eternities-daedalus`). It is still a hit, but adding documents changes the term weights (the score uses document frequency), so existing rankings can move. No existing skill metadata changed.

## What this does not show

Search returns candidates for review, not a selection. A top-three hit says the right method is offered, not that an agent would pick it, read it or do better with it. No agent exercise or matched comparison was run. The held-out set is small (10) and one author applied the hit rule.

## Suggested next steps (not done here)

- A small, reviewed set of everyday synonyms in discovery (speech for "something to say", learn for "start speaking", trip for "somewhere ... days free") would address the three held-out misses, but must be tested on a new sealed set, since these ten are now seen.
- Add everyday triggers to `interpersonal-understanding-and-dialogue` and `pricing-and-packaging-experimentation` in a separately reviewed change.
