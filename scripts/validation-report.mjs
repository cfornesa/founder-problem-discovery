import '../src/load-env.js';
import pg from 'pg';
import { readValidationReport } from '../src/validation-instrumentation.js';

if (!process.env.DATABASE_URL) {
  console.error('Validation report needs DATABASE_URL.');
  process.exitCode = 1;
} else {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  try {
    await client.connect();
    const report = await readValidationReport(client);
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } catch (error) {
    const label = /^[A-Za-z][A-Za-z0-9_.-]{0,63}$/.test(error?.name || '') ? error.name : 'Error';
    console.error(`Validation report failed: ${label}`);
    process.exitCode = 1;
  } finally {
    await client.end().catch(() => {});
  }
}
