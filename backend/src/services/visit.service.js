import { PAGES, toPattern } from '../config/pages.js';
import { PageVisit } from '../models/PageVisit.js';

/** What may be counted besides pages. Stored next to them as `event:<name>`. */
export const EVENTS = ['signup_click', 'signup_done'];
const EVENT_PREFIX = 'event:';
const DAY_MS = 24 * 60 * 60 * 1000;
const campusDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' });
const dayOf = (time) => campusDay.format(time);

async function addOne(page) {
  const key = { day: dayOf(Date.now()), page };
  const add = () => PageVisit.updateOne(key, { $inc: { count: 1 } }, { upsert: true });
  await add().catch((err) => {
    if (err.code !== 11000) throw err;
    return add(); // two first visits of the day arrived together
  });
}

/** Unknown addresses share one counter, so nobody can fill the database with made-up pages. */
export function countVisit(page) {
  const pattern = toPattern(page);
  return addOne(PAGES.has(pattern) ? pattern : 'other');
}

export const countEvent = (event) => addOne(EVENT_PREFIX + event);

export async function visitSummary(days = 30) {
  const now = Date.now();
  const since = (n) => dayOf(now - (n - 1) * DAY_MS);
  const counters = await PageVisit.find({ day: { $gte: since(days) } }).lean();
  const visits = counters.filter(({ page }) => !page.startsWith(EVENT_PREFIX));
  const total = (from) =>
    visits.filter((v) => v.day >= from).reduce((sum, { count }) => sum + count, 0);

  const pages = new Map();
  visits.forEach(({ page, count }) => pages.set(page, (pages.get(page) ?? 0) + count));
  const eventTotal = (event) =>
    counters
      .filter(({ page }) => page === EVENT_PREFIX + event)
      .reduce((sum, { count }) => sum + count, 0);
  return {
    today: total(since(1)),
    last7Days: total(since(7)),
    last30Days: total(since(30)),
    pages: [...pages].map(([page, count]) => ({ page, count })).sort((a, b) => b.count - a.count),
    events: Object.fromEntries(EVENTS.map((event) => [event, eventTotal(event)])),
  };
}
