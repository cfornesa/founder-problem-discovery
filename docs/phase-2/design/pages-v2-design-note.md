# Your Kind of Change — Pages v2 Design Note v1

Status: DRAFT for owner ruling, written 12 Nov 2026. No build is authorised by this document.
Source: the owner's findings and proposal at the Prompt 52 deployed acceptance (12 Nov 2026), in his words in that report and its closing message. His question — "Does this make sense?" — is answered in §1. The rulings he still owes are listed in §8.

## 1. The answer, and the one-sentence shape

Yes — it makes sense, and the parts form one design. His findings name a single root: the three pages (Backlog, Interest Gauge, Project Ideas) split one job — *see what I have, understand what it means, and decide what is still open* — into fragments with two wrong names and no path between them. His corrections:

- A backlog is work still to be decided, not work already decided. The current Backlog page is misnamed.
- Project Ideas is really all ideas, and should be named that, and be searchable.
- The Gauge should explain itself: a sentence for every category and every tag, in an accordion that opens onto the chosen projects.
- Every page should reach every other page.

Pages v2 therefore has five parts: full navigation (§2), All Ideas (§3), a true Backlog (§4), the Gauge as an accordion with sentences (§5), and the retirement of the old Backlog page into those two homes (§6).

## 2. Full navigation

Every signed-in view (Sets, All Ideas, Backlog, Interest Gauge, Run settings) carries the same nav row with all five entries. No view is reachable only from the Sets page. This answers his navigation finding in full, and it also answers issue #17 (the "Back to Settings" request) in a stronger form; #17 closes when this lands, not before.

## 3. All Ideas (renamed from Project Ideas)

- The name changes everywhere: the button, the view title, and every link. "Project Ideas" survives nowhere in the UI.
- The two sections stay: "Your picks and own ideas" and "Not chosen yet".
- **Search:** one search field filters ideas by their text and their problem's title, across all sets, inside the grouped sections.
- **Tag filter as multiselect:** the tags become a multiselect dropdown (replacing the single-tap cluster filter as the primary control; the cluster blocks may stay as shortcuts). Selecting several tags shows ideas carrying ANY of them (match-any), with the active count shown; the existing Gauge click-through lands here with its one tag pre-selected.
- **Sort:** inside each section, the user picks: by problem rating (today's default), by set date (newest first), or alphabetically by idea text (A–Z or Z–A). His recorded sorting asks land here in first form: timeline is the Sets view's own order and this date sort; category sorting waits for categories to exist as data (the Gauge's kinds are the seed, §5).
- The intent filter from Gauge v2 stays, as one more pre-settable filter shown in the same dismissible filter line.

## 4. The true Backlog (decisions still to make)

- **Membership, two groups:**
  - "Rated high, not yet decided" — problems rated 4 or 5 with no current decision, from any set (latest version per window, as the learning pass already reads). This group already exists inside the learning pass: it is the kept rule's third branch, and it LEAVES the old Backlog list and comes here.
  - "Not yet answered" — problems in the LATEST set with no decision, no rating, and no Not me mark. Latest set only: older unanswered sets are history, reachable through All Ideas, and a queue that grows forever is not a queue.
- **Each item is actionable in place:** the problem, its three options, and the same decision controls the cards carry (pick + chip, none + chip, write my own + intent), writing through the existing decision endpoint. Deciding an item removes it on the next read; a pick also lands it in All Ideas' first section and in the Gauge's chosen projects.
- **Empty state:** one plain line — "Nothing waits for a decision. New sets and high ratings will fill this page."
- The count of waiting items may show on the nav entry ("Backlog · 3") — small, and it makes the queue legible from every page. (Design point, §8.)

## 5. The Interest Gauge as an accordion, with sentences

- **Structure:** sections are accordions, closed by default. Order: "Your projects are for" (the four intents), then Mechanism, Audience, Problem themes. Each section's label reads "{Category} — {N tags}" (the intent section counts its four cards). Opening a section shows its tags as rows; opening a tag shows: its stated and shown levels (with Not available as ruled), its sentence (§5.1), its disagreement note when one fires, and its chosen projects — the kept ideas carrying that tag, each with its problem title, linking to that idea in All Ideas filtered to the tag. The intent cards behave the same way, over intent.
- This absorbs the old Backlog page's decided content: what he picked and wrote now lives here, grouped by what it is about, and in All Ideas' first section as a flat list. Nothing is lost; each list has one home per question it answers.
- **5.1 The sentences.** He has asked three times for real sentences; related titles are evidence, not explanation, and this note does not offer them again as a substitute.
  - **Categories, intents, and project types get fixed sentences**, written once by a human, stored as constants. Drafts for his amendment: Mechanism — "How a project works: the method, tool, or system at its center." Audience — "Who a project is for: the people it serves or reaches." Problem themes — "What a problem is about: the topic it sits in." Career or income — "Projects that build your work, your role, or your income." Learning or study — "Projects that teach you a skill or a subject." Fun — "Projects you would take on for the enjoyment of them." Community — "Projects that help a group of people you are part of." Strong fit — "The option that matches your profile and your past picks most closely." Unusual angle — "The option that comes at the problem from an unexpected side." Wild card — "The option that takes the biggest leap from the obvious answer." The category sentences render as a short paragraph at the top of each open section; the type sentences render where the roles are explained (the card legend and the All Ideas filter help), not per row.
  - **Tags get a generated sentence, cached.** Tags are an open set (31 today), so no human list can cover them. When the Gauge is opened and tags without a sentence exist, ONE batched model call writes one sentence per missing tag, from the tag plus the titles of its top related problems ("In your sets, this tag covers …"), and the sentences are stored in one new small table (`tag_glosses`: tag, sentence). Later reads are pure reads, as the product holds everywhere. The sentence describes the tag as used in HIS sets, and the section text says so. Cost: one small call on the rare open that finds new tags; the run path, counting, and the scheduler are untouched. A tag whose problems change greatly keeps its first sentence until he asks for a refresh (a per-tag refresh control is out of scope here; §8 holds the point).

## 6. What retires, what carries over

- The old Backlog view retires. Its decided rows live on in All Ideas §1 and in the Gauge accordion; its rated-undecided rows move to the true Backlog. The `/api/backlog` read is replaced by the queue read (a new endpoint, e.g. `GET /api/queue`), and the learning module's kept computation is reused, not duplicated — the queue's first group IS the kept rule's third branch.
- Gauge v2's work carries over entire: kinds, related titles (now shown inside an open tag, under its sentence), shownAvailable, note suppression, title-casing, and the click-through (now landing in All Ideas).
- Form 2a is untouched: it reads decisions and tags, not pages. The switch, the counts, and the dormant line do not move.

## 7. Build shape (sketch)

Two builds, in this order, because the second carries the only new table and the only model call in the redesign:

- **Pages v2a — navigation, names, All Ideas, the true Backlog.** Client rework (nav on all views, renames, search, multiselect, sorts, the queue view with inline decisions) + the queue read in the learning module + the old Backlog's retirement. No new tables.
- **Pages v2b — the Gauge accordion and the sentences.** The accordion restructure, the fixed sentences, `tag_glosses` + the batched gloss call on Gauge open, chosen projects inside tags. One new table.
- Form 2a's build slots after these two, before Step 6 (recommended order, §8): the Gauge is Step 6's input, and the queue is where the decisions that feed everything will now be made.

## 8. Decision points for the owner

- **D1 — the structure.** This note as drafted, or amended in his words.
- **D2 — the queue's second group.** "Not yet answered" from the latest set only (recommended), or from all sets.
- **D3 — the nav count.** Show the waiting count on the Backlog nav entry, or not.
- **D4 — the split.** Two builds as sketched (recommended), or one.
- **D5 — gloss refresh.** First sentence stands until a later refresh feature (recommended for now), or a per-tag refresh control in v2b.

## 9.5 Rulings (owner, 12 Nov 2026, 17:37 CST)

- **D1 (structure) — RULED as drafted.**
- **D3 (nav waiting count) — RULED as drafted.**
- **D5 (tag sentences stand; no refresh control in this build) — RULED as drafted.**
- **D2 — RULED IN FULL (owner, 12 Nov 2026, 17:41 CST):** the Backlog contains ONLY problems with no decision of any kind. A problem he has decided (picked, wrote his own, or answered "none of these") NEVER appears in the Backlog; decided content lives in All Ideas and in the Gauge accordion only. **A rating IS a decision** (his ruling, against Muse's recommendation): in his words, "anything that can't be placed as an item in the Interest Gauge is a decision even if some details are already indicated. That is the gate." Operational form: ANY recorded act on a problem — a decision, a rating of any value, or a Not me mark — removes it from the Backlog. The two-group structure collapses to ONE list: problems he has not touched at all. PARTITION RULE (owner, 12 Nov 2026, 17:44 CST, his words): "items that can be placed in the interest gauge should be there, otherwise, they should appear in the backlog. Those two pages should have mutually exclusive items, no exceptions or gray areas." Recorded as the standing principle behind the gate: the Gauge's items are tags and intents; an act on a problem is never a Gauge item, so every act is a decision for that problem; a problem is on exactly one side of the gate — untouched (Backlog) or acted on (its evidence and its ideas live in the Gauge and All Ideas). Prompt 54's queue read already implements this exactly; no build change followed from the statement. One asymmetry was named to him and the recommendation was RULED by the owner (12 Nov 2026, 17:46 CST — "yes, I agree with your recommendation"): a tag can appear in the Gauge from profile text alone (stated side, shown = Not available) while untouched problems carrying that tag sit in the Backlog — the tag and the problems are different items, so no item is on both pages, and removing stated-only rows would delete the stated-vs-shown comparison the Gauge exists for. All Ideas remains the union view by its name and his design; the partition governs the Gauge and the Backlog, the two pages he named. Reach: the latest set only (Muse's recommendation, presented twice, not countered; named in Prompt 54's sign-off so his approval of the build confirms it). Consequence recorded: the old kept rule's third branch (rated 4–5, no decision) has no backlog home anywhere now — rated problems live in All Ideas' sections and feed the Gauge as before; the queue read is a new, narrower read, not the kept computation.
- **D4 — RULED as revised (owner, 12 Nov 2026, 17:41 CST):** ONE build, phased inside (parts in dependency order, each proven before the next starts), with a cut line before the sentences part (the only new table and the only model call): if that part fails its proofs, it is cut from the branch and the rest still merges. His grounds, recorded: two builds cost more, and two branches risk merges that are incompatible.
- **Separate ruling the same hour:** the Project Ideas button defect (found live 12 Nov) is approved for an immediate fix as its own small build, Prompt 53, with a client version mark added in the same pass so a stale cached script cannot pass silently again.

## 9. Not in this note

Tag-vocabulary control (still with the generation work, OP1 as ruled). Set-level browsing redesign beyond the All Ideas sorts (his wider sorting asks beyond §3 wait for categories as data). Any change to thresholds, the kept rule, counting, or selection.
