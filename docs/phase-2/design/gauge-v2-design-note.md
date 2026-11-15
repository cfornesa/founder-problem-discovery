# Your Kind of Change — Gauge v2 Design Note v1

Status: RULED by the owner 12 Nov 2026 — Gauge v2 builds next, before Form 2a; OP1 as recommended (display grouping in this build; tag-vocabulary control stays with the generation work); OP2 as recommended ("Not available" on the shown side only); OP3 as recommended (before Form 2a). The build prompt is Prompt 51.
Source: the owner's verdict at the Prompt 50 deployed acceptance (the Interest Gauge line graded NEEDS CHANGE), recorded in full on issue #7, comment 6835513608, and in the Step 5 design §5 post-acceptance note.

## 1. What he found

Build B's Gauge works as designed. On his real data it shows 4 intent rows and 31 tag rows. His findings, in his words' substance: the tags feel too basic and scattered; they need proper capitalization and a short description; a row should show "not available" when no related project was indicated; and clicking a tag card or a "Your projects are for" card should open a view of all related project/problem ideas, so he can make new decisions or change existing ones more easily.

## 2. The responses

**R1 — Capitalization (display only).** Tag names render in a display form (first letter of each word capitalized) while the stored, normalized form stays untouched. No data change, no read change beyond the render. Intent cards already carry proper labels.

**R2 — "Not available" (the shown side).** When a row's shown side rests on no related project at all — for a tag: no kept, rated, marked, or chipped problem carries it on the shown side (shownFor = 0 and shownAgainst = 0); for an intent: no kept idea carries it — the shown level reads **Not available** instead of Low. The stated side keeps its levels: a profile that does not name a tag is a fact, not an absence. A disagreement note never fires against a Not available side; the row simply shows the absence. (His words tie the state to "no related project was indicated", which is the shown side. Extending it to the stated side is his call at ruling.)

**R3 — A short description, from the data.** No description of a tag is stored anywhere today. Three sources exist: (a) the tag's own related problems — show the titles of up to two top related problems under the tag (top = kept first, then highest rated); the description is then the evidence itself, always current, no new storage, no model call; (b) a model-written description per tag — new cost, new storage, a cache to keep honest; (c) a hand-written map — does not scale past his own tags. Recommended: (a). If he later wants prose descriptions, (b) is a separate, visible choice.

**R4 — Click-through to related ideas.** Each tag row and each intent card becomes a link to the Project Ideas view, pre-filtered: a tag lands on the existing cluster/tag filter set to that tag; an intent lands on a new intent filter on the same view (ideas carry intent since Build A2; the ideas read gains one filter parameter). The landing view is where decisions are made and changed, which is the use he named. This pulls one Form 1-style cue forward from Step 4, scoped to the Gauge; Step 4's own card and idea cues are untouched and still land with the graph step.

**R5 — "Too basic and scattered."** Two readings. The display reading: 31 flat rows with no grouping. Response within this note: group the tag rows by kind — Mechanism, Audience, Problem themes — under small headings, keeping the ruled order inside each group (disagreements first, then shown score, then name). The vocabulary reading: the tags themselves are uncontrolled — generation invents them per problem, so near-duplicates and one-offs accumulate. That is a generation-contract question (a controlled tag list, or consolidation), and it belongs to the content-quality thread, where the golden set can judge it; a display build cannot fix vocabulary, and pretending otherwise would repeat the overclaim this arc has avoided. This note takes the display reading and records the vocabulary reading as an open point for the generation work (OP1 below).

## 3. Build shape (sketch, for the prompt that follows a ruling)

- `src/learning.js`: the gauge payload gains, per tag row, its kind (mechanism / audience / problem) and up to two related problem titles; per row, the shown side gains the not-available state. No rule, threshold, or note text changes.
- `src/server.js`: the ideas read gains one optional intent filter parameter. Nothing else.
- Client: display capitalization, the Not available render, the description line (related titles), the row grouping, and the click-through links with the pre-set filter.
- No new tables. No stored data changes. The Backlog is untouched.
- Proofs on the fixture rig: the not-available rule fires and stays silent on the right rows; a tag with signal on both sides never shows it; the description titles are the stored top problems; the tag click lands filtered, the intent click lands filtered; grouping and order hold; the L4 gauge matrix from Prompt 49 re-runs with identical levels and notes.

## 4. Open points for the owner

- **OP1 — tag vocabulary.** Display grouping now (this note), vocabulary control later in the generation work (recommended), or vocabulary control pulled into this build (bigger; touches the contract and the Nov 16 quality judgement).
- **OP2 — "Not available" reach.** Shown side only (recommended, per his words), or both sides.
- **OP3 — placement.** This build before Form 2a (recommended: Step 6's profile loop consumes the Gauge, so the trusted form should land first), or after it.

## 5. Not in this note

Search across all problem sets, and richer set sorting (timeline as filter/sort, alphabetical, by category) — his same-sitting asks, recorded as product follow-ups for a sets-browsing design of their own. Model-written tag descriptions (R3 option b). Any threshold change: he gave no verdict on the cut points at acceptance, so they stand as set in Prompt 49 until he rules on them.
