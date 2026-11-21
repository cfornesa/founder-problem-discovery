# Host fit test report — Appwrite versus the current host (Prompt D)

Date: 20 November 2026. Status: GRADED REPORT. It makes no host ruling. The ruling is the owner's.
Base: branch `claude/combined-testing-addendum` at `a553ac2` (not merged into main when this report was cut).
Test claim: the fold of the journal feature set into My Own Making is a TEST CLAIM (C-001).
Ruling deadline this report serves: **before the first outside payer.** It is not any plan term end.
Standing lesson: the AugmentrART split-host period (two serving paths, weeks of cutover gates) must not repeat. One store, one host, from day one.
Style: plain English (ASD-STE100).

## 0. What was and was not done (read this first)

- **No hands-on test ran on Appwrite.** No resource named `mom-fit-test-` was created. No AugmentrART staging or production resource was touched.
- Reason: no signed-in Appwrite console session exists on this machine. The Claude in Chrome extension was not connected. The built-in browser opened `cloud.appwrite.io/console` and was redirected to the public site `appwrite.io` (no session). The sign-in rule says: use existing sessions only, never sign in, never sign out. So every item that needs the console is graded from documentation, and the hands-on step is named as the fallback.
- Channel note: `https://cloud.appwrite.io/v1/health/version` answered HTTP 200 from this machine on 20 Nov 2026. So the API host is reachable from here. This differs from the known home-internet block. The block is therefore not the cause of the gap. The missing sign-in is.
- Channels used: (a) Appwrite public pricing page and docs, read live; (b) Replit public pricing page and docs, read live; (c) repo documents (decision log, architecture amendment, journal architecture, cost model v1, `package.json`).
- Grade rule used: CONFIRMED = observed by a test or stated plainly by the vendor and the repo. LIKELY = vendor documents support it, not tested. UNVERIFIED = not settled by any channel I had.
- Nothing here is tested on a live Appwrite project. No grade is CONFIRMED for a behaviour that needs a test.

## 1. Facts about the current app (repo)

- `package.json`: Node 22, **Express 5.3**, `@clerk/express`, `pg`. The app is one Express process (`src/server.js`) with a Postgres driver.
- This matters for every question: Appwrite Sites does not list Express as a supported SSR framework (see Q3). Appwrite Functions use their own handler shape (`async ({ req, res, log, error })`), not an Express server.

## Q1. MCP door

**Question.** Can Appwrite serve an authenticated MCP endpoint (Site SSR mount and Function mount) with the three ruled credential tiers, the restricted tier able to draft but not publish or delete, enforced at the handler?

**Grade.**
- Function mount: **LIKELY**.
- Site SSR mount: **UNVERIFIED**.
- Tier enforcement at the handler: **LIKELY** (it is application code on any host).

**Channel.** Appwrite docs for Functions, Sites, execution, and API keys. No live test.

**Evidence.**
- A function gets a public domain (`.appwrite.run`). It accepts GET, POST, and other methods, with paths, headers, and body (`req.bodyJson`). So a short request/response MCP exchange (POST, JSON) fits.
- A domain execution cannot run longer than **60 seconds**, even for a stream. A long-lived server-push stream (the optional GET SSE of streamable HTTP) ends at that limit. Stateless request/response MCP is not affected.
- Domain executions arrive as guests. The function needs "Any" execute permission for the domain to work. So **all authentication must be inside the handler.** This matches the ruling (tiers checked in the handler for every call). It means the three tiers are bearer tokens checked against hashed rows in the store. That is plain code and needs no Appwrite feature.
- The docs say nothing about instance affinity or state kept between executions. MCP session state, if used, must sit in the store. A stateless design avoids the issue.
- Sites: Cloud timeout is 30 seconds (also the maximum). The docs list SSR frameworks (Next.js, Nuxt, SvelteKit, Astro, Remix, TanStack Start, Angular, Jaspr). They give no generic "run my own Node HTTP server" mode. Express is not in the table. A Site mount therefore means a framework route. I found nothing that confirms or rules out it.
- No request or response body size limit is stated for Functions or Sites. The largest MCP payload is unknown.
- Design effect (open for the owner): C-020 says the MCP door mounts **in the same app process**. On Appwrite the only documented mount for plain Express-style code is a Function. A Function is a second deployable beside the app, on the same host and the same store. It is not a second host and not a second store. Whether that meets "same app process" is a ruling question, not a test result.

**Fallback.**
1. Owner runs the console steps over LTE (or Muse hosts the browser while the owner drives): create `mom-fit-test-mcp` Function (Node 22), set domain, execute permission "Any", deploy a 40-line handler that checks a bearer token against three fixed hashes and returns 403 for `publish_entry` and `delete_entry` on the restricted token.
2. Call it with the three tokens from a MCP client. Pass line: restricted can `create_draft`, gets 403 on publish and delete; `resume` reads published rows only; full does all.
3. For the Site mount: deploy a minimal SvelteKit or Next.js route with the same handler. Record whether it holds under 30 seconds.

## Q2. Timed jobs

**Question.** (a) Can a timed Function run the full My Own Making pipeline inside time and memory limits at cost-model run sizes? (b) Can it run the nightly drafting run and the weekly resume pass at journal scale?

**Grade.**
- (a) scheduled run: **LIKELY**. User-pressed manual run through a synchronous call: **UNVERIFIED**.
- (b) nightly and weekly jobs: **LIKELY**.

**Channel.** Appwrite Functions docs, Appwrite compute billing page, `docs/cost-model-v1.md`. No live test.

**Evidence.**
- Function timeout maximum: 900 seconds (15 minutes). Scheduled and async executions have no cap beyond the configured timeout.
- Synchronous paths are shorter: a domain request is cut at 60 seconds; the Create-execution call with `async=false` at 30 seconds.
- Memory/CPU tiers: 512 MB / 0.5 CPU (default) up to 4 GB / 4 CPU. Changing the default needs the Pro plan on Cloud.
- Run shape in the cost model: 13 free RSS fetches plus 3 AI calls typical, 5 at most (stages B, D, E). The cost model records cost per run, **not run time or memory.** I have no recorded duration. So fit inside 60 seconds is unproven, and fit inside 900 seconds is very likely.
- Schedule: cron down to one minute. On the Free and Education plans the interval must be 60 minutes or more, and a run may start up to 5 minutes late. Nightly and weekly jobs meet both limits.
- Plain-function seam (C-023, seam 3): `runForUser` style functions can be called from a Function's schedule. No change to the function shape is needed.
- Journal scale: one user's nightly drafting is one GitHub activity read plus a few cheap model calls. The weekly resume recompose is one stronger-model call. Both are small against 900 seconds.
- Design effect: a user pressing "Run" today gets a result from one request. On Appwrite the safe pattern is: the button starts an **async** execution and the page polls the run record. That is an app change in the transport adapter, not a rebuild.

**Fallback.** Owner or Muse deploys `mom-fit-test-run` (cron `*/60 * * * *` off; one manual async execution) running the real `runStagedGeneration` against a throwaway profile. Record wall time, peak memory (Appwrite execution log), and call count. Pass line: wall time under 120 seconds at 512 MB for a typical run. If it is over 60 seconds, the async pattern above is mandatory.

## Q3. Public page live

**Question.** Can an Appwrite Site serve the public portfolio live from the store, with no rebuild per entry change, honouring published AND page-on and the single 404?

**Grade.** Via a **Function** serving HTML: **LIKELY**. Via an Appwrite **Site** with the current Express code: **UNVERIFIED** (a port is needed).

**Channel.** Appwrite Sites and Functions docs; `src/server.js` and `src/public-pages.js` imports.

**Evidence.**
- Sites with SSR render at request time and stream responses. A request that reads the store each time needs no rebuild per entry change. This part of the claim is supported by the docs.
- The existing public pages are already server-rendered HTML from Express (`renderPortfolio`, `renderPublicProject`, `renderNotFound`). A Site would need them rewritten as framework routes. That is a rebuild of the serving layer for one surface. It breaks the seam promise ("swap by configuration only") for that surface.
- A Function can return the same HTML (`res.text`, content type `text/html`). Both-acts rule and single 404 stay application code (same `renderNotFound`), so they carry over unchanged.
- A Function on a public domain has a 60-second cap and cold starts. No cold-start number is documented. A cold start would show on a public portfolio link.

**Fallback.** Owner or Muse deploys a Function that imports `renderPortfolio` and `renderNotFound` against a throwaway Postgres copy. Test: page off → 404; page on and nothing published → same 404 body (byte compare); one entry published → appears on next request with no deploy. Time the first request after 15 minutes idle.

## Q4. Image storage

**Question.** Can Appwrite Storage hold entry images behind the storage seam (put/get by storage key), public read only for images on published entries on a switched-on page, private otherwise?

**Grade.** **LIKELY**.

**Channel.** Appwrite Storage docs (permissions, buckets, file tokens), pricing page.

**Evidence.**
- Default access is none. Permissions exist at bucket level and at file level (file level only if "File Security" is on). So private by default is native.
- Sharing publicly without opening the bucket: file tokens (secret URLs, optional expiry). A "role:any read" permission also exists in the permissions page. I did not read that page.
- Two ways to meet the rule "public only when published AND page on":
  1. **Proxy through the handler** (recommended for the seam): bucket stays fully private. The public page handler checks the both-acts rule, then reads the file with a server key and streams it. `put(storage_key)` and `get(storage_key)` map to the Storage API. Nothing host-specific leaks above the module.
  2. Flip file permissions or tokens on publish and unpublish. This needs a state change on every page switch and is easy to get wrong. I do not recommend it.
- File size limit: 5 GB on Pro. Storage included on Pro: 150 GB. Overage: $2.80 per 100 GB.
- Seam check: all calls sit in one small put/get module, so a swap is a module replacement. This is the same cost on any host.
- Replit comparison: App Storage is $0.015 per GiB-month, $0.05 per GiB transfer.

**Fallback.** Owner or Muse creates a private bucket `mom-fit-test-img`, uploads one image, checks that an unauthenticated GET returns 401, then checks that the handler-proxy route returns the image only when the both-acts rule holds.

## Q5. True cost

**Question.** True monthly cost on Appwrite and on Replit at 1, 100, and 1,000 users, on prices read live.

**Grade.** Appwrite: **LIKELY** (plan prices CONFIRMED live; usage figures are estimates). Replit: **UNVERIFIED** for the database line (price not stated on pages I could read), **LIKELY** for the rest.

**Channel.** `appwrite.io/pricing` (rendered in the built-in browser), Appwrite compute billing doc, `replit.com/pricing`, Replit deployment-pricing and storage billing docs, cost model v1.

**Prices read live (20 Nov 2026).**

Appwrite:
- Free: $0. 2 projects. Projects paused after 1 week of inactivity. 1 database, 1 bucket, 2 functions per project.
- Pro: **$25 per month** per organisation. 1 project with dedicated resources (extra project $15). Unlimited databases, buckets, functions, Sites. 3.5 M executions, 1,000 GB-hours, 2 TB bandwidth, 150 GB storage, 200 K MAU, 1.75 M reads and 750 K writes (serverless). Daily backups. No pausing.
- Native PostgreSQL (needed for the ruled "standard SQL and connection string" seam): paid plans only. Dedicated tiers: Starter $10/mo (1 core, 1 GB), Standard $20 (2 cores, 2 GB), Standard Plus $49. Pro includes **$10 per month of database compute credit**.
- GB-hour overage: pricing page says $0.06; the compute billing doc says $0.09. **The two Appwrite pages disagree.** I use $0.09 as the higher figure; it does not change any number below.
- **Education plan:** free; "six months from the day you join"; 2 projects with Pro resource limits; GitHub Student Developer Pack verification; **"you may not use the Education plan for any non-educational or commercial purposes"**; at term end the organisation is disabled until a plan is chosen. Whether native PostgreSQL is available under Education is not stated.

Replit:
- Core: $20 per month ($18 billed annually). Pro: $100 ($90 annual). Starter: free, no price shown.
- Deployments (docs): Autoscale $2 per month base + $0.60 per million compute units + $0.40 per million requests. Scheduled $2 per month + $0.60 per million units. Reserved VM: shared 0.5 vCPU / 2 GB $15; dedicated 1 vCPU / 4 GB $35; 2 vCPU / 8 GB $50. Compute units: 1 CPU-second = 18, 1 RAM-second = 2 (per the docs wording).
- Production PostgreSQL: billed on compute time and storage; **dollar rates not stated** on any page I read. Database storage limit 100 GiB paid. Idles after 5 minutes.
- Credits included in Core: not stated on pages I read.

**Assumptions for the estimates.** Every number rests on these. Replace them with measured values when Q2 runs.
- 30 platform runs per user per month plus 30 nightly drafting runs; each about 60 seconds at 0.5 GB / 0.5 CPU (unmeasured). 1,000 users: about 500 GB-hours. 100 users: about 50. 1 user: under 1.
- Executions: under 150,000 even at 1,000 users. Inside Pro's 3.5 M.
- Database: Starter-size Postgres up to 100 users; Standard-size at 1,000 users (assumption, not measured).
- **Excluded on both hosts:** AI token spend. Cost model v1: about $0.19 per platform-paid user per month typical. Same on any host: about $0.19, $19, $190 at 1, 100, 1,000 users.
- Excluded: payment processor fees, domain, Clerk, image storage (small at journal scale).
- Replit assumes a paid plan is required to publish (not confirmed on the pages read) and one always-on server.

**Estimated monthly host cost (without AI tokens).**

| Users | Appwrite (Pro) | Replit |
|---:|---|---|
| 1 | **$25** ($25 Pro; Starter Postgres $10 covered by the $10 credit) | **$24 to $37 plus database.** Core $20 + Autoscale $2 + Scheduled $2 = $24; with Reserved VM shared ($15) instead of Autoscale, $37. |
| 100 | **$25** (compute inside the 1,000 GB-hours) | **$24 to $37 plus database.** Compute-unit use is cents. |
| 1,000 | **about $35** ($25 + Standard Postgres $20 − $10 credit) | **about $57 to $68 plus database.** Core $20 + dedicated 1 vCPU VM $35 + Scheduled $2, plus about $11 of scheduled compute units (estimate). |

Reading the table honestly:
- The two hosts are within about $30 of each other at every size. At the planning scale, the cost model and journal architecture both say host cost is not the deciding factor. Owner ops burden and risk are.
- The Replit database line is the only gap. Appwrite's Postgres line is stated. Until the Replit Postgres price is read, the Replit column is a floor.
- The Education plan is $0 but **cannot carry an outside payer** (non-commercial clause). The first outside payer forces Pro at $25. The student term end (about 21 Mar 2027) is a second reason it cannot be the home.

**Fallback.** Owner reads the Replit billing page signed in (Billing, Usage) for the last full month: Postgres compute and storage lines, and what Core credits cover. Owner reads Appwrite Billing for the AugmentrART staging org to confirm plan and credits. Replace the estimates after Q2 measures run time.

## Q6. Smallest migration path, and its rollback

**Question.** If the fit passes, what is the smallest migration path from Replit while data is small (about 110 profile versions, about 76 journal entries as content, plus weeks, sets, and usage rows)?

**Grade.** **LIKELY** (data volume is trivial; the unproven parts are Q1 to Q4).

**Channel.** Repo (`pg` driver, Express, Clerk, `db-schema.js` `ensureSchema`), Appwrite PostgreSQL docs, decision log C-023 seams.

**Evidence and path.** The store is already Postgres. Appwrite offers hosted Postgres with a TLS connection string, so the database seam holds. The data set is small enough to move in one dump.

Order of moves:
1. **Prove before moving.** Run Q1 to Q4 fallbacks in the staging project. Run the C-023 export/import/diff proof on Replit data (export a user, import into an empty database, diff, no residue). Stop if any item fails.
2. **Leave the Education org for production.** Create a Pro organisation (or upgrade) before any outside payer. Education forbids commercial use.
3. **Provision.** Native Postgres Starter. Production project. Secrets from the `.env.example` names.
4. **Build the transport adapter only.** An Appwrite Function handler that calls the existing Express routes' logic, plus the async run button and the image put/get module. No change to `runForUser`, validation, or the store module.
5. **Dry-run copy.** `pg_dump` from Replit Postgres; restore into the new database; compare row counts per table and the per-user JSON export diff.
6. **Freeze and cut over.** Short write freeze on Replit (maintenance banner). Take the final dump. Restore. Change the connection string, the Clerk allowed origins and domain, and the schedule trigger. One serving path at a time: Replit serves until the switch, Appwrite serves after. Never both.
7. **Watch.** Keep Replit up, read-only, with its database untouched for a fixed window.
8. **Retire Replit** only after the window passes.

**Rollback.**
- Before step 6: nothing changed in production. Delete the test resources.
- After step 6, inside the window: point the connection string, domain, and schedule trigger back at Replit. Replit data is as it was at the freeze.
- **Point of no return:** the first user write accepted on Appwrite after cutover. After that, rollback needs a reverse dump from Appwrite into Replit first, or the writes since cutover are lost. Mitigation: keep the freeze short, and run rollback only before outside payers exist. Today none exist, so the point of no return costs little.

**Fallback.** If a Q1 to Q4 step fails, the path stops at step 1 and Replit stays.

## Showstopper verdict

**None.** Namespaced test resources can be created in principle, and a channel to Appwrite exists (API health 200 from this machine, public docs). The missing signed-in session made the hands-on steps UNVERIFIED. It did not make the test pointless.

## Host recommendation the evidence supports

This is the evidence read, not a ruling.

**Evidence supports staying on Replit as the default (C-015) until the Appwrite fallbacks pass.**
- Replit has the product running today: the Express app, the scheduled pipeline, and the always-on server are proven. Appwrite has no proof for any of the four serving items (Q1 to Q4).
- Appwrite does not fit the current code as it stands. It needs a transport adapter, an async run pattern for runs over 60 seconds, and a Function-based public page. This is small but it is real work, and it adds a second deployable beside the app.
- Cost does not separate the hosts (Q5). Appwrite is about $25 to $35; Replit is about $24 to $68 plus a database line I could not read.
- Appwrite's strengths: a stated Postgres price, a $10 database credit inside Pro, and no always-on VM to size.

**Why the alternative lost.** Appwrite lost on proof, not on cost or capability: no hands-on test, no documented mount for an Express app, and a 60-second cap on the sync path the Run button uses today.

**What new evidence would change this.**
- Q2 fallback shows a typical run under 60 seconds, so no async change is needed.
- Q1 shows a Function MCP mount works with the three tiers, and the owner rules that a Function counts as "same app process".
- Replit's real monthly bill (including Postgres) is far above the $57 to $68 range.
- A Replit limit appears that blocks the MCP transport or the nightly job (this is the C-015 trigger).
- Appwrite documents Express hosting on Sites, or a body size and cold start figure that clears Q3.

## Test resources and credentials

None created. No throwaway credentials exist.

## Open items for the owner

1. Run the fallback steps over LTE, or have Muse host the browser while the owner drives, then update Q1 to Q4 grades.
2. Read the Replit signed-in billing page for the Postgres rates and Core credits.
3. Rule whether a Function mount counts as "same app process" (C-020).
4. Plan the move off the Education organisation before the first outside payer. The Education term ends about 21 Mar 2027 and forbids commercial use.
