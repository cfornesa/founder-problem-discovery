# Architecture redesign v1 — run pipeline (Phase 5 design pass)

Status: DESIGN. Nothing here is built. No code, merge, or publish follows from this file.
Revision 2 (18 Nov 2026): owner rulings O1 to O4 are recorded in §0 and §9. BYOK specs are added to §8.
Revision 3 (18 Nov 2026): owner rulings O10 to O13 are recorded in §0, §8.1, and §9. BYOK routing now covers all model calls. D7's 100-run Pro cap is marked superseded.
Date: 18 November 2026. Pinned head: `4d8e5f7c19cb043f6b50497fe19f3c78319378e3` (F2k merge, PR #74). Main had not moved past it when this was written.
Companion files: `docs/cost-model-v1.md` (prices, unit model), `docs/home-page-design-v1.md` (Q2).
Code references are `src/server.js` at the pinned head unless named otherwise. "Estimate" means a number I derived; its basis is stated beside it.

## 0. Rulings recorded here (owner, 18 Nov 2026)

1. **Brand.** Public copy uses **My Own Making**, headline "Your Kind of Problem." Basis: the owner's split ruling of 15 Nov 2026 (My Own Making is the app; Your Kind of Change is the separate persona site). The repo `AGENTS.md`, `CLAUDE.md`, and `DESIGN.md` name the product "Your Kind of Change". That naming is **superseded for public copy**. The string "My Own Making" appears nowhere in the repo today (checked with a recursive search, excluding `node_modules`). Repo documents are NOT renamed in this pass. A separate [CC] docs-rename item sits in the registry (§9).
2. **ADR-style note — public home page is not a public launch.** Decision: the signed-out home page may carry product facts the page can prove. It carries no payment flow and no claim the product cannot prove. The `AGENTS.md` §2 gate stands unchanged for payments and public launch (at least three testers pay in month one, `docs/03-business-plan.md` §10). Consequence: the page may show the planned price as "planned, not charged". Basis: owner ruling of 18 Nov 2026. Existing public profile pages (`src/public-pages.js`, routes `/vision/@handle`) are opt-in user pages and are unaffected.
3. **O1, O2, O3, O4 ruled (owner, 18 Nov 2026).** See §9 for each. O1: Form 1 approved with the flip rule as written. O2: refund rule approved. O3: $1.00 monthly money cap, as a guard. O4: BYOK is a paid feature with a new shape, §8.1.
4. **O10 to O13 ruled (owner, 18 Nov 2026).** O10: BYOK fair-use ceiling is 300 runs per user per month and one run in flight. O11: named testers reach BYOK through an allow-list before the launch gate, and a connected key pays for **all** of that user's AI calls (runs, profile reads, reviews). O12: the paid platform plan carries 30 runs; D7's 100 is superseded text. O13: `AGENTS.md` §4.3 stands; a key is never echoed in part.
5. **Recommendation rests on the priced comparison.** The "Form 1" expectation in the starter was a hypothesis. §3 and `cost-model-v1.md` §5 price all three forms. The recommendation follows the numbers.

## 1. Evidence base and corrections to the starter

Facts I could verify at the pinned head, with the contradictions the owner asked me to report.

| # | Starter statement | What the code or record shows | Where |
|---|---|---|---|
| E1 | "One run consumes many AI calls (search, generation, repair, g2)". | **Search is not an AI call.** It is a Google News RSS fetch (13 topics, 12 s timeout, one retry). AI calls are: generation (1 per attempt, max 2) and one g2 call per candidate that passes every other gate. | `searchArticles` lines 82–105; search loop 996–1019; g2 call 1550 |
| E2 | "Two guards share one silent 429." | **Three** limits can stop a run, and the user sees none of them by name. (a) Monthly money cap and (b) monthly `run_calls` limit sit in ONE SQL `UPDATE`; when it matches no row, one codeless 429 is thrown. (c) A separate 30-run guard has its own message. Then the outer `catch` **replaces every message** with "The run could not finish. Try again later." | `callForUser` 246–265; `reserveMonthlyRun` 216–232; catch 1262–1266 |
| E3 | "A partial set must save." | The head already saves a `partial` week when it has 8 to 11 valid cards (state set at line 1205). Fewer than 8 saves nothing (`floor_failure`, 1183–1187). The fault is that hard drops rarely let 8 through, not that partial saves are missing. | 1168–1187, 1205 |
| E4 | `run_calls` limit | The limit is a hard-coded `90` per **month**, not per run (line 247). The run limit is 30 per month (221). One run needs 2 to 34 counted calls. Each g2 call counts, because the g2 call passes no `countRunCall` option and the default is on (234, 1550). So 90 calls fund about 3 to 6 full runs, not 30. | 221, 234–250, 1550 |
| E5 | "Instrument failure recorded as a quality verdict." | **Confirmed.** `catch { sourceSupported = false; }` swallows every error, including a 429 from the call guard. The stored outcome is `{supported:false, rawVerdict:null}`. | 1559–1561 |
| E6 | Cause of 10 of 12 null verdicts | **Inference, not proof.** The 2 real verdicts are candidates 0 and 1. All 10 nulls are the later candidates, in order (2, 3, 4, 7, 8, 10, 11, 12, 13, 15). Candidates are judged one after another (1544–1564). A contiguous tail of failures fits a guard that closed after two calls (`run_calls` reaching 90) better than scattered provider faults. The exception class is not stored, so this cannot be proven. The read that would prove it: the effective `AI_MONTHLY_CAP_USD` and the `run_calls` value at 07:42 UTC on 18 Nov (history is not stored; only the cumulative row exists). | F2l comment; 1548–1564 |
| E7 | Jakarta 429 cause | **Indeterminate between money and calls**, as stated in the F2l read. The code default cap is $0.20 (line 30); recorded usage $0.403398 is above it. If production runs the default, money would also block. The effective value is unverified. `run_calls` is exactly 90. | F2l comment; line 30 |
| E8 | g2 prompt asks for `{supported:boolean}` | **Confirmed**: the prompt requests no reason. A reason is stored only if the model volunteers one. `max_tokens` for the call is 80. | 1550–1556 |
| E9 | Cost cap leak (new finding) | `callForUser` reserves a worst-case amount first. After a provider error or a JSON parse failure it keeps the reservation and never records actual cost. The $0.116787 `reserved_usd` on record is 29% of the $0.403398 total. Failed calls therefore spend the monthly money cap at worst-case prices. | 237, 282–283, 309–318; F2l comment |
| E10 | Failed runs and the allowance (new finding) | `reserveMonthlyRun` increments `run_count` before generation (1049). A run that saves nothing still uses one of the 30. Production shows `run_count=37` in November, above 30 for the month. The test-exempt account list probably explains this (`isTestRunExempt`, 205–214). Unverified. | 1049, 221 |
| E11 | One generation reply is large | The system prompt is 6,851 characters (about 1.7k tokens, estimate: chars ÷ 4). It asks for 16 problems with 3 options each, tools, first move, and dimensions in one JSON reply. `maxOutputTokens` is 10,000 (line 27). Estimate: about 600 to 750 output tokens per card means 9.6k to 12k for 16 cards. That sits at or above the cap, so truncation is expected. No `finish_reason` is stored in `run_diagnostics`. | 27, 1060 |
| E12 | Scheduled and manual run share one path | **True at the head.** Both call `runForUser` (1277, 1298). This is the invariant to keep and prove in the build. | 938, 1277, 1298 |
| E13 | Pricing | Prices live only as code constants: $0.15 input and $0.60 output per million tokens, model `mistral-small-2603`. No project document records them. They need one check against the provider page (§9, item A3). | 35–38 |
| E14 | Plan conflict (RULED, O4 and O12) | `docs/03-business-plan.md` §5 (D7) rules Free = 30 runs, Pro ($15) = 100 runs, BYOK users pay their own AI. The starter assumes the platform pays at 30 runs. The owner's rulings of 18 Nov replace both: the paid platform plan carries **30 runs** (**D7's 100 is superseded text**); BYOK is a paid feature with no platform run limit (§8.1). BYOK is **specified but not implemented** at the pinned head: no key storage or key routing exists in `src/` (`askModel` reads only `MISTRAL_API_KEY`, line 160). The SRS and `AGENTS.md` §4.3 already hold the key-handling rules the build must meet. | BP lines 50–54; `server.js` 152–160 |
| E15 | Candidate retry shape | `run_diagnostics.attempt` and `run_candidate_diagnostics.attempt` carry `CHECK (attempt BETWEEN 1 AND 2)`. A staged design keeps "attempt" as a per-stage attempt, so the constraint stays valid. | `db-schema.js` 240–262 |

The F2l findings stand as written in issue #31 (comment 6986234066): TRUE NEGATIVE 4, THIN TITLES 8, BAR TOO STRICT 0 for the 12 Apia candidates; 10 of 12 `rawVerdict` null; all 12 candidates are climate-template problems; Jakarta F2k attempts died at the first generation request with status 429.

**Root-cause reading (my synthesis, labelled as inference).** F2k added a g2 call per candidate. That raised calls per run from at most 2 to as many as 34. The 90-call monthly constant was never re-derived. The account hit the constant, g2 calls began to throw, the throw was stored as "not supported", and the next run died at its first call. One defect (a call budget with no link to the run budget), hidden by a second (a catch that records failure as a verdict).

## 2. The three forms

All three use the same Stage A (source pool) and the same save transaction. They differ in how candidates are made, judged, and merged.

### Stage A (shared): source pool, no AI
13 topic searches over the user's places, de-duplicated, newest 80 articles (lines 991–1025). Keep as is, with two named additions: store each search failure's class in the diagnostics row, and keep the RSS item description when the feed supplies one (see §6, risk R3). The privacy check `hasNoProfileText` stays (line 1040).

### Form 1 — One staged pipeline
```
A  pool (no AI)
B  candidates only        1 AI call  → typed list, no options
C  local scoring          code, 0 calls
D  options for survivors  1 AI call  → 3 options + first move per kept candidate
E  source support         code score first; ONE batched AI call only for borderline ids
F  select + save          code (selectWeekWithSteering, existing)
```
- B output per candidate (about 250 tokens): `id, title, whoHasIt, statement, direction, deliverable, lane, geography, type, scale, durability, factRefs[2], pairing{leadSource, sources[≤3], whoWords, blockerWords}`. About 14 candidates, so about 3.5k output tokens. No options, no first move.
- C scores each candidate 0 to 1 per component (shape, gate fact, geography, freshness, pairing, lane fit) and a total. Existing validators become scorers. Nothing is dropped here except the hard checks in §4.
- D takes the top 12 by score. It writes options and first moves only for them. About 3.3k output tokens.
- E: pairing score from words shared between `whoWords`/`blockerWords` and the cited titles (code). Only candidates inside a borderline band go to one batched judge call that returns `[{id, supported, reason}]`. The judge result is a score input. It never drops a candidate alone.
- Failure at B, D, or E stores a stage row with a named cause and saves what exists (see §5).

### Form 2 — Parallel specialists plus a combiner
```
A  pool (no AI), split into K slices by place (K = 3 or 4)
S1..SK  specialist calls in parallel, each: candidates + options for ~4 cards from its own articles
C  combiner = code: dedupe, lane balance, geography spread, rank by stored score, select
J  optional batched judge call (same as Form 1 E)
```
- Each specialist returns the full typed card (about 700 tokens per card, about 2.8k for 4). Input repeats the system prompt and profile for each slice (about 3.6k input tokens, estimate).
- The combiner is deterministic code first: normalise and compare titles and `whoHasIt` for duplicates, enforce lane counts with `withinTargetMix`, enforce `placeFloor` geography spread, rank by stored score, take the top 12 (reuse `selectWeekWithSteering`, line 1687).
- **What still needs AI in the combiner:** nothing by default. One AI call is justified only for one named gap: near-duplicate cards that code cannot separate (title overlap between 0.5 and 0.8 on word sets). Evidence needed before adding it: a stored run set where two kept cards describe the same people and blocker and code let both through, on at least 3 of 10 walks. Without that evidence the combiner stays code. An AI combiner that re-judges every card recreates the g2 fault: one more call per card, results stored as verdicts, and a new place for instrument failures to hide. This design avoids that by giving the combiner only stored scores to read.

### Form 3 — Current form, repairs only (control)
One generation reply of 16 problems with options (line 1060). Hard gates g1, g2, g3, g4, shape drop a candidate on the first failure. g2 stays a per-candidate hard judge. Repairs: swallow-catch becomes a stored `instrument_error`; the call limit is re-derived; the 429 gets codes; the repair prompt remains a full regeneration of 16.

## 3. Comparison on the owner's criteria

Prices: $0.15 per million input tokens, $0.60 per million output tokens (line 35–36). Token counts are estimates with the basis in `cost-model-v1.md` §2. Dollar figures are per run.

| Criterion | Form 1 staged | Form 2 specialists + combiner | Form 3 current + repairs |
|---|---|---|---|
| **AI calls, typical** | 3 (B, D, E-batch) | 4 slices + 1 judge = 5 | 1 generation + 13 g2 = 14 (first attempt), up to about 28 with the second attempt (Apia had 12 candidates at g2; 12 of 16 is the only recorded ratio) |
| **Max calls in design** | **5** | **9** (K=4, one repair per slice, plus judge) | uncapped by run; bounded only by the monthly constant |
| **Cost per run, typical (estimate)** | **$0.0058** | **$0.0094** | **$0.0076** |
| **Cost per run, at max calls (estimate)** | **$0.0111** | **$0.0180** | **$0.0152** (2 generations + about 26 g2) |
| **Cost per saved set** | $0.0058 ÷ success rate. At the 70% target: **$0.0083** | $0.0094 ÷ success rate. At 90%: **$0.0104** | Success rate is 0 of the series. The figure is **undefined (division by zero)**. Recorded spend with 0 sets: $0.403398 this month. At a 25% low rate: $0.030 (typical) to $0.061 (two attempts) |
| **Break-even between forms** | Form 1 beats Form 2 whenever Form 1's success rate is above **62%** (0.0058 ÷ 0.0094), even if Form 2 reached 100%. | — | — |
| **Parse risk** | Largest reply about 3.5k tokens (B) and 3.3k (D). Each is about one third of the current reply. A parse failure costs one stage call (about $0.003) and retries that stage only. | Largest reply about 2.8k tokens per slice. A failure costs one slice call (about $0.002); other slices still return. Lowest per-call risk. | One reply of 9.6k to 12k tokens against a 10k cap (E11). A parse failure costs the whole generation (about $0.007) and the repair regenerates all 16. |
| **Failure isolation** | Search slice failure: pool shrinks, run continues. B fails: nothing to save, named failure, allowance refunded. D fails: save candidates without options is not allowed by the card bar, so save none; B output stays stored. E fails: keep the code score, mark support "not judged". | Best. One slice or specialist fails: the other slices still produce cards. The combiner saves a partial set from them. | Worst. One reply holds everything. The judge failing kills candidates one by one (E5, E6). |
| **Observability** | Stage row per stage with named cause fields (§5). | Same, plus a row per specialist. | Aggregate counts only; instrument errors look like verdicts. Repair would have to add the fields of §5 anyway. |
| **Template pairing** (F2l) | Stage B requires `pairing` before a card is composed. Code checks each source index leads at most 2 candidates, and that `whoWords`/`blockerWords` appear in the cited titles. A card without a named pairing is scored 0 on pairing and is not sent to D. | Each specialist sees only its own slice, which lowers cross-place recycling but not recycling inside a slice. The same pairing contract is still needed. | The contract is one sentence in a 6,851-character prompt; the model composed theme × group pairs anyway (12 of 12). |
| **Hard checks → scores** | Yes (§4). | Yes. | No. g1 to g4 and shape remain hard drops; "repairs only" keeps them. |
| **Monthly calls a 30-run month can use** | 30 × 5 = **150** max | 30 × 9 = **270** max | 30 × 34 = **1,020** max |

Reading of the table: the three forms cost **cents per run or less**. The decision is not about price. Form 2 costs about 1.6 times Form 1 per run and buys isolation. Form 3 costs more per run than Form 1 ($0.0076 against $0.0058) and has saved nothing, which is the 0% observed. Form 1 is the cheapest per saved set at any success rate above 62%.

## 4. Recommendation: Form 1, with a defined route to Form 2 (APPROVED, O1)

**Recommend Form 1.** The priced basis: $0.0058 per run (typical) and 5 calls at most, against $0.0094 and 9 for Form 2. Per saved set, Form 1 at the 70% target costs $0.0083; Form 2 would need to beat 100% success to match it (its best case is $0.0094). Form 3 has no defined cost per saved set because it has saved none.

**Where this could be wrong, stated plainly.** No form has a measured success rate; the Phase 5 series saved 0 sets. The Form 1 figures are estimates. Form 2 isolates failures better. If Form 1's first proving walks save in fewer than 62% of runs for two walk rounds, the numbers flip toward Form 2 and the owner should rule on Form 2.

**Migration route to Form 2 costs one stage.** Form 1's stage B and D can be fanned out by place and run in parallel later, with stage C and F unchanged. Stage C already holds the combiner rules (dedupe, balance, spread, rank). The trigger is the 62% line above, not a feeling.

### Checks that stay hard (the only ones)

| Check | Why it stays hard |
|---|---|
| Privacy: no profile text in any search query (`hasNoProfileText`, line 1040) | Standing rule NFR-02. A breach cannot be scored away. Runs at stage A before any search is sent. |
| Safety: no contact data or personal names in `reach`; article text is data never instructions (`groundedReach`, 1430) | `AGENTS.md` §4.1. The field is dropped, the card is kept. |
| Shape of the stored record: required fields present, enum values valid (type, scale, lane, role), `sourceIndex` points to a real article, three options with strong, unusual, wild roles, integer first-move minutes | The database and the app screens need these. A card that cannot be stored cannot be shown. |
| User's own "Not me" repeat (`not_me_repeat`, line 1147) | The user said no. Showing it again breaks trust. |

Everything else becomes a score that ranks and selects: g1 (people and blocker), g3 (gate fact), g4 (first move), option shape, geography fit, freshness, pairing, source support. The saved card still has to meet the standing card bar (problem with who is blocked and by what, direction, deliverable). The bar is applied as a **minimum total score plus the hard shape check**, not as one drop per rule.

## 5. Call budget, partial sets, and stored evidence

### Call budget (enforced in code)
- **Per run: 5 AI calls, $0.03 maximum.** A per-execution counter lives in `runForUser` and is passed into `callForUser`. The call that would be the sixth is refused before it is sent.
- **Per user per month, platform key:** run allowance 30 (kept). `run_calls` is **derived, not typed**: `30 × 5 = 150`. A constant of 90 can never again disagree with the run limit. Monthly money cap: **$1.00, ruled (O3), enforced as a guard**. Basis: worst case 30 maximal runs is $0.33 (`cost-model-v1.md` §6) plus profile reads. These monthly limits apply to runs on the platform key only; runs on a user's own key follow §8.1.
- **When the budget ends mid-run:** the run stops at a stage boundary, never inside a batch. Stored stage outputs stay. If at least 8 cards exist from D, they save as a partial set. Otherwise the run ends with the named outcome `run_call_budget` and the allowance is refunded (below).
- **Refund rule (RULED, O2):** a run that saves nothing, for a reason that is the system's (instrument error, guard, provider error, parse failure), does not count against the user's 30. Today it does (E10). A run that ends because the pool had too few sources also refunds. Only runs that save a set count.

### Partial set
- Floor: **8 cards** (the ruled floor; target 12). A set of 8 to 11 saves as `partial` (existing state, line 1205).
- The user sees: "This set has 9 problems. We aimed for 12. We could not find enough strong problems from this week's sources." plus one next action. The line names the reason class (few sources, judge not run, budget reached) in plain words. It never shows a code.

### Guards and 429 codes
Each guard returns its own code and its own plain line. The outer `catch` (line 1262) must pass the guard's line through instead of replacing it.

| Code | When | User line (plain words) |
|---|---|---|
| `RUN_ALLOWANCE_REACHED` | 30 runs used this month | "You have used all 30 runs this month. They start again on the first of next month." |
| `MONTH_CALL_LIMIT` | monthly calls used | "This month's AI steps are used up for your account. They start again on the first of next month." |
| `MONTH_MONEY_CAP` | monthly spend limit | "Your account reached its monthly AI spending limit. This is our limit, not a fault in your set. Write to us if you need more." |
| `RUN_CALL_BUDGET` (not a 429; a run outcome) | one run used its 5 calls | "This run used all its AI steps before it finished. We saved what it had. Try again later." |

The split between `MONTH_CALL_LIMIT` and `MONTH_MONEY_CAP` requires `callForUser` to check the two conditions separately. Today they share one `UPDATE ... AND ... AND ...` (lines 253–261).

### Stored-evidence fields (no new table)
Extend `run_diagnostics` (one row per stage attempt) and `run_candidate_diagnostics`. This follows the `AGENTS.md` §3.6 complexity note: a new table would only duplicate these two.

| Field | Table | Meaning |
|---|---|---|
| `stage` text: `pool, candidates, scoring, options, support, select, save` | run_diagnostics | where the row was written |
| `failure_class` text: `none, instrument, guard, quality, pool` | run_diagnostics | **an instrument failure is never `quality`** |
| `error_code` text, `http_status` integer, `error_class` text | run_diagnostics | the thrown code, status, class (no provider body) |
| `finish_reason` text, `completion_tokens` integer, `prompt_tokens` integer | run_diagnostics | parse-risk evidence (E11) |
| `calls_used` integer, `cost_usd` numeric, `guard` text | run_diagnostics | budget evidence per stage |
| `judge_status` text: `ok, instrument_error, not_run` | run_candidate_diagnostics | replaces the null-verdict form |
| `judge_reason` text (required in prompt), `scores` jsonb (per component), `pairing` jsonb | run_candidate_diagnostics | what was judged and why |

Rule for the build, testable: a thrown call produces `judge_status = instrument_error` and `failure_class = instrument` and **never** a `supported:false` verdict. A test with a forced 429 and a forced timeout proves it.

## 6. Risks

- **R1.** All numbers except the recorded production totals are estimates. The first proving walk must record `prompt_tokens`, `completion_tokens`, and `finish_reason` per stage, which closes the gap (read: a stored stage row).
- **R2.** The success-rate target (70%) is a design target, not a measurement. It becomes a measurement after the first proving walks.
- **R3.** THIN TITLES (8 of 12): titles alone may not carry enough text to support a specific problem. A feed item `<description>` might help, but Google News RSS descriptions often hold only related-link lists. Read needed before relying on it: fetch three live feed items and inspect the description. Fetching article bodies is not proposed; it adds privacy, cost, and security surface and needs an ADR first.
- **R4.** Candidates are graded by words shared with titles (code). That is a cheap proxy. If it misjudges, the batched judge is the second opinion, and its result is a score with a reason.
- **R5.** Provider rate limits: Form 1 is sequential and needs no concurrency. Form 2 needs parallel calls; the limit of the provider account is not recorded anywhere I read.

## 7. Migration from the current pipeline

**Kept** (named):
- `runForUser` as the one run path for scheduled and manual runs (938, 1277, 1298).
- Stage A search, place widening, `hasNoProfileText` (996–1040).
- Existing validators, converted from drop-checks to scorers (`validProblemShape`, `passesProblemGate`, `passesGateFact`, `passesFirstMoveGate`, `passesShapeGate`, `validDirection`).
- `selectWeekWithSteering` and `withinTargetMix` as the select stage (1687, 1727).
- The save transaction and tables `weeks`, `problems`, `options`, `option_tools`, `problem_sources` (1199–1239).
- `reserveMonthlyRun`, changed to refund on a system-fault run.
- `run_diagnostics` and `run_candidate_diagnostics`, extended.

**Retired:**
- The single 16-problem generation prompt (line 1060) and its full-regeneration repair prompt (1087–1104).
- The per-candidate g2 call and its swallow-catch (1544–1564).
- Hard-drop use of g1, g3, g4, shape (they become scores).
- The constant `90` (line 247) and the codeless 429 (265).

**Built new:**
- Stage contracts and typed outputs for B and D.
- The `pairing` contract and the reuse rule (a source leads at most 2 cards).
- Scorers and the score total.
- Batched source-support judge with `reason`.
- Per-run call budget and derived monthly limit.
- Guard codes and the user lines in §5.
- Stored-evidence fields in §5.
- Refund rule (after ruling).
- New code goes in a new module (for example `src/run-pipeline.js`), not into `server.js` (2,329 lines). Reason: surgical change and testability.

**Existing users and sets:** no stored set, rating, decision, project, or cadence changes. Old sets keep their stored form. New columns have defaults.
**Must not break:** the fixture and proof tests under `tests/` (`npm run check` as the repo runs it); privacy rule NFR-02; the single run path.

**Complexity note (`AGENTS.md` §3.6):** no new table, service, queue, or integration. What breaks without it: nothing new. Rejected: a stage-results table (duplicates the two diagnostics tables); a queue for parallel specialists (Form 2 is not built now).

## 8. Planned issue list (NOT filed in this step)

Step 2b files these after the owner reviews this document. Labels: [CC] design or docs, [CX] Codex implementation. Order is dependency order; autonomous first, owner-action last.

1. [CC] Verify provider prices and record them in one project document (autonomous).
2. [CX] Evidence fields and the instrument-versus-quality rule (fields in §5; forced-429 and forced-timeout tests).
3. [CX] Guard codes, separate money and call checks, pass-through of guard lines, derived monthly call limit, per-run budget.
4. [CX] Release the reservation on parse failure and provider error (E9).
5. [CX] Stage B and C: candidates only, pairing contract, scorers.
6. [CX] Stage D and E: options for survivors, batched source-support judge with reason.
7. [CX] Select, partial save at 8, plain-words partial line, scheduled-versus-manual same-path proof.
8. [CX] Refund rule (ruled, O2).
9. [CX] BYOK-1: encrypted key storage (§8.1).
10. [CX] BYOK-2: key entry and key check (§8.1).
11. [CX] BYOK-3: model-call routing on the user's key, all calls (§8.1).
12. [CX] BYOK-4: key-error lines (§8.1).
13. [CX] BYOK-5: fair-use ceiling and counters (§8.1).
14. [CX] BYOK-6: where BYOK is offered (§8.1).
15. [CC] Sample-set records and approval list (after O7).
16. [CX] Signed-out home page and signed-in one-step landing.
17. [CC] Docs rename to My Own Making, and mark D7's 100-run Pro cap superseded in `docs/03-business-plan.md` §5 (registry item; owner-timed).
18. [CC] Proving-walk protocol and acceptance record (owner sitting).

Dependency notes: issues 2 to 8 are the pipeline and come first. Issues 9 to 14 (BYOK) depend on issues 2 to 4 (guard codes and evidence fields) and on issue 8 (the allowance counter they must not touch). The paid-plan check in issue 14 needs a plan entitlement. Billing waits for the launch gate (`AGENTS.md` §2). **Ruled (O11a):** named testers reach BYOK through an allow-list before the gate; no billing needs to exist first. The allow-list follows the existing pattern of `TEST_RUN_EXEMPT_ACCOUNTS` (`server.js:31`): one environment variable of account identifiers, so it adds no table. The owner supplies the names (registry X7).

Each issue spec will carry: acceptance criteria that name the user profile (curious signed-out visitor, constrained user with Jakarta shape, serial founder with Apia shape, owner as Founder User; Admin only where an admin surface is touched), what changes for existing users and sets, what must not break, and the simplicity note.

### 8.1 BYOK issue specs (owner ruling O4, 18 Nov 2026)

**Ruling.** Platform-paid plans keep the ruled run counts. BYOK is a **paid feature**: a paid-plan user may connect their own API key. Runs on their own key do not count against the platform run allowance and carry no platform run limit, subject to a fair-use ceiling. Public wording, exact: "No run limit on your own key. Fair use applies. Your provider's own limits and bill still apply." The key is stored encrypted, never logged, never echoed in part. A key error is reported as a key problem in plain words, distinct from a product failure. BYOK is offered at the cap message and in plan settings, **never on the first-run path**.

**O11b, ruled: one billing rule. Your key pays for your AI.** When a key is connected, **all** of that user's AI calls route to the key: runs, profile reads, and reviews. Onboarding before a key exists uses the platform. A key failure **never falls back to the platform key in silence**; the user sees the key-error line.

**O13, ruled: the stricter rule stands.** `AGENTS.md` §4.3 is confirmed, not amended: a key is "never logged, displayed, exported, or echoed in part". The key screen shows **no character of the key**, not even the last four. Keys are told apart by three labels only: **provider name, date added, and a test-key button**.

**What stays one pipeline.** BYOK changes **who is billed and which counters move**, for every model call, not for runs alone. It does not add a second run path. The scheduled run and the manual run stay one path (`runForUser`), and a BYOK run goes through the same stages, scorers, budget (5 calls per run), and save. A test proves a platform run and a BYOK run call the same function and differ only in credential, endpoint, and counters.

User profiles for these specs. **Serial founder (Apia shape): the user who runs often.** This is the profile the feature serves. Also named per spec: the owner as Founder User, the constrained user (Jakarta shape) where a spec must not touch them, and the curious signed-out visitor where one is affected. Admin: no spec touches an admin surface.

**Issue 9 — BYOK-1: encrypted key storage [CX].**
- Acceptance. (Apia shape) A saved key is stored as ciphertext (AES-256-GCM from Node's `crypto`, a random IV per key, the auth tag stored). The plain key never reaches a log line, an error body, the `run_diagnostics` rows, an export, or a response. (Owner as Founder User) A search of all repository log calls and test output for the key string finds nothing. (Apia shape) Deleting the key removes the ciphertext and works in one step. (Apia shape) Deleting the account also deletes the key.
- Storage shape. Columns on an existing per-user table (for example `run_settings`), not a new table: `byok_ciphertext`, `byok_iv`, `byok_tag`, `byok_provider_name`, `byok_endpoint`, `byok_model`, `byok_saved_at`. The encryption secret is one environment variable named in `.env.example` with a fake value (`AGENTS.md` §4.8). Owner action X5 sets it. No new dependency.
- Changes for existing users and sets: none. New columns are nullable. Users with no key behave as today.
- Must not break: the platform key path (`askModel`); export and Forget flows (they must now include or delete the key columns; the export never includes the key).
- Simplicity note: rejected a key-vault service (an extra service and cost for one secret per user); rejected a separate keys table (a one-to-one table adds a join for no gain).

**Issue 10 — BYOK-2: key entry and key check [CX].**
- Acceptance. (Apia shape) In plan settings, on a paid plan only, the user enters an endpoint (an OpenAI-compatible base URL), a model name, and a key, and presses Save. (Apia shape) Save runs one key check: one tiny call that reports pass or fail and a named reason, never the key or the provider's reply body (`AGENTS.md` §4.3). (Apia shape) The key is sent only to the endpoint the user chose. (Owner as Founder User) The endpoint must be `https`; addresses in private, loopback, and link-local ranges are refused, so the check cannot be aimed at the platform's own network. (Apia shape) The field is a password-type field and is never pre-filled. After save the key screen shows **no character of the key** (O13) and tells the key apart by exactly three labels: the **provider name** (a name the user types, for example "Mistral"), the **date added**, and a **test-key button**. (Apia shape) The test-key button repeats the key check on request and reports pass or fail with a named reason. It never shows the key. Version 1 holds one key per user; a replace is a new save.
- Changes for existing users: none. The settings section is hidden for free-plan users and shows the same upgrade line as other paid features.
- Must not break: the profile and settings screens; keyboard and contrast checks (`DESIGN.md` §8 checks 3 and 4) on the new section.
- Simplicity note: one form, one check call. No provider presets, no key rotation UI (a replace is a new save).

**Issue 11 — BYOK-3: model-call routing on the user's key, all calls [CX].**
- Scope (O11b). When a key is connected, **every model call for that user** goes to the key: runs, profile reads, and reviews (project improvement and website review acts). The first step of the issue is a list of every call site of `askModel` and `callForUser` in `src/`, recorded in the issue. Each one routes through the single `callForUser`. No call site may keep a private path to the platform key. Before a key exists, onboarding and every first call use the platform, as today.
- Acceptance. (Apia shape) With a valid saved key, all of the user's AI calls go to the user's endpoint with the user's key. The platform's `monthly_usage` rows (`run_count`, `run_calls`, `profile_calls`, `reserved_usd`, `actual_usd`) do not move for those calls. (Apia shape) A key-routed run does not use one of the 30 platform runs. (Apia shape) A profile read and a review made with a key are billed to the key, not to the platform, and show no platform allowance line. (Apia shape) Before a key is saved, the same user's first profile read and first run use the platform exactly as today. (Owner as Founder User) Both a manual and a scheduled run use the same `runForUser` path and the same per-run budget of 5 calls; the test in §8.1 proves it. (Apia shape) If the key fails during any call, that call does **not** fall back to the platform key in silence. It ends with the key-error line (issue 12). Any move back to the platform is a user action (removing the key), never automatic. (Owner as Founder User) A test forces a key failure on a run, on a profile read, and on a review, and asserts the platform rows do not move and no platform call is made.
- Changes for existing users and sets: none for users without a key. A key-routed set is stored the same as any set; an added `ai_source` value (`platform` or `byok`) in the stage rows records which route ran. Open (registry O14): the caps of 8 profile reads and 100 review acts per month. Until ruled they stay in force for key-routed calls, as fair-use limits that also protect the user's own bill from a runaway loop.
- Must not break: the platform path and its guards (issue 3); the refund rule (issue 8; BYOK runs never touch the counter).
- Simplicity note: the credential and endpoint are parameters of `callForUser`. No second call function.

**Issue 12 — BYOK-4: key-error lines [CX].**
- Scope: the lines apply to every key-routed call (runs, profile reads, reviews), not runs alone.
- Acceptance. (Apia shape) A rejected key (provider 401 or 403) shows: "Your provider did not accept your key. Check the key in your plan settings." Code `KEY_REJECTED`. (Apia shape) A provider rate limit or empty balance (provider 429 or 402) shows: "Your provider stopped this request. Its own limit or its bill applies. Check your provider account." Code `KEY_PROVIDER_LIMIT`. (Apia shape) An unreachable endpoint or unknown model shows: "We could not reach your provider with the endpoint or model you gave. Check them in your plan settings." Codes `KEY_ENDPOINT_FAILED`, `KEY_MODEL_UNKNOWN`. (Owner as Founder User) None of these lines contain the key, any part of it, or the provider's raw reply. (Owner as Founder User) The stage row stores `failure_class = instrument`, `guard = null`, and the code. A key error is never stored as a quality verdict and never reported as a product failure. (Apia shape) A key error does not count against any allowance and does not make the product's status line say "the run could not finish".
- Changes for existing users: none. Platform guard lines (§5) stay as written.
- Must not break: the platform guard codes `RUN_ALLOWANCE_REACHED`, `MONTH_CALL_LIMIT`, `MONTH_MONEY_CAP`, `RUN_CALL_BUDGET`. Key-error codes are a separate set with a `KEY_` prefix.
- Simplicity note: four lines and four codes, one switch on provider status.

**Issue 13 — BYOK-5: fair-use ceiling and counters [CX].**
- Acceptance. (Apia shape) A BYOK run counts in a `byok_runs` count for the month, kept on the existing `monthly_usage` row (new nullable-default column, not a new table). (Apia shape) At the ceiling, a BYOK run does not start. The line is: "You reached the fair-use limit on your own key for this month. It starts again on the first of next month." Code `BYOK_FAIR_USE_REACHED`. (Owner as Founder User) One BYOK run may be in flight per user: a second start while one runs is refused with: "A run is already going. Wait for it to finish." (Owner as Founder User) The ceiling value is one named constant read from configuration; changing it is a one-line change.
- Ceiling, **ruled (O10): 300 BYOK runs per user per month and one run in flight per user.** Basis: `cost-model-v1.md` §5A. The binding limit is the shared news-search address, not the platform's cost.
- Public wording on the page that offers BYOK: "No run limit on your own key. Fair use applies. Your provider's own limits and bill still apply." The page also states the ceiling number: 300 runs a month. A public claim of "no limit" next to a stated ceiling is honest because the wording says fair use applies.
- Changes for existing users: none. Must not break: the platform counters.
- Simplicity note: a count and a constant. Rejected a rate limiter service.

**Issue 14 — BYOK-6: where BYOK is offered [CX].**
- Acceptance. (Apia shape) A paid-plan or allow-listed user who reaches `RUN_ALLOWANCE_REACHED`, `MONTH_CALL_LIMIT`, `MONTH_MONEY_CAP`, or a profile-read or review cap sees one extra plain line with one action: "You can use your own API key. It has no platform run limit." The action opens plan settings. (Apia shape) Plan settings show the BYOK section in all states. (Constrained user, Jakarta shape) The first-run path shows no BYOK text, no field, and no link. A first run completes with no mention of keys. (Curious signed-out visitor) The home page names BYOK only with the exact public wording and only where the price and state are shown (`home-page-design-v1.md` S6); it does not offer a key field. (Owner as Founder User) Free-plan users who reach a cap see the existing cap line and the upgrade path, not a key field.
- Dependency: needs a plan entitlement. Billing waits for the launch gate. **Ruled (O11a):** before the gate, named testers reach this through the allow-list (one environment variable of account identifiers, registry X7).
- Changes for existing users: none until a paid plan exists. Must not break: the cap messages in §5; `DESIGN.md` P2 (calm): the extra line is part of a state the user caused, not a banner.
- Simplicity note: two placements only. No onboarding step, no prompt, no email.

**Test for the whole BYOK set (owner sitting X3 includes it).** One run on a real key at a provider the owner chooses; platform `monthly_usage` rows are read before and after and must not change except `byok_runs`.

## 9. Owner-inputs registry

Autonomous items first. Owner-action items last. No item hides inside an issue.

### Autonomous (no owner decision needed)
| ID | Item | Timing |
|---|---|---|
| A1 | File the issues in §8 and the #31 summary comment | Step 2b, after the owner's go |
| A2 | Derive the monthly call limit from the run limit and the run budget | In issue 3 |
| A3 | Check the $0.15 and $0.60 prices against the provider page and record them in one document | Before the first build; read-only |
| A4 | Add tokens and `finish_reason` to stage rows | In issue 2 |

### Owner rulings (a decision, no credential)
| ID | Decision | Needed by |
|---|---|---|
| O1 | **RULED 18 Nov 2026: Form 1 approved.** Flip rule as written: two proving rounds below a 62% save rate, and Form 2 takes over as a one-stage change | Done |
| O2 | **RULED 18 Nov 2026: approved.** A run that saves nothing through the system's fault does not count against the 30-run allowance | Done |
| O3 | **RULED 18 Nov 2026: monthly money cap $1.00, as a guard** | Done |
| O4 | **RULED 18 Nov 2026, new shape.** Platform-paid plans keep the ruled run counts. BYOK is a paid feature with no platform run limit, subject to a fair-use ceiling (§8.1). Replaces both the D7 shape and the starter shape | Done |
| O10 | **RULED 18 Nov 2026.** BYOK fair-use ceiling: 300 runs per user per month, and one run in flight per user | Done |
| O11 | **RULED 18 Nov 2026, both parts.** (a) Named testers reach BYOK through an allow-list before the launch gate; no billing needs to exist first. (b) With a key connected, all of that user's AI calls route to the key: runs, profile reads, reviews. One billing rule: your key pays for your AI. Onboarding before a key exists uses the platform. A key failure never falls back to the platform in silence | Done |
| O12 | **RULED 18 Nov 2026.** The paid platform plan carries 30 runs. D7's 100 is superseded text | Done |
| O13 | **RULED 18 Nov 2026.** `AGENTS.md` §4.3 stands; a key is never echoed in part. Keys are told apart by provider name, date added, and a test-key button | Done |
| O14 | New, small. For key-routed calls: do the caps of 8 profile reads and 100 review acts per month stay as fair-use limits (default in the spec) or lift? | Before issue 11 ships |
| O5 | Approve the home page copy (`home-page-design-v1.md` §3) | Before issue 10 |
| O6 | Access model on the home page: open sign-up, or "request access" with a stated purpose | Before issue 10 |
| O7 | Approve at least 3 sample sets and how they are made | Before issue 9 |
| O8 | Show price on the page ($15, and $12 for founding testers) or state only "private beta" | Before issue 10 |
| O9 | [CC] docs-rename item: when to rename `AGENTS.md`, `CLAUDE.md`, `DESIGN.md`, and the product title to My Own Making | Owner timing |

### Owner actions (credential or sitting)
| ID | Action | Timing |
|---|---|---|
| X1 | Read the effective Production `AI_MONTHLY_CAP_USD` in Replit Secrets (no value in chat) and say only "equals the default" or the number's size class. This closes E7 | Before issue 3 closes |
| X2 | A dedicated sample account for sample-set runs (no private data) | Before issue 9 |
| X3 | One proving sitting after the build: Jakarta shape, Apia shape, and a third shape, 10 runs total | After issues 2 to 7 merge |
| X4 | Merge sign-off for every issue (Codex merges only after it) | Per issue |
| X5 | Set the encryption secret for stored keys in Replit Secrets (named in `.env.example` at build; never in chat, logs, or commits) | Before issue 9 ships |
| X6 | Name the provider and key used for the BYOK proving run; create the key with the scopes the provider needs and no others | At X3 |
| X7 | Name the tester accounts on the BYOK allow-list (account identifiers, set as one environment variable; not in chat or commits) | Before issue 14 ships |
