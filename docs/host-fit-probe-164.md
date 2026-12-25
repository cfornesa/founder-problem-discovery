# Host fit probe 164

Branch: probe/host-fit-164
Base: 5f0728624df660f6b51bcb0e534a34a0f39ede60

Development workspace only. Tokens by name are restricted, standard, resume, and revoked.
Setup ran `node probe/setup.mjs` in the Replit workspace. It created
`probe_entries` and `probe_heartbeats`. The entries are published, draft, and private.

The entries table keeps test changes away from user data. An in-memory list cannot prove database changes.
The heartbeat table keeps times after the process exits. An in-memory timer cannot retain those times.

## Arm 1

The Replit workspace ran the app on port 3007. The client ran against that process at
`http://127.0.0.1:3007`. No production URL was used.

- A1 PASS. Initialize returned 200 for restricted, standard, and resume.
- A2 PASS. Restricted publish returned 403. The full list was unchanged.
- A3 PASS. Restricted delete returned 403. The full list was unchanged.
- A4 PASS. Resume list contained only the published row.
- A5 PASS. Revoked initialize and tool call both returned 401.
- A6 PASS. GET / returned 200. All four status fields were true. CSP,
  frame denial, content type, referrer, and permissions headers were present.
  These are the same middleware as on main. HSTS is production-only on main.
- Standard publish and delete both returned 200 and the expected row. Setup
  restored the three seed rows after the test.

## Arm 2

In-app configured. The server checks every minute for 03:15 America/Chicago.
It fires once per day per process. It runs only while the workspace preview
process lives. A process restart during the same minute can cause a double-fire.

Scheduled not configured. The existing project is live on Autoscale. Its
Publishing settings say changing type requires unpublishing. Replit allows one
deployment type per project. A separate Scheduled project is required. No live
deployment was changed. Replit documents this limit at
https://docs.replit.com/features/publishing/deployment-types.

### Manual step — separate Scheduled project

The owner must authorize publishing a separate job project before this step.
Do not change or unpublish the live project. The following setup values are
prepared. The new-project publishing flow was not run or verified.

1. In Replit, select New, then Import from GitHub. Import
   `cfornesa/founder-problem-discovery` into a separate project.
2. In its Shell, fetch origin and switch to `probe/host-fit-164`. Verify
   `git branch --show-current` and the probe commit before publishing.
3. Open Tools > Publishing > Adjust settings. Select Deployment type
   Scheduled. Set the build command to `npm ci`.
4. Set the run command to `node probe/nightly-job.mjs scheduled`.
   Set cron to `15 3 * * *` and time zone to `America/Chicago`.
5. In deployment secrets, add `PROBE_DEV_DATABASE_URL` with the original
   project's Development Database connection string. Transfer it privately
   through the secret field. Do not use a production database URL.
6. Confirm the separate project and development connection. Publish only
   the separate scheduled job if the owner authorizes it. Check the first
   run and the original Development Database heartbeat table.

First planned observation night: 2026-12-26, if setup finishes before 03:15 CT
that day. If it finishes later, start at the next full night. The scheduled
caller remains pending, so the start date is not yet confirmed.

A night counts when the caller row stands within 15 minutes after 03:15 CT.
Two rows from one caller in one night are a double-fire. Read the heartbeat
rows after seven nights. No nights have been scored yet.

| Night | In-app fired at | Scheduled fired at | Double-fire |
| --- | --- | --- | --- |
| | | | |
| | | | |
| | | | |
| | | | |
| | | | |
| | | | |
| | | | |
