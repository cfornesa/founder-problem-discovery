import { mapWithConcurrency } from './search-retry.js';

const dayMs = 24 * 60 * 60 * 1000;

export function parseBraveNewsResults(payload, geography, now = new Date()) {
  return (payload?.results || []).flatMap((item) => {
    const title = String(item.title || '').trim();
    const link = String(item.url || '').trim();
    let url;
    try { url = new URL(link); } catch { return []; }
    if (!['http:', 'https:'].includes(url.protocol) || !title) return [];
    const date = new Date(item.page_age || item.published || item.age || '');
    const age = now.valueOf() - date.valueOf();
    if (Number.isNaN(date.valueOf()) || age < 0 || age > 7 * dayMs) return [];
    return [{ title, link, publisher: url.hostname.replace(/^www\./i, ''), date: date.toISOString().slice(0, 10), publishedAt: date.toISOString(), query: '', geography }];
  });
}

export function buildArticlePool(articleLists, geo, failedQueries) {
  const deduped = [...new Map(articleLists.flat().map((item) => [item.link, item])).values()]
    .sort((a, b) => b.date.localeCompare(a.date));
  const groups = new Map();
  const noTopic = Symbol('no topic');
  for (const article of deduped) {
    const topic = article.topic == null ? noTopic : article.topic;
    if (!groups.has(topic)) groups.set(topic, []);
    groups.get(topic).push(article);
  }
  const floor = new Set([...groups.values()].flatMap((group) => group.slice(0, 5)));
  const floorArticles = deduped.filter((article) => floor.has(article)).slice(0, 80);
  const remaining = deduped.filter((article) => !floor.has(article));
  const articles = [...floorArticles, ...remaining.slice(0, 80 - floorArticles.length)];
  const coveredPlaces = [...new Set(articles.map((article) => geo.find((entry) => entry.query === article.geography)?.label).filter(Boolean))];
  const strongPool = failedQueries === 0 && articles.length >= 60;
  const placeFloor = coveredPlaces.length === 2 && strongPool ? 2 : 3;
  return { articles, coveredPlaces, passed: articles.length >= 8 && coveredPlaces.length >= placeFloor };
}

export async function chooseArticlePool({ googleLists, googleFailures, searchTasks, geo, braveSearch, braveAvailable }) {
  const google = buildArticlePool(googleLists, geo, googleFailures);
  if (google.passed || !braveAvailable) {
    return { ...google, articleLists: googleLists, source: google.passed ? 'google_news' : 'none', googleFailures, braveRequests: 0, braveAvailable, braveFailures: 0 };
  }
  let braveFailures = 0;
  const braveLists = await mapWithConcurrency(searchTasks, 2, async (task) => {
    try { return await braveSearch(task); }
    catch { braveFailures += 1; return []; }
  });
  const brave = buildArticlePool(braveLists, geo, braveFailures);
  return { ...brave, articleLists: braveLists, source: brave.passed ? 'brave_news' : 'none', googleFailures, braveRequests: searchTasks.length, braveAvailable, braveFailures };
}
