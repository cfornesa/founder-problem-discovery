# Your Kind of Change — Phase 4 Deletion Build: Design Note v1

Status: ruled by the owner 13 Nov 2026 (Option A, in full framework): Round 1 of the post-merge simulations finishes, the deletion build goes next, then testing resumes. The build is inserted BEFORE the original Build 2 (reach line) in dependency order, because valid testing depends on it: steward rounds need true isolation, and a round currently ends in restore-and-log rather than a clean delete. Grounds: GDPR erasure and storage-limitation duties, plus the product's own data-sovereignty mission. The AI Act was weighed and set aside as the weaker ground (its weight is records/transparency); the build does not rest on it.

## The four acts
1. **Delete one problem** — from the latest set version only (older versions are read-only history; deleting from them would rewrite history). The problem's options, decisions, ratings, and option-tool rows go with it. Signal-ledger rows tied to that problem go too: a deleted problem must not steer future generation as a ghost. The profile itself is untouched.
2. **Delete one set** (a week version) — all its problems and their child rows, and ledger rows tied to those problems. If the deleted version was the latest, the earlier version of that week becomes latest; if it was the only version, the week is gone. Run usage is NOT refunded: the confirm text says so in plain words ("This does not restore runs."). Runs were performed; the monthly count is a record of performance, not of storage.
3. **Delete a project** — Part 3's cleanup removed a project through the UI, so a form of this act exists. Step 0 of the build verifies whether it removes the full row set (project, project_tools, project_tags, public listing). The build completes it if partial; if already complete, it only proves it.
4. **Delete all my data** — one act in Settings. It removes every app-database row keyed to the user: profile and its versions/proposals/follow-ups, tools, sets/problems/ratings/decisions, ledger, projects, public profile and answers, run settings, usage rows. Confirm text names what goes and is honest about two edges: backup copies held by the host leave on the host's own cycle, and the sign-in identity at the auth provider is handled by a named sub-step — Step 0 reports how identity is stored and whether the existing integration can delete the provider user; if it cannot, that sub-point stops and returns to the owner rather than shipping a half-erasure in silence.

## Interaction form (all four acts)
Press → a plain confirm that names the scope and says the act cannot be undone → confirm → a done state is shown. No typed-name ritual (load rule). Each act works on the user's own data only; the server checks ownership on every delete, as it does on every read.

## Consistency rule
The learning surfaces (Backlog, Interest Gauge, Graph) and the set views are computed from stored rows. Deletion therefore needs no surface code of its own: a deleted row is absent, and absence is already the product's standing rule. The build's proofs must show each surface after a deletion, not only the tables.

## Retention statement (for Build 4's proof page to carry later)
Data is kept while the account lives. A user may delete a problem, a set, or a project at any time, and may erase all app data at any time. Nothing in this build sets a silent expiry; retention is the user's act, not a timer. Build 4's page may state exactly this and no more.

## Change for existing users and must-not-break
Existing users gain the four acts; nothing about their stored data changes until they act. Old sets render as before. The monthly run allowance, cadence, versioning, and the choice system are untouched. Phase-close rule applies: the build's issue closes only after merge, publish, and deployed acceptance (a live delete sighting on the test account, inside a simulation round's clean-up, is the natural acceptance form).
