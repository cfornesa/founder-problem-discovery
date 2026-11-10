# CLAUDE.md — Founder Problem Discovery

**Read `AGENTS.md` first. It is the single source of truth for this project.** Claude Code reads AGENTS.md natively, so this file adds only Claude-specific notes. It does not restate AGENTS.md rules. If anything here appears to conflict with AGENTS.md, AGENTS.md wins and the conflict is reported to the owner.

## Claude-specific notes

1. **Lane**: On this project, Claude Code's default lane is planning, design, architecture, documentation, and issue creation (owner's standing division of labour, AGENTS.md §5). Implementation and merges default to Codex after owner sign-off, unless the owner assigns a task otherwise.
2. **Plan mode is for rulings, not implementation**: answers to registry, decision, or design questions given in a planning conversation are rulings to record in the plan. They are never an implementation go. Implementation waits for its own task and its acceptance criteria.
3. **Prompts for humans carry no machine syntax**: a prompt a human types — above all into the product — is plain human language only. If the system needs an exact operation, the system produces it. Never hand the owner a syntax-bearing incantation to paste.
4. **Starter prompts** for other agents must be fresh and self-contained: background, repo anchor and proven setup recipe, preconditions, acceptance criteria naming the user type served, and stop rules, all inside the prompt itself.
5. **Reporting to the owner** follows AGENTS.md §7 (ASD-STE100). Keep the technical precision in the work; keep the report simple.

Design work follows `DESIGN.md`. Build behaviour follows `docs/04-srs.md`. Scope follows `docs/02-product-shortlist.md`.
