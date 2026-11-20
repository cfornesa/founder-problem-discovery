# Proving-walk results v1

This file is the record for `docs/proving-protocol-v1.md`. Fill it from production reads during the sitting. Leave unmeasured fields empty. Record untestable results as **indeterminate**, never passed.

Do not put profile text, profile-derived text, tool names, email addresses, account identifiers, API keys, or secrets in this file. Keep any fallback snapshot and raw production records in the owner's private working record. Record safe evidence references and field-by-field pass/fail results here.

## Sitting and publish

- Round identifier: `P5-S1-2026-11-19`
- Owner / Founder User: Owner
- Published commit (protocol build): superseded. Round `P5-S1-2026-11-19` now uses main build `23874d046cd43226bcd143b9481cbda6fe13692d` (PR #101, issue #100), published from tree `becfd816fa1cf7fdcc89a095fff5384d268e47db` (two Replit publish-marker commits on the merge). `src/server.js` at the published tree was verified byte-identical to the PR branch.
- Publish time and timezone: 20 Nov 2026, 01:48 UTC; deployment showed Live.
- Workspace publish commit: `0eb571b` (Replit exposes only the short form).
- Production deployment name or safe identifier: `founder-problem-discovery.replit.app` (active production deployment).
- X3 publish verified: pass — Replit status Live at 20 Nov 2026, 01:48 UTC. The published tree is `becfd816fa1cf7fdcc89a095fff5384d268e47db`; main build is `23874d046cd43226bcd143b9481cbda6fe13692d`.
- Notes: The `af257df` pin was superseded because Walk 1 found a guard defect in the published build (issue #100). The two Replit publish-marker commits sit on the merged main tree. Workspace publish commit short form: `0eb571b`.

## X1 — production cap

- Last verified production value: `$5`
- Last verified read: 17 Nov 2026, [issue #31 comment 6963591656](https://github.com/cfornesa/founder-problem-discovery/issues/31#issuecomment-6963591656)
- Status before sitting: confirmed by this sitting's active-deployment read.
- Current active production environment value or “not present”: `AI_MONTHLY_CAP_USD` — present, masked. `AI_MAX_OUTPUT_TOKENS` — present, masked. `TEST_RUN_EXEMPT_ACCOUNTS` — present, masked. No secret values were revealed or copied.
- Owner read time and timezone: 19 Nov 2026, approximately 01:54 CST.
- Production deployment/settings source: Replit Publishing → Adjust settings → Production app secrets (active production deployment).
- Pinned cost-model §6 stated code default: `$0.20`
- Published code's effective monthly cap: `$1.00`, enforced in code.
- Code evidence (`src/server.js` at the published commit): `monthlyCostCap = 1.00` at line 34 of build commit `c3960ef`; code does not read `AI_MONTHLY_CAP_USD`.
- Environment value, documented default, and code limit mismatch recorded: yes. The environment keys were present but masked; the code limit is `$1.00`; the cost-model default states `$0.20`.
- X1 complete: pass for presence and effective code cap; deployment secret values were masked, so equality with prior expected values is not independently confirmed.
- Notes: The exemption setting was present but masked. Session 1 recorded an owner-account attestation under the former steward form. This does not verify membership for the designated test accounts.

## X2 — designated test-account form (amendment)

This section supersedes the Session 1 steward-form X2 entry. See the Issue #92 amendment comment dated 19 Nov 2026. The owner's real account is not the walk vehicle. No account was created or changed in this amendment. The Clerk-to-database join below was added in the follow-up dated 19 Nov 2026.

- Account form: three designated test accounts, one each for Jakarta, Apia, and Bengaluru; not ready.
- Production inventory source: active Replit Production Database, read-only My Data query.
- Inventory method: distinct `user_id` values across all 29 public tables with a `user_id` column; values are not recorded here. The public database schema has no auth users/accounts directory table.
- Inventory coverage: two distinct app-data account identities found. The query covers every identity with stored app rows. It cannot establish whether an authenticated account with no app-data rows exists.
- Inventory read time: 19 Nov 2026; exact minute not recorded.
- Exemption source: active production deployment secret list. `TEST_RUN_EXEMPT_ACCOUNTS` was present but its value was masked. Per-account membership is not verified; owner confirmation is pending.
- Clerk identity join: the two production app-data roles matched the owner-supplied six-user Clerk list. The list contains six Clerk users; the database inventory contains two identities with app data. This confirms the Clerk instance used by the list is the one represented by the production app data. No account identifiers are recorded here.
- Account roles and setup: the two app-data account usage and schedule rows in the Session 1 inventory were swapped. The 38-run, 90-call, cadence-1 row belongs to the Owner account. The 6-run, 30-call, cadence-7 row belongs to the designated Test account before the round set its cadence to 1. `profile_versions` showed 109 versions under Owner, with timestamps matching the F2 walks. A read in the Test account's own app session showed cadence 7 before setup and 6 of 30 runs used. The F2 steward walks ran on Owner. The Test account was never the walk vehicle. No account identifiers are recorded here.

| Role | Shape label | `cadence_days` | `window_start` | `next_run_at` | Current-month usage row | Exemption listed | Profile verified against ruled shape |
|---|---|---:|---|---|---|---|---|
| Owner account (F2 walk vehicle) | Owner real profile | 1 | `2026-11-19` | `2026-11-20T00:00:00Z` | 2026-11: 38 runs; 90 calls; 8 profile calls; $0.116787 reserved; $0.286611 actual (Session 1 inventory row) | Unknown; deployment value masked | Owner profile used for F2 walks |
| Test account (Jakarta) | Jakarta | 7 before round setup; set to 1 on 19 Nov | `2026-11-19` | `2026-11-20T00:00:00Z` after setup | Session 1 inventory: 6 runs; 30 calls (before round setup) | Unknown; deployment value masked | Jakarta profile loaded and checked field by field, account profile Version 2 |

- Account inventory correction: the Session 1 usage and schedule rows for the Owner and Test app-data accounts were swapped. `profile_versions` showed 109 versions for Owner with timestamps matching the F2 walks. The Test account's own app session showed cadence 7 before setup and 6 of 30 runs used. The F2 steward walks ran on Owner; the Test account was never the walk vehicle.
- Jakarta setup: Jakarta profile loaded to the designated Test account and verified field by field on 19 Nov 2026 (account profile Version 2). Cadence set to 1 on 19 Nov; `next_run_at` was 2026-11-20 at that time. The restore source is the account's prior Version 1 profile, captured in the private sitting record.
- Shape mapping: Jakarta — profile verified at setup; Apia and Bengaluru — no setup result recorded here. Exemption membership remains unverified.
- X2 complete: no — not all designated account setups or exemption checks are recorded.

### Owner actions that gate the walks

1. Owner confirms the mapping of the proven F2 test account to one shape. Owner loads each of the two contact-role accounts with one of the remaining shapes at setup. Owner sets cadence 1 on each of these two accounts. The owner names each email and sets each password in sign-up. Muse may enter the email and non-secret fields.
2. Owner verifies that each designated account's email is listed in production `TEST_RUN_EXEMPT_ACCOUNTS`. Owner adds any missing email in Replit and republishes if the deployment requires it. Do not record email addresses here.
3. Owner confirms here that every shape maps to a designated test account and every designated test account is listed. Schedule the round from that day.

### Per-account profile verification

At setup, verify each account's profile against its assigned shape once. Verify it again before every walk for that shape. A changed profile is a finding; judge the walk against the profile actually loaded.

| Shape | Account ready | Profile matched at setup | Re-verified before each assigned walk | Safe evidence reference |
|---|---|---|---|---|
| Jakarta | yes | yes (field by field, 19 Nov 2026; account profile Version 2) | verified at setup on 19 Nov 2026 | Private sitting record; prior Version 1 restore source captured |
| Apia | no | no | not started | |
| Bengaluru | no | no | not started | |

## Session 1 owner-account state (not the walk vehicle)

### Session 1 monthly usage read

This is the owner account's historical Session 1 row. It is not a test-account baseline for walk 1. Record the one current-month row for the owner account. Include every returned column in the private evidence source. Do not copy account identifiers here. If no row exists, say so.

- Month start: `2026-11-01T00:00:00.000Z`
- Row existed / no row existed: row existed (one matched production row).
- `run_count`: 6
- `run_calls`: 41
- `profile_calls`: 0
- `reserved_usd`: `0.000000`
- `actual_usd`: `0.030929`
- Other returned fields (redact `user_id` as “owner account”): none returned by the selected query; account identifier omitted.
- Read time: 19 Nov 2026, approximately 01:59 CST.

### Session 1 owner schedule state

This is the owner account's Session 1 read, not a test-account schedule.

- Original `cadenceDays`: 7
- Original `window_start`: `2026-11-19T00:00:00.000Z`
- Original `next_run_at`: `2026-11-26T00:00:00.000Z`
- Walk eligibility under the former owner-account window: not eligible on 19 Nov. This wait does not bind the designated test accounts.
- Evidence / check time: live Run settings showed cadence 7 and next date 2026-11-26; a unique production `run_settings` row matched those values. Read 19 Nov 2026, approximately 01:59 CST.
- Jakarta Test account `cadenceDays = 1`: set on 19 Nov 2026 after Session 1; `next_run_at` was 2026-11-20 at that time.
- Owner `next_run_at`: midnight UTC on 26 Nov 2026 for cadence 7. This is historical owner state and does not set the test-account schedule.
- Settings evidence reference: live app Run settings and read-only production database query matched on cadence and next-run date; account identifiers omitted.
- Production scheduler interval, if verified; otherwise “15-minute code default, production value unverified”: 15-minute code default, production value unverified.


### Test-account schedule state

The Session 1 inventory rows were swapped: the 38-run, 90-call, cadence-1 row belongs to Owner; the 6-run, 30-call, cadence-7 row belongs to Test before setup. The Jakarta Test account was then set to cadence 1 on 19 Nov, with `next_run_at` 2026-11-20T00:00:00Z. Apia and Bengaluru setup results are not recorded here. Scheduled dues begin at midnight UTC on the next day after all accounts stand ready.

## Walk records

The fixed sequence is: 1 Jakarta manual; 2 Apia scheduled; 3 Bengaluru manual; 4 Jakarta scheduled; 5 Apia manual; 6 Bengaluru scheduled; 7 Jakarta manual; 8 Apia scheduled; 9 Bengaluru manual; 10 Jakarta scheduled. Scheduled due times are five successive midnight UTC due times at cadence 1. Record due and actual trigger time separately.

Each walk block must include stored run evidence, that test account's usage before and after, refund result, and profile verification. For large row sets, record a private evidence reference plus the safe values needed to judge the acceptance line. Do not copy profile text, facts, raw `judge_reason`, or secrets into this file.

### Walk 1

- Shape / trigger: Jakarta / manual
- UTC trigger time: 19 Nov 2026; exact time not recorded here
- Build commit: `af257df` (superseded)
- Run execution ID or safe evidence reference: private production diagnostic read; identifier omitted
- Stored outcome (exact value): `RUN_CALL_BUDGET`, candidates stage
- Valid cards saved / set state: 0 candidates; no set saved
- Stored stage rows: Stage B cost $0.0026; searches 13 attempted, 0 failed; 80 articles; 4 places. Stored diagnostic reports `calls_used = 1`.
- Cost (sum of stored stage `cost_usd`) and calculation reference: $0.0026; Stage B stored cost
- Candidate evidence: 0 candidates
- Unnamed failure? Evidence: no
- Same-path evidence:
- `monthly_usage` before (month, `run_count`, `run_calls`, `profile_calls`, `reserved_usd`, `actual_usd`, other returned fields with `user_id` redacted): not recorded here
- Before row read time / evidence reference:
- `monthly_usage` after (month, `run_count`, `run_calls`, `profile_calls`, `reserved_usd`, `actual_usd`, other returned fields with `user_id` redacted): November actual rose from $0.030929 to $0.033501
- After row read time / evidence reference: production read; private evidence record
- Refund expected / observed / result: run allowance not consumed
- Account profile matches assigned shape; setup and pre-walk check: Jakarta profile loaded and checked field by field on 19 Nov 2026; Version 2
- Walk result (passed / failed / indeterminate): indeterminate (guard defect)
- Notes: `estimateUsd` counted input tokens as bytes × 4 (about 16 times too high). `runBudget.reservedUsd` accumulated estimates and did not settle to actual cost. The `$0.03` run budget was spent on estimates, so the guard stopped the run before Stage D. The banner's save claim was false for this outcome. Issue #100 / PR #101 fixed the estimate, reservation settlement, and message.

### Jakarta scheduled firing (non-walk; superseded build)

- Trigger time: 2026-11-20 00:10:13.962 UTC (stored diagnostic time)
- Build: `af257df` (superseded)
- Stored outcome: `RUN_CALL_BUDGET`
- `calls_used`: 1
- Stored `cost_usd`: `$0.000000`
- Role match: Jakarta Test account; linked monthly usage row showed 6 runs, 43 calls, and $0.035887 actual after this scheduled firing. This is not Walk 4.
- Read method: production diagnostics and monthly usage, read-only; private evidence record

### Walk 2

- Shape / trigger: Apia / scheduled
- Due time (midnight UTC):
- Actual scheduler firing time:
- Build commit:
- Run execution ID or safe evidence reference:
- Stored outcome; valid cards saved; set state:
- Stored stage rows and safe evidence reference:
- Cost (stored stage sum) and calculation reference:
- Candidate evidence (`judge_status`, reason present/absent, verdict check) and reference:
- Unnamed failure? Evidence:
- Same-path evidence:
- `monthly_usage` before (month, `run_count`, `run_calls`, `profile_calls`, `reserved_usd`, `actual_usd`, other returned fields with `user_id` redacted):
- Before row read time / evidence reference:
- `monthly_usage` after (month, `run_count`, `run_calls`, `profile_calls`, `reserved_usd`, `actual_usd`, other returned fields with `user_id` redacted):
- After row read time / evidence reference:
- Refund expected / observed / result:
- Account profile matches Apia; setup and pre-walk check:
- Walk result (passed / failed / indeterminate):
- Notes:

### Walk 3

- Shape / trigger: Bengaluru / manual
- UTC trigger time:
- Build commit:
- Run execution ID or safe evidence reference:
- Stored outcome; valid cards saved; set state:
- Stored stage rows and safe evidence reference:
- Cost (stored stage sum) and calculation reference:
- Candidate evidence (`judge_status`, reason present/absent, verdict check) and reference:
- Unnamed failure? Evidence:
- Same-path evidence:
- `monthly_usage` before (month, `run_count`, `run_calls`, `profile_calls`, `reserved_usd`, `actual_usd`, other returned fields with `user_id` redacted):
- Before row read time / evidence reference:
- `monthly_usage` after (month, `run_count`, `run_calls`, `profile_calls`, `reserved_usd`, `actual_usd`, other returned fields with `user_id` redacted):
- After row read time / evidence reference:
- Refund expected / observed / result:
- Account profile matches Bengaluru; setup and pre-walk check:
- Walk result (passed / failed / indeterminate):
- Notes:

### Walk 4

- Shape / trigger: Jakarta / scheduled
- Due time (midnight UTC):
- Actual scheduler firing time:
- Build commit:
- Run execution ID or safe evidence reference:
- Stored outcome; valid cards saved; set state:
- Stored stage rows and safe evidence reference:
- Cost (stored stage sum) and calculation reference:
- Candidate evidence (`judge_status`, reason present/absent, verdict check) and reference:
- Unnamed failure? Evidence:
- Same-path evidence:
- `monthly_usage` before (month, `run_count`, `run_calls`, `profile_calls`, `reserved_usd`, `actual_usd`, other returned fields with `user_id` redacted):
- Before row read time / evidence reference:
- `monthly_usage` after (month, `run_count`, `run_calls`, `profile_calls`, `reserved_usd`, `actual_usd`, other returned fields with `user_id` redacted):
- After row read time / evidence reference:
- Refund expected / observed / result:
- Account profile matches Jakarta; setup and pre-walk check:
- Walk result (passed / failed / indeterminate):
- Notes:

### Walk 5

- Shape / trigger: Apia / manual
- UTC trigger time:
- Build commit:
- Run execution ID or safe evidence reference:
- Stored outcome; valid cards saved; set state:
- Stored stage rows and safe evidence reference:
- Cost (stored stage sum) and calculation reference:
- Candidate evidence (`judge_status`, reason present/absent, verdict check) and reference:
- Unnamed failure? Evidence:
- Same-path evidence:
- `monthly_usage` before (month, `run_count`, `run_calls`, `profile_calls`, `reserved_usd`, `actual_usd`, other returned fields with `user_id` redacted):
- Before row read time / evidence reference:
- `monthly_usage` after (month, `run_count`, `run_calls`, `profile_calls`, `reserved_usd`, `actual_usd`, other returned fields with `user_id` redacted):
- After row read time / evidence reference:
- Refund expected / observed / result:
- Account profile matches Apia; setup and pre-walk check:
- Walk result (passed / failed / indeterminate):
- Notes:

### Walk 6

- Shape / trigger: Bengaluru / scheduled
- Due time (midnight UTC):
- Actual scheduler firing time:
- Build commit:
- Run execution ID or safe evidence reference:
- Stored outcome; valid cards saved; set state:
- Stored stage rows and safe evidence reference:
- Cost (stored stage sum) and calculation reference:
- Candidate evidence (`judge_status`, reason present/absent, verdict check) and reference:
- Unnamed failure? Evidence:
- Same-path evidence:
- `monthly_usage` before (month, `run_count`, `run_calls`, `profile_calls`, `reserved_usd`, `actual_usd`, other returned fields with `user_id` redacted):
- Before row read time / evidence reference:
- `monthly_usage` after (month, `run_count`, `run_calls`, `profile_calls`, `reserved_usd`, `actual_usd`, other returned fields with `user_id` redacted):
- After row read time / evidence reference:
- Refund expected / observed / result:
- Account profile matches Bengaluru; setup and pre-walk check:
- Walk result (passed / failed / indeterminate):
- Notes:

### Walk 7

- Shape / trigger: Jakarta / manual
- UTC trigger time:
- Build commit:
- Run execution ID or safe evidence reference:
- Stored outcome; valid cards saved; set state:
- Stored stage rows and safe evidence reference:
- Cost (stored stage sum) and calculation reference:
- Candidate evidence (`judge_status`, reason present/absent, verdict check) and reference:
- Unnamed failure? Evidence:
- Same-path evidence:
- `monthly_usage` before (month, `run_count`, `run_calls`, `profile_calls`, `reserved_usd`, `actual_usd`, other returned fields with `user_id` redacted):
- Before row read time / evidence reference:
- `monthly_usage` after (month, `run_count`, `run_calls`, `profile_calls`, `reserved_usd`, `actual_usd`, other returned fields with `user_id` redacted):
- After row read time / evidence reference:
- Refund expected / observed / result:
- Account profile matches Jakarta; setup and pre-walk check:
- Walk result (passed / failed / indeterminate):
- Notes:

### Walk 8

- Shape / trigger: Apia / scheduled
- Due time (midnight UTC):
- Actual scheduler firing time:
- Build commit:
- Run execution ID or safe evidence reference:
- Stored outcome; valid cards saved; set state:
- Stored stage rows and safe evidence reference:
- Cost (stored stage sum) and calculation reference:
- Candidate evidence (`judge_status`, reason present/absent, verdict check) and reference:
- Unnamed failure? Evidence:
- Same-path evidence:
- `monthly_usage` before (month, `run_count`, `run_calls`, `profile_calls`, `reserved_usd`, `actual_usd`, other returned fields with `user_id` redacted):
- Before row read time / evidence reference:
- `monthly_usage` after (month, `run_count`, `run_calls`, `profile_calls`, `reserved_usd`, `actual_usd`, other returned fields with `user_id` redacted):
- After row read time / evidence reference:
- Refund expected / observed / result:
- Account profile matches Apia; setup and pre-walk check:
- Walk result (passed / failed / indeterminate):
- Notes:

### Walk 9

- Shape / trigger: Bengaluru / manual
- UTC trigger time:
- Build commit:
- Run execution ID or safe evidence reference:
- Stored outcome; valid cards saved; set state:
- Stored stage rows and safe evidence reference:
- Cost (stored stage sum) and calculation reference:
- Candidate evidence (`judge_status`, reason present/absent, verdict check) and reference:
- Unnamed failure? Evidence:
- Same-path evidence:
- `monthly_usage` before (month, `run_count`, `run_calls`, `profile_calls`, `reserved_usd`, `actual_usd`, other returned fields with `user_id` redacted):
- Before row read time / evidence reference:
- `monthly_usage` after (month, `run_count`, `run_calls`, `profile_calls`, `reserved_usd`, `actual_usd`, other returned fields with `user_id` redacted):
- After row read time / evidence reference:
- Refund expected / observed / result:
- Account profile matches Bengaluru; setup and pre-walk check:
- Walk result (passed / failed / indeterminate):
- Notes:

### Walk 10

- Shape / trigger: Jakarta / scheduled
- Due time (midnight UTC):
- Actual scheduler firing time:
- Build commit:
- Run execution ID or safe evidence reference:
- Stored outcome; valid cards saved; set state:
- Stored stage rows and safe evidence reference:
- Cost (stored stage sum) and calculation reference:
- Candidate evidence (`judge_status`, reason present/absent, verdict check) and reference:
- Unnamed failure? Evidence:
- Same-path evidence:
- `monthly_usage` before (month, `run_count`, `run_calls`, `profile_calls`, `reserved_usd`, `actual_usd`, other returned fields with `user_id` redacted):
- Before row read time / evidence reference:
- `monthly_usage` after (month, `run_count`, `run_calls`, `profile_calls`, `reserved_usd`, `actual_usd`, other returned fields with `user_id` redacted):
- After row read time / evidence reference:
- Refund expected / observed / result:
- Account profile matches Jakarta; setup and pre-walk check:
- Walk result (passed / failed / indeterminate):
- Notes:

## Round tally

- Walks recorded (of 10):
- Saved sets (8 or more valid cards):
- Save rate:
- Total cost:
- Average cost (total divided by 10):
- Highest run cost:
- Any run above $0.03? Evidence:
- Any unnamed failure? Evidence:
- Any thrown call stored as a verdict? Evidence:
- Five manual walks completed? Evidence:
- Five scheduled walks completed at five midnight UTC due times? Due and actual times:
- Same-path evidence (`runForUser`, stages B/C/D/E, one `runStagedGeneration` entry):
- Refund checks all passed where required? Evidence:
- Each assigned test account retained its shape at setup and before every walk? Evidence:
- Overall pass-line result (passed / failed / indeterminate):
- Notes and next step:

## Test-account schedule after the round

| Shape | Final `cadence_days` | Final `window_start` | Final `next_run_at` | Read time / evidence |
|---|---:|---|---|---|
| Jakarta | | | | |
| Apia | | | | |
| Bengaluru | | | | |

Cadence is 1 for each account during the round. Do not restore the owner's cadence. Record any account schedule change as a finding.

## Same-session proof-script record

| Session identifier | Baseline commit and result | Branch/build commit and result | Same-session comparison | Safe evidence reference |
|---|---|---|---|---|
| | | | | |

Cross-session proof counts are not evidence.

## BYOK record — leave empty until issue #88 is merged and closed

- Issue #88 merged and closed:
- Provider named by owner:
- X5 complete:
- X6 complete:
- Shape / designated test account:
- Build commit and run time:
- Stored outcome / valid cards:
- Stage evidence reference:
- Apia account `monthly_usage` row before / time / reference:
- Apia account `monthly_usage` row after / time / reference:
- Observed changes, including `byok_runs`:
- Only `byok_runs` changed? Evidence:
- Result (passed / failed / indeterminate):
- Notes (no key or profile text):

## Form 2 flip-rule record

- Round 1 identifier:
- Round 1 saved sets (of 10):
- Round 1 save rate:
- Round 1 pass line missed? Evidence:
- Round 2 identifier:
- Round 2 saved sets (of 10):
- Round 2 save rate:
- Round 2 pass line missed? Evidence:
- Both rounds below 62%? Evidence:
- Required statement, if triggered: “Form 2 takes over as a one-stage change.”
- Statement recorded:
- Notes:

## Indeterminate results and limits

| Walk or section | Result | Why it could not be tested | Safe evidence reference | Next step |
|---|---|---|---|---|
| | | | | |
