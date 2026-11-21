# Combined architecture amendment (Prompt B)

Date: 20 November 2026. Status: DESIGN. Nothing here is built. No code, issue, deploy, or host move follows from this file.
Rulings: decision entries C-019 to C-023 in `decision-log.md`. Base: branch `claude/combined-docs-coherence` at `18dcba6` (PR #103 open when this was written).
Test claim: the fold of the journal feature set into My Own Making is a TEST CLAIM (C-001). Nothing below proves cross-use, retention, synergy payers, or the $15 price.
Style: plain English (ASD-STE100) in the body.

## 1. The loop shape (D-C3, C-021)

This paragraph is the loop shape statement. Issue #90 may start its design from it.

> The user gives the app their past context in two ways: the fit profile they already wrote, and the work they have done, gathered from their own GitHub activity or from what they tell an assistant. The app drafts dated accomplishment entries from that work, and the user approves, edits, or deletes each one. When approved entries show a new fact about the person, the app proposes a visible profile change, and the profile changes only if the user accepts. The updated profile gates the weekly problem cards, and the user chooses the problems worth building. Work done on a chosen problem becomes the next entries. The user can show entries and chosen projects on one public page, which stays private until the user switches it on and publishes the entries.

Five steps in short: past context in, entries drafted and approved, profile updated by approved diffs, problems out, portfolio surface.
The loop is a test claim. Home-page copy must not state it as proven. The #90 hold (C-018) is released on the loop-shape gate only. Issue #90 stays gated on registry items O5 to O9.

## 2. Single store (D-C1, C-019). Most affected: Employee, Freelancer/Builder

- Entries, entry links, entry media, resume versions, milestones, the per-user tag list, and nightly-run records live in the existing store beside weeks, profile versions, and usage. No second store, no join, no sync job, no new service or queue.
- All new tables are additive. Existing tables and rows do not change shape.
- Entries change the profile only through the existing proposal path. The user sees old, new, and why, and can accept, decline, or undo. Version history stays. `users.base_resume_facts` does not exist (C-007).
- Tag list (C-011): one per-user list serves entries, projects, and problems. A one-time, idempotent backfill maps existing `project_tags` and problem tags into it at the first combined release. Running it twice changes nothing.
- Milestones have their own small table. Entries stay purely dated work.
- Export (NFR-07) grows to cover every new table.

## 3. Writer classes (D-C2, C-020). Most affected: all profiles

Two writer classes, one store contract.

| Writer | Writes | Never writes |
|---|---|---|
| Run engine (`runForUser`, unchanged) | runs, weeks, problems, sources, profile versions, usage | entries |
| Entry door | entries, entry links, entry media, resume versions, milestones, nightly-run records, profile proposals | weeks, profile versions, usage |

The entry door has two faces under one contract and one validation module:
- Face 1: the in-app review queue. This is the primary human door (C-008). A user, on a phone, with no assistant and no code, can review, edit, approve, and delete drafts. No machine syntax appears on screen.
- Face 2: the MCP server. It is the optional assistant door. It mounts in the same app process on the same store. It is a route group, not a separate service.

Three credential tiers, checked in the tool handler for every call, never by prompt text:

| Tier | Held by | Allowed |
|---|---|---|
| restricted | the nightly drafting job | `get_activity`, `create_draft` (optional `links[]`, kind `evidence` only, C-002), `list_drafts` (returns links), `record_run` |
| `resume` | the weekly resume pass | read published entries, `set_resume`. Nothing else, and no draft or unpublished row |
| full | the user's own assistant | the whole tool set |

Rules:
- No credential held by a scheduler can publish or delete.
- `publish_entry` marks an entry ready to show. It does not make it public (C-004).
- User tokens are shown once, stored hashed, and revocable. GitHub tokens use the #83 encryption pattern (C-009).
- Every model call of the drafting and resume passes goes through `callForUser`. A BYOK user's calls go to the key, with no silent fallback (C-014).
- A profile change from entries goes only through the D-C1 proposal path.
- If the host fit test shows the host cannot run an MCP transport, that returns as a ruling question (C-015, C-020).
- The journal spec files (`mcp-tools.md` and others) take these rules in the later spec amendment pass. This file does not edit them.

## 4. Public portfolio surface (D-C3, C-021). Most affected: Freelancer/Builder, public-page Reader. Protection case: stealth Employee

One public, read-only surface per user. It extends the existing `/vision/@{handle}` page. It does not replace it, and the existing project pages, slugs, order, and 404 rule stay.

Visibility:
- Private by default. The "Show my public page" switch starts off, as built.
- An entry is public only when it is published AND the page switch is on (C-004).
- A problem appears only as a public project under `projects.visibility`. A raw card, gate line, rating, Gauge item, or Backlog item never appears.
- A signed-out visitor sees only fields the user chose.
- Server-rendered, no model call at view time. Every not-public case returns the one existing 404 page, so a visitor cannot tell "private" from "missing".
- Appearance: Day default, system preference not consulted, one saved cookie choice overrides (C-005). The data and privacy page names that cookie. In-app screens keep the My Own Making rule.

The journal's five views are sections of that surface:

| Journal view | Section on the existing surface | Reads |
|---|---|---|
| Feed | published entries, newest first | `entries` |
| Calendar | the same published entries by date. The earliest-date floor is a per-user setting (C-010) | `entries` |
| Milestones | milestones, each with a date label | `milestones` |
| Resume | the active resume version, shown only if the user turns it on | `resume_versions` |
| Methodology | the existing public-profile answers (up to 3 of the 8 questions). An optional taste-standards note joins it, shown only if the user turns it on | `public_profile_answers`, `taste_standards` |

Public projects keep their own pages and `portfolio_order`.

Stealth Employee protection (employed, employer must not know). No public surface, no entry, and no profile fact may identify the exploration:
1. No surface exists until the user switches it on.
2. No entry renders until it is published AND the switch is on. Drafts and approved-but-unpublished entries never render.
3. The public read list is fixed to the public-page tables and the tables in section 4 above. The profile, ratings, signals, gate lines, Backlog, Gauge, and private projects are not on it. A profile fact reaches a visitor only if the user typed it into a public field.
4. The nightly job and the resume pass cannot publish (section 3). A draft that names the exploration cannot go live without a human click.
5. The employer-safe wording set is a per-user setting (C-010), checked at review.
6. Acceptance test: with the switch off, and with it on but nothing published, every public address for that user returns the same 404 body. A scan of the rendered public HTML for private fields finds none.

## 5. Gated value and free tier (D-C4, C-022). Most affected: Job Seeker, Freelancer/Builder

The starting point is ruled (C-013): the free core stays; the drafting loop and the portfolio surface are the gated value; problem cards alone are not the paywall. This is an assumption, not a proof. It stands or falls on the retention and price tests.

A free user can, end to end: write a profile; run up to 30 times a month; rate; use the Backlog and Interest Gauge; start projects and show public projects on the existing public page; write up to 10 entries by hand in the review queue, with no model call; export everything in JSON.

The first paid act is either of these:
- connecting a source or an assistant (this opens nightly drafting and the MCP door), or
- switching on the entry portfolio.

Trial entries cannot be shown on the public surface without the paid act.

Composition:
- BYOK (#83 to #88): unchanged. A key-connected user's nightly and resume calls route to the key, with the key error lines and no silent fallback. The 300-run ceiling and one run in flight stay as ruled.
- 30 runs a month: unchanged. Nightly runs do not spend it.
- Nightly pool (C-009): its own count and its own cap values. The $1.00 money cap and the per-run budget apply. Cost-model v2 states the count and caps before any build.
- The call-site list in #85 gains the nightly and resume calls only if and when the combined build exists.

## 6. Host fit boundary (D-C5, C-023). Most affected: owner/operator

The host ruling is made by a separate graded fit test, due before the first outside payer. These seams keep the host replaceable and the store exportable in full:

1. Export seam. A full per-user JSON export covers every table, including entries, links, media metadata, resume versions, milestones, tags, and nightly-run records. It never includes keys or token ciphertext (O13).
2. Database seam. Standard SQL and a connection string. No host-only database feature. Portable dumps.
3. Scheduler seam. Nightly and weekly jobs are plain functions (for example `runDraftingForUser`, `runResumePassForUser`), the same shape as `runForUser`. Any host cron or HTTP trigger can call them.
4. MCP seam. Handlers are ordinary route handlers over the shared store module. Only the transport adapter depends on the host.
5. Image storage seam. A `storage_key` and one small put/get module. The storage choice is a named finding for the fit test and the issue pass. It is not decided here.
6. Secret seam. Secrets come from environment variables named in `.env.example`.
7. No host service sits in a code path that has no equivalent elsewhere (no host-only auth, queue, or vault).

Proof: the export/import/diff test (export a user, import into an empty database, diff, no residue; this also serves the C-017 import proof) and the swap-by-config check (change the connection string, secrets, and trigger only; no code change).
If the fit test shows the host cannot run an MCP transport or the nightly job, that returns as a ruling question (C-015). Any design that needs two hosts or two stores is stopped; it is the ruled-out split pattern.

## 7. Existing users

- Day one: nothing user-visible. This pass changes documents only.
- When the first combined feature ships: new tables are additive. The tag backfill is one-time and idempotent. The profile changes only when the user accepts a proposal. The public page gains sections only when the user switches them on and publishes. A free user sees no change on the first-run path and no combined-product banner.
- Must not break:
  - existing profiles and profile versions;
  - saved sets and version history;
  - the Backlog and the Interest Gauge;
  - scheduled runs (one path, `runForUser`);
  - usage counting (30 runs, review pool, BYOK counters);
  - FR-01 to FR-20 and NFR-01 to NFR-07, with no renumbering (journal items take the `ENT-` namespace, C-006);
  - the one-404 public rule and handle and slug rules;
  - the #92 pass line.

## 8. Simplicity check

No new service, queue, or store is added. Entries sit in the one store. MCP mounts in the one app process. Jobs are plain functions. Image storage is the one item with no home; it is a named finding and is not designed here.

## 9. Open items

- Image storage (finding, for the fit test and the issue pass).
- Cost-model v2 with the nightly pool count and cap values, before any build (C-009, C-022).
- The Prompt B stack findings for MCP, GitHub source, and token storage, for the issue pass.
- The merge of PR #103 is the owner's act. If it lands first, this branch rebases onto `origin/main`.
- Spec amendment pass for the journal files (KF-1 contract text, tiers, `ENT-` numbering, `base_resume_facts` removal).
- Issue #90 stays gated on O5 to O9.
