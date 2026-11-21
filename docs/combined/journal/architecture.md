# Architecture — Accomplishments Journal

**Version:** 1.0, 20 Nov 2026. Companion to `srs.md` and `mcp-tools.md`.

## 1. Shape in one line

An owned store in the middle. An MCP server as the only write door. A read-only public page as one view. Sources and a scheduler feed drafts in; a human approves every publish.

```
  Sources                Assistants (any MCP client)
  ───────                ──────────────────────────
  GitHub API ──┐         Claude / ChatGPT / Muse ──┐
  Chat stmts ──┤                                        │  MCP (tools)
               ▼                                        ▼
         ┌───────────────────────────────────────────────────┐
         │                 MCP SERVER                        │
         │  auth per user · draft CRUD · publish · resume    │
         └──────────────────────┬────────────────────────────┘
                                │ reads / writes
                                ▼
         ┌───────────────────────────────────────────────────┐
         │              STORE (product-owned DB)             │
         │  users · entries · drafts · tags · milestones     │
         │  keywords · resume versions · runs · sources      │
         └──────────────────────┬────────────────────────────┘
                                │ read-only
                                ▼
         ┌───────────────────────────────────────────────────┐
         │        PUBLIC PAGE (per user, one link)           │
         │  Feed · Calendar · Milestones · Resume · Method.  │
         └───────────────────────────────────────────────────┘

  Scheduler ── nightly ──▶ wakes an agent ──▶ agent calls MCP tools
                           (gather → draft → save; never publish)
```

## 2. Components

### 2.1 Store
A relational database the product owns (see `data-model.md`). It is independent of page code and of any host: the lesson of the Muse-space journal is that content held inside a non-shareable container is trapped. The store must be exportable in full (NFR-1).

### 2.2 MCP server
The single write path (FR-4). Exposes the tools in `mcp-tools.md` over MCP with per-user authentication (FR-5). Assistants never touch the database directly. Scheduled-run credentials receive a restricted tool set: gather + create-draft + list only — no publish, no delete (NFR-5, enforced by the server, not by prompt text).

### 2.3 Public page
A server-rendered or static-generated front end that reads published data only. It contains no write controls (FR-18). It may be rebuilt or re-hosted freely; the store does not move when it does. Hosting choice is deliberately left open in v1 (candidates assessed 20 Nov 2026: ChatGPT Sites — rejected as the store because an outside assistant cannot write to it; Google AI Studio → Cloud Run with Firestore — viable; Replit / Hostinger self-host — viable). The stack ruling goes in `decisions.md` before implementation starts; the architecture does not depend on it.

### 2.4 Sources
- **GitHub** (v1): API reads of commits, merged PRs, closed issues, new repos, grouped by repo + period (FR-11).
- **Conversation** (v1): the assistant drafts from user statements via the MCP tools (FR-10). No scraping of chat stores.
- **Later candidates:** calendar, course platforms (no open API today — do not promise).

### 2.5 Scheduler and drafting agent
A nightly job wakes an agent with the restricted credential. The agent gathers the window's activity through MCP, applies the drafting rules (FR-8), and saves drafts. Drafting model: low-cost tier (NFR-3). The weekly resume recomposition is a separate scheduled pass with the stronger model, writing a new resume *version*; the prior version is kept.

### 2.6 Review loop
Review happens in conversation with whichever assistant the user is talking to. The assistant lists drafts (MCP), the user approves / edits / deletes, the assistant calls the matching tool with its full-access credential. Approval publishes immediately (FR-9).

## 3. Key flows

**Nightly:** scheduler → agent wakes → `get_activity(window)` per source → draft composition → `create_draft` × n → run record saved with counts → user notified in conversation.

**Approval:** user in chat → assistant `list_drafts` → user rules → `publish_entry` / `update_draft` / `delete_draft` → public page shows the change on next read, no rebuild.

**Resume:** weekly (or on approval of significant material) → agent reads published entries + base resume facts → composes ≤550 words, replacing weaker lines → `set_resume` as a new version → page shows the new version.

## 4. Trust boundaries

- Public page: anonymous read of published rows only.
- MCP full-access credential: the user's assistants, in conversation.
- MCP restricted credential: the scheduler's agent; draft-create only.
- Source tokens (GitHub): read-only scopes, stored as secrets outside the repo.

## 5. Open stack questions (for the stack ruling)

1. Host for MCP server + page (Replit vs Hostinger vs Cloud Run) — decide on cost, MCP transport support, and ops weight, weighted for small-business economics (D-010): at the planning scale (≈30,000 payers by Year 3) the deciding factor is the owner's ops burden and fixed monthly cost, not per-user hosting cost, which is small on every candidate. The MCP server needs an always-on process and a scheduler; a host that cannot run both is out.
2. Database (SQLite-class file DB vs Postgres vs Firestore) — decide on export ease and multi-tenant path.
3. Drafting models (low-cost daily / stronger weekly) — decide on measured cost per run on the owner's data.
4. Scheduler (host cron vs platform automation) — decide with the host.
