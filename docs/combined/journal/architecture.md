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
The single write path (FR-4). Exposes the tools in `mcp-tools.md` over MCP with per-user authentication (FR-5). Assistants never touch the database directly. Scheduled jobs hold the restricted or the `resume` tier, never the full tier. Neither can publish or delete (NFR-5, enforced by the server, not by prompt text). See §2.5 and §4 (C-003).

### 2.3 Public page
A server-rendered or static-generated front end that reads published data only. It contains no write controls (FR-18). It may be rebuilt or re-hosted freely; the store does not move when it does. Hosting choice is deliberately left open in v1 (candidates assessed 20 Nov 2026: ChatGPT Sites — rejected as the store because an outside assistant cannot write to it; Google AI Studio → Cloud Run with Firestore — viable; Replit / Hostinger self-host — viable). The stack ruling goes in `decisions.md` before implementation starts; the architecture does not depend on it.

### 2.4 Sources
- **GitHub** (v1): API reads of commits, merged PRs, closed issues, new repos, grouped by repo + period (FR-11).
- **Conversation** (v1): the assistant drafts from user statements via the MCP tools (FR-10). No scraping of chat stores.
- **Later candidates:** calendar, course platforms (no open API today — do not promise).

### 2.5 Scheduler and drafting agent
A nightly job wakes an agent with the restricted credential. The agent gathers the window's activity through MCP, applies the drafting rules (FR-8), and saves drafts. Drafting model: low-cost tier (NFR-3). The weekly resume recomposition is a separate scheduled pass with the stronger model, writing a new resume *version*; the prior version is kept. This pass holds the `resume` credential: `get_journal` (published rows only) and `set_resume`, nothing else (C-003). It reads the user's profile facts in the app, under the user's own authority, not through a tool (C-007). The nightly job holds the restricted credential. Neither job holds the full credential.

### 2.6 Review loop
Review happens in conversation with whichever assistant the user is talking to. The assistant lists drafts (MCP), the user approves / edits / deletes, the assistant calls the matching tool with its full-access credential. Approval publishes immediately (FR-9).

## 3. Key flows

**Nightly:** scheduler → agent wakes → `get_activity(window)` per source → draft composition → `create_draft` × n → run record saved with counts → user notified in conversation.

**Approval:** user in chat → assistant `list_drafts` → user rules → `publish_entry` / `update_draft` / `delete_draft` → public page shows the change on next read, no rebuild.

**Resume:** weekly (or on approval of significant material) → the in-app pass (`runResumePassForUser`) reads published entries and milestones through the `resume` tier, and the user's profile facts in the app under the user's own authority (the profile is the one fact store, C-007; no profile read tool is added to the `resume` tier, C-003) → composes ≤550 words, replacing weaker lines → `set_resume` as a new version → page shows the new version.

## 4. Trust boundaries

- Public page: anonymous read of published rows only.
- MCP full credential: the user's own assistants, in conversation. All tools.
- MCP restricted credential: the nightly drafting agent. `get_activity`, `create_draft` (evidence links only), `list_drafts`, `record_run`. No `get_journal`.
- MCP `resume` credential: the weekly resume pass. `get_journal` (published rows only) and `set_resume`. Nothing else.
- Tier table: `docs/combined/architecture-amendment.md` §3 (C-003).
- Source tokens (GitHub): read-only scopes, stored as secrets outside the repo.

## 5. Open stack questions (for the stack ruling)

Inherited for the combined product: the journal uses the My Own Making stack (C-015). This list applies only if the host fit test forces a ruling.

1. Host for MCP server + page (Replit vs Hostinger vs Cloud Run) — decide on cost, MCP transport support, and ops weight, weighted for small-business economics (D-010): at the planning scale (≈30,000 payers by Year 3) the deciding factor is the owner's ops burden and fixed monthly cost, not per-user hosting cost, which is small on every candidate. The MCP server needs an always-on process and a scheduler; a host that cannot run both is out.
2. Database (SQLite-class file DB vs Postgres vs Firestore) — decide on export ease and multi-tenant path.
3. Drafting models (low-cost daily / stronger weekly) — decide on measured cost per run on the owner's data.
4. Scheduler (host cron vs platform automation) — decide with the host.
