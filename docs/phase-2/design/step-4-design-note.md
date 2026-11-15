# Your Kind of Change — Step 4 Design Note v1 (Idea Graph, Full Form + Form 1 Cues)

Status: RULED, 12 Nov 2026 — G1, G3, G4 ruled as recorded in §4; G2 ruled in the owner's counterproposed form, with sub-points A and B confirmed by the owner the same evening (see the Ruled Form block below, which supersedes §1–§2 where they conflict). The build prompt is Prompt 60.
Sources: Phase 2 design pass §7 (nodes, edges, first and full forms), §11 Step 4 (acceptance criteria), §13.2 (Form 1, ruled YES 12 Nov 2026: the graph informs the user, in plain words, shipping with this step); Point D (ruled: the graph full form ships after the profile loop). Step 6 has now shipped, so this is the last build of Phase 2. Decision points are collected in §4.

## Ruled form (12 Nov 2026) — read this first; it supersedes §1–§2 where they conflict

- **Home (G1):** the graph surface is a DEDICATED PAGE with its own nav entry ("Graph"; the nav goes to seven). All Ideas is unchanged by the graph's presence.
- **Form (G2, owner's counterproposal, sub-point A confirmed):** the Graph page is an ACCORDION BY TITLE ONLY. Each problem is one row whose collapsed state shows its title alone; expanding it shows the information the problem contains — statement, options with status words, tags, sources, the decision and chips, edit history — and its LINKS AS NAMED RELATIONS IN WORDS (shared tags with kept ideas, pick relations, signal-supported profile lines). There is NO drawn canvas in this build. The graph read underneath (§1) is unchanged in substance — nodes and edges computed from stored rows, no graph store, no model call — so a drawn view can be added later with no new data work.
- **Problem pages (G2, sub-point B confirmed):** each problem has a dedicated page holding the same content in full (the §2 detail panel, promoted to a page). Card titles link to it: problem titles in the Sets view, the Backlog, and the accordion; option titles in All Ideas link to their problem's page. **The page's direction, in the owner's words (12 Nov 2026): it should eventually help the user formulate more plans and details toward the solution they will work toward building, through human reflection and other methodologies found during the academic review.** That planning function is FUTURE work with its own design pass (informed by the research lane's academic review); this build ships the page's record form and must not close the function off — no schema or layout choice that prevents a user-authored planning section on the problem page later.
- **Filters:** the Graph page carries its own search, tag, and decision-status filters over the accordion (the G1 cost, accepted). Intent stays an All Ideas filter: it classifies options, and the accordion's spine is problems (Muse's pin, disclosed with the rulings; the owner may correct it).
- **Cues (G3)** and **split (G4)** as ruled in §4.

## 1. What Step 4 builds

Two things, one read underneath both:

1. **The graph full form** — a graph view of the user's ideas and their stored relations, drawn in plain SVG, with a detail panel and a table of equal standing. It is a second view of the All Ideas data, not a replacement for it (design pass §11, Step 4, "must not break").
2. **Form 1 link cues** — on an idea, a plain-words line naming its strongest graph link ("Shares the tag Climate with 3 kept ideas"), so the graph informs the user at the surfaces where they browse and decide, not only inside the graph view.

Underneath: **one graph read** that returns nodes and edges as data, computed at read time from stored rows by plain code. No graph store. No model call at view time, ever. If a relation does not exist in the store, its edge does not exist in the view. Every edge can be opened to the stored row it came from.

## 2. Pinned from the pass (not decision points)

- **Nodes** (pass §7.1): Problem (`problems` row); Project idea (`options` row, model or user origin); Tag (a distinct normalized tag string from problem tags, option mechanism tags, option audience tags); Source (`problem_sources` row); Decision (a current `decisions` row); Profile line (one line of the profile, named by part and exact text — these exist as nodes only because Step 6 shipped the ledger).
- **Edges** (pass §7.1), each tracing to its stored relation: `option-of-problem`; `tagged-with`; `supported-by-source`; `problem_sources`; `picked-over` (a current pick, read with the two unchosen model options of the same problem); `edited-from` (`option_edits` row); `written-as-own` (a user-origin option with its `own` decision); `signal-supports-profile-line` (a signal ledger row naming a profile line — the edge that made the graph wait for the profile loop, per Point D's sequence).
- **Rendering:** plain SVG inside `public/app.js`. No new library — the repo rule is no new dependency without a written reason, and this graph is tens of nodes per user, not thousands. (Pass §7.3.)
- **Standing of views:** the table holds the same nodes and the same filters as the graph (idea, problem, tags, status, sources count, decision date). It is not a reduced view. On a small screen the list is the default and the graph is opt-in. A switch between graph and table is one tap on any screen. Every control works by keyboard; every node has a matching table row, so a screen reader user loses nothing. (Pass §7.3.)
- **Distinction without colour alone:** the user's own ideas and edited picks carry a different node outline AND a text mark ("Your own", "Edited"), never colour alone. (Pass §7.3, §11 criterion 5.)
- **Filters:** by tag, by theme (problem tag), and by decision status (picked, edited, own, unchosen, none) — and they change the graph and the table in the same way. (Pass §7.3, §11 criterion 4.)
- **Detail panel:** a node tap opens the problem and its statement, its sources, the decision, the chips, and the edit history; for an edge, the panel names the relation and shows the stored row's key facts. (Pass §7.3, §11 criterion 2.)

## 3. The Form 1 cue (design)

A cue is one line of plain words on an idea, naming its single strongest stored link, chosen by this order: (1) a shared tag with kept ideas — `Shares <Tag> with <N> kept ideas.`; (2) a pick relation — `Picked over <N> other options.` for a kept idea, or for an unchosen option on a decided problem, `Passed over for a kept idea on this problem.`; (3) an edit — `Edited from your original option.` No link, no line: an idea with no stored relation shows nothing. The cue is computed from the same graph read; it stores nothing and calls no model.

## 4. Decision points for the owner

**Rulings recorded 12 Nov 2026 (owner):**
- **G1 RULED AGAINST the recommendation:** the graph gets a DEDICATED PAGE with its own nav entry (the nav goes to seven). Owner's ground: a graph inside All Ideas would clutter that page. The cost named in the recommendation — a second filter set to keep equal in capability to All Ideas' — is accepted with the ruling.
- **G3 RULED as recommended:** the Form 1 cue renders on BOTH surfaces (All Ideas entries and current-set cards), one line, strongest link only.
- **G4 RULED as recommended:** ONE build, phased inside, cut line before the cues.
- **G2 RULED in the owner's counterproposed form, sub-points A and B both confirmed by the owner 12 Nov 2026:** accordion-style by title only; a dedicated page per problem; card titles across pages link to it. Sub-point A confirmed: the accordion replaces the drawn SVG canvas as the Graph page's form (relations as named links inside each expansion; the graph read unchanged underneath). Sub-point B confirmed: the page is per problem — and the owner added its direction the same evening: the page should eventually help the user formulate more plans and details toward the solution they will work toward building, through human reflection and other methodologies found during the academic review. That planning function is future work with its own design pass; this build ships the record form and keeps the function open (see the Ruled Form block).

- **G1 — the graph's home.** Recommended: a view switch on the All Ideas page (Graph | Table), sharing that page's search and filters; the table form IS All Ideas extended to the node set. The nav stays at the six entries Step 6 set. The alternative — a seventh nav entry, "Graph" — gives the view its own page at the cost of a second surface to keep in step with All Ideas' filters forever, and the pass's own language ("a graph view of the same data", "a switch to the list or table is one tap") describes one surface with two forms.
- **G2 — node scope at first view.** Recommended: all six node kinds exist in the read and the table; the GRAPH's default drawing shows ideas, problems, and tags, with sources, decisions, and profile lines as filter toggles that add them. The alternative — drawing all six kinds by default — is complete on paper and a hairball in practice at any real history size; the alternative at the other end — ideas only, the rest as detail-panel data — thins the graph to a tag chart and strands edges whose endpoints are not drawn (an edge to a source or a profile line is the point of those relations).
- **G3 — where the Form 1 cue renders.** Recommended: BOTH surfaces — All Ideas entries and the cards of the current set (one line, strongest link only). The ruling's own example names "a card or idea", and the cue's value is highest at the decision moment, which lives on the card. The narrower alternative — All Ideas and the detail panel only — keeps decision cards cleaner and pays for it by informing the user one surface away from the choice.
- **G4 — the build split.** Recommended: ONE build, phased inside (graph read + table parity → graph view → cues), with a cut line before the cues — following the owner's own E4/D4 pattern (one branch, one merge, proof discipline inside). The alternative — two builds — is named only for completeness; the owner's standing ground (merge predictability) answers it.

## 5. Acceptance shape (from pass §11, Step 4)

The build prompt will carry the criteria in full: kept ideas from two or more runs visibly connected with no manual linking; every edge traceable to its stored row from the detail panel; zero model calls at view time (proven from the stub's call log, as Step 6 proved its own); filters moving graph and table together; own/edited distinct by outline and text; the table holding the same data, list default on small screens; full keyboard operation with a table row per node. Deployed acceptance runs on the published app; the owner's account — four sets by then, a small readable graph — is the acceptance account, and the graph's look on his real data is his own grading, as the Profile page's was.

## 6. What this note does not do

No change to the run path, the Gauge, the queue, Form 2a, or the profile loop. No stored graph. No new dependency. Form 2b stays deferred on its ruled direction (targeted guided openness, decided by the user); nothing here closes it off — the cue names links, it does not steer anything.
