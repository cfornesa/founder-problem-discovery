import '../../src/load-env.js';
import assert from 'node:assert/strict';
import pg from 'pg';
import fixtureRecords from './fixture-records.mjs';
import { readValidationReport, recordValidationEvent } from '../../src/validation-instrumentation.js';
import { validationRecordsSchema } from '../../src/db-schema.js';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required for the PostgreSQL fixture proof.');

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
let transactionOpen = false;
try {
  await client.connect();
  await client.query('BEGIN');
  transactionOpen = true;
  const temporarySchema = validationRecordsSchema.replace('CREATE TABLE IF NOT EXISTS validation_records', 'CREATE TEMP TABLE validation_records');
  await client.query(temporarySchema);
  for (const record of fixtureRecords) await recordValidationEvent(client, record);
  const report = await readValidationReport(client);
  assert.equal(report.combined.crossUse.crossUsed.successes, 2);
  assert.equal(report.combined.price.price15.successes, 6);
  assert.equal(report.combined.retention.proceedAt1_5x, true);
  assert.equal(report.combined.segment4.signups, 3);
  assert.equal(report.journal.draftsMade, 4);
  assert.equal(JSON.stringify(report).includes('participantKey'), false);
  assert.equal(JSON.stringify(report).includes('00000000-0000-4000-8000-'), false);
  console.log('PostgreSQL fixture proof PASS: five measures returned from temporary stored rows; report contains no participant keys.');
  console.log(JSON.stringify(report, null, 2));
} finally {
  if (transactionOpen) await client.query('ROLLBACK').catch(() => {});
  await client.end().catch(() => {});
}
