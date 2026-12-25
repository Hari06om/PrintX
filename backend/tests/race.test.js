import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { cleanup } from '../src/scripts/cleanup.js';
import { Order } from '../src/models/Order.js';
import { Shop } from '../src/models/Shop.js';
import { User } from '../src/models/User.js';
import { createOrder } from '../src/services/order.service.js';
import * as storage from '../src/services/storage.service.js';
import { changeStatus } from '../src/services/transition.service.js';
import { makePdf, makeShop, makeUser, startDb, stopDb } from './helpers.js';

vi.mock('../src/services/storage.service.js', () => ({
  // no real uploads
  uploadPdf: vi.fn(async () => `test/${crypto.randomUUID()}.pdf`),
  deletePdf: vi.fn(async () => {}),
}));

let file;
beforeAll(async () => {
  await startDb();
  const buffer = await makePdf();
  file = { buffer, originalname: 'notes.pdf', size: buffer.length };
});
afterAll(stopDb);
beforeEach(() => vi.clearAllMocks());

const place = (student, shop, extra = {}) =>
  createOrder({
    studentId: student.id,
    requestId: crypto.randomUUID(),
    file,
    input: { shopId: shop.id, copies: 1, colorMode: 'bw', ...extra.input },
    ...extra.top,
  });
const asStudent = (user) => ({ id: user.id, role: 'student' });
const asKeeper = (shop) => ({ id: 'b'.repeat(24), role: 'shopkeeper', shopId: shop.id });
const waiting = async (shop) => (await Shop.findById(shop.id)).waitingCount;
const active = async (user) => (await User.findById(user.id)).activeOrderCount;
const won = (results) => results.filter((r) => r.status === 'fulfilled').map((r) => r.value);
const lost = (results) => results.filter((r) => r.status === 'rejected').map((r) => r.reason);

it('never exceeds the limit or repeats a token, and has one winner per order', async () => {
  const shop = await makeShop({ maxWaitingOrders: 3 });
  const students = await Promise.all(Array.from({ length: 10 }, () => makeUser()));

  const results = await Promise.allSettled(students.map((s) => place(s, shop)));
  const orders = won(results);
  expect(orders).toHaveLength(3);
  expect(new Set(orders.map((o) => o.tokenNumber)).size).toBe(3);
  expect(lost(results).every((e) => e.code === 'SHOP_UNAVAILABLE')).toBe(true);
  expect(await waiting(shop)).toBe(3);
  expect(storage.deletePdf).toHaveBeenCalledTimes(7); // every refused upload is removed

  // Cancel and Print at the same moment: exactly one succeeds, the other gets 409.
  const [o] = orders;
  const race = await Promise.allSettled([
    changeStatus({
      orderId: o.id,
      to: 'cancelled',
      user: { id: String(o.studentId), role: 'student' },
    }),
    changeStatus({ orderId: o.id, to: 'printing', user: asKeeper(shop) }),
  ]);
  expect(won(race)).toHaveLength(1);
  expect(lost(race)[0].status).toBe(409);
});

it('lets only one of two students take the last place', async () => {
  const shop = await makeShop({ maxWaitingOrders: 1 });
  const [a, b] = await Promise.all([makeUser(), makeUser()]);
  const results = await Promise.allSettled([place(a, shop), place(b, shop)]);
  expect(won(results)).toHaveLength(1);
  expect(await waiting(shop)).toBe(1);
  expect((await active(a)) + (await active(b))).toBe(1);
});

it('turns a double-click into one order, even for the last place', async () => {
  const shop = await makeShop({ maxWaitingOrders: 1 });
  const student = await makeUser();
  const top = { requestId: crypto.randomUUID() };
  const orders = await Promise.all([1, 2, 3].map(() => place(student, shop, { top })));
  expect(new Set(orders.map((o) => o.id)).size).toBe(1);
  expect(await waiting(shop)).toBe(1);
  expect(await active(student)).toBe(1);

  const uploads = await Promise.all(storage.uploadPdf.mock.results.map((r) => r.value));
  const saved = await Order.findById(orders[0].id).select('+file.publicId');
  const deleted = storage.deletePdf.mock.calls.map(([id]) => id);
  expect(deleted.sort()).toEqual(uploads.filter((id) => id !== saved.file.publicId).sort());
});

it('refuses a 4th active order, also when the orders arrive together', async () => {
  const shop = await makeShop();
  const student = await makeUser();
  const results = await Promise.allSettled([1, 2, 3, 4, 5].map(() => place(student, shop)));
  expect(won(results)).toHaveLength(3);
  expect(lost(results).every((e) => e.code === 'ACTIVE_LIMIT')).toBe(true);
  expect(await active(student)).toBe(3);
  expect(await waiting(shop)).toBe(3); // the refused orders gave their place back
});

it('frees the place exactly once when Ready is pressed twice', async () => {
  const shop = await makeShop();
  const student = await makeUser();
  const order = await place(student, shop);
  const go = (to) => changeStatus({ orderId: order.id, to, user: asKeeper(shop) });
  await go('printing');
  expect(await waiting(shop)).toBe(1);
  const results = await Promise.allSettled([go('ready'), go('ready')]);
  expect(won(results)).toHaveLength(1);
  expect(lost(results)[0].code).toBe('INVALID_TRANSITION');
  expect(await waiting(shop)).toBe(0);
  expect(await active(student)).toBe(0);
});

it('keeps counts right after cancel and reject, and removes the file', async () => {
  const shop = await makeShop();
  const student = await makeUser();
  const [a, b] = [await place(student, shop), await place(student, shop)];
  await changeStatus({ orderId: a.id, to: 'cancelled', user: asStudent(student) });
  await changeStatus({ orderId: b.id, to: 'rejected', reason: 'Torn', user: asKeeper(shop) });
  expect(await waiting(shop)).toBe(0);
  expect(await active(student)).toBe(0);
  expect((await Order.findById(b.id)).rejectionReason).toBe('Torn');
  expect((await Order.findById(b.id)).file.deletedAt).toBeInstanceOf(Date);
  expect(storage.deletePdf).toHaveBeenCalledTimes(2);
});

it('closed and lowered shops refuse new orders but finish old ones', async () => {
  const shop = await makeShop();
  const student = await makeUser();
  const order = await place(student, shop);
  await place(await makeUser(), shop);

  await Shop.updateOne({ _id: shop.id }, { maxWaitingOrders: 1 });
  await expect(place(await makeUser(), shop)).rejects.toMatchObject({ code: 'SHOP_UNAVAILABLE' });
  await Shop.updateOne({ _id: shop.id }, { maxWaitingOrders: 20, isOpen: false });
  await expect(place(await makeUser(), shop)).rejects.toMatchObject({ code: 'SHOP_UNAVAILABLE' });

  await changeStatus({ orderId: order.id, to: 'printing', user: asKeeper(shop) });
  expect(await waiting(shop)).toBe(2);
});

it('leaves nothing behind when the order cannot be saved after the upload', async () => {
  const shop = await makeShop();
  const student = await makeUser();
  const create = vi.spyOn(Order, 'create').mockRejectedValueOnce(new Error('disk full'));
  await expect(place(student, shop)).rejects.toThrow('disk full');
  create.mockRestore();
  expect(storage.deletePdf).toHaveBeenCalledTimes(1);
  expect(await waiting(shop)).toBe(0);
  expect(await active(student)).toBe(0);
  expect((await Shop.findById(shop.id)).nextTokenNumber).toBe(1);
});

it('retries a failed file delete with the cleanup script', async () => {
  const shop = await makeShop();
  const student = await makeUser();
  const order = await place(student, shop);
  storage.deletePdf.mockRejectedValueOnce(new Error('Cloudinary is down'));
  await changeStatus({ orderId: order.id, to: 'cancelled', user: asStudent(student) });
  expect((await Order.findById(order.id)).file.deletedAt).toBeUndefined();
  expect((await cleanup()).deleted).toBeGreaterThanOrEqual(1);
  expect((await Order.findById(order.id)).file.deletedAt).toBeInstanceOf(Date);
  expect(await cleanup()).toEqual({ closed: 0, deleted: 0, failed: 0 });
});
