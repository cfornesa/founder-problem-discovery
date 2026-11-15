# Your Kind of Change — Phase 4 Design Pass v1

Date: 13 Nov 2026
Status: Written after all Phase 4 rulings (D1–D7) were settled. This pass designs the ruled set only. It authorises no build by itself. Each build starts from its own prompt.
Sources: the Phase 4 persona research report and page; Amendment v1 (P6, P7, modifier walks; Clusters 1–7); Amendment v2 (D1–D4 ruled; D5 project improvement; D6 links and photos); Amendment v3 (limits and plans, as revised by the owner's two directions and settled at Pro = 100 runs/month).
Style: Plain English on the ASD-STE100 model. Short sentences. One idea per sentence.

---

## 1. The ruled set

- D1 — Reach line on the card (Cluster 1).
- D2 — Gated triage view (Cluster 3), in the narrowed form: a triage mode, not a new home page.
- D3 — Side-project builder stands as a modifier, not a persona. No build follows from D3.
- D4 — The simulation set stands at eight walks. No build follows from D4.
- D5 — Project improvement. Layer 1: insights from stated project data. Layer 2: agentic review of the project website, bounded as ruled.
- D6 — Links and photos. At most 5 links per profile and per project. One photo per profile and per project, at most 5 MB, with an alt text field.
- D7 — Limits and plans. Free is the full product, framed as a public service. Free: 30 runs and 100 reviews per month. Pro at $15/month (founding testers $12 for year one): 100 runs and 500 reviews per month, priority support, early access. The monthly money cap is the primary cost guard. A free user on their own key holds Pro-level caps.
- Card quality gates (Bucket A). The four gates from the research: problem not headline, source supports the problem, gate line cites a real fact, first move is a test.
- Cluster 2 — Feasible shapes. At least one option per card must be startable from the user's expert or understood tools and practices, in a shape the profile supports.
- Cluster 6 — Stealth and sovereignty proof. One proof page, stated in plain words, plus a one-act export of all user data.

Held or parked, and not in this pass: Cluster 7 (matching workflow, parked; its seam is held by the partner note in Build 2); Cluster 4b (venture-lesson line kind, held for its own ruling); a fit score (rejected); streak or penalty systems (rejected); team or cofounder shared access (parked in earlier phases, unchanged); the Organisations plan and annual billing (settled as deferred, opened by their named triggers).

## 2. Build order and why

Builds run one at a time, in dependency order. Each build branches from the last verified main head. Design and prompt work may run in parallel where file sets do not overlap. Code may not.

1. Build 1 — Card quality gates + feasible shapes. The generation contract is the base. Every later build reads card data. A reach line on a failed card is waste.
2. Build 2 — Reach line. It extends the card, so it follows the contract build.
3. Build 3 — Triage mode. It is a view over sets and the Backlog. It follows the card builds so its content is stable.
4. Build 4 — Links, photos, and the sovereignty proof page. Refinements on Part 3 surfaces. Independent of the card builds in file set, but sequenced after them by the one-build rule. The privacy proof re-run belongs to this build.
5. Build 5 — Project improvement, Layer 1 (stated data). It reads project data enriched by Build 4.
6. Build 6 — Website review, Layer 2. It builds on Layer 1 and adds cost logging, so the estimate becomes a measured figure.

Limits and plans (D7) are not a seventh build. The bounds engine is small and rides with the builds that introduce the acts it counts: the review pool counter lands in Build 5, and plan-aware bounds (all current users on Free, the de facto plan) land in Build 6's cost work. Billing integration is out of scope for Phase 4. Payments wait for the launch gate, as ruled in earlier phases.

## 3. Build 1 — Card quality gates + feasible shapes

Purpose: a set that reaches the user has already passed the four gates, or the failed cards are not in the set.

Design:
- The gates run at generation time, inside the one run path that the Run button and the scheduler share. No second path is created.
- Each generated card is checked on G1 (problem, not headline: a named group, a blocker, a result), G2 (at least one stored source that supports the problem statement, from the card's own source set), G3 (the gate line cites at least one profile fact of the Shane kinds: market knowledge, customer-problem knowledge, or a way to serve; an employer name alone does not pass), and G4 (the first move holds a time bound, a done state, and a stop rule).
- A card that fails a gate gets one regeneration attempt under a tightened instruction that names the failed gate. A card that fails twice is dropped. The set may land partial, as sets do today. The run report counts dropped cards by gate.
- Shape rule (Cluster 2): after the three options are built, at least one option must be startable from tools or practices at Expert or Understands level, in a shape the profile supports (service, teaching, licensing, edition, programme, pilot, manual test, no-code build, or code build, as the profile supports). If no option passes, the option set gets one regeneration attempt under the shape rule. Tool honesty stays a separate check, as Part 3 built it: an honest tool list on an unstartable shape still fails this build's rule.
- Nothing is stored for dropped cards. Stored sets keep today's shape. Old sets render by absence, as ruled: no gate data on an old card shows no gate line and no error.

Serves: all personas; P1 and P3 feel G3 most; P6 feels the shape rule most; P2 feels shape diversity.
Changes for existing users: new sets may hold fewer cards when sources or facts are thin. That is the ruled trade: a smaller true set over a full weak set. Old sets do not change.
Must not break: the run path unity (button and scheduler), the 30-run monthly allowance and money cap, NFR-02 (profile text never enters search queries), set versioning, and the Part 3 tools lines on options.
Acceptance: fixture proofs with seeded failures (a headline card, a card whose source does not support it, a gate line that cites an employer name only, an option set with no startable option), each dropped or repaired as designed; a clean fixture set passes in full; the run report shows drop counts by gate; a byte-level check that a stored old set is unchanged.

## 4. Build 2 — Reach line (D1, Cluster 1)

Purpose: after a pick, the user can find real people this week, in a place those people already are.

Design:
- One line on the card, under the options: Reach. The line names a place or a channel drawn from the card's stored sources and the profile's stated context (a community, a venue kind, a group, a publication's audience), in plain words. It names no person. It holds no contact data.
- The line is generated with the card, from stored data only. No model call at view time, as ruled for all card surfaces.
- A partner note field joins the project (the Cluster 7 seam): one private text field on a project, where the user records who already helps or who they will approach. It is never public, including when the project is public.
- If no reach place can be grounded in stored data, the line is absent. Absence is the honest state, as with gate lines.

Serves: P1 first; P5 (partner form), P6 (builder path), P3 (network form).
Changes for existing users: new cards gain one line. Old cards show no line.
Must not break: source caps (3 per problem), the no-model-at-view rule, project privacy in the Part 3 proof scope (the partner note must enter that proof).
Acceptance: fixture cards with groundable and ungroundable reach; the ungroundable card shows no line; the partner note never appears on a public project page in the privacy proof.

## 5. Build 3 — Triage mode (D2, Cluster 3)

Purpose: a run can be worked in a short, calm sitting, one card at a time, with the rest held out of view.

Design:
- A mode on the set view, not a new page and not a new home. The mode shows one card. Acts on the card are the acts that exist today (rate, Not me, pick, none, own, edit). One act defers the card to the Backlog in one press, under the Pages v2 partition rule (a deferral is not a rating and does not remove the card from the Backlog rule's terms; the card stays untouched in the rule's sense only if no act is recorded — the design note for this build must state the deferral's exact status under the partition rule and hold it).
- A progress line shows cards done and cards left, in plain words. No streak, no penalty words, no guilt text, as ruled.
- The mode can be left at any point. State is the set's own state; no new store is created for mode progress.
- Older sets open in the full view only, as ruled.

Serves: P4 first; the employed modifier on P1 and P3; P2 in part.
Changes for existing users: the set view gains one mode control. The full view does not change.
Must not break: the Backlog/Gauge partition rule, actions only on the latest set version, and the low-load rule (the mode adds no new decision kind).
Acceptance: a walk of a 12-card set in the mode, with defer, leave, and resume; the partition check run after mixed acts; a text check that no penalty or streak wording exists in the mode's strings.

## 6. Build 4 — Links, photos, sovereignty proof (D6, Cluster 6)

Purpose: Part 3 surfaces stop reading as unfinished, and a user can see the product's data promises before a profile paste.

Design:
- Links: a links list on the public profile and on each project. Cap 5 each, enforced on client and server. The profile's main website remains the primary link. A project's website and video links keep their roles and count inside the cap. Each general link holds a label of at most 30 characters and a URL. A bad URL is refused with a plain message, as in Part 3.
- Photos: one photo on the public profile, one main photo on each project. Forms JPG, PNG, WebP. Cap 5 MB, refused with a plain message that names the cap. Each photo holds an alt text field. Display follows the parent switch and the project's public state, exactly as Part 3 rules for other fields. Replace and remove acts belong to the owner. No face search, no people tagging, no generated images.
- Sovereignty proof page: one page, linked from the profile area and from the beta page. It states in plain words: what is stored, who can see it, that profile text never enters search queries, how to export all data in one act, and how to delete the account and its data. The export act is built in this build if it does not already exist in full; the page may not claim an act that does not exist.
- The Part 3 privacy proof is re-run with links, photos, alt text, and the Build 2 partner note inside its scope.

Serves: all personas on Vision; P3 and the employed modifier on the proof page; P5 where an organisation must see data handling.
Changes for existing users: profiles and projects gain optional fields. Nothing is required. Existing public pages render unchanged when the new fields are empty.
Must not break: the public read function's field discipline (it reads only public stores), handle rules, per-project public choice, and the photo-free rendering of existing pages.
Acceptance: cap proofs at 5 links and at 5 MB; refusal messages in plain words; the re-run privacy proof passes with the new fields in scope; a public page with no photo and one link renders as it does today.

## 7. Build 5 — Project improvement, Layer 1 (D5)

Purpose: a user gets help to improve a real project, from what they stated about it.

Design:
- One act on a project: Improve this project. The act reads only stated data: title, stage, description, tags, tools with levels, links, and the kept idea behind a platform project.
- Output: a short insight list. Each insight names its kind (gap, conflict, next step, give-back) and cites the stated fact it rests on, in one look. An insight with no cited fact is not shown.
- Insights are proposals. The user accepts, edits, or rejects each. No insight writes to a project or a profile in silence. Give-back insights use the Part 3 proposal paths; no second proposal system is built.
- Group form: where the statement names collaborators or roles, insights may address stated team facts (for example, a named design holder and no named build holder). Authorship stays visible: an insight rests on the stating user's text. Shared access is not built; teams stay parked.
- The review pool counter lands in this build: one pool counts improvement acts and (from Build 6) website reviews. Free rail 100 per month, Pro rail 500, as ruled in D7. All current users stand on Free. The counter follows the monthly_usage form.

Serves: P6 and P7 first (their projects carry the most stated context); P1 and P3 on solo projects; P5 on stated team facts.
Changes for existing users: projects gain one act and one list. No project data changes without an accepted insight.
Must not break: the Part 3 proposal discipline, the one-platform-project-per-option rule, and project stages.
Acceptance: a fixture project with a seeded gap (Production stage, no website), a seeded conflict (launched claim, Ideation stage), and a clean project; the first two yield cited insights, the third yields no false insight; a rejected insight writes nothing; the pool counter moves by one per act.

## 8. Build 6 — Website review, Layer 2 (D5) + cost logging

Purpose: public claims on a project's own site are checked against its stated facts, in the bounded form ruled in Amendment v2.

Design:
- One act on a project with a stored website URL: Review my site. No schedule, no silent run.
- The read covers at most 5 public pages on that one site: home plus up to 4 pages linked from its main navigation. No login, no form sends, no account-walled page. Page text is cut at about 6,000 tokens per page at read time.
- Page text is data, never instruction. This rule is a hard rule in the prompt and in the code path: fetched text is passed as quoted content to assess, and no instruction inside it can change the task, the tools, or the output form.
- Findings cite page and read date. A finding the user cannot check in one click is not shown. A site that cannot be read returns a plain no-read result and no findings.
- Cost logging: each review logs its input tokens, output tokens, and fetch count to the usage store. The Phase 4 estimate (about 1 cent standard) is replaced by a measured figure in the close-out report of this build.
- The review draws from the same pool as Build 5.

Serves: projects with a public site, across personas; P2 (portfolio truth), P5 (partner-facing claims), P7 (portfolio across ventures).
Changes for existing users: none unless the act is pressed.
Must not break: NFR-02 in its extended form (no profile text leaves in the fetch; only the stored URL is fetched), the money cap, and the pool counter from Build 5.
Acceptance: a fixture site with a claim that conflicts with the stated project; a fixture page that holds an instruction aimed at the agent (the instruction is reported as content or ignored, never followed); a blocked site that yields the plain no-read result; the cost log row exists with tokens and fetch count after one review.

## 9. Limits and plans in code (D7)

- A plan field stands on the user: free or pro. All current users are free. No billing integration is built in Phase 4; the plan field is set by hand for the launch-gate test when the owner rules that step.
- Caps are stored bounds, one number each: runs per month (Free 30, Pro 100), review pool per month (Free 100, Pro 500). The monthly money cap stands behind both, per user, with the Pro money figure above the Free figure (exact money figures are set in the Build 5 prompt from the measured run costs on record).
- BYOK: a user on their own key holds Pro-level caps on the platform side, as ruled.
- The pricing page text (beta name, $15 from day one, $12 lock for converting testers, the generous Free model) is content, and it lands with Build 4's proof page work as one plain page update, with no claim the page cannot back.

## 10. Cross-cutting rules for every build

- Karpathy four, as standing: state assumptions, smallest solution, surgical changes, success test first.
- Acceptance criteria in each build prompt name the target personas, what changes for existing users and data, what must not break, and how the change stays simple.
- One build at a time. Each build opens a pull request and does not merge. Merge and publish follow owner sign-off, with deployed acceptance on the live site, as in Phases 2 and 3.
- Each build closes its own issue with a summary when its work completes, per the phase-close rule. Phase 4 closes only when its issues are closed.
- Founder talks run in parallel, as a validation loop, not a gate. Talk questions from Amendment v2 ride along: does an insight list read as help or as noise; would you press Review my site, and what would you need before you trusted its findings; plus the card-quality grading from the walks.
- The launch gate stands: payments and public launch wait for at least three testers paying in month one, and for a quality pass.

## 11. Not in Phase 4

Payments integration; the Organisations plan; annual billing; team or cofounder shared access; matching; a fit score; Cluster 4b in full; Cluster 7 as a workflow; any public claim that uses P6 or P7.

## Ruling appended 13 Nov 2026, 17:18 CST — merge hold for founder talks
The owner ruled Option B: Build 1 pull request may finish; its merge is HELD until 3–5 founder talks are done on the current live product (walks as the talk script; a talk that contradicts a walk amends the walk record), or until the owner rules a stop (named condition: talks cannot be scheduled within about a week). The design pass had placed talks as a parallel loop without putting that placement to the owner as a decision; the owner flagged that his intention was no building before user testing. Simulated testing DID precede the plan and all builds; real-user testing had not occurred. Talk kit: files/ykc-phase-4-founder-talk-kit-v1.md.

## Ruling appended 13 Nov 2026, 17:24 CST — hold revised: Build 1 merges first
Build 1 close-out landed: PR #30 (head 5c024adb942d803b37069103debdac4ff12665f0, base 1672c9f), issue #31, proofs P1–P9 PASS as fixture proofs; Muse verified the PR on GitHub (open, unmerged, base/head as reported) and the proof script on the branch. Two limits on record: G2 checks source metadata (titles/publishers/dates), not article bodies; proofs are mocked-fixture, so a live deployed acceptance run is owed post-merge. The owner asked whether Build 1 only makes sense with the full set; answer: it stands alone in full. He then RULED the revised hold: merge Build 1 first, talks on the post-merge site; the hold stays on Builds 2–6. Merge/publish prompt written as a single self-contained paste for the same Codex conversation, carrying the full Replit case set; deployed acceptance (test-account run sighting) is done from this lane after the publish proof, and issue #31 closes only after it.

## Ruling appended 13 Nov 2026, 17:43 CST — deletion build inserted before Build 2
The owner ruled Option A: Round 1 finishes, the deletion build goes next, testing then resumes. Design note: files/ykc-phase-4-deletion-design-note-v1.md. Build prompt: ~/workspace/drafts/founder-problem-discovery-prompt-phase4-02-full-context-codex.md (single full-context paste, NEW Codex conversation, branch codex/ykc-phase4-deletion, clone /private/tmp/fpd-phase4-02). Scope: delete one problem (latest version only, ledger rows go with it), delete one set (no run refund, stated in the confirm), complete project deletion, delete-all-my-data erasure over the full user-keyed data map, with an identity-audit gate for the provider-side delete. Original Build 2 (reach line) follows after this build.
