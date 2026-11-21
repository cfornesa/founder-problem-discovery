# MCP Tool Contracts — Accomplishments Journal

**Version:** 1.0, 20 Nov 2026. Amended for the combined build, 20 Nov 2026 (issue #104; C-002, C-003, C-004, C-007). The fold of the journal into My Own Making is a test claim (C-001). The MCP server is the only write door for entry records (FR-4, narrowed by C-007). All tools are scoped to the authenticated user (FR-5).

## Access tiers

Three tiers. The tool handler checks the tier on every call. Prompt text never does (NFR-5). No credential held by a scheduler can publish or delete. A scheduler never holds a full credential. Tier table source: `docs/combined/architecture-amendment.md` §3. Rulings: C-002, C-003.

| Tier | Held by | Allowed |
|---|---|---|
| restricted | the nightly drafting job | `get_activity`, `create_draft` (optional `links[]`, kind `evidence` only), `list_drafts` (returns links, media, and `taste_note`), `record_run`. It may not call `get_journal`. |
| `resume` | the weekly resume pass | `get_journal` (published rows only) and `set_resume`. Nothing else. It never receives a draft, a removed entry, or any unpublished row. |
| full | the user's own assistant | all tools. `get_journal` returns all rows. |

## Tools

### get_activity
Read recent activity from one connected source.
- **In:** `source` (e.g. `github`), `since`, `until` (ISO dates).
- **Out:** list of activity items `{kind, repo?, title, detail, url, at}` — raw evidence, not prose. Grouping and wording are the drafting agent's job.
- **Tier:** full + restricted.

### create_draft
Save one draft entry.
- **In:** `date`, `title`, `body`, `tags[]`, optional `links[]` (each `{label, url, kind}`), optional `taste_note {chose, rejected, why}`, `provenance {source, run_id?}`.
- **Out:** `{draft_id}`.
- **Rules:** body must follow the outcome-first rule (FR-8); the server rejects an empty tag list. In `links[]`, `kind` must be `evidence`. The server rejects any other kind for the restricted tier with `validation_failed` (field named: `links[].kind`). The full tier may pass any link kind. (C-002)
- **Tier:** full + restricted.

### list_drafts
- **In:** optional `since`.
- **Out:** drafts `{id, date, title, body, tags, links, media, taste_note, provenance}` oldest first. It returns links, media, and `taste_note` so a reviewer sees the evidence before approving (C-002). The earlier output omitted all three.
- **Tier:** full + restricted (restricted sees only its own runs' drafts).

### update_draft
- **In:** `draft_id`, any of `date / title / body / tags / taste_note`.
- **Out:** the updated draft.
- **Tier:** full only.

### publish_entry
Approve a draft → published. This marks the entry ready to show. It is public only when the user's public page is also on (C-004).
- **In:** `draft_id`.
- **Out:** `{entry_id, public_url}`.
- **Tier:** full only. Never available to the scheduler.

### delete_draft
- **In:** `draft_id`. **Out:** `{deleted: true}`. **Tier:** full only.

### remove_entry
Take a published entry off the public page (status → removed; record kept).
- **In:** `entry_id`, `reason`.
- **Tier:** full only, and only on an explicit user instruction in the conversation.

### add_link / remove_link
Attach or remove a link on a draft or a published entry (FR-23).
- **In (add):** `target_id` (draft or entry), `label`, `url`, `kind` (`evidence` / `reference` / `video`).
- **In (remove):** `target_id`, `link_id`.
- **Tier:** full only. The restricted tier cannot call `add_link` or `remove_link`. It may save evidence links only through the `links[]` field of `create_draft` (kind `evidence`, C-002). It cannot change links afterwards. (The earlier note said the restricted tier could include evidence links inside `create_draft`, but the contract did not allow it. Corrected by C-002.)

### add_media / remove_media
Attach or remove an image on a draft or a published entry (FR-24). Video is never uploaded — it is an `add_link` of kind `video`.
- **In (add):** `target_id`, `image` (file reference from the conversation), `alt_text`, `caption`.
- **In (remove):** `target_id`, `media_id`.
- **Tier:** full only. The restricted tier cannot attach media (FR-25).

### get_journal
Read the user's record (entries, milestones, keywords, active resume) — used by the resume pass and by assistants answering questions about the record.
- **Out, full tier:** all rows.
- **Out, `resume` tier:** published entries (with their links) and the active resume only. Never a draft, a removed entry, or any unpublished row. The server filters by tier in the handler (C-003).
- **Tier:** full + `resume`. The restricted tier may not call it.
- **Profile facts:** no tool in this file reads the user's profile. The in-app resume pass reads the profile under the user's own authority (C-007). No credential gains a profile read.

### set_resume
Save a new resume version and make it active.
- **In:** `text`.
- **Out:** `{version, word_count}`.
- **Rules:** server computes word count and rejects text over the cap (~550 words, FR-17).
- **Tier:** full + `resume`. The weekly resume pass holds the `resume` tier, not the restricted tier and not the full tier (C-003).

### record_run
Close out a scheduled run with its counts.
- **In:** `kind`, `window_start`, `window_end`, `drafts_created`, `notes`.
- **Tier:** full + restricted.

## Errors

Standard MCP errors with plain messages: `unknown_source`, `not_found`, `over_resume_cap`, `forbidden_tier`, `validation_failed` (with the field named). A failed tool call changes nothing — no partial writes.
