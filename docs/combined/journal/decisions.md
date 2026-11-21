# Decision Log — Accomplishments Journal

Newest first. Each entry: the ruling, who ruled it, when, and what it rests on. Amendments are new entries that name the entry they supersede.

## D-010 — Evidence-grade market numbers replace the first-pass figures (20 Nov 2026, research; amends D-001 and D-006)
A second research pass, restricted to government data (BLS, JOLTS), company filings and disclosures (OpenAI, Microsoft/LinkedIn, Upwork, Fiverr), Pew, and Gallup, revises the sizing:
- TAM (top-down, global AI payers at $144/yr): $7.2B floor, $8.5B including business payers. The proven pool is ChatGPT only (>50M consumer subscribers disclosed Feb 2026); Claude/Gemini payer counts are not disclosed anywhere, so the pool is a floor.
- SAM: top-down global central $2.16B; bottom-up US central $0.87B (6.04M users). **The US bottom-up figure is the planning SAM** — a US-first launch fishes there.
- SOM (Year-3 ARR): both funnels converge at **$4.3M central** (≈30,000 payers × $144), range $0.7M–$12M. The first-pass $10–15M central is demoted to the high case.
- Approach consequences: small-business economics (low fixed costs, no venture-style spend); distribution is a first-class workstream (public pages as the channel; app-directory listing when the MCP server stands; Carrd's ~52k payers in ~5 years with zero marketing is the benchmark); segment posture — Employees are the retention bet but carry the softest assumption (their AI-payer rate is measured by no hard source), Freelancers are the most provable segment while their platforms' filed volumes are flat/down ("freelancing is exploding" is not supported), Job Seekers are a door, not a home.
- The $12/month test price (D-006) stands; this pass was computed at $144/yr.

## D-009 — Links and bounded media are in v1 (20 Nov 2026, owner)
Any entry can hold a list of labelled links (evidence / reference / video) and media, attachable in conversation on drafts and on published entries (FR-23…FR-25). Bounds: images only are uploaded, into product-owned storage, with alt text and caption; video is linked or embedded from its existing home, never uploaded. Rationale: an entry that points at the thing it claims, with a picture of the shipped thing, is the proof a recruiter can check at a glance; bounds keep the store light and the export clean.

## D-008 — Open: stack ruling (before implementation) — superseded for the combined product by C-015 (the journal inherits the My Own Making stack unless the host fit test forces a ruling)
Host, database, drafting models, and scheduler are **not yet ruled**. Candidates and trade-offs are in `architecture.md` §5. The first implementation prompt must not guess these; it works on the store + MCP layer against a local database until the ruling lands.

## D-007 — Validation gates billing (20 Nov 2026, owner direction + research)
No payments or public signup until the `validation.md` test passes its proceed signals. Billing, if it comes, is monthly-only at the $12 test price.

## D-006 — Test price $12/month (20 Nov 2026, Muse recommendation, owner to confirm) — superseded for the combined product by C-012 ($15 per month is the modelled test price; founding testers keep $12 for year one; no price is proven)
Above the deflated tracker band ($0–$7) on the strength of the drafting + employee + recruiter value legs (`build-brief.md` §2); below resume-tool prices ($9–$29, episodic). The price is a hypothesis tested by `validation.md`, not a launch price.

## D-005 — Model split (20 Nov 2026) — superseded for the combined product by C-014 (BYOK per #83–#88 governs; BYOK is not a v2 candidate there)
Low-cost model for daily drafting; stronger model only for the weekly resume pass. Model choice is configuration, not code (NFR-3). Bring-your-own-key is a v2 candidate.

## D-004 — GitHub is the first source (20 Nov 2026)
Its API is open today. Course platforms and calendars have no open door; conversation statements cover them in v1 (FR-10, FR-11).

## D-003 — MCP server is the write door (20 Nov 2026)
All assistant writes pass through the product's own MCP server (`mcp-tools.md`). Any MCP-capable assistant can serve the user; the product is not tied to one assistant vendor. A scheduler, not MCP, wakes the nightly run; the run's credential cannot publish or delete (NFR-5).

## D-002 — The store is product-owned and exportable (20 Nov 2026)
The journal's data lives in a database the product owns, independent of page code and host, with full JSON export (NFR-1). Root cause: the reference journal was built as a Muse space whose interactive data cannot be published or shared — the content was sound, the container trapped it.

## D-001 — Build, owner as first customer (20 Nov 2026, owner)
Build the product form of the accomplishments journal. The owner's existing journal is customer one's content and the acceptance reference (`srs.md` §5). Market evidence (20 Nov 2026 research): real behaviour, small market, weak standalone business — TAM central ≈ $6B, SAM central ≈ $1.5B, realistic 3-year SOM $3M–$30M ARR; classification "a feature with a personal-tool origin that could become a niche prosumer product." The build proceeds on the first-customer case even at the low end.
