import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const server = await readFile(new URL('../../src/server.js', import.meta.url), 'utf8');
const saveStart = server.indexOf('const sourceIndexes = [...new Set([problem.sourceIndex');
const saveEnd = server.indexOf('\n      const seenLinks', saveStart);
assert.ok(saveStart >= 0 && saveEnd > saveStart, 'the save path resolves pairing indexes before inserting source rows');
const selection = server.slice(saveStart, saveEnd);
assert.match(server.slice(saveEnd, server.indexOf('\n    }', saveEnd)), /INSERT INTO problem_sources/);
assert.doesNotMatch(selection, /\.query\s*===|filter\(\(article\)/, 'saved source selection does not use the query slice');
const selectionExpression = selection.match(/const sourceIndexes = ([\s\S]*);/)[1];
const selectIndexes = new Function('problem', 'articles', `return ${selectionExpression}`);

function fixtureSave(problem, articles) {
  const sourceIndexes = selectIndexes(problem, articles);
  const seenLinks = new Set();
  return sourceIndexes.map((sourceIndex) => articles[sourceIndex]).filter((article) => {
    if (!article?.link || seenLinks.has(article.link)) return false;
    seenLinks.add(article.link);
    return true;
  });
}

const articles = Array.from({ length: 5 }, (_, index) => ({
  title: `Article ${index}`, link: `https://fixture.test/${index}`, query: 'same-query',
}));
const first = fixtureSave({ sourceIndex: 0, pairingSources: [0, 3, 4] }, articles);
assert.deepEqual(first.map(({ title }) => title), ['Article 0', 'Article 3', 'Article 4']);
assert.deepEqual(first.map(({ link }) => link), ['https://fixture.test/0', 'https://fixture.test/3', 'https://fixture.test/4']);
console.log('P1 EXERCISED: fixture save uses the pairing articles in order, lead first; same-query articles 1 and 2 are absent.');

const second = fixtureSave({ sourceIndex: 0, pairingSources: [0, 2] }, articles);
assert.deepEqual(second.map(({ title }) => title), ['Article 0', 'Article 2']);
assert.notDeepEqual(first.map(({ link }) => link), second.map(({ link }) => link));
console.log('P2 EXERCISED: candidates with the same lead and query save different pairing lists.');

const defensive = fixtureSave({ sourceIndex: 0, pairingSources: [0, 0, 3, 4, 2] }, articles);
assert.deepEqual(defensive.map(({ title }) => title), ['Article 0', 'Article 3', 'Article 4']);
console.log('Defensive bound PASS: duplicate indexes are removed and the three-source cap is retained.');
