import { expect, it } from 'vitest';
import { dayStart, formatMoney, formatOrdinal, rupeesToPaise } from './format.js';

it('formats money and turns rupees into whole paise', () => {
  expect(formatMoney(4800)).toBe('₹48');
  expect(formatMoney(250)).toBe('₹2.50');
  expect(rupeesToPaise('1.15')).toBe(115); // 1.15 * 100 is 114.99999999999999
});

it('writes queue positions in words people use', () => {
  expect([1, 2, 3, 4, 11, 22].map(formatOrdinal)).toEqual([
    '1st',
    '2nd',
    '3rd',
    '4th',
    '11th',
    '22nd',
  ]);
});

it('ends a search range at the next local midnight', () => {
  const hours =
    (new Date(dayStart('2026-12-31', 1)) - new Date(dayStart('2026-12-31'))) / 3_600_000;
  expect(hours).toBe(24);
});
