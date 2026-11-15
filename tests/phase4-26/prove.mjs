import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const [html, css, app, server, schema] = await Promise.all([
  readFile(new URL('../../public/index.html', import.meta.url), 'utf8'),
  readFile(new URL('../../public/styles.css', import.meta.url), 'utf8'),
  readFile(new URL('../../public/app.js', import.meta.url), 'utf8'),
  readFile(new URL('../../src/server.js', import.meta.url), 'utf8'),
  readFile(new URL('../../src/db-schema.js', import.meta.url), 'utf8'),
]);

// N1: search only the files served as the app shell.
assert.doesNotMatch(`${html}\n${css}\n${app}`, /Founder Problem Discovery/);
assert.match(html, /<title>Your Kind of Change<\/title>/);
assert.match(html, /<p class="eyebrow">Your Kind of Change<\/p>/);
console.log('N1 PASS: served app shell has the correct title and branding; old name absent.');

// N2: execute the shipped appearance resolver with a mocked device preference.
const start = app.indexOf('let appearancePreference =');
const end = app.indexOf('\nlet clerk;', start);
const appearanceSource = app.slice(start, end);
assert.ok(start >= 0 && end > start);
const root = { dataset: {} };
const header = { value: '' };
const radios = ['day', 'night', 'system'].map((value) => ({ value, checked: false }));
const media = { matches: false, listener: null, addEventListener(_type, listener) { this.listener = listener; } };
const context = {
  document: { documentElement: root, querySelectorAll: () => radios },
  window: { matchMedia: () => media },
  $: () => header,
};
vm.runInNewContext(appearanceSource + '\nglobalThis.apply = applyAppearance; globalThis.media = deviceTheme; applyAppearance("day");', context);
assert.equal(root.dataset.theme, 'day');
context.apply('night');
assert.equal(root.dataset.theme, 'night');
context.media.matches = false;
context.apply('system');
assert.equal(root.dataset.theme, 'day');
context.media.matches = true;
context.media.listener();
assert.equal(root.dataset.theme, 'night');
context.media.matches = false;
context.media.listener();
assert.equal(root.dataset.theme, 'day');
assert.match(html, /localStorage\.getItem\('ykc-appearance'\)/);
assert.match(app, /localStorage\.setItem\('ykc-appearance', appearance\)/);
console.log('N2 PASS: Day and Night resolve directly; System follows initial and changed device settings.');

// N3: verify the API contract and persistence statements. A live database round trip is separate.
assert.match(server, /SELECT cadence_days, profile_share, graph_weight_enabled, appearance,/);
assert.match(server, /appearance: setting\.appearance \|\| 'system'/);
assert.match(server, /'appearance'\) && !\['day', 'night', 'system'\]\.includes\(body\.appearance\)/);
assert.match(server, /UPDATE run_settings SET appearance = \$2, updated_at = now\(\) WHERE user_id = \$1/);
assert.match(schema, /ADD COLUMN IF NOT EXISTS appearance text NOT NULL DEFAULT 'system' CHECK \(appearance IN \('day', 'night', 'system'\)\)/);
console.log('N3 CONTRACT PASS: API read, validation, save, and absent-field default are present. Live API/database round trip not run.');

// N4: compute WCAG contrast from the shipped palette tokens.
const dayBlock = css.match(/:root\s*\{([^}]*)\}/)?.[1];
assert.ok(dayBlock);
const day = Object.fromEntries([...dayBlock.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));
const nightRule = css.match(/:root\[data-theme="night"\]\s*\{([^}]*)\}/)?.[1];
assert.ok(nightRule);
const night = { ...day, ...Object.fromEntries([...nightRule.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]])) };
const luminance = (hex) => {
  const c = hex.slice(1).match(/.{2}/g).map((v) => parseInt(v, 16) / 255).map((v) => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  return .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
};
const contrast = (a, b) => (Math.max(luminance(a), luminance(b)) + .05) / (Math.min(luminance(a), luminance(b)) + .05);
for (const [name, palette] of [['Day', day], ['Night', night]]) {
  const background = palette.page;
  const body = contrast(palette['text-main'], background);
  const muted = contrast(palette['text-quiet'], background);
  const focus = contrast(palette.focus, background);
  assert.ok(body >= 4.5 && muted >= 4.5 && focus >= 3);
  console.log(`N4 ${name}: body ${body.toFixed(2)}:1; muted ${muted.toFixed(2)}:1; focus ${focus.toFixed(2)}:1.`);
}

// N5: one field is added; the existing settings table and other columns are unchanged.
const { execFileSync } = await import('node:child_process');
const schemaDiff = execFileSync('git', ['diff', '--unified=0', '928f0d6ef41b952d6a28679ea63dfca40ccb5351', '--', 'src/db-schema.js'], { encoding: 'utf8' });
const addedLines = schemaDiff.split('\n').filter((line) => line.startsWith('+') && !line.startsWith('+++'));
assert.deepEqual(addedLines, ["+    ALTER TABLE run_settings ADD COLUMN IF NOT EXISTS appearance text NOT NULL DEFAULT 'system' CHECK (appearance IN ('day', 'night', 'system'));"]);
console.log('N5 PASS: schema delta adds only the appearance field.');
