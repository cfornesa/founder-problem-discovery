# Proving-walk results v1

This file is the record for `docs/proving-protocol-v1.md`. Fill it from production reads during the sitting. Leave unmeasured fields empty. Record untestable results as **indeterminate**, never passed.

Do not put profile text, profile-derived text, tool names, email addresses, account identifiers, API keys, or secrets in this file. Keep any fallback snapshot and raw production records in the owner's private working record. Record safe evidence references and field-by-field pass/fail results here.

## Sitting and publish

- Round identifier: `P5-S1-2026-11-19`
- Owner / Founder User: Owner
- Published commit (protocol build): published head `af257df1b3b2342c46fdbd7d1f1951d55468ac0e` (empty Replit publish commit); build commit `c3960ef50350886fda54f584e3a9f7a0ad4a7b02`; publish commit is empty; tree is identical to the pinned build (`git diff` empty).
- Publish time and timezone: 19 Nov 2026, approximately 01:52 CST (Replit showed Live and published 56 seconds before the 01:53:04 CST status read; minute precision).
- Production deployment name or safe identifier: `founder-problem-discovery.replit.app` (active production deployment).
- X3 publish verified: pass — Replit status Live; workspace and GitHub main at `af257df`; build tree is the pinned `c3960ef` tree.
- Notes: The protocol names `c3960ef` as the published head. The sitting pin update records `af257df` as the empty publication commit on top of that exact build tree. No migration prompt appeared.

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
- Clerk identity join: both distinct production app-data identities matched IDs in the owner-supplied six-user Clerk list. The owner account matched the user listed as `csfornesa@gmail.com`; the non-owner app-data account with 38 November runs and 90 calls matched the user listed as `cfornesa@outlook.com`. This confirms the Clerk instance used by the list is the one represented by the production app data. The list contains six Clerk users; the database inventory contains two identities with app data. No identifiers or email addresses are recorded here.
- Proposed designation, pending owner confirmation: the non-owner app-data account is the proven test account from F2 history. It has cadence 1. Its base profile is unmapped because the profile was restored after the last F2 walk. Its assigned shape remains pending owner confirmation. The two remaining shape accounts are proposed as the two contact-role Clerk accounts that have no app data. They will receive their shapes at setup. The two local-proof fixtures are not designated test accounts. No email addresses or identifiers are recorded here.

| Role | Shape label | `cadence_days` | `window_start` | `next_run_at` | Current-month usage row | Exemption listed | Profile verified against ruled shape |
|---|---|---:|---|---|---|---|---|
| Owner account (Session 1 match) | Owner real profile; not a walk vehicle | 7 | `2026-11-19` | `2026-11-26T00:00:00Z` | 2026-11: 6 runs; 41 calls; 0 profile calls; $0.000000 reserved; $0.030929 actual | N/A | N/A |
| Non-owner app-data account; proven F2 test account | Unmapped profile; shape assignment pending owner confirmation | 1 | `2026-11-19` | `2026-11-20T00:00:00Z` | 2026-11: 38 runs; 90 calls; 8 profile calls; $0.116787 reserved; $0.286611 actual | Unknown; deployment value masked, owner confirmation pending | No; no ruled-shape match was verified |

- Account inventory finding: The owner reports several live test-account sessions. The database query found only one non-owner app-data account identity. The Clerk join proves that identity belongs to the supplied Clerk instance. Its F2 test-account role is proven. Exemption membership remains unverified. No account identifiers or profile text are recorded.
- Shape mapping: Jakarta — missing/unmapped; Apia — missing/unmapped; Bengaluru — missing/unmapped. Neither stored profile was verified against a ruled shape. The owner account holds the real profile. The non-owner profile remains unmapped.
- X2 complete: no — the F2 test account's shape assignment is pending, the two contact-role accounts still need their shapes and cadence set at setup, and exemption membership is not confirmed for each designated account.

### Owner actions that gate the walks

1. Owner confirms the mapping of the proven F2 test account to one shape. Owner loads each of the two contact-role accounts with one of the remaining shapes at setup. Owner sets cadence 1 on each of these two accounts. The owner names each email and sets each password in sign-up. Muse may enter the email and non-secret fields.
2. Owner verifies that each designated account's email is listed in production `TEST_RUN_EXEMPT_ACCOUNTS`. Owner adds any missing email in Replit and republishes if the deployment requires it. Do not record email addresses here.
3. Owner confirms here that every shape maps to a designated test account and every designated test account is listed. Schedule the round from that day.

### Per-account profile verification

At setup, verify each account's profile against its assigned shape once. Verify it again before every walk for that shape. A changed profile is a finding; judge the walk against the profile actually loaded.

| Shape | Account ready | Profile matched at setup | Re-verified before each assigned walk | Safe evidence reference |
|---|---|---|---|---|
| Jakarta | no | no | not started | |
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
- `cadenceDays = 1` for the test accounts: not set in Session 1; read-only precondition only.
- Owner `next_run_at`: midnight UTC on 26 Nov 2026 for cadence 7. This is historical owner state and does not set the test-account schedule.
- Settings evidence reference: live app Run settings and read-only production database query matched on cadence and next-run date; account identifiers omitted.
- Production scheduler interval, if verified; otherwise “15-minute code default, production value unverified”: 15-minute code default, production value unverified.


### Test-account schedule state

No designated test-account schedule is ready. The only non-owner app-data row found has cadence 1, `window_start` 2026-11-19, and `next_run_at` 2026-11-20T00:00:00Z. Its test designation and shape are unverified. Read the schedule for each designated account after setup. Each account starts at cadence 1. The first manual walks run on the day all accounts stand ready. Scheduled dues begin at midnight UTC on the next day.

## Walk records

The fixed sequence is: 1 Jakarta manual; 2 Apia scheduled; 3 Bengaluru manual; 4 Jakarta scheduled; 5 Apia manual; 6 Bengaluru scheduled; 7 Jakarta manual; 8 Apia scheduled; 9 Bengaluru manual; 10 Jakarta scheduled. Scheduled due times are five successive midnight UTC due times at cadence 1. Record due and actual trigger time separately.

Each walk block must include stored run evidence, that test account's usage before and after, refund result, and profile verification. For large row sets, record a private evidence reference plus the safe values needed to judge the acceptance line. Do not copy profile text, facts, raw `judge_reason`, or secrets into this file.

### Walk 1

- Shape / trigger: Jakarta / manual
- UTC trigger time:
- Build commit:
- Run execution ID or safe evidence reference:
- Stored outcome (exact value):
- Valid cards saved / set state:
- Stored stage rows: row reference; stages, outcomes, failure classes, error codes, token counts, calls, guards:
- Cost (sum of stored stage `cost_usd`) and calculation reference:
- Candidate evidence: row reference; `judge_status` values; reason present/absent; scores/pairing reference; any thrown-call verdict:
- Unnamed failure? Evidence:
- Same-path evidence:
- `monthly_usage` before (month, `run_count`, `run_calls`, `profile_calls`, `reserved_usd`, `actual_usd`, other returned fields with `user_id` redacted):
- Before row read time / evidence reference:
- `monthly_usage` after (month, `run_count`, `run_calls`, `profile_calls`, `reserved_usd`, `actual_usd`, other returned fields with `user_id` redacted):
- After row read time / evidence reference:
- Refund expected / observed / result:
- Account profile matches assigned shape; setup and pre-walk check:
- Walk result (passed / failed / indeterminate):
- Notes:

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
