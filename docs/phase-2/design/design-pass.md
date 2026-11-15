# Your Kind of Change — Phase 2 Design Pass v1

Date: 11 Nov 2026
Lane: Phase 2 implementation thread (design + build).
Status: RULED by the owner on 11 Nov 2026. All four open points (Section 10) were ruled as recommended in this pass. The first runner prompt (Step 0, cadence) may now be written.
Base documents: the Phase 2 starter v1, and the choice and profile design note v1.
Base code: GitHub `main` at `4b6e2bc1e2933b03447b224b870ba8d4b38d25eb`, read in full for this pass (`src/server.js`, `src/db-schema.js`, `public/app.js`, `public/index.html`, `public/styles.css`).

Style: Plain English on the ASD-STE100 model. Short sentences. One idea per sentence.

---

## 1. Verified state at the start of this pass

- `main` is at `4b6e2bc`. It is the merge of the card contract (direction + deliverable).
- Prompt 36 is closed. Deployment `89f3b04e` is live. The record is issue #7 comment 6814413937.
- Issue #7 is open. It has 11 comments. Its last update time matches the Prompt 36 record.
- No pull request is open on the repo.
- The cadence build is not in flight. No cadence branch, commit, or pull request exists.
- Prompt 37 is not written. The old implementation thread waits for a Prompt 36 report paste. The research lane holds that report. This thread reads state from GitHub, so it does not need that paste.
- Result: this thread owns the cadence build as Step 0. There is no duplicate build to avoid, and no build to wait for.

## 2. Facts from the live code that shape this design

Each fact names its file. These facts ground every later section.

1. The store has five tables: `profiles`, `weeks`, `problems`, `ratings`, `ai_usage`. (`src/db-schema.js`)
2. `weeks` has one rule that blocks Phase 2: `UNIQUE (user_id, week_start)`. One set per user per week is enforced in the schema, not only in code.
3. The run logic lives inside the `POST /api/run` route (`src/server.js`, from line 341). It is not a named function. No scheduler exists in the code at all. The cadence build must first move the run logic into one named function. The Run button and the scheduler then call that one function.
4. `ai_usage` is keyed by week. The cost cap is a weekly cap (`AI_WEEKLY_CAP_USD`, default 0.05). The cadence build changes the accounting period to one month, as ruled.
5. A problem stores one lead article, as `lead_article` (jsonb). Its fields are: title, link, publisher, date, publishedAt, query, geography. (`src/server.js`, `searchArticles`, line 41; insert at line 471.)
6. All articles come from one feed: Google News RSS. An article has no type field. The card prints the word "News" as fixed text. (`public/app.js`, `renderCard`.)
7. The run finds up to 80 articles in one pool. The model picks one article per problem, by index. The other articles are not linked to that problem, and they are not stored. One link does exist: the lead article keeps its `query` field. That query names the search (topic + geography) that found it. Other articles with the same query come from the same search.
8. Problem tags are free text. The model writes them. Code keeps at most 8 per problem (`tags` jsonb on `problems`). There is no tag type. A tag does not say if it is a mechanism, an audience, or a theme.
9. The profile is one jsonb value (`profiles.profile_json`). Its parts are: summary, skills, workHistory, education, traits, interests, projects, limits, facts, geography. Each part is a list of plain text lines, except summary and geography. A line has no ID. A line is known only by its part and its exact text.
10. Actions on a card today are: rating (1–5), priority order, and Not me with one of five reasons. They live in `ratings`, one row per user and problem.
11. Old cards work by absence: a field that is NULL is not shown. New fields in Phase 2 must keep this rule. Old cards gain no new lines and no errors.
12. The client renders in one file, `public/app.js`, with plain DOM calls. There is no framework and no build step. The graph view must fit this fact (see Section 7).

## 3. Design rules for the whole phase

- New tables only. No existing table is reshaped, except the cadence changes in Section 4.
- Every new column on an old table is nullable and added with `ADD COLUMN IF NOT EXISTS`, in the style the schema file already uses.
- One decision per problem. A new decision replaces the old one as current. The old one is kept, marked replaced. Nothing the user chose is deleted.
- Actions attach to the latest set version only. The server refuses a write to a problem from an older version. The client shows older versions as read-only.
- No model call at view time. Pages, clusters, the Backlog, the Gauge, and the graph are computed from stored rows by plain code.
- No new service. No graph database. The graph is a view over the tables in this document.
- Profile text and rating history are never sent to search tools. This rule (NFR-02) does not change. Chips, picks, and edits are also never sent to search tools.
- The run cadence and the profile follow-up cap are two mechanisms. They share no setting and no counter.

## 4. Step 0 data model — cadence foundation

This section is short. The cadence build prompt will carry the full spec. The design pass fixes only the points that later steps depend on.

- `weeks` gains a `version` integer (1 for the first set in a window). The unique rule becomes `UNIQUE (user_id, week_start, version)`. `week_start` keeps its name in this step. It means the start of the user's current cadence window.
- A new table `run_settings` holds one row per user: `user_id`, `cadence_days` (integer, 1 to 30, default 7), `next_run_at` (timestamptz), `updated_at`.
- A new table `monthly_usage` holds the allowance: `user_id`, `month_start` (date), `run_count`, `reserved_usd`, `actual_usd`. The allowance counts runs, not cards. The old `ai_usage` table stays for old rows. New accounting reads and writes `monthly_usage` only.
- The run logic moves into one named server function. `POST /api/run` calls it. The scheduler calls it. A proof must show both paths call the same function.
- The scheduler is a timer inside the existing server process. It wakes, finds users whose `next_run_at` has passed, and calls the one run function for each. No new service is added.

RULED (owner, 11 Nov 2026): the monthly run allowance is 30 runs per user per month. The monthly money cap stays as a second guard. The trial cap values on issue #4 remain open as a separate item; they do not block this step.

## 5. Data model — choices, decisions, chips, sources

### 5.1 Options

New table `options`:

- `id` text, primary key.
- `user_id` text, not null.
- `problem_id` text, not null. Foreign key to `problems (id, user_id)`, delete cascades.
- `role` text, one of `strong`, `unusual`, `wild`. Null when `origin` is `user`.
- `origin` text, one of `model`, `user`. A "Write my own" entry is an option with origin `user`.
- `position` integer. 1, 2, 3 for model options, in role order. 4 for a user option.
- `text` text, not null. For a model option, this is the original text. It never changes. Edits live in `option_edits` (Section 5.3).
- `difference_label` text. For example: fastest, most novel, cheapest. Null for a user option.
- `mechanism_tag` text. One short tag. Null for a user option, unless the user adds one later (not in the first build).
- `audience_tag` text. One short tag. Same rule as above.
- `created_at` timestamptz.

Rules:

- One run writes exactly three model options per problem, one per role.
- The old `problems.deliverable` column stays. It is legacy data. New cards do not write it. Old cards keep showing their single "You would make" line, as they do today.
- The model writes options in the same single generation pass as the problem. The option fields join the existing card contract: each candidate problem carries an `options` list with role, text, difference label, mechanism tag, and audience tag.
- Validation is plain code, in `validateProblems`. New drop counts: `bad_options` (not exactly three, or a role missing, or a role repeated), `bad_option_shape` (empty text, or text over one sentence in length by the length cap), `bad_option_tags` (mechanism tags do not differ across the three, or a label is missing). A card that fails option validation is dropped, like a card that fails today. Repair text names the failed option rule, in the style of the direction and deliverable repair texts.
- Problem tags and option tags stay separate. Problem tags describe the problem (theme). Option tags describe the project (mechanism, audience). The graph uses both (Section 7).

### 5.2 Decisions

New table `decisions`:

- `id` text, primary key.
- `user_id` text, not null.
- `problem_id` text, not null. Foreign key to `problems (id, user_id)`, delete cascades.
- `kind` text, one of `pick`, `none`, `own`.
- `option_id` text. The picked option, for kind `pick`. The user option, for kind `own`. Null for kind `none`.
- `is_current` boolean, not null, default true.
- `created_at` timestamptz.
- `replaced_at` timestamptz. Null while current.

A partial unique index enforces one current decision per user and problem: unique on `(user_id, problem_id)` where `is_current` is true.

A change of mind is a new row. The old row gets `is_current = false` and a `replaced_at` time. The Project Ideas page reads current decisions. The graph reads current decisions for edges, and can show replaced decisions in a node's detail on request.

### 5.3 Edits

New table `option_edits`:

- `id` text, primary key.
- `user_id` text, not null.
- `decision_id` text, not null. Foreign key to `decisions`.
- `option_id` text, not null.
- `before_text` text, not null.
- `after_text` text, not null.
- `created_at` timestamptz.

The first edit has `before_text` equal to the option's original text. A second edit has `before_text` equal to the first edit's `after_text`. The current project text of a picked option is the last edit's `after_text`, or the option text when no edit exists. The original is always one read away. This is the provenance rule from the design note, in stored form.

### 5.4 Why chips

New table `decision_chips`:

- `id` text, primary key.
- `user_id` text, not null.
- `decision_id` text, not null. Foreign key to `decisions`.
- `chip_kind` text, one of `pick_reason`, `pass_reason`, `failure_reason`.
- `chip_value` text, not null. A check rule holds the allowed values per kind (below).
- `free_text` text. The user's own words. Stored as written. Never rewritten. Null when not given.
- `created_at` timestamptz.

Allowed values, from the design note as ruled:

- `pick_reason`: `best_fit`, `fastest_to_build`, `most_novel`, `most_useful`.
- `pass_reason`: `too_big`, `wrong_audience`, `too_costly`, `too_similar`, `not_my_skills`.
- `failure_reason` (for kind `none` or `own`): `all_too_similar`, `none_fits_my_skills`, `wrong_problem`, `better_angle`, `too_big`, `bad_timing`.

One value repeats across kinds (`too_big`). The kind column keeps the meaning clear. Reports must never merge counts across kinds.

Save rules, as ruled:

- A `pick` saves with zero or more chips. No chip is required.
- A `none` or `own` save requires exactly one `failure_reason` chip before it saves. The client asks for one tap. The server checks the rule too.
- Free text is always optional.

### 5.5 Problem-level sources

New table `problem_sources`:

- `id` text, primary key.
- `user_id` text, not null.
- `problem_id` text, not null. Foreign key to `problems (id, user_id)`, delete cascades.
- `title` text, not null.
- `type` text, not null. One of the plain-word types from the design note: `news_article`, `research_paper`, `journal_article`, `press_release`, `white_paper`, `policy_report`, `art_publication`, `social_post`, `preprint`. The client shows plain words, not these codes.
- `publisher` text.
- `source_date` date.
- `link` text, not null.
- `is_lead` boolean, not null, default false.
- `paywall` boolean. Null means "not known". The client shows a paywall mark only when this value is true. It never guesses.
- `created_at` timestamptz.
- Unique on `(problem_id, link)`.

How rows are written:

- Backfill: each existing problem gets one row, from its `lead_article`. Type is `news_article`, because the feed is Google News RSS. `is_lead` is true. `paywall` is null.
- New runs: at save time, the run writes the lead article as one row (`is_lead` true, type `news_article`). It also writes up to two more articles from the same search. "Same search" means the same `query` value as the lead article. Those rows have `is_lead` false and type `news_article`. The cap is three sources per problem.
- The `problems.lead_article` column stays. Old reads keep working. New cards read sources from `problem_sources`.

A gap between the note and the code, stated plain: the design note lists many source types. The live feed gives one type only: news articles. The other types exist in the schema now, so a later feed can use them. No type is ever inferred from a title or a publisher name.

RULED (owner, 11 Nov 2026): the cap is three sources per problem. The extra two come from the same search as the lead article. The owner's reason: the cap of three gives more nuance. A cap of one was not chosen.

## 6. The card choice UI

The card keeps its current order, with two blocks added and one block changed. All text below is the user's view.

1. Title, statement, direction, first move, and the "Why you" line stay as they are.
2. The single "You would make" line is replaced on new cards by the choice block. Old cards keep the single line.
3. Choice block:
   - A short heading: "Choose a project for this problem."
   - Three options, in role order. Each option shows: its text (one sentence), a role label in plain words ("Strong fit", "Unusual angle", "Wild card"), its difference label, and its two tags (mechanism, audience).
   - The role order is fixed. It is not rotated. Reason: the role is the meaning of the position. A rotated order would hide which option holds which role. Pick data still records the role, so a position effect can be read from the data later if needed.
   - No option is marked as recommended. No rationale line sits under one option only. This follows the evidence note: a one-sided rationale makes that option more persuasive, right or wrong.
   - Two more actions sit under the three options, with equal visual weight: "None of these" and "Write my own".
4. Sources block (new cards and old cards alike, from `problem_sources`):
   - A heading: "Sources for this problem."
   - One line per source: title as a link, then publisher, date, and the plain-word type.
   - A trust note line appears only where it applies: a press release is the maker's own claim; a white paper is an industry claim; a preprint is not yet peer reviewed. News articles carry no trust note.
   - A "Paywall" mark appears only when `paywall` is true.
5. Decision states. The block changes by state, and every state is one tap or one short form:
   - No decision: the three options are buttons in one group. "Write my own" opens one text field and a save button.
   - Pick saved: the picked option is marked "Your pick". Two small actions appear: "Edit" and "Change". Optional pick and pass chips appear as one-tap buttons under the pick. They never block any other use of the card.
   - Edit open: the current text sits in a text field. Save writes an `option_edits` row. A "See original" line shows the original text on demand.
   - None chosen: the six failure chips appear. One tap saves. The three options stay on the card, greyed in text only, never removed.
   - Own saved: the user's text shows as "Your project". It can be edited, with the same edit rules.
6. Access rules for the block:
   - Real buttons and a real radio-style group. Full keyboard use. Visible focus, in the style the stylesheet already uses.
   - Saving a decision does not rebuild the whole week view. It updates the one card. This is the Not me picker lesson, applied on purpose: a re-render must never destroy an open control on the card.
   - On an old version of a set, the block is read-only. It shows the decision that was current for that version's problems, with no save controls.

## 7. Project Ideas page and the idea graph

### 7.1 Data the page and the graph read

Nodes, and where each node comes from:

- Problem: a row in `problems`.
- Project idea: a row in `options` (model or user origin).
- Tag: a distinct normalized tag string. Sources of tags: problem tags (theme), option mechanism tags, option audience tags. Normal form: trim, lower case. The display form is the first stored form.
- Source: a row in `problem_sources`.
- Decision: a current row in `decisions`.
- Profile line: one line of the profile (Section 8), named by its part and its exact text.

Edges, and the stored relation each one traces to:

- `option-of-problem`: `options.problem_id`.
- `tagged-with`: a tag string on a problem or an option.
- `supported-by-source`: `problem_sources.problem_id`.
- `picked-over`: a current `pick` decision, read with the two unchosen model options of the same problem.
- `edited-from`: a row in `option_edits`.
- `written-as-own`: an option with origin `user`, read with its `own` decision.
- `signal-supports-profile-line`: a row in the signal ledger (Section 8) that names a profile line.

No edge is stored as a graph row. Each edge is computed from the relation named above, at read time, by plain code. A user can open any edge and see the stored row it came from. No model call runs at view time. If a relation does not exist in the store, the edge does not exist in the view.

### 7.2 First form — ships with the choice build

A new page, "Project Ideas", linked from the week view.

- Kept ideas list: every option that is picked, edited, or written by the user, plus every unchosen model option. Each row shows: the project text (current text, with an "Edited" mark when an edit exists), the problem title, the role or "Your own", and its tags.
- Cluster blocks: one block per tag that has two or more kept ideas. A block shows the tag, the count, and the idea names. A block tap filters the list to that tag.
- A user with kept ideas from two runs sees shared tags across runs, with no manual linking. Runs are not a filter by default. The list spans all of the user's sets.

### 7.3 Full form — its own later build

- A graph view of the same data: nodes and labelled edges, drawn with plain SVG inside `public/app.js`. No new library. Reason: the repo rule is no new dependency without a written reason, and plain SVG covers this size of graph (tens of nodes per user, not thousands).
- Filters: by tag, by theme (problem tag), and by decision status (picked, edited, own, unchosen, none).
- A node tap opens a detail panel: the problem and its statement, its sources, the decision, the chips, and the edit history.
- The user's own ideas and edited picks look distinct from unchosen options: a different node outline and a text mark ("Your own", "Edited"). Colour is never the only difference.
- List and table alternative, of equal standing: the same nodes and filters as a table (idea, problem, tags, status, sources count, decision date). The table has the same data as the graph. It is not a reduced view.
- On a small screen, the list is the default and the graph is opt-in. On any screen, a switch to the list or table is one tap.
- Every control works by keyboard. Every node in the graph has a matching row in the table, so a screen reader user loses nothing.

## 8. Profile loop data model

### 8.1 Profile lines

A profile line is one entry in one profile part (for example, one line in `interests`), or the summary. A proposal names a line by part plus exact old text. On accept, the server finds that exact text in that part and applies the change. If the exact text is no longer there, the proposal is marked stale. A stale proposal is never applied. This rule needs no new ID system, and it fails safe.

### 8.2 Signal ledger

New table `signal_ledger`:

- `id` text, primary key.
- `user_id` text, not null.
- `signal_class` text, one of `direct`, `repeated`, `proxy`.
- `signal_key` text. The direction of the signal, in a short stable code. For example: `chip:pass_reason:too_big`, `pick:role:wild`, `answer:want:repair`.
- `detail` jsonb. The evidence: counts, one example, the quoted answer for a direct signal.
- `source_kind` text and `source_id` text. The decision, chip row, rating, or answer the signal came from.
- `profile_part` text. The one profile part the signal points at. Null when it points at none yet.
- `counted_for` text. The proposal ID this signal was counted into. Null until used.
- `created_at` timestamptz.

Weights, as designed in the note (§5.2, ready design): direct signals propose a change at once. Repeated signals propose a change at three or more that point the same way. Proxy signals never act alone and never change a gate fact.

### 8.3 Proposals and versions

New table `profile_proposals`:

- `id` text, primary key.
- `user_id` text, not null.
- `action` text, one of `add`, `replace`, `remove`.
- `profile_part` text, not null.
- `old_text` text. Null for an add.
- `new_text` text. Null for a remove.
- `reason_text` text, not null. The signals that caused it, in plain words, with the count and one example for a repeated-signal proposal.
- `signal_ids` jsonb. The ledger rows used.
- `status` text, one of `proposed`, `accepted`, `accepted_edited`, `rejected`, `stale`.
- `created_at`, `decided_at` timestamptz.

New table `profile_versions`:

- `id` text, primary key.
- `user_id` text, not null.
- `version` integer, not null. Unique per user with `user_id`.
- `profile_json` jsonb, not null. A full snapshot, in the same shape as `profiles.profile_json`.
- `change_note` text. The proposal ID and its reason, or "manual edit".
- `created_at` timestamptz.

An accepted proposal writes one new version row and updates `profiles`. Undo restores the prior version row as current and writes a new version row that records the undo. A rejected proposal is never proposed again in the same form: before a new proposal is written, code checks rejected rows for the same part, action, and new text.

### 8.4 Follow-up sets

New table `profile_followups`:

- `id` text, primary key.
- `user_id` text, not null.
- `window_start` date, not null. The week window of the offer. Unique on `(user_id, window_start)`. This unique rule is the weekly cap, enforced in the schema.
- `trigger_kind` text, one of `gap`, `conflict`, `new_interest`.
- `questions` jsonb. One to three questions, each with its kind (direct or proxy), its text, and its answer choices.
- `status` text, one of `offered`, `answered`, `skipped`.
- `created_at` timestamptz.

This table shares nothing with `run_settings`. No counter is shared. A follow-up set never blocks a run.

### 8.5 The first question set

The profile still starts from the user's own text. The first set then asks the six direct questions from the note (§5.3), with want and enjoy as separate lines, plus at most two proxy questions from the bank (§5.4). Each proxy answer shows its mapping in plain words at once, and the user can correct or delete it. Answers are stored as `direct` or `proxy` ledger signals, and direct answers create proposals at once. A skip stores no data. A skip is never read as a negative answer.

## 9. Backlog and Interest Gauge (Step 5) — design notes

No new tables. Both are computed reads, in one learning pass over: ratings, priority order, Not me marks and reasons, decisions, chips, and edits.

- Backlog: the top 10 kept project ideas. Order: the user's priority order first, then rating. An idea is "kept" when its decision is `pick` or `own`, or when its problem holds a rating of 4 or 5 and no decision yet. Each Backlog row shows the idea, its problem, and why it ranks there (rating, priority place, pick), in plain words.
- Interest Gauge: one row per tag with signal on both sides — stated interest (profile lines) and shown interest (picks, ratings, chips). Each row shows a simple level (low, middle, high) per side and a note when the two sides disagree. A disagreement is a `conflict` trigger for the profile loop.
- Both reads are period-neutral. They read the latest version of each set for actions, and all versions for kept ideas. The words "week" and "weekly" do not appear in their rules.

RULED (owner, 11 Nov 2026): the mixed rule stands, as written above. The owner's reason: the mixed rule supports human–AI collaboration. It does not hand the ranking to the AI alone. The smaller picks-only rule was not chosen.

## 10. Points ruled by the owner (11 Nov 2026)

All four points were ruled on 11 Nov 2026. In each case the owner accepted the recommendation in this pass. No point in this pass is open: the rest carries a ruling from the starter or the design note.

- Point A — RULED: the monthly run allowance is 30 runs per user per month (Step 0). The monthly money cap stays as a second guard. Issue #4 (trial caps) remains open as a separate item.
- Point B — RULED: sources are capped at three per problem. The extra two come from the same search as the lead article (Step 2). Reason given: more nuance.
- Point C — RULED: the Backlog keeps high-rated undecided problems beside picks (Step 5), as designed in Section 9. Reason given: the mixed rule supports human–AI collaboration over full delegation to the AI.
- Point D — RULED: the graph full form ships after the profile loop, per the starter sequence. It is a starting point that later decisions can build on. Moving it earlier stays possible as a labelled sequencing choice, not a dependency.
- Point E — RULED (owner, 11 Nov 2026, after the design pass; full text in Section 13): a profile-share slider ships in the cadence build. Its later changes are consent-based only, never automatic. Point F was ruled on 12 Nov 2026; see Section 13.2.
- Point F — RULED (owner, 12 Nov 2026; full text in Section 13.2): Form 1 yes; Form 2a yes with terms; Form 2b deferred, with a ruled design direction for its future form (targeted guided openness, decided by the user).
- Settings page — RULED as planned work (owner, 12 Nov 2026; see Section 13.3): the run settings move to a dedicated page, with a breadcrumb link to it on the main page.

## 11. Acceptance criteria, per step

Each step names: the user profile it serves (the loop: Curious Visitor, Tinkerer, Aspiring Creator, Independent Interactive Artist — read here as: a first-time user, a returning user who rates and picks, a user who edits and writes their own, and a user who builds a body of kept ideas over time), what changes for existing users and their saved data, what must not break, and how the change stays simple to manage. Deployed acceptance runs on the published app in every step, as in Phase 1. A line that cannot be exercised is indeterminate. It is not passed and not failed.

### Step 0 — Cadence build (Codex)

- Serves: the Tinkerer. A returning user sets their own rhythm.
- Criteria:
  1. One run function exists. The Run button path and the scheduler path call it. A code read proves the single call path, and a fixture run proves each path saves a set.
  2. A user sets a cadence from 1 day to 30 days. The default is 7. The setting saves and survives a reload.
  3. A manual run inside a window saves a new version. The older version stays visible and read-only. A write to an older version's problem is refused by the server.
  4. A scheduler proof runs the same day: a fixture user with a past-due `next_run_at` gets a new set at the next scheduler wake. No week is waited out.
  5. The monthly allowance counts runs. A fixture user at the limit is refused the next run, manual or scheduled, with a plain message.
  6. The profile follow-up cap is not touched by this step. No shared setting or counter exists in the code.
  7. The profile-share slider (Section 13.1) saves a value from 50 to 90 and survives a reload. A stub-pool proof at 50 and at 90 selects lane counts within one of the target quotas for a 12-card set. No code path in this step changes the value without a user save.
- Changes for existing users: their saved weeks become version 1 of their window. Their ratings, order, and marks do not change. The weekly cost cap stops applying to new runs; the monthly allowance starts at zero for the current month.
- Must not break: profile save, the card contract fields (direction, deliverable), two-account isolation, NFR-02.
- Simple to manage: one settings row per user, one usage table, one run function, one scheduler timer.

### Step 1–3 — Choice build: options, decisions and edits, chips, sources, Project Ideas first form (Codex)

- Serves: the Curious Visitor first (a first run must show clear choices), then the Tinkerer and the Aspiring Creator (pick, edit, write their own).
- Criteria:
  1. A new run saves 12 cards. Each card has exactly three model options, one per role, each with a difference label, a mechanism tag, and an audience tag. Drop counts for the option rules appear in the run report.
  2. Option validation is plain code. No extra model pass runs for validation or for sources.
  3. A pick saves with no chip tap. A pick with chips saves the chips as rows with the right kind and value.
  4. A "None of these" save with no chip is refused by the client and by the server. With one chip tap, it saves.
  5. A "Write my own" save stores an option with origin `user`, and asks for one chip tap under the same rule.
  6. An edit saves a new `option_edits` row. The card then shows the edited text. "See original" shows the option's first text. A second edit chains from the first edit's text.
  7. Unchosen options are kept. They appear on the Project Ideas page with their problem and tags.
  8. Each new problem has one to three source rows. The lead row matches the old lead article data. Old problems show one source row each, from the backfill, with type shown as "News article" and no paywall mark.
  9. The Project Ideas page shows cluster blocks. A tag with two or more kept ideas from two different runs forms one block with the right count. A block tap filters the list.
  10. An existing user's old cards show no choice block and no error. Their single "You would make" line still shows. Their ratings, order, and marks are unchanged.
  11. A decision save updates one card only. An open control on another card is not destroyed by the save.
  12. Two-account isolation holds for options, decisions, chips, edits, and sources, read and write.
- Changes for existing users: old sets stay as they are, plus one backfilled source row per problem. The choice block appears only on cards from new runs.
- Must not break: the one run path from Step 0, the monthly allowance, the latest-version rule, the card contract checks for direction (the deliverable check moves to the option rules; the report line is renamed, not dropped).
- Simple to manage: five new tables, each with one job. No option data is stored in jsonb on the problem, so every option is a row that the graph and the Gauge can read.

### Step 5 — Backlog and Interest Gauge build (Codex)

- Serves: the Tinkerer and the Aspiring Creator. A returning user sees what the product has learned.
- Criteria:
  1. The Backlog shows at most 10 kept ideas, in the order of Section 9, each with its plain-word reason.
  2. The Gauge shows one row per tag with signal, with stated and shown levels, from one pass over ratings, priority, Not me, picks, chips, and edits.
  3. A new pick changes the Gauge on the next read, with no model call.
  4. A disagreement row names the conflict in plain words. It can serve as a profile-loop trigger in Step 6.
  5. Old data alone (ratings and Not me from Phase 1, no picks yet) still produces a Backlog and a Gauge. No user sees an empty page for lack of picks.
- Changes for existing users: two new views. No stored data changes.
- Must not break: all Step 1–3 reads. The learning pass is read-only.
- Simple to manage: no new tables. One read module computes both views.

### Step 6 — Profile loop build (Codex)

- Serves: the Curious Visitor (the first question set, under five minutes, skippable) and all returning users (the profile visibly learns).
- Criteria:
  1. A new user can finish the first set in under five minutes, or skip it and still get cards.
  2. No existing profile changes in any way until that user accepts a proposal. Picks, ratings, and kept options do not change when a proposal is accepted.
  3. A direct answer creates a proposal at once, with the answer quoted as its reason. Accept, edit-then-accept, and reject all work.
  4. Three repeated signals that point the same way create one proposal. The proposal names the count and gives one example. Two signals create none.
  5. A proxy answer alone creates no proposal and changes no gate fact.
  6. Every change in the history view shows the old line, the new line, the reason, and an undo action. Undo restores the prior text.
  7. A rejected proposal is not proposed again in the same form.
  8. At most one follow-up set is offered per user per week, and only when a gap, conflict, or new interest exists. A user with no trigger sees no questions that week. A follow-up never blocks a run.
  9. A stale proposal (its old line no longer exists) is marked stale and is never applied.
- Changes for existing users: their profile text is copied into version 1 at first read. Nothing else changes until they accept a proposal.
- Must not break: the profile gate in the run (at least two facts), NFR-02, the run cadence (separate mechanism, separate counter).
- Simple to manage: one ledger, one proposal table, one version table. No second profile store.

### Step 4, full form — Idea graph build (Codex)

- Serves: the Independent Interactive Artist end of the loop. A user with a body of kept ideas sees its shape.
- Criteria:
  1. A user with kept ideas from two or more runs sees the connections between them (shared tags, same problem family) with no manual linking.
  2. Every edge in the view traces to a stored relation. The detail panel names the relation and shows the stored row's key facts.
  3. No relation is created by a model call at view time. The graph read makes zero model calls.
  4. Filters by tag, theme, and decision status change the graph and the table in the same way.
  5. The user's own ideas and edited picks are distinct from unchosen options by outline and by text mark, not by colour alone.
  6. The table view holds the same data as the graph. On a small screen the list is the default. The graph is opt-in.
  7. All graph actions work by keyboard. Each graph node has a matching table row.
- Changes for existing users: a new view. No stored data changes.
- Must not break: the Project Ideas page (the graph is a second view of its data, not a replacement).
- Simple to manage: one read that returns nodes and edges as data. The client draws. No graph store exists to keep in sync.

## 12. What this pass does not do

- At the time of writing it wrote no runner prompt. The owner ruled on this pass on 11 Nov 2026 (Section 10). The first prompt (Step 0, cadence) is written next, as Prompt 37.
- It changes no code, no schema, and no document outside this file.
- It does not retire Prompt 29 in any other thread, and it does not paste anything into the old implementation thread. The cadence build in this thread makes that thread's wait moot, on the owner's word in this thread.

## 13. Ruled additions after the design pass (11 Nov 2026)

### 13.1 Point E — the profile-share slider (RULED, with the consent mechanism)

- A settings slider sets `profile_share`: the share of a set that comes from the user's profile and interests. The rest is the open share. Range: 50 to 90. The open share never falls below 10, and the profile share never reaches 100, so no set is all profile or all open.
- The slider ships in the cadence build (Step 0). It is stored as `profile_share` in `run_settings`. It has a real effect in that same build: the lane quotas in set selection read it (Novel lane = open share; Interest and Project lanes split the profile share). The generation text states the target mix, so the candidate pool can meet the quotas at the range ends.
- Start points, shown on the slider: a new user starts at 60 (thin signal). A user with ratings and picks starts at 70 (the product base line, near the old rule of thirds). A user with a rich graph of kept ideas starts at 75. The literature review gives no mix figure; these start points are product judgements, stated as such, not study findings.
- CONSENT MECHANISM (owner ruling, 11 Nov 2026, his words in substance): the value is NEVER reset automatically as the user gives more preference detail. A new degree is determined after a scheduled profile follow-up set is answered (the follow-up sets of Section 8.4 — at most one per week, only on a trigger). The determination is then offered to the user as a recommendation, in the same shape as a profile proposal: current value, proposed value, and the reason in plain words. The value changes only when the user accepts. The user may also edit the value, or reject the recommendation. A rejected recommendation is not offered again in the same form. Between follow-ups, the value changes only when the user moves the slider and saves.
- Build split: Step 0 builds the slider, its storage, its effect, and the user-set path. The determination-and-recommendation path is built in the profile loop step, where the follow-up sets live. Step 0 must not build any automatic change of the value.

### 13.2 Point F — the graph informs future decisions (RULED, owner, 12 Nov 2026)

- Owner direction (11 Nov 2026): the graph should also inform future decisions. This is recorded as a direction of the phase, next to Point D.
- Form 1 — RULED YES: the graph informs the user. A card or idea shows its graph links in plain words (for example, shared tags with kept ideas). It ships with the graph step (Step 4, full form).
- Form 2a — RULED YES, with terms: the graph informs the system inside the profile share only. Before a run, plain code reads stored graph facts; strong clusters add weight to selection inside the profile share. The graph never reduces the open share the user set. Terms: (1) the weights come from the user's acts only — picks, own ideas, chips, ratings; an unchosen option is no signal; (2) the run report names the steering in plain words when it acts; (3) a switch in the run settings turns it off; (4) it stays inactive until the user holds at least 10 recorded decisions. It ships with the Backlog and Interest Gauge step (Step 5), where picks and chips exist.
- Form 2b — NOT RULED for build; deferred with an owner direction (12 Nov 2026): overall guided openness (tags next to strong clusters steering the open share as a whole) is not accepted in that form. Work is steered toward a reality where guided openness can ship without the drawbacks. The owner's stated best form: TARGETED guided openness decided by the user — the user chooses which adjacent areas the open share may lean toward, rather than the system steering the open share overall — with the aim of leading the user to think more deeply, not of narrowing the field. Step 4 and Step 5 work must not close off that future form: no design choice in them may make a user-selected, per-area openness control impossible to add later.
- Neither form was needed for Step 0, and Form 2 was not built into the cadence build.

### 13.3 Settings page (RULED as planned work, owner, 12 Nov 2026)

- The run settings (days between runs, profile share, runs used) move to a dedicated settings page. The main page keeps a breadcrumb link to that page, in place of the settings block that now takes space on the main page at load.
- This is a small build and is planned work. Its slot is set when the Step 5 design is written; the natural home is beside Step 5's view work.
