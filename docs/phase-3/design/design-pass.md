# Your Kind of Change — Part 3 Design Pass v1

Date: 13 Nov 2026
Lane: Part 3 design thread (this side chat).
Status: RULED in full by the owner on 13 Nov 2026. The scope split was ruled first. Points A to F (Section 12) were then ruled as recommended, in the same sitting. The first runner prompt (Slice 3A, tools) may now be written.
Base documents: the Phase 2 design pass v1, the choice and profile design note v1, and the Pages v2 design note v1.
Vision line (owner, 13 Nov 2026): beyond pro-worker AI, toward AI empowerment and pro-vision AI. This line guides Part 3. It is not a public claim change yet.

Style: Plain English on the ASD-STE100 model. Short sentences. One idea per sentence.

---

## 1. The owner's proposal, in his own terms

- Projects have little meaning without tool context.
- The product must know three tool groups for each user.
- Group one is tools the user wants to learn.
- Group two is tools the user understands.
- Group three is tools the user is an expert in.
- Tools are extracted in profile creation and in profile editing.
- Projects come after profile creation.
- The user can skip the project step for now.
- A clear nav item gives access to projects at any time.
- Past projects can be added with an Add control.
- Project details can be changed with an Edit control.
- Each added project can give the profile more facts, such as tools and expertise.
- A project page can state that a project has been developed.
- A project has a stage, a website, a video, a description, and tags.
- Tags are searchable from the profile.
- The user gets a public portfolio page.
- The address form is yourkindofchange.com/vision/@handle.
- The portfolio shows external projects and platform projects.
- The user can reorder and edit portfolio items.
- Each project has a public or private setting, set by the user.
- Simple social acts, such as likes and comments, may be possible now.
- Matching by interests and by desired matching frequency is a later vision.
- Scope must be held, so the wider vision does not cause scope creep.

Owner addition (13 Nov 2026, during this pass): a recommendation for what a user can build must name its tools. The tools must come from the user's own tool groups, or from tools adjacent to those tools. This rule keeps a recommendation within reach of a beginner.

## 2. Facts from the current product that shape this design

Each fact comes from the Phase 2 record or from the shipped Phase 2 design.

1. The profile is one jsonb value. Its parts are summary, skills, work history, education, traits, interests, projects, limits, facts, and geography. Each part is a list of plain text lines. A line has no ID.
2. Profile changes already follow one rule. No change is silent. A proposal shows the old line, the new line, and the reason. The user accepts, edits, or rejects it. Undo and version history exist in the design.
3. Each problem card already has three project options. Each option has a role, a difference label, a mechanism tag, and an audience tag. Options are stored as rows in the options table.
4. A kept idea is an option the user picked, edited, or wrote. Kept ideas live on the All Ideas page. No project record exists today. A kept idea has no stage, no website, and no tools list.
5. The signed-in nav has seven entries after Step 4 of Phase 2. My Projects will be the eighth entry.
6. The app has no public page today. All pages need a sign-in. The Vision page will be the first public read.
7. Problem tags and option tags are plain text. No tool tag type exists today.
8. The run reads the profile by structured selection. It does not dump the whole profile into the prompt. Tool rows must join that same selection method.
9. Profile text and user acts are never sent to search tools. This rule does not change in Part 3.

## 3. Design rules for the whole part

- New tables only. No existing table is reshaped.
- One new column on an old table is allowed where this pass names it. The column is nullable and has a default.
- Private is the default. A project is private until the user marks it public.
- The private profile and the public profile are two stores. A public read can only read the public store and public projects.
- No silent profile change. Tool facts and expertise facts from a project enter the profile only as proposals, or as facts the user typed in a tool field.
- No model call at view time. Pages read stored rows by plain code.
- No new service. No new library without a written reason in a build prompt.
- Build order follows dependency order. Tools first. Projects second. The public page third.
- Likes, comments, and matching are not built in Part 3. Section 10 names the seams that stay open for them.

## 4. Slice 3A — Tool context

### 4.1 The tool store

New table `user_tools`:

- `id` text, primary key.
- `user_id` text, not null.
- `name` text, not null. The display name, as the user wrote it.
- `name_key` text, not null. The normal form: trim, lower case, single spaces.
- `level` text, not null. One of `want_to_learn`, `understands`, `expert`.
- `source` text, not null. One of `profile_text`, `project`, `manual`.
- `created_at` timestamptz.
- `updated_at` timestamptz.
- Unique on `(user_id, name_key)`. One tool has one level per user.

Level changes are edits to this one row. The old level is not kept as a second row. A level the user sets by hand is a direct fact. It needs no proposal.

Display words for levels: "Wants to learn", "Understands", "Expert".

### 4.2 Tool proposals

New table `tool_proposals`:

- `id` text, primary key.
- `user_id` text, not null.
- `name` text, not null.
- `name_key` text, not null.
- `level` text, not null. One of the three level codes.
- `source_kind` text, not null. One of `profile_text`, `project`.
- `source_id` text. The project ID, when the source is a project. Null for profile text.
- `reason_text` text, not null. The source words in plain form. For a project source, the reason names the project title.
- `status` text, not null. One of `proposed`, `accepted`, `accepted_edited`, `rejected`, `stale`.
- `created_at`, `decided_at` timestamptz.

Rules:

- Extraction from profile text rides the extraction pass that already exists. It adds no new model call.
- AMENDMENT (13 Nov 2026, on the Prompt 65 runner's stop): the code's extraction pass is the draft call (`POST /api/profile/draft`). The save call (`PUT /api/profile`) runs no extraction. Extraction therefore runs when a draft is generated. The draft carries its tool finds to the save, and the save writes the proposals from those finds. A profile edit that does not pass through a draft extracts nothing. Tool changes from such an edit are made in the Tools section itself, by hand. A second extraction call on a save is not allowed.
- Each extraction writes proposals only. It never writes a tool row.
- The user sees each proposal with the tool name, the level, and the reason.
- The user can accept, edit the level and accept, or reject.
- An accept writes or updates one `user_tools` row.
- A rejected proposal is not proposed again in the same form. Same form means same tool and same level from the same source kind.
- One profile save can write at most five proposals. Extra finds in the same draft are dropped for that save.
- If the tool already stands in `user_tools` at the same level, no proposal is written.
- If the tool stands at a second level, the proposal is a level change. Its reason must say so in plain words.

### 4.3 The Tools section in the profile

- The profile page gains a Tools section.
- The section lists the user's tools in three groups, by level.
- Each row has an Edit control and a Remove control.
- An Add control adds one tool by hand: name and level.
- A hand add is a direct fact. It writes a tool row at once.
- Pending tool proposals show at the top of this section.
- The section is private. It never shows on a public page in this form. Section 8 names the one public exception: tools on a public project card.

### 4.4 What a tool level means for a recommendation

- An expert tool means the user can build with it now, at full scope for their level.
- An understood tool means the user can build with it, with normal effort.
- A want-to-learn tool means the user cannot be assumed to know it. A recommendation that uses it must stay small at the start. It must name a first learning step.
- A tool with no user signal means the product has no base to promise access. Section 5 holds the rule for such tools.

## 5. Slice 3A, second half — Tools in recommendations

This section carries the owner's addition of 13 Nov 2026.

### 5.1 Every option names its tools

- Each of the three options on a card gains a tools list.
- The list holds one to three tools.
- Each tool in the list carries one relation code.
- The card shows the tools in plain words under the option text, next to its mechanism and audience tags.

Relation codes and their plain display words:

- `yours_expert` — display: "Tool: {name} — you are an expert."
- `yours_known` — display: "Tool: {name} — you understand it."
- `yours_to_learn` — display: "Tool: {name} — you want to learn it."
- `adjacent` — display: "Tool: {name} — similar to {base tool}, a good first step."
- `new` — display: "Tool: {name} — new to you."

An `adjacent` entry must name its base tool. The base tool must be one of the user's own tools.
An option can hold tools with mixed relations. Each tool keeps its own relation.

### 5.2 The access rule for options

- The strong option may use only expert tools, understood tools, and adjacent tools. It may not rest on a want-to-learn tool or a new tool.
- The unusual option may use one want-to-learn tool. Its first move must then include the learning step for that tool.
- The wild option may use one new tool. Its text must name the tool as new. Its first move must start with a small test of that tool, not with the full build.
- No option may need an expert level in a tool the user does not hold at expert or understood level.
- At least one option on each card must be buildable from expert and understood tools alone, or from an adjacent tool with its base named. In most sets this will be the strong option. The rule is stated for the whole card, so a set never leaves a beginner with no way in.

### 5.3 What adjacent means

- An adjacent tool is similar to a tool the user holds.
- Similar can mean the same task in a simpler form. Example in sense: a user who knows a spreadsheet tool can start in a no-code table tool.
- Similar can mean the same family at a lower entry cost. Example in sense: a user who understands a full code editor path can start in a blocks or low-code form of the same kind of build.
- Similar can mean the same output by a shorter path. Example in sense: a user who knows a design tool can start in a template-first tool that makes the same kind of page.
- The model proposes the adjacency in the generation pass. The card states the base tool in plain words, so the user can judge the claim.
- Adjacency is a claim by the model, not a fact about the user. It is never written to `user_tools`. It never changes a level.
- If the user picks an option with an adjacent tool and later adds a project for it, the project form can offer that tool at want-to-learn level. The user decides.

### 5.4 Storage and checks

- New table `option_tools`: `id`, `user_id`, `option_id`, `tool_name`, `tool_key`, `relation`, `base_tool_name` (null unless relation is `adjacent`), `position` (1 to 3).
- User-written options have no stored tool rows at first. The user can add tools when the idea becomes a project, in Slice 3B.
- Validation is plain code, in the same style as the option rules of Phase 2.
- New drop counts: `bad_option_tools` (no tools, more than three tools, or a relation code outside the list), `bad_adjacent` (an adjacent entry with no base tool, or a base tool the user does not hold).
- The access rule for the strong option is a plain-code check on relation codes. A strong option with a `yours_to_learn` or `new` entry fails and is repaired or dropped, like other contract failures.
- The learning-step rule for the unusual and wild options is a contract rule for the model. It is graded in the sample read, in the same way as card quality. Plain code does not judge the words of a first move.
- Old options have no tool rows. Old cards show no tools line and no error. This is the Phase 2 rule for new fields, kept.

### 5.5 The "Why you" line and the run

- The run context gains the user's tool rows by structured selection. Tools that match a candidate problem area are selected. The whole tool list is not dumped when it is long. A cap of twelve tool rows per run is the design value.
- The "Why you" line may cite a tool fact. Example form: "This fits your expert use of {tool}."
- A tool fact cited in that line must come from `user_tools`. An adjacent tool may not be cited as a user fact.


## 6. Slice 3B — Projects

### 6.1 The project store

New table `projects`:

- `id` text, primary key.
- `user_id` text, not null.
- `origin` text, not null. One of `external`, `platform`.
- `option_id` text. The source option, for a platform project. Null for an external project.
- `problem_id` text. The source problem, for a platform project. Null for an external project.
- `title` text, not null.
- `description` text. Plain text. The cap is 1000 characters (Point C, ruled in Section 12).
- `stage` text, not null. One of the stage codes in Section 6.3.
- `website_url` text.
- `video_url` text. A link to a video page or file.
- `video_kind` text. One of `youtube`, `other`, null.
- `visibility` text, not null, default `private`. One of `private`, `public`.
- `portfolio_order` integer. The user's order on the public page. Null until the user sets an order.
- `public_slug` text. The project's word in its public address. Set when the project is first marked public. Unique per user with `user_id`.
- `created_at`, `updated_at` timestamptz.
- A partial unique index holds one platform project per option: unique on `(option_id)` where origin is `platform` and `option_id` is not null.

New table `project_tools`:

- `id` text, primary key.
- `user_id` text, not null.
- `project_id` text, not null.
- `tool_name` text, not null.
- `tool_key` text, not null. The normal form, as in Section 4.
- `created_at` timestamptz.
- Unique on `(project_id, tool_key)`.

New table `project_tags`:

- `id` text, primary key.
- `user_id` text, not null.
- `project_id` text, not null.
- `tag` text, not null. The display form.
- `tag_key` text, not null. The normal form.
- Unique on `(project_id, tag_key)`.
- A project holds at most eight tags. This matches the problem tag cap in the current product.

### 6.2 Project forms

Add form and Edit form are the same form. The Add form starts empty. The Edit form starts with the stored values.

Fields, in order:

1. Title. Required.
2. Description. A text area.
3. Stage. A select with the stage words of Section 6.3.
4. Website. A link field.
5. Video. A link field. The form names YouTube as the first case and allows any other video link.
6. Tags. A text field with a plain rule: separate tags with commas. At most eight are kept.
7. Tools. A list the user builds. Each entry is a tool name. If the tool stands in `user_tools`, its level shows next to it. If it does not stand there, the form offers one level pick: wants to learn, understands, expert. A pick here is a direct fact and writes a `user_tools` row on save.
8. Visibility. Two choices: Private and Public. Private is selected by default on the Add form.

Save rules:

- A save with no title is refused by the client and by the server.
- A link field that holds text but not a link is refused with a plain message.
- A save never changes the profile by itself. Section 6.5 names the proposal path.

### 6.3 Stages

Stage codes and display words:

- `ideation` — "Ideation". The project is an idea. No build exists.
- `prototype` — "Prototype". A test form exists.
- `production` — "Production". A real form is in use.
- `paused` — "Paused". Work has stopped for now.
- `completed` — "Completed". The work is done.

The "Mark as developed" control:

- The control shows on a project page when the stage is `ideation` or `prototype`.
- Its label is "Mark as developed".
- A tap opens the stage select with `production` pre-selected.
- The user can pick a second stage instead.
- The user confirms with a Save tap.
- No stage change is silent. The control never writes by itself.

### 6.4 Where projects live

- A new nav entry is named "My Projects". It shows on all signed-in views, in the same nav row as the other entries.
- The My Projects page lists all of the user's projects, private and public.
- Each row shows the title, the origin word ("Added by you" or "From an idea here"), the stage, the tools, the tags, and the visibility.
- Each row has an Edit control. Each row links to a project page.
- The project page shows all fields. It holds the Edit control and the stage control of Section 6.3.
- Filters on the page: by tag, by stage, and by tool. A tag tap on a project row sets the tag filter.
- Empty state: one plain line and one Add control. Text in sense: "No projects yet. Add a past project, or start one from an idea you kept."
- A remove control sits on the Edit form. Its label is "Remove this project". A tap asks for one confirm tap. A remove deletes the project row, its tool rows, and its tag rows. It does not delete the source idea. It does not undo profile proposals that were already decided.

### 6.5 After profile creation

- The profile flow gains one step after the first profile save.
- The step offers two controls: "Add a past project" and "Skip for now".
- "Add a past project" opens the Add form of Section 6.2.
- "Skip for now" ends the flow. The My Projects nav entry stays as the path back.
- One new column on `profiles` holds the state: `projects_offer_seen` boolean, not null, default false. It is set true by a skip and by a first project save.
- The step shows only when the value is false.
- An existing user sees the step one time, at their next profile save. No existing user is blocked by it. Every other page works while the value is false.

### 6.6 Platform projects

- A kept idea can become a project.
- The All Ideas page and the problem page show a control on a kept idea: "Start a project".
- A tap creates one project row. Its origin is `platform`. Its title is the current project text of the idea, with edits. Its stage is `ideation`. Its visibility is `private`.
- Its tools start from the idea's `option_tools` rows when they exist. The tool names copy into `project_tools`. Levels do not copy, because an option tool relation is not a level.
- A second tap on the same idea opens the existing project. It never makes a duplicate. The partial unique index of Section 6.1 holds this rule in the store.
- The project can then gain a website, a video, tags, and a new stage, by the Edit form.
- An unchosen option cannot start a project. A "None of these" decision cannot start a project. The idea must be kept: picked, edited, or written by the user.

### 6.7 An import offer from the old profile

- The profile already holds a projects part, as plain text lines.
- Those lines are not converted by code. No project row is made in secret.
- The My Projects empty state can list those lines under one heading: "From your profile".
- Each line gets one control: "Add as a project".
- A tap opens the Add form with the line as the title. The user completes the form and saves, or closes it with no save.

### 6.8 Facts a project gives back to the profile

On a project save, three paths run:

1. Tools the user entered in the Tools field, with a level pick, are direct facts. They write `user_tools` rows on save, as Section 6.2 states.
2. Tools found in the title or the description are finds, not facts. Each find writes one `tool_proposals` row with source kind `project`. At most five proposals come from one save.
3. A project at stage `production` with one or more tools can support one profile line proposal. Its form in sense: "Built {title} with {tool names}." The proposal targets the profile projects part. It runs through the profile proposal path that already exists. It shows the project as its reason.

No path writes profile text in secret. Paths 2 and 3 wait for the user's decision.

## 7. Slice 3C — The public profile

### 7.1 The public profile store

New table `public_profiles`:

- `user_id` text, primary key.
- `handle` text. Unique. Null until the user claims one.
- `display_name` text. The real name or the alias, as the user chooses.
- `short_bio` text. At most 160 characters.
- `long_bio` text. At most 1000 characters.
- `website_url` text. The user's main website.
- `is_public` boolean, not null, default false.
- `created_at`, `updated_at` timestamptz.

Handle rules:

- The normal form is lower case.
- Allowed marks: letters, numbers, underscore, hyphen.
- Length: 3 to 30 marks.
- A reserved word list blocks words such as vision, api, settings, projects, and admin. The full list is named in the build prompt.
- One user holds one handle.
- A handle change is allowed. The old handle stops working at once. No redirect is built in Part 3. The settings form states this cost in plain words before a change saves.

New table `public_profile_answers`:

- `id` text, primary key.
- `user_id` text, not null.
- `question_code` text, not null.
- `answer_text` text, not null. At most 280 characters.
- `position` integer, 1 to 3.
- Unique on `(user_id, question_code)`.

### 7.2 Fun questions

The bank holds eight questions. The user picks at most three. Each answer is optional. A picked question with no answer does not show in public.

The bank, as ruled (Point E, Section 12):

1. `free_month` — "What problem would you solve with one free month?"
2. `master_tool` — "What tool do you want to master this year?"
3. `proud_hidden` — "What work are you proud of that few people have seen?"
4. `teach_hour` — "What could you teach in one hour?"
5. `child_build` — "What did you build or make as a child?"
6. `favourite_wrong` — "What is your favourite wrong idea?"
7. `learning_now` — "What are you learning now?"
8. `good_day` — "What does a good day of making look like for you?"

These questions are fun questions in the owner's sense. They are not proxy questions from the profile loop. Their answers never feed generation. They never become profile lines or signals.

### 7.3 Public profile settings

- A new section in the profile area is named "Public profile".
- Its fields are handle, display name, short bio, long bio, main website, and the fun question picks.
- One switch is named "Show my public page". Its start state is off.
- The page can be public only when the switch is on and a handle exists.
- The section shows the public address when both facts hold.
- Each field the user saves is a direct act. No proposal path is used here.

## 8. Slice 3C — The Vision pages

### 8.1 The portfolio page

- The address is `/vision/@{handle}`.
- The page needs no sign-in.
- The server builds it from two reads only: the `public_profiles` row and the user's projects where visibility is `public`.
- Page order, top to bottom:
  1. Display name.
  2. Short bio.
  3. Main website, as a link.
  4. Long bio, when present.
  5. Fun question answers, when present. Each shows its question and its answer.
  6. Projects, in the user's portfolio order.
- One project card shows: title, stage word, description, tools with the user's level words when a level stands in `user_tools`, tags, a website link when present, and a video area when present.
- A YouTube video shows as an embedded player. A second video kind shows as a link only (Point B, ruled in Section 12).
- A tag tap on this page filters the project list on this page only.
- The page head carries a title and a description built from the display name and the short bio, so a shared link shows a plain summary. The platform posts nothing. The user shares their own link.
- A handle with no public page gives a plain not-found page. The page does not say if the handle exists in private.

### 8.2 The public project page

- The address is `/vision/@{handle}/{public_slug}`.
- The page shows one public project in full: all fields of Section 8.1, plus its full description.
- A private project at this address gives the same not-found page as a missing project.
- This page is the stable address for one project. It is the seam for later sharing, likes, and comments. No such acts are built in Part 3.

### 8.3 Order on the portfolio

- On the My Projects page, public projects get order controls: "Move up" and "Move down".
- The controls show in a Portfolio order mode, so the main list stays simple.
- A save writes `portfolio_order` values in one act.
- Projects with no order value sort after ordered projects, by creation time.
- The public page reads this order. No drag control is built in Part 3.

### 8.4 The privacy proof

The public read is the highest-risk read in Part 3. Its rule is structural, not a filter at the end:

- The public route code calls one read function.
- That function reads `public_profiles` and `projects` with visibility `public`. It reads no other table.
- It never reads `profiles`, `user_tools` as a list, proposals, decisions, or ratings.
- The one exception is named: a tool level word on a project card comes from a join to `user_tools` for that project's own tools only.
- A build proof must place a private project and a private profile line in a fixture account, load both public addresses, and show that neither text appears.

## 9. How Part 3 feeds the core loop

- Tool context makes the gate honest. A problem can be matched to what the user can build, wants to learn, or can reach by an adjacent tool.
- The strong option gives a beginner a way in on every card. This is the access rule of Section 5.2.
- A kept idea no longer ends at the pick. It can become a project, gain a stage, and show in public by the user's choice.
- A past project no longer sits as dead text. Its tools and its proof of work feed the profile, by proposal.
- The public page gives the user a reason to return and a link to share. Traffic comes from the user's own sharing.

## 10. Parked items and their seams

- Likes. Parked. Seam: the public project page of Section 8.2 gives each project a stable address. No like table is built. No count shows.
- Comments. Parked. Seam: the same stable address. No comment table, no moderation tool, and no notice system is built.
- Matching. Parked. No matching field is stored in Part 3. A preference for a service that does not exist would not be honest to collect. The owner's vision is recorded here: matching by interests, and by how often the user wants to be matched.
- Drag order on the portfolio. Parked. Up and down controls ship instead.
- Handle redirects after a change. Parked. The cost is stated to the user at change time.
- Tool rows in the Interest Gauge. Parked. Tools are not gauge tags in Part 3.

## 11. Build order

Builds run one at a time, in this order. Each build gets its own prompt after this pass is ruled.

1. Slice 3A (Codex): `user_tools`, `tool_proposals`, the Tools section, extraction at profile save, `option_tools`, the option tool rules in generation, and tool rows in run context selection.
2. Slice 3B (Codex): `projects`, `project_tools`, `project_tags`, the My Projects page and nav entry, the project page, the after-profile step, platform project start, and the give-back paths of Section 6.8.
3. Slice 3C (Codex): `public_profiles`, `public_profile_answers`, the public profile settings section, the two public routes, portfolio order controls, and the privacy proof.

Dependency notes:

- 3B needs 3A. Project tools link to the tool store and its level words.
- 3C needs 3B. The public page shows projects.
- No slice waits on likes, comments, or matching.

## 12. Points ruled by the owner (13 Nov 2026)

All six points were ruled on 13 Nov 2026. In each case the owner accepted the recommendation in this pass.

- Point A — RULED: the stage list is the five stages of Section 6.3 (Ideation, Prototype, Production, Paused, Completed).
- Point B — RULED: a YouTube video is embedded; a video of a second kind is shown as a link only in Part 3.
- Point C — RULED: the project description cap is 1000 characters, the same cap as the long bio.
- Point D — RULED: a handle change is allowed, the old handle stops at once, and no redirect is built in Part 3.
- Point E — RULED: the fun question bank is the eight questions of Section 7.2, with at most three picked.
- Point F — RULED: the public page starts off for every user, and turns on only by the user's own switch act.

## 13. Acceptance criteria, per slice

Each slice names the user it serves, what changes for existing users, what must not break, and how the change stays simple to manage. The user loop for this product reads as: a first-time founder, a returning founder who rates and picks, a founder who edits and writes their own ideas, and a founder with a body of work over time. A line that cannot be exercised on the published app is indeterminate. It is not passed and not failed.

### Slice 3A — Tools and tools in recommendations (Codex)

- Serves: the first-time founder and the returning founder.
- Criteria:
  1. A profile save with tool words in its text writes tool proposals and no tool rows. Each proposal shows a tool, a level, and a reason.
  2. An accept writes one tool row. An accept with an edited level writes that level. A reject writes no row, and the same form is not proposed again at the next save.
  3. A hand add in the Tools section writes a row at once. A level edit changes that one row. A remove deletes that one row.
  4. A new run saves cards where each option shows one to three tools, each with its plain relation words. An adjacent entry names a base tool the user holds.
  5. In a fixture set, the strong option holds no want-to-learn tool and no new tool. At least one option per card passes the access rule of Section 5.2.
  6. A "Why you" line that cites a tool cites a tool from the user's tool rows. No line cites an adjacent tool as a user fact.
  7. An option with no tool rows in old data shows no tools line and no error.
  8. Two-account isolation holds for tool rows and tool proposals, read and write.
- Changes for existing users: their profile gains a Tools section. It starts empty, or with proposals from their next profile save. Their cards from old runs do not change.
- Must not break: profile save, the profile proposal path, the one run path, the monthly run allowance, the option rules of Phase 2.
- Simple to manage: two new tables for tools, one for option tools. Extraction rides a pass that exists. No new model call is added.

### Slice 3B — Projects (Codex)

- Serves: the returning founder and the founder who edits and writes their own ideas.
- Criteria:
  1. After a first profile save, the project step shows with Add and Skip controls. A skip ends the flow, and the step does not show at the next save. The My Projects nav entry shows on all signed-in views.
  2. An external project saves with all fields of Section 6.2. It shows on My Projects and on its project page. An Edit save changes the stored values.
  3. A save with no title is refused by the client and by the server. A bad link value is refused with a plain message.
  4. A kept idea starts one project. A second start act opens the same project. An unchosen option shows no start control.
  5. The "Mark as developed" control shows at Ideation and Prototype stages. Its save writes the stage the user confirmed. No stage changes without that save.
  6. A project save with a new tool and a level pick writes the tool row at once. A project save with a tool word in its description writes a proposal and no row.
  7. A production-stage project with tools offers one profile line proposal that names the project. No profile text changes before the user decides.
  8. A remove deletes the project and its tool and tag rows. The source idea still shows on All Ideas.
  9. Filters by tag, stage, and tool each return the right projects on a fixture account.
  10. Two-account isolation holds for projects, project tools, and project tags, read and write.
- Changes for existing users: one new nav entry and one new page. Their kept ideas do not change. No project row is made for any user by code.
- Must not break: All Ideas, the problem page, profile save, the latest-version rule for sets.
- Simple to manage: three new tables, one form used for add and edit, one page for the list and one for a single project.

### Slice 3C — Public profile and Vision pages (Codex)

- Serves: the founder with a body of work, and the public visitor who arrives by the user's link.
- Criteria:
  1. A user can claim a valid handle. A taken handle and a reserved word are refused with plain messages.
  2. With the switch off, the public address gives the not-found page. With the switch on and a handle set, the page loads with no sign-in.
  3. The public page shows the display name, bios, website, fun answers, and only the projects marked public, in the user's order.
  4. A private project never appears on the portfolio page or at its public project address. The privacy proof of Section 8.4 passes on a fixture account.
  5. No private profile line appears on a public page. The proof covers the profile text, the limits part, and tool proposals.
  6. A YouTube video shows as a player on the public card. A video of a second kind shows as a link.
  7. Order controls on My Projects change the public order after a save and a reload.
  8. A handle change moves the page to the new address. The old address gives the not-found page, and the settings form stated that cost before the save.
  9. A public page load makes no model call and writes no row.
- Changes for existing users: a new settings section, starting off, with no handle. Nothing about an existing user is public until that user acts.
- Must not break: all signed-in pages, two-account isolation, the run path.
- Simple to manage: two new tables, one public read function, two public routes.

## 14. What this pass does not do

- At the time of writing it wrote no runner prompt. Section 12 was ruled on 13 Nov 2026, so the Slice 3A build prompt is the next act.
- It changes no code, no schema, and no document outside this file.
- It does not change the Phase 2 record. Issue #7 and its close acts stay as they stand.
- It makes no public claim change. The empowerment and pro-vision line is a design guide in this pass, not site copy.
