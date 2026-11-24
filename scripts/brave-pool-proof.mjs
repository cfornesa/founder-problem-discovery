import assert from 'node:assert/strict';
import { chooseArticlePool, parseBraveNewsResults } from '../src/article-pool.js';

const now = new Date('2026-11-24T12:00:00.000Z');
const geo = [
  { label: 'city', query: 'City' },
  { label: 'region', query: 'Region' },
  { label: 'national', query: 'Country' },
];
const tasks = Array.from({ length: 13 }, (_, index) => ({ topic: `topic-${index}`, geography: geo[index % geo.length] }));
function fixtureArticles(task, taskIndex, prefix = 'brave') {
  return Array.from({ length: 20 }, (_, index) => {
    const id = taskIndex * 20 + index;
    return { title: `${prefix} title ${id}`, link: `https://${prefix}.example/${id}`, publisher: `${prefix}.example`, date: '2026-11-24', geography: task.geography.query };
  });
}

let requests = 0;
const p1 = await chooseArticlePool({
  googleLists: tasks.map(() => []), googleFailures: 13, searchTasks: tasks, geo, braveAvailable: true,
  braveSearch: async (task) => fixtureArticles(task, requests++),
});
assert.equal(p1.source, 'brave_news');
assert.equal(p1.passed, true);
assert.equal(p1.braveRequests, 13);
assert.equal(p1.articles.length, 80);
assert.equal(p1.googleFailures, 13);
console.log('P1 EXERCISED: Brave served the passing pool; Google failures=13; Brave requests=13.');

let p2Requests = 0;
const googlePass = tasks.map((task, index) => fixtureArticles(task, index, 'google'));
const p2 = await chooseArticlePool({
  googleLists: googlePass, googleFailures: 0, searchTasks: tasks, geo, braveAvailable: true,
  braveSearch: async () => { p2Requests += 1; return []; },
});
assert.equal(p2.source, 'google_news');
assert.equal(p2.passed, true);
assert.equal(p2.braveRequests, 0);
assert.equal(p2Requests, 0);
console.log('P2 EXERCISED: Google served the passing pool; Brave requests=0.');

const p3 = await chooseArticlePool({
  googleLists: tasks.map(() => []), googleFailures: 13, searchTasks: tasks, geo, braveAvailable: false,
  braveSearch: async () => { throw new Error('must not run'); },
});
assert.equal(p3.passed, false);
assert.equal(p3.source, 'none');
assert.equal(p3.braveRequests, 0);
assert.equal(p3.braveAvailable, false);
console.log('P3 EXERCISED: same pool-failure gate; fallback unavailable; Brave requests=0.');

const parsed = parseBraveNewsResults({ results: [
  { title: 'Recent source', url: 'https://www.publisher.example/news', page_age: now.toISOString() },
  { title: 'Old source', url: 'https://old.example/news', page_age: '2026-11-10T00:00:00Z' },
  { title: 'Bad URL', url: 'javascript:alert(1)', page_age: now.toISOString() },
] }, 'City', now);
assert.equal(parsed.length, 1);
assert.equal(parsed[0].publisher, 'publisher.example');
console.log('Brave parsing fixture: seven-day filter and URL-host publisher label passed.');
