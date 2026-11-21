# Build Brief — Accomplishments Journal (working name)

**Status:** v1, 20 Nov 2026. Owner-ruled direction: build, with the owner as first customer.
**Companion docs:** `srs.md` (requirements), `architecture.md` (system shape), `data-model.md`, `mcp-tools.md` (tool contracts), `decisions.md` (ruled decisions), `validation.md` (market test).

## 1. What this is

A personal accomplishments journal that writes itself from the work.

An AI assistant the user already works with gathers context about the user's work, drafts accomplishment entries, and the user reviews and approves them in conversation. Approved entries appear at once on a public page: a living resume and proof-of-work journal with dated entries, tags, search and filters, milestones, a one-page resume view, and a short methodology page.

The user shares one link with employers, recruiters, clients, and collaborators. The page shows progress, judgment, and taste as they accumulate.

## 2. Why it can charge

The page alone is worth near zero. Free page builders exist (Carrd at $19/year, Notion Sites free, LinkedIn free).

The charge rests on three legs:

1. **The drafting.** Entries are a by-product of work the user already does with an AI assistant — including agentic work (directing agents, decisions, verification) that no commit log captures. The user does almost no extra work.
2. **Employee value.** The record serves performance reviews, promotion packets, and manager one-to-ones, with no review-season scramble.
3. **Recruiter value.** A recruiter or client gets a live, dated, tagged record instead of a static file. It cuts their screening work.

**Test price: $12/month**, monthly only at launch. Anchors: resume tools hold $9–$29/month during a job search; accomplishment trackers cluster at $0–$7/month and carry no drafting; the owner's prior price work on a sister product landed at $15 flat with rivals at $10–$19. The price is a hypothesis. `validation.md` states the test and the kill signals.

## 3. Customer one

The owner is the first customer. His existing journal (built as a Muse space, not publicly shareable) is the reference implementation for content, rules, and taste:

- ~76 entries across 25 dated days, Oct 2025 – Nov 2026 content plus pre-Dec 2025 milestones.
- Lanes/tags include Coursera, WGU, Projects, Agentic Work, Artificial Intelligence, Decision, Research, Exploration, Taste.
- Outcome-oriented writing: lead with the outcome in plain English; technical names stay, with a short plain gloss.
- Employer-safe framing: no "startup" identifier on the audit surface; project work is labelled "Projects" with "Agentic Work" / "Artificial Intelligence" tags.
- Resume view capped at ~550 words (one Word page); new material replaces weaker lines, never grows the page.
- Public surface is read-only. All changes happen in conversation.
- Day/night mode, Day default, visitor choice stored in one cookie.

Migration of this content into the product store is part of v1 acceptance (see `srs.md`, FR-14).

## 4. v1 scope

**In:**

- One-tenant-first, multi-tenant-ready data store owned by the product (see `architecture.md`).
- An MCP server exposing the journal tools (see `mcp-tools.md`): read activity context, save drafts, list drafts, publish, edit, update resume.
- GitHub as the first activity source (open API today).
- Conversation as a source: statements the user makes in chat (course progress, decisions, rulings) become drafts via the assistant calling the MCP tools.
- A nightly scheduled run that drafts the day's entries for review. Drafts are never auto-published.
- Public page: Feed (default, newest first) with search and tag filters; Calendar from Dec 2025 with arrow navigation; Milestones with search and tag filters; Resume view; Methodology page. Read-only. Responsive. Day/night with Day default.
- Links and bounded media on entries (D-009): labelled evidence/reference/video links on any entry; images uploaded to product storage with alt text and captions; video linked or embedded, never uploaded.
- Owner's journal live on the product as the public proof.

**Out (v1):**

- Payments and signup for strangers (the validation test in `validation.md` runs first; billing is v1.1).
- Calendar and course-platform connectors (no open doors today; chat statements cover them).
- Bring-your-own-key model routing (v2 candidate; cuts model cost, as the free rival BragDoc does).
- Any social/feed features, comments, or following.
- Auto-publishing of any draft, ever.

## 5. Target user profiles (for acceptance criteria)

- **The Employee** — works with an AI assistant at a job; wants the review-season record without keeping it by hand.
- **The Job Seeker** — in an active search; wants a live link that beats a static resume.
- **The Freelancer / Builder** — shows clients and collaborators a running record of shipped work and judgment.

Every feature's acceptance criteria in `srs.md` name the profile(s) served and state what must not break for the owner's existing journal.

## 6. Order of work (dependency order)

1. Store + data model (nothing else can stand without it).
2. MCP tools over the store (draft → review → publish loop provable in conversation with synthetic entries).
3. Public page reading the store (proves the shareable surface).
4. Owner content migration (the real journal moves; the Muse space retires as the record).
5. GitHub source + nightly run (the drafting loop on real activity).
6. Validation test with outside users (`validation.md`) — gates billing and launch work.
7. Distribution, as its own workstream from step 4 on: the owner's public page as demo and case study; each user's public page built to rank and to convert its viewers; an app-directory listing once the MCP server stands. Distribution is effort, not ad spend (D-010).

## 7. What would stop this

- The validation test hits a kill signal → product claim dies; the journal stays a personal tool on the cheapest host.
- A platform (ChatGPT / Claude / Gemini) ships the full feature natively → re-rule the price claim; the MCP door and owned store still stand.
