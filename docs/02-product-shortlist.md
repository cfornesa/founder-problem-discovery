# Product Brief — Your Kind of Change

Status: Draft for decision. Date: November 9, 2026.
Current build note (November 15, 2026): Phase 3 and Phase 4 builds are live. The app shell carries the product name, and a Day / Night / System appearance choice is live (issue #61). The open items are acceptance records, not build work. Issue #7 waits on the owner's grading. Issues #31 and #34 wait on one successful gated generation. That same sighting carries the tools-lines check for issue #27 and the first positive reach sighting. Issue #32 waits on its second-half sightings on a throwaway account. Issue #37's closing condition is met and waits on sign-off. See [the systems overview](systems-overview.md).
Product name: Your Kind of Change (chosen by the owner, November 10, 2026; see issue #3). Domain: yourkindofchange.com, purchased by the owner. This document still uses the working label "the Product" in body text.
Style rule: This brief uses ASD-STE100 Simplified Technical English. Short sentences. One idea per sentence. Simple words.

Related documents: `02-product-shortlist.md` decides what comes first. `03-business-plan.md` decides if the Product can pay for itself. `04-srs.md` specifies what a builder must build. `../AGENTS.md` governs how any agent works on the project. `../CLAUDE.md` is a thin pointer to it for Claude Code. `../DESIGN.md` is the design constitution: readable results, non-obstructive design, and exploration. One fact lives in one document only.

## 1. Context

Founders do not lack ideas. The web gives founders more ideas than they can use. Most idea tools list trends. Some tools list complaints from social sites. A trend is not a problem. A complaint is not a fit.

The missing step is fit. A good problem for one founder is a bad problem for another founder. Background, skills, traits, and limits decide the fit. Current events decide the timing. A founder needs both in one place, each week, in plain words.

A personal dashboard prototype existed on November 8–9, 2026. Its set size is not the current rule. Current sets vary and can be partial. Each problem comes from the past week's events. Each problem carries a gate line. The gate line states why the problem fits the owner's specific mix and not just any person. The owner rates each problem from 1 to 5. The owner sets priority by order. A gauge learns from ratings over weeks. The Backlog holds only untouched problems from the latest set. Each waits for an in-place decision. Decided and rated problems live in All Ideas and the Interest Gauge.

The owner's mix in the test was this. Liberal Studies degree. MS in Data Science. MS in Software Engineering in progress, AI Engineering track. Five years of enterprise data work at Chevron. System building and quantitative storytelling. A neurodivergent perspective. A creative practice in AI-assisted art.

The test worked in one session. The owner saw product fit for other founders at once. This brief tests that claim on paper before any build.

The market is not empty. IdeaBrowser sells a large curated idea database. Inuvi makes ideas from a founder profile with a fit score. It is early. IdeaToLaunch surfaces trending problems from social sources. Exploding Topics shows trends only. The category exists. The exact mix in this brief does not.

## 2. Questions

Q1. Will a founder who is not the owner feel the same fit in week one?
Q2. Which part carries the value: the gate line, the weekly timing, the learning gauge, or the first move?
Q3. Will founders return in week two without a push?
Q4. Will founders pay a flat fee if they pay their own AI cost?
Q5. Can the weekly run keep quality high when the founder's field is not the owner's field?
Q6. Which source types does each founder segment trust most?
Q7. Does Plain English mode raise use for tired or overloaded founders?
Q8. What is the lowest weekly time cost for the owner that keeps quality safe?

## 3. Recommendations

R1. Test the Product as a service for a small founder group before a public build. Use the existing personal dashboard as the model. Run the pipeline by hand for each tester.

R2. Sell the gate, not the list. The claim is: problems that need your specific mix, from this week's real events, with a first move you can do in under two hours.

R3. Keep scope inside the shortlist cap. The shortlist holds at most ten active items. A new item must push an old item out.

R4. Use the hybrid key model. Week one runs on the Product's key with hard caps. After the trial, the user adds their own key (BYOK). The user picks where the key lives. The trade is shown in plain words at the key step.

R5. Host the Product on Replit. Host the marketing page on Hostinger. Use ChatGPT Sites only for a fast demo or waitlist page. Reasons and limits live in the shortlist and the SRS.

R6. Make Plain English the default text mode. Give a toggle to Standard English. Keep depth as a separate control. Plain text can still be deep.

R7. Give source preferences with guardrails. Users can set source types and preferred domains. Preferred sources have a cap per problem. Each problem keeps at least one strong source outside the user's list.

## 4. Proposed Build

The Product is a weekly web app for one founder per account.

Onboarding takes about ten minutes. The founder pastes a resume, a profile text, or a short bio. Or the founder gives a website link — a portfolio, a project site, or a blog — and an agent reads the site and shows what it read. The system extracts skills, history, traits, and limits. The founder edits the result. The result is the fit profile.

Each run selects a variable number of problems from its candidate pool. A set can be partial; the November 13 test set has 8 problems and is labelled partial. See the current run rules in `04-srs.md` §4 and the systems overview.

The founder rates interest from 1 to 5 and may mark "Not me." The Backlog uses untouched problems from the latest version. The Interest Gauge is computed from stored rows from the latest version. Any decision, rating of any value, or Not me mark removes a problem from the Backlog. A Backlog item cannot also be a Gauge item. Current choice, intent, source, steering, profile, and graph behavior is recorded in `04-srs.md` and [the systems overview](systems-overview.md).

A deep dive gives 4 to 10 linked sources. Sources can be news, viral social posts, scientific papers, whitepapers, policy reports, and art publications. The brief uses in-text citations and a full source list. The founder can share or export one brief.

The full requirement set lives in `04-srs.md`. This brief does not repeat it.

Not built: no community, no founder matching, no market size scores, no MVP builder, no fundraising tools.

## 5. Alignment with Vision and Business Context

Vision fit: The Product turns the owner's own method into a tool. The method is system first. Set the profile. Set the gates. Let the system do the weekly work inside the gates. Review the output in small parts. Keep control with the user.

Value fit: The Product follows the owner's standing values. User data stays the user's data. Keys stay under user control. Work exports in a clean form. The tool does not lock the founder in.

Business fit: The Product is a second, lighter lane next to AugmentrART. It must not copy the AugmentrART load. The test phase has a time box and a kill test (see §6). The business case, prices as test proposals, costs, and risks live in `03-business-plan.md`.

Career fit: The Product is proof of founder-market fit work. It uses the owner's data, AI, and product skills in one small system. It also serves the owner's active goal: a right-fit role or a startup path.

## 6. Success Test and Kill Test

Success test, per tester: profile done in one sitting; at least half of week one problems rated; at least one first move done; return in week two with no more than one reminder.

Kill test: after four weekly cycles, if no tester returns in week two and no tester does a first move, stop the product test. Keep the personal dashboard. Record the result and the reason.

Product name: ruled. The name is Your Kind of Change (owner, November 10, 2026; issue #3). The app shell has carried the name since November 15, 2026 (issue #61).

## 7. Founder Fit

This section passes the Product through its own gate test. The question: does this endeavour need the owner's specific mix, in the way the dashboard needs a user's specific mix?

The idea is not unique. Profile-based idea tools exist. The technology is not unique. A funded team can clone each feature in weeks. Taste is not a legal moat, and this brief does not claim one.

The framing is the owner's. Each rival framed the problem in a different way: a database, trending complaints, trends, or one-time profile matching. The owner framed it as a gate. A problem earns its place only if it needs the founder's amalgamation. That framing came from the owner's history: a startup that tried to fit him into a box, roles judged by mandate and not by title, and a year in which a wrong fit had a real cost.

Each design rule maps to a profile fact. The system shape (gates, cycles, review in small parts) is the owner's system-building method. The learning gauge is the owner's data science. The wide scope (art, policy, education, nonprofit) is a Liberal Studies breadth plus a creative practice. The source trust rules and the audit rule are enterprise data discipline. Plain English by default is the owner's cognitive access stance. BYOK and export are the owner's sovereignty stance from AugmentrART. The build method — agents working inside owner-set gates — is the owner's implementation skill.

Claim rule for all public text: claim the combination and the method. Never claim "only the owner could build this." The honest claim is this: a profile like the owner's was likely to frame the problem this way, choose these rules, and know from the inside why each rule matters.

Risk: founder fit can overfit. The first design serves founders who think like the owner — reflective, system minded, overloaded by generic advice. Testers decide if that group is large enough. That is validation-loop work in the business plan.

## 8. Safeguards as Refinements (Owner Additions, November 9, 2026)

The owner added two safeguards after the first draft. Both are refinements of surfaces that already exist. Neither is a new feature. The Product should prefer refinement over new features as a standing rule.

Safeguard 1 — Optional specific interests section. The profile gains one optional section. The user lists specific interests in their own words: topics, fields, places, or hobbies. The section may stay empty. An empty section is a valid state and never blocks a run. The gate still uses the whole profile. Specific interests feed the Interest lane and the Interest Gauge with a clear, user-stated signal.

Safeguard 2 — Volume sliders. Run settings gain sliders for how much a run may make: problems per run, sources per deep dive, and deep dives per week. A slider is a cost safeguard and a load safeguard at the same time. A lower setting costs less money and asks less reading from the user. System caps always win over slider settings (a trial cap beats a high slider). When a slider is unset, the system uses its normal rules from §4. Exact bounds and acceptance checks live in the SRS (FR-18).

Safeguard 3 — LinkedIn by PDF, not by scrape. A LinkedIn page sits behind a login wall, so the website path (FR-19) cannot read it. The user can download a PDF of their own LinkedIn profile and upload that PDF instead. No scraping. No login. The user hands over their own data, which fits the sovereignty stance in §5. Resume and CV PDFs use the same path. The file is deleted after extraction unless the user picks to keep it. Exact rules live in the SRS (FR-20).
