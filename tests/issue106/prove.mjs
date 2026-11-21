import assert from 'node:assert/strict';
import fixtureRecords from './fixture-records.mjs';
import { buildValidationReport, classifyDraftEdits, newParticipantKey, readValidationReport, recordValidationEvent } from '../../src/validation-instrumentation.js';

const storedRows = [];
const store = {
  async query(sql, values = []) {
    if (sql.startsWith('INSERT INTO validation_records')) {
      const columns = sql.match(/\(([^)]+)\)/)?.[1].split(', ').map((column) => column.trim());
      storedRows.push(Object.fromEntries(columns.map((column, index) => [column, values[index]])));
      return { rowCount: 1, rows: [] };
    }
    if (sql.includes('FROM validation_records')) return { rows: structuredClone(storedRows) };
    throw new Error(`Unexpected query: ${sql}`);
  },
};

assert.equal(classifyDraftEdits(['wording', 'order', 'title', 'tag']), 'light');
assert.equal(classifyDraftEdits([]), 'light');
assert.equal(classifyDraftEdits(['fact']), 'heavy');
assert.equal(classifyDraftEdits(['date']), 'heavy');
assert.equal(classifyDraftEdits(['link']), 'heavy');
assert.equal(classifyDraftEdits(['claim']), 'heavy');
assert.throws(() => classifyDraftEdits(['private_text']), /approved field names/);
assert.match(newParticipantKey(), /^[0-9a-f-]{36}$/);

for (const record of fixtureRecords) await recordValidationEvent(store, record);
const report = await readValidationReport(store);
assert.equal(storedRows.length, fixtureRecords.length);
assert.equal(report.source, 'validation_records rows only');
assert.deepEqual(report.combined.crossUse.crossUsed, { successes: 2, total: 4, rate: 0.5 });
assert.deepEqual(report.combined.crossUse.unpromptedCrossUsed, { successes: 1, total: 4, rate: 0.25 });
assert.deepEqual(report.combined.price.price12, { successes: 8, total: 10, rate: 0.8 });
assert.deepEqual(report.combined.price.price15, { successes: 6, total: 10, rate: 0.6 });
assert.equal(report.combined.price.relativeConversionDrop, 0.25);
assert.equal(report.combined.price.killAbove20PercentDrop, true);
assert.deepEqual(report.combined.retention.paidRetentionWithWeeklyCards, { successes: 4, total: 5, rate: 0.8 });
assert.deepEqual(report.combined.retention.paidRetentionWithoutWeeklyCards, { successes: 2, total: 5, rate: 0.4 });
assert.equal(report.combined.retention.retentionRatio, 2);
assert.equal(report.combined.retention.proceedAt1_5x, true);
assert.deepEqual(report.combined.segment4, { signups: 3, segment4PayerQualified: 1, share: 1 / 3, killBelow1Percent: false });
assert.equal(report.journal.draftsMade, 4);
assert.equal(report.journal.approvedWithLightEditsOnly, 2);
assert.equal(report.journal.approvedWithHeavyEdits, 1);
assert.equal(report.journal.lightApprovalRate, 0.5);
assert.deepEqual(report.journal.linkSharesWithin14Days, { successes: 2, total: 4, rate: 0.5 });
assert.deepEqual(report.journal.day14PayIntentAt9, { successes: 1, total: 4, rate: 0.25 });
assert.equal(JSON.stringify(report).includes('fixture-'), false);
assert.equal(JSON.stringify(report).includes('participantKey'), false);

const writesBeforeRead = storedRows.length;
const queryCalls = [];
const readonlyStore = { query: async (sql, values) => { queryCalls.push({ sql, values }); return store.query(sql, values); } };
await readValidationReport(readonlyStore);
assert.equal(storedRows.length, writesBeforeRead);
assert.equal(queryCalls.length, 1);
assert.match(queryCalls[0].sql, /^SELECT/);
assert.doesNotMatch(queryCalls[0].sql, /INSERT|UPDATE|DELETE|CREATE|ALTER/i);

await assert.rejects(recordValidationEvent(store, { ...fixtureRecords[0], email: 'private@example.test' }), /cannot contain other fields/);
await assert.rejects(recordValidationEvent(store, { ...fixtureRecords[0], participantKey: 'bad@example.test' }), /opaque participant key/);
await assert.rejects(recordValidationEvent(store, { ...fixtureRecords[0], surface: 'profile_text' }), /supported surface/);
assert.deepEqual(buildValidationReport([]).combined.crossUse.crossUsed, { successes: 0, total: 0, rate: null });
console.log('Issue #106 proof PASS: fixture rows were written, then all five measures were read from stored rows; report output contains no participant keys.');
console.log(JSON.stringify(report, null, 2));
