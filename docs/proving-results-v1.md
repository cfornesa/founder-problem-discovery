# Proving-walk results v1

This file is the record for `docs/proving-protocol-v1.md`. Fill it from production reads during the sitting. Leave unmeasured fields empty. Record untestable results as **indeterminate**, never passed.

Do not put profile text, profile-derived text, tool names, email addresses, account identifiers, API keys, or secrets in this file. Keep the steward account's real-profile snapshot and raw production records in the owner's private working record. Record safe evidence references and field-by-field pass/fail results here.

## Sitting and publish

- Round identifier:
- Owner / Founder User:
- Published commit (must be `c3960ef50350886fda54f584e3a9f7a0ad4a7b02`):
- Publish time and timezone:
- Production deployment name or safe identifier:
- X3 publish verified:
- Notes:

## X1 — production cap

- Last verified production value: `$5`
- Last verified read: 17 Nov 2026, [issue #31 comment 6963591656](https://github.com/cfornesa/founder-problem-discovery/issues/31#issuecomment-6963591656)
- Status before sitting: **to be confirmed by the owner's read at the sitting**
- Current active production environment value or “not present”:
- Owner read time and timezone:
- Production deployment/settings source:
- Pinned cost-model §6 stated code default: `$0.20`
- Published code's effective monthly cap:
- Code evidence (`src/server.js` at the published commit):
- Environment value, documented default, and code limit mismatch recorded:
- X1 complete:
- Notes:

## X2 — steward account and real-profile snapshot

Use one owner account that is listed in the active production `TEST_RUN_EXEMPT_ACCOUNTS`. Do not enter its identifier here.

- Steward account signed-in state verified:
- Match to production `TEST_RUN_EXEMPT_ACCOUNTS` verified:
- Verification time and source:
- Private real-profile snapshot reference (outside this repository):
- Snapshot time:
- Snapshot includes all profile fields:
- Snapshot includes `user_tools` rows:
- Shape field inventory (field names only):
- X2 complete:
- Notes:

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

- Month start:
- Row existed / no row existed:
- `run_count`:
- `run_calls`:
- `profile_calls`:
- `reserved_usd`:
- `actual_usd`:
- Other returned fields (redact `user_id` as “steward account”):
- Read time:

### Schedule state

- Original `cadenceDays`:
- Original `window_start`:
- Original `next_run_at`:
- Walk 1 opens a new window under the current cadence (null window or UTC date reached `window_start + cadence_days`):
- Evidence / check time:
- `cadenceDays = 1` set after walk 1 and after Apia profile load:
- `nextRunAt` verified as next midnight UTC:
- Settings evidence reference:
- Production scheduler interval, if verified; otherwise “15-minute code default, production value unverified”:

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
