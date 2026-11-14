# Your Kind of Change — Phase 4, Round 2: Browser Evaluator Reviews v1

Date: 2026-11-14 (00:49–00:54 CST). Live app: founder-problem-discovery.replit.app, shared test account holding the owner's restored real profile (version 51).

Scope and limits. Three read-only reviews: accessibility specialist, product designer, web developer. No Run was pressed. No rating, pick, or delete control was activated. The one authorised probe was a throwaway tool named "Probe", added and removed in the web developer review; the tools list was verified back to Figma — Understands only. The account state was confirmed unchanged at the end (profile version 51, settings unchanged, newest set still the November 13 set, Backlog 6). Evaluators do not vote on demand. They can fail a standard even when user walks are positive.

A note on words. Each short sentence gives one fact. Longer notes follow the findings where a finding needs care.

---

## Review 1 — Accessibility specialist

Standard: WCAG 2.2 AA, judged by task success. Priority order follows the owner's weighting: audio and visual accommodations first, then the mechanics those accommodations depend on.

What passed, observed on the live surfaces:

- Every view has a main landmark and a "Main navigation" landmark.
- Heading order on the set view is clean: h1 → h2 → h3 → card titles → h4, with no skipped levels.
- Form fields are labelled: profile fields, search, cadence, and profile share all carry text labels.
- Tab order follows the visual order through nav, set controls, and card controls.
- The focus indicator is a thick dark-red outline. It is clearly visible at every stop reached.
- Rating controls are numbered buttons 1–5, not star icons. Each is about 50 × 50 px, well above the 24 × 24 px minimum.
- Body text and primary buttons are visibly high contrast (dark text on pale ground; white text on dark green buttons).
- There are no images on the inspected surfaces, so there are no alt-text failures to find.
- A pressed rating shows both a visual fill and a pressed state in the DOM.

Findings:

- **A1 (Major) — Status messages are visual only.** The "Tool added." and "Tool removed." banners are plain text. They have no status role and no live region. A screen-reader user who is not at the top of the page will miss them. WCAG 4.1.3 Status Messages.
- **A2 (Major) — Some nav buttons do nothing on the first click.** All Ideas, Interest Gauge, and Profile each needed a second click on the first attempt. Backlog, Graph, My Projects, and Run settings worked on the first click. A control that silently does nothing on first activation is an operability failure. No single WCAG criterion names a mouse click that does nothing; in effect it undermines 2.1.1 and 4.1.2.
- **A3 (Minor) — The Interests list runs together as one string.** "Data and AI toolingCreative practiceNonprofitsPublic services" appears as one unbroken string in the profile view and in the Interests field. The four interests cannot be told apart. WCAG 1.3.1.
- **A4 (Minor) — The h1 is the same on every view.** The h1 reads "Your problem sets" on All Ideas, Backlog, Graph, Gauge, Projects, and Settings. The real view title is an h2. A screen-reader user who lands on Backlog hears the wrong page title. WCAG 2.4.6.
- **A5 (Minor) — There is no skip link.** The first tab stop is "Edit profile". A keyboard user must tab through the whole nav on every view. WCAG 2.4.1.
- **A6 (Minor) — Option radio circles are about 20 px across.** This is under the 24 px minimum. The label text next to each circle may widen the clickable area, but testing that needs a pick, which was not permitted. WCAG 2.5.8.
- **A7 (Minor) — Purpose checkboxes sit far below their labels.** In the "What are your projects for?" group, each checkbox sits a full row beneath its label text. Label and control read as separate items. WCAG 1.3.1 / 3.3.2.
- **A8 (Minor, unmeasured) — Muted text contrast could not be measured.** Header and set-meta text is visibly lighter but readable at desktop size. No measurement tool was available, so this is an observation, not a pass or a fail. WCAG 1.4.3.

Not tested, stated plainly:

- No real screen-reader pass was possible. No screen reader exists in this environment. Heading, label, and landmark judgements come from the DOM and the rendered page only.
- Exact contrast ratios were not measured. No tool was available.
- 200% zoom reflow is UNVERIFIED, not passed. The browser zoom shortcut did not change the view at all in this environment (the layout stayed identical at a fixed 1920 × 1000). The layout is one centred column about 730 px wide, which suggests low reflow risk, but that is inference, not a test result. WCAG 1.4.4 / 1.4.10 remain open.

---

## Review 2 — Product designer

Scope: the same surfaces, graded only on what is visible now. Walk evidence (silent runs, generic banners) is marked as carried, not re-graded.

What works:

- The set view hierarchy is good. Set selector and Run/Delete controls sit at the top. The Run check follows. Full cards follow in order.
- A returning user lands on the newest set by default. That is the right choice for continuity.
- The Settings danger section wording is complete. It names every store the act removes.
- The My Projects empty state is good. It says what to do next in plain words.
- The Backlog subtitle ("Problems waiting for a decision.") is clear.

Findings:

- **D1 (Major) — "Tool added." confirms an add that did not happen.** On the first click the confirmation appears and the tool is not in the list. A confirmation that does not match the act breaks trust in every other confirmation on the page. (Verified by probe in Review 3.)
- **D2 (Major) — The Interest Gauge shows no gauge.** The name and the subtitle ("What you say, next to what your choices show.") promise a comparison. The page as first presented shows four collapsed tag lists with counts, and no values, no bars, and no said-versus-shown comparison.
- **D3 (Major) — The Graph page is a list, not a graph.** Its subtitle ("Problems and their stored links.") is accurate for what it is: a searchable list of 19 problems. The name promises a picture the page does not give.
- **D4 (Major) — The profile form is the heaviest surface.** About ten text areas sit in a two-column grid. Each is about four lines tall with its own scrollbar, so most content is clipped inside its field. There is no Cancel control. The only exits are "Save profile" and "Start again". Extraction silence (carried from all 22 walks) forces the whole form to be filled by hand, which is what makes this burden bite.
- **D5 (Minor) — Nav buttons intermittently need a second click.** Same observation as A2.
- **D6 (Minor) — The Run check block uses jargon with no legend.** "Run radar", "Source: selected runs", and a "Last attempt" line with raw drop codes mean nothing to a user without a key.
- **D7 (Minor) — The All Ideas sort heading confuses.** "Not chosen yet" sits above a sort control and does not say what it sorts.
- **D8 (Minor) — The danger button repeats its heading.** The button carries the same words as the section heading. Whether a confirmation step follows could not be checked without pressing it.
- **D9 (Minor) — Tag lists hold near-duplicates.** The Graph filter shows pairs such as "Data Mapping" / "Data-mapping" and "Mental Health" / "Mental-health". One tag in two forms splits every count that uses it.
- **D10 (Minor) — Profile history is one unbounded scroll.** All 51 versions, with full diffs, sit on one screen with no paging.

---

## Review 3 — Web developer

The Add-tool probe (the one authorised probe), step by step:

1. "Probe" was entered at the default level and Add was clicked once. The banner "Tool added." appeared. The tools list still showed only Figma. The form still held "Probe". The confirmation was false.
2. Add was clicked a second time. Probe now appeared in the list. The empty name field then showed the browser's own "Please fill out this field." bubble.
3. Probe's Remove was clicked. The returned view still showed Probe. A fresh read showed "Tool removed." and the list back to Figma only.

So the Add control needs two clicks and confirms on the first. Page state also lags one action behind the returned view: a change is visible only on a fresh read.

Other observations:

- Page loads were clean. About 25 view changes across the three reviews loaded promptly and completely. Nothing was blank or half-rendered.
- There are no images on any inspected surface, so no broken image could be observed.
- Dates, exactly as the UI shows them: set heading "Partial set · 2026-11-13 · version 1"; selector offers 2026-11-13 and 2026-11-09; "Next scheduled run: 2026-11-15." with cadence 1 day and "11 of 30 runs used this month." The next-run line gives a date only, with no time and no time zone.
- Some field values render bold on alternating lines in the profile view and edit form (for example "Python" bold, "R" plain, "SQL" bold). This reads as a small fixed-height field artefact, not a rendering failure.
- The "Portfolio order" button on the empty Projects list was not tested. Whether it acts with zero projects is unknown.

Findings:

- **W1 (Major) — Add confirms on the first click and acts on the second.** See the probe above.
- **W2 (Major) — Returned page state lags one action behind.** Tool and profile changes appear only on a fresh read.
- **W3 (Major) — Nav buttons intermittently need a second click to switch views.** Same observation as A2 and D5.
- **W4 (Minor) — Near-duplicate tags in the Graph filter.** Same observation as D9.
- **W5 (Minor) — The next-run line gives a date with no time or time zone.**
- **W6 (Minor) — The edit form has no Cancel or close control.** Same observation as D4, from the build side.

Not tested, stated plainly:

- Responsive behaviour could not be exercised. The viewport is fixed at 1920 × 1000 and no resize control exists in this environment. Mobile width is untested, not passed.
- The browser console is not accessible through these tools. Console errors are unreported, not absent.

---

## Convergence across the three reviews

One fault class appears in all three reviews, from three different chairs: **the first activation of a control can silently do nothing, and the screen can say an act happened before it did.** It was seen on nav buttons (A2, D5, W3), on the Add control with a false confirmation (A-adjacent, D1, W1), and in page state that lags one action behind (W2). The walks met the same class at larger scale: a Run press that produced no visible state at all in four of fourteen walks. The pattern is one pattern, at two sizes.

The rest of the build, where a user can reach it, is in decent shape: landmarks, labels, heading order, focus visibility, target sizes for ratings, page loads, and the danger section's words all held up. The failures cluster in act feedback (did my act happen, and what happened next) and in names that promise more than the page gives (Gauge, Graph).
