# Your Kind of Change — Phase 4 Amendment v2

Date: 13 Nov 2026
Lane: Phase 4 side chat (this conversation).
Status: D1 to D4 are RULED by the owner (see Section 1). D5 and D6 are RULED by the owner on 13 Nov 2026, 16:33 CST ("I agree with these recommendations"), in the form assessed in Sections 2 to 4. No build is authorised by this amendment; the rulings set design-pass scope.

Cost note for Section 3 (owner question, 13 Nov 2026): one website review on Mistral Small 4 is estimated at about US $0.005 in a typical case, under US $0.01 in the capped heavy case, and under US $0.02 even with a second model pass. Rates: Small 4 at $0.15 per million input tokens and $0.60 per million output tokens, from Mistral's pricing page as read on 11 Nov 2026. A review uses no search tool, so no per-search fee applies; the fetch itself runs on the existing host at no added cost in practice. Budget figure for the design pass: 1 cent per review, with per-page token truncation as the hard bound.
Style: Plain English on the ASD-STE100 model. Short sentences. One idea per sentence.

---

## 1. Rulings recorded

Owner message, 13 Nov 2026, 16:25 CST: "I agree with the recommendations for D1 to D4."

- D1, Reach line on the card — RULED, as recommended on the Phase 4 page.
- D2, Gated default presentation — RULED, as recommended on the page, in the narrowed form from Amendment v1: a triage mode, not a new home page.
- D3, Side-project builder as a modifier, not a persona — RULED, as recommended on the page.
- D4, Simulation expansion to eight walks (five core personas, P6, P7, and the employed modifier) — RULED, as recommended on the page and worked in Amendment v1.

Effect: the Phase 4 plan Step 1 (Rulings) is now closed for D1 to D4. Design-pass scope for Clusters 1, 2, 3, and 6 from Amendment v1 is unlocked when the owner calls Step 2. No build prompt is authorised by this section alone.

## 2. Proposal A — Project improvement from stated project insights

### 2.1 What the owner proposed

An additional feature. The system uses what the user states about their project to help the user improve that project. The feature serves a solo project. The feature also serves a project with a group or with cofounders, in the sense of Section 2.4.

### 2.2 What the feature means

A project in the product today holds: a title, a stage, a description of at most 1000 characters, tags, tools with the user's levels, one website link, and one video link. A platform project also holds its origin: the kept idea it came from, with that idea's problem, options, and sources.

The improvement feature reads only that stated data. It returns a short list of insights. Each insight names the stated fact it rests on. Kinds of insight:

1. Gap insights. A field that the stage needs is empty. Example: the stage is Production and no website link stands. Example: a tool at Expert level is named in the profile and is not named in the project.
2. Conflict insights. Two stated facts do not fit. Example: the description claims a launched product and the stage is Ideation. Example: a tool at Want to learn level carries a core role in the description.
3. Next-step insights. One small act that would raise the project one clear level. Each next step holds a done state, in the same form as a first move.
4. Give-back insights. A project fact that should be proposed to the profile, as a profile proposal. Amendment note: Part 3 already built two give-back paths (description finds as proposals, and a profile-line proposal when a project reaches Production). This feature must use those paths. It must not build a second proposal system.

Rules: an insight is a proposal. The user accepts, edits, or rejects it. No insight ever edits a project or a profile in silence. Each insight can be traced to a stated fact in one look. No insight may rest on a fact the user did not state.

### 2.3 Group and cofounder projects — an honest bound

The product today has one owner per project. No shared project access exists. No cofounder account can open the same project.

Within this feature, a group project means: one user states the project, and the statement names collaborators, roles, or a team. Insights can then address team facts as stated. Example: the description names a cofounder for design and no holder for the build tools. That is a gap insight on stated facts.

Shared access for cofounders is a different feature. That feature is a teams feature. A teams feature was parked in earlier phases and stays parked. This proposal does not revive it. If the owner wants shared access, it needs its own ruling, its own design pass, and its own shortlist slot.

### 2.4 Class and kind

Loop class: Serves. The feature acts on the Project step of the loop. It also feeds the Learn step, through the existing give-back paths. A user who gets a useful insight has a reason to update the project. An update makes the next insight round better. That cycle is a return reason that the core loop does not hold today.
Change kind: Feature. The review act, the insight list, and the accept flow form a new workflow. This feature counts against the ten-item shortlist cap. It needs a slot ruling in the Phase 4 plan.
Order: after the card quality gates and after Cluster 2 (feasible shapes). An insight is only as good as the project data under it. Tools and shape work in Part 3 and Cluster 2 set that data.

## 3. Proposal B — Agentic exploration of the project website

### 3.1 The owner's question

The owner asked if an agentic exploration of the project website can be done as well.

### 3.2 Answer

Yes. It can be done. It can be done in a bounded form. The bounds are the feature.

### 3.3 What the bounded form is

1. The user presses one act on a project: Review my site. No review runs on a schedule. No review runs in silence.
2. The act reads only the URL the user stored on that project. The act reads public pages on that one site only. The act reads at most five pages: the home page, and up to four pages that the home page links to in its main navigation.
3. The act never logs in. The act never sends a form. The act never reads a page that needs an account.
4. The act returns findings, not edits. Each finding cites the page it came from and the date of the read. Finding kinds: what the site claims in public; a claim on the site that does not match the stated project; a basic element that is absent, such as a contact path, an audience line, or a demo link where the project states a demo exists.
5. The read is a dated snapshot. The result states its date in plain words. A later change to the site does not update the result. A new read is a new user act.
6. Page text is data, never instruction. A page may hold text that tries to direct an agent. The review treats all page text as content to assess, never as a command to follow. This rule is a hard rule, in the same class as the rule that profile text never enters search queries.
7. Failure is indeterminate, not a defect. A site that blocks the reader, or a site built so that only scripts can read it, gives a plain result: the site could not be read. No finding is made from a failed read.

### 3.4 Costs and risks, stated plain

- Model and fetch cost: one bounded review per user act. A per-user cap on reviews per month is needed, in line with the run cap form. A number is for the design pass.
- Freshness: a snapshot can go stale. The date rule in item 5 carries this risk openly.
- Accuracy: a finding is a claim about a public page at a date. The citation rule lets the user check each finding in one click. A finding the user cannot check must not be shown.
- Fit: the review serves a project that has a public site. A project with no site gets Form A only (Section 2). That split is honest and is stated on the project page.

### 3.5 Class and kind

Loop class: Independent layer on Proposal A. The loop works without it. Proposal A works without it.
Change kind: Feature, as a second layer of the same slot as Proposal A, not a second slot. The design pass must rule this split.
Order: after Proposal A proves useful on stated data. A website review on top of a stated-insight feature that users ignore is waste.

## 4. Proposal C — More links, bounded; one photo per profile and per project

### 4.1 Current state, verified in the Part 3 design record

- A public profile holds one main website link. No photo field exists.
- A project holds one website link and one video link. No photo field exists.
Both parts of this proposal are therefore real gaps, not changes to an existing multi-link or photo store.

### 4.2 Links — recommendation

- Cap: at most 5 links per profile, and at most 5 links per project.
- The profile's main website stays as the first, primary link. The other links are general links. Each general link holds a label of at most 30 characters and a URL.
- The project's website link and video link keep their roles and count inside the cap of 5. A YouTube link inside the cap keeps the embed rule. A second video link shows as a link only, as ruled in Part 3.
- A bad link value is refused with a plain message, as in Part 3.
- Public display follows the parent switch. Links on a private profile or a private project never show in public. The privacy proof from Part 3 must be re-run with the new fields in its scope.

Why 5: five links hold a site, a demo, a store or repo, a social page, and one more, for the personas in the Phase 4 set. A higher cap turns a profile into a link list and harms the low-load rule for P4. The cap is one stored bound. It can be raised later by one small change, with no data loss.

### 4.3 Photos — recommendation

- One profile photo per profile. One main photo per project.
- Forms accepted: JPG, PNG, or WebP. Size cap: 5 MB per photo. A larger file is refused with a plain message that names the cap.
- Each photo holds an alt text field. The field may be empty at save. The public page asks for alt text when a photo is set and the alt text is empty. This rule carries the accessibility posture into the feature at low cost.
- Display: the profile photo shows on the Vision page when the public switch is on, and in the private profile area at all times. The project photo shows on the project card and on My Projects. A public project shows its photo in public. A private project never shows its photo in public.
- A photo can be replaced or removed by its owner at any time. A removed photo is removed from display at once. Storage deletion follows the account-deletion rule already in the product record.
- No face search, no tagging of people, and no generated images form part of this proposal.

### 4.4 Class and kind

Loop class: Supports. The Vision page is the return and sharing surface. A page with no photo and one link reads as unfinished, and that state weakens the return reason the page exists to give.
Change kind: Refinement. Both parts change fields on existing forms and existing pages. No new workflow is added. Under the refinement rule, this proposal does not need a shortlist slot. It still needs the privacy proof re-run before it can be called done.

## 5. What these proposals do to the Phase 4 plan

1. Step 1 (Rulings) is closed for D1 to D4. Proposal A, with Proposal B as its second layer, enters the ruling set for the design-pass scope. Proposal C enters as a refinement and needs only the bounds in Sections 4.2 and 4.3 to be ruled.
2. Step 2 (Design pass) gains one section if Proposal A is ruled in: project improvement, in two layers, with the teams bound stated in the pass in the words of Section 2.3.
3. Step 3 (Real talks) gains two talk questions: does an insight list on your own project read as help or as noise; and would you press Review my site on your own project, and what would you need to see before you trusted its findings.
4. Step 4 (Build order) gains, in dependency order: Proposal C with the Part 3 surfaces it touches, when the design pass schedules it as a refinement; Proposal A after gates and shapes; Proposal B only after Proposal A has a passed acceptance.
5. The launch gate stands unchanged.
