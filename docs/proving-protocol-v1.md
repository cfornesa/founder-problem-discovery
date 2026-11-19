# Proving-walk protocol v1

## Purpose and pass line

This protocol defines the sitting for issue #92. It measures the acceptance line in `cost-model-v1.md` §4 from stored production evidence. It does not run or publish the app.

The pass line is:

> Over 10 consecutive proving runs, at least 7 save a set of 8 or more valid cards, spread across at least three user shapes (Jakarta, Apia, and one other). Average cost per run is at most $0.02 and no single run exceeds $0.03. No run ends with an unnamed failure. No thrown call is stored as a verdict. Both a scheduled and a manual run follow the same code path.

The results file is `docs/proving-results-v1.md`. Enter each value there as the sitting proceeds. Do not mark an untested result as passed.

## Preconditions

1. **Publish (X3).** The owner publishes `main` at `c3960ef50350886fda54f584e3a9f7a0ad4a7b02`. Record the published commit and publish time. If the published head differs, stop. Walks against another build are **indeterminate**.
2. **Production cap (X1).** The last verified production environment read recorded `AI_MONTHLY_CAP_USD = 5` on 17 Nov 2026 in [issue #31 comment 6963591656](https://github.com/cfornesa/founder-problem-discovery/issues/31#issuecomment-6963591656). Record `$5` as the last verified environment value, **to be confirmed by the owner's read at the sitting**. Before walk 1, the owner reads the active production deployment's environment and records its current value or “not present”, with read time.
3. **Designated test accounts (X2).** The round uses three designated test accounts, one for Jakarta, one for Apia, and one for Bengaluru. The owner controls each sign-up email and sets each password in the sign-up flow. Muse may enter the email and non-secret fields. Each account must appear in the active production `TEST_RUN_EXEMPT_ACCOUNTS` listing. The exemption removes the monthly run-count block. It does not remove the global money cap.
4. **Production inventory before account changes.** Read every account identity represented in the production database before creating or changing an account. Match each stored profile to its shape definition without recording profile text, email addresses, or identifiers. Record role and shape label, cadence, `window_start`, `next_run_at`, current-month usage row, exemption membership, and profile match in the results table. An unmapped profile or unexpected account is a finding. Do not treat it as an automatic stop.
5. **Account setup and schedule (X2).** Create a test account for each target shape that the inventory finds missing or unmapped. Load the matching shape profile once on its account and hold it for the whole round. Set each account to `cadence_days = 1` from the start. Record each account's `window_start`, `next_run_at`, and current-month `monthly_usage` row. Each account's first manual run opens its own window. Scheduled walks fire on that account's midnight UTC dues. Verify the exemption listing for each account from the active production deployment after the owner adds the account identifiers. Do not put those identifiers in the results file or issue comments.
6. **Owner real account.** The owner's real account is not the walk vehicle. Keep the Session 1 owner usage and schedule read as historical precondition evidence. Do not load a shape or change this account for the round.
7. **Evidence access.** Confirm that stored run evidence and production usage rows can be read. The run screen alone is not proof.
8. **No interleaved runs.** From walk 1 through walk 10, do not start any other run on the three designated test accounts. If another run fires, record it. The ten proving runs are not consecutive if an unrelated run falls between them; restart the round only after the owner records the disposition.

The owner performs X1, X2, and X3. The owner also completes the named account and exemption actions recorded in the results file and issue #92 amendment comment. Pipeline walks execute only after the publish, inventory, account setup, and preconditions. The BYOK section executes only after issue #88 is merged and closed.

## Named cap conflict: deployment setting and code limit

At the pinned `main` commit, `src/server.js` sets `monthlyCostCap = 1.00` in code. The file does not read `AI_MONTHLY_CAP_USD`. The pinned cost-model §6 says the code default is `$0.20`; the implementation and the 17 Nov environment record therefore differ from that statement in two ways. The 17 Nov production record proves that the deployment environment showed `$5`; it does not prove that this code uses `$5`. If production runs the pinned commit, the enforced monthly cap is `$1.00`, even if the environment still shows `$5`.

At the sitting, record both the environment value and the published commit. Judge the run under the code limit for that published commit. Do not describe the environment value as the effective cap unless the deployed code reads it. If the deployed commit or effective cap cannot be verified, record cost results as **indeterminate**. The recorded `$5` value remains a prior environment read and is not changed by this protocol.

Owner ruling O3 keeps the effective code cap at `$1.00`. Designated test accounts remain subject to this global money cap. The expected round cost sits far below it.

## Account form and shape verification

Use one designated test account per shape. Each account holds only its assigned shape for the full round. The profile must match the definition below at setup. Before every walk, verify that the account still holds that shape. A changed profile is a finding. Record the walk against the profile actually loaded. Do not copy profile values into the results file or issue comments.

| Shape | Employment | Stealth | Lanes | Device and tools | Coding | Founder history |
|---|---|---|---|---|---|---|
| Jakarta | Employed | Stealth | Career only | Phone only | No-code | Record the loaded value |
| Apia | Record the loaded value | Record the loaded value | Record the loaded value | Record the loaded value | Record the loaded value | Serial founder |
| Bengaluru | Full-time solo founder | Public | Career and other lanes allowed | Laptop and phone | No-code | No prior venture |

For Apia, verify the values used for the required fields against its shape definition. Do not infer them from the shape name. Keep all shape content in the private owner-controlled working record. In the results file, record whether the profile matched at setup and before each walk; do not copy profile values.

For each walk, follow this order:

1. Use the account assigned to the walk. Verify that its profile still matches the assigned shape before triggering the run. For a scheduled walk, verify the shape before its due time.
2. Read that account's `monthly_usage` row immediately before the run.
3. Trigger the run. For scheduled walks, record both the due time and actual scheduler firing time. Do not label a manual trigger as scheduled.
4. Read the stored run and candidate evidence after the run. Complete the walk block before the next trigger.
5. Before the account's next walk, verify again that its profile still matches its assigned shape. Do not load a different shape on that account during the round. If the profile changed, record the finding and the walk against the profile actually loaded.

The owner profile is never stored in the results file or issue comment.

### Fallback form: sign-up blocked

If sign-up blocks creation of a needed test account, record the block as a finding. The owner may choose the fallback form. Before any temporary profile change in that fallback, make a private, owner-controlled snapshot of every profile field and every `user_tools` row. Keep the snapshot outside the repository and issue comments. Restore and compare every field and tool row after each walk. Record only a safe snapshot reference and field-by-field results. Do not copy profile text, tool names, email addresses, identifiers, or secrets. Record that the round used the fallback form; the designated test-account form remains the normal form.

## Ten consecutive walks and schedule

Use the live app in the channel the user uses. Keep the walk order below. There are five manual walks and five real scheduled walks. The scheduled runs are gathered on five successive due dates at midnight UTC with `cadence_days = 1`. The scheduler may execute the due run at its next poll after midnight. Record the due time and actual firing time separately.

| Walk | Shape | Trigger | Scheduled due |
|---:|---|---|---|
| 1 | Jakarta | Manual | — |
| 2 | Apia | Scheduled | First due time after walk 1 |
| 3 | Bengaluru | Manual | — |
| 4 | Jakarta | Scheduled | Next due time |
| 5 | Apia | Manual | — |
| 6 | Bengaluru | Scheduled | Next due time |
| 7 | Jakarta | Manual | — |
| 8 | Apia | Scheduled | Next due time |
| 9 | Bengaluru | Manual | — |
| 10 | Jakarta | Scheduled | Fifth scheduled due time |

The account's cadence is a day interval, not a weekday or time-of-day choice. The code calculates `next_run_at` from `window_start + cadence_days` at `00:00 UTC`. The scheduler selects rows where `next_run_at <= now`. Its interval is 15 minutes by default and can be changed by `SCHEDULER_INTERVAL_MS` in production. Thus midnight UTC is the due time; the actual run may start on the next poll.

The round starts on the day all three designated accounts stand ready. Run the first manual walks that day in the listed sequence. Scheduled dues begin at midnight UTC on the next day and continue on successive midnight UTC times at cadence 1. Each account has cadence 1 from the start. Its first manual run opens its own window. Do not edit `next_run_at` or `window_start` directly. If settings do not produce the expected midnight UTC due time, do not proceed with that scheduled walk; record the condition and wait for a valid due time.

After each scheduled run, that account opens its next one-day window and sets the following midnight UTC due time. Complete the next manual walk between due times. Verify the assigned profile before every walk. Record the actual scheduler poll time.

Record the assigned test account's `monthly_usage` row before and after every walk. Compare every returned field. The expected platform-key fields include `user_id`, `month_start`, `run_count`, `run_calls`, `profile_calls`, `reserved_usd`, and `actual_usd`. Use the account's actual returned columns if the schema differs. Do not assume a missing row means zero; record that no row existed.

## Stored evidence for every walk

For each walk:

1. Record the designated test-account shape label, trigger, build head, and execution identifier. Do not record an account identifier.
2. Read and record the stored `run_diagnostics` rows for that execution. Include `stage`, `attempt`, `outcome`, `failure_class`, `error_code`, `http_status`, `error_class`, `finish_reason`, `prompt_tokens`, `completion_tokens`, `calls_used`, `cost_usd`, and `guard`.
3. Read and record the corresponding `run_candidate_diagnostics` rows. Include candidate index, `judge_status`, `judge_reason`, scores, and pairing. A thrown judge call must have `judge_status = instrument_error`; it must not be stored as `supported:false`. `not_run` is not a verdict.
4. Record valid cards saved. A set of 8–11 is `partial`; a set of 12 is `ready`. A run below 8 that saves no set has outcome `floor_failure`. Record any other stored outcome exactly.
5. Calculate per-run cost as the sum of stored `cost_usd` across that run's stage rows. Record the rows used and the calculation. Do not use a screen estimate.
6. Read and record that test account's `monthly_usage` row after the run. Compare it with the before row.
7. If an admitted run saved nothing because of an instrument or guard fault, provider error, parse failure, or `floor_failure`, verify the #82 refund in `run_count`. The count must return to its before value. A saved `ready` or `partial` set keeps its count. A `RUN_ALLOWANCE_REACHED` refusal was not admitted and causes no increment or refund. Record observed values; do not infer from a message.
8. Verify that the test account still holds its assigned shape. If it changed, record the finding and the actual profile state label.

No run may end with an unnamed failure. A thrown call may not be recorded as a quality verdict. Use the stored rows to judge each clause.

## Cost and acceptance calculation

After walk 10, calculate:

- **Saved-set count:** walks that saved at least 8 valid cards.
- **Save rate:** saved-set count divided by 10.
- **Average cost:** total of the ten stored run costs divided by 10, including runs that saved nothing.
- **Highest run cost:** largest stored run cost.
- **Trigger coverage:** confirm that both manual and scheduled triggers completed. Compare stored path evidence. The #81 same-path proof checks that both trigger kinds enter `runForUser` and reach stages B, C, D, and E through one `runStagedGeneration` entry. Record its result for this build. A screen alone does not prove one path.
- **Account profile:** confirm each designated test account held its assigned shape at setup and before each of its walks. Record any changed profile as a finding. Cadence remains 1 for the round; record each account schedule state after the final walk.

Mark each clause passed only when stored evidence supports it. If a clause cannot be tested, record **indeterminate**, never passed. Record failures and the evidence.

## Proof-script evidence

Proof scripts are unstable across runs. Record results only as a same-session comparison: baseline and branch or build in one session. A cross-session count is not evidence. Do not combine counts from separate sessions.

## Form 2 flip rule

A **round** is one complete set of 10 consecutive walks in the results file. If two rounds miss the pass line and each has a save rate below 62%, record: **“Form 2 takes over as a one-stage change.”** Include both round identifiers, saved-set counts, and rates. One round alone does not trigger the rule.

## BYOK section — held until issue #88 closes

This section is executable only after issue #88 is merged and closed. Leave its result slot empty until then. The owner names the provider and performs X5 and X6. Never enter or repeat a key.

For one Apia-shape run on the owner's real key, record provider, time, build head, stored outcome, saved cards, stage evidence, and the Apia test account's platform `monthly_usage` row before and after. Platform usage must not change except for `byok_runs`. If that field is unavailable after #88, record **indeterminate** and name the missing evidence. Never record key material or profile text.

## Indeterminate cases

Record **indeterminate** when a result cannot be tested. Known cases are:

- The walk ran against an unpublished or different build.
- The cap was not confirmed from the active production deployment at the sitting.
- A designated test account could not be verified against `TEST_RUN_EXEMPT_ACCOUNTS`.
- A shape profile or its before-walk verification could not be verified. If the fallback form is used, its snapshot or field-by-field restore could not be verified.
- A scheduled run did not fire at its due time. Record the due and actual time and gather it on the next valid due date; do not count a manual run as scheduled.
- Production evidence or usage rows were unavailable.

An empty slot means no result is recorded. It does not mean pass or fail.
