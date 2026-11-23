import assert from 'node:assert/strict';
import { readPublicShowcase, renderNotFound, renderShowcase } from '../../src/public-pages.js';

const configuredUser = 'founder-account';
const dates = ['2026-11-21', '2026-11-19', '2026-11-17', '2026-11-15', '2026-11-13', '2026-11-11', '2026-11-09'];
const completeCard = (number) => ({
  title: `Problem ${number}`, who_has_it: 'Clinic staff', statement: 'Forms repeat.', direction: 'Map the forms.',
  deliverable: 'A form map', first_move: 'Ask three staff members.', gate_facts: ['clinic work'],
  sources: [{ title: 'Source', type: 'news_article', publisher: 'Fixture', date: '2026-11-20', link: 'https://fixture.test/source', paywall: false }],
  options: ['strong', 'unusual', 'wild'].map(role => ({ role, text: `Try ${role}`, picked: false })),
});

function fixtureDb({ nonQualifying = new Set(), otherAccountNewest = false } = {}) {
  const calls = [];
  return {
    calls,
    async query(sql, params) {
      calls.push({ sql, params });
      if (sql.includes('FROM weeks')) {
        assert.match(sql, /user_id=\$1/);
        assert.deepEqual(params, [configuredUser]);
        const own = dates.map((date, index) => ({ id: `set-${index}`, week_start: date, owner: configuredUser }));
        if (otherAccountNewest) own.unshift({ id: 'jakarta-set', week_start: '2026-11-23', owner: 'second-account' });
        return { rows: own.filter(row => row.owner === params[0]) };
      }
      const setId = params[0];
      const index = Number(setId.slice(4));
      const count = nonQualifying.has(index) ? 3 : 4;
      return { rows: Array.from({ length: count }, (_, card) => completeCard(`${index}-${card}`)) };
    },
  };
}

process.env.PUBLIC_SHOWCASE_USER_ID = configuredUser;
const db = fixtureDb({ nonQualifying: new Set([1, 5]), otherAccountNewest: true });
const sets = await readPublicShowcase(db);
assert.deepEqual(sets.map(set => set.date), ['2026-11-21', '2026-11-17', '2026-11-15', '2026-11-13', '2026-11-09']);
assert.equal(sets.length, 5);
assert.equal(db.calls[0].params[0], configuredUser);
assert.ok(db.calls.every(call => !call.params.includes('second-account')));
console.log('F1 EXERCISED: seven configured-account sets with two non-qualifying sets return the newest five qualifying sets, newest first.');
console.log('F2 EXERCISED: a newer qualifying second-account set is excluded by the configured user ID filter.');

delete process.env.PUBLIC_SHOWCASE_USER_ID;
assert.equal(await readPublicShowcase(fixtureDb()), null);
assert.equal(renderShowcase(null), renderNotFound());
assert.match(renderNotFound(), /This page is not here\./);
assert.equal(renderShowcase(null, true), '');
process.env.PUBLIC_SHOWCASE_USER_ID = configuredUser;
assert.equal(await readPublicShowcase(fixtureDb({ nonQualifying: new Set(dates.map((_, index) => index)) })), null);
assert.equal(renderShowcase(null, true), '');
console.log('F3 EXERCISED: unset config and zero qualifying sets return the fail-closed page and no home cards.');

const page = renderShowcase(sets);
const home = renderShowcase(sets, true);
assert.ok(page.includes("Real problem sets from the founder's own account, shown with his permission."));
assert.match(page, /<header class="public-header"><p>My Own Making<\/p><p class="public-tagline">Your Kind of Change<\/p><h1>Your Kind of Problem\.<\/h1>/);
assert.ok(page.includes("This feed shows the founder's own problem sets, shared by his choice so visitors can see real work. Your sets are private. They are never shown in a public feed."));
const notice = "This feed shows the founder's own problem sets, shared by his choice so visitors can see real work. Your sets are private. They are never shown in a public feed.";
assert.ok(home.includes(`<p class="permission-note">${notice}</p>`));
assert.ok(page.includes(`<p class="permission-note">${notice}</p>`));
assert.ok(home.indexOf(notice) < home.indexOf('<div class="cards">'), 'the home notice appears above the preview cards');
assert.equal((page.match(/class="showcase-set"/g) || []).length, 5);
assert.ok(page.includes('showcase-card'));
console.log('F4/T2 EXERCISED: exact founder line, matching full feed notice on home and /showcase, and existing card markup render.');

const homeHtml = await (await import('node:fs/promises')).readFile(new URL('../../public/index.html', import.meta.url), 'utf8');
assert.match(homeHtml, /<p class="public-tagline">Your Kind of Change<\/p><h1 id="public-home-title">Your Kind of Problem\.<\/h1>/);
const appJs = await (await import('node:fs/promises')).readFile(new URL('../../public/app.js', import.meta.url), 'utf8');
const styles = await (await import('node:fs/promises')).readFile(new URL('../../public/styles.css', import.meta.url), 'utf8');
assert.match(homeHtml, /See the founder's problem sets/);
assert.match(homeHtml, /href="\/showcase" hidden/);
assert.match(styles, /\.example-link\[hidden\]\s*\{\s*display:\s*none;/);
assert.match(appJs, /link\.hidden = false/);
