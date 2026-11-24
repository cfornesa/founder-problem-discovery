# Generation reset: design note

Issue: #148 (design). Build: #149 (held until the owner rules on this note). Related: #147 (unlock all sets, separate change).
Base: `main` at `461de996b650c358c43e5ef684f0f7cfb0a61170`. Author: Claude Code. Date: Nov 24, 2026.

**Status of this note.** Rulings are marked **RULING**. Everything else is a **PROPOSAL** until the owner rules on it. Nothing here changes code.

## 0. Assumptions and record/code disagreements

Assumptions:
- A1. "The earlier shape" means the single-call generation of commit `79b7c82` (Nov 13). I read it as the shape that produced the Nov 9 and Nov 13 sets.
- A2. Model price constants stay as in code (`mistralInputUsdPerMillion` 0.15, `mistralOutputUsdPerMillion` 0.60), and the reservation estimate stays 4 bytes per token.
- A3. The article pool, Brave fallback, run lock, monthly allowance and diagnostics tables are not touched.

Disagreements between the record and the code (each needs an owner decision or a later record fix):
- D1. The earlier shape was **not** lane-free. At `79b7c82` the one prompt already said "target N% from Interest and Project", validation dropped `bad_lane`, and `selectWeekWithSteering` and `withinTargetMix` picked by quota. So the reset is a forward design. A git revert would keep the fit-target fault.
- D2. At `79b7c82` the floor was 8 problems across 3 places, and the set was `partial` if fewer than 12 or if the lane mix missed. Today the floor is 4, but `partial` still fires below 12 and on lane mix (`src/server.js` line 1462). The Nov 22 ruling says 12 is an aim, not a gate. Code still treats 12 as a label gate.
- D3. The place floor (2 or 3 places in the saved set, `floor_failure`) is enforced after generation today. The standing terms in the ruling list only a set floor of 4. See open question Q4.
- D4. The public feed (`src/public-pages.js` line 32) requires more than the list in the task: it also requires non-empty `gate_facts`, and at least one source with a title and a valid link. It needs at least 4 qualifying cards per set. See Q5.
- D5. `docs/04-srs.md` says one problem can be deleted on the "latest set version only" and defines the share slider (50 to 90) and the Lane term. The ruling on lanes and issue #147 both need SRS amendments. This note does not edit the SRS.
- D6. `perRunMoneyBudget` (0.03) and `perRunCallBudget` (11) did not exist at `79b7c82`. They were added Nov 18 (`1caadbb`).

## 1. The old path (Nov 9 to Nov 13)

Commits read: `79b7c82` (Nov 13, last commit I treat as "old"), `5b9cb7a^` (parent of the staged build, same shape plus Nov 14 to 17 fixes: diagnostics `4b227d8`, contract `ef3316d`, `3bb9fe7`, place fallback `9b34db0`), `9981f24` (Nov 11, cadence and profile share), `c225051` (Nov 10, problem-first cards), `242188f` (Nov 13, quality gates).

What it asked the model for:
- **One call per attempt**, up to **3 attempts**. Each call returned `{problems:[...]}`: a full set of **16** problem objects. Each object carried title, whoHasIt, statement, direction, first move (action, target, minutes), sourceIndex, lane, geography, factRefs, tags and **three options** (strong, unusual, wild) with tags and intent.
- Output limit: `maxOutputTokens`, default 10000.
- Profile input: the whole profile (summary, skills, workHistory, education, traits, interests, projects, limits, labelled facts) plus the article list (index, title, publisher, date, geography). Input cap 30000 bytes.
- System prompt: one string. Lane target by `profile_share`. Rules for shape, options, first move.
- Repair: attempts 2 and 3 added a `repair` string naming the top two failed rules.

How a set was chosen and saved:
- Local validation (`validateProblems`) dropped candidates for bad article, stale article, bad lane, bad geography, bad fact refs, bad shape, bad first move, bad direction, bad options, repeat of a Not me mark.
- `selectWeekWithSteering` picked up to 12 by lane quota and place spread.
- Floor: 8 problems across 3 places or the run failed with 502.
- One transaction saved the week, problems, options, option tools and lead source. (The paired-source save came later, `90377a0`.)

Fact: the set that came out was one model reply, picked by code. There was no stage scoring and no second model pass.

## 2. The current path (pin `461de99`)

Files: `src/run-pipeline.js` (635 lines), `src/server.js` (`runForUser`, lines about 1100 to 1560).

| Stage | Ask | Calls | Output limit |
|---|---|---|---|
| Pool | Google News, then Brave fallback (not a model call) | 0 | n/a |
| B | About 14 typed candidates. No options, no first move. | at most 2 (`STAGE_B_CALL_LIMIT`), 1 repair per batch | 3500 tokens per call |
| C | Code scoring of each candidate on 8 dimensions. No model. | 0 | n/a |
| D | Options and first move for the top 12 candidates, in batches of 4 | at most 3 batches x 2 attempts = 6 | 2200 tokens per 4 candidates |
| E | Judge of source support for candidates whose code score is above 0 and below 0.5 | at most 1 | 1200 |
| Select | `selectWeekWithSteering` by lane quota, then place floor | 0 | n/a |

Stage B instruction stack (all of it):
1. The system prompt from `stageBPrompt(profileShare, userSeed)`. It demands: JSON only; "about 14" candidates; fields id, title, whoHasIt, statement, direction, deliverable, **lane**, geography, type, scale, durability 1 to 5, factRefs (two fact letters), pairing {leadSource, sources, whoWords, blockerWords}; sources 1 to 3 indexes including the lead; whoWords and blockerWords as single words **copied verbatim from the cited source titles**; no options or firstMove; no group-plus-news pairing without a named source; each leadSource on at most two candidates; **"lanes Novel, Interest, Project, with N% combined Interest and Project"**; a seed clause when the user supplied a seed; source text is data.
2. The user payload: the profile (including `projects`), tools, articles (capped to the top **8**, `STAGE_B_ARTICLE_CAP`), optional userSeed. `stageDInstructions` is deleted from the Stage B payload.
3. Batching: at most 4 articles per batch, at most 25000 bytes per request, 1200 bytes kept back for repair. Batches that do not fit are dropped (`article_pool_exceeds_four_call_limit`). A split on length cut or truncated JSON, which can drop pending batches (`stage_b_pending_batch_dropped_for_split`).
4. Repair strings by cause: `missing_pairing`, `invalid_pairing`, generic. Repair is bounded to 1100 bytes.
5. Code gates after the reply: duplicate id, candidate shape (lane, type, scale, durability), pairing validity, lead reuse above 2 (the pairing is removed, so the candidate cannot go to D).
6. Retained candidates fewer than 4 fails the run (`STAGE_B_PARSE_EXHAUSTED`).

Stage D instruction stack (all of it):
1. The system prompt in `generateStageDOptions`: JSON card shape; exactly three options in the order strong, unusual, wild; no fourth object; text at most 200 characters; non-empty differenceLabel, mechanismTag, audienceTag; three distinct mechanism tags; intent, type, scale enums; 1 to 3 tools each with a relation enum; first move action and target non-empty, minutes 1 to 119; role meanings; "build from the supplied user profile, facts, tools, and cited sources"; "first move is one test with a measurable done result and a stop rule".
2. `payload.stageDInstructions`, composed by `composeGenerationGateInstructions`: `dimensionInstruction` (literal enums, durability, an example problem object), `shapeInstruction` (profile-supported option shapes; at least one option must match both option shape and paired profile evidence), `factInstruction` (cite the stored fact that best names the user's knowledge), `firstMoveInstruction` (must use one of 12 literal done-result phrases such as "done when", "record", "a list"), and a restatement of the three-option rule.
3. The payload also carries the full profile, tools and candidates (batch of 4) and `sources` as a title list.
4. Repair strings by cause: `candidate_coverage`, `option_roles`, `option_shape`, `option_mechanisms`, generic.
5. Code gates: card coverage; role order; null-role fourth option stripped; per-field option shape; first move shape; distinct mechanism tags. Normalization of enum case. After D, `scoreCandidate` runs again with the first-move gate, the shape gate (`passesShapeGate`), the fact gate and others.
6. Every batch failing fails the run (`STAGE_D_PARSE_EXHAUSTED`). A failed batch drops its 4 candidates.

Lane system and quotas:
- `lane` is a required field in Stage B (`Novel`, `Interest`, `Project`), a NOT NULL column with a CHECK in `problems`, and a filter dimension (DESIGN P9).
- `targetLaneQuotas(count, profileShare)`: open (Novel) is `round(count*(100-share)/100)`, clamped to 1 to count-2. The profile part is split Interest = ceil(half), Project = floor(half).
- `withinTargetMix`: each lane within 1 of its quota.

Every place `profile_share` shapes output (pin):
1. `db-schema.js`: `run_settings.profile_share`, default 60, check 50 to 90.
2. `/api/settings` PUT validates it; `settingsPayload` returns it; `saveProfileShare` (via `profile-loop.js` line 280) writes it. A scheduled follow-up answer can offer a new share value (share offer, SRS line 117).
3. `runForUser` reads it (line 1134) and passes it to `runStagedGeneration` as `profileShare`.
4. `stageBPrompt` prints it into the prompt as a lane percentage.
5. The `lanePass` field in the attempt report uses `withinTargetMix`.
6. `selectWeekWithSteering` and `selectWeek` use it to pick the set (lane quotas, with a one-step slack and a fallback fill that ranks by lane need).
7. `partial` is set when `!withinTargetMix(...)`, so a lane miss alone relabels a saved set partial.
8. The run report returns `profileShare` and `lanes`.
9. The Project lane anchors on the profile `projects` section, which Stage B and D both receive in full.

Where constraints stack and fail runs (evidence is in `run_diagnostics` and issue history; I did not re-run anything): a Stage B ceiling of 2 calls with a split rule that can drop its own pending batches; an article cap of 8 against a pool floor of 60 articles; verbatim single-word pairing that code scores against titles (zero score removes a candidate from D); six separate failure causes in D; lead reuse; the lane mix; the place floor.

## 3. The reset shape (PROPOSAL, except where marked RULING)

Principle (RULING, Nov 24): the profile is context. Generation returns toward the single-reply shape.

**Remove:**
- The `lane` field from the prompt, validation, selection and saving; `targetLaneQuotas`, `withinTargetMix`, `selectWeek` lane logic.
- `profile_share` as a selection force and as a prompt percentage.
- Stages B, C, D and E as separate asks; the Stage B batch splitter, the 8-article cap, the two-call limit, the lead-reuse rule, the verbatim-word pairing and its code score.
- `composeGenerationGateInstructions` and the phrase-based gates behind it (`passesFirstMoveGate` phrase list, `passesShapeGate` profile-pattern match, fact gate).
- The `projects` profile section as an input anchor.
- The `partial` state caused by count or lane mix (see Q3).

**Keep (RULING, the standing terms):** the $0.03 model cap; the set floor of 4 (below it the run fails); 12 as the prompt's aim only; the article pool and Brave fallback; async manual runs; the paired-source save; diagnostics rows. Also kept (PROPOSAL, no ruling needed because they are not shape forces): the Not me repeat check, the privacy check on search queries, the run lock, the monthly allowance, and temperature 0.2 (RULING).

**The reset call (PROPOSAL):**
- One model call returns `{problems:[...]}` for about 12 candidates. Each candidate is already complete: title, whoHasIt, statement, direction, deliverable, first move (action, target, minutes), geography, `pairing` as `{sources:[indexes], lead}` (the 1 to 3 supporting articles), factRefs, type, scale, durability, and three options with roles.
- The prompt is short. It lists the fields and the three option roles. It says: source articles are evidence; the profile is background and must not be the reason for a problem; do not build more than one problem from the same profile section; start from people who have the problem. No percentages. No composed gate text.
- Profile payload: summary, skills, workHistory, education, traits, interests, limits, facts, geography, tools. **No `projects` section** (Q1).
- Articles: the pool as found, one list, up to the existing 30000-byte input cap. If the pool is larger, the list is cut by rank before the call. This is the only input bound.
- One repair attempt: if the reply fails the save check for fewer than 4 candidates, one second call names the failed field classes and asks for a full fresh set. No batch splits.

**What a candidate must hold to save (PROPOSAL, matching the feed's rule in `src/public-pages.js`):**
problem (title, whoHasIt, statement), direction, deliverable, first move (action, target, minutes as an integer 1 to 119), paired sources (1 to 3 article indexes that exist in the pool, each with a link), three options with the roles strong, unusual, wild (each with non-empty text of at most 200 characters), and the `type`, `scale` and `durability` enums the stored card needs. Plus: not a Not me repeat. Anything else the old gates checked (phrase lists, option shape vs profile, direction length, mechanism distinctness) is dropped as a save condition.
A candidate failing this check is dropped and counted in diagnostics. The run saves all that pass, in model order, up to 12. Fewer than 4 passing: the run fails and saves nothing.

**Selection:** none by lane. Order is the model's order, after removing exact duplicates by source and title. Place spread is not a force (Q4). The steering switch is Q2.

**Fields kept for old rows:** the `lane` column stays in `problems` for saved sets (and is set to a fixed legacy value for new rows, because the column is NOT NULL with a CHECK). A later cleanup can drop it. This avoids a data migration in the reset.

## 4. Settings contract (PROPOSAL)

User-facing run settings today: Days between runs, Profile share, Steering switch, Appearance. Plus the fixed model temperature.

| Setting | Bears on output after reset? | Treatment |
|---|---|---|
| Temperature 0.2 | Yes | **RULING: stays.** Met by construction: one constant in `askModel`. The reset adds no second place that sets it. |
| Days between runs (1 to 30) | No. It sets when the next run happens, not what it returns. | Met by construction. Unchanged. |
| Appearance | No | Unchanged. |
| Profile share (50 to 90) | It has no honest meaning once the profile is context only. Any use of the number is a fit target again. | **Open question Q1.** Recommendation: retire the slider from the settings page and the share offer, and stop reading the value. Keep the column for old data. |
| Steering switch | Yes, if on: it ranks the pool by tags from past decisions (needs 10 decisions). | **Open question Q2.** A ranking by the user's own decisions is a different force from the profile. It still reorders what the model returned. |
| Run cap $0.03, set floor 4 | Yes | Checked before save in code (RULING terms). |
| Aim of 12 | Yes | A prompt aim only. Not a gate (RULING). |

Rule for the build: a setting is either (a) met by construction, (b) checked before save with a failing run if it cannot be met, or (c) retired. No setting is "met by being logged".

## 5. Cost shape

Constants (from `src/server.js`): 0.15 USD per million input tokens; 0.60 per million output tokens; 4 bytes per input token; input cap 30000 bytes (7500 tokens); output limit 10000 tokens (the old default; `AI_MAX_OUTPUT_TOKENS`).

Reservation for one reset call, worst case: input 7500 x 0.15 / 1e6 = 0.001125; output 10000 x 0.60 / 1e6 = 0.006. Total **0.007125 USD**.

| Shape | Calls per run | Worst-case reservation total | Against 0.03 |
|---|---|---|---|
| Reset, one call, no repair | 1 | 0.007125 | 24% |
| Reset, with the one repair call (**proposed maximum**) | 2 | 0.014250 | 48% |
| Reset, three calls (not proposed) | 3 | 0.021375 | 71% |
| Pin, staged, worst case (B: 2 x 0.003038; D: 6 x 0.002445; E: 1 x about 0.0008) | up to 9 | about 0.0216 | about 72% |

Notes:
- `callForUser` checks `runBudget.reservedUsd + reservation > 0.03` before each call. Reserved money is replaced by the real cost after each reply, so the running figure is the sum of real costs plus the next reservation. Real cost is usually far below the reservation.
- With two calls the largest value the check can see is 0.007125 (second reservation) + 0.007125 (first call at full spend) = 0.01425. The cap is not at risk.
- `perRunCallBudget` can fall from 11 to 2. `monthlyRunCallLimit` (30 runs x calls per run) falls with it. This frees monthly call room. (PROPOSAL.)
- If 10000 output tokens is too small for 12 complete cards, the model reply is cut (`finish_reason` length). The proposal is: treat as a parse failure; the one repair call asks for 8 cards. Evidence for the 10000 figure: the old path returned 16 cards in this limit, but I did not re-measure. See Q6.

## 6. Open questions for the owner

Q1. **Profile share slider and the `projects` section.** Recommendation: retire the slider and the share offer; do not send `projects` to the model. Why: any share number is a fit target, and `projects` was the anchor for the Project lane. What would change it: if you want the founder's projects to appear as context for "why you" lines only, we send `projects` with the instruction not to build a problem around one project. Cost: a small risk of the same overfit.

Q2. **Steering switch (graph weighting).** Recommendation: retire it for now, keep the column and data. Why: it is a selection force, it needs 10 decisions, it is dormant by default, and it reorders by tags the model made. With order equal to the model's order, there is nothing to steer except by dropping cards. What would change it: if you want decisions to affect what appears, a ranking that applies only when more than 12 valid candidates exist is the smallest honest version.

Q3. **The `partial` label.** Recommendation: drop it for count and lane reasons. A saved set with 4 to 11 problems is a normal set; the page shows the count. Why: the ruling says a run that cannot meet the settings fails, not saves under a partial label, and 12 is not a gate. What would change it: if you want a visible note for sets below 12, that is a display line, not a state. Old `partial` rows stay as saved.

Q4. **Place floor (2 or 3 places in the saved set).** Today it can fail a run after the model has cost money. Recommendation: remove the place floor from the save gate. Keep the pool check before the model call (3 places, or 2 with 60 articles and no failed queries), because that is free. Why: the standing terms name only the set floor of 4. What would change it: if a one-place set would harm the Curious Visitor feed, add a soft note.

Q5. **Feed `gate_facts`.** The feed hides a card with no stored gate facts. Recommendation: the prompt asks for 1 or 2 fact references per problem as the "Why you" line; the save gate does not require them. Cards without them save but do not show in the public feed. What would change it: if feed completeness must equal save completeness, then require one fact reference, which makes the profile a mild gate again.

Q6. **Output limit and card count.** Recommendation: 10000 tokens for one call, aim 12, repair asks for 8. What would change it: a test of 12 complete cards on the live model that shows a length cut; then the aim becomes 10, not a second call.

Q7. **Existing `lane` column and "lane" filter in the UI (DESIGN P9, SRS glossary).** Recommendation: keep the column and the filter for saved sets. Hide the filter control when a set holds only the legacy value. Why: no data migration in the reset. What would change it: you want the lane word gone from the product now.

Q8. **The Stage E support judge.** Recommendation: remove. Why: it runs on the code's word-overlap score of a pairing the reset no longer asks for. What would change it: if source support is a quality risk, add a single check that the lead article title shares a word with the problem statement. That is code only, no model.

## 7. Acceptance criteria for the later build (PROPOSAL)

Curious Visitor (reads the public feed):
- A new set shows cards with problem, direction, deliverable, first move, sources with working links and three options with roles. Feed output is unchanged for sets already saved. A set with fewer than 4 qualifying cards does not show.
- The feed text does not describe a lane or a profile share.

Tinkerer (runs and decides):
- A manual run uses at most 2 model calls and at most 0.03 USD reserved. The diagnostics rows show calls, cost, and the drop counts.
- A run that cannot produce 4 complete problems fails with a plain message, saves no set, and is refunded as today for failed runs (the Nov 18 refund rule, `9967028`).
- A saved set never carries the `partial` label for count or lane reasons.
- Temperature is 0.2 in every model call.
- The run settings page shows only settings that have an honest effect (Q1 and Q2 rulings).
- A set is not skewed toward one profile section: the build includes a test with a profile that has a strong `projects` section and checks that no more than 3 of 12 problems cite the same fact. (Test threshold is a proposal.)

Aspiring Creator (acts on a set):
- Every card keeps three options, the first move, and the deliverable. Decisions, chips, ratings and edits work on the new set the same as on the old.
- Problems read problem-first. A card does not open with the user's profile.

Existing users and saved sets:
- Saved sets, their lanes, their `partial` state and their profile-share value stay readable and unchanged. No data migration, no deletion.
- A user with a stored share value of 50 to 90 is not asked to change it. The value is ignored by generation.
- Issue #147 (unlock all sets) is independent and can ship before or after.

Must not break:
- Per-user authorisation on every problem write (404 for another user's problem).
- The $0.03 per-run cap and the $1.00 monthly cap, enforced in code.
- The monthly run allowance and the refund of failed runs.
- Profile text never in search queries (`hasNoProfileText`).
- The async manual run and the poll endpoint; the scheduled run path; the run lock.
- The article pool, the Brave fallback, and the pool diagnostics.
- The paired-source save (`problem_sources`, lead first, at most 3).
- Diagnostics rows for each attempt.
- The public feed rule and the privacy note.

Verification the build must show: a run on the fixtures path and one real-provider run reported separately; the reservation figures from diagnostics; a failed-run case; a saved-set read of an old set after the change.
