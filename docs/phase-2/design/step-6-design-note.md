# Your Kind of Change — Step 6 Design Note v1 (Profile Loop)

Status: RULED 12 Nov 2026 (owner, in chat, ~21:12 CST) — E1, E2 and E3 ruled as recommended in §5. E4 RULED AGAINST the recommendation: ONE long single build, on the owner's stated ground that merging is more predictable with a single build (the same ground as his Pages v2 D4 ruling). The build prompt (Prompt 58) therefore phases the work INSIDE one branch — parts in dependency order, each proven before the next, with a cut line before Part 4 — which preserves the proof discipline without a second branch or merge. See §5a for the rulings as recorded.
Sources: Phase 2 design pass §8 (profile loop data model), §8.4–8.5 (follow-up sets, first question set), §11 Step 6 (acceptance criteria), §13.1 (the profile-share consent mechanism, ruled 11 Nov 2026); the choice-and-profile design note §5.2–§5.4 (signal weights, the six direct questions, the proxy bank). Where this note repeats the pass, the pass governs. Decision points are collected in §5.

## 1. What Step 6 builds

The profile loop is the last mechanism in the Phase 2 sequence before the graph (Step 4). It makes the profile a living record the user controls: the product learns from the user's acts and answers, proposes profile changes in plain words, and applies a change only when the user accepts it. It also carries the profile-share determination path that Point E reserved for this step: the slider and its storage shipped in Step 0; the consent-based recommendation path ships here.

Four parts, in dependency order:

1. **The ledger and proposals core** — `signal_ledger`, `profile_proposals`, `profile_versions` as designed in pass §8.2–8.3, the proposal reads and acts (accept / edit-then-accept / reject), and the history view with undo.
2. **The surfaces** — where proposals, history, and follow-ups live (decision point E2).
3. **Follow-up sets and the first question set** — `profile_followups` as designed in pass §8.4, trigger evaluation (§3 below), and the first set of pass §8.5 (the six direct questions from the choice note §5.3 verbatim, plus at most two proxy questions from the bank in §5.4).
4. **The share determination** — after a follow-up set is answered, a proposed new profile share may be computed and offered (current / proposed / reason), applied only on accept (decision point E1).

## 2. Pinned from the pass (not decision points)

- **Signal weights:** a direct signal (an answer, a stated want) proposes a change at once. Repeated signals propose at three or more pointing the same way. Proxy signals never act alone and never change a gate fact. (Pass §8.2, choice note §5.2.)
- **Proposals are continuous, the cap is on questions.** Signals accrue from decisions, chips, ratings, and answers at any time; a proposal appears when its threshold crosses, not only at follow-ups. The weekly cap binds follow-up SETS only.
- **Exact-text application:** a proposal names a profile part plus the exact old line. On accept, the server finds that exact text and applies the change. If the text is gone, the proposal is stale and is never applied. (Pass §8.1.)
- **Rejection memory:** a rejected proposal is never proposed again in the same form (same part, action, and new text checked before any new proposal is written). (Pass §8.3.)
- **Versions and undo:** every accepted proposal and every manual edit writes a version row; the history view shows old line, new line, reason, and an undo action; undo restores the prior text and writes its own version row. An existing user's current profile becomes their version 1 at first read; nothing about their profile changes until they accept a proposal. (Pass §8.3, §11 Step 6 criteria 2 and 6.)
- **Follow-up discipline:** at most one set per user per week, enforced by the schema (unique user + window); a set exists only when a trigger holds; a skip stores no data and is never read as a negative answer; a follow-up never blocks a run; the follow-up mechanism shares no setting or counter with the run cadence. (Pass §8.4.)
- **Proxy transparency:** each proxy answer shows its mapping in plain words at once, and the user can correct or delete it. (Pass §8.5.)
- **Share consent:** the share value is never reset automatically. A determination is offered only after a scheduled follow-up set is answered. It is offered as a recommendation (current / proposed / reason). It changes only on user accept; the user may edit the proposed value or reject; a rejected recommendation is not offered again in the same form. Between follow-ups, the value changes only when the user moves the slider and saves. (Pass §13.1, ruled.)

## 3. Triggers (design proposal — ruled as part of E3)

A follow-up set is offered for the current week window when at least one trigger holds at evaluation time and no set exists for that window:

- **conflict** — the Interest Gauge holds at least one disagreement row (a note in either direction: stated without shown, or shown without stated). The Gauge already computes these rows; the trigger reads them, it does not recompute them.
- **new_interest** — a tag has entered the strong set (tags on at least two kept ideas, the Form 2a read) since the user's last answered or skipped follow-up, and no profile line matches it, and the Gauge shows no note for it (a noted tag is a conflict, not a new interest).
- **AMENDMENT 2 (owner ruling, 12 Nov 2026, ~21:56 CST — during the Prompt 58 build):** the runner proved the no-note condition makes new_interest unreachable in its core case — a tag on two kept ideas with no profile line IS shown-without-stated in the Gauge and carries exactly that note; the "strong first, note later" sequence in the original text does not exist in the built Gauge (Muse flagged the tension while presenting E3 and waved it through; the runner's read is correct). The owner ruled (option 1 of the runner's question, refined): the shown-without-stated note does NOT disqualify new_interest. Separation is by construction: one question per tag per set; conflict is evaluated first and claims any noted tag (its question already asks "add it?"); new_interest then covers strong-set tags that are NEW since the last follow-up and not claimed in this set — in practice the unnoted residue (a profile line the Gauge's stated matcher does not count, or against-signals holding the shown score below the note threshold while the kept count is ≥ 2). The recency condition stays required for new_interest. Skip snoozes for the two tag-question triggers key on the TAG alone, not on (trigger, tag): a tag snoozed under either form is not re-asked under the other inside the four weeks. The P5 new-interest fixture is shaped accordingly (strong + new + unnoted).
- **gap** — a profile part the product reads for generation (interests, context, goals) holds no lines while the user holds at least one kept idea — in practice the user who skipped the first set. The first question set is the standing answer to early gaps; this trigger exists so a skip is not a permanent silence.
- **AMENDMENT (owner ruling, 12 Nov 2026, ~21:47 CST — during the Prompt 58 build):** the first set holds no purposes question, so a purposes gap had no question to ask. The owner ruled (option 1 of the runner's question, on the runner's recommendation): a dedicated purpose question serves the purposes-gap case in follow-up sets — "What do you want these projects to be for?", choices the four canonical intent labels (Career or income / Learning or study / Fun / Community), multi-select; each chosen intent is a direct answer proposing an `add` to the `intents` part at once, in the stored value's form. The question fires only when `intents` is empty, never proposes removals, and its skip snoozes under the purposes gap for four weeks. The first set itself is unchanged (six questions, verbatim).

Evaluation timing (part of E3): triggers are evaluated when the profile surface is read and when a run completes — no new scheduled job. The first evaluation that finds a trigger writes the set for that window; later evaluations in the same window find it already there.

## 4. The share determination (design proposal — ruled as E1)

After a follow-up set is answered, and only then:

- Compute the user's current richness band by the same measure the start points used (profile facts held — the start bands were 60 / 70 / 75 by signal richness, set as product judgements at Point E).
- The proposed value is the band value for the current measure, moved at most 10 points from the current value in one offer. If the band value equals the current value, no offer is made.
- The offer renders where the slider lives (Run settings) as: current value, proposed value, and the reason in plain words naming what changed ("Your answers added three facts since this was set. Sets can lean more on your profile."). Accept applies the proposed value; an edit applies the edited value (inside 50–90); reject stores the rejection, and the same proposal (same proposed value from the same answered set) is never offered again.
- The determination writes no version row (it is a setting, not profile text) but the offer and its outcome are recorded with the follow-up set that caused it, so the history of the value is auditable.

## 5. Decision points for the owner

- **E1 — the determination rule.** Recommended: the band rule of §4 (propose the current richness band's value, capped at a 10-point move per offer, no offer when equal). The alternative — a fixed step (+5 when an answered set added signal, −5 never automatic) — is simpler and dumber: it can drift the value away from the band the evidence supports, one unexamined step at a time.
- **E2 — the surfaces.** Recommended: a dedicated **Profile** page as a sixth nav entry, holding the current profile (read, with manual edit as today), pending proposals, the offered follow-up set, and the change history with undo. The share offer itself renders in Run settings, where the slider lives, with a one-line notice on the Profile page when an offer waits. The alternative — proposals and history inside Run settings, follow-ups on the Sets view — avoids a nav change but scatters one mechanism across three places, and the nav was fixed at five entries before the loop had a home to house. The loop is a first-class surface now; it should look like one.
- **E3 — the triggers.** Recommended: the three triggers and the evaluation timing of §3. The narrower alternative — conflict only — drops the new-interest questions that keep the stated side honest as the user's taste moves, and leaves the skipped-first-set user silent forever.
- **E4 — the build split.** Recommended: TWO builds in dependency order — 6a (ledger, proposals, versions, surfaces, history) then 6b (follow-ups, first set, triggers, determination). Each is independently provable, and 6a's proposal machinery is what 6b's answers feed. The alternative — one build — repeats the size risk the arc has avoided since Build B was split.

## 5a. Rulings (owner, 12 Nov 2026, ~21:12 CST)

- **E1 RULED as recommended:** the band rule — propose the value of the user's current richness band (60 thin / 70 ratings-and-picks / 75 rich kept-idea graph, per design pass §13.1), the move capped at 10 points per offer, no offer when the band equals the current value.
- **E2 RULED as recommended:** a dedicated Profile page as a sixth nav entry (pending count on its label when at least one item waits, on the Backlog · N precedent); the share offer renders in Run settings where the slider lives, with a notice line on the Profile page.
- **E3 RULED as recommended:** all three triggers (conflict / new_interest / gap), evaluated on profile-surface read and at run completion, no new scheduled job.
- **E4 RULED, against the recommendation:** ONE build. Owner's ground, in substance: he would rather have a long single build over more costly multiple builds, because merging is more predictable with one build — and it is. Prompt 58 is written as one build with internal parts and a cut line before the follow-ups part.

Implementation pins added at prompt-writing time and disclosed to the owner in the ruling reply: (1) repeated-signal proposals in v1 arise from chip signals, high ratings by tag, and Not me marks by tag, with fixed sentence frames for the proposed lines; priority-order signals are recorded in the ledger only (no stable direction key). (2) The manual profile editor stays where it lives today; the version-history hook attaches to the profile SAVE path, so every manual save writes a version row from either home. (3) The nav count = pending proposals + 1 when a follow-up set waits unanswered.

## 6. Acceptance shape (from pass §11, Step 6)

The build prompts will carry the pass criteria 1–9 in full, split across 6a/6b per E4: the first set finishable in under five minutes or skippable with cards still arriving; no profile change before an accept; direct answers proposing at once with the answer quoted; three repeated signals proposing with count and example, two proposing nothing; proxy answers alone proposing nothing and moving no gate fact; history with undo; rejection memory; the weekly cap with trigger-only offers; stale proposals never applied. Deployed acceptance runs on the published app, as in every step; the owner's own account is the acceptance account, and its profile becomes version 1 at first read — that copy is itself an acceptance line.

## 7. What this note does not do

No change to the run path, the cadence, counting, the Gauge's computation, or Form 2a. No graph work (Step 4 follows, by the standing sequence). No new setting beyond what the pass already ruled. The six direct questions and the proxy bank are taken from the choice note verbatim; this note does not rewrite their content.
