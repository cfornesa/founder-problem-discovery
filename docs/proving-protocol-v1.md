# Proving-walk protocol v1

## Purpose and pass line

This protocol defines the sitting for issue #92. It measures the acceptance line in `cost-model-v1.md` §4 from stored production evidence. It does not run or publish the app.

The pass line is:

> Over 10 consecutive proving runs, at least 7 save a set of 8 or more valid cards, spread across at least three user shapes (Jakarta, Apia, and one other). Average cost per run is at most $0.02 and no single run exceeds $0.03. No run ends with an unnamed failure. No thrown call is stored as a verdict. Both a scheduled and a manual run follow the same code path.

The results file is `docs/proving-results-v1.md`. Enter each value there as the sitting proceeds. Do not mark an untested result as passed.

## Preconditions

1. **Publish (X3).** The owner publishes `main` at `c3960ef50350886fda54f584e3a9f7a0ad4a7b02`. Record the published commit and publish time. If the published head differs, stop. Walks against another build are **indeterminate**.
2. **Production cap (X1).** The last verified production environment read recorded `AI_MONTHLY_CAP_USD = 5` on 17 Nov 2026 in [issue #31 comment 6963591656](https://github.com/cfornesa/founder-problem-discovery/issues/31#issuecomment-6963591656). Record `$5` as the last verified environment value, **to be confirmed by the owner's read at the sitting**. Before walk 1, the owner reads the active production deployment's environment and records its current value or “not present”, with read time.
3. **Steward account (X2).** Use one owner account that is listed in the active production `TEST_RUN_EXEMPT_ACCOUNTS` setting. Verify signed-in access and verify that the signed-in account matches an entry in that setting. Call it “steward account” in the results file. Do not record its email or other identifying value there.
4. **Snapshot the real profile.** Before changing the account, make a private, owner-controlled snapshot of every profile field and the account's `user_tools` rows. Keep the snapshot outside the repository and issue comments. The results file records only a private snapshot reference and field-by-field restore checks. It must not contain profile text, tool names, email addresses, or secrets.
5. **Initial state and cadence.** Read the steward account's one current-month `monthly_usage` row before walk 1. Record all returned columns. Also record `run_settings.window_start`, `cadence_days`, and `next_run_at`. The first manual walk must open a new window: `window_start` is null, or the current UTC date is on or after `window_start + cadence_days`. If it is not eligible, wait for an eligible UTC date before walk 1. Do not lower cadence before walk 1; doing so can make a scheduler run due before the first manual walk.
6. **Shape data.** Prepare the three shape profiles in the table below. Load them one at a time on the steward account. Do not create separate accounts. Verify the loaded shape before its run.
7. **Evidence access.** Confirm that stored run evidence and production usage rows can be read. The run screen alone is not proof.
8. **No interleaved runs.** From walk 1 through walk 10, do not start any other run on the steward account. If another run fires, record it. The ten proving runs are not consecutive if an unrelated run falls between them; restart the round after restoring the real profile and settings.

The owner performs X1, X2, and X3. Pipeline walks execute only after the publish and preconditions. The BYOK section executes only after issue #88 is merged and closed.

## Named cap conflict: deployment setting and code limit

At the pinned `main` commit, `src/server.js` sets `monthlyCostCap = 1.00` in code. The file does not read `AI_MONTHLY_CAP_USD`. The pinned cost-model §6 says the code default is `$0.20`; the implementation and the 17 Nov environment record therefore differ from that statement in two ways. The 17 Nov production record proves that the deployment environment showed `$5`; it does not prove that this code uses `$5`. If production runs the pinned commit, the enforced monthly cap is `$1.00`, even if the environment still shows `$5`.

At the sitting, record both the environment value and the published commit. Judge the run under the code limit for that published commit. Do not describe the environment value as the effective cap unless the deployed code reads it. If the deployed commit or effective cap cannot be verified, record cost results as **indeterminate**. The recorded `$5` value remains a prior environment read and is not changed by this protocol.

## Shape profiles and steward handling

Each shape is a temporary profile load on the same steward account. Use the same fields for comparison.

| Shape | Employment | Stealth | Lanes | Device and tools | Coding | Founder history |
|---|---|---|---|---|---|---|
| Jakarta | Employed | Stealth | Career only | Phone only | No-code | Record the loaded value |
| Apia | Record the loaded value | Record the loaded value | Record the loaded value | Record the loaded value | Record the loaded value | Serial founder |
| Bengaluru | Full-time solo founder | Public | Career and other lanes allowed | Laptop and phone | No-code | No prior venture |

For Apia, record the actual values used for the required fields. Do not infer them from the shape name. Keep all shape content in the private owner-controlled working record. In the committed results file, record the field names and whether each load and restore matched; do not copy profile values.

For each walk, follow this order:

1. Load the required shape on the steward account. Verify its fields before triggering the run. For a scheduled walk, load and verify the shape before its due time.
2. Read the steward account's `monthly_usage` row immediately before the run.
3. Trigger the run. For scheduled walks, record both the due time and actual scheduler firing time. Do not label a manual trigger as scheduled.
4. Read the stored run and candidate evidence after the run. Complete the walk block before the next trigger.
5. Restore the private real-profile snapshot. Compare every profile field and every `user_tools` row with the snapshot. Record the field-by-field result without recording values. Do not load the next shape or start another run until restore passes. If restore does not pass, stop the sitting and record the walk and restore as failed or indeterminate. Protect the owner's account state.

The real profile is never stored in the results file or issue comment. Use the private snapshot only to restore and compare the account.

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

Walk 1 must open a new window under the account's current cadence. After walk 1, restore and verify the real profile. Load and verify the Apia shape. Then set `cadenceDays` to 1 in the app settings and verify the returned `nextRunAt` is the next midnight UTC. Do not edit `next_run_at` or `window_start` directly. If settings do not produce the next midnight due time, do not proceed with a scheduled walk; record the condition and wait for a valid due time.

After each scheduled run, the run opens the next one-day window and sets the following midnight UTC due time. Complete the next manual walk between due times. Restore the real profile after every walk. Before each scheduled time, load and verify that row's shape. Record the actual scheduler poll time.

Record the steward account's `monthly_usage` row before and after every walk. Compare every returned field. The expected platform-key fields include `user_id`, `month_start`, `run_count`, `run_calls`, `profile_calls`, `reserved_usd`, and `actual_usd`. Use the account's actual returned columns if the schema differs. Do not assume a missing row means zero; record that no row existed.

## Stored evidence for every walk

For each walk:

1. Record the steward account alias, shape, trigger, build head, and execution identifier.
2. Read and record the stored `run_diagnostics` rows for that execution. Include `stage`, `attempt`, `outcome`, `failure_class`, `error_code`, `http_status`, `error_class`, `finish_reason`, `prompt_tokens`, `completion_tokens`, `calls_used`, `cost_usd`, and `guard`.
3. Read and record the corresponding `run_candidate_diagnostics` rows. Include candidate index, `judge_status`, `judge_reason`, scores, and pairing. A thrown judge call must have `judge_status = instrument_error`; it must not be stored as `supported:false`. `not_run` is not a verdict.
4. Record valid cards saved. A set of 8–11 is `partial`; a set of 12 is `ready`. A run below 8 that saves no set has outcome `floor_failure`. Record any other stored outcome exactly.
5. Calculate per-run cost as the sum of stored `cost_usd` across that run's stage rows. Record the rows used and the calculation. Do not use a screen estimate.
6. Read and record the single steward account's `monthly_usage` row after the run. Compare it with the before row.
7. If an admitted run saved nothing because of an instrument or guard fault, provider error, parse failure, or `floor_failure`, verify the #82 refund in `run_count`. The count must return to its before value. A saved `ready` or `partial` set keeps its count. A `RUN_ALLOWANCE_REACHED` refusal was not admitted and causes no increment or refund. Record observed values; do not infer from a message.
8. Restore and verify the real profile field by field, as described above.

No run may end with an unnamed failure. A thrown call may not be recorded as a quality verdict. Use the stored rows to judge each clause.

## Cost and acceptance calculation

After walk 10, calculate:

- **Saved-set count:** walks that saved at least 8 valid cards.
- **Save rate:** saved-set count divided by 10.
- **Average cost:** total of the ten stored run costs divided by 10, including runs that saved nothing.
- **Highest run cost:** largest stored run cost.
- **Trigger coverage:** confirm that both manual and scheduled triggers completed. Compare stored path evidence. The #81 same-path proof checks that both trigger kinds enter `runForUser` and reach stages B, C, D, and E through one `runStagedGeneration` entry. Record its result for this build. A screen alone does not prove one path.
- **Account restore:** confirm each temporary shape was restored to the private snapshot after its walk. At the end, restore the original cadence setting and verify it. Record the resulting `nextRunAt` returned by settings.

Mark each clause passed only when stored evidence supports it. If a clause cannot be tested, record **indeterminate**, never passed. Record failures and the evidence.

## Proof-script evidence

Proof scripts are unstable across runs. Record results only as a same-session comparison: baseline and branch or build in one session. A cross-session count is not evidence. Do not combine counts from separate sessions.

## Form 2 flip rule

A **round** is one complete set of 10 consecutive walks in the results file. If two rounds miss the pass line and each has a save rate below 62%, record: **“Form 2 takes over as a one-stage change.”** Include both round identifiers, saved-set counts, and rates. One round alone does not trigger the rule.

## BYOK section — held until issue #88 closes

This section is executable only after issue #88 is merged and closed. Leave its result slot empty until then. The owner names the provider and performs X5 and X6. Never enter or repeat a key.

For one Apia-shape run on the owner's real key, record provider, time, build head, stored outcome, saved cards, stage evidence, and the steward account's platform `monthly_usage` row before and after. Platform usage must not change except for `byok_runs`. If that field is unavailable after #88, record **indeterminate** and name the missing evidence. Never record key material or profile text.

## Indeterminate cases

Record **indeterminate** when a result cannot be tested. Known cases are:

- The walk ran against an unpublished or different build.
- The cap was not confirmed from the active production deployment at the sitting.
- The signed-in steward account could not be verified against `TEST_RUN_EXEMPT_ACCOUNTS`.
- The private profile snapshot, a shape load, or a field-by-field restore could not be verified.
- A scheduled run did not fire at its due time. Record the due and actual time and gather it on the next valid due date; do not count a manual run as scheduled.
- Production evidence or usage rows were unavailable.

An empty slot means no result is recorded. It does not mean pass or fail.
