# Your Kind of Change — Step 5 Design v1

Status: design, written 12 Nov 2026, for owner review. No build is authorised by this document.
Builds on: the Phase 2 design pass v1 (Sections 7, 9, 11, 13.2, 13.3), the owner's rulings on Points C and F, and the owner's product follow-ups of 12 Nov 2026.
Shipped already: Step 0 (cadence, slider, monthly counting), Steps 1–3 (choices, sources, Project Ideas first form), and the fetch-resilience fix. Production main is `65f2dc3`.

## 1. The arc and the order

Step 5 lands as two builds, in this order:

- **Build A — the settings page (small).** Ruled as planned work (design pass §13.3). It ships first for two reasons. It is small and independent. And Form 2a needs a switch, and the switch needs a home: building the switch on the settings page now means Step 5 does not build it twice.
- **Build A2 — intent (small).** Ruled by the owner on 12 Nov 2026 (§11 of this design). It ships between Build A and Build B, so the Gauge can read intent from the start.
- **Build B — the learning pass (Step 5 proper).** One build with three parts: the Backlog and the Interest Gauge (design pass §9), the Project Ideas insight changes (the owner's follow-ups 2 and 4, first form), and Form 2a (graph weighting inside the profile share, §13.2 terms).
- **AMENDMENT (owner ruling, 12 Nov 2026, after the Prompt 48 report): Build B ships Parts 1–2 only.** Form 2a (§7) moves to its own design + build. Reason: §7's mechanic scores `selectWeek` candidates by their option tags, but `selectWeek` runs before generation and its candidates are articles, which hold no option tags; neither design document defines a scoreable tag at that point. §7 stays as the record of the ruled terms; its mechanic is reopened for design (leading candidate: over-generate in the profile lanes, then fill the quotas by option-tag score). Nothing user-facing is lost by the split: Form 2a stays inactive below 10 current decisions, and the switch and count already shipped in Build A.

Form 1 (link cues on cards and ideas) is not in this arc. It ships with the graph step (Step 4), as ruled.

## 2. Build A — the settings page

- The app gains a Settings view, in the same view pattern as Project Ideas. A link button, "Run settings", sits on the main page next to the "Project Ideas" button. That link is the breadcrumb the owner ruled: the main page keeps the way in, and gives back the space.
- The view holds what the main page panel holds now: days between scheduled runs, the profile share slider with its line, runs used this month, and the next scheduled run date. The Save button and its behaviour do not change.
- One new control joins the view: the Form 2a switch. Stored as a new column `graph_weight_enabled` on `run_settings`, default true. Label: "Let my picks shape future sets". Plain subtext: "When this is on, tags from projects you picked or wrote weigh more in the profile part of a set. It never changes the open part. It starts after you have recorded 10 decisions." When the user's current decision count is under 10, the view shows one more line: "Not active yet — N of 10 decisions recorded." The counting of a decision follows §13.2: current decisions of any kind (pick, none, own).
- The settings read and write (`GET/PUT /api/settings`) gain the one field. No other endpoint changes.
- Nothing moves in storage for the existing fields. Existing users keep their saved cadence and share. The scheduler reads the same rows as now.
- Must not break: the slider save and its effect on lane quotas; the cadence save; the runs-used read; the main page load order.

## 3. Build B, part 1 — the learning pass

- One read module computes both views from stored rows only. Sources: ratings, priority order, Not me marks and reasons, decisions, decision chips, and option edits. No new tables. No model call at view time, as everywhere in this product.
- Both reads are period-neutral (design pass §9): they read the latest version of each set for actions, and all versions for kept ideas. The words "week" and "weekly" do not appear in their rules.

## 4. The Backlog

- Kept rule (Point C, ruled): an idea is kept when its current decision is `pick` or `own`, or when its problem holds a rating of 4 or 5 and no decision yet. The mixed rule stands because it supports human–AI collaboration over full delegation to the AI.
- The Backlog shows at most 10 kept ideas. Order: the user's priority order first, then rating (design pass §9). The build prompt pins the exact sort keys from the stored fields.
- Each row shows: the idea text (current text, with an "Edited" mark when an edit exists), its problem title, its role or "Your own", and its reason in plain words. Reason forms: "You picked this." / "You wrote this." / "You rated its problem 5, with no decision yet." A row from priority order names the place: "Your priority place 2."
- The Backlog is its own view, linked from the sets page and from the Project Ideas page.
- Low-data rule (design pass §11, Step 5 criterion 5): ratings and Not me marks alone, with no picks yet, still produce a Backlog. No user sees an empty page for lack of picks. A user with no kept ideas at all sees one plain line that says what will appear there.

## 5. The Interest Gauge

- One row per tag that holds signal. Signal sources: option mechanism and audience tags, and problem tags, in normal form (trim, lower case), as in design pass §7.1.
- Each row shows two levels, each low, middle, or high:
  - Stated: the tag's match with the user's profile lines.
  - Shown: the tag's weight in the user's acts — picks, own ideas, ratings of 4–5, and pick-reason chips count for; Not me marks and failure-reason chips count against.
- The exact level thresholds are product judgements, not study findings. They are set in the build prompt and shown to the owner at deployed acceptance, where he can rule them up or down. The shape does not change with the thresholds: two levels and, when they part, one note.
- A disagreement row names the parting in plain words: "You say this matters. Your picks do not show it yet." or "Your picks return to this. Your profile does not name it." A disagreement is a `conflict` trigger for the profile loop (Step 6). In this step the row is display only; no proposal is written.
- Intent rows (added by the §11 ruling): the Gauge also carries one row per intent. The stated side reads the user's picked intents (profile lines from Build A2). The shown side reads the intent tags on kept ideas. The same level shape and the same disagreement notes apply.
- **POST-ACCEPTANCE FEEDBACK (owner, 12 Nov 2026, Prompt 50 deployed acceptance — the Gauge line was graded NEEDS CHANGE):** the build works as designed, and the owner rules the design wanting on the live page. His words, recorded in full on issue #7 (comment 6835513608): the tags feel too basic and scattered; they need proper capitalization and a short description; a row should show "not available" when no related project was indicated; clicking a tag card or a "Your projects are for" card should open a view of all related project/problem ideas, so decisions can be made or changed more easily. In the same sitting he added two wider asks, recorded as product follow-ups outside this design: a search function across all problem sets, and richer sorting (timeline as a filter/sort, alphabetical ascending/descending, and by general category when categories are introduced properly). No threshold verdict was given; the cut points stand as set in Prompt 49 until he rules on them. The response is drafted as a separate note: `ykc-gauge-v2-design-note-v1.md`.

## 6. Build B, part 2 — Project Ideas insight changes

This part answers the owner's follow-ups 2 and 4 in first form. His words: the Project Ideas page is the default page where the user is supposed to evaluate project ideas, and it gives no insight — a flat collection that includes ideas he never answered.

- The ideas read gains one field per idea: the parent problem's current rating (`problemRating`, 1–5 or null), read from the same rating rows the week view uses. One join. No new table.
- The page groups the list in two sections:
  - "Your picks and own ideas" — status `picked` or `own`.
  - "Not chosen yet" — status `unchosen`, under its own heading, so an unanswered idea never reads as a kept one.
- Inside each section, ideas sort by problem rating, high first; unrated problems last. Cluster blocks and the tag filter stay as they are, and the filter acts inside the grouped list.
- The ranking uses the problem's 1–5 interest rating, because that is the only 1–5 rating in the product. A rating of its own per idea is not built here (ruled, §9 of this design).
- Adaptability constraint (owner ruling, 12 Nov 2026): the door stays open to a per-idea rating later. The ideas read returns ONE rank value per idea (`rankRating`), sourced today from the problem rating, and the page sorts by that field only. A later per-idea rating then takes over the same field in one place — the read fills it from the idea's own rating when one exists — with no change to the page's sort, the sections, or any other reader. No per-idea rating is stored, shown, or collected in this build.

## 7. Build B, part 3 — Form 2a, graph weighting inside the profile share

**STATUS (12 Nov 2026): NOT IN BUILD B.** Moved to its own design + build by the owner's ruling (§1 amendment). The terms below stand as ruled; the mechanic is reopened, because its scoring point names option tags where the run holds only articles.

Ruled terms (design pass §13.2), and the mechanic that meets them:

- **Active only when all three hold:** the settings switch is on; the user holds at least 10 current decisions; the run is forming a set. Below any one of them, selection runs exactly as today.
- **The strong-tag set:** normalized mechanism and audience tags that appear on at least two kept ideas, where kept follows the §4 rule (a pick or own decision, or an idea on a problem rated 4–5 with no decision yet). Weights come from the user's acts only. An unchosen option adds nothing.
- **The hook:** in `selectWeek`, when weighting is active, candidates in the Interest and Project lanes are ordered by cluster score first, then article date. The cluster score is the count of the candidate's option tags (normalized) that sit in the strong-tag set. The Novel lane keeps the date order it has today. Lane quotas, the geography rule, and the count range do not change. The fallback path in `selectWeek` keeps its current order.
- **The report line:** the run result gains steering facts — active or not, and the top strong tags by count (at most three). When active, the client shows one plain line with the run report: "This set leans toward <tags> — from your picks and high ratings." When not active, nothing is shown.
- **The no-close-off rule for Form 2b (owner direction, §13.2):** the Novel lane's ordering stays a separate, named path in the code, so a future user-chosen, per-area openness control can attach to it. Build B must not merge the Novel ordering into the weighted ordering.

## 8. What this design does not do

- No Form 1 link cues (Step 4). No Form 2b in any form (deferred; §7's last point is the whole of its presence here).
- No profile proposals, versions, or follow-up sets (Step 6). The Gauge's conflict rows are display only.
- The "Report an issue" follow-up (an ethics flag on one idea) is recorded and is not in this arc. It needs its own small design: where the flag is stored, who sees it, and what it changes. It is not folded in here to keep this build's shape clean.
- The run report's option drop counts are not shown in the page today (noted at the Prompt 44 acceptance). That gap is recorded. It is not in this arc.

## 9. Points ruled by the owner (12 Nov 2026)

1. **Per-idea rating — RULED: Choice A, with the door open.** The Ideas ranking (§6) uses the problem's rating now. A separate 1–5 rating per idea is not built. The application stays adaptable to it later through the `rankRating` constraint in §6: one rank field, one sort source, so Choice B can be implemented when the owner calls for it without a redesign. The trigger is the owner's word — for example at an acceptance where one problem's options split in quality and he wants the ranking to show it.
2. **Gauge thresholds — RULED: Choice A.** The low/middle/high cut points in §5 are set in the Build B prompt as product judgements, judged by the owner on the live page at deployed acceptance, and ruled up or down there — the Point E pattern. No numbers are ruled in advance.

## 10. Acceptance criteria (extends design pass §11, Step 5)

Build A serves the returning user who rates and picks (the Tinkerer in the pass's terms). Changes for existing users: the settings panel leaves the main page; a link takes its place; saved values do not move. Must not break: any settings save, the scheduler, the main page load. Simple to manage: one new column, one new view, no other surface changes.

Build B serves the Tinkerer and the Aspiring Creator (a user who edits and writes their own). Criteria:
1. The Backlog shows at most 10 kept ideas, in the §4 order, each with its plain-word reason.
2. The Gauge shows one row per tag with signal, with stated and shown levels, from one pass over ratings, priority, Not me, picks, chips, and edits.
3. A new pick changes the Gauge and the Backlog on the next read, with no model call.
4. A disagreement row names the conflict in plain words. It can serve as a profile-loop trigger in Step 6.
5. Old data alone (ratings and Not me from before the choice build, no picks yet) still produces a Backlog and a Gauge.
6. The Ideas page shows the two sections of §6, sorted by problem rating inside each, with the cluster filter still working.
7. Form 2a: with the switch off, or under 10 decisions, a run's selection is unchanged (proven against the pre-build selection on the same fixture pool). With the switch on and 10 or more decisions, a fixture run's profile lanes lean to the strong tags, the Novel lane's order is unchanged, and the run result carries the steering facts.
8. Changes for existing users: two new views, one regrouped view, one dormant-until-threshold change to selection. No stored data changes except the Build A column.
9. Must not break: all Step 0–3 reads and writes, the counting rules of Prompt 43, and the scheduler. The learning pass is read-only.
10. Simple to manage: no new tables in Build B; one read module computes both views.

## 11. The intent build — Build A2 (RULED, owner, 12 Nov 2026)

Source: the research lane's tailoring point, adopted by the owner there and placed by his ruling here — a small build for the Gauge, shipping after Build A's merge and before Build B, so Build B's Gauge and the run report can read intent from the start.

Scope:

- **Profile side.** The profile gains one question: "What are your projects for?" The user may pick more than one of: career or income, learning or study, fun, community. The picks are stored as profile lines (a new `intents` part of the profile, in the same shape as the other parts). The profile form shows the four as checkboxes. A user who picks none has no intent lines; the product works as today.
- **Generation side.** Each option gains an intent tag: one of `career`, `learning`, `fun`, `community`. The generation contract asks for it per option, beside the mechanism and audience tags. Validation treats a missing or off-list intent as an option-shape fault, in the same family as the existing option rules, with the same repair path. Storage: one new column on `options`. Sets saved before this build hold no intent; every read treats a missing intent as "not tagged", never as an error.
- **Own ideas.** The "Write my own" form gains the same four-way pick, so a user's own project carries the intent the user states. No default is forced by the system beyond the form's first state; the build prompt pins the form shape.
- **Report counts (the diversity guard, first form).** The set report gains two count lines: options by role, and options by intent. A set that comes out all one intent is visible at once. This is display of stored data; no selection rule changes in this build.
- **Not in this build:** context selection and the run manifest (generation design work, with the content-quality thread); segment templates, pages, or source lists (ruled out in the research lane — intent is lines and tags, not segments); any Gauge or Backlog code (Build B reads what this build stores).

Acceptance sketch: a fixture run saves options that each carry a valid intent; the report shows role and intent counts that match the stored rows; a profile with two intents saved shows both lines on the next read; an old set with no intents loads with no error and no counts line for intent.
