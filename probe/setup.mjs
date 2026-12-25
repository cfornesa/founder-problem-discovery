import '../src/load-env.js';
import { probePool, setup } from './store.mjs';
if (process.env.REPLIT_DEPLOYMENT || process.env.NODE_ENV === 'production') {
  throw new Error('Setup is restricted to the development workspace.');
}
const pool = probePool();
try { await setup(pool); } finally { await pool.end(); }
