# Stage 0 scoping — Journal epic #164

Status: SCOPING REPORT. Read-only pass. It changes no code, no ruling, and no issue.
Date: 25 December 2026. Read pin: `main` at `83fab60c510f8df21e94d775e5a67471267fd6f7`.
The fold of the journal feature set into My Own Making is a TEST CLAIM (decision log C-001). Nothing here proves it.

**Grades used.** CONFIRMED: read directly in the repo or the issue record. LIKELY: follows from the record, not observed. ASSUMPTION: my own proposal or inference. INDETERMINATE: not found, or not checkable from the repo and the issues.

**Short answer.**

| Gate condition | What stands | What is missing |
|---|---|---|
| 1. Four validation tests report | Definitions, lines, and a report tool | No test has a report in the record. As written, three of the four cannot run now. |
| 2. Cost-model v2 with nightly runs | Written and merged | Its inputs are partly out of date against today's code |
| 3. Prompt B findings recorded | Recorded in the architecture amendment | Image storage is undecided. The GitHub findings are thin. |
| 4. Host fit test reports | Report merged, host ruled (C-025) | No hands-on test. The new asks were not tested on Replit. |

---

## 1. The gate

Source: issue #92, comment `7056312546`, section 4 "Re-sequencing note (each move is a sequencing choice, not a dependency)", item 4. CONFIRMED.

> 4. **Combined build.** No combined build starts before: the four validation tests report (cross-use, price, retention, Segment-4 reality); cost-model v2 with nightly runs is written; Prompt B records the stack, MCP, GitHub, and image-storage findings; and the host fit test reports. Reason: each replaces an assumption with evidence.

The unpark ruling (issue #164, comment `8078437012`) makes this Stage 0: "The four gate conditions are the epic's first work, in the gate's own order, before any build stage." CONFIRMED. A later note on #92 (comment `8078444860`) says the gate "is not waived and its text is unchanged". CONFIRMED.

Two points about the wording. The gate says the tests **report**. It does not say they **pass**. The record states no rule for what a kill result does to the build (see question 4).

---

## 2. Inventory of the record

| Source | Where it stands | Grade |
|---|---|---|
| Issue #164 body and both comments | Issue | CONFIRMED |
| Issue #92 body and all comments | Issue | CONFIRMED |
| Issues #107 to #115, with amendment comments on #113, #114, #115 | Issues | CONFIRMED |
| Issues #6, #75, #83, #104, #105, #106, #116, #149, #162 (parts) | Issues | CONFIRMED for the parts quoted |
| `docs/combined/decision-log.md` (C-001 to C-025) | `main` | CONFIRMED |
| `docs/combined/inputs/combined-market-synthesis.md` (test definitions, §8) | `main` | CONFIRMED |
| `docs/combined/journal/` (`validation.md`, `srs.md`, `mcp-tools.md`, `architecture.md`, `data-model.md`, `decisions.md`, `build-brief.md`) | `main` | CONFIRMED |
| `docs/combined/architecture-amendment.md` | `main` | CONFIRMED |
| `docs/combined/testing-addendum.md` | `main` | CONFIRMED |
| `docs/combined/host-fit-test-report.md` | `main` | CONFIRMED |
| `docs/cost-model-v2.md` | `main` | CONFIRMED |
| `docs/cost-model-v1.md` | Branch `claude/phase5-architecture-redesign` (`79dccd0`), **not on `main`** | CONFIRMED |
| `docs/04-srs.md`, `docs/systems-overview.md`, `docs/03-business-plan.md`, `docs/01-product-brief.md` | `main` | CONFIRMED |
| `src/server.js`, `src/db-schema.js`, `src/validation-instrumentation.js`, `scripts/validation-report.mjs`, `.replit`, `package.json` | `main` | CONFIRMED |
| Proving protocol and results | Branch `claude/phase5-proving-protocol` (`04cf61d`). Not needed for the gate. Not read in full. | CONFIRMED location |
| Production database, Replit console | Not read | INDETERMINATE |

### 2.1 Findings about the record

1. **The coherence branch is merged.** The record says `claude/combined-docs-coherence` was "pushed, **not merged**" (#92 comment `7056312546`). That is out of date. PR #103 merged it on 21 November 2026 (merge commit `2722f07`). The branch head `18dcba6` is an ancestor of the read pin. **Nothing stands on that branch that does not stand on `main`.** CONFIRMED.
2. Per file, for each `docs/` file that differs between that branch and `main`. In every case `main` is the newer state. CONFIRMED by commit history.

| File | On the coherence branch | Stands only on the branch |
|---|---|---|
| `docs/combined/decision-log.md` | Older (no C-019 onward) | Nothing |
| `docs/04-srs.md` | Older (no `ENT-` block) | Nothing |
| `docs/systems-overview.md` | Older | Nothing |
| `docs/combined/journal/architecture.md` | Older (before #104) | Nothing |
| `docs/combined/journal/data-model.md` | Older (before #104) | Nothing |
| `docs/combined/journal/decisions.md` | Older (before #104) | Nothing |
| `docs/combined/journal/mcp-tools.md` | Older (before #104) | Nothing |
| `docs/combined/journal/srs.md` | Older (before #104) | Nothing |
| `docs/combined/architecture-amendment.md` | Absent | Nothing |
| `docs/combined/host-fit-test-report.md` | Absent | Nothing |
| `docs/combined/testing-addendum.md` | Absent | Nothing |
| `docs/cost-model-v2.md` | Absent | Nothing |
| `docs/design-projects-profile.md` | Absent | Nothing |

3. Issues #107 to #115 cite `claude/combined-testing-addendum` and `claude/combined-host-fit-test` as their sources. Both are merged into `main`. CONFIRMED.
4. `cost-model-v2.md` §1 says C-022 "is not on main yet", and the amendment header says PR #103 is open. Both are out of date. CONFIRMED.
5. `systems-overview.md` says the money cap default is $0.20 and that `AI_MONTHLY_CAP_USD` can set it. The code holds a fixed $1.00 (`src/server.js:39`) and does not read that variable. CONFIRMED.

---

## 3. The four gate conditions

### 3.1 Condition 1 — the four validation tests report

**Stands.**
- The four tests are defined in the market synthesis §8, with signals (section 4 below). CONFIRMED.
- C-001 says they "still gate any settled judgment to fold". CONFIRMED.
- A measuring tool is built and merged (#106, PR #117): table `validation_records`, `src/validation-instrumentation.js`, `scripts/validation-report.mjs`. CONFIRMED.

**Missing.**
- No report for any of the four tests is in the repo or the issues. CONFIRMED (none found). Whether the production table holds rows is INDETERMINATE.
- Nothing in the app or in `scripts/` writes a record. Only the proof scripts in `tests/issue106/` call `recordValidationEvent`. A person cannot enter a result without new code. CONFIRMED.
- The cross-use report counts prompted use toward the 25% line. The definition says "without prompting". The tool shows `unpromptedCrossUsed`, but `proceedAt25Percent` and `killBelow10Percent` use the count that includes prompted use. CONFIRMED in `crossUse()`.
- Simulations cannot fill the gap. The testing addendum §8: "Simulations CANNOT test cross-use rate, willingness to pay, price, or retention." It sends all four tests, Segment 4 included, to real users. CONFIRMED.

**A pass looks like** (ASSUMPTION, because the record gives no report format): one dated report that states, for each of the four tests, the sample, the measured figure, the line it was read against, and one of proceed, kill, between, or indeterminate.

### 3.2 Condition 2 — cost-model v2 with nightly runs is written

**Stands.** `docs/cost-model-v2.md` is on `main` (#105, PR #119, merge `67d575a`). It states the nightly pool: 31 runs per user per month, 4 calls per run, $0.015 per run, $0.20 per month, and a resume pool of 5 passes, 2 calls, $0.03 per pass, $0.08 per month, all under one $1.00 per-user cap (§3.3, §3.4, §4). CONFIRMED.

**Missing.** Nothing for the gate's words ("is written"). The inputs have aged (section 5). CONFIRMED.

**A pass looks like:** the merged file, plus the owner's statement that it satisfies the condition. That statement is not in the record (question 1). INDETERMINATE.

### 3.3 Condition 3 — Prompt B records the stack, MCP, GitHub, and image-storage findings

**Stands**, in `docs/combined/architecture-amendment.md` (rulings C-019 to C-023). CONFIRMED.

| Finding | Where | Text that proves it |
|---|---|---|
| Stack | §6; C-015 | "Database seam. Standard SQL and a connection string." C-015: "The journal features inherit the My Own Making stack, unless the host fit test forces a ruling." |
| MCP | §3 | "Face 2: the MCP server. ... It mounts in the same app process on the same store. It is a route group, not a separate service." |
| GitHub | §3; §9 | "GitHub tokens use the #83 encryption pattern (C-009)." §9 names "The Prompt B stack findings for MCP, GitHub source, and token storage, for the issue pass." |
| Image storage | §6 seam 5; §9 | "A `storage_key` and one small put/get module. The storage choice is a named finding for the fit test and the issue pass. It is not decided here." |

**Missing.**
- **GitHub.** The findings cover token storage. They do not record the sign-in method, the token scopes, rate limits, or the volume of activity per user. The journal `architecture.md` §4 adds only "read-only scopes". CONFIRMED absence in the files read.
- **Image storage.** It is not decided. #111 says "The storage backing is chosen at build time under the C-023 storage seam", so this does not need a decision in Stage 0. CONFIRMED.
- **Image storage, a gap in the finding.** The amendment says image storage has no home. The app already stores one photo per profile and per project in its own database (`owner_photos.bytes`, `src/db-schema.js:98`; SRS line 206). Neither the amendment nor the host report weighs this as an option for entry images. CONFIRMED.
- **MCP.** No MCP library is in `package.json`. Whether to add one is not recorded. It would need the written reason in `AGENTS.md` §3.4. CONFIRMED.

**A pass looks like:** the amendment as it stands, accepted by the owner (question 2). INDETERMINATE until then.

### 3.4 Condition 4 — the host fit test reports

**Stands.** `docs/combined/host-fit-test-report.md` is on `main` (PR #122). The owner ruled on it: C-025, "the combined product stays on Replit under C-015 as the standing default." #116 is closed with the checklist kept as the fallback list. CONFIRMED.

**Missing.**
- The report's own words: "**No hands-on test ran on Appwrite.**" and "No grade is CONFIRMED for a behaviour that needs a test." CONFIRMED.
- It compared Appwrite with Replit. It tested nothing about an MCP route, a nightly job, or a GitHub read **on Replit**. It says Replit's "Express app, the scheduled pipeline, and the always-on server are proven". CONFIRMED.
- That "always-on server" line does not match the current config. `.replit` sets `deploymentTarget = "autoscale"`. The #162 question 6 ruling (25 December) records that the scheduler timer "ticks only while a process is alive". CONFIRMED.
- The report says Replit's Postgres rates are not stated. The business plan (line 80) holds a figure: $0.16 per active compute hour and $0.35 per GB per month. CONFIRMED in the plan; current price INDETERMINATE.

**A pass looks like:** by the gate's words, the merged report and C-025. For the new asks, section 6 gives a test (question 3).

---

## 4. The four validation tests

All four definitions come from `docs/combined/inputs/combined-market-synthesis.md` §8. The section header says to run them "before any judgment to fold the products is acted on". CONFIRMED.

The same section adds: "**Kill signals for the combined SOM central case:** any one of tests 1–3 hitting its kill signal; or the journal's own validation test (J validation.md) failing first". CONFIRMED.

**The journal validation test is not one of the four.** The gate names four tests. D-007 ties the journal test to billing and public signup, not to this gate. It matters here because the price test draws on it (4.2). CONFIRMED.

No record gives any of the four tests a budget, a minimum sample (except the 5 to 10 users in test 1), or an end date. CONFIRMED absence.

### 4.1 Cross-use

**Definition and lines:**
> **Cross-use test** (replaces the synergy assumption, §5): with the owner's own journal + My Own Making both live, and then with 5–10 outside users who have access to both as separate surfaces, measure the share who use the second surface within 30 days of the first. Proceed signal: ≥25% cross-use without prompting. Kill signal for the *combination* claim (not for the journal): <10% — the products are neighbours, not one product, and SOM falls back to the $5.40M repricing-only line.

No line covers 10% up to 25%. CONFIRMED.

**Needs.** The owner, then 5 to 10 outside users. Accounts for both surfaces. At least 30 days per user. A way to tell prompted from unprompted use. Money: none recorded.

**Can it run now? No.** The journal surface is not built (C-001: "It is a plan and a doc package only"). The owner's reference journal is a Muse space that is "not publicly shareable" (build brief §3). The in-app entry surface is #108, a Stage 2 build behind this gate. CONFIRMED. A hand-run journal as the second surface could run, but the definition does not say it counts (question 6). ASSUMPTION.

### 4.2 Price

**Definition and lines:**
> **Price test** (replaces the repricing assumption): offer the combined bundle at $15 to users who valued the journal at $12. Proceed: conversion at $15 is no more than 20% below conversion at $12 in the same test. Kill: a drop larger than that erases the +$1.08M price effect.

**Needs.** People who "valued the journal at $12". Offers at $12 and $15. A meaning of "conversion". Product access for the bundle offered.

**Can it run now? No.**
- No such people are on record. CONFIRMED.
- The journal test does not produce them as written. Its kill line asks about **$9** a month, and its proceed line says "build billing at the $12 test price". The report tool accepts only 900 cents for journal pay intent. CONFIRMED.
- No payment system exists, and D-007 bars payments until the journal test passes. CONFIRMED. So "conversion" can only be stated intent or a deposit. The record does not say which counts. INDETERMINATE (question 7).

### 4.3 Retention

**Definition and lines:**
> **Retention test** (replaces the retention source of synergy): compare 90-day paid retention of users past their first trigger (a review date, a landed job, a chosen problem) with vs without weekly card use. Proceed: card-active users retain at ≥1.5× the rate. Kill: no difference — the weekly loop is engagement, not retention, and the synergy payer count must be cut.

No line covers a small difference below 1.5 times. The report tool reads "no difference" as exactly equal rates. CONFIRMED.

**Needs.** Paying users. A trigger for each. Then 90 days. Two groups, with and without weekly card use. A product they pay for.

**Can it run now? No, and not before the build.** It needs paid retention of a product that does not exist, with billing that is barred until the journal test passes. CONFIRMED on the parts; the conclusion is LIKELY. The shortest run is 90 days after the last trigger.

### 4.4 Segment-4 reality

**Definition and line:**
> **Segment-4 reality test** (replaces the Segment 4 overlap assumption): in waitlist/talk data, count payer-qualified problem-seekers who report *no* review, job-search or freelance trigger this year. If they are <1% of signups, Segment 4 is rounding and planning SAM is the journal's SAM at the new price.

The record gives a consequence below 1%. It gives no proceed line and no kill label. CONFIRMED.

**Needs.** Waitlist signups or founder talks. Four yes or no answers per person: payer-qualified, review trigger, job-search trigger, freelance trigger. No product access. Money: none recorded.

**Can it run now? Yes, it can start.** No build is needed. What blocks a result is people.
- The business plan names a waitlist page (Channel 3). No record says it exists. INDETERMINATE.
- Founder talks (#6) are open, with no talk result posted. CONFIRMED.
- At fewer than 100 signups, one person is more than 1%, so the line cannot be read well. ASSUMPTION (question 9).

---

## 5. The cost-model question

**What v1 says** (`cost-model-v1.md`, branch `79dccd0`). CONFIRMED.
- The unit is cost per saved set. The staged pipeline costs $0.0058 per run typical and $0.0111 maximum, both estimates.
- 30 runs cost $0.174 typical and $0.333 maximum per user per month.
- $1.00 monthly money cap per user (O3). 30 runs on the paid plan (O12). BYOK fair use at 300 runs (O10).
- v1 has no nightly run.

**What v2 had to add for nightly runs, and did** (#105 acceptance). CONFIRMED.
- Nightly pool count and cap values, apart from the 30 runs.
- Weekly resume pass cost per user.
- Margin at $15 and $12 at 1, 100, and 1,000 users, with BYOK apart.
- Each figure marked recorded, estimate, or unverified.

**What has moved since v2** (ASSUMPTION that these belong in a refresh; each fact CONFIRMED).

| Item | v2 says or assumes | Code or record today |
|---|---|---|
| Problem-run cost | $0.0058 / $0.0111, staged pipeline | The pipeline was reset: one call plus one repair |
| Calls per run | #77 allows 5; nightly uses 4 | `perRunCallBudget = 2` (`src/server.js:36`). The nightly run needs its own limit. |
| Monthly call limit | Nightly runs never spend the allowance | `callForUser` counts into `run_calls` by default, with a limit of 60. A nightly call must be counted apart or it breaks C-009. |
| Separate pool | Stated | No column or table records a nightly pool |
| Search cost | Not priced | Brave is now a backup search source with a 1,000 request cap. No price is in the files read. |
| Host cost of nightly wake-ups | Inside the $25 fixed estimate | Autoscale compute and database wake time are not priced |
| Per-run money | $0.015 nightly | #115 names $0.03 per run. v2 is tighter, so both can hold. |

**Inputs a refresh needs.**
1. Stored `cost_usd`, `prompt_tokens`, and `completion_tokens` for reset-pipeline runs, read from production `run_diagnostics`. Needs owner or Muse access.
2. A real day of the owner's GitHub activity, sized in tokens.
3. A count of active nights and sources per user. No record exists; it stays an estimate until entries run.
4. Current Mistral, Brave, Replit compute, and Replit Postgres prices (#75 is open).
5. The review-call cost, which v2 §6 calls unpriced.

---

## 6. The host-fit question

**Common facts.** One Express 5 process, Postgres through `pg`, Clerk, Replit autoscale. The scheduler is an in-process timer every 15 minutes (`src/server.js`, `runDueUsers`, `setInterval`). No MCP library. No GitHub code. CONFIRMED.

| Ask | Why it is new | How a test proves it (ASSUMPTION: proposed) | Pass line |
|---|---|---|---|
| MCP door in the app process (C-020, #109) | A caller with a bearer token, not a signed-in browser | On a test deployment, mount one throwaway route with three fixed test tokens. Call it from a real MCP client. | The client connects. Restricted gets 403 on publish and delete. `resume` reads published rows only. A revoked token fails. Clerk sign-in and security headers are unchanged. |
| Nightly run (C-009, #112) | Work must start with no visitor. Autoscale may be asleep. | Run a no-model job for 7 nights and store each start time. Compare the in-app timer with a Replit Scheduled deployment that calls the same plain function. | Every night starts once, within a delay the owner sets. No double run. |
| Run length | One night may serve many users and sources | Time one draft and one resume pass with real call sizes | Finishes inside the request or job limit, with the measured limit written down |
| GitHub source (C-009, #110) | Outbound reads with a user token, and encrypted storage | From the deployment, read the owner's own repositories with a read-only test token held in Replit Secrets | Reads succeed, rate limit headroom is recorded, the token is in no log |
| Export and swap seams (C-023) | #107 requires export, import, and diff | Export one test user, import to an empty database, diff | No residue |

**Two dependencies this exposes.**
- **The #83 encryption helper does not exist.** #83 is open. #110 says "Reuse the #83 encryption helper." #112 needs #85 routing and #86 key-error lines, also open BYOK issues. The unpark ruling says "all additional open-issue work outside this epic starts only after this epic is finished out." As written, #110 and #112 need work that may not start (question 10). CONFIRMED.
- **The app has no full export.** #107 says "extend the full JSON export". SRS line 206 says "the app does not provide a one-step export", although FR-16 asks for one. #107 must build the base, not extend it. CONFIRMED.

**What each stage needs from Stage 0.** CONFIRMED from the issue bodies.
- Stage 1 (#107): the gate reported.
- Stage 2 (#108, #109, #110): the gate, #104 contract (done), the MCP host answer, the GitHub findings, #83.
- Stage 3 (#111): image storage, chosen at build time.
- Stage 4 (#112, #113): the cost-model v2 pool values, a working nightly trigger, #85 and #86.
- Stage 5 (#114, #115): the #107 export and import path, and the earlier stages.

---

## 7. Open questions for the owner

1. **Does the merged cost-model v2 meet condition 2?** Recommendation: yes, and add one dated refresh before #112 starts. Reason: the gate says "is written", and the aged inputs affect the nightly build, not the gate.
2. **Does the architecture amendment meet condition 3?** Recommendation: yes, with a short dated note on GitHub scopes and on the existing photo store. Reason: the four topics are recorded, and #111 already leaves image storage to the build.
3. **Does condition 4 need a hands-on test on Replit?** Recommendation: yes, for the MCP route and the nightly trigger only. Reason: C-025 settled the host from documents, and these two were not tested on it.
4. **What does a kill result do to the build?** Recommendation: a kill on cross-use, price, or retention stops the build until you rule again. Reason: the synthesis makes any of these a kill for the combined case, but the gate only says "report".
5. **Should retention stay in the pre-build gate?** Recommendation: no. Move it to a later check, run on paid users of the built product. Reason: it needs a paid product and 90 days, so it cannot report before the build it blocks.
6. **May a hand-run journal count as the second surface for cross-use?** Recommendation: yes, labelled "concierge". Reason: the entry surface is itself behind the gate.
7. **What counts as "conversion" in the price test before billing exists?** Recommendation: stated intent, labelled as intent, with real payment checked before launch. Reason: D-007 bars payments now.
8. **Do you want the journal validation test run during Stage 0?** Recommendation: yes, with a $12 and a $15 offer recorded at day 14 beside the $9 question. Reason: it can run by hand now, it costs "under $500 plus owner time", and it supplies people for the price test.
9. **What is the smallest sample for Segment 4?** Recommendation: 100 signups, else "indeterminate". Reason: below that, one person moves the figure past 1%.
10. **May BYOK #83, #85, and #86 be built inside the epic's path?** Recommendation: yes, before the Stage 2 GitHub source. Reason: #110 and #112 depend on them, and your sequencing ruling would otherwise block them.
11. **May the validation tool get a way to record results, and count only unprompted cross-use?** Recommendation: yes, as one small task before any test starts. Reason: without it no result can be stored, and the 25% line can read high.
12. **How are the in-between results read?** Recommendation: use the journal test's rule, "re-rule with the evidence in hand. Do not drift." Reason: tests 1 and 3 have gaps between their lines.
13. **May conditions 2 to 4 close while condition 1 is still running?** Recommendation: yes. Reason: your ruling says "in the gate's own order", and none of the three needs a test result. Build stages still wait for all four.

---

## 8. Proposed Stage 0 work order

Your ruled order is the gate's order: 1, 2, 3, 4. The order below follows it for **starting** condition 1. Closing 2 to 4 early depends on question 13.

| Step | Condition | Next single step | Why here |
|---|---|---|---|
| 1 | 1, tests | You answer questions 4 to 9, 11, and 12, so each test has a runnable definition | Dependency: a test cannot be read without its rule |
| 2 | 3, findings | You answer question 2 | Choice: it is a decision only, and the quickest to close |
| 3 | 2, cost | You answer question 1 | Choice: also a decision only. The refresh itself waits for production run figures. |
| 4 | 4, host fit | Write the task for the two Replit checks in section 6 | Choice: the 7-night run takes calendar time, so start it early |

After step 1, inside condition 1:
1. Make the recording fix (question 11). Dependency: no result can be stored without it.
2. Start Segment 4 collection. Choice: it needs the fewest things.
3. Start the journal concierge test. Choice: first among the tests with people, because the price test draws on it (that link is a dependency).
4. Run price, then cross-use, on the people it brings. Choice on the order between these two.
5. Retention: as ruled in question 5. If it stays in the gate, the gate cannot report before a paid product exists.
