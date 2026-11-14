# Your Kind of Change — Phase 4 Round 2 testing plan v1

Ruled by the owner 13 Nov 2026 (22:20–22:31 CST), in this lane. This plan governs Round 2 of the Phase 4 testing programme. It authorises testing only — no builds, no prompts, no changes to the Phase 4 build order. The founder-talk merge hold on Builds 2–6 stands unchanged.

## Standing honesty note (owner's words, applied to every Round 2 output)
These are simulated users, not real users. The simulations are part of the methodology for a good faith testing effort on a bootstrap budget. Every Round 2 report, consolidation, and page carries this note. A simulation is evidence about the product's behaviour under a stated profile; it is never evidence of demand, retention, or willingness to pay, and no public claim may rest on it. Real founder talks remain the source for those claims.

## Weight rule
Every completed user simulation counts as one voice, under the owner's equal-voice ruling (13 Nov 2026). Round 1 completed 7 persona walks plus the employed/stealth modifier walk, all on U.S. contexts. Round 2 adds 14 user simulations on non-Western contexts, so the non-Western stream (14) outweighs the Western stream (7) two to one. The owner's stated ground: under global equality, Global South and East Asian testers would outnumber Western ones. Evaluators are not users and carry no user weight; their count is set by risk coverage, not by parity.

## The 14 user simulations
Each simulation keeps one of the original persona functions (P1–P7), so results stay comparable across streams. Each runs the standing steward protocol: snapshot, persona-only replacement verified field by field, one Run press, walk if a set saves, feedback in four heads, unconditional verified restore. The isolation rules of 13 Nov 2026 apply in full. Before any walk, its context is research-grounded (local founder context, source and language notes, common tools and platforms) and the grounding is recorded in the walk report; a context that cannot be grounded is replaced by an alternate, never invented.

Matched pairs (the first seven):
1. **Bangalore, India** — P1 indie technical founder. South Asia, Global South.
2. **São Paulo, Brazil** — P2 creator founder; profile in Portuguese. Latin America, Global South.
3. **Lagos, Nigeria** — P3 career switcher from operations. West Africa, Global South.
4. **Manila, Philippines** — P4 overloaded founder; mobile-first, low data. Southeast Asia, Global South.
5. **Cusco, Peru** — P5 Quechua community founder. Latin America, Global South, Indigenous.
6. **Taitung, Taiwan** — P6 Amis Indigenous domain expert (language and culture educator, does not code). East Asia, Indigenous.
7. **Apia, Samoa** — P7 founder between ventures; family business and remittance context. Pacific Islander.

Context completions (the added seven):
8. **Jakarta, Indonesia** — P1 function with the employed/stealth modifier. Southeast Asia, Global South.
9. **Nairobi, Kenya** — P5 community founder; mobile-money context. East Africa, Global South.
10. **Mexico City, Mexico** — P2 creator founder; profile in Spanish. Latin America, Global South.
11. **Taipei, Taiwan** — P7 serial founder. Mainstream East Asia.
12. **Seoul, South Korea** — P3 career switcher; local platform and source ecosystem (Naver/Kakao). Mainstream East Asia.
13. **Tokyo, Japan** — P6 domain expert (care-sector veteran, does not code). Mainstream East Asia.
14. **Shanghai, China** — P1 technical founder; a source ecosystem separated from the global web. Mainstream East Asia.

Coverage count: Global South primary contexts 8 (Bangalore, São Paulo, Lagos, Manila, Cusco, Jakarta, Nairobi, Mexico City); East Asia 5 (Taitung, Taipei, Seoul, Tokyo, Shanghai); Indigenous 2 (Cusco, Taitung); Pacific Islander 1 (Apia). Alternates if a context cannot be grounded: a mainstream Taipei swap is already inside the set; further alternates are Dhaka, Karachi, and Ho Chi Minh City.

Care rules for the Indigenous simulations (Cusco, Taitung): grounding uses sources from those communities where they exist; no cultural detail is invented to fill a profile; findings are reported as product behaviour under a stated profile, never as claims about a community.

## The 8 evaluator reviews
Evaluators judge whether the build is sound. They do not vote on demand, and a standards failure stands even when user walks are positive. Evaluator reviews use no product runs, except where a review needs the live surface read-only.
1. **Product designer** — flow, hierarchy, card scanning, screen load; P4's low-load lens leads.
2. **AI engineer** — generation contract, extraction behaviour, quality gates, steering, model failure handling; takes the queued production `run_diagnostics` read as part of its evidence.
3. **Web developer** — implementation quality, performance, responsive behaviour, device and browser issues.
4. **Accessibility specialist** — WCAG 2.2 AA task success with accommodations: larger text, zoom and reflow, read-aloud structure, keyboard path, focus, contrast, plain language. Priority order follows the owner's weighting: audio and visual accommodations first, mechanics included because those accommodations depend on them.
5. **Privacy and security evaluator** — private-by-default proof, public page behaviour, deletion and export, account and session boundaries.
6. **Reliability and QA evaluator** — search-layer flakiness, retries, run counting, diagnostics coverage, consistency across Sets, Backlog, and Gauge.
7. **Evidence and source evaluator** — whether articles support the problems, source quality, citation honesty, source gaps by place and language.
8. **Business evaluator** — D7 against measured costs (run cost, review cost, free-phase load, $15/$12 figures, launch-gate evidence). Limit: it judges whether the numbers hold together; it cannot prove willingness to pay.

## Method and sequence
1. Context research first: one grounding note per simulation context, written before that walk runs.
2. Evaluator reviews run in parallel with the walks; they do not wait for sets to save, and most of their surfaces exist now.
3. Walks run on the shared test account, one press each, starting Saturday 14 Nov 2026 as the owner planned. Run accounting: a pool failure costs no run; any run past the pool costs one. Worst case for all 14 walks is +14, taking the test account from 7 to 21 of 30 for the month — inside the cap even before any reset. Scheduled runs on the same account share the same monthly pool.
4. Round 2 closes with its own consolidation, written against this plan, with the honesty note at its head. Round 1's consolidation is not edited; Round 2's record stands beside it.

## What Round 2 does not do
It does not reopen Round 1, re-order the Phase 4 build order, or authorise any build. It does not replace the founder talks. If generation still fails across the walks, that failure is the finding, and the card-level questions stay on the untested list, named as untested.

---

## Completion note (2026-11-14)

Round 2 is complete. All fourteen walks ran (2026-11-13 22:36 – 2026-11-14 00:49 CST). All eight evaluator reviews are done: the five desk reviews in `ykc-phase-4-round-2-eval-business-evidence-privacy-v1.md` and `ykc-phase-4-round-2-eval-ai-reliability-v1.md`, and the three browser reviews in `ykc-phase-4-round-2-eval-designer-webdev-accessibility-v1.md`. The round's findings stand in `ykc-phase-4-round-2-consolidation-v1.md`, beside the Round 1 consolidation, which is unchanged. Headline: zero persona sets saved in fourteen walks; the run path failed in four shapes; extraction was silent in all fourteen walks. One item from this plan remains open: the production `run_diagnostics` read, which belongs to a Codex conversation with working production routes.
