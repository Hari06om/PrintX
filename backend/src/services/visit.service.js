import { PageVisit } from '../models/PageVisit.js';

const PAGES = new Set([
  '/',
  '/login',
  '/register',
  '/password',
  '/privacy',
  '/terms',
  '/shops',
  '/shops/:id/order',
  '/orders',
  '/orders/:id',
  '/orders/:id/receipt',
  '/shop/queue',
  '/shop/collect',
  '/shop/settings',
  '/admin',
]);
const DAY_MS = 24 * 60 * 60 * 1000;
const campusDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' });
const dayOf = (time) => campusDay.format(time);

/** Unknown addresses share one counter, so nobody can fill the database with made-up pages. */
export async function countVisit(page) {
  const key = { day: dayOf(Date.now()), page: PAGES.has(page) ? page : 'other' };
  const add = () => PageVisit.updateOne(key, { $inc: { count: 1 } }, { upsert: true });
  await add().catch((err) => {
    if (err.code !== 11000) throw err;
    return add(); // two first visits of the day arrived together
  });
}

export async function visitSummary(days = 30) {
  const now = Date.now();
  const since = (n) => dayOf(now - (n - 1) * DAY_MS);
  const visits = await PageVisit.find({ day: { $gte: since(days) } }).lean();
  const total = (from) =>
    visits.filter((v) => v.day >= from).reduce((sum, { count }) => sum + count, 0);

  const pages = new Map();
  visits.forEach(({ page, count }) => pages.set(page, (pages.get(page) ?? 0) + count));
  return {
    today: total(since(1)),
    last7Days: total(since(7)),
    last30Days: total(since(30)),
    pages: [...pages].map(([page, count]) => ({ page, count })).sort((a, b) => b.count - a.count),
  };
}
