import '../src/load-env.js';
import pg from 'pg';
import { ensureSchema } from '../src/db-schema.js';

const { Client } = pg;
const requiredNames = ['DATABASE_URL', 'CLERK_PUBLISHABLE_KEY', 'CLERK_SECRET_KEY', 'MISTRAL_API_KEY'];
const tableNames = ['profiles', 'weeks', 'problems', 'ratings', 'ai_usage'];

function safeErrorLabel(error) {
  const name = /^[A-Za-z][A-Za-z0-9_.-]{0,63}$/.test(error?.name || '') ? error.name : 'Error';
  const rawCode = error?.code === undefined || error?.code === null ? '' : String(error.code);
  const code = /^[A-Za-z0-9_.-]{1,32}$/.test(rawCode) ? rawCode : '';
  return `${name}${code ? ` (${code})` : ''}`;
}

console.log(`Node: ${process.version}`);
for (const name of requiredNames) {
  console.log(`${name}=${process.env[name] ? 'set' : 'unset'}`);
}

if (!process.env.DATABASE_URL) {
  console.error('Database check failed: DatabaseUrlMissingError');
  process.exitCode = 1;
} else {
  let client;
  try {
    const target = new URL(process.env.DATABASE_URL);
    const hostname = target.hostname.replace(/[^A-Za-z0-9:.[\]-]/g, '');
    const databaseName = decodeURIComponent(target.pathname.replace(/^\/+/, '')).replace(/[^A-Za-z0-9_.-]/g, '?');
    console.log(`Database target: host=${hostname || 'unknown'} database=${databaseName || 'unknown'}`);

    client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    await ensureSchema(client);
    const result = await client.query(`
      SELECT
        (SELECT COUNT(*) FROM profiles)::bigint AS profiles,
        (SELECT COUNT(*) FROM weeks)::bigint AS weeks,
        (SELECT COUNT(*) FROM problems)::bigint AS problems,
        (SELECT COUNT(*) FROM ratings)::bigint AS ratings,
        (SELECT COUNT(*) FROM ai_usage)::bigint AS ai_usage
    `);
    for (const name of tableNames) {
      console.log(`${name}=${result.rows[0][name]}`);
    }
  } catch (error) {
    console.error(`Database check failed: ${safeErrorLabel(error)}`);
    process.exitCode = 1;
  } finally {
    if (client) await client.end().catch(() => {});
  }
}
