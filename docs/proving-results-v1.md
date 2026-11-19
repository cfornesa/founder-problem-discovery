# Proving-walk results v1

This file is the record for `docs/proving-protocol-v1.md`. Fill it from production reads during the sitting. Leave unmeasured fields empty. Record untestable results as **indeterminate**, never passed.

Do not put profile text, profile-derived text, tool names, email addresses, account identifiers, API keys, or secrets in this file. Keep the steward account's real-profile snapshot and raw production records in the owner's private working record. Record safe evidence references and field-by-field pass/fail results here.

## Sitting and publish

- Round identifier: `P5-S1-2026-11-19`
- Owner / Founder User: Owner (steward)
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
- Notes: The exemption setting was present. The owner identified the signed-in owner account as the steward account listed in that setting; the masked value prevented a direct string comparison.

## X2 — steward account and real-profile snapshot

Use one owner account that is listed in the active production `TEST_RUN_EXEMPT_ACCOUNTS`. Do not enter its identifier here.

- Steward account signed-in state verified: yes (live production app, Run settings visible).
- Match to production `TEST_RUN_EXEMPT_ACCOUNTS` verified: owner-attested; setting was present but masked in the active deployment read.
- Verification time and source: 19 Nov 2026, approximately 01:56 CST; live app session and active production deployment settings.
- Private real-profile snapshot reference (outside this repository): not created in Session 1; no profile fields or tools were changed. Owner must make the private snapshot before the first shape load in Muse.
- Snapshot time: not taken in this session.
- Snapshot includes all profile fields: not assessed; no snapshot was made.
- Snapshot includes `user_tools` rows: not assessed; no snapshot was made.
- Shape field inventory (field names only): not assessed; no shape was loaded.
- X2 complete: partial — signed-in state and owner-stated steward designation recorded; the private snapshot remains required before any account change.
- Notes: The live app showed the signed-in account. Its identifier is intentionally omitted. The deployment exemption value was masked.

### Field-by-field restore matrix

List every profile field from the private snapshot by field name only. Add a `user_tools` row for each tool record or a single row that confirms the complete set. Mark each walk `pass` only when the restored field matches the private snapshot. Do not record field values.

| Field name or `user_tools` row | Walk 1 | Walk 2 | Walk 3 | Walk 4 | Walk 5 | Walk 6 | Walk 7 | Walk 8 | Walk 9 | Walk 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| | | | | | | | | | | |

### Shape profile loads

Record whether each shape load matched its definition. Do not copy the loaded values.

| Shape | Employment | Stealth | Lanes | Device/tools | Coding | Founder history | Load check reference |
|---|---|---|---|---|---|---|---|
| Jakarta | | | | | | | |
| Apia | | | | | | | |
| Bengaluru | | | | | | | |

## Initial steward state

### Monthly usage before walk 1

Record the one current-month row for the steward account. Include every returned column in the private evidence source. Do not copy account identifiers here. If no row exists, say so.

- Month start: `2026-11-01T00:00:00.000Z`
- Row existed / no row existed: row existed (one matched production row).
- `run_count`: 6
- `run_calls`: 41
- `profile_calls`: 0
- `reserved_usd`: `0.000000`
- `actual_usd`: `0.030929`
- Other returned fields (redact `user_id` as “steward account”): none returned by the selected query; account identifier omitted.
- Read time: 19 Nov 2026, approximately 01:59 CST.

### Schedule state

- Original `cadenceDays`: 7
- Original `window_start`: `2026-11-19T00:00:00.000Z`
- Original `next_run_at`: `2026-11-26T00:00:00.000Z`
- Walk 1 opens a new window under the current cadence (null window or UTC date reached `window_start + cadence_days`): no on 19 Nov; current UTC date is before `window_start + 7 days` (26 Nov 2026). Wait until an eligible UTC date.
- Evidence / check time: live Run settings showed cadence 7 and next date 2026-11-26; a unique production `run_settings` row matched those values. Read 19 Nov 2026, approximately 01:59 CST.
- `cadenceDays = 1` set after walk 1 and after Apia profile load: not set; no walk or settings change in Session 1.
- `nextRunAt` verified as next midnight UTC: yes, current `next_run_at` is midnight UTC on 26 Nov 2026 for cadence 7. This is not the protocol's later cadence-1 setting.
- Settings evidence reference: live app Run settings and read-only production database query matched on cadence and next-run date; account identifiers omitted.
- Production scheduler interval, if verified; otherwise “15-minute code default, production value unverified”: 15-minute code default, production value unverified.

## Walk records

The fixed sequence is: 1 Jakarta manual; 2 Apia scheduled; 3 Bengaluru manual; 4 Jakarta scheduled; 5 Apia manual; 6 Bengaluru scheduled; 7 Jakarta manual; 8 Apia scheduled; 9 Bengaluru manual; 10 Jakarta scheduled. Scheduled due times are five successive midnight UTC due times at cadence 1. Record due and actual trigger time separately.

Each walk block must include stored run evidence, one-account usage before and after, refund result, and profile restore verification. For large row sets, record a private evidence reference plus the safe values needed to judge the acceptance line. Do not copy profile text, facts, raw `judge_reason`, or secrets into this file.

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
- Profile shape load verified before trigger:
- Real-profile restore time:
- Field-by-field restore result / evidence reference:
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
- Apia load verified before due time:
- Real-profile restore time and field-by-field result / reference:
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
- Bengaluru load verified before trigger:
- Real-profile restore time and field-by-field result / reference:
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
- Jakarta load verified before due time:
- Real-profile restore time and field-by-field result / reference:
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
- Apia load verified before trigger:
- Real-profile restore time and field-by-field result / reference:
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
- Bengaluru load verified before due time:
- Real-profile restore time and field-by-field result / reference:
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
- Jakarta load verified before trigger:
- Real-profile restore time and field-by-field result / reference:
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
- Apia load verified before due time:
- Real-profile restore time and field-by-field result / reference:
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
- Bengaluru load verified before trigger:
- Real-profile restore time and field-by-field result / reference:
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
- Jakarta load verified before due time:
- Real-profile restore time and field-by-field result / reference:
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
- Profile restore passed after all ten walks? Evidence:
- Overall pass-line result (passed / failed / indeterminate):
- Notes and next step:

## Restore steward settings

- Original cadence setting:
- Original `window_start` / `next_run_at` snapshot:
- Cadence restored through settings:
- Restored cadence verified:
- Resulting `nextRunAt`:
- Verification time and evidence reference:
- Notes:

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
- Shape / steward account alias:
- Build commit and run time:
- Stored outcome / valid cards:
- Stage evidence reference:
- One steward `monthly_usage` row before / time / reference:
- One steward `monthly_usage` row after / time / reference:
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
