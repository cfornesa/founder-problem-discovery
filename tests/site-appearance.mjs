import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { ensureSchema } from '../src/db-schema.js';
import { readContent, saveContent } from '../src/site-content.js';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const serverPort = 43000 + Math.floor(Math.random() * 10000);
let server;
try {
  await ensureSchema(pool);
  assert.equal((await readContent(pool)).appearance, 'system');
  console.log('P2 PASS: missing appearance value defaults to system.');

  const content = await readContent(pool);
  await saveContent(pool, { ...content, appearance: 'night' });
  assert.equal((await readContent(pool)).appearance, 'night');
  const stored = (await pool.query("SELECT key, value FROM site_content WHERE key = 'appearance'")).rows[0];
  await assert.rejects(() => saveContent(pool, { ...content, appearance: 'dusk' }));
  assert.deepEqual((await pool.query("SELECT key, value FROM site_content WHERE key = 'appearance'")).rows[0], stored);
  console.log('P2 PASS: night saves; invalid appearance is rejected without changing the stored value.');

  server = spawn(process.execPath, ['src/server.js'], {
    env: { ...process.env, PORT: String(serverPort), ALLOW_LOCAL_TEST_USER: 'true', PUBLIC_SHOWCASE_USER_ID: 'local-test-user' },
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  let serverError = '';
  server.stderr.setEncoding('utf8');
  server.stderr.on('data', (chunk) => { serverError += chunk; });
  const base = `http://127.0.0.1:${serverPort}`;
  let response;
  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (server.exitCode !== null) throw new Error(`Server exited before listen: ${serverError}`);
    try { response = await fetch(`${base}/api/home-content`); break; } catch { await new Promise((resolve) => setTimeout(resolve, 100)); }
  }
  assert.ok(response, `Server did not start: ${serverError}`);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).appearance, 'night');
  console.log('P3 PASS: /api/home-content returns the stored appearance value night.');

  let home = await (await fetch(`${base}/`)).text();
  let appearanceMeta = home.match(/<meta name="site-appearance" content="([^"]+)">/);
  assert.equal(appearanceMeta?.[1], 'night', 'Served home page did not replace the appearance token with night.');
  const themeScript = home.match(/<script src="\/theme\.js\?v=([a-f0-9]+)"><\/script>/);
  assert.ok(themeScript?.[1], 'Served home page did not replace the theme script version token.');
  console.log(`P4 PASS night meta and theme script version ${themeScript[1]}.`);
  let app = await (await fetch(`${base}/app`)).text();
  let appAppearanceMeta = app.match(/<meta name="site-appearance" content="([^"]+)">/);
  assert.equal(appAppearanceMeta?.[1], 'night', 'Served /app page did not replace the appearance token with night.');
  assert.ok(/<script src="\/theme\.js\?v=(?!__SERVER_VERSION__)[a-f0-9]+"><\/script>/.test(app), 'Served /app theme script version is still the token.');
  assert.doesNotMatch(app, /localStorage\.getItem\(['"]ykc-appearance['"]\)/, 'Served /app still has an inline localStorage theme script.');
  const admin = await (await fetch(`${base}/admin`)).text();
  assert.match(admin, /<label for="content-appearance">Site appearance<\/label>/, 'Served /admin is missing the Site appearance label.');
  const homeScript = await (await fetch(`${base}/home.js`)).text();
  const appScript = await (await fetch(`${base}/app.js`)).text();
  assert.doesNotMatch(homeScript, /buildSignInUrl/, 'Served /home.js still builds a hosted sign-in URL.');
  assert.match(appScript, /mountSignIn\s*\(\s*\$\('#clerk-sign-in'\)/, 'Served /app.js does not mount sign-in on #clerk-sign-in.');
  assert.match(appScript, /function buildSignInUrl\(\)[\s\S]*?clerkPublishableKey[\s\S]*?atob\(key\.replace\(\/\^pk_\(test\|live\)_\//, 'Served /app.js does not derive the host from the publishable key.');
  assert.ok(appScript.includes("host.endsWith('.clerk.accounts.dev')") && appScript.includes("host.replace(/\\.clerk\\.accounts\\.dev$/, '.accounts.dev')"), 'Served /app.js is missing the development portal mapping.');
  assert.ok(appScript.includes("host.startsWith('clerk.')") && appScript.includes("host.replace(/^clerk\\./, 'accounts.')"), 'Served /app.js is missing the production portal mapping.');
  assert.match(appScript, /\/sign-in\?redirect_url=\$\{encodeURIComponent\(`\$\{window\.location\.origin\}\/app`\)\}/, 'Served /app.js is missing the app redirect.');
  assert.match(appScript, /try\s*\{\s*await clerk\.load\(\);[\s\S]*?\}\s*catch\s*\{\s*showSignIn\(\);\s*return;/, 'Served /app.js does not route a Clerk load failure to sign-in.');
  console.log('P4 PASS /app night meta and versioned theme script; no localStorage theme script.');
  const current = await readContent(pool);
  const savedResponse = await fetch(`${base}/api/site-content`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: base, 'x-local-test-user': 'local-test-user' },
    body: JSON.stringify({ ...current, appearance: 'system' }),
  });
  assert.equal(savedResponse.status, 200);
  home = await (await fetch(`${base}/`)).text();
  appearanceMeta = home.match(/<meta name="site-appearance" content="([^"]+)">/);
  assert.equal(appearanceMeta?.[1], 'system', 'Served home page did not replace the appearance token with system.');
  assert.ok(/<script src="\/theme\.js\?v=(?!__SERVER_VERSION__)[a-f0-9]+"><\/script>/.test(home), 'Served theme script version is still the token.');
  console.log('P4 PASS system meta and versioned theme script.');
  app = await (await fetch(`${base}/app`)).text();
  appAppearanceMeta = app.match(/<meta name="site-appearance" content="([^"]+)">/);
  assert.equal(appAppearanceMeta?.[1], 'system', 'Served /app page did not replace the appearance token with system.');
  assert.ok(/<script src="\/theme\.js\?v=(?!__SERVER_VERSION__)[a-f0-9]+"><\/script>/.test(app), 'Served /app theme script version is still the token.');
  assert.doesNotMatch(app, /localStorage\.getItem\(['"]ykc-appearance['"]\)/, 'Served /app still has an inline localStorage theme script.');
  console.log('P4 PASS /app system meta and versioned theme script; no localStorage theme script.');

  const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.match(html, /<a class="button button-quiet" href="\/">View home<\/a>/);
  console.log('P1 PASS: View home keeps its href and text and uses button button-quiet.');
  const styles = await readFile(new URL('../public/styles.css', import.meta.url), 'utf8');
  assert.match(styles, /body:has\(\.public-home:not\(\[hidden\]\)\), body\[data-public-page="showcase"\] \{ background:var\(--page\); color:var\(--text-main\); \}/);
  assert.match(styles, /\.public-header, \.permission-note, \.showcase-card \{ border:3px solid var\(--line\); background:var\(--surface-card\); color:var\(--text-main\);/);
  assert.match(styles, /\.shape\.square \{ background:#f2d230; border:2px solid var\(--line\); \}/);
  assert.doesNotMatch(styles, /body:has\(\.public-home[^\n]*#faf9f5|\.public-header[^\n]*#111/);
  console.log('P5 PASS: public body, header, and cards use theme surface, text, and line variables.');
} finally {
  if (server && server.exitCode === null) {
    server.kill('SIGTERM');
    await new Promise((resolve) => server.once('exit', resolve));
  }
  await pool.end();
}
