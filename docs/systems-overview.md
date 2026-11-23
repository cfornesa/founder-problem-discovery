# Systems Overview

Drafted November 13, 2026 for the owner's review. Updated November 15, 2026 for the Phase 4 built state. Current behavior is based on `src/server.js`, `src/learning.js`, `src/graph.js`, `src/profile-loop.js`, `src/db-schema.js`, and the Phase 2 acceptance record in [issue #7](https://github.com/cfornesa/founder-problem-discovery/issues/7#issuecomment-6848116369).

## One run

The scheduler tick and the Run button both call `runForUser`. It checks the saved profile and settings, then searches public topic and geography queries for recent articles. If the article pool is too small or lacks three places, the run stops before it counts against the 30-run monthly allowance and before it advances the run window.

The run sends articles and profile facts to generation. Each AI call reserves money against the monthly money cap. Actual spend is added when usage is returned. Generation may retry with repair instructions. Spend covers every generated candidate, including candidates later dropped or not selected. Once the article pool passes, the run counts against the 30-run allowance and can advance the window; a later failed press is not refunded.

The system validates and combines candidates. Selection chooses a variable set, normally up to 12 and at least 4, that meets lane and geography rules. When steering is active, it reorders selection within the existing candidate pool. It does not create or bill surplus problems. The selected problems, their three role options, and up to three problem-level sources are saved as a version of that week's set. A set can be partial.

## State and learning

Each run in a cadence window is a version. Actions apply to the latest set. **Sets** can read version history. The **Backlog** and **Interest Gauge** read only the latest version of each window. The Backlog contains only untouched problems. A decision, a rating of any value, or a Not me mark removes a problem from it. Gauge items and Backlog items do not overlap.

The signal ledger records signals from choices, ratings, reasons, and profile answers. The learning pass reads stored rows when requested. It groups tags and intents, compares stated profile signals with kept choices and ratings, and returns the Gauge rows. The computed Gauge is not saved as a separate result.

The profile loop keeps profile versions, proposals, follow-up sets, answers, and signals. It can offer an initial question set and at most one follow-up set per week. A skipped answer adds no answer signal and is not treated as negative. After a scheduled follow-up set is answered, the system may determine a proposed profile-share degree. It presents the current value, proposed value, and reason. It applies the proposal only if the user accepts. The user-controlled share value ranges from 50 to 90 and is not reset automatically.

## Computed reads

The learning pass and graph read both compute from stored rows at read time; neither computed result is stored. The Gauge can reflect the latest signals without a second copy to reconcile. The cost is repeated database reads and computation when the views load.

The graph read joins set versions, problems, options, decisions, ratings, sources, edits, signals, and profile data. It derives links such as picked, passed over, related by tag, and tied to profile signals. The Graph page shows a title-only accordion and filters. It draws no graph canvas and makes no model call at view time. Each problem also has a dedicated detail page. The read stays current with saved rows, at the cost of rebuilding the relationships on each request.

## Profile input, projects, and reviews (Phase 4)

Profile reads are logged in `profile_draft_log` with counts and outcome classes only, never text. File sets are processed in memory and never stored. Links and photos live in `owner_links` and `owner_photos`; the caps (5 links, one photo) are enforced in the schema as well as in the routes. Photo bytes are served through app routes, and a private owner's photo does not resolve at its public address.

Project improvement and website review acts draw from one shared monthly review pool, recorded in `review_acts` when the act's model call is made. Website review snapshots live in `website_reviews`. The review fetcher resolves each address through a public DNS-over-HTTPS resolver, validates the public answers against the private-address blocklist, and connects to a validated public address with the hostname as the TLS identity. It never uses the system resolver. Each address records its outcome class in the snapshot.

## Limits and where complexity lives

- **Runs:** 30 per user per month. The monthly money cap is a separate guard. Its default is $0.20 and `AI_MONTHLY_CAP_USD` can set it.
- **Sources:** no more than 3 saved per problem.
- **Profile share:** 50–90. Only an accepted proposal changes it.
- **Steering:** starts at 10 current decisions. The user can turn it off.
- **Follow-up:** at most one follow-up set per week.
- **Profile reads:** 8 per user per month; the first read while creating a profile is free. One file set is one read.
- **Reviews:** one shared pool, 100 acts per user per month on the free plan (decision D7). A website review that reads no page spends nothing.
- **Appearance:** day, night, or system, stored per account; system is the default.

The complexity sits in three places. Version scope decides which set a read or action uses. Consent state controls whether a proposed profile change is applied. Accounting identity ties spend to every generated candidate, even when the candidate is dropped or not saved.

## Trace limits

This overview does not specify the live test accounts, external scheduler configuration, deployed money-cap value, or the detailed Form 2a acceptance history beyond the cited issue record. Those facts were not verified from this repository.
