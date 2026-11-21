# SRS — Accomplishments Journal

**Version:** 1.0, 20 Nov 2026. **Status:** Draft for owner review.
**Reading rule:** "shall" = required for v1 acceptance. Each requirement names the user profile(s) it serves: **E** Employee, **J** Job Seeker, **F** Freelancer/Builder, **O** Owner (customer one), **V** Visitor (employer, recruiter, client viewing the public page).

## 1. Purpose and scope

The system keeps a user's accomplishment record in a store the product owns, drafts new entries from the user's work with an AI assistant, publishes approved entries to a public read-only page, and keeps a one-page living resume current. Scope is `build-brief.md` §4. Out-of-scope items shall not be built in v1.

## 2. Definitions

- **Entry** — one dated accomplishment: title, outcome-first body text, date, one or more tags, optional taste note (Chose / Rejected / Why), source links.
- **Draft** — an entry not yet approved. Drafts are never public.
- **Milestone** — a dated marker of a larger outcome; may predate the calendar floor (Dec 2025) and need not be a calendar day.
- **Resume view** — a generated one-page rendering of the record, ≤ ~550 words.
- **Source** — an origin of activity context: GitHub, conversation statements, later connectors.
- **Run** — one scheduled drafting pass (nightly) over a time window.

## 3. Functional requirements

### Store and data

- **FR-1 (O, E, J, F).** The system shall store entries, drafts, milestones, tags, keywords, resume versions, and taste standards in a product-owned database, independent of any page code or host, so content survives a host change without loss.
- **FR-2 (O).** Every entry shall carry: id, user id, date, title, body, status (draft / published / removed), created-at, updated-at, and provenance (which source and run produced the draft).
- **FR-3 (E, J, F).** An entry shall hold any number of tags. Tags are stable per user; renaming a tag shall update all its entries at once. (Reference case: "Startup" → "Projects" renamed 27 entries and added two tags to each, with counts verified equal before and after.)

### MCP tools (contracts in `mcp-tools.md`)

- **FR-4 (O, E, J, F).** The system shall expose an MCP server with tools to: read recent activity from connected sources; create a draft; list drafts; edit a draft; approve/publish; remove; and update the resume text. All writes by any assistant shall pass through these tools — no side doors.
- **FR-5 (O).** The MCP server shall authenticate per user. One user's tools shall never read or write another user's record.
- **FR-6 (E, J, F).** Any MCP-capable assistant shall be able to use the tools with the user's own credentials, so the user is not tied to one assistant vendor.

### Drafting and review

- **FR-7 (E, J, F).** A scheduled nightly run shall gather the day's activity from connected sources and save drafts. A run shall never publish. A run that finds nothing shall save nothing and say so.
- **FR-8 (E, J, F).** Draft text shall be outcome-oriented: the outcome in plain English first; technical names kept with a short plain gloss; proposals labelled as explored/proposed, never as done.
- **FR-9 (O, E, J, F).** The user shall be able to approve, edit, or delete each draft in conversation. Approval moves the entry to published at once. Deletion of anything already published shall require all checks stated in the conversation to have passed first.
- **FR-10 (E, J, F).** Statements the user makes in conversation (course progress at module level, decisions, rulings) shall be draftable in the same loop, with the statement as provenance.

### GitHub source

- **FR-11 (F, O).** The system shall read the user's GitHub activity (commits, merged pull requests, closed issues, created repositories) from Dec 2025 onward and group it into drafts by repository and period — never a raw commit-by-commit dump.
- **FR-12 (O).** GitHub drafts shall cite the repository and the period as evidence links.

### Public page

- **FR-13 (V, J, F).** The public page shall open with no login, at one stable link per user, and shall be embeddable or linkable from the user's other sites. Views: Feed (default landing, newest first), Calendar, Milestones, Resume, Methodology.
- **FR-14 (O).** The owner's existing journal content shall migrate into the store with dates, tags, milestones, keywords, taste standards, and resume text intact; counts after migration shall match counts before (reference: 76 items, 215 item-tag links, 12 milestones, 21 keywords, 6 taste standards at last record).
- **FR-15 (V).** Feed, Calendar, and Milestones shall each offer text search and clickable tag filters, with independent filter state per view and a visible match count.
- **FR-16 (V).** The Calendar shall start at December 2025 and not navigate earlier; pre-Dec 2025 items appear as Milestones and Feed entries with their dates shown. Month arrows and previous/next entry-day arrows shall be present; arrows step only between days that match the active filters.
- **FR-17 (V, J).** The Resume view shall render at ≤ ~550 words and show its word count. Recomposition shall replace weaker lines with stronger ones; it shall never grow past the cap.
- **FR-18 (V).** The public surface shall contain no add, edit, delete, approve, or save controls. The only inputs are search, sort, filters, and the day/night toggle (view-only).
- **FR-19 (V).** The page shall offer Day and Night modes. Default is Day; the system preference is not consulted. A saved visitor choice (one cookie, ~1 year) overrides the default. The footer shall state that the page stores one cookie, for the theme choice only.
- **FR-20 (V).** The page shall be responsive: no horizontal overflow at 320–1440 px widths; navigation collapses to a hamburger menu below desktop width; Feed search fills 100% of its own container, not the whole page.
- **FR-21 (V, E).** The public surface shall use employer-safe framing: no "startup" identifier in the audit/methodology framing; project work labelled "Projects" with "Agentic Work" and "Artificial Intelligence" tags where they apply. No schedule or plan details shall appear anywhere on the public surface.

### Links and media (ruled 20 Nov 2026, D-009)

- **FR-23 (V, E, J, F).** Any entry, draft or published, shall be able to hold a list of links: each with a label, a URL, and a kind (`evidence` — the thing the entry claims, e.g. repo, merged PR, live piece, certificate page; or `reference`). Links shall render on the public page with their labels. Adding or removing a link on a published entry shall take effect at once, with no rebuild.
- **FR-24 (V, F, O).** Any entry shall be able to hold media under these bounds: images only are uploaded and stored in the product's own storage (each image stored with alt text and a caption); video is never uploaded — it is linked or embedded from where it already lives (e.g. YouTube) as a link of kind `video`. Images shall be served in a web-sized derivative so the public page stays within the NFR-6 load target. Media shall be included in the full export (NFR-1) as files plus their records.
- **FR-25 (O, E, J, F).** Links and media shall be attachable and removable in conversation through the MCP tools, on drafts before approval and on published entries after it. The scheduled drafting agent may propose links from source evidence (FR-12) but shall not attach media.

### Resume maintenance

- **FR-22 (J, E).** The resume text shall be recomposed when new material is approved and on a weekly cycle, under the FR-17 cap, from published entries, milestones, and the user's profile (read in-app), per C-007.

## 4. Non-functional requirements

- **NFR-1 Ownership.** The database and its export shall be fully exportable by the user at any time in an open format (JSON at minimum). No host or assistant vendor shall be able to hold the record hostage.
- **NFR-2 Cost.** Running cost for one user shall stay within a small monthly bound (host + database + model calls) such that a $12/month price holds margin at one user; the bound shall be measured on the owner's own usage and recorded in `decisions.md`.
- **NFR-3 Model split.** Daily drafting shall use a low-cost model; the resume recomposition may use a stronger model. Model choices are configuration, not code.
- **NFR-4 Privacy.** Drafts, provenance, and source credentials are private to the user. Only published entries, milestones, keywords, and the resume are public. Source credentials shall be stored as secrets, never in the repo, never echoed in output.
- **NFR-5 Safety of writes.** No tool shall delete published content without an explicit user instruction in conversation. Scheduled runs shall have no delete or publish capability at all (tool-level, not instruction-level).
- **NFR-6 Performance.** Public page first load shall be a normal static-fast page (target: under 2 s on broadband for the owner's journal size, ~100 entries).
- **NFR-7 Auditability.** Every published entry shall be traceable to its draft, its run or conversation, and its source evidence.

## 5. Acceptance (v1)

v1 is accepted when, on the owner's own journal:

1. The MCP loop works end to end in conversation: draft created → listed → edited → approved → visible on the public page without any rebuild or redeploy.
2. Migration counts match FR-14 exactly.
3. A nightly run over a real day produces drafts the owner judges accurate, and publishes nothing on its own.
4. A GitHub draft group matches the underlying repository activity for its period.
5. The public page passes the FR-15…FR-21 checks at phone and desktop widths, and an entry with links and an image (FR-23, FR-24) renders both, added to a live entry in conversation with no rebuild.
6. A full export (NFR-1) is produced and re-imported into a scratch store with matching counts.
