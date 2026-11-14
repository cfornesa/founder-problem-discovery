# Your Kind of Change — Phase 4 Round 2: Desk Evaluator Reviews v1
## Business evaluator · Evidence and source evaluator · Privacy evaluator

Written 13 Nov 2026 (late evening CST) under the Round 2 plan (`ykc-phase-4-round-2-plan-v1.md`). These are desk reviews: each evaluator read the ruled documents and the Round 1 record, and judged what the documents support. No live surface was exercised for this file, and no product run was used.

**Standing honesty note.** These are simulated evaluator reviews, not real outside observers. They are part of the methodology for a good faith testing effort on a bootstrap budget, as the Round 2 plan states. A finding here is evidence about the documents and the design. It is not evidence of demand, retention, or willingness to pay.

**Documents read.** Round 2 plan v1; Phase 4 design pass v1; Amendment v3 (free-phase limits, as revised and settled); the monetisation and mission note v1.1 (`~/workspace/drafts/your-kind-of-change-monetization-mission-note-v1.1.md`); the Round 1 simulation consolidation v1; the deletion build design note v1.

**Severity scale.** Blocker: the item defeats the purpose of the thing it belongs to, or a claim cannot honestly be made while it stands. Major: the item must be answered before the related launch, claim, or build proceeds. Minor: the item should be corrected or recorded, but does not stop related work.

---

## 1. Business evaluator

**Scope as set by the Round 2 plan:** judge D7 against measured costs — run cost, review cost, free-phase load, the $15/$12 figures, launch-gate evidence. Limit, stated in the plan and repeated here: this review can judge whether the numbers hold together. It cannot prove willingness to pay, and nothing in this section does.

**D7 as ruled (Amendment v3, Settlement, 13 Nov 2026, 16:50 CST; design pass §1 and §9).** Free is the full product: 30 runs and 100 reviews per month. Pro at $15/month (converting founding testers $12/month for year one): 100 runs and 500 reviews per month, priority support, early access. A BYOK user holds Pro-level caps. The per-user monthly money cap is the primary cost guard. Billing is not built in Phase 4; the plan field is set by hand for the launch-gate test when the owner rules that step.

### What is measured, what is assumed

| Figure | State | Source |
|---|---|---|
| Runs used and counted per user per month | Measured live (test account read: "2 of 30 runs used this month", 13 Nov 2026) | Amendment v3, Settlement |
| Run counting rules (pool death costs no run; a run past the pool costs one) | Proven live across eight Round 1 rounds | Consolidation v1, S2 and Method integrity |
| Website review cost, about 1 cent standard (typical ≈ $0.005, worst case under $0.02) | **Estimate only.** Mistral Small 4 list prices applied to an assumed page/token shape. Build 6 replaces it with a measured figure from cost logging | Amendment v2 cost note as carried in the design pass §8; design pass §8 |
| Cost of one problem run | **Not measured in any document read.** No per-run dollar figure exists on record | Absence across all documents read |
| Free and Pro monthly money cap figures | **Not set.** The design pass defers them to the Build 5 prompt, "from the measured run costs on record" — which do not yet exist | Design pass §9 |
| Monthly cost of a typical free user ("well under $1") | Derived from the two estimates above, not from metering | Amendment v3, Revision |
| Conversion at $15 (or $12) | Unmeasured. No tester has been asked to pay | Monetisation note v1.1, The test |

### Findings

**B1 — Major. The primary cost guard has no number, because the run has no measured cost.**
D7 makes the monthly money cap the primary guard (Amendment v3, Revision; design pass §1). The design pass (§9) sets the cap figures later, from "the measured run costs on record." No measured run cost is on record in any document read. The only cost figure in the set is the website-review estimate, and reviews are the smaller exposure: a Free user at the rails runs 30 runs against 100 reviews. Until one gated run is metered end to end — generation, source checks, the G2 per-card model checks and regeneration attempts that Build 1 added to the run path — the money cap cannot be set from evidence, and the claim that the caps are "safety rails" rests on an unmeasured unit cost. This is a launch-gate blocker in substance: the gate cannot be passed honestly with the primary guard unset. It is not a blocker to continued testing.
*Rests on: design pass §9; Amendment v3 (Revision and Settlement); absence of a run cost figure across all documents read.*

**B2 — Major. BYOK removes Pro's main paid reason while Pro's remaining reasons are unpriced.**
Under D7, a BYOK user holds Pro-level caps at no platform charge (design pass §1, §9). Pro's cap advantage — the largest concrete difference between the plans — is therefore free to any user who brings a key. What remains for Pro is priority support and early access (Amendment v3, Revision). Neither has a stated cost or a stated value, and the owner's own time is named in the monetisation note as "the true cost" of the service (note v1.1, Price model). The plan set is coherent as mission — the note's rules fund free seats from paid seats — but as a paid offer, Pro's case rests on goodwill and on support, which is the one input that does not scale. A tester who values caps and has a key has no paid reason left. The launch gate (at least 3 testers paying in month one) will measure exactly this weakness, which is the gate doing its job; the risk is reading a gate failure as a price failure when it may be a plan-shape failure.
*Rests on: design pass §1 and §9; Amendment v3 (Revision); monetisation note v1.1 (Price model, Mission rules).*

**B3 — Major. Free-phase load is described per user, never in total, and the global guard figure is unset.**
Amendment v3 gives per-user costs ("well under $1" typical; "a few dollars" at the rails) and proposes a platform-level spend watch with one global monthly alert figure. That figure is not set in any document read; the amendment calls it a design-pass figure, and the design pass does not carry a number for it. The free phase therefore has a per-user guard (the money cap, itself unset per B1) and no total guard. At the rails, one Free user costs roughly 100 reviews × ~$0.01 ≈ $1 in reviews plus 30 runs at an unknown unit cost. One hundred such users is a real monthly bill on a bootstrap budget, and nothing in the documents states the user count at which the owner would act, or what act follows (the amendment promises an announced change, which is the right form, but the trigger is missing). The generous Free model is a ruled mission choice; this finding is only that its total exposure is unbounded on paper until the global figure exists.
*Rests on: Amendment v3 (New limits proposed, item 4; Revision, cost honesty paragraph).*

**B4 — Minor. Two documents still describe the free phase differently.**
The monetisation note v1.1 states three guardrails: the free phase ends at paid launch, and the working money path is a trial on the product key followed by the user adding their own key. Amendment v3 amends the first (a standing Free plan replaces the hard end; non-converters keep their caps and their data) and D7 settles BYOK as a standing choice with Pro-level caps, not as the post-trial default. The amendment records its own amendments openly, which is the correct practice. The risk is a reader — a tester, a partner, a future runner — taking v1.1's guardrails as live. One line in v1.1 pointing to Amendment v3 as the live limits record closes it.
*Rests on: monetisation note v1.1 (Money path, Price model guardrails); Amendment v3 (Points where this amends price model v1.1; Revision).*

**B5 — Minor. The $12 figure and the $15 figure have different standing, and the record keeps them straight — public text must too.**
$15 is a working figure inside D7; the exact-price item (issue #5) remains open in its own lane (Amendment v3, Settlement; note v1.1, The test). $12 is a lock promised to converting founding testers for year one. The design pass (§9) puts both figures on the pricing page as content in Build 4. The honesty requirement is narrow: the page may present $12 as a promise to named testers, because that promise is ruled; it should present $15 as the launch price of a beta whose price item is still open, in the same plain form the note uses. Nothing in the documents breaks this today. It is recorded so the Build 4 page text is checked against it.
*Rests on: Amendment v3 (Settlement); monetisation note v1.1 (Price model, The test); design pass §9.*

### What the launch gate still needs (business view)
1. A measured cost for one gated run (B1), and the Free and Pro money cap figures set from it.
2. The global free-phase spend figure and its trigger (B3).
3. A quality pass — which is a generation question, not a business one, and on Round 1 evidence it is not close: eight of eight persona runs failed (consolidation v1, headline).
4. At least 3 testers paying in month one, with the plan field set by hand as the design pass provides (design pass §9).
5. Founder talks completed or the owner-ruled stop — the merge hold's release condition stands ahead of Builds 2–6 in any case.

---

## 2. Evidence and source evaluator

**Scope as set by the Round 2 plan:** whether articles support the problems, source quality, citation honesty, and source gaps by place and language.

**The source model as documented.** Sources are capped at 3 per problem (Amendment v3, ruled limits; design pass §4). A run builds an article pool from searches across three places, then generates problems from that pool (consolidation v1, S2 and S4, for the failure form). Gate G2, as built in Build 1, is one bounded model check per card against source titles, publishers, and dates only — not article bodies (design pass, ruling appended 17:24 CST; Build 1 close-out limits). The design pass §3 states G2 in stronger words: "at least one stored source that supports the problem statement, from the card's own source set."

### Findings

**E1 — Blocker (for any claim that a card's sources support its problem). G2 checks metadata, so "supports" is asserted beyond what the check can know.**
A title, a publisher, and a date can show that an article is on-topic and recent. They cannot show that the article's content supports the specific problem statement on the card — who is blocked, by what, with what evidence. The design pass §3 describes G2 as a support check; the built check, by the close-out's own stated limit, is a metadata check. Both statements are in the record, and the weaker one is the true one. While that gap stands, any wording — on a card, in a run report, or in public text — that says or implies "this source supports this problem" claims more than the product verifies. The honest wording available today is "sources consulted" or "drawn from." This is the largest single honesty risk in the source model, because it sits on every card, not on an edge case.
*Rests on: design pass §3 against the ruling appended 17:24 CST (Build 1 close-out limits); Round 2 plan, evaluator scope.*

**E2 — Major. Pool failure is total, unexplained per search, and leaves no evidence record.**
Round 1: seven of eight runs died at the pool — "12 of 12 searches failed", 0 articles (consolidation v1, headline and S2). The banner reports counts only. No per-search reason is shown to the user (S4), and a pool death produces no run-diagnostics record, because diagnostics are written per generation attempt and a pool death has no attempts (recorded as a known gap in the diagnostics build close-out). The search layer also flapped within one evening — healthy, down, up for one run, down again — with no evidence in any document that separates provider outage, rate limit, and key or budget state. For an evidence-led product, the pool is the foundation, and today a foundation failure is a single jargon line with no inspectable cause. Round 2's fourteen non-U.S. contexts multiply this: more search surfaces, more failure modes, the same thin reporting.
*Rests on: consolidation v1 (headline, S2, S4); diagnostics known gap as recorded in the programme record.*

**E3 — Major. The three-places, recent-articles pool model is unproven — and structurally strained — outside the U.S. source ecosystem.**
The pool model assumes that a place yields enough recent, searchable articles to build a set. Round 2's own context list names the strain: Seoul's platform ecosystem (Naver/Kakao), Shanghai's separated web, São Paulo and Mexico City in Portuguese and Spanish, Cusco with Quechua-language and thin local digital coverage, Apia with a very small media market (Round 2 plan, the 14 simulations). No document read states which search provider covers these places, in which languages, or with what depth. The risk is not only failure; it is unequal success — rich sets where the search index is deep, thin or news-shaped sets where it is shallow, presented to users as the same product. Round 1 already showed the domestic version of this failure mode in the product's history: problems shaped by available news rather than by the user's context. A per-context source-coverage note belongs in each Round 2 grounding note, and a context whose pool cannot be evidenced should be reported as a coverage finding, not as a persona failure.
*Rests on: Round 2 plan (the 14 simulations and their context notes); consolidation v1 (S2, S4); Amendment v3 (sources cap, ruled).*

**E4 — Major. The 3-source cap plus a recency-driven pool can force weak sourcing to look complete.**
Three sources per problem is a ruled design cap, and a reasonable one for readability. Combined with a pool built from recent articles, it creates a quiet pressure: a problem that fits this week's news gets sources; a real, slow-moving problem in the user's own context may have no recent article and either drops or is re-shaped until it matches one. The card then shows its sources in the same form either way. Nothing in the documents read defines a source-quality bar — which publishers count, how a source's stance is treated, or what happens when the three sources disagree. G2 checks that sources exist and match on metadata (E1); no check weighs them. For P3-type users, whose core act is checking whether a source supports a claim, this is the difference between a product that cites and a product that evidences.
*Rests on: Amendment v3 (ruled limits: sources at most 3 per problem); design pass §3 (G2 form); consolidation v1 (Untested: whether sources support the problem, P3's core check, still unexercised).*

**E5 — Minor. No document states how a user can inspect a source beyond its presence on the card.**
The consolidation records that source-opening was never exercised in Round 1, because no set saved (consolidation v1, Untested). The documents describe sources as stored per problem, capped at 3, with titles, publishers, and dates available to the G2 check. They do not state, in one place, what the user sees and can open per source. If the served card exposes less than the check consumes, the user cannot repeat the product's own weakest check by hand. One stated line — what a source entry shows and where it leads — closes this.
*Rests on: consolidation v1 (Untested); design pass §3.*

### Largest honesty risks, in order
1. "Supports" language over a metadata check (E1) — on every card.
2. Unequal source depth across Round 2 contexts, presented as one product (E3).
3. Total, unexplained pool failure with no evidence trail (E2) — the failure a user cannot distinguish from "your place has no problems."

---

## 3. Privacy evaluator

**Scope as set by the Round 2 plan:** private-by-default proof, public page behaviour, deletion and export, account and session boundaries.

**The documented posture.** The product is private by default in behaviour: the public page is off by default; a project's public state is per-project; the public read function reads only public stores (design pass §6, must-not-break list). Four deletion acts are designed and built: delete one problem, delete one set, delete a project, delete all my data — the last covering the full user-keyed data map, with the sign-in identity handled by a named sub-step and an honest failure message if the provider delete fails (deletion design note; deletion build close-out as summarised in the programme record). Retention is the user's act, not a timer: data is kept while the account lives, with no silent expiry (deletion design note, retention statement). Cluster 6 rules one proof page in plain words plus a one-act export of all user data (design pass §1, §6).

### Findings

**P1 — Major. The posture is real in behaviour and absent in words: no screen states who can see what.**
Round 1 finding S5, from the two rounds that looked (P3 and the stealth modifier walk): no screen states who can see a user's sets, picks, ratings, or profile; nothing says sets and picks are private by default; nothing explains what the public page would show if switched on. The one affirmative signal is the public page switch being off. The deletion scope line in Settings — plain and complete — is the honourable exception. For the stealth user this absence is not cosmetic: visibility is her first question, and the product answers it nowhere she stands. The Cluster 6 proof page is the ruled remedy, and it sits in Build 4, which is behind the founder-talk merge hold. Until it ships, every privacy statement the product makes is behavioural only. Severity is Major rather than Blocker because the behaviour itself is sound on the evidence read; the gap is proof and statement, not conduct.
*Rests on: consolidation v1 (S5; modifier feedback); design pass §6 (proof page in Build 4); the 17:24 CST hold ruling appended to the design pass.*

**P2 — Major. A proof page may not claim the export act until the export act exists in full — and its existence is not evidenced in the documents read.**
The design pass (§6) is explicit: the export act "is built in this build if it does not already exist in full; the page may not claim an act that does not exist." No document read evidences a completed one-act export of all user data. The deletion acts are evidenced (built, with deployed acceptance Part A passed live); export is not deletion, and a download of some data is not the ruled act. The proof page's export claim therefore waits on a build and on a sighting: one act, one complete file or archive, opened and checked against the data map. Until then, the honest page text is the deletion text plus a plain statement that full export is coming — or silence on export, which is worse than the plain statement.
*Rests on: design pass §1 (Cluster 6) and §6; deletion design note (the four acts — export is not among them).*

**P3 — Major. Erasure is claimed by design and proven only in part live.**
The deletion build's acceptance stands in two parts in the programme record: Part A passed live (Settings danger section sighted; one problem deleted live with its confirm text and consistency checks). Part B — set deletion and full erasure on a disposable account — is still owed. The data-sovereignty claim a proof page will make ("you may erase all your data") therefore rests today on fixture proofs plus a partial live sighting. That is a reasonable build state and an unreasonable claim state: the proof page should not carry the erasure claim in full until Part B passes, or should carry it with the build's own honest edges stated (P4). The fix is one disposable-account run, not a redesign.
*Rests on: deletion design note (the four acts; acceptance form); programme record of Part A passed and Part B owed, as carried in this lane's summary of the deletion build.*

**P4 — Minor. The proof page must carry the deletion edges in the same plain form as the acts themselves.**
The design documents are honest about three edges, and the proof page must not smooth them away: run usage is not refunded by set deletion, and the confirm says so (deletion design note, act 2); backup copies held by the host leave on the host's own cycle (act 4); if the provider-side identity delete fails, the product reports that app data was removed but sign-in was not (act 4, identity sub-step). A proof page that says "delete everything, completely, now" would contradict its own build. The page's strength is that the true statement is already plain: kept while the account lives; deletable at any time; these are the edges.
*Rests on: deletion design note (acts 2 and 4; retention statement).*

**P5 — Minor. The proof page must state the public page's exact contents, including the Build 2 and Build 4 additions, before those builds ship their fields.**
What a switched-on public page shows is defined in pieces across builds: Part 3 fields today; the Build 2 partner note never public, including on a public project (design pass §4 — a must-not-break with a proof obligation); Build 4 links, photos, and alt text inside the re-run privacy proof's scope (design pass §6). A proof page written from today's fields will silently understate tomorrow's page. The page should name the rule, not only the field list: only what the user places on the public profile and on projects they mark public, and nothing else — with the partner note named as never public, since it is the one private field that lives beside public ones.
*Rests on: design pass §4 and §6; consolidation v1 (S5).*

### What a proof page must show to be honest (privacy view)
1. A visibility table in plain words: sets, picks, ratings, profile, projects, public page — for each, who can see it, and the default state. (Answers P1/S5.)
2. What the public page shows when switched on, stated as a rule with the never-public exceptions named — partner note first. (P5.)
3. What is stored, at the level of the deletion build's data map, and the retention rule: kept while the account lives, no silent expiry. (Deletion note, retention statement.)
4. The NFR-02 promise in user words: profile text never enters search queries. (Design pass §3, must-not-break.)
5. The export act — claimed only when it exists in full and has been sighted end to end. (P2.)
6. The deletion acts with their edges: no run refund on set deletion, host backup cycle, the provider-identity sub-step and its honest failure form. (P4.)
7. Nothing about employer visibility or stealth beyond what the product controls: the page may say "not public," and must not promise "undiscoverable." (Consolidation v1, modifier round.)

---

## Close

Three cross-evaluator notes. First, the three reviews converge on one shape: in each area the underlying behaviour or design is largely sound, and the gap is statement and measurement — a cost never metered (B1), a check described more strongly than it runs (E1), a posture never written where users stand (P1). Second, none of these findings needs a new build to be *recorded*; each names the build or gate it belongs to (Build 4 page text, Build 5 money figures, Build 6 measured review cost, the launch gate). Third, per the Round 2 plan, these are desk findings: the founder talks and the Round 2 walks may amend them, and a talk or walk that contradicts a finding amends the record in the open.
