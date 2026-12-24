import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildArticlePool } from '../src/article-pool.js';

const geos = [
  { query: 'Metro A', label: 'Metro A' },
  { query: 'Region B', label: 'Region B' },
  { query: 'Country C', label: 'Country C' },
];
const article = (topic, index, day, geography = geos[index % geos.length].query, extras = {}) => ({
  title: `${topic} article ${index}`,
  publisher: `Publisher ${index % 11} News`,
  date: `2026-12-${String(day).padStart(2, '0')}`,
  publishedAt: `2026-12-${String(day).padStart(2, '0')}T12:00:00.000Z`,
  geography,
  link: `https://sources.example.test/${topic}/${index}`,
  topic,
  ...extras,
});

// P1: one deep topic competes with twelve shallow topics for the floor.
const deep = Array.from({ length: 12 }, (_, i) => article('deep', i, i < 6 ? 28 - i : 6 - (i - 6)));
const shallow = Array.from({ length: 12 }, (_, topicIndex) =>
  Array.from({ length: 12 }, (_, i) => article(`shallow-${topicIndex}`, i, 20 - i)));
const p1 = buildArticlePool([deep, ...shallow], geos, 0).articles;
assert.equal(p1.filter((item) => item.topic === 'deep').length, 6);
console.log('P1 PASS: deep topic has exactly 6 pool places among 12 shallow topics.');

// P2: a full stock reaches the pool cap.
const fullStock = Array.from({ length: 13 }, (_, topicIndex) =>
  Array.from({ length: 20 }, (_, i) => article(`full-${topicIndex}`, i, 28 - (i % 27))));
const p2 = buildArticlePool(fullStock, geos, 0).articles;
assert.equal(p2.length, 80);
console.log('P2 PASS: deep stock stops at exactly 80 articles.');

// P3: when every topic has fewer than eight items, all stock stays in date order.
const shallowStock = Array.from({ length: 13 }, (_, topicIndex) =>
  Array.from({ length: (topicIndex % 7) + 1 }, (_, i) => article(`thin-${topicIndex}`, i, 28 - topicIndex - i)));
const shallowAll = shallowStock.flat();
const shallowFloor = new Set(shallowStock.flatMap((group) => group.slice(0, 6)));
const expectedShallow = [
  ...shallowAll.filter((item) => shallowFloor.has(item)).sort((a, b) => b.date.localeCompare(a.date)),
  ...shallowAll.filter((item) => !shallowFloor.has(item)).sort((a, b) => b.date.localeCompare(a.date)),
];
const p3 = buildArticlePool(shallowStock, geos, 0).articles;
assert.deepEqual(p3.map((item) => item.link), expectedShallow.map((item) => item.link));
assert.equal(p3.length, expectedShallow.length);
console.log('P3 PASS: shallow stock is complete and in floor date order.');

// P4: coverage and pass rules retain their existing behavior.
const twoPlaces = Array.from({ length: 60 }, (_, i) => article('two-places', i, 28 - (i % 27), geos[i % 2].query));
const passing = buildArticlePool([twoPlaces], geos, 0);
assert.equal(passing.articles.length, 60);
assert.deepEqual(passing.coveredPlaces, ['Metro A', 'Region B']);
assert.equal(passing.passed, true, '60 articles in two places meet the strong-pool two-place floor');
const failing = buildArticlePool([[article('small', 0, 28, geos[0].query)]], geos, 0);
assert.deepEqual(failing.coveredPlaces, ['Metro A']);
assert.equal(failing.passed, false);
console.log('P4 PASS: strong two-place pool passes; a one-article one-place pool fails.');

// P5: use the run's exact article projection and full-payload JSON size check.
const server = await readFile(new URL('../src/server.js', import.meta.url), 'utf8');
assert.ok(server.includes("const promptArticles = articles.map((article, index) => ({ index, title: article.title, publisher: article.publisher,"));
assert.ok(server.includes("date: article.date, publishedAt: article.publishedAt, geography: article.geography, link: article.link }));"));
const measuredPool = Array.from({ length: 80 }, (_, i) => article(`topic-${i % 13}`, i, 28 - (i % 27), geos[i % 3].query, {
  title: `Weekly ${['healthcare', 'transport', 'education', 'energy'][i % 4]} update ${i}: regional services, policy changes, and new operating conditions`,
  publisher: `The ${['Metro', 'Regional', 'National'][i % 3]} Business and Public Affairs Journal`,
  link: `https://news.example.test/2026/12/${i}/weekly-regional-services-policy-update`,
}));
const promptArticles = measuredPool.map((item, index) => ({ index, title: item.title, publisher: item.publisher,
  date: item.date, publishedAt: item.publishedAt, geography: item.geography, link: item.link }));
const userPayload = {
  profile: {
    summary: 'Founder with experience in operations, product delivery, and regional service design.',
    skills: ['operations', 'product design', 'research'], workHistory: ['Founder and operator'],
    education: ['Business and systems'], traits: ['curious', 'practical'], interests: ['public services'],
    projects: ['Regional workflow tools'], limits: ['Small team'],
    facts: ['Fact A: built operational workflows', 'Fact B: works with regional service teams'],
    geography: { country: 'United States', region: 'Texas', city: 'Houston' },
  },
  tools: [], articles: promptArticles,
};
const totalChars = Buffer.byteLength(JSON.stringify(userPayload), 'utf8');
const charsPerArticle = totalChars / measuredPool.length;
console.log(`P5 input guard: ${totalChars} total characters; ${charsPerArticle.toFixed(2)} average characters per article.`);
assert.ok(totalChars <= 30000, `Full 80-article payload exceeds the unchanged 30,000-character cap: ${totalChars}`);
console.log('P5 PASS: full 80-article run payload fits the 30,000-character cap.');
