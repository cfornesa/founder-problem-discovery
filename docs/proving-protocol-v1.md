# Proving-walk protocol v1

## Purpose and pass line

This protocol defines the sitting for issue #92. It measures the acceptance line in `cost-model-v1.md` §4 from stored production evidence. It does not run or publish the app.

The pass line is:

> Over 10 consecutive proving runs, at least 7 save a set of 8 or more valid cards, spread across at least three user shapes (Jakarta, Apia, and one other). Average cost per run is at most $0.02 and no single run exceeds $0.03. No run ends with an unnamed failure. No thrown call is stored as a verdict. Both a scheduled and a manual run follow the same code path.

The results file is `docs/proving-results-v1.md`. Enter each value there as the sitting proceeds. Do not mark an untested result as passed.

## Preconditions

1. The owner publishes the merged `main` build. Record the published commit and publish time in the results file. The commit must be the `main` head used for the sitting. A run against an unpublished build is **indeterminate**.
2. Before the first walk, the owner reads the effective `AI_MONTHLY_CAP_USD` from the active production deployment environment (X1). Record the value and read time. A value from a workspace environment is not a production read; if that is the only value, cost results are **indeterminate**.
3. The owner verifies the three test accounts and profile fields (X2). Use the profiles below. Record account identifiers in the results file without recording secrets. If an account's state cannot be verified, its walks are **indeterminate**.
4. For each account, read the current month row or rows in production `monthly_usage`. Record all returned columns before the first walk. The expected fields on the platform-key path are `user_id`, `month_start`, `run_count`, `run_calls`, `profile_calls`, `reserved_usd`, and `actual_usd`. Do not assume a missing row means a zero row; record that no row existed.
5. Confirm that the production build, accounts, and evidence tables are available. Do not use the run's own screen as proof of its outcome or stage evidence.

The owner performs X1 (production cap read), X2 (sample-account setup and verification), and X3 (publish and sit). The protocol is authored before these actions. Pipeline sections execute at the owner's publish sitting. The BYOK section executes only after issue #88 is merged and closed.

## Test shapes

Use the same fields for each profile so the walks can be compared. X2 creates any missing accounts or profiles.

| Shape | Employment | Stealth | Lanes | Device and tools | Coding | Founder history |
|---|---|---|---|---|---|---|
| Jakarta | Employed | Stealth | Career only | Phone only | No-code | Record verified profile value |
| Apia | Record verified profile value | Record verified profile value | Record verified profile value | Record verified profile value | Record verified profile value | Serial founder |
| Bengaluru | Full-time solo founder | Public | Career and other lanes allowed | Laptop and phone | No-code | No prior venture |

For Apia, record the actual verified profile values in the results file. Do not infer missing values from the shape name. If any account does not match its row, correct it before the sitting or mark its walks **indeterminate**.

## Ten consecutive walks

Run this sequence in the live production app, in the channel the user uses. The scheduled entries must be real scheduled triggers. Do not label a manual action as scheduled. Do not interrupt the sequence to choose only successful runs. If a run cannot complete, keep its slot and record the reason.

| Walk | Shape | Trigger |
|---:|---|---|
| 1 | Jakarta | Manual |
| 2 | Apia | Scheduled |
| 3 | Bengaluru | Manual |
| 4 | Jakarta | Scheduled |
| 5 | Apia | Manual |
| 6 | Bengaluru | Scheduled |
| 7 | Jakarta | Manual |
| 8 | Apia | Scheduled |
| 9 | Bengaluru | Manual |
| 10 | Jakarta | Scheduled |

For every walk:

1. Confirm and record the shape account and the production build head.
2. Read and record that account's `monthly_usage` row immediately before the trigger.
3. Start the listed trigger. Record the trigger time and the run execution identifier shown or otherwise available to the owner.
4. Read stored evidence after the run. Record the stored run outcome and every relevant `run_diagnostics` row for the execution, including `stage`, `attempt`, `outcome`, `failure_class`, `error_code`, `http_status`, `error_class`, `finish_reason`, `prompt_tokens`, `completion_tokens`, `calls_used`, `cost_usd`, and `guard`.
5. Read and record the corresponding `run_candidate_diagnostics` rows, including candidate index, `judge_status`, `judge_reason`, scores, and pairing. A thrown judge call must have `judge_status = instrument_error`; it must not be a `supported:false` verdict. `not_run` is not a verdict.
6. Record the count of valid cards in the saved set. A saved set of 8–11 is `partial`; a saved set of 12 is `ready`. A run below 8 that saves no set has outcome `floor_failure`. Record any other stored outcome exactly as stored. Do not convert a failure code or missing row into a pass.
7. Calculate run cost as the sum of stored `cost_usd` for the run's stage rows. Record the rows and calculation. Do not use a displayed estimate in place of stored rows.
8. Read and record the account's `monthly_usage` row immediately after the run. Compare every returned field with the before read.
9. If the admitted run saved nothing because of an instrument or guard fault, a provider error, a parse failure, or `floor_failure`, check that the `run_count` increment was returned once. The #82 rule refunds these system-fault and floor-failure runs. A saved `ready` or `partial` run keeps its count. A `RUN_ALLOWANCE_REACHED` refusal was not admitted and must not cause an increment or refund. Record the observed before/after values; do not infer a refund from a screen message.

Use stored stage rows to judge failures. No run may end with an unnamed failure. A thrown call may not be recorded as a quality verdict. Record the stored evidence that supports each judgment.

## Cost and acceptance calculation

After walk 10, calculate:

- **Saved-set count:** number of walks that saved at least 8 valid cards.
- **Save rate:** saved-set count divided by 10, as a percentage.
- **Average cost:** sum of the ten recorded run costs divided by 10, including runs that saved nothing.
- **Highest run cost:** largest of the ten recorded run costs.
- **Trigger coverage:** confirm that at least one manual and one real scheduled trigger completed, and compare stored path evidence. The #81 same-path proof checks that both trigger kinds enter `runForUser` and reach stages B, C, D, and E through one `runStagedGeneration` entry. Record its result for this build. A screen alone does not prove one path.

Mark each clause passed only when its stored evidence supports the clause. If a clause cannot be tested, record **indeterminate**, not passed. Record failures as failures, with the evidence and next step.

## Proof-script evidence

Proof scripts are unstable across runs. Record proof-script results only as a same-session comparison: run the baseline and the branch or build in one session, then record both results and the same-session difference. A count from another session is not evidence. Do not combine counts from different sessions or compare them as if they were one run.

## Form 2 flip rule

A **round** is one complete set of 10 consecutive walks recorded in the results file. If the pass line is missed on two rounds and each round has a save rate below 62%, record in the results file that **Form 2 takes over as a one-stage change**. Include both round identifiers, each saved-set count, and each save rate. Do not invoke the flip rule from one round or from a rate of 62% or higher.

## BYOK section — held until issue #88 closes

This section is executable only after issue #88 is merged and closed. Until then, leave its result slot empty. The owner names the provider and performs the key action (X5 and X6). Never enter or repeat the key in the protocol or results file.

For one Apia-shape run on the owner's real key, record provider, run time, build head, stored outcome, cards saved, stored stage evidence, and platform `monthly_usage` rows immediately before and after. The platform usage rows must not change except for `byok_runs`. Record all observed fields. If the field is not available after #88, record the result as **indeterminate** and name the missing evidence. Never record key material.

## Indeterminate cases

Record a result as **indeterminate** when it cannot be tested. Known traps are:

- The walk ran against a build that was not published.
- The cap read came from the workspace environment instead of the active production deployment.
- The shape account or its profile state cannot be verified.

Add other test limits when they occur. An empty result slot means the sitting has not recorded a result. It does not mean passed or failed.
