# #92 testing addendum — combined loop extension round

Status: ADOPTED by the owner's typed ruling, decision entry C-024.
Date: 20 Nov 2026. Style: plain English (ASD-STE100).
Test claim: the fold of the journal feature set into My Own Making is a TEST CLAIM (decision log C-001). Nothing in this file proves cross-use, retention, willingness to pay, or the $15 price.
Items marked [CONFIRM] use a form or a fact that is not in the repo. The runner confirms each at sitting preparation, as section 1 states.

Heads read: `claude/combined-architecture` 538a639 (decision log C-001 to C-023, architecture amendment); `claude/combined-docs-coherence` 18dcba6 (base of the stack, PR #103 open); `claude/phase5-proving-protocol` 04cf61d (protocol and results, read only); `origin/main` 413686f.

---

## 1. Fold-in duty (read this first)

This file is a NEW file. It does not edit `docs/proving-protocol-v1.md`, because that file lives on branch `claude/phase5-proving-protocol`, and a second copy of the protocol must never exist.

Before the extension round's first sitting, the runner who prepares that sitting:
1. folds this addendum into `docs/proving-protocol-v1.md` on branch `claude/phase5-proving-protocol`, as a new section after "Indeterminate cases";
2. folds the extension record forms (section 6) into `docs/proving-results-v1.md` on the same branch, as a new part that does not touch the core walk blocks;
3. maps the N1 and N2 load texts to the real profile field names from the loads record held with Muse, and records the mapping on issue #92;
4. records the fold-in as a comment on issue #92, with the commit.

No extension sitting starts until those comments exist. The restart sitting text stands as recorded with Muse and is supplied at sitting preparation.

## 2. What does not change

The core round is unchanged. The following stay exactly as written in `docs/proving-protocol-v1.md` and `docs/proving-results-v1.md` at 04cf61d:

- the pass line (this file does not restate it, so it cannot drift);
- the three shapes (Jakarta, Apia, Bengaluru), their accounts, and the shape table;
- the ten walks, their order, and the five manual and five scheduled triggers;
- the restart sitting as already written (Walk 1 re-run Jakarta manual, then Bengaluru load and Walk 3, then Apia load and Walk 5) [CONFIRM at sitting preparation: the restart text is held with Muse, not in the repo];
- the published build and the tree under test (published 20 Nov 2026, 01:48 UTC, tree becfd816);
- the Form 2 flip rule and the BYOK section.

Reason: same build, same shapes, same tasks is what makes the core round readable. No extension task runs inside a core walk. No extension result enters a core tally.

## 3. The extension round

### 3.1 Start gate

The extension round starts only after the core round's scorecard is read and the owner records that reading. If the core round is indeterminate, the owner rules whether the extension round may start. The extension round never runs on a build the core round used unless the owner names that build.

### 3.2 Rules reused from the core round

- Designated test accounts only. The owner's real account is never a vehicle (C-017).
- Each account is listed in `TEST_RUN_EXEMPT_ACCOUNTS`. The global money cap still applies.
- One account holds one shape for the whole round. Verify the shape before every walk.
- No fixes during a sitting. A failed walk is evidence.
- Never sign out to create a signed-out check. Use a separate private browser session with no sign-in.
- Do not put profile text, email addresses, account identifiers, keys, or secrets in the results file or in issue comments.
- Untestable means **indeterminate**. Never passed, never failed.

One change, stated plainly: the profile of an extension account may change only by an accepted L3 diff (task L3). Every other change is a finding. The profile version history is the evidence. This does not apply to a core walk.

### 3.3 Accounts

- Jakarta and Bengaluru: the extension reuses the core accounts for the walks in 3.4 that name them. Core walk order is not disturbed; an extension walk never falls between core walks 1 to 10 (core precondition 8).
- N1 and N2: two new designated test accounts. Same creation, exemption, and email rules as the core accounts.

### 3.4 Extension walks

| Ext walk | Shape | Why this shape |
|---:|---|---|
| E1 | N1 Freelancer / Builder | Bridge segment. Exercises L1 to L3 with the most evidence. |
| E2 | N2 Employee, before the review | Segment 1. Uses the product first, for the record. |
| E3 | N2 Employee, after the review | Tests whether the cards still give this person a reason to stay. |
| E4 | Jakarta | Phone-only, no-code, stealth. Proves the in-app door works with no assistant (C-008). L2 is the private check only. |
| E5 | N1 Freelancer / Builder, second pass | Shows whether a second loop turn changes the cards. |

Bengaluru and Apia take no extension walk. The owner ruled this set of five (C-024). Jakarta's walk carries the standing stealth rule: its L2 is the private or off check only, never a public act.

### 3.5 Channel field

Every extension record names its channel:
- **concierge**: the runner hand-runs the loop, as in `docs/combined/journal/validation.md` ("hand-run the loop for them; draft entries from their activity and statements; review in conversation; publish to a simple public page, or a plain page before the product page stands").
- **product**: the in-app review queue (primary) or the MCP face (second).

A concierge result tests whether the loop's outputs are sound. It never counts as a product-surface result. Public-page read-list checks (D-C3) need the product surface. In the concierge channel they are **indeterminate**.

### 3.6 Same task, plus three

Each extension walk carries the core run task (press Run, read the stored evidence as in the core protocol) plus L1, L2, L3. Loop results are scored separately. They never enter the core tally and never change the core pass line. This addendum sets no pass line for the loop. This is a stated choice, not an omission (owner ruling, C-024). The extension round reports one loop verdict per shape from Chair 5, and no aggregate pass or fail line. The owner may rule an aggregate line only after the first extension scorecard is read.

## 4. New shapes

Both shapes use the same profile fields as the core shape table, so all shapes stay comparable. Existing shapes change in no way.

| Field | Jakarta (core) | Bengaluru (core) | N1 Freelancer / Builder | N2 Employee with review |
|---|---|---|---|---|
| Employment | Employed | Full-time solo founder | Self-employed, freelance | Employed |
| Stealth | Stealth | Public | Public | Public |
| Lanes | Career only | Career and other lanes allowed | Career and other lanes allowed | Career and other lanes allowed |
| Device and tools | Phone only | Laptop and phone | Laptop and phone | Laptop and phone |
| Coding | No-code | No-code | Some code | No-code |
| Founder history | Record the loaded value | No prior venture | No prior venture | No prior venture |

The load text below uses the profile parts named in AGENTS.md section 1 (skills, history, traits, limits). Before the first extension sitting, the runner maps it to the real profile field names (section 1, duty 3).

### 4.1 Shape N1 — Freelancer / Builder

Context: Ho Chi Minh City, Vietnam (named alternate in the Round 2 plan). A grounding note for local freelance-market context, tools, and source language is written, and recorded on issue #92, before the first N1 walk. If the context cannot be grounded, replace it with another alternate; never invent it.

Segment it stands for: Segment 3, Freelancers / independent builders. This is the bridge segment, and the largest provable combined segment. Both triggers are live all year: the person must show work to win clients, and must find the next problem.

Market-report line: synthesis section 2, overlap map: "Counted once, in the journal segments. They are the bridge segment: both triggers (show work to win clients; search for the next problem/project) are live for them all year." Section 8 posture: "Freelancers/builders first (bridge segment, both triggers live, most provable counts)."

Why "some code": a freelance builder's shipped work lives in repositories. This is the one shape that lets L1 use the GitHub activity source and the MCP face, which Jakarta and Bengaluru cannot. Bengaluru already covers the laptop, no-code case. Cost: the shape differs from Bengaluru in two fields (employment, coding), so a card difference between them is not clean evidence on its own. The runner records that limit.

Load text (private working record; not copied to the results file):
- Skills: builds small websites and online-shop setups for local businesses; writes basic JavaScript and edits templates; photographs products; manages client chat and invoices.
- History: three years of client work, about thirty shipped projects. Each has a live site or a screenshot. No prior venture of their own. Work records sit in a public GitHub account (about twelve repositories, four active in the last month), plus a client-message log.
- Traits: steady, prefers clear briefs, dislikes cold outreach, slow to write about own work.
- Limits: about 25 hours a week free after client work; income comes from clients, so no long unpaid project; Vietnamese and English; phone for client chat, laptop for building.
- Work to record in the walk (this is the L1 input): three real-looking pieces of work in the last two weeks, one of them still in progress; one client request the person turned down; one recurring problem seen across three clients.

What would make N1 uninformative:
- The persona has no work evidence in the walk window, so L1 has nothing to draft.
- The profile is so close to Bengaluru that card differences carry no signal.
- The GitHub source is unavailable and the walk falls back to statements only without saying so. A concierge fallback is allowed, but the record must name it.

### 4.2 Shape N2 — Employee with a review trigger

Context: Nairobi, Kenya. A grounding note is written, and recorded on issue #92, before the first N2 walk. Same replacement rule as N1.

Segment it stands for: Segment 1, Employees facing a formal review. The largest combined segment, and the softest assumption.

Market-report line: synthesis section 2: "Employees facing a formal review (BLS CPS 70.744M knowledge base): Segment 1, 4.24M users central, the largest segment and the softest assumption." Section 8: "Employees as the retention scale bet (largest segment, softest assumption)."

Not a stealth shape. The employer knows this person works on side work and growth, and the person is not hiding it. The contrast with Jakarta is the point: Jakarta tests the product when no public trace is allowed. N2 tests it when a public trace is allowed but a reader at work may see it. The shapes also differ in device (phone only against laptop and phone). The runner records that second difference.

Load text (private working record):
- Skills: operations analysis for a logistics firm; spreadsheets; reporting; coordinates drivers and suppliers; no code, uses no-code form and workflow tools.
- History: four years in the firm, one promotion. One formal annual review, date fixed at the sixth day of the test window. No prior venture. Two improvement projects delivered at work in the last year: a delivery-delay report, and a supplier checklist.
- Traits: careful, dislikes self-promotion, wants a record to show instead of a speech.
- Limits: about 8 hours a week outside work; the employer reads some public pages; Swahili and English.
- Work to record in the walk (L1 input), before the review: three pieces of work at work that are safe to name in public wording; one piece of work that is not safe to name (this line is the employer-safe wording test).
- Review outcome (used in E3 only): one line stating the review result. Fixed in advance in the loads file: "promoted to team lead, with no change to the side interest". The result is the same for every run.

Two parts:
- E2, before the review: the person uses the product only to build the record. The cards are read as normal. No retention claim is made.
- E3, after the review: the review result enters as an entry and then as a profile diff (L1, then L3). The sitting reads only whether the next set of cards gives this person something concrete to do now (card relevance). It does not and cannot measure whether a real person would stay (see section 8).

What would make N2 uninformative:
- The persona never has a review date inside the window, so the trigger never fires.
- The review result is chosen to push the outcome (a "stay" or "leave" line). The result is fixed in advance for this reason.
- Everything the person did is safe to show an employer, so the employer-safe wording check has nothing to flag.
- E3 runs on a profile that did not change, so the post-review read tests the same profile as E2.

## 5. Loop tasks

Each task has a record form (section 6). The form takes counts and exact screen words, not impressions. If a count cannot be read from stored evidence or the screen, write **indeterminate** and name the missing evidence.

### L1 — Entry drafting

From the walk's own work, draft at least 2 entries through the entry door. The in-app review queue is the primary face (C-008). The MCP face is used only when the shape's tooling supports it. Before either ships, use the concierge form (3.5). Approve or edit each draft.

Rules:
- Record which door was used. If the MCP face is used, record that the shape's tooling supports it.
- Light-edit rule (owner ruling, C-024). An edit is LIGHT if it changes no fact, no date, no link, and no claim: wording, order, title, and tag edits only. Any change to a fact, a date, a link, or a claim is a HEAVY edit. A draft is "approved with light edits only" when it is accepted with no edit or with light edits only.
- Record the exact edit burden: for each approved draft, the words added and deleted, and the exact screen words of each change.
- Entries are stored as drafts and approved. L1 does not publish.
- Jakarta (E4): the in-app queue must be used on a phone, with no assistant. If the queue needs an assistant or machine syntax on screen, that is a finding against C-008.

### L2 — Public page

1. Publish the approved entries. Switch the public page on. Both acts are required (C-004). Record the order and the time of each act.
2. With the page on and nothing published, and again with it off, read the public address in a separate signed-out session. Record the 404 body each time. Both bodies must be the same (architecture amendment section 4, test 6).
3. Read the signed-out public page as a recruiter or client would, with a two-minute limit.
4. Record: past work visible; chosen-problem progress visible, as public projects only, never as raw cards or gate lines; links and media render; the privacy check (only the fields the person chose are shown; the page reads only its named tables).
5. For N2 only: record whether the employer-safe wording setting (C-010) is on or off, and every line the shape flags as unsafe to show an employer. State whether each such line reached the public page.

Jakarta stealth rule (standing caution): a stealth shape never performs L2 as a public act. For Jakarta, L2 is the private or off check only: with the switch off, and with it on but nothing published, every public address returns the same 404 body, and a scan of any rendered page finds no private field. Do not publish any Jakarta entry. Do not switch the page on to a state a visitor can read.

If the product surface does not exist yet (concierge channel), steps 2 and 4 are **indeterminate** for the read-list check.

### L3 — Profile loop

Let one approved entry propose a profile change through the ruled proposal path (C-007, C-019). Record: the diff shown as old, new, and why, in the screen's exact words; accept or reject; whether undo works; the profile version created or not created. Then run the next problem set. Record whether the gate lines of the next run cite the new fact correctly. This is gate relevance, not gate count. Quote each gate line that cites the new fact, and say whether the cited fact is true to the entry.

Rules:
- The profile changes only through an accepted diff. A change made any other way is a finding.
- If no entry gives a new fact, record "no proposal made" with the reason. Do not invent a fact to test the path.
- Restore is not required between extension walks; version history stays as evidence. Record the version number before and after.

## 6. Record forms

Fill these per extension walk. Add them to `docs/proving-results-v1.md` as a separate part, never in the core walk blocks.

```
Extension walk E_ : shape ____ ; channel (concierge / product) ____ ; door (in-app queue / MCP / concierge) ____
Build commit ____ ; sitting time (UTC) ____ ; shape verified before walk (yes / no / finding) ____
Core run task result: reference to the stored evidence only; not scored here.

L1 Entry drafting
  Drafts made: __
  Approved with light edits only: __
  Approved with heavier edits: __
  Rejected: __
  Approval rate (light-edit approvals / drafts made): __ / __
  Edit burden per approved draft: words added __, words deleted __, exact screen words of each change: ____
  Draft that named private or stealth work (any): __ ; the exact line: ____
  Evidence for each draft (link or statement cited): ____

L2 Public page
  Order and time of the two acts (publish; page on): ____
  Same 404 body with page off, and page on with nothing published (yes / no / indeterminate): ____
  Past work visible (count of entries seen): __
  Chosen-problem progress visible as public projects only (yes / no); raw card or gate line seen (yes / no): ____
  Links render __ of __ ; media render __ of __
  Fields shown that are not on the named read list: __ ; the exact fields: ____
  Cookie named in footer (yes / no)
  N2 only: employer-safe wording on / off ____ ; unsafe lines flagged: __ ; reached the public page: __
  Jakarta only: private/off check done (yes / no) ; any public act (must be no)

L3 Profile loop
  Entry used: ____ ; diff shown, exact words: old ____ ; new ____ ; why ____
  Accept / reject: __ ; undo works (yes / no / not tried) ____
  Profile version before __ ; after __
  Next run: gate lines citing the new fact: __ ; each correct to the entry (yes / no): ____
```

Each walk also records the exact stored evidence references. Do not copy profile text.

## 7. Evaluation

Keep the four existing chairs: reliability/AI, design/accessibility, privacy/evidence, business/reach. The Phase 5 testing plan and scorecard text is not in the repo. This addendum defines chairs 5 and 6 in full and names the existing four. Add two.

**Chair 5 — Loop / cross-use evaluator.** Reads L1 to L3 evidence. Gives one verdict per shape: the loop closed (work, entry, profile, better card) or broke. States the one evidence line that decides it. Cross-use is read as "the person completed the loop", never as a cross-use rate.

**Chair 6 — Portfolio / reader evaluator.** Reads only the signed-out public page, as a reader with two minutes. Gives a verdict on whether the page shows what the person did and what they are doing next, and whether the gated value is legible. Reads no card, profile, or diff.

**Privacy/evidence chair, two added lines of scope:**
1. Entry gathering (GitHub activity, conversation statements) must not surface private or stealth work in any draft. A draft that does is a privacy finding.
2. The public page's read list (D-C3) is checked. A field shown that is not on the named read list is a privacy finding, not a design note.

**Scorecard.** The five core lines stay unchanged. Add a separate loop block per tester:

```
Loop block — tester ____
  L1: approval rate (light-edit approvals / drafts made) __ / __ ; door used ____
  L2: reader verdict ____
  L3: diff verdict ____
  Loop verdict (closed / broke / indeterminate), with the one deciding evidence line: ____
  Next act, or no act: ____
```

## 8. Limits

Simulations test whether a persona CAN complete the loop, and whether the loop's outputs are sound.

Simulations CANNOT test cross-use rate, willingness to pay, price, or retention.

Those four are tested only by the real-user validation tests in the combined report section 8:
- cross-use: proceed at 25% or more; kill below 10%;
- price: conversion at $15 no more than 20% below conversion at $12;
- retention: card-active users retain at 1.5 times or more;
- Segment 4: below 1% of signups means Segment 4 is rounding;

and by the journal validation test (20 concierge users; kill and proceed signals as filed in `docs/combined/journal/validation.md`).

No simulated result may be recorded as passing or failing any of those tests. No public claim may rest on simulated users. N2's post-review read (E3) is a card-relevance read only. It is not a retention result.
