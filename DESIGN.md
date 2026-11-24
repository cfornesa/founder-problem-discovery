# DESIGN.md — Your Kind of Change

Purpose: This file is the design constitution for the Product. It exists so that results stay readable, the design never blocks the user, and the product helps exploration instead of funnelling it. Every agent and every model that touches interface or content follows this file. Build behaviour is in `docs/04-srs.md`; agent conduct is in `AGENTS.md`.
Style rule for this file: Plain English (ASD-STE100) as the norm. Technical terms are defined where they first appear.

## 1. The Three Design Promises

1. **Readable**: A tired founder can read a full week of problems in one sitting and hold the set in mind.
2. **Non-obstructive**: The design adds no step, banner, or prompt between the user and the problems. Help appears when asked, not before.
3. **Exploratory**: The product rewards wandering — across tags and geographies — as much as ranking. Discovery is a first-class path, not a leftover.

## 2. Principles

P1. **Content is the interface.** Problems, gate lines, and sources carry the page. Decoration is minimal and never competes with text.

P2. **Calm by default.** No streaks, no badges for behaviour, no urgency badges, no red dots, no pop-ups, no autoplay, no infinite scroll. Nothing in the design asks for attention the content did not earn.

P3. **One primary action per card.** Decide is the primary action: pick one of the card's three options, choose None of these, or write your own. All other actions (rate, order, "Not me," deep dive, share) are present but quiet.

P4. **Fixed card anatomy.** Every card holds the same parts in the same order (§4). A user learns the pattern once. Scanning gets faster each week.

P5. **Unranked start, always.** A new week opens in system order with no ratings shown. The user's judgement comes first; the system's inference lives in the Interest Gauge, a separate view.

P6. **Trust is visible.** Source name, date, type mark, and trust mark sit on the card, not behind a click. The gate line is on the card, not in a tooltip.

P7. **User control is one step away.** Ratings can be changed and undone. Order can be set by keyboard as well as by drag. Settings keep their values. No setting hides in a second product or a support ticket.

P8. **Plain English is the default voice.** Short sentences. Common words. Any term is defined at first use. Standard English is a user choice (SRS FR-12), never a design accident. Language style and depth are separate controls.

P9. **Exploration has a shape.** Filters (tag, lane, geography) narrow saved sets. New sets use one legacy lane value, so the lane filter is hidden when it would not narrow the set. A "wander" order shuffles within the unranked set on request. Cross-links connect a problem to its prior weeks and to same-tag problems. None of these paths change ratings or the Backlog by themselves.

P10. **Performance is design.** The main view must feel instant on a home connection (SRS NFR-04). Loading states are plain text, not spinners over content. Empty states say what is not there and give one next action.

## 3. Accessibility

- Target: WCAG 2.2 AA for contrast, focus, target size, and keyboard use.
- Cognitive access is a design rule, not a theme: no time pressure anywhere; no step expires; work is saved as it is made; every destructive action can be undone or is confirmed in plain words first.
- Drag always has a non-drag equal (up/down controls). Colour is never the only signal: the recurring mark pairs its colour with bold weight and a text label.
- Motion is minimal and honours the system's reduced-motion setting. Nothing moves on its own after load.

## 4. Card Anatomy (fixed order)

1. Problem title.
2. Problem statement (one to two sentences).
3. Direction (when present).
4. Three project options, in role order. Each shows its role and difference label, project text, one to three tool lines, mechanism and audience tags, and a radio control when no decision is saved and the set is editable. A tool line says that the user is an expert in the tool, understands it, wants to learn it, has a similar tool (with that base named), or is new to it. A saved pick shows "Your pick." If no options exist, the legacy "You would make" line appears only when a deliverable value is present.
5. Form 1 link cue (inside each option row, after its tags, when a kept link exists).
6. Decision controls: a saved pick's Edit, Change, and reason-chip controls follow the selected option (their position varies with the selected role). With no saved decision on an editable set, "None of these" and "Write my own" appear after the option group. None opens reason chips. Write my own opens the project form with required project text, reason selector, and intent selector. A saved None or own choice shows its saved state.
7. First move, with its time limit (when present).
8. Gate line (labelled "Why you").
9. Problem sources, lead first and at most three (when present; each shows title, publisher, date, and type, with paywall or trust text when supplied; otherwise the lead article is shown if it has a link).
10. Tags, lane mark, geography mark.
11. Current-set controls, in order: priority controls ("Move up," "Move down"), "Not me" or "Undo Not me," and rating (1–5). These controls appear on current-set cards; they are disabled on a read-only set. No deep-dive or share control is rendered on the card.

The problem page adds: set date and decision state, all sources, options and their status, tags, decision reasons, edit history, and links to related ideas and profile lines.

## 5. Layout and Type

- One column for reading on small screens; a two-column card grid at most on wide screens. The Backlog and the Interest Gauge are separate views, not side panels on the main view.
- Body text: 16px or larger. Line length target: 60 to 75 characters for brief text. Line spacing: 1.5 or more.
- Type scale has four steps only (card title, body, small, page title). No step exists for decoration.
- Colour tokens are named by job, not by hue (for example: `mark-recurring`, `text-main`, `surface-card`). The recurring mark uses bold weight plus a distinct warm colour (the personal dashboard uses bold vermilion; keep or replace it in one token, in one place).
- Logo and brand colour beyond tokens remain open decisions. Public pages use “Your Kind of Change” as their site label. No agent invents other brand elements in passing.

## 6. Content Design

- Card text follows SRS NFR-05. A problem statement names who has the problem. A gate line names profile facts, in the user's own terms where possible.
- Error text states what happened and gives one next action. It never blames the user and never shows a code or a stack trace.
- Empty text is useful: a week with no signal yet says so, and the Gauge shows "no signal yet" in place of a score (SRS FR-11).
- Numbers are shown plain: counts, dates, and weeks seen. No chart appears where a number in a sentence says the same thing.

## 7. Anti-Patterns (never ship)

- Engagement bait: streaks, leaderboards, "you are behind" notices, weekly scores of the user.
- Dark patterns: pre-ticked sharing, hidden unsubscribe or delete paths, confirm-shaming text.
- Obstruction: onboarding walls past the profile step, modals that repeat, cookie-style banners for in-product choices, a paywall inside a half-read brief.
- Noise: more than one accent colour in play per view, animated backgrounds, carousels, tag clouds.
- False precision: scores with decimals the data cannot support, trend arrows on one data point.

## 8. Design Checks (run before any interface change ships)

1. Readability pass: one full week read end to end on a phone-width screen; no horizontal scroll; no text under 16px in body copy.
2. Plain English pass: a sample of new product text checked against SRS NFR-05 (sentence length, one idea, defined terms).
3. Keyboard pass: rate, reorder, mark "Not me," and open a deep dive, by keyboard alone.
4. Contrast and focus pass: WCAG 2.2 AA checks on changed surfaces; focus is visible on every control.
5. Calm pass: count interruptions in a full session (modals, banners, badges). The count must be zero, except a state the user caused (saved, failed, key needed).
6. Exploration pass: from any problem, reach a same-tag problem and a prior-week version of a recurring problem in two steps or fewer.

A change that fails a check does not ship with a note. It ships after the check passes, or the check itself is changed by an owner ruling recorded here.

## 9. Projects

Projects give the user's work a home beside their ideas and tools. The store uses three tables: `projects`, `project_tools`, and `project_tags`. Each project has one of five stages: ideation, prototype, production, paused, or completed. An ideation or prototype project shows "Mark as developed". The user chooses a stage and saves it before the change takes effect.

My Projects shows two groups. “Your work” holds projects the user added and comes first. “Ideas you started here” holds projects made from kept ideas. It is closed by default, shows its count, and labels each row “Idea you started”. When “Your work” is empty, the page asks for an existing project with context and a link, and offers the profile's project lines. My Projects offers filters for tags, stages, and tools. A project page shows its details. One Add/Edit form holds the title, description, stage, links, tags, tools, and visibility. A project can be private or public. A public project appears on the user's public page only when that page is on. The form says: “Public projects show on your public page when it is on.”

The Profile view has a separate Public profile section after Tools. It has its own Save control. The user can set a handle, display name, short bio, long bio, main website, and up to three answers from the eight prompt questions. The switch “Show my public page” starts off. Handles use 3 to 30 letters, numbers, underscores, or hyphens, and start with a letter or number. The app lowercases them and refuses reserved words. The reserved list lives in `src/server.js`. When the saved handle changes, the form says: “If you change your handle, your old address stops working at once. Links you already shared will break.”

Public profiles and answers live in `public_profiles` and `public_profile_answers`. Answers are shown only when they have text. They do not feed generation or the learning signals. A project gets a `public_slug` the first time it is saved as public. The slug stays fixed after title or visibility changes. Boot assigns slugs to older public projects that have none. Slugs are unique per user.

The public pages use one read module, `src/public-pages.js`. Its reads may use only `public_profiles`, `public_profile_answers`, `projects`, `project_tags`, and the project's `project_tools` joined to `user_tools` for level words. A profile page resolves only for a public profile with a handle. Its project cards include only public projects. The routes are `/vision/@{handle}` and `/vision/@{handle}/{public_slug}`. Both use the same 404 page when the profile or project is not public or does not exist. It shows one line: “This page is not here. — Your Kind of Change.”

The public page lists projects by portfolio order, with projects that have no order value after those with an order. Among projects with no order value, projects the user added come before projects made from kept ideas. The page shows no origin label. My Projects has a Portfolio order mode. It shows public projects with Move up and Move down controls and one Save order control. Leaving the mode without saving keeps the stored order.

After a profile save, the Profile view may show one skippable project step while `projectsOfferSeen` is false. The flag is read from `GET /api/me`. A skip or the first project save sets it. A normal Profile view load does not show the step unless a profile was saved in that session.

A kept idea can start one platform project. An option is kept when `/api/ideas` marks it `picked` or `own`; a None decision keeps nothing. The project title is the option's `currentText`, including its latest edit when one exists. The idea then offers "Open project" instead of "Start a project".

Project saves give signal back in three ways. A new tool added in the form is added to the user's tools at once. A tool found in the title or description can become a tool proposal. It does not add the tool to the user's tools until the user accepts it. A tool already on that project may keep a null level; a new unknown tool still needs a level. A production project with tools can propose one line for the profile's projects part. The user must accept a proposal before it changes profile text.
