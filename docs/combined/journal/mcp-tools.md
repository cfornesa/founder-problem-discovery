# MCP Tool Contracts — Accomplishments Journal

**Version:** 1.0, 20 Nov 2026. The MCP server is the only write door (FR-4). All tools are scoped to the authenticated user (FR-5).

## Access tiers

- **Full** (user's assistants in conversation): all tools.
- **Restricted** (scheduled drafting agent): `get_activity`, `create_draft`, `list_drafts`, `record_run` only. No publish, no delete, no resume write — enforced server-side (NFR-5).

## Tools

### get_activity
Read recent activity from one connected source.
- **In:** `source` (e.g. `github`), `since`, `until` (ISO dates).
- **Out:** list of activity items `{kind, repo?, title, detail, url, at}` — raw evidence, not prose. Grouping and wording are the drafting agent's job.
- **Tier:** full + restricted.

### create_draft
Save one draft entry.
- **In:** `date`, `title`, `body`, `tags[]`, optional `taste_note {chose, rejected, why}`, `provenance {source, run_id?}`.
- **Out:** `{draft_id}`.
- **Rules:** body must follow the outcome-first rule (FR-8); the server rejects an empty tag list.
- **Tier:** full + restricted.

### list_drafts
- **In:** optional `since`.
- **Out:** drafts `{id, date, title, body, tags, provenance}` oldest first.
- **Tier:** full + restricted (restricted sees only its own runs' drafts).

### update_draft
- **In:** `draft_id`, any of `date / title / body / tags / taste_note`.
- **Out:** the updated draft.
- **Tier:** full only.

### publish_entry
Approve a draft → published, visible on the public page at once.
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
- **Tier:** full only for published entries; the restricted tier may include evidence links inside `create_draft` from source data (FR-12) but cannot change links afterwards.

### add_media / remove_media
Attach or remove an image on a draft or a published entry (FR-24). Video is never uploaded — it is an `add_link` of kind `video`.
- **In (add):** `target_id`, `image` (file reference from the conversation), `alt_text`, `caption`.
- **In (remove):** `target_id`, `media_id`.
- **Tier:** full only. The restricted tier cannot attach media (FR-25).

### get_journal
Read the user's published record (entries, milestones, keywords, active resume) — used by the resume pass and by assistants answering questions about the record.
- **Tier:** full only.

### set_resume
Save a new resume version and make it active.
- **In:** `text`.
- **Out:** `{version, word_count}`.
- **Rules:** server computes word count and rejects text over the cap (~550 words, FR-17).
- **Tier:** full only (the resume agent runs under the user's authority, not the restricted tier).

### record_run
Close out a scheduled run with its counts.
- **In:** `kind`, `window_start`, `window_end`, `drafts_created`, `notes`.
- **Tier:** full + restricted.

## Errors

Standard MCP errors with plain messages: `unknown_source`, `not_found`, `over_resume_cap`, `forbidden_tier`, `validation_failed` (with the field named). A failed tool call changes nothing — no partial writes.
