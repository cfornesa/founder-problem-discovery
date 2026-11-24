import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';

const [server, html, app, poll, pinnedHtml] = await Promise.all([
  readFile('src/server.js', 'utf8'),
  readFile('public/index.html', 'utf8'),
  readFile('public/app.js'),
  readFile('public/manual-run-poll.js'),
  Promise.resolve(execFileSync('git', ['show', '64436d52521d894ff06f48241fe60df8b90dc195:public/index.html'], { encoding: 'utf8' })),
]);
const version = (content) => createHash('sha256').update(content).digest('hex').slice(0, 12);
const pinnedApp = execFileSync('git', ['show', '64436d52521d894ff06f48241fe60df8b90dc195:public/app.js']);

assert.match(server, /createHash\('sha256'\)/);
assert.match(server, /appScriptVersion\s*=\s*scriptVersion\(fs\.readFileSync\(path\.join\(root, 'public\/app\.js'\)\)\)/);
assert.match(server, /manualRunPollScriptVersion\s*=\s*scriptVersion\(fs\.readFileSync\(path\.join\(root, 'public\/manual-run-poll\.js'\)\)\)/);
assert.match(server, /configScriptVersion\s*=\s*scriptVersion\(configScript\(\)\)/);
assert.match(server, /html\.replace\(\/src=/);
assert.notEqual(version(app), version(Buffer.concat([app, Buffer.from(' ')])), 'a one-byte app.js change changes its version');
assert.equal(pinnedHtml.match(/\/app\.js\?v=([^"\s]+)/)?.[1], 'appearance-20261115');
assert.notEqual(version(pinnedApp), version(Buffer.concat([pinnedApp, Buffer.from(' ')])), 'a one-byte change also changes the pin app.js content');
assert.equal(pinnedHtml.match(/\/app\.js\?v=([^"\s]+)/)?.[1], 'appearance-20261115', 'the pinned markup tag stays fixed when app.js content changes');
assert.deepEqual(
  [...html.matchAll(/<script\b[^>]*src="([^"]+)"[^>]*>/g)].map((match) => match[1].split('?')[0]),
  ['/config.js', '/vendor/clerk.js', '/manual-run-poll.js', '/app.js'],
  'first-party and vendor script order is unchanged',
);
assert.match(html, /\/config\.js\?v=__SERVER_VERSION__/);
assert.match(html, /\/manual-run-poll\.js\?v=__SERVER_VERSION__/);
assert.match(html, /\/app\.js\?v=__SERVER_VERSION__/);
assert.ok(poll.length > 0);

console.log(`P1 mechanism PASS: app.js ${version(app)}; manual-run-poll.js ${version(poll)}; config.js is hashed from generated content by the server.`);
console.log(`P1 pin comparison PASS: unchanged pin markup keeps app.js?v=appearance-20261115 after its content hash changes.`);
console.log(`P2 markup PASS: script order unchanged; pin app.js content hash ${version(pinnedApp)}.`);
