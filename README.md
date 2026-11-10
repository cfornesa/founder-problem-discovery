# Founder Problem Discovery

Working label only. The product name is not decided.

A weekly tool that gives a founder problems that need their specific mix, from this week's real events, with a first move they can do in under two hours.

## Document map

Root:
- `AGENTS.md` — single source of truth for how any agent works on this project.
- `CLAUDE.md` — Claude Code pointer to `AGENTS.md`.
- `DESIGN.md` — design constitution.

`docs/`:
- `docs/01-product-brief.md` — why.
- `docs/02-product-shortlist.md` — what first.
- `docs/03-business-plan.md` — viability and gates.
- `docs/04-srs.md` — build specification.

The MVP build proceeds in one-week iterations. Payments and public launch wait for the launch gate in `docs/03-business-plan.md` §10.

## Run and database checks

- Local work may use a repo-root `.env` file. Hosted work uses platform environment values and must not require a physical `.env` file.
- Run `npm run db:check` to prove the database target and schema without printing the connection string.
- Replit development and production databases are separate. Never copy a development `DATABASE_URL` into deployment secrets.
