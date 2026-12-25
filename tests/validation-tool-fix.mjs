import '../src/load-env.js';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import pg from 'pg';
import { validationRecordsSchema } from '../src/db-schema.js';
import { buildValidationReport, readValidationReport, recordValidationEvent } from '../src/validation-instrumentation.js';
import fixtureRecords from './issue106/fixture-records.mjs';

// Stored from buildValidationReport at 83fab60, using the issue106 non-surface rows.
const pinSections = {
  "price": {
    "priceUnit": "USD per month",
    "price12": {
      "successes": 8,
      "total": 10,
      "rate": 0.8
    },
    "price15": {
      "successes": 6,
      "total": 10,
      "rate": 0.6
    },
    "relativeConversionDrop": 0.25,
    "proceedAt20PercentDrop": false,
    "killAbove20PercentDrop": true
  },
  "retention": {
    "paidRetentionWithWeeklyCards": {
      "successes": 4,
      "total": 5,
      "rate": 0.8
    },
    "paidRetentionWithoutWeeklyCards": {
      "successes": 2,
      "total": 5,
      "rate": 0.4
    },
    "retentionRatio": 2,
    "proceedAt1_5x": true,
    "killNoDifference": false
  },
  "segment4": {
    "signups": 3,
    "segment4PayerQualified": 1,
    "share": 0.3333333333333333,
    "killBelow1Percent": false
  },
  "journal": {
    "draftsMade": 4,
    "approvedWithLightEditsOnly": 2,
    "approvedWithHeavyEdits": 1,
    "lightApprovalRate": 0.5,
    "linkSharesWithin14Days": {
      "successes": 2,
      "total": 4,
      "rate": 0.5
    },
    "day14PayIntentAt9": {
      "successes": 1,
      "total": 4,
      "rate": 0.25
    },
    "signals": {
      "killLightApprovalBelow50Percent": false,
      "killLinkShareBelow30Percent": false,
      "killPayIntentBelow10Percent": false,
      "proceedPayIntentAt20PercentWithShareAt30Percent": true
    }
  }
};

if (!process.env.DATABASE_URL) throw new Error('Use a fresh disposable DATABASE_URL.');
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
const directory = await mkdtemp(path.join(os.tmpdir(), 'validation-tool-fix-'));
const run = (script, args = [], env = process.env) =>
  spawnSync(process.execPath, [script, ...args], { encoding: 'utf8', env });
const recordFile = path.join(directory, 'record.json');
const record = fixtureRecords.find((item) => item.eventKind === 'segment4_signup');
const count = async () => Number((await client.query('SELECT count(*) FROM validation_records')).rows[0].count);
const reset = () => client.query('TRUNCATE validation_records');
try {
  await client.connect();
  assert.equal((await client.query("SELECT to_regclass('validation_records') AS existing")).rows[0].existing, null,
    'Use a fresh disposable database without validation_records.');
  await client.query(validationRecordsSchema);

  await writeFile(recordFile, JSON.stringify(record));
  const valid = run('scripts/validation-record.mjs', [recordFile]);
  assert.equal(valid.status, 0, valid.stderr);
  assert.match(valid.stdout.trim(), /^[0-9a-f-]{36}$/i);
  assert.equal(valid.stderr, '');
  const report = run('scripts/validation-report.mjs');
  assert.equal(report.status, 0, report.stderr);
  assert.equal(JSON.parse(report.stdout).combined.segment4.signups, 1);
  console.log('P1 PASS');

  await reset();
  await writeFile(recordFile, JSON.stringify({ ...record, eventKind: 'unknown' }));
  const invalid = run('scripts/validation-record.mjs', [recordFile]);
  assert.equal(invalid.status, 1);
  assert.match(invalid.stderr, /Choose a supported validation event/);
  assert.equal(await count(), 0);
  console.log('P2 PASS');

  const noUrl = run('scripts/validation-record.mjs', [], { ...process.env, DATABASE_URL: '' });
  assert.equal(noUrl.status, 1);
  assert.equal(noUrl.stderr.trim(), 'Validation record needs DATABASE_URL.');
  for (const args of [[], [recordFile, recordFile]]) {
    const usage = run('scripts/validation-record.mjs', args);
    assert.equal(usage.status, 1);
    assert.match(usage.stderr.trim(), /^Usage: node scripts\/validation-record\.mjs <record\.json>$/);
  }
  for (const contents of [null, '{']) {
    if (contents !== null) await writeFile(recordFile, contents);
    const badFile = run('scripts/validation-record.mjs', [contents === null ? path.join(directory, 'missing') : recordFile]);
    assert.equal(badFile.status, 1);
    assert.match(badFile.stderr, /^Validation record file/);
    assert.equal(await count(), 0);
  }
  console.log('P3 PASS');

  const surface = async (i, secondPrompted, cross) => {
    const participantKey = `00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`;
    const base = { study: 'combined', participantKey, eventKind: 'surface_use' };
    await recordValidationEvent(client, { ...base, occurredAt: '2026-01-01', surface: 'problem_card', prompted: false });
    if (cross) await recordValidationEvent(client, { ...base, occurredAt: '2026-01-10', surface: 'journal_entry', prompted: secondPrompted });
  };
  const checkSections = (report) => {
    assert.deepEqual({ price: report.combined.price, retention: report.combined.retention,
      segment4: report.combined.segment4, journal: report.journal }, pinSections);
  };
  for (const item of fixtureRecords.filter((item) => item.eventKind !== 'surface_use')) await recordValidationEvent(client, item);
  for (let i = 0; i < 10; i++) await surface(i, true, i < 3);
  let result = await readValidationReport(client);
  assert.deepEqual(result.combined.crossUse.crossUsed, { successes: 3, total: 10, rate: 0.3 });
  assert.deepEqual(result.combined.crossUse.unpromptedCrossUsed, { successes: 0, total: 10, rate: 0 });
  assert.equal(result.combined.crossUse.proceedAt25Percent, false);
  assert.equal(result.combined.crossUse.killBelow10Percent, true);
  console.log('P4 PASS');
  checkSections(result);

  await reset();
  for (const item of fixtureRecords.filter((item) => item.eventKind !== 'surface_use')) await recordValidationEvent(client, item);
  for (let i = 0; i < 4; i++) await surface(i, false, i === 0);
  result = await readValidationReport(client);
  assert.equal(result.combined.crossUse.unpromptedCrossUsed.rate, 0.25);
  assert.equal(result.combined.crossUse.proceedAt25Percent, true);
  assert.equal(result.combined.crossUse.killBelow10Percent, false);
  console.log('P5 PASS');
  checkSections(result);
  assert.equal(buildValidationReport([]).combined.crossUse.proceedAt25Percent, null);
  assert.equal(buildValidationReport([]).combined.crossUse.killBelow10Percent, null);
  console.log('P6 PASS: stored pin sections match both seeds.');
} finally {
  await client.end().catch(() => {});
  await rm(directory, { recursive: true, force: true });
}
