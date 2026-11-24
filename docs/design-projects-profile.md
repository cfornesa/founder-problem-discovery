# Design note: My Projects and profile context surfaces

Status: RULED (Nov 24, 2026). The owner ruled O1 to O6 as recommended. Sections 4 to 6 are the ruled design. Pass 2 (build) is on this branch.
Base: main at `461de99`. Branch: `claude/design-projects-profile`.
Lane: My Projects surface, the profile view's projects part, and the public project pages. This lane does not touch generation, the set-card decision controls, the latest-set write guards, or the decision endpoints.

## 1. Assumptions

- A: The owner's intent (Nov 14 proposal, repeated Nov 24, 2026) is this. The projects space holds the user's existing work, with context and links, so the product can help improve it.
- B: "Idea-derived" in the brief means `projects.origin = 'platform'`. "Added by hand" means `origin = 'external'`. These are the only two values in code.
- C: The founder's list is mostly `platform` rows. This comes from the owner's demo report. I did not read his data.
- D: The data model needs no change (see section 4).

## 2. Where the record and the code disagree

1. The brief says "idea-derived". The code says `platform`. The screen says "From an idea here".
2. The SRS and DESIGN.md say My Projects "lists projects" and give no order. The code sorts by `created_at DESC` (`src/projects.js:37`). Generated projects are the newest. So they lead.
3. The projects offer text says "Your projects give your tools and your ideas a home" (`public/index.html:81`). This puts ideas and real work in one space.
4. The profile template says "Projects: [One project per line]" (`public/app.js:3`). It asks for no context and no link.
5. The My Projects empty state offers the profile's project lines as "Add as a project" (`public/app.js:88`). It does this only when the list has no projects at all. After the first generated project exists, the user never sees this offer again.
6. The project form already has a private context field (5000 characters), a website, a video, and owner links. The data for "context and links" exists. The screens do not ask for it clearly.

## 3. The problem in plain words

Today My Projects shows the newest project first. Newest means generated. The page leads with ideas the product made. It calls them "From an idea here", but they sit in the same list as the user's real work.

The page says these are the user's projects. They are not. The user did not build them. A user who has real work to show sees a list of the product's ideas first.

This breaks the product's promise. The promise is: tell us about the work you have done, with links, and we will help you improve it. The page does not ask for that work. It never shows the profile's project lines once any generated project exists.

On the public page, origin is not shown. A generated project that the user made public reads as the user's work.

## 4. Design (PROPOSAL)

### 4.1 My Projects list

Two groups. This is a rename, regroup and reorder. It adds no store and no concept.

- **Your work** (`origin = 'external'`). This group is first. Newest first inside the group. The "Add a project" button belongs to it.
- **Ideas you started here** (`origin = 'platform'`). This group is second. It is closed by default, in a `<details>` element, with a count in the summary. A quiet line says: "These started from ideas you kept. They are not part of your body of work." Each row says "Idea you started".

Filters (tag, stage, tool) and Edit work in both groups, as today.

**Empty "Your work" state.** The text says: "Add a project you have already worked on. Add what it is, what you want to improve, and a link." The profile's project lines show below it, each with "Add as a project". This shows whenever "Your work" is empty, also when generated projects exist.

**Detail page.** The origin line changes to "Your work" or "Idea you started here". The rest stays, including "Improve this project".

**Sort.** `listProjects` keeps its query. The screen splits by `origin`. No server change is needed for this part.

### 4.2 Add and Edit form

Wording only. No new field.

- "Project context (private)" becomes "What this project is and what you want to improve (private)".
- The Website and Video labels say the product uses them to review the project.

### 4.3 Profile projects part

- The profile template line becomes "Projects: [One project you have worked on per line: its name, what it is, a link]".
- The profile view shows a line under the projects part: "Details and links live in My Projects." It has an "Open My Projects" button.
- The profile text still goes to the model unchanged. Generation is not in this lane.

### 4.4 Public page

- Order stays: `portfolio_order` ascending, nulls last, then `created_at` ascending. This is the ruled order (SRS) and it is what the Portfolio order control edits.
- Proposed addition: among projects with no `portfolio_order`, `external` projects sort before `platform` projects. This needs `origin` in the `readPublicPortfolio` select. `projects` is already an allowed table in the SRS read list.
- No origin label on the public page. The visitor sees the user's chosen projects.
- A `platform` project appears only when the owner saves it as public. That is a deliberate act.

### 4.5 Data model

No change. `origin` already separates the two groups. No column, table or migration is added. The cost of a change would be a migration and a SRS edit. I see no need.

## 5. What changes for existing users

The founder's list today is mostly `platform` rows, newest first.

After the change he sees:
- **Your work.** Only his hand-added projects. If he has none, he sees the empty state and his profile project lines with "Add as a project".
- **Ideas you started here (n).** All his generated projects, closed by default. He can open the group, open any project, and edit it as before.
- **Public page.** The same projects. A saved portfolio order is kept. Only the unordered projects can move: `external` ahead of `platform`.

No record is deleted. No record is rewritten. No `origin` value changes. The change is in the screens and one read-time sort.

## 6. Acceptance criteria

**Returning user who organizes real work**
- My Projects shows "Your work" first. Generated projects never show in it.
- The empty state asks for existing work, with context and a link, and offers the profile lines.
- The profile lines stay offered when generated projects exist.
- The form wording asks what the project is and what to improve.

**Curious Visitor reading the public page**
- Order is portfolio order. Among unordered projects, `external` comes before `platform`.
- No origin label shows. Private projects never show.
- A missing or private page returns the same 404 page as today.

**The founder**
- Every existing project is still present and editable.
- The count in "Ideas you started here" equals his number of `platform` projects.
- No data changes.

**Must not break**
- Project create, edit and delete.
- Portfolio order: Move up, Move down, Save order, and leave without saving.
- The public showcase feed.
- Sign-in.
- The profile save flow and the one-time projects offer.

**Lane boundary**
- No change to set-card decision controls, latest-set write guards, decision endpoints, or generation.

**Proofs for Pass 2**
- Fixture renders of the My Projects list with mixed origins, showing both groups and labels.
- A fixture of the public page order.
- Add, edit, remove and portfolio order checks unchanged.
- The existing test suite. New failures are reported against the base only.

## 7. Rulings on the open questions

RULING (Nov 24, 2026): the owner accepted every recommendation below.

- **O1. Group or hide the generated projects?**
  Recommend: a closed group, not hidden and not deleted.
  Changes if: the founder never wants to see them. Then hide behind a link. Deleting changes data, so it is a separate ruling.
- **O2. Can a user move a generated project into "Your work"?**
  Recommend: not in this lane. It needs an `origin` update, which is a data change.
  Changes if: users really build these ideas. The cheaper path is an "Add as a project" action that copies the title into a new `external` row.
- **O3. May a generated project be public?**
  Recommend: yes, unchanged. Saving as public is deliberate.
  Changes if: public pages must show only real work. Then the save path needs a guard. That is a write guard, so it is a dependency outside this lane.
- **O4. Sort `external` before `platform` among unordered public projects?**
  Recommend: yes. It is a read-time sort.
  Changes if: the owner wants the public order to follow portfolio order and date only, as the SRS says.
- **O5. Keep "Improve this project" on generated projects?**
  Recommend: keep. The feature suits a project at the idea stage.
  Changes if: the owner wants improvement only for real work.
- **O6. Issue title prefix.** Recent issues use `[CX]` for Codex. I used `[CL]` for Claude. Change if you prefer another.

## 8. Build record (Pass 2)

Files: `public/app.js` (list grouping, labels, form wording, profile template and profile-view line), `src/public-pages.js` (one ORDER BY term and `origin` in the select), `tests/design-projects-profile/prove.mjs` (fixture proof).

Differences from the SRS that need a record update by the owner's lane: the My Projects list is grouped by origin, and the public order adds `(origin='external') DESC` between `portfolio_order` and `created_at`. The SRS text at lines 168 and 186 does not yet say this.

Limit of the proof: the public order is proved by the exact ORDER BY text, not by a live database. No database was available in this session.

The 24 proof scripts that fail on this branch also fail on the base, with the same set. They are stale generation and source-text checks and are not caused by this lane.
