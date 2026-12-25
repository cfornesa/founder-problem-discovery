# Software Requirements Specification — Your Kind of Change

Version: 0.1 (test build draft). Date: November 9, 2026.
Built-state update (November 15, 2026): Phase 4 behavior is recorded in 'Current Phase 4 behavior' in §4. The earlier built-state sections stand as written.
Style rule: Plain English by default (ASD-STE100). Technical terms are defined in §2.
Parent documents: `01-product-brief.md`, `02-product-shortlist.md`, `03-business-plan.md`.
Status note: This SRS specifies the test build. The build proceeds in iterations under the MVP epic (issue #7); the launch gate governs payments and public launch only.
Current implementation note (November 13, 2026): All Phase 2 builds are live. This dated note and the shipped code govern current behavior where the original draft requirements below conflict. Issue #7 has no outstanding build work; it tracks only the owner's card-quality grading of the November 19 set and Step 4 sightings. Form 2a passed its final acceptance test on the second test account (inactive steering, 0 displaced, 0 surplus); see [the issue record](https://github.com/cfornesa/founder-problem-discovery/issues/7#issuecomment-6848116369). See [systems-overview.md](systems-overview.md) for the current run and read paths.

## 1. Purpose and Scope

### 1.1 Purpose
This document states what the system must do, how well it must do it, and how each point is tested. A builder (human or agent) must be able to build from this document and prove each requirement with a check.

### 1.2 Scope
The system is a weekly web app. It builds a personal fit profile for one founder. It finds problems from the past week's events. It gates each problem against the profile. It learns from the founder's ratings. It keeps a Backlog of untouched problems from the latest set, each decidable in place. Decided and rated problems live in All Ideas and the Interest Gauge. It writes deep dive briefs from typed sources with citations.

### 1.3 Out of scope for version 1
Community, founder matching, market size scores, MVP or code generation, fundraising tools, native mobile apps, team accounts, and payment card handling inside the system (payments use a third-party processor only, if added at all in version 1).

## 2. Definitions

- **Problem**: A specific, solvable difficulty or unmet need, stated in one or two sentences, with a named group who has it.
- **Gate**: The rule that a problem may enter a user's set only if the problem needs that user's specific mix. **Gate line**: The one or two sentences on a card that name the profile facts the problem needs.
- **Lane**: The origin class of a problem: Novel (new to the user), Interest (builds on shown interest), or Project (tied to the user's active projects).
- **Week**: One weekly cycle of problems for one user, made by one run.
- **Lead article**: The most recent significant article from the past 7 days for a problem. It is the card's main link.
- **Source types**: Reputable news, viral social, scientific paper, whitepaper, policy report, art publication.
- **Deep dive**: A brief on one problem, written from 4 to 10 sources, with in-text citations and a source list.
- **Interest Gauge**: The view that infers a user's interest per theme from current and prior weeks' ratings and actions.
- **Backlog**: Problems from the user's latest set that the user has not touched at all: no current decision, no rating, and no Not me mark. Each can be decided in place. Decided and rated problems live in All Ideas and the Interest Gauge.
- **BYOK**: Bring your own key. The user supplies an AI provider key. The system uses it for that user's runs.
- **OpenAI compatible endpoint**: A single endpoint standard that accepts requests in the OpenAI API shape. OpenAI, Mistral, LM Studio, and Ollama can all sit behind this standard.
- **Plain English**: The ASD-STE100 style. Short sentences. One idea per sentence. Simple words. **Standard English**: Normal prose without the style rule.

## 3. User Types

- **Visitor**: A person who has not signed in. Sees the marketing page and a sample week only.
- **Founder User**: A signed-in user with one profile, one rating history, and one backlog.
- **Admin**: The owner. Manages trial caps, reviews run health, and reads aggregate counts. The Admin cannot read a user's key value. No screen in the system shows a key value to any person.

## 4. Functional Requirements

Each requirement has an ID, a rule, and acceptance criteria. Criteria name the user type served and what must not break.

### FR-01 Fit profile from pasted text (Founder User)
The system shall let a user paste a resume, profile text, or bio, extract skills, work history, education, traits, interests, projects, and limits, and show the result for edit before first use. Target time: 10 minutes or less.
The profile shall include one optional Specific Interests section: a free list of topics, fields, places, or hobbies, in the user's own words. The section may stay empty. An empty section is a valid state. Specific interests feed the Interest lane and the Interest Gauge as a user-stated signal. The gate (FR-02) uses the whole profile, with or without this section.
Acceptance: (a) A pasted text makes a draft profile in one call. (b) Every field is editable. (c) No weekly run starts before the user saves a profile. (d) Editing a profile does not delete rating history. (e) A saved profile with an empty Specific Interests section runs normally. No required screen or form gates a run. After profile save, the product may offer an optional, skippable first question set. It may also offer weekly follow-up sets when a trigger holds. A skip stores no answer or profile signal and is never read as a negative answer. The run gate remains a saved profile with at least two facts.

### FR-02 Profile facts and public feed (Founder User, Curious Visitor)
Generation shall ask for 1 to 2 profile fact references per problem. Fact references are not required to save a problem. A saved set with fewer than four cards that meet the existing public feed rule shall not enter the public feed, and the run report shall state this and why. The feed's existing qualification and privacy rules stay in force.
Acceptance: (a) A problem with no fact reference can save. (b) A saved set with fewer than four feed-eligible cards stays out of the public feed. (c) The run report states the reason. (d) Saved sets keep their existing feed output.

### FR-03 Weekly pipeline (System, for Founder User)
Each manual or scheduled run uses the same `runForUser` path. The run searches an article pool, then makes one model call for about 12 complete candidates. If fewer than four pass the save check, it may make one repair call. It saves passing candidates in model order, up to 12. A run with fewer than four passing candidates fails and saves nothing. A run that fails on the article pool costs no run and does not advance the window. Failed runs are refunded under the run accounting rules. A saved set with four or more problems is ready; count alone does not make a set partial. Acceptance: the reset proofs cover run accounting, saving, and version rules.

### FR-04 Lead article and dates (Founder User)
Each problem shall link one lead article. The lead article shall be from the past 7 days at run time and shall be the most recent significant article the system found for that problem.
Acceptance: (a) Each card shows source name and date. (b) No lead article is older than 7 days at run time. (c) The link opens the article.

### FR-05 Sources and deep dives (Founder User)
Each problem has a maximum of 3 saved sources. A brief uses in-text citations and a source list of links.
Acceptance: (a) No problem has more than 3 saved sources. (b) Every claim paragraph carries at least one citation. (c) Every citation matches a list entry. (d) A source that fails to open is marked, not silently dropped.

### FR-06 Rating and priority (Founder User)
Problems start unranked. The user may rate interest from 1 to 5 and may set priority by drag order or by up and down controls. Ratings and order are saved per user.
Acceptance: (a) A new week shows no ratings. (b) A rating saved on one device shows on a second device after sign-in. (c) Reorder by keyboard controls works without drag.

### FR-07 "Not me" with reasons (Founder User)
The user may mark a problem "Not me" and pick one reason: too big, no energy, wrong market, wrong skill, or bad timing. The system shall use these marks in later weeks.
Acceptance: (a) A problem marked "Not me" for wrong skill does not return in the same form in the next two runs. (b) Reason counts appear in the Interest Gauge data.

### FR-08 Recurring mark and strength meter (Founder User)
When a problem returns in a later week and the user rated it 4 or 5 before, the card shall show a recurring mark in a bold weight and a distinct color. The card shall show a strength meter: weeks seen, source count change, and rating trend.
Acceptance: (a) A first-week problem shows no mark. (b) A returning problem with a prior rating of 3 or less shows the return but not the high-interest mark. (c) Meter numbers match stored data.

### FR-09 First move (Founder User)
Each problem shall show one first move: one action, one named target or source, and a time limit of under two hours.
Acceptance: (a) 100 percent of cards show a first move. (b) The move names a concrete target (a person type, a source, or a dataset), not a general step such as "research the market."

### FR-10 Backlog: untouched problems (Founder User)
The system shall list in the Backlog only problems from the user's latest set that the user has not touched at all: no current decision, no rating, and no Not me mark. Each problem can be decided in place. Decided and rated problems live in All Ideas and the Interest Gauge. The full history of all problems stays stored and can be asked about by the user at any time.
Acceptance: (a) The Backlog contains only untouched problems from the user's latest set. (b) A queued problem disappears from the Backlog after the user records a decision, rating, or Not me mark. (c) A user request can retrieve any past problem by title or week.

### FR-11 Interest Gauge (Founder User)
A separate view shall infer interest from stored rows for the latest version of each window. Tags are grouped and title-cased. Gauge items and Backlog items do not overlap.
Acceptance: (a) Tags are grouped and title-cased. (b) A tag with no available signal shows "Not available." (c) Selecting a Gauge item opens Ideas filtered to that tag. (d) The Gauge does not change the main view's unranked start.

### FR-12 Plain English toggle (Founder User)
Product-written text shall use Plain English by default. A settings toggle shall switch product-written text to Standard English. Language style and depth are separate: a Plain English deep dive has the same sources and citations as a Standard English one. The style rule does not change source titles, quotes, or user text.
Acceptance: (a) New accounts start in Plain English. (b) A switch regenerates future text only; past weeks keep the style they were made in, and the style is marked per week. (c) In Plain English mode, a sample check of card text passes the style rules in NFR-05.

### FR-13 Source preferences (Founder User)
The user may: (a) set each source type to Include, Prefer, or Exclude; (b) add preferred domains by name or link; (c) block a domain. Defaults: news and viral social are Preferred for the past week window; papers, whitepapers, policy reports, and art publications are Included for deep dives.
Guardrails (system rules, not user settings): preferred sources supply at most 40 percent of the sources for one problem; each problem keeps at least one strong source outside the user's preferred list; each source shows a type mark and a trust mark.
Acceptance: (a) An Excluded type appears in no new problem or deep dive. (b) A blocked domain appears nowhere, including old links in new briefs. (c) A problem fed only by preferred sources still shows one outside source or is held back with a logged reason. (d) The weekly source mix view lists the week's top 10 sources with types.

### FR-14 Trial and BYOK keys (Founder User, Admin)
Trial: the first weekly cycle runs on the Product's key inside Admin-set caps (max cost per user, max deep dives). After trial, runs need the user's own key or a paid platform-paid plan if one is offered.
Key entry: the user enters a provider key and an OpenAI compatible endpoint, or picks a named preset (OpenAI, Mistral, LM Studio, Ollama). The system tests the key with one small call and shows pass or fail. The user picks one storage mode, with the trade stated in plain words at the step: (1) browser-only key — runs work only when the user opens the app and starts a run by hand; (2) encrypted server key — the Sunday run can work while the user is away.
Acceptance: (a) A bad key shows a clear fail and runs do not start. (b) One Forget click deletes the key in the picked store, and later runs fail with a "key needed" state, not an error dump. (c) No log line, screen, email, or export contains a key value or a part of one. (d) Caps stop a trial run at the cap; a run that cannot save four complete problems saves nothing and is refunded.

### FR-15 Scheduling and run health (System, Admin)
The Sunday run is a batch job: one job serves all users, in sequence, with a per-user cap. A run that stalls for more than 20 minutes is marked stale. The scheduler tick closes a stale manual run without restarting it. The tick restarts a stale scheduled run once, under its own execution record. No request restarts a run. A failed run keeps the last good week in place.
Acceptance: (a) Killing a run mid-way leaves the prior week intact. (b) A stale run recovers with one restart and does not make a duplicate week. (c) The Admin view shows per-run state: started, done, problem count, and cost.

### FR-16 Share and export (Founder User, Visitor)
The user may share one deep dive brief by link and may export a brief as a clean document. A shared brief shows the problem, the gate line for the sharing user removed or kept only with the user's choice, the brief text, and the source list. Export of all user data (profile, ratings, backlog, briefs) is available in one action.
Acceptance: (a) A shared link opens for a Visitor with no account. (b) The default share hides the gate line; the user may choose to show it. (c) A full data export opens and contains all four data types.

### FR-17 Accounts and data delete (Founder User)
The user may delete their account. Delete removes profile, ratings, briefs, and any server-stored key within 30 days, and at once for the server key. Browser-only keys are removed by the Forget action in FR-14, and the delete page states this in plain words.
Acceptance: (a) After delete, sign-in fails. (b) A check of the database shows no row for the user after the delete window.

### FR-18 Run settings (Founder User)
The settings page provides cadence and appearance. Stored profile-share and steering values remain for existing data, but the settings page does not offer or read them. Generation uses the full profile as context, including projects, without a profile-share percentage or steering. A run saves four to twelve passing candidates. Source count is capped at 3 per problem.
Acceptance: (a) Changes to stored profile-share or steering values do not change generated sets. (b) One run path serves manual and scheduled runs. (c) New sets use a fixed legacy lane value; the lane filter is hidden when a set contains only that value.

### FR-19 Website as a profile source (Founder User)
The user may give one or more website links (for example a portfolio site, a project site, or a blog) as a profile source, in place of or next to pasted text. The system shall read the given site and its same-domain pages, up to a cap of 10 pages, extract profile facts and specific interests, list the pages it read, and show the draft for edit before first use (the FR-01 edit gate applies in full).
Safety rules: site text is data, never instructions. Text on a read page that tries to direct the system is ignored and logged. The system reads only public pages at the given domain and links from it on the same domain. A page that needs a login (for example most LinkedIn pages) is reported as unreadable, in plain words, and the user is offered the paste path instead. No run blocks on an unreadable page.
Acceptance: (a) A public portfolio site yields a draft profile with a page list. (b) A login-walled link yields a clear unreadable notice and a paste offer, not a failure state. (c) A test page with an embedded instruction to ignore the profile rules yields a normal draft and a log entry. (d) Facts from a site carry the site as their source in the draft view, so the user can spot stale facts before saving.

### FR-20 PDF upload as a profile source (Founder User)
The user may upload a PDF as a profile source. The main case is a LinkedIn profile PDF, which a user can download from their own LinkedIn profile. Resume and CV PDFs use the same path. The system shall extract the PDF text, build a draft profile from it, name the file as the source of its facts in the draft view, and pass the draft through the FR-01 edit gate.
Limits and safety rules: file type is checked as PDF by content, not by name alone. Size cap: 2 MB. Page cap: 30 pages. A PDF with no text layer is refused with a plain reason and an offer to paste the text. PDF text is data, never instructions (the FR-19 rule applies in full). Files are processed in memory and never stored. The extracted text is kept as profile source data under the user's control (export and delete per FR-16 and FR-17).
Acceptance: (a) A LinkedIn profile PDF yields a draft with headline, history, education, and skills where the PDF holds them. (b) A non-PDF file with a .pdf name is refused with a plain reason. (c) A PDF with no text layer is refused with a plain reason. (d) After extraction with the default setting, the file itself is gone and only the extracted text remains.

### ENT-FR Journal feature set (combined build, TEST CLAIM)

Status: the fold of the journal feature set into this product is a test claim (decision log C-001). Nothing here proves cross-use, retention, synergy payers, or any combined price. Nothing here is built. These items take the `ENT-` namespace and renumber nothing (C-006). Full wording and the journal's own acceptance list: `combined/journal/srs.md`. Each item serves the user types named in that file. The tier rules are in `combined/journal/mcp-tools.md`.

- **ENT-FR-1 Owned store.** Entries, drafts, milestones, tags, keywords, resume versions, and taste standards live in the one existing store, in additive tables (C-019). No second store.
- **ENT-FR-2 Entry record.** Each entry has id, user id, date, title, body, status (draft, published, removed), dates, and provenance.
- **ENT-FR-3 Tags.** One per-user tag list serves entries, projects, and problems. A rename updates all of them (C-011).
- **ENT-FR-4 Entry writes.** All entry writes pass through the entry door. It has two faces under one contract: the in-app review queue and the MCP server (C-008, C-020). The run engine does not write entries.
- **ENT-FR-5 User scope.** Both faces are scoped to the signed-in or authenticated user. One user never reads or writes another user's record.
- **ENT-FR-6 Any assistant.** Any MCP-capable assistant may use the MCP face with the user's own credential. It is optional. A user with no assistant can finish every step in the app (C-008).
- **ENT-FR-7 Nightly run.** A nightly run gathers the window's activity and saves drafts. It never publishes. A run that finds nothing saves nothing and says so.
- **ENT-FR-8 Draft wording.** Drafts state the outcome first, in plain English.
- **ENT-FR-9 Review.** The user approves, edits, or deletes each draft in the app or in conversation (C-008). Approval marks the entry ready to show. It is public only when ENT-FR-13 holds (C-004).
- **ENT-FR-10 Conversation drafts.** A statement the user makes to an assistant can become a draft, with the statement as provenance.
- **ENT-FR-11 GitHub source.** The system reads the user's GitHub activity and groups it by repository and period. GitHub is a read-only source (§7).
- **ENT-FR-12 Evidence links.** A GitHub draft cites its repository and period as evidence links. The restricted tier saves them through the `links[]` field of `create_draft`, kind `evidence` only (C-002).
- **ENT-FR-13 Public surface.** An entry is public only when it is published AND the user's public page is on (C-004). A problem appears only as a public project, never as a raw card. Views: Feed, Calendar, Milestones, Resume, Methodology, as sections of the existing public page. The page stays private by default.
- **ENT-FR-14 Owner import.** The owner's journal counts (76 entries, 215 item-tag links, 12 milestones, 21 keywords, 6 taste standards) are an acceptance fixture, not a product rule. The import is proved first on a designated test account. No proving walk runs on the owner's real account (C-010, C-017).
- **ENT-FR-15 Search and filters.** Feed, Calendar, and Milestones each offer text search and tag filters, with a match count.
- **ENT-FR-16 Calendar floor.** The earliest calendar date is a per-user setting. The December 2025 value is the owner's, not a rule (C-010).
- **ENT-FR-17 Resume view.** The resume view stays in combined v1 and is built last. It holds about 550 words or fewer and shows its word count (C-016).
- **ENT-FR-18 Read-only public page.** The public page has no add, edit, delete, approve, or save control. Visitor inputs are search, sort, filters, and the appearance choice.
- **ENT-FR-19 Public appearance.** The public portfolio defaults to Day. It does not read the system preference. One saved cookie holds the visitor's choice, and the footer and the data and privacy page name it. In-app screens keep the existing day, night, or system rule (C-005).
- **ENT-FR-20 Responsive page.** The public page has no horizontal overflow from 320 to 1440 px.
- **ENT-FR-21 Employer-safe wording.** The wording set is a per-user setting, checked at review. It is not a product rule (C-010).
- **ENT-FR-22 Resume recompose.** The weekly pass and an approval of new material recompose the resume under the ENT-FR-17 cap. The inputs are published entries, milestones, and the user's profile. The profile is the one fact store (C-007). The in-app pass (`runResumePassForUser`) reads the profile under the user's own authority. The `resume` tier gains no profile read, and no credential gains one (C-003).
- **ENT-FR-23 Links.** Any entry, draft or published, can hold labelled links of kind `evidence`, `reference`, or `video`.
- **ENT-FR-24 Media.** An entry can hold images, each with alt text and a caption, kept in product storage. Video is linked, never uploaded.
- **ENT-FR-25 Attach and remove.** Links and media are attachable and removable on drafts and published entries through the entry door. The scheduled drafting agent may propose evidence links but never attaches media.
- **ENT-FR-26 Profile from entries.** When approved entries show a new fact about the user, the system proposes a visible profile change. The profile changes only if the user accepts, through the existing proposal path. No silent profile change (C-007).

### Current Phase 2 behavior (Founder User, System)
The following shipped behavior supplements this test-build draft. One `runForUser` path serves manual and scheduled runs. Sets have versions; Sets can read history, while the Backlog and Gauge use the latest version per window. Each problem has three options in strong, unusual, wild roles, plus None and Write-my-own decisions; None and own decisions require a why-chip. Options carry intents in this order: career, learning, fun, community. Each model option carries one to three tools. Each tool has one relation code: `yours_expert`, `yours_known`, `yours_to_learn`, `adjacent`, or `new`. An adjacent tool names its base tool. A problem has at most three sources.

The settings page controls run cadence, profile share, and the steering switch. The Backlog contains only untouched problems; any decision, rating value, or Not me mark removes the problem. Gauge rows are grouped title-cased tags with a Not available state and links to filtered Ideas. Pages v2 is live. Form 2a steering acts only on candidates already generated and billed. It activates at 10 current decisions and can be turned off. It creates no stored surplus problems. The Step 6 profile loop keeps profile versions, proposals, follow-up sets, and share offers. A new share degree is proposed only after a scheduled follow-up set is answered and changes only on user acceptance. The computed Graph page is a title-only accordion. Each problem has a page. All Ideas entries and current-set cards show Form 1 link cues in words.

### Current Slice 3B and 3C behavior (Founder User, Visitor)

Projects use the `projects`, `project_tools`, and `project_tags` tables. Projects have the stages `ideation`, `prototype`, `production`, `paused`, and `completed`. The My Projects page lists projects and filters by tag, stage, and tool. It shows two groups. “Your work” holds projects with origin `external` and comes first, newest first. “Ideas you started here” holds projects with origin `platform`. It is closed by default, shows its count, and labels each row “Idea you started”. When “Your work” is empty, the page asks for an existing project with context and a link, and offers the profile's project lines with “Add as a project”, also when `platform` projects exist. Each project has a detail page and one Add/Edit form. The form stores visibility as `private` or `public`. A public project appears on the public page only when the user's public profile is on. The form says: “Public projects show on your public page when it is on.” The "Mark as developed" control appears for ideation and prototype projects. It offers all five stages, with production selected, and saves only after the user chooses Save stage.

After a profile save in the current session, the Profile view offers one skippable project step while `projectsOfferSeen` is false. `GET /api/me` returns the top-level `projectsOfferSeen` boolean from `profiles.projects_offer_seen`. `POST /api/projects/offer/seen` sets it. A first project save also sets it. A plain Profile view load does not show the step.

The project API provides `GET /api/projects`, `POST /api/projects`, `GET /api/projects/:id`, `PUT /api/projects/:id`, and `DELETE /api/projects/:id`. It also provides `POST /api/projects/from-option` and `POST /api/projects/offer/seen`. Reads and writes are owner-scoped. Project deletion removes its tool and tag rows.

An option counts as kept when `/api/ideas` marks it `picked` or `own`; a `none` decision keeps nothing. A kept option can start one private platform project. Its title is the option's `currentText`, including the latest option edit. Kept options in All Ideas and on the problem page return `projectId` or null. The client offers Start a project or Open project from that value.

Project saves have three give-back paths. A new tool entered in the form is written to `user_tools` and `project_tools`. Tool names found in a project's title or description can create `tool_proposals` rows with source kind `project`; these finds do not write `user_tools`. A tool already on that project may retain a null level on update. A new unknown tool still needs a level. A production project with at least one tool can create one profile proposal for the profile projects part. It changes profile text only after acceptance.

The Profile view has a separate Public profile form after Tools. It saves through `GET /api/public-profile` and `PUT /api/public-profile`, outside the profile save. The form stores a handle, display name, short bio (up to 160 characters), long bio (up to 1000 characters), main website, up to three answers from the eight allowed questions, and the `is_public` switch. The switch “Show my public page” starts off. Each answer can hold up to 280 characters. An empty answer is stored but not shown publicly. Answers do not enter generation or profile signals.

Handles are lowercased. They use 3 to 30 letters, numbers, underscores, or hyphens, and start with a letter or number. Reserved words are enforced by the list in `src/server.js`. If a saved handle changes, the form shows: “If you change your handle, your old address stops working at once. Links you already shared will break.”

The `public_profiles` table stores one public profile per user. The `public_profile_answers` table stores its picked questions. A project's `public_slug` is assigned the first time it is saved as public. It is unique per user and never changes after a title edit or a private/public round trip. Boot assigns slugs to older public projects that have none.

All public-page data comes from `src/public-pages.js`. Its reads use only `public_profiles`, `public_profile_answers`, `projects`, `project_tags`, and the project's `project_tools` joined to `user_tools` for tool level words. A public portfolio resolves only when the profile is on and has a handle. It lists only public projects. The routes are `GET /vision/@{handle}` and `GET /vision/@{handle}/{public_slug}`. They need no sign-in. A missing handle, private profile, private project, or missing slug returns the same HTTP 404 page with one line: “This page is not here. — Your Kind of Change.” Pages use server-rendered HTML and make no model call.

The public portfolio sorts by `portfolio_order` ascending, with null values last. Among projects with the same order value, `external` projects come before `platform` projects. Creation time is the final tie-breaker. The public page shows no origin label. `PUT /api/projects/order` accepts exactly the user's public project IDs and stores their order in one transaction. My Projects has a Portfolio order mode with Move up, Move down, and Save order controls. Leaving without saving does not change stored order.

Issue #7 remains open only for the owner's card-quality grading of the November 19 set and Step 4 sightings on the owner's account. No Phase 2 build work remains. Form 2a's final acceptance passed on November 13, 2026 on the second test account (inactive, displaced 0, surplus 0); see [the issue record](https://github.com/cfornesa/founder-problem-discovery/issues/7#issuecomment-6848116369).

### Current Phase 4 behavior (Founder User, System, Visitor)

Card gates: the article pool checks titles, links, and dates and derives publishers from links. Candidate checks cover required text, first moves, source pairing, options, type, scale, durability, and Not me repeats. The pipeline rejects duplicate titles with the same lead link. Source checks use metadata and do not read article bodies. Drop counts are recorded on the week and shown as "Card candidates rejected by checks". A manual run that fails the floor shows the final attempt's counts ("Last attempt: ...").

Diagnostics and reliability: one `run_diagnostics` record is written per attempt. A diagnostics write failure never fails the run. The article-pool check runs before the monthly run count. A pool failure costs no run and does not advance the run window. A validation-floor failure does count.

Deletion: the user can delete one problem from the latest set (its options, decisions, ratings, option tools, and signal rows go with it), delete one set (any owned version; run usage is not refunded, and the confirm text says so), delete a project, and delete all their data (every user-keyed store, then the Clerk sign-in). If the sign-in removal fails, the app states plainly that the data is removed but the sign-in is not.

Profile input: two paths. Fill in the form uses no AI. Write or paste an overview uses AI to sort the text, and the page says so. The paste path is limited to 8 reads per month; the first read while a user creates their profile does not count. File sets: at most 5 files per set (plain text, Markdown, or PDF with a text layer), at most 2 MB per file, at most 40,000 characters of extracted text per set. A pasted-text entry counts as one file. One set spends one read, and only when a model call is made. A set with any invalid file is refused whole, with a plain notice per bad file. Files are processed in memory and never stored. The user picks Replace (a whole-profile draft) or Enhance (additions only, each confirmed line by line). Every read is logged with counts only in `profile_draft_log`. File text and pasted text are data, never instructions.

Reach and partner note: a problem may carry a Reach line drawn from its own stored sources and the profile's stated places. The check is deterministic: a line that cannot cite its source is not stored or shown, and the drop is counted in the run diagnostics. A project may hold one private partner note of at most 1000 characters. The note is never public, including on public projects.

Triage: the latest set version offers a triage mode, one problem at a time. The triage card shows the whole problem statement and its first move. "Decide later" records no act and writes nothing. A rating in triage is a decision under the same rules as the full view.

Accessibility: status messages use a live region (`role="status"`, `aria-live="polite"`). A skip-to-content link is present. Each view has a main heading that names the view. Interests render as separate items. Body and muted text contrast is at least 4.5:1 in both appearance themes.

Links, photos, and the privacy page: a profile and a project each hold at most 5 links (labels at most 30 characters; a bad address is refused in plain words) and one photo (JPG, PNG, or WebP; at most 5 MB; with alt text). Photo bytes are stored in the app's own database and served through app routes. A private owner's photo is not reachable at its public address. The page `data-and-privacy.html` states what is stored, that search receives topic and place words only, the deletion scope, and that the app does not provide a one-step export.

Project improvement: an act reads stated project data only — title, stage, description, the private context field (at most 5000 characters), tags, tools with levels, link labels and website/video addresses, and the origin kept idea. The partner note, photos, and alt text are never inputs. An act returns at most 5 insights of kinds gap, conflict, next-step, and give-back. Each insight cites the stated fact it rests on; the citation check is deterministic and drops are counted. Insights are proposals: accept, edit, or reject. Rejecting discards the insight. An insight may carry one proposed change to the description, context, or tags, applied on accept through the normal save path.

Website review: on a user act, the app reads the project's website page, then same-host pages in the order found, at most 5 pages in total. It reads public pages only: no sign-in, no form submission. Page text is data, never instruction. Each address is resolved through a public resolver; the app connects only to a validated public address, with the hostname kept as the TLS identity. Private, loopback, and link-local addresses are refused, including after redirects. Each address records one outcome: read, guard_refused, dns_failed, timeout, http_status, not_html, empty_text, redirect_refused, or transport_failed. Findings have kinds gap, conflict, and next-step, at most 5. Each finding cites a page address, the read date, and a short exact quote from that page, or the stated project fact it rests on; the citation check is deterministic and drops are counted. A review that reads no page makes no AI call and spends nothing. Findings are a dated snapshot stored on the project; the owner can dismiss a snapshot. There is no accept or apply path. Tokens and fetch calls are logged per review.

Review pool: one shared monthly pool per user. The free pool is 100 acts per month (decision D7). Project improvement acts and website reviews draw from it. A spend is recorded when the act's model call is made.

Appearance and name: the app shell names the product "Your Kind of Change" (title and branding line). An appearance setting holds day, night, or system (default system) on the account in `run_settings`. It is changeable from the header and from Settings, and it is applied before first paint. The standalone public pages and the privacy page are outside this setting's scope.

## 5. Non-Functional Requirements

### NFR-01 Key security
Server keys are encrypted at rest with a system key that is not stored in the database. Keys move only over HTTPS. Keys are never written to logs, analytics, or error reports. A key is sent only to the endpoint the user picked.

### NFR-02 Privacy
Profile data is used only to run the user's own weeks. Profile text and rating history are not sent to search tools. Search queries are generic topic and geography queries. This rule comes from a real audit fix in the personal dashboard build (November 9, 2026) and is a hard rule, not a guideline.

Companion line for the journal feature set (C-009): content from a user's private repositories may reach a model only through `callForUser`, only for that user's own drafts. It is never sent to search tools. It is never shown on a public surface unless the user publishes the entry and the public page is on.

### NFR-03 Cost control
Per-user caps exist for trial cost, run cost, and deep dive count. The database must sleep between runs; no design may hold the database awake all day. The system records cost per run per user.

### NFR-04 Performance
The main view loads in under 3 seconds on a normal home connection with one week of problems. Rating and reorder actions save in under 1 second and show a saved state.

### NFR-05 Cognitive access and language
Plain English mode rules: sentences of 20 words or fewer as the norm; one idea per sentence; common words first; any technical term is defined at first use in that document or screen. No time pressure in the interface. Rating changes can be undone. Low noise: one primary action per card.

### NFR-06 Reliability
A failed weekly run never deletes a prior week. Partial weeks are marked partial with a reason. Run state survives a server restart.

### NFR-07 Portability
All user data exports in open formats (Markdown or CSV for lists, Markdown for briefs). No feature may store user data in a form that only a vendor tool can read.

### ENT-NFR Journal feature set (combined build, TEST CLAIM)

Same status note as ENT-FR. Namespace per C-006. Nothing here renumbers NFR-01 to NFR-07.

- **ENT-NFR-1 Ownership and export.** Every new table is covered by the full per-user JSON export. The export never holds keys or token ciphertext (C-019).
- **ENT-NFR-2 Cost.** Nightly runs are their own pool, apart from the 30-run problem allowance. Every model call goes through `callForUser`. A cost model that includes nightly runs is written before any combined build. Price values live in the business plan (C-04, C-009, C-012).
- **ENT-NFR-3 Model split.** Daily drafting uses a low-cost model. The weekly resume pass may use a stronger model. Model choice is configuration, not code. A key-connected user's calls go to the key, with no silent fallback (C-014).
- **ENT-NFR-4 Privacy.** Drafts, provenance, and source credentials are private to the user. Only published entries on an enabled public page are public. GitHub tokens use the #83 encryption pattern and are never echoed (C-009).
- **ENT-NFR-5 Safety of writes.** There are three credential tiers: restricted (nightly drafting job), `resume` (weekly resume pass), and full (the user's own assistant). The tool handler checks the tier on every call. No credential held by a scheduler can publish or delete (C-003).
- **ENT-NFR-6 Performance.** The public page loads fast. It is server-rendered, with no model call at view time.
- **ENT-NFR-7 Auditability.** Every published entry traces to its draft, its run or conversation, and its source evidence.

## 6. Data Model (Entities)

- **User**: id, email, timezone, language mode, created date.
- **Profile**: user id, skills, work history, education, traits, interests, specific interests (optional, user words), projects, limits, source preferences (type settings, preferred domains, blocked domains), profile sources (pasted text, website links with pages read, and/or uploaded PDFs with file name and keep-file choice), profile version.
- **RunSettings**: user id, problems-per-run slider (nullable), sources-per-deep-dive slider (nullable), deep-dives-per-week slider (nullable).
- **Week**: id, user id, start date, state (researching, ready, partial, failed), style mode, cost.
- **Problem**: id, week id, stable problem key (for recurrence), title, statement, lane, geography, tags, gate line, first move, lead article (title, source, date, link), state.
- **Source**: id, problem id, type, trust mark, title, publisher or domain, date, link, from-preferred-list flag.
- **Rating**: user id, problem id, interest (1–5), priority order, not-me flag, not-me reason, dates.
- **Brief**: id, problem id, text, citation map, source list, style mode, share id (nullable).
- **KeyRecord**: user id, provider preset or endpoint, storage mode, encrypted value (server mode only), last test result, last test date. No plain value field exists.

Journal feature set, additive tables (test claim, C-001, C-019). Existing tables do not change shape. No second fact store exists: the profile is the only one (C-007).
- **Entry**: id, user id, date, title, body, status (draft, published, removed), optional taste note, provenance, dates.
- **EntryLink**: entry id, label, URL, kind (`evidence`, `reference`, `video`), position.
- **EntryMedia**: entry id, storage key, alt text, caption, position.
- **ResumeVersion**: user id, text, word count, active flag, created date.
- **Milestone**: user id, date label, title, body.
- **Tag list**: one per user, shared by entries, projects, and problems (C-011).
- **Source**: user id, kind (`github`, `conversation`), credential reference (never the secret).
- **NightlyRun**: user id, kind, window start and end, drafts created, notes, created date.

## 7. External Interfaces

- **Search and news**: Web search over public sources. Queries are generic (topic + geography). No profile text in queries (NFR-02).
- **AI provider**: OpenAI compatible endpoint. Used for profile extraction, problem composing, gate checks, and deep dive writing. Writing tasks do not browse; source data is passed to them.
- **Email**: Transactional email for account actions and, if the digest item is unparked, a Sunday digest. Email content follows the user's language mode.
- **GitHub (journal feature set, test claim)**: read-only API reads of commits, merged pull requests, closed issues, and new repositories. Tokens are encrypted with the #83 pattern (C-009). Private-repository content follows the companion line under NFR-02.
- **MCP door (journal feature set, test claim)**: the optional second entry door. It mounts in the same app process on the same store, as a route group, not a separate service. Three credential tiers (restricted, `resume`, full) are checked in the tool handler (C-003, C-015, C-020). Tool contracts: `combined/journal/mcp-tools.md`.
- **Payments (later, optional)**: Third-party processor only. The system stores a subscription state, never card data.

## 8. Constraints

- C-01: The Product hosts on Replit for the test build: Autoscale for the app, a Scheduled deployment for the Sunday batch job, managed Postgres for data.
- C-02: Hostinger serves static marketing pages only. Basis: the Cloud Startup plan cuts requests at 120 seconds and ends workers and timers on restart. The weekly engine cannot run there.
- C-03: ChatGPT Sites is not a Product host. It may hold a demo or waitlist page only. Basis: public beta status and background service limits.
- C-04: One fact lives in one document. This SRS does not restate prices or market claims; those live in the business plan.
- C-05: Prompts written for human users of the Product are plain human language only. No user is ever asked to type machine syntax.
- C-06: All agent work follows `../AGENTS.md` (with `../CLAUDE.md` as its Claude Code pointer), and all interface and content work follows `../DESIGN.md`, including its pre-ship design checks. A conflict between an agent's default behaviour and those files is resolved in favour of those files and reported to the owner.
- C-07: Build order is agile: one-week iterations under the MVP epic (issue #7). The SRS specifies behaviour; iteration order is set by the epic and owner rulings, not by requirement number.

## 9. Assumptions and Open Items

- A-01: Testers can get an AI provider key, or use the trial, in week one. Owner: Admin. Decide in the validation loop (issue #6).
- A-02: Search results give dated articles for most fields. Fields with weak dated coverage get fewer problems, per FR-03 acceptance (a). Owner: System design. Check in test cycle 1.
- O-01: Public pages use “Your Kind of Change” as the site label. Logo and broader brand choices remain open. Owner: the owner. Decide before marketing pages.
- O-02: Exact trial cap values (cost per user, deep dive count) are open. Owner: Admin. Decide before the first tester run, and record the values in the Admin settings, not in this document.
- O-03: The paid price point inside the test range ($12–$20) is open. Owner: the owner, during the validation loop.

## 10. Acceptance Summary

The test build passes when: every FR acceptance check passes on a live test account; NFR-02 is proven by a log review that shows no profile text in search queries; NFR-01 is proven by a log and database review that shows no key values; and one full Sunday cycle runs for at least three test users inside caps, with the database asleep between runs.
