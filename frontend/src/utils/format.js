/** 4800 -> "₹48", 250 -> "₹2.50" */
export const formatMoney = (paise) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: paise % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(paise / 100);

/** What someone types in rupees, as whole paise. */
export const rupeesToPaise = (rupees) => Math.round(Number(rupees) * 100);

const format = (options) => (value) =>
  new Intl.DateTimeFormat('en-IN', options)
    .format(new Date(value))
    .replace(/\b[ap]m\b/, (m) => m.toUpperCase());
export const formatDateTime = format({ dateStyle: 'medium', timeStyle: 'short' });
export const formatTime = format({ timeStyle: 'short' });

export function formatBytes(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

const suffix = { one: 'st', two: 'nd', few: 'rd', other: 'th' };
const ordinals = new Intl.PluralRules('en', { type: 'ordinal' });
export const formatOrdinal = (n) => `${n}${suffix[ordinals.select(n)]}`;

export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
export const colorLabel = (mode) => (mode === 'color' ? 'Colour' : 'B/W');
export const sidesLabel = (sides) => (sides === 'double' ? 'double-sided' : 'single-sided');

/** Midnight at the start of a local calendar day, as the API expects it. */
export function dayStart(yyyyMmDd, addDays = 0) {
  const [y, m, d] = yyyyMmDd.split('-').map(Number);
  return new Date(y, m - 1, d + addDays).toISOString();
}
/** The local calendar day, some days ago, as a date field needs it. */
export function daysAgo(days) {
  const day = new Date();
  day.setDate(day.getDate() - days);
  const two = (n) => String(n).padStart(2, '0');
  return `${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())}`;
}
export const today = () => daysAgo(0);
