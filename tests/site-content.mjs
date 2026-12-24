import assert from 'node:assert/strict';
import pg from 'pg';
import { ensureSchema } from '../src/db-schema.js';
import { readContent, saveContent } from '../src/site-content.js';

if (!process.env.TEST_DATABASE_URL) throw new Error('TEST_DATABASE_URL is required.');
const pool = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL });
const defaults = {
  heroTitle: 'Your Kind of Problem.',
  tagline: 'Your Kind of Change',
  introText: 'Each week, My Own Making finds real problems that fit your skills, interests, and limits.',
  showcaseLinkText: "See the founder's problem sets",
  showcaseOn: 'true',
  appearance: 'system',
};
try {
  await ensureSchema(pool);
  assert.equal((await pool.query('SELECT count(*)::int AS count FROM site_content')).rows[0].count, 0);
  assert.deepEqual(await readContent(pool), defaults);
  console.log('P1 PASS: empty table returns the current home text, showcase, and appearance defaults.');
  const saved = {
    heroTitle: 'A different title',
    tagline: 'A different tagline',
    introText: 'A different introduction.',
    showcaseLinkText: 'View problem sets',
    showcaseOn: 'false',
    appearance: 'system',
  };
  await saveContent(pool, saved);
  assert.deepEqual(await readContent(pool), saved);
  const rows = (await pool.query('SELECT key, value, updated_at FROM site_content ORDER BY key')).rows;
  assert.equal(rows.length, 6);
  assert.deepEqual(Object.fromEntries(rows.map(({ key, value }) => [key, value])), saved);
  await assert.rejects(() => saveContent(pool, { ...saved, heroTitle: 'x'.repeat(121) }));
  await assert.rejects(() => saveContent(pool, { ...saved, tagline: 123 }));
  await assert.rejects(() => saveContent(pool, { ...saved, introText: '<b>Markup</b>' }));
  await assert.rejects(() => saveContent(pool, { ...saved, showcaseOn: 'yes' }));
  assert.deepEqual((await pool.query('SELECT key, value, updated_at FROM site_content ORDER BY key')).rows, rows);
  console.log('P2 PASS: six keys saved; invalid values leave all rows unchanged.');
} finally {
  await pool.end();
}
