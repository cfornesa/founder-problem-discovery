# Code quality audit record: issue #162

Date: Dec 24, 2026. Repo: `cfornesa/founder-problem-discovery`. Pin: `origin/main` at `0e07cc6c24ace13917e253ceb25a08d44d4dac18`.

This is a read-only audit. No app code changed. No test ran. No run was pressed. No production data was read. Nothing here is a build go. The ranking is a recommendation. The owner rules the order.

## 0. How to read this record

**Grades**

- CONFIRMED: read in the code at the pin. It does not mean reproduced.
- LIKELY: a code pattern plus one named uncertainty.
- ASSUMPTION: not proven at the pin. Not a defect claim.
- INDETERMINATE: needs production data or a live exercise. Not a defect claim.

**Profiles:** V = Curious Visitor. F = Founder User. R = returning user. O = owner as operator.

**Prior record.** The Dec 22 Choice C audit (branch `claude/choice-c-audit`, pin `09cfdf15`) covered the generation path. At this pin its rows stand as follows.

| Prior row | State at this pin |
|---|---|
| R1 poll outcome names, R2 held connections, R3 length cut, R4 valid count, R6 post-commit error, R9 fact labels, R10 one feed rule | Addressed in code (`manual-runs.js:85-87`, `server.js:1095-1099`, `run-pipeline.js:125-145`, `server.js:1436-1441`, `server.js:1327-1330`, `feed-rule.js`). Not re-tested here. |
| R7 manual and scheduled overlap | Addressed inside one process only. See S2. |
| R8 orphan runs | Partly addressed. See A5. |
| R5, R11, R12, R16 | Check only. No change. |
| R13 valid cards from attempt 1 are discarded | Stands. Prior record. |
| R14 first 12-card reply not measured (P1) | Stands, INDETERMINATE. Prior record. |
| R15 no length limit on card text | Stands. Prior record. |
| Oldest articles are cut to fit 30000 bytes (`server.js:1276`) | Stands. Prior record. |

The source pairing state accepted on Dec 23 is not reported again. The staged pipeline is gone and is not audited.

## 1. Findings matrix

### 1.1 Scalability

| ID | Finding | Evidence at pin | Grade | Cost if left alone | Profile | Closing proof |
|---|---|---|---|---|---|---|
| S1 | Public reads do more work as history grows, and share 2 database connections with runs. The showcase runs one query per week until it has 5 good sets. The home page builds all 5 sets to show 2 cards. A portfolio runs 4 queries per project. There is no cache and no connect timeout. | `server.js:49-50` (`max: 2`), `:2093-2094`; `public-pages.js:23-47` (`readPublicShowcase`), `:79-89`; `public/home.js:44` | CONFIRMED (pattern). Effect under load not measured. | Visitor traffic can slow or stall signed-in users and runs. | V, F | Fixture: pool of 2, many concurrent `/showcase/home` calls plus one run; all finish. |
| S2 | Scheduling and run locks live in one process. The scheduler is a timer in the web process. The deployment target is autoscale. Due users run one after another. Passes can overlap. `runsInFlight` and `manualRunsInFlight` are per process. | `server.js:1090`, `:1492-1506`, `:2108-2112`; `manual-runs.js:28`, `:86`; `.replit:9-11` | LIKELY. Uncertainty: how many instances run, and if one stays alive. | Scheduled sets may not start. Two instances can pay for the same run; the second save fails on the unique index. | F, R, O | Live exercise: a due user with no traffic; then a two-instance fixture for one user. |
| S3 | Signed-in lists have no limit. All weeks and all ideas are returned. The full history graph is read on every dashboard load. Its tag step compares every problem with every option. Projects are read one by one (2 + 4 per project queries). | `server.js:1629`, `:1795-1807`, `:1838`; `graph.js:15-33`, `:97-112`; `projects.js:37` | CONFIRMED (no limit). Time cost not measured. | Pages get slower each week. The oldest, most loyal users feel it first. | R, F | Fixture: 52 weeks of 12 problems; time `/api/weeks/latest` and `/api/ideas`. |

**Fixed limits that bind growth (from code)**

| Limit | Value | Where |
|---|---|---|
| Article pool | at most 80, at least 8; 6 per topic floor; 13 topics; 3 places (2 if 60+ articles and no failed search) | `article-pool.js:29-36`; `server.js` `topicSeeds` |
| Search tasks | 13; up to 9 more for widened places | `server.js:1166-1206` |
| Search concurrency | 2 | `server.js:1197`; `article-pool.js:45` |
| Model input | 30000 bytes, less 512 | `server.js:1275` |
| Model output | 10000 tokens | `run-pipeline.js:7` |
| Candidates | aim 12, save at most 12, floor 4, repair 8 | `run-pipeline.js:8-9`, `:132` |
| Calls | 2 per run | `server.js:36` |
| Money | $0.03 per run; $1.00 per user per month | `server.js:37`, `:39` |
| Month | 30 runs, 60 run calls, 8 profile calls, 100 review acts | `server.js:35-42`; `project-improvement.js:3` |
| Run days | 1 to 30 | `server.js:1608` |
| Scheduler | every 900 s | `server.js:43` |
| Database | 2 connections | `server.js:50` |
| Public showcase | 5 sets | `public-pages.js:44` |
| Uploads | 5 files, 2 MB each, 40000 characters, 12 MB request | `profile-upload.js`; `server.js:848` |
| JSON request | 8 MB | `server.js:481` |
| Website review | 5 pages, 24000 characters, 8 s, 3 redirects | `website-review.js:7-10` |

**Which binds first.** For one run: the 2-call limit. For one user in a month: 30 runs. The 60 run calls can bind first if the Gauge also spends calls (E2). As users and runs grow: the single process, the 2 database connections, and the one-by-one scheduler bind first. No limit increase is recommended.

### 1.2 Security

No route that lacks a per-object ownership check was found. All user-data routes use `requireUser` and filter by `user_id`, or check the owner first. `/media/:kind/:id` uses `canReadPhoto`. All state-changing routes use `sameOrigin`. The admin gate compares the signed-in ID with `PUBLIC_SHOWCASE_USER_ID` (`server.js:2079-2092`). Public server pages encode user and source text (`public-pages.js:16-17`). Keys are read from the environment and sent in headers; no path that logs a key was found. No literal secret was seen in the files read. Git history was not scanned. Search queries use fixed topics plus profile geography.

| ID | Finding | Evidence at pin | Grade | Cost if left alone | Profile | Closing proof |
|---|---|---|---|---|---|---|
| X1 | No rate limit on any route. `AGENTS.md` 4.5 requires limits on auth, generation and share endpoints. An 8 MB JSON body is parsed before sign-in is checked. | `server.js:476-481`; no rate limit code in `src/` | CONFIRMED (in code). A host-level limit is unknown. | One client can fill the single process or the 2 connections. | V, F, O | Fixture: repeated requests get HTTP 429. |
| X2 | Gauge tag sentences are shared by all accounts. The table key is the tag only. The sentence is written from one user's problem titles and served to any user with the same tag. It is never deleted with the account. | `db-schema.js:176-180`; `server.js:1754-1785` | CONFIRMED (path). Reach is limited: new sets carry few tags (M1). | A theme from one user's private sets can show to another. | F, R | Fixture: two users, one tag; user B does not receive user A's sentence. |
| X3 | Photo bytes are stored and served as uploaded. Camera data, including location, is not removed. Public pages serve these photos to anyone. | `profile-assets.js:12-24`, `:41-44`; `server.js:609-615`; `public-pages.js:122`, `:134` | CONFIRMED (no removal step) | A founder can publish a home location without knowing. | F, V | Fixture: upload a JPEG with location data; the served bytes hold none. |
| X4 | The website review reads a whole response with no byte limit. Only the 8 s timer stops it. Up to 5 pages. Text is cut to 24000 characters only after the whole page is held and processed. | `website-review.js:112-126` (`requestPinned`), `:99-110` | CONFIRMED (no byte limit) | A large or hostile page can use all memory or block the process. It affects every user. | F, O | Fixture: a very large response is cut off at a set size. |
| X5 | PDF upload has no page limit. All pages are read before the character limit applies. FR-20 names a 30-page limit (and 10 MB; the code allows 2 MB). | `profile-upload.js:36-48`, `:58`, `:73`; `docs/04-srs.md:127` | CONFIRMED (no page cap). CPU effect LIKELY. | A small, many-page file can stall the process. | F, O | Fixture: a 31-page PDF is refused. |
| X6 | Some free text and lists have no length or count limit: chip free text, display name, the user seed, project tools. | `server.js:577`, `:1883`, `:1888`, `:1925`; `manual-runs.js:32-38`; `projects.js:26` | CONFIRMED | Very large rows. A long tool list holds one of 2 connections for many inserts. | F, O | Fixture: oversize values are refused. |
| X7 | Some trust depends on deployment settings. The local test user header works if `NODE_ENV` is not `production` and `ALLOW_LOCAL_TEST_USER` is `true`. HSTS also depends on `NODE_ENV`. A test-run exemption matches any email on the account; the code does not check that it is verified. | `server.js:428-431`, `:462`, `:257-266` | ASSUMPTION. Deployment settings and Clerk settings were not read. Not a defect claim. | If set wrong: a header could name any user. | F, O | Live check: a test-user header is refused in production. |
| X8 | The public showcase page allows inline script. No encoding fault was found. | `server.js:2093` | CONFIRMED | A future encoding miss would run as script. | V | Fixture: the page policy has no `unsafe-inline` for scripts. |
| X9 | An old diagnostics table has columns for profile fact text. Nothing writes it at this pin. Account deletion does not clear it. It has no `user_id`. | `db-schema.js:330-359`; `server.js:669-698` | INDETERMINATE. Whether old rows exist needs production data. Not a defect claim. | If rows exist, profile facts survive a full erase. | R, O | Stored record read: count rows with non-empty `fact_texts`. |

### 1.3 Efficiency

| ID | Finding | Evidence at pin | Grade | Cost if left alone | Profile | Closing proof |
|---|---|---|---|---|---|---|
| E1 | Paid searches can repeat without end. Searches run before the monthly run allowance is checked. A pool failure does not move the window, so `next_run_at` stays due and the scheduler tries again every 15 minutes. A user with no runs left is also searched every 15 minutes. Manual runs that fail on the pool cost no run and can be repeated. Brave requests have no limit and no price record. | `server.js:1197-1234` (searches), `:1237-1250` (pool failure returns), `:1251-1260` (allowance, then window move), `:1492-1497`, `:43` | CONFIRMED (path). How often it happens is INDETERMINATE. The "no window move on pool failure" rule is ruled (`docs/04-srs.md:194`); the missing back-off is the finding. | One stuck user can cause about 96 search rounds a day. Each round is 13 or more searches. Brave bills per request. Google can start to refuse searches for everyone. | F, R, O | Fixture: a due user with a short pool or no allowance; a second scheduler pass within the back-off makes no search. |
| E2 | Opening the Gauge can call the model. A sentence that fails the check is not stored, so the next view calls again. Each call uses one of the 60 monthly run calls. The prompt says 200 characters; the check allows 240. | `server.js:1762-1777`; `public/app.js:1228-1238` | CONFIRMED | View-time spend. Run calls can run out before 30 runs. | R, F | Fixture: an invalid reply, then two views; one call only. |
| E3 | Some work repeats inside one request. A follow-up check can load the learning rows 3 times. A read route writes (`GET /api/profile/loop`). The home text route reads the whole logo and drops it. | `profile-loop.js:126`, `:137`; `learning.js:279-286`; `server.js:712-716`, `:2062-2067` | CONFIRMED | Slower pages and more load on 2 connections. | R, F, V | Fixture with a query counter. |
| E4 | Some spend is not fully recorded. A provider reply with no usage counts as $0. Gauge and project review calls have no per-call cost row. | `server.js:247-255`, `:364-375` | CONFIRMED | The $1.00 cap can read lower than real spend. | O | Fixture: an error reply with no usage keeps the reserved amount or records an estimate. |

**Token and cost accounting per run.** Counts are read from provider usage (`server.js:247-255`). The reservation is estimated at 4 bytes per token (`:241-246`). Totals are stored in `monthly_usage`, `weeks.cost_usd` and `run_diagnostics` (tokens, finish reason, cost). A call with no response keeps its reservation. Search cost is not recorded; Brave has a request count only.

### 1.4 Atomicity

| ID | Finding | Evidence at pin and interleaving | Grade | Cost if left alone | Profile | Closing proof |
|---|---|---|---|---|---|---|
| A1 | A run that is in flight can write after the user erased all data. (1) The run reads the profile. (2) `DELETE /api/me/data` commits. (3) The run saves a week, problems with profile facts, diagnostics and usage rows. No key links `weeks` to `profiles`. Erase does not check for a run in flight. | `server.js:1130`, `:669-710`, `:1399-1430`; `db-schema.js:181-193` | CONFIRMED | Personal data stays after "your data was removed". The sign-in is gone, so the user cannot delete it. | F, R, O | Fixture: erase during the model call; no rows for that user remain. |
| A2 | A follow-up answer is committed before its signal and proposal are written. If the later write fails, a retry returns "already answered". The signal is lost. | `profile-loop.js:227`, `:233`, `:263-264` | CONFIRMED | The user's answer never reaches the profile. | F, R | Fixture: fail `writeSignal`; a retry writes the proposal. |
| A3 | Other saves commit, then write more outside the transaction. A later error returns "failed" for a saved change. New project: a retry makes a second project. Also: decision then signals, rating then signals, and accepted insight (project, then insight state). | `projects.js:49-50`, `:80-82`; `server.js:546-549`, `:1907-1912`, `:1958-1966` | CONFIRMED | Duplicate projects, missing signals, an insight that can be accepted twice. | F, R | Fixture per path: fail the second write; no false failure and no duplicate. |
| A4 | What deletion does today (scope of #32; no fix designed here). Problem and set deletion each run in one transaction. A project made from a deleted option stays and keeps `option_id` and `problem_id`. Proposals made from deleted signals stay. Problem deletion works on any owned problem; #32 says latest set only. | `server.js:618-667`; `db-schema.js:57-76` | CONFIRMED | Links to rows that no longer exist. Text from a removed set can remain. | F, R | Fixture: delete a set that has a project and a proposal; read both. |
| A5 | A manual run left as "running" is closed only when a client polls it. A scheduled run that dies after the window moves waits a full cadence. The SRS asks for stale-run restart and state that survives restart. | `manual-runs.js:85-99`; `server.js:1258-1260`; `docs/04-srs.md:105`, `:236` | CONFIRMED. Partly prior record (Choice C R8, Q6). | A missed week with no message. | F, R, O | Fixture: kill a scheduled run; it is marked and tried once more. |

**Every multi-row write**

| Write | One transaction? | Where |
|---|---|---|
| Week, problems, options, paired sources | Yes. Diagnostics row is after it, by design. | `server.js:1399-1434` |
| Run allowance; call reservation | Yes, each. | `server.js:268-285`, `:298-362` |
| CMS home content with logo | Yes, one statement. | `site-content.js:35-40` |
| Profile save and version; undo; proposal decision; tool decision | Yes. Tool proposals after a profile save are outside. | `server.js:935-946`, `:951-963`; `profile-loop.js:383-416`; `tools.js:84-108` |
| Upload "enhance" proposals | Yes. Tool proposals and log row outside. | `server.js:894-916` |
| Public profile and answers; portfolio order | Yes. | `server.js:576-579`, `:535` |
| Project save; from option | Yes, then proposals outside (A3). | `projects.js:39-84` |
| Project, problem, set deletion; full erase | Yes. Sign-in removal follows erase and reports its own failure. | `projects.js:85`; `server.js:639-710` |
| Decision with chips; option edit; priority order | Yes. Signals after (A3). | `server.js:1895-1909`, `:1939-1946`, `:1976-1993` |
| Rating, Not me, single chip | Single row, then signals (A3). | `server.js:1954-1969`, `:2001-2024`, `:1917-1931` |
| Follow-up answer and proxy note | No (A2). | `profile-loop.js:211-284` |
| Signals to proposals | No, except during first history setup. | `profile-loop.js:26-66`, `:326-366` |
| Project insights; website review and its act | Insights yes; act result update separate. Review: two separate writes. | `project-improvement.js:61-66`; `website-review.js:357-358` |
| Startup backfills (problem sources; project slugs) | Sources: one statement. Slugs: row by row, safe to repeat. | `db-schema.js:518-535` |
| Tag backfill | None stands at this pin. | |

### 1.5 Maintainability

| ID | Finding | Evidence at pin | Grade | Cost if left alone | Profile | Closing proof |
|---|---|---|---|---|---|---|
| M1 | New sets save no problem tags. The prompt does not ask for tags of any kind. Rating and Not me signals loop over problem tags, so they write nothing for new sets. The Gauge gets tags only if the model adds option tags that were not asked for. No ruling that retires tag learning was found in the reset design note. | `server.js:1377` (`tags: []`); `run-pipeline.js:27`, `:89`; `profile-loop.js:302-310`; `learning.js:196-240` | CONFIRMED (problem tags). Option tags LIKELY empty. Uncertainty: what the model adds. | The learning Interest Gauge, a core promise, does nothing for new sets. No error shows. | F, R | Stored record read: tags on problems and options of the newest sets. |
| M2 | "Three signals" counts rows, not different problems. Saving a decision again writes its signals again, and the old ones stay. | `profile-loop.js:27-30`, `:286-291`; `server.js:1903-1912` | CONFIRMED | One problem saved 3 times can propose a profile line. The user still has to accept it. | F, R | Fixture: re-decide one problem 3 times; no proposal. |
| M3 | Text that states a rule the code does not hold. SRS names gates G1 to G4 (prior record, #161), stale-run restart (A5), and upload limits (X5). `AGENTS.md` asks for rate limits (X1). The search privacy check skips the summary and geography, yet the report says no profile text was in queries. | `docs/04-srs.md:105`, `:127`, `:192`, `:236`; `server.js:1018-1022`, `:1446` | CONFIRMED | Agents build from wrong text. The report claims more than it checks. | O | Doc amendment ruled; fixture for the check's scope. |
| M4 | One rule in several places. Floor 4: `run-pipeline.js:18`, `:132`; `server.js:2045`, `:2052`; `public-pages.js:39`; `manual-runs.js:14`. Allowance 30: `server.js:35`, `:1255`, `:1592`. "Kept option": `projects.js:8-11`, `graph.js:9-13`, `learning.js:112-116`. Review month count: `server.js:536`, `:541`, `:558`, `project-improvement.js:9`. "Latest set" order differs: `learning.js:133-134` and `server.js:1835`. | as listed | CONFIRMED. No wrong output shown. | A change to one copy drifts from the others. | O | One source per rule; existing tests stay green. |
| M5 | Dead or stale code. Functions the running app never calls: `seedCandidate`, `generationParseFailureAction`, `sameAdministrativePlace`, `isUniversalTool`, `snapshotToolKey`, `rawDiagnosticValue`, `ensureInitialVersion`. Unused table and columns: `run_candidate_diagnostics`, `profile_share`, `graph_weight_enabled`. `userSeed` is accepted and sent, but no screen sends it and the prompt does not mention it. Pairing reads `candidate.tags`, which is not asked for. `.env.example` names `AI_WEEKLY_CAP_USD` and `PUBLIC_SHOWCASE_HANDLE`, which nothing reads. Some old `tests/phase5-*` proofs still cut some of these functions out of the source and run them. | `server.js:83-104`, `:182-190`, `:1273`, `:1340`, `:1534`; `profile-loop.js:312`; `db-schema.js:249-250`, `:330`; `.env.example:12`, `:18` | CONFIRMED (by search of `src/`, `public/`, `scripts/`, `tests/`) | Readers and agents follow paths that do nothing. | O | Remove them with the old proofs that read them; search shows no references; current tests stay green. |

Counter check: `monthly_usage.run_count` has two writers by design (reserve and refund, `server.js:268-285`, `:1046-1062`). No conflict found.

## 2. Ranking

**Arithmetic.** Score = 100 × Risk + 10 × Cost + (4 − Size). Risk is compared first, then cost if left alone, then fix size (smaller first).

- Risk: 3 = user data exposed or kept, or spend or shared service with no bound. 2 = one user's data lost, wrong or duplicated, or service slowed or stopped. 1 = quality or a narrow path. 0 = no direct user or data risk.
- Cost if left alone: 3 high, 2 medium, 1 low.
- Size: 1 small, 2 medium, 3 large. Size is an estimate.

Ties keep the order shown.

| Rank | ID | R | C | Size | Score | Short name |
|---|---|---|---|---|---|---|
| 1 | E1 | 3 | 3 | 2 | 332 | Paid searches repeat |
| 2 | A1 | 3 | 2 | 1 | 323 | Run writes after full erase |
| 3 | X3 | 3 | 2 | 2 | 322 | Photo location data |
| 4 | X2 | 3 | 1 | 2 | 312 | Shared tag sentences |
| 5 | M1 | 2 | 3 | 2 | 232 | No tags on new sets |
| 6 | X4 | 2 | 2 | 1 | 223 | Website read has no size limit |
| 7 | A2 | 2 | 2 | 2 | 222 | Follow-up answer lost |
| 8 | A3 | 2 | 2 | 2 | 222 | Commit, then more writes |
| 9 | S1 | 2 | 2 | 2 | 222 | Public reads on 2 connections |
| 10 | X1 | 2 | 2 | 2 | 222 | No rate limits |
| 11 | S2 | 2 | 2 | 3 | 221 | Scheduler and locks in one process |
| 12 | A4 | 2 | 1 | 2 | 212 | Deletion leftovers |
| 13 | E2 | 1 | 2 | 1 | 123 | Gauge view spends calls |
| 14 | A5 | 1 | 2 | 2 | 122 | Orphan and lost runs |
| 15 | S3 | 1 | 2 | 2 | 122 | Lists with no limit |
| 16 | X5 | 1 | 1 | 1 | 113 | PDF page limit |
| 17 | X6 | 1 | 1 | 1 | 113 | Text with no limit |
| 18 | E4 | 1 | 1 | 1 | 113 | Spend not fully recorded |
| 19 | M2 | 1 | 1 | 1 | 113 | Repeat saves count as signals |
| 20 | M3 | 1 | 1 | 1 | 113 | Stale rules in text |
| 21 | E3 | 1 | 1 | 2 | 112 | Repeated work per request |
| 22 | X8 | 1 | 1 | 2 | 112 | Inline script allowed |
| 23 | M5 | 0 | 1 | 1 | 13 | Dead code |
| 24 | M4 | 0 | 1 | 2 | 12 | Duplicated rules |

**Not ranked, not defect claims:** X7 (ASSUMPTION) and X9 (INDETERMINATE). Each needs the proof named in its row first.

## 3. Recommended first fix

**E1: stop paid searches that cannot lead to a saved set.** It is the only finding where spend can repeat with no user action and no bound. It can also harm every user if the search source starts to refuse requests. The fix is small: check the allowance before the searches, and wait before a scheduled retry after a pool failure. The owner must first rule question 1, because the run order and window rule are written requirements.

## 4. Draft amendment lines for #113, #114 and #115

**Recommendations only. No issue was changed.** Numbers are left for the owner to rule.

**#113 Profile-from-entries**

- [ ] With a large fixture of approved entries (size ruled by the owner), one trigger reads a bounded number of entries, makes at most one model call through `callForUser`, and stays inside the run budget and the monthly cost cap (test).
- [ ] A capped, failed or cut-off call writes no proposal, uses no second weekly set, and a later trigger can try again (test).

**#114 Owner content import**

- [ ] An import file over the ruled size limit, or with an unknown shape, is refused with a plain line and writes nothing (test).
- [ ] An import run past the ruled time limit stops, leaves zero new rows, and can be run again (test).

**#115 Loop wiring**

- [ ] Work and sources of one user can never draft into another user's account, and a draft is not public until both acts are done (test).
- [ ] Every drafting call goes through `callForUser` and counts against a ruled per-run budget and the monthly cost cap; at a cap, no call is made and the user sees a plain line (test).
- [ ] A failed or cut-off call, or a stopped run, writes no partial draft, and a retry makes no duplicate entry (test).

## 5. Open questions for the owner

1. **E1.** May the allowance be checked before the searches, and may a scheduled pool failure wait before the next try? Recommendation: yes. Keep "a pool failure costs no run". Should Brave requests also get a monthly limit? That is a new cap, so it needs your ruling.
2. **M1.** Is tag learning still part of the product? Recommendation: decide this before #107, because #107 plans a tag backfill from problem tags.
3. **A4 and X2.** What must survive deletion under #32? Recommendation: nothing that came from the user's own sets.
4. **Journal lines.** Which fixture size, import size limit, time limit and drafting budget should section 4 use?
5. **M3 and X5.** Amend the SRS, or build to it? Recommendation: amend the gate and restart text; add a page limit.
6. **S2.** Is autoscale the right target for a timer-based scheduler? This is a hosting setting outside this audit.
7. **Order.** Accept the ranking and E1 as first?
