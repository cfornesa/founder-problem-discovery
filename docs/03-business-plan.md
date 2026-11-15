# Business Plan — Your Kind of Change

Status: Draft for the test phase. Date: November 9, 2026.
Current build note (November 15, 2026): Phase 3 and Phase 4 builds are live. No build work remains in either phase. The plan shape in §5 was ruled on November 13, 2026 (decision D7). Payments and public claims remain behind the launch gate in §10.
Style rule: ASD-STE100 Simplified Technical English.
Parent documents: `01-product-brief.md` (why), `02-product-shortlist.md` (what first).
Note on numbers: Prices and cases in this plan are test proposals, except the plan shape ruled in §5 (decision D7, November 13, 2026). Each number states its basis so the owner can change it in one place.

## 1. The Offer

The Product gives one founder a weekly set of problems that fit that founder's specific mix. Each problem comes from the past week's real events. Each problem has a gate line, a lead article, a set of typed sources, and a first move that takes under two hours.

Claim in one line: Problems that need your specific mix, from this week's real events, with a first move.

## 2. Customer Segments, in Rank Order

Segment 1: Solo founders and indie hackers with skills but no chosen problem. Pain: idea lists feel generic. They need fit and timing, not more ideas.

Segment 2: Creator founders and artist founders. Pain: trend tools speak only in SaaS terms. This Product also covers art, education, nonprofit, and policy problems.

Segment 3: Career switchers with deep work history. Pain: their best asset is a rare mix of past roles. The gate line turns that mix into a search rule.

Segment 4 (later): Small venture studios and accelerators. They need problem sets for many founders. This segment raises support load. It comes last, if at all.

## 3. Market

The direct market is founders who pay for idea and trend tools today. Proof of spend exists. IdeaBrowser sells a Pro plan at $1,499 per year (price checked October 2026; recheck before any public claim). Low cost rivals sell from about $10 to $60 per report or month. A free tier of trend tools also exists.

The gap is not "no tools." The gap is fit over time. Rival tools give the same list to all users, or a one-time list from a profile. This Product gives a weekly list that learns from ratings and keeps a Backlog of untouched problems from the latest set version (no current decision, rating of any value, or Not me mark), each decidable in place. Decided and rated problems live in All Ideas and the Interest Gauge. That learning loop is the market claim to test.

Market size is not estimated in this draft. A size claim needs a source and a method. The test phase is small by design, so a size claim would not change the next step.

## 4. Competitors

| Rival | Does well | Misses |
|---|---|---|
| IdeaBrowser | Large curated idea database. Strong brand and content reach. Deep reports. | Same core list for all users. High price ($1,499 per year, checked October 2026). Focus is startup ideas, not problems in art, policy, or nonprofit fields. |
| Inuvi | Starts from a founder profile. Gives a fit score and fit reasons. Closest match to this Product. | Early stage (Product Hunt, June 2026). One-time generation is its core. No weekly learning loop is shown. |
| IdeaToLaunch | Finds trending problems from Reddit, X, and other social sources. Adds validation steps. | Source base is social complaints. No founder gate from education, work history, and traits. |
| Exploding Topics | Strong trend data. Good timing signals. | Shows trends, not problems. A trend is attention, not a paid problem. No founder fit. |
| BigIdeasDB | Large complaint database with severity scores. | Complaint first, founder second. No weekly current events cycle tied to news, policy, and research sources. |
| General chatbots (ChatGPT, Claude, others) | Free form idea chat at no extra cost. | No memory of ratings over weeks. No source discipline. No backlog. No scheduled cycle. The user must drive each session by hand. |

Position against the set: gated by founder fit; sourced from this week's events across news, social, research, policy, and art sources; plain English by default; a first move on each problem; a gauge that learns.

## 5. Price Model (Test Proposal)

Trial: Week one free. The Product's key pays the AI cost. Hard caps apply: one weekly cycle, a set number of deep dives, a set cost cap per user. Cap values are set in the SRS.

Paid: Flat monthly fee. Test price range: $12 to $20 per month. Basis: low cost rivals sit near $10 to $19 per month; the Product must stay far below IdeaBrowser's yearly price point. The user pays their own AI cost after trial through BYOK. The Product's fee covers hosting, scheduling, data, and support.

Annual option: Test later, after two paid months of retention data. Do not launch with an annual plan.

Ruling (owner, November 13, 2026 — decision D7): Free is the full product. Free caps: 30 runs per month, and 100 reviews per month. Project improvement acts and website reviews share the one review pool. Pro is $15 per month. Pro caps: 100 runs per month and 500 reviews per month, with priority support and early access. Testers who convert keep $12 per month for year one. A user with their own key (BYOK) holds the Pro caps. Plans differ only where real cost differs. Design caps do not move with price. An Organisations plan is deferred until a named written request arrives. An annual price of $150 may be added after the launch gate passes. Billing stays monthly only through the gate. Billing integration was out of Phase 4 scope.

Refusal risk: Some founders will refuse BYOK. The fallback test is a higher fee with platform-paid use and strict caps. Run that test only if talks show refusal is the main block.

## 6. Channels, Low Load Only

Channel 1: The owner's own weekly use. Real screenshots and real problems, with the owner's consent per post. Each post needs the owner's preview approval. No daily posting plan.

Channel 2: Shared briefs. Each shared brief carries the Product name and a link back. Sharing is done by users, not by the owner.

Channel 3: A waitlist page on Hostinger. One static page. One form. No blog plan.

Channel 4: Founder talks. Three to five talks in the test phase. Talks fit the owner's strength: one-to-one, with an artifact in hand.

Not used in the test phase: paid ads, a launch event, a content calendar, community building.

## 7. Costs

Fixed costs:
- Replit Core: $20 per month (about $18 on annual billing; prices checked from Replit sources, October–November 2026; recheck at build time). Note: the owner has used a prepaid Replit Core plan for other work (prepaid through nearly the end of 2026, per an October 16, 2026 record; exact renewal date not verified). If the same account can host the test build, the added fixed cost in that window may be $0.
- Domain and email: already owned through the Hostinger account. No new cost in the test phase.
- Hostinger Cloud Startup: already paid. Renewal is about $26 to $28 per month at the end of term. It is a shared cost across the owner's sites, not a cost of this Product alone.

Variable costs:
- Replit Autoscale: about $1 to $2 base per month plus small usage fees (post August 2026 prices: $0.60 per million compute units, $0.40 per million requests).
- Replit Scheduled job: about $2 base per month plus compute while the weekly run lasts.
- Database: Postgres storage is low cost ($0.35 per GB per month). Database compute is $0.16 per active hour. Design rule: the database must sleep between runs. A database kept awake all month is the main cost trap.
- Trial AI cost: the Product pays only for trial users, inside hard caps. After trial, BYOK moves AI cost to the user.
- Search and source access: free tiers first. A paid source is added only if a test shows a clear quality gain.

Owner time cost (the real budget): Test phase cap of 3 to 5 hours per week. That cap is a plan rule, not a hope. Work that breaks the cap moves to the parked list or ends the test.

## 8. Revenue Cases (Illustrative)

Basis: $15 per month test price (midpoint of the test range). AI cost after trial sits with the user. Fixed cash cost is about $25 per month at small scale, plus capped trial cost.

- Small case: 10 paid users. Revenue $150 per month. Covers cash costs. Does not pay for owner time. Value is learning.
- Base case: 50 paid users. Revenue $750 per month. Covers cash costs with room. Still a side income, not a salary.
- Strong case: 200 paid users. Revenue $3,000 per month. Near a part-time income level. Support load is the risk at this size, not hosting cost.

These cases use round numbers on purpose. They test if the model can work at small scale. They are not forecasts.

Break-even on cash costs alone is about 2 paid users at $15. The true gate is owner time, not cash. If support and quality work pass 5 hours per week at 50 users, the model fails its own rule and must change (higher price, fewer users, or more automation inside the gates).

## 9. Risks

Risk 1: Source access changes. Precedent: GummySearch closed on November 30, 2025 because Reddit API rules blocked its model. Guard: use many source types. Keep user source data exportable. Do not build the Product on one platform's data.

Risk 2: AI cost rises or a provider changes terms. Guard: BYOK with an OpenAI compatible endpoint. Users can switch providers. The Product does not depend on one model.

Risk 3: Quality drops outside the owner's fields. Guard: the gate line must cite profile facts. A problem with a weak gate does not ship. Tester ratings per field show where quality holds.

Risk 4: Retention fails. Idea tools are known for one-time use. Guard: the weekly cycle, the gauge, and the backlog give a reason to return. The kill test in the brief measures this risk in four weeks.

Risk 5: The Product copies the AugmentrART load. Guard: the time cap in §7, the shortlist cap of ten active items, and the not-built list in the brief.

Risk 6: Legal and trust. User profiles hold personal work history. Keys are secrets. Guard: rules in the SRS (encryption, no logging, export, delete, one Forget click). No health or payment card data is stored by the Product. Payments, if added, go through a third-party processor only.

## 10. Build, Validation, and Launch

**History:** Gate 1 (paper) passed November 9, 2026. The remaining gates were replaced the same day by the owner's agile ruling: “Ideas are a premium but they're meaningless without implementation.”

**Build loop:** Work in one-week iterations under the MVP epic (issue #7). Each iteration ends with a deployment. Check its acceptance lines at that point.

**Validation loop:** Founder talks (issue #6) and weekly test cycles run in parallel with the build, on the live MVP. The brief's success test and kill test are the standing metrics. Review them every four cycles as a learning checkpoint, not a stop gate. If the four-cycle review hits the kill rule, the owner decides whether to stop or change, with the data on the table.

**Launch gate (retained):** Payments, public pages, and public claims wait until at least three testers pay for month one (the old Gate 4 pass rule). The price point (issue #5) and trial caps (issue #4) are due before this gate, as before.

## 11. Founder Fit

The Product fits the owner's mandate test. The work is outcome-defined: a weekly set, inside clear gates, with the owner as reviewer. It does not need live selling, daily posting, or a public performance schedule. Talks are one-to-one and artifact-led.

Load budget: 3 to 5 hours per week in the test phase. One sitting per week for review. Manual tester work happens in that sitting only.

Refinement principle (owner, November 9, 2026): prefer refinement over new features. A safeguard that tunes an existing surface — an optional interests section, volume sliders, a website as a profile source — is not feature bloat. It protects the load budget in this section. New workflows still face the shortlist cap.

If the Product passes the launch gate, the owner decides at that time how it sits next to AugmentrART and the job search. This plan does not make that decision.
