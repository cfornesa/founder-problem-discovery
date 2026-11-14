# Your Kind of Change — Phase 4, Round 2 Consolidation v1

Date: 2026-11-14. This document stands beside the Round 1 consolidation (`ykc-phase-4-simulation-consolidation-v1.md`). It does not edit it.

**Honesty note, in the owner's framing: these are simulated users, not real users. Round 2 is a good-faith testing method on a bootstrap budget. No public claim may rest on it.** A talk with a real founder that contradicts a walk amends the walk record.

## What Round 2 was

Fourteen new simulated-user walks, one per context, each keeping an original persona function (P1–P7) for comparison with Round 1: Bangalore (P1), São Paulo (P2), Lagos (P3), Manila (P4), Cusco (P5), Taitung (P6), Apia (P7), Jakarta (P1 + employed/stealth modifier), Nairobi (P5), Mexico City (P2), Taipei (P7), Seoul (P3), Tokyo (P6), Shanghai (P1). Eight evaluator reviews: five desk reviews done earlier (business; evidence and sources; privacy and security; AI engineer; reliability and QA) and three browser reviews done on the live surfaces on 2026-11-14 (accessibility specialist; product designer; web developer — full text in `ykc-phase-4-round-2-eval-designer-webdev-accessibility-v1.md`; the desk five in `ykc-phase-4-round-2-eval-business-evidence-privacy-v1.md` and `ykc-phase-4-round-2-eval-ai-reliability-v1.md`).

Every walk ran the steward protocol on the shared test account: snapshot, full replace with persona-only material, field-by-field proof that no snapshot value remained, one Run press, walk only if a set saved, restore and field-by-field verification. Isolation and restore passed in all fourteen walks. No walk changed a setting. No walk acted on a carry-over card (one incident in Apia is recorded in the Round 1-era notes and in the walk record; it is not repeated here as a Round 2 protocol failure of the later walks, which all held the line).

## The headline result

**Fourteen walks. Zero persona sets saved.** The run path failed fourteen times out of fourteen, in four different shapes:

| Failure shape | Walks | Count |
|---|---|---|
| Source pool death, banner with counts | Bangalore, São Paulo, Lagos, Manila, Cusco (12 of 12 searches failed) | 5 |
| Pool found too few places | Apia (80 articles, but only 2 of the 3 required places) | 1 |
| Floor failure, banner with a "Last attempt" counts line | Jakarta, Mexico City | 2 |
| Generic banner, no counts, no line | Nairobi, Taipei | 2 |
| Total silence: no progress line, no banner, no set after a full ten-minute wait | Taitung, Seoul, Tokyo, Shanghai | 4 |

Two of these walks reached generation and produced the richest evidence of the round. Jakarta's final attempt made 1 candidate, which failed eight checks at once. Mexico City's final attempt made 16 candidates, and all 16 failed the shape check, the first-move check, and gates G3 and G4 at the same time. The tool-access failure class that the Prompt 04 fix addressed did not recur in either line.

Round 1's eight walks also saved zero sets. Across both rounds, no simulated user has ever received a fresh set from the current build. Every card-level judgement in the programme still rests on the one real set the owner already has.

## Shared findings

**R2-S1 — Extraction silence is total.** In all fourteen Round 2 walks, and in all eight Round 1 walks, a pasted profile produced "No profile changes wait for you." and forced a full hand rewrite of about a dozen fields. It did not matter what language the paste was in. This is the single most repeated finding in the programme. Three candidate causes stand in the code review (a masked error, an 8-per-month profile-call cap the rounds may have reached, an empty-but-valid model output). None is logged. None is proven.

**R2-S2 — One user act, four failure surfaces.** The same press produced a counts banner, a floor banner with counts, a plain banner with nothing, and silence. A user cannot learn from any of these what happened, whether their profile was used, or what to do next. The silent shape is the worst: four personas each waited ten minutes with no sign the press had registered.

**R2-S3 — Privacy is sound in behaviour and absent in words.** Confirmed by Lagos, Jakarta (stealth), Seoul, and Tokyo directly, and by the privacy desk review. The full inventory of privacy wording on the product's screens is: a public-page switch (off), a line naming where the public page would live, and the steering lines. No screen states in words that a profile, a set, or a pick is private by default, or what a public page would show if switched on.

**R2-S4 — Non-English profiles are stored and shown exactly.** Seven non-English profiles (Portuguese; Spanish twice; Mandarin Traditional; Korean; Japanese; Simplified Chinese) were preserved character for character, accents and scripts intact, through save, display, and restore. This is a clear pass, and it matters for any global claim the product may one day make.

**R2-S5 — The first-activation fault class.** The browser evaluator reviews found, from three chairs, one pattern: the first activation of a control can silently do nothing, and the screen can confirm an act before it happens. Nav buttons intermittently need a second click. The Add-tool control confirms "Tool added." on the first click and adds on the second. Returned page state lags one action behind. The walks met the same class at larger scale in the silent Run press. Full findings: `ykc-phase-4-round-2-eval-designer-webdev-accessibility-v1.md`.

**R2-S6 — Names that promise more than the page gives.** The Interest Gauge, as first presented, shows collapsed tag lists and no said-versus-shown comparison. The Graph page is a searchable list, not a graph. The Run check block speaks in raw drop codes with no legend. Each name is a small honesty debt of the same kind the evidence review flagged for G2: the words say more than the thing does. G2 still checks source titles, publishers, and dates only, not article bodies, so "sources support this problem" remains a claim the product cannot yet make; the honest words are "sources consulted" or "drawn from".

**R2-S7 — The count moved twice with no act to explain it.** Runs-used rose by one in two windows where the walk's own press did not count (8 → 9 across the Mexico City window; 10 → 11 across the Taipei window). Both readings were taken honestly, before and after, by the same protocol that read no movement in ten other walks. The `run_diagnostics` records in the production database carry a trigger and an execution id per attempt. That read can separate a scheduled execution from a manual one and settle both movements. It has not been run. It needs a Codex conversation with working production routes. Until it runs, the movements are unexplained — not guessed at here.

**R2-S8 — The profile and tool surfaces, where a user can reach them, are in decent shape.** All fourteen personas praised the same things Round 1 praised: clear save and undo confirmations, a verifiable restore, labelled fields, a complete danger-section wording. The accessibility review adds: clean landmarks and heading order, a clearly visible focus indicator, rating buttons well above the minimum target size, and visibly strong contrast on body text. The debts on these surfaces are specific, not general: status banners are not announced to assistive technology (WCAG 4.1.3, Major); the Interests list renders as one unbroken string; the h1 is the same on every view; there is no skip link; the profile form clips its own fields and has no Cancel; profile history is 51 versions in one unbounded scroll.

## Persona-specific remnants

- P3 (Lagos, Seoul) and the stealth modifier (Jakarta): the privacy wording gap (R2-S3) is their headline. Seoul adds the sharpest source-ecosystem warning of the round: a search that reads only English sources will miss most of the local problem discussion, which happens in Korean on domestic platforms.
- P4 (Manila) and P6 (Tokyo): load. The hand-rewrite that extraction silence forces is the costliest screen in the product for a low-energy user and for a user who is not confident with computers.
- P5 (Cusco, Nairobi): the pool's three-place rule is a structural risk for place-bound founders. Apia proved it live: a good pool (80 articles, no failed searches) still died because Samoa sources covered two places, not three.
- P7 (Apia, Taipei): the set-level judgement — the thing P7 exists to test — could not be performed. No set arrived. Whether dropped problem families are honoured stays untested.
- P6 (Tokyo) and Shanghai (P1): their context checks (a Strong option that assumes no code and no digital office; cards that assume blocked Western platforms) could not be run. Nothing arrived to check.
- Shanghai's grounding gate passed: the persona was built only from sourced platform facts, and the walk stands as a performed walk, not an ungrounded one. What it could not test is the source gap itself, because the run produced nothing.

## What Round 2 cannot say

- Nothing about card quality on fresh cards. Gates G1–G4 have been sighted only in failure counts (Jakarta, Mexico City), never on a saved card a persona could judge.
- Nothing about the reach line, triage mode, or any other held build. None is built.
- Nothing about willingness to pay, retention, or demand. Simulations cannot show these, and the desk reviews say the same.
- Nothing final about accessibility conformance. A real screen-reader pass, measured contrast ratios, 200% zoom reflow, and mobile widths are all untested — the first two for lack of tools in the environment, the last two because the test browser's viewport could not be changed. Untested is recorded as untested, not as passed.

## What this means for Phase 4

These are recommendations for the owner's ruling. Nothing here authorises a build.

1. **The run path is now the whole question.** Under the core-loop lens, no held feature build (Builds 2–6) can be tested by anyone — simulated or real — until a run can succeed and can fail in words. A reliability-and-surfacing fix lane for the run path (pool resilience, failure evidence on every exit, one consistent failure surface) stands ahead of the held builds in everything but name. The founder talks are not blocked in form — they use the live tool — but a talk can no more judge a fresh set than a walk could, until this is fixed.
2. **The diagnostics production read is the cheapest evidence step left.** It can settle R2-S7, confirm the post-fix drop table on real rows, and show whether pool deaths leave the missing records the reliability review predicted (R1: a pool death writes no diagnostics row). It is read-only. It belongs in a Codex conversation with working production routes.
3. **Extraction silence (R2-S1) is a fix candidate of the same rank.** It fired in 22 of 22 walks across both rounds. Its cause is unproven; the first step is a log, not a rewrite.
4. **The held builds stay held.** Builds 2–6 wait on the talks and on the owner's ruling, as ruled. Round 2 changes their order not at all. It changes what stands in front of them.

## Account state at the close of Round 2

Shared test account: real profile restored, version 51; Figma — Understands the only tool; purposes learning only; places Houston, Texas, United States; handle "test-vision", public page off; share 70; cadence 1; runs-used 11 of 30; newest set the November 13 set (7 cards); Backlog 6 (the Apia-incident rating still stands on that set; the owner's instruction on it is still awaited). The cadence follow-up check (Nov 14, ~02:07 CST) and the tools-lines check (Nov 14, ~09:07 CST) run in their own lanes, as scheduled.
