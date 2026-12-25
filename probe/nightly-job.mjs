import '../src/load-env.js';
import { pathToFileURL } from 'node:url';
import { probePool } from './store.mjs';

export async function nightlyJob(pool, caller) {
  if (!['in-app', 'scheduled'].includes(caller)) throw new Error('Invalid caller.');
  await pool.query('INSERT INTO probe_heartbeats (caller,started_at) VALUES ($1,$2)', [caller, new Date()]);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const pool = probePool();
  try { await nightlyJob(pool, process.argv[2]); } finally { await pool.end(); }
}
