import '../src/load-env.js';
import pg from 'pg';
import { readFile } from 'node:fs/promises';
import { recordValidationEvent } from '../src/validation-instrumentation.js';

if (!process.env.DATABASE_URL) {
  console.error('Validation record needs DATABASE_URL.');
  process.exitCode = 1;
} else if (process.argv.length !== 3) {
  console.error('Usage: node scripts/validation-record.mjs <record.json>');
  process.exitCode = 1;
} else {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  try {
    let contents;
    try {
      contents = await readFile(process.argv[2], 'utf8');
    } catch {
      throw new Error('Validation record file could not be read.');
    }
    let record;
    try {
      record = JSON.parse(contents);
    } catch {
      throw new Error('Validation record file must contain valid JSON.');
    }
    try {
      await client.connect();
    } catch (error) {
      const label = /^[A-Za-z][A-Za-z0-9_.-]{0,63}$/.test(error?.name || '') ? error.name : 'Error';
      throw new Error(`Validation record failed: ${label}`);
    }
    const { id } = await recordValidationEvent(client, record);
    console.log(id);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    await client.end().catch(() => {});
  }
}
