# Home page design v1 — signed-out page (Phase 5 design pass, Q2)

Status: DESIGN FOR OWNER RULING. Not built. The copy below needs owner approval (registry O5, O6, O8) before any build.
Date: 18 November 2026. Pinned head `4d8e5f7c19cb043f6b50497fe19f3c78319378e3`.
Companion: `docs/architecture-redesign-v1.md` §0 (rulings), §9 (registry).

## 0. Rulings this page rests on
- Brand: **My Own Making**. Headline: **Your Kind of Problem.** (owner, 15 Nov 2026 split ruling). This supersedes the "Your Kind of Change" site label in `DESIGN.md` §5 for this page.
- The page is a living advertisement. Sign-in is an action on the page, not the page (owner, 18 Nov 2026).
- A public home page is not a public launch. No payment flow. No claim the page cannot prove. `AGENTS.md` §2 gate stands for payments and launch.

## 1. What is there today (verified in `public/index.html`)
A signed-out visitor sees the label "Your Kind of Change", the heading "Your problem sets", and a "Sign in with email" panel (lines 17–25). Nothing says what the product does. There is no example, no price or beta state, and no privacy line.

## 2. The visitor this page serves
**A curious visitor with no account, on a phone, who gives the page 30 seconds.** Every decision below is checked against that person. They must learn what the product does, see one real-looking result, and know the state and the privacy position before they scroll twice.

## 3. Section order and exact copy

Copy is Plain English (ASD-STE100): short sentences, one idea each, common words. Draft; the owner approves the final words.

**S1. Header**
- Small label: `My Own Making`
- Headline (h1): `Your Kind of Problem.`
- One plain sentence: `My Own Making finds real problems in this week's news and helps you choose one that fits you.`
- Primary action button: `Sign in` (opens the sign-in panel in S9 on the same page). Secondary text link: `See an example` (jumps to S3).

**S2. How it works (three short steps)**
1. `Tell us about you.` `Add your skills, tools, and limits. You stay in control of this profile.`
2. `Get your set.` `We search public news for this week. We shape each result into a problem card with a direction and a deliverable.`
3. `You choose.` `Pick one of three options, pick none, or write your own.`

**S3. Example card (rotating sample, see §4)**
A label above the card, always shown: `Sample. Not a real person's set.`
The card follows the fixed card anatomy of `DESIGN.md` §4, reduced to the parts that meet the standing bar:
- **Problem** (names who is blocked and by what).
- **Direction** (a practical approach, one or two sentences).
- **Deliverable** (what the user would make).
- **Three options** in set roles: `Strong`, `Unusual`, `Wild`, each with its difference label.
- Two quiet lines after the options: `None of these` and `Write my own`.
- **Sources**: up to three, each with title, publisher, date, and a plain-word type label: `News article`, `Government report`, `Research paper`, `Company page`, `Public data`, or `Community post`.

A draft sample card, for shape only. Its sources are **slots**, filled at build with real public sources the owner approves. No slot is filled with a source I have not verified.
> **Problem:** Small clinics in rural districts cannot match repeat patient forms across paper and phone records, so staff re-enter the same facts and patients wait longer.
> **Direction:** Start with the three forms staff copy most often. Find which fields repeat. Then test one shared checklist for a week.
> **Deliverable:** A one-page shared intake checklist and a short guide for front-desk staff.
> **Options:** *Strong (fastest):* a printed one-page checklist trial in one clinic. *Unusual (most novel):* a patient-held card that carries the repeat facts. *Wild (may be imperfect):* a voice note intake line that staff turn into a form.
> **Sources:** `[SOURCE SLOT 1: News article]` `[SOURCE SLOT 2: Government report]`

Rule: the sample card in the shipped page may name sources only when the owner has opened each link and approved it (§4).

**S4. Mission line (My Own Making form; ruled wording carried)**
`My Own Making helps you work out how you can change things: your habits, your work, your community, or even the world. AI searches and shapes. You keep the direction, the choice, and the ownership, so you can see the difference you can make.`

**S5. Privacy line**
`Your profile, your sets, and your picks are private. Search never receives your profile text. Your public page stays off until you turn it on.`
(Each clause is a stated product rule: `AGENTS.md` §4.2; `src/server.js:1040` check; `DESIGN.md` §9 "Show my public page" starts off.)

**S6. Current state, in honest words**
`This is a private beta. The price we plan is $15 a month, or $12 a month for founding testers in year one. We take no payment now.`
(Registry O8: the owner may choose to show only `This is a private beta. We take no payment now.`)

**S7. Action**
`Sign in` button. If the owner chooses invite access (registry O6): `Ask for access` as a plain email link with the purpose stated: `We use your email only to reply about beta access.`

**S8. Footer**
`Data and privacy` link (existing page `public/data-and-privacy.html`). No other links.

**S9. Sign-in panel (action on the page)**
Opens inline below S7. It holds the existing Clerk sign-in (`#clerk-sign-in`). The page is readable before and after it opens.

## 4. "Living" — the mechanism

"Living" means the example **changes on a schedule the owner controls and every state of it can be checked**. It is not decoration.

1. **Sample sets.** The page draws its example from a small set of owner-approved sample sets, at least 3 and at most 8. Each is a static record in the repo (for example `public/samples/*.json`). No database table. No per-request AI call.
2. **Record fields:** `id`, `approvedBy`, `approvedOn` (date), `profileLabel` (a one-line fictional persona label such as "A fictional clinic coordinator"), `card` (problem, direction, deliverable, three options), `sources[]` (title, publisher, date, URL, plain-word type).
3. **Public sources only.** Every source is a public web page. The owner opens each link before approval. A record with an unreachable link is skipped at render.
4. **Labelled.** The word `Sample` is on the card, in text (not colour alone). No sample may present itself as a real user's set. The persona label says "fictional".
5. **Rotation.** The server chooses one sample per UTC day: `index = day number mod count`. The choice is made on the server in the page HTML, so it works with no script and costs nothing per request. There is no carousel and no control (`DESIGN.md` §7). The visitor sees one card.
6. **Freshness rule.** A sample older than 60 days after `approvedOn` drops out of the rotation. If fewer than 3 samples are fresh, the page shows the freshest one only and records a plain line in the server log. The owner reapproves or replaces samples monthly.
7. **How samples are made.** Preferred: run the real pipeline (after the build) for a fictional profile on a dedicated sample account (registry X2), then the owner approves the cards. This also exercises the product end to end. Fallback: owner and Claude Code write a card by hand from real public sources. Either way, a human approval is the gate.
8. **No private data.** A sample comes from a fictional profile and public sources. The page reads no user table. A test (see §6) asserts the page's data source is the sample files only.

## 5. Signed-in users do not regress

- A signed-in user who opens the home address reaches their sets in **one step: none**. The home sections hide and the app view shows with no click.
- Implementation note for the build (not a design choice): the page decides after the sign-in library reports state. To avoid a flash of the ad for signed-in users, S1 to S8 stay hidden until that state is known, and the `<noscript>` and slow-load path shows the ad. Acceptance below sets a limit on the wait.
- The signed-in navigation, sets, and all views are unchanged.

## 6. Acceptance criteria

Each names the user it serves. "Visitor" is the curious signed-out visitor on a phone with 30 seconds.

1. **Visitor.** At 375 px width the first screen (no scroll) shows the headline, the one-sentence description, and the `Sign in` button. A reader can state what the product does after reading only that screen.
2. **Visitor.** In 30 seconds of scrolling the visitor can reach S3 (example), S5 (privacy), and S6 (state). The page has no horizontal scroll and no body text under 16 px (`DESIGN.md` §8 check 1).
3. **Visitor.** The example card shows problem, direction, deliverable, three options with Strong, Unusual, Wild roles, and at least one source with a plain-word type label. The word `Sample` is visible in text.
4. **Visitor.** There is no login wall: all sections S1 to S8 are readable with no account. No modal, banner, or pop-up appears (`DESIGN.md` §8 check 5: count of interruptions is zero).
5. **Visitor.** The page makes no claim it cannot prove: no user counts, no testimonials, no "trusted by", no speed or accuracy numbers. The only numbers are the plan's price and the "no payment now" statement. A checklist review of every sentence against the product's real behaviour is recorded.
6. **Visitor.** No email is collected on the page without a stated purpose next to the field. If the owner rules invite access, the purpose line in S7 is present.
7. **Constrained user (Jakarta shape: employed, stealth, phone only, no-code tools).** The page makes no demand that user cannot meet: no download, no app install, no desktop-only control. The example's tools are everyday ones (paper, phone calls, messages).
8. **Serial founder (Apia shape) and the owner as Founder User, signed in.** Opening the home address shows their sets with zero extra clicks and in no more than 1.5 seconds after sign-in state resolves on a normal home connection (`DESIGN.md` P10).
9. **Owner as Founder User.** Replacing a sample requires editing one file and one approval date. No code change.
10. **Owner as Founder User.** A sample whose approval date is more than 60 days old does not appear. Proven by a test with a fixed clock.
11. **All.** The page's only data source is the sample files and static copy. A test fails the build if the page reads a user, profile, set, or pick table.
12. **Keyboard and contrast.** `DESIGN.md` §8 checks 3 and 4 pass on the page: tab order reaches the sign-in action first, focus is visible, WCAG 2.2 AA contrast.

## 7. What the page must never do
- No login wall before content.
- No claim the product cannot prove (user counts, ratings, accuracy figures, "the best", launch dates).
- No dark pattern: no countdown, no scarcity line, no pre-ticked box, no confirm-shaming, no hidden way to leave.
- No email capture without a stated purpose beside the field.
- No payment field, no price shown as a charge, no "buy" wording.
- No sample that looks like a real person's set, and no private user data on the page.
- No carousel, animated background, autoplay, or pop-up (`DESIGN.md` §7).

## 8. Pre-ship design checks (`DESIGN.md` §8) applied to this page

| Check | Applied to the home page |
|---|---|
| 1 Readability pass | Read S1 to S8 at 375 px on a phone-width screen; no horizontal scroll; body text 16 px or larger. |
| 2 Plain English pass | Check each sentence of S1 to S7 against `docs/04-srs.md` NFR-05: short, one idea, terms defined at first use ("set" and "card" are defined by the example). |
| 3 Keyboard pass | Reach the sign-in action, open the panel, reach the example, and leave, by keyboard alone. The rate, reorder, Not me, and deep-dive actions of the original check do not exist on this page; the check records them as not applicable. |
| 4 Contrast and focus pass | WCAG 2.2 AA on every colour pair; focus visible on the button and links; both Day and Night appearance. |
| 5 Calm pass | Count interruptions in a full visit: modals, banners, badges. Must be zero. The sign-in panel opens only when the visitor asks. |
| 6 Exploration pass | Not applicable: the page holds no problems to link between. Recorded as not applicable, not as passed. |

Per `DESIGN.md` §8: a change that fails a check does not ship with a note.

## 9. Existing behaviour that must not break
- Signed-in users: all views and routes (`/vision/@handle` public pages, share views, the app navigation).
- Public profile pages remain opt-in and separate from this page.
- Day, Night, and System appearance (`ykc-appearance` setting) apply to the home page.
- The Clerk sign-in flow, the data and privacy page, and the security headers on all responses (`AGENTS.md` §4.5).

## 10. Simplicity note
No new table, service, dependency, or route beyond serving the page at the home address. Samples are static files. Rotation is one modulo on the server. The owner-controlled parts are the copy and the sample files only.
