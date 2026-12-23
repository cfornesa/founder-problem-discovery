# Audit record: Choice C combined pass (read-only)

Pin: `origin/main` at `09cfdf1526dc8713a4a3bbcded5ef74a0fa13aa4` (checked at the start and the end; not moved). Fresh clone; origin URL correct. The audit itself staged, committed and ran nothing. This file is the only commit, on the record branch `claude/choice-c-audit`. No tests were run. No production data was read. This record is not a build go.

"CONFIRMED" means read in the code. It does not mean reproduced.

- The generation reset is built: merge `a72e8bd3` is in the ancestry of the pin.
- Issues #148 and #149 are not yet closed: both read OPEN on GitHub.

## 0. The starter does not match the pin (read first)

| Starter says | At the pin |
|---|---|
| Trace the staged pipeline, not the single-call path | The staged pipeline is gone. The reset (#149, merge `a72e8bd`) put a single call with one repair call in `src/run-pipeline.js`. |
| #149 is held until #148 is ruled | #148 was ruled Nov 24. #149 was built, merged and published Nov 24. Proof P1 is still not discharged. |
| 11-call run limit | 2 calls (`server.js:34`). Monthly calls: 60. |
| D2: code still labels sets partial | No new set is labelled partial. Old partial rows are only read. |
| Stage output limits, g1/g4 gates | No stages and no g1 to g4 gates remain. |

This audit grades the code at the pin.

## 1. Matrix

| Row | Failure the user sees | Area | Location | What the code does today | Proof that closes it | Grade |
|---|---|---|---|---|---|---|
| R1 | A manual run says "could not finish" while it is still running, and may later save a set | Atomicity, maintainability | `manual-runs.js:82,96-99`; `run-pipeline.js:113,124` | The pipeline writes outcomes `generation_retry` and `generation_passed`. The poll route's "still running" list has only old names. So either row is returned as a final failure, and the in-flight marker is cleared. The retry row lasts for the whole repair call. | Fixture: poll between attempt 1 and attempt 2, and between `generation_passed` and `set_saved`; both return `running` | CONFIRMED |
| R2 | Two runs at the same time hang; no set; other database requests hang too | Scalability | `server.js:48` (pool `max: 2`), `:1106` (run holds one for its whole life), `:292`, `:268` (needs a second) | Two concurrent runs can each hold one connection and wait for a second. There is no connection timeout. Sources: two users, manual plus scheduled, or a second press after R1. The scheduler interval (15 min) is shorter than the search retry deadline (19 min), so scheduled passes can also overlap. | Fixture with a real pool of 2 and two concurrent runs; both finish | CONFIRMED |
| R3 | A cut-off reply is repaired by asking for 12 again, not 8; the run can die twice the same way | Efficiency (parse death) | `generateProblems` (`run-pipeline.js:104-107,122`) and `repairText` (`run-pipeline.js:93`); `askModel` (`server.js:220-233`) | `GENERATION_REPAIR_COUNT` is 8, but it is used only when `lengthCut` is true. A cut reply is normally invalid JSON. `askModel` then throws `MODEL_CONTENT_JSON_PARSE` with `finishReason: 'length'` and no `lengthCut`. So `generateProblems` sets `parsed.lengthCut` to false. For attempt 2, both `generateProblems` (system prompt) and `repairText` (repair line) then use `GENERATION_PROBLEM_AIM` (12). The path that does use 8 needs a cut reply that still parses (`:110`). The reset proof covers only that path. | Fixture: parse error with `finishReason: 'length'`; second call asks for 8 | CONFIRMED |
| R4 | A failed run says "0 valid problems" when some were valid; it can also blame places | Valid count, maintainability | `run-pipeline.js:126-129`; `server.js:1388-1395`; `manual-runs.js:10-13` | `GENERATION_FAILED` sends `valid: 0` always. Candidates are the last attempt's only. The floor message adds "N of the 3 places" when places are below 3, but a 2-place pool is allowed and there is no place floor on the set. | Fixture: 3 valid then 3 valid, 2-place pool; message states the real count and no place clause | CONFIRMED |
| R5 | A half-saved set | Atomicity | `server.js:1331-1364` | Week, problems, options and paired sources are in one transaction with rollback. The diagnostics row is outside it, by design. | Code read; `generation-reset/prove.mjs` covers lead-first sources | CONFIRMED, **check only** |
| R6 | A set is saved, but the user is told the run failed, and the run is refunded | Atomicity | `server.js:1364-1367`, catch at `:1385` | `optionCounts` runs after `COMMIT` inside the same `try`. An error there is reported as a run failure. | Fixture: fail that query; the outcome stays `set_saved` | CONFIRMED (rare trigger) |
| R7 | A paid run is lost when manual and scheduled runs overlap | Atomicity | `server.js:1106-1115` (lock is manual only), `:1126-1127` (version read before the transaction); `db-schema.js:240` | Both can take the same version. The unique index rejects the second save after the model was paid. It rolls back cleanly and is refunded. | Fixture: two triggers, one user; one run waits or is refused before any model call | CONFIRMED |
| R8 | A run stays "running" forever after a server restart | Atomicity | `manual-runs.js:25,82`; `public/manual-run-poll.js` | The run lives in memory. Nothing closes an orphan `running` row. The client polls with no time limit. SRS line 236 says run state survives a restart. | Fixture: orphan row older than a limit reads as failed | CONFIRMED |
| R9 | Cards save but never reach the public feed; "Why you" is empty | Output contract, card quality | `server.js:1253` (sends `Fact A: …`), `:1306-1307` (accepts only `A`); `run-pipeline.js:25` | The prompt says "using the supplied fact labels". A reply of `Fact A` is silently dropped. | Stored diagnostics or one real reply showing the label form; fixture that accepts both forms | LIKELY |
| R10 | Save, report and feed can drift apart on what a good card is | Output contract, maintainability | Sites listed in section 2 | No single problem schema. Three separate copies of the feed rule, and the floor `4` written as a literal in several files. For newly saved cards the three copies give the same answer today. | One shared rule; fixture feeds the same cards to all three | CONFIRMED (split); no wrong output found |
| R11 | A saved set of 4 or more does not show in the feed (#148 D4) | Output contract | `public-pages.js:32-33` | The feed also needs gate facts and a titled, linked source. Ruled Q5 keeps this, and the report states why. | `generation-reset/prove.mjs` P5 | CONFIRMED, **check only** |
| R12 | A good set is labelled partial (#148 D2) | Valid count | `server.js:1335,1370`; old reads `:1614-1615`, `public/app.js:618-626` | New sets are always `ready`. Only old rows show partial, as ruled Q3. | `generation-reset/prove.mjs` P4, P8 | CONFIRMED, **check only** (D2 is resolved at this pin) |
| R13 | A run ends below 4 although more valid candidates were possible | Valid count, efficiency | `run-pipeline.js:97-131`; `server.js:34,210` | One call, then one repair that asks for a full fresh set. Valid cards from attempt 1 are thrown away if it had fewer than 4. A timeout (60 s) or HTTP error on either call ends the run with no further call. This matches the ruled shape except where the timeout is concerned, which is not ruled. | Diagnostics: how often each path happens | CONFIRMED (behaviour); frequency INDETERMINATE |
| R14 | 12 complete cards do not fit in the reply or the time, so runs die | Efficiency | `run-pipeline.js:5` (10000 tokens), `server.js:210` (60 s); log sites `:224`, `:1263-1280` | Per-attempt rows store finish reason and token counts. The final `floor_failure` and `set_saved` rows do not. HTTP error rows lose token usage. #149 proof P1 (measure a real 12-card reply) was deferred to the first production run. | Read that run's diagnostics: completion tokens, finish reason, any timeout | INDETERMINATE (needs production data) |
| R15 | Over-long text or a wrong place name on a card | Security (output validation), card quality | `run-pipeline.js:28-47`; `server.js:1314`; schema `db-schema.js:189-205` | Enums, option length (200), sources and minutes are checked. Title, statement, direction, deliverable, first move and geography have no length limit. The model's geography overrides the source article's, and the prompt does not define it. Output is encoded on the public page (`public-pages.js:14-15`). | Stored cards from production; fixture with long text | CONFIRMED (no limit); effect ASSUMPTION |
| R16 | Secret or private text in logs or diagnostics | Security | `server.js:213-216,224,1435-1441,1450-1457` | Keys are sent in headers only; no path that logs one was found. Parse failures log counts only. Search failures log and store an error message of up to 300 characters. `reply_keys` stores key names chosen by the model. Search queries are built from fixed topics plus geography. | Code read | CONFIRMED, **check only** |
| R17 | Drop counts mislead the person who diagnoses a low pass rate | Maintainability of gates | `run-pipeline.js:59-64,85-87`; `server.js:1321` | `dropCounts` counts failed fields, so one card can count many times. `dropped` = candidates minus saved, so unread cards after the 12th count as dropped. | Fixture: one card with two bad fields, and 14 good cards | CONFIRMED |

## 2. Gates and enforcement sites (for R10)

- Prompt: `run-pipeline.js:24-26`.
- Save check: `fieldClass`, `run-pipeline.js:28-48`; duplicate and cap, `:65-85`; floor, `:112`.
- Server mapping: fact filter and source list, `server.js:1303-1317`.
- Database: CHECK and unique constraints in `db-schema.js`.
- Feed rule, three copies: `run-pipeline.js:9-20`, `public-pages.js:32-33`, `server.js:1955-1968`.
- Floor message: `manual-runs.js:11`, `public/app.js:1454-1462`.

Gate codes at the pin (field classes): problem, direction, deliverable, firstMove, pairing, options, type, scale, durability, notMeRepeat, exact_duplicate, output_length.

Repeats: the source list is made unique and cut to 3 twice (`run-pipeline.js:72`, `server.js:1308`) after `fieldClass` already required that. The type, scale and durability checks repeat the database constraints (harmless backstop). No g1/g4-style repeat remains.

## 3. Limits that bind a run today

| Limit | Value | Where |
|---|---|---|
| Article pool | at most 80; at least 8; 3 places (2 if 60+ articles and no failed query) | `article-pool.js:19-25` |
| Input | 30000 bytes, less 512; the last (oldest) articles are cut | `server.js:32,1259-1260` |
| Output | 10000 tokens | `run-pipeline.js:5` |
| Candidates | aim 12, save at most 12, floor 4, length repair 8 | `run-pipeline.js:6-7,85,112` |
| Calls | 2 per run | `server.js:34` |
| Money | $0.03 per run, $1.00 per month | `server.js:35,37` |
| Month | 30 runs, 60 run calls | `server.js:33,36` |
| Call timeout | 60 s | `server.js:210` |
| Database | 2 connections | `server.js:48` |

When the pass rate is low, the **2-call limit** binds first. Worst-case reservation is about $0.01425, so money does not bind. When runs overlap, the **2 database connections** bind first. No increase is recommended here.

## 4. Rows closed as check only

R5 (set save is one transaction), R11 (feed rule is stricter by ruling), R12 (partial label gone for new sets), R16 (no secret or profile text path to logs found).

## 5. Open questions for the owner

1. **Record drift.** Accept this audit against the built reset, not the staged pipeline? Recommendation: yes.
2. **R2 fix shape.** Release the run's connection around model calls, or raise the pool size? Recommendation: do not hold it. Raising the size raises a limit and only moves the hang.
3. **Valid cards from attempt 1 (R13).** Combine them with attempt 2? Recommendation: no change now. Decide after R14 data. It changes the ruled "full fresh set" rule.
4. **Timeout on a call (R13).** Should a timeout use the second call? Recommendation: decide after R14 data.
5. **Length or place rules (R15).** Add save limits? Recommendation: no new save gate. Take geography from the lead article.
6. **Window after a failed generation.** `server.js:1243` advances the window before the model call, so a failed scheduled run waits a full cadence. A pool failure does not advance it. Recommendation: advance only on a saved set. This needs a ruling because it changes run behaviour.
7. **SRS text is stale.** Line 192 still names gates G1 to G4. Line 236 still says partial weeks are marked. Recommendation: rule an amendment in a later docs task.
8. **P1 (R14).** Allow a later task to read the first production run's diagnostics? Recommendation: yes, before any talk of limits.

## 6. Proposed build order (dependent steps)

1. Fix the poll outcome names (R1). Nothing comes before it.
2. After 1: stop holding a database connection through the run, and allow one run per user for both triggers (R2, R7).
3. After 2: close the remaining false states: post-commit error (R6) and orphan runs (R8).
4. Detect a length cut on a parse failure (R3).
5. After 4: report honest valid counts and drop counts per attempt (R4, R17), and store finish reason and tokens on final rows (R14).
6. Accept the fact label forms (R9).
7. After 6: make one shared card rule and use it at the three feed sites (R10).
8. After 5: read production diagnostics (R14), then rule questions 3 and 4.

Each step ships with the fixture named in its row.
