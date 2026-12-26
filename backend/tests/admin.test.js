import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { Order } from '../src/models/Order.js';
import { Shop } from '../src/models/Shop.js';
import { User } from '../src/models/User.js';
import { loginAs, makePdf, makeShop, makeUser, postOrder, startDb, stopDb } from './helpers.js';

vi.mock('../src/services/storage.service.js', () => ({
  uploadPdf: async (_b, ext) => `secret-id/${crypto.randomUUID()}.${ext}`,
  deletePdf: async () => {},
}));

const NO_ID = '6750000000000000000000aa';
const app = createApp();
let admin;
let pdf;
beforeAll(async () => {
  await startDb();
  admin = await loginAs(app, await makeUser({ role: 'admin' }));
  pdf = await makePdf(2);
});
afterAll(stopDb);

const code = (res) => res.body.error?.code;
async function shopWithKeeper(fields) {
  const shop = await makeShop(fields);
  const keeper = await makeUser({ role: 'shopkeeper', shopId: shop._id });
  return { shop, keeper, k: await loginAs(app, keeper) };
}
const place = async (s, shop) =>
  (await postOrder(s, { shop, file: pdf, name: 'medical-report.pdf' }).expect(201)).body.order.id;
const move = (k, id, body) => k.patch(`/api/shop/orders/${id}/status`).send(body).expect(200);
async function collect(k, id, paymentReceived) {
  await move(k, id, { status: 'printing' });
  await move(k, id, { status: 'ready' });
  await move(k, id, { status: 'collected', paymentReceived });
}
const setStatus = (user, status) =>
  admin.patch(`/api/admin/users/${user.id}/status`).send({ status }).expect(200);

describe('people', () => {
  it('lists accounts with search and filters, and no secrets', async () => {
    const { keeper, shop } = await shopWithKeeper({ name: 'List shop' });
    const zoe = await makeUser({ name: 'Zoe (x', email: 'zoe@test.dev' });
    const get = async (query) => (await admin.get(`/api/admin/users?${query}`).expect(200)).body;
    const found = await get(`q=${encodeURIComponent('ZOE (')}`);
    expect(found.users).toEqual([
      expect.objectContaining({ id: zoe.id, role: 'student', status: 'active' }),
    ]);
    expect(Object.keys(found.users[0]).sort()).toEqual(
      ['createdAt', 'email', 'id', 'name', 'role', 'status'].sort(),
    );
    const keepers = (await get('role=shopkeeper')).users;
    expect(keepers.every((u) => u.role === 'shopkeeper')).toBe(true);
    expect(keepers.find((u) => u.id === keeper.id).shopName).toBe(shop.name);
    expect((await get('blocked=true')).users).toEqual([]);
    await setStatus(zoe, 'suspended');
    expect((await get('blocked=true')).users.map((u) => u.id)).toEqual([zoe.id]);
    await admin.get('/api/admin/users?role=king').expect(422);
  });

  it('keeps every order and payment of a blocked student', async () => {
    const { shop, k } = await shopWithKeeper();
    const student = await makeUser({ name: 'Blocked student' });
    const s = await loginAs(app, student);
    const [paid, open] = [await place(s, shop), await place(s, shop)];
    await collect(k, paid, true);
    const before = await Order.find({ studentId: student.id }).lean();
    await setStatus(student, 'suspended');
    await s.get(`/api/orders/${open}`).expect(401);
    expect(await Order.find({ studentId: student.id }).lean()).toEqual(before);
    const { body } = await admin.get('/api/admin/orders?q=blocked%20student').expect(200);
    expect(body.orders.map((o) => o.id)).toEqual([open, paid]);
    await move(k, open, { status: 'printing' }); // the shop can still finish the queue
  });

  it('moves a shopkeeper, who then sees only the new shop', async () => {
    const [one, two] = [
      await shopWithKeeper({ name: 'One' }),
      await shopWithKeeper({ name: 'Two' }),
    ];
    const id = await place(await loginAs(app, await makeUser()), one.shop);
    await one.k.get(`/api/orders/${id}`).expect(200);
    const url = `/api/admin/shopkeepers/${one.keeper.id}/shop`;
    await admin.patch(url).send({ shopId: two.shop.id }).expect(200);
    await one.k.get('/api/shop').expect(401); // the old session is over
    const again = await loginAs(app, one.keeper);
    expect((await again.get('/api/shop').expect(200)).body.shop.name).toBe('Two');
    await again.get(`/api/orders/${id}`).expect(404);
    await again.get(`/api/orders/${id}/file`).expect(404);

    await admin.patch(url).send({ shopId: NO_ID }).expect(404);
    const student = await makeUser();
    await admin
      .patch(`/api/admin/shopkeepers/${student.id}/shop`)
      .send({ shopId: two.shop.id })
      .expect(404);
    expect((await User.findById(student.id)).shopId).toBeUndefined();
  });

  it('removes a shopkeeper from the shop but keeps the account record', async () => {
    const { shop, keeper, k } = await shopWithKeeper({ name: 'Leaving' });
    const people = async () => {
      const { shops } = (await admin.get('/api/admin/shops').expect(200)).body;
      return shops.find((x) => x.id === shop.id).shopkeepers.map((p) => p.id);
    };
    expect(await people()).toEqual([keeper.id]);
    await setStatus(keeper, 'deactivated');
    expect(await people()).toEqual([]);
    await k.get('/api/shop').expect(401);
    expect(await User.exists({ _id: keeper.id })).toBeTruthy();
    await setStatus(keeper, 'active');
    expect(await people()).toEqual([keeper.id]);
  });

  it('never makes an admin, or changes a role', async () => {
    const { shop } = await shopWithKeeper();
    const user = await makeUser();
    await admin
      .patch(`/api/admin/users/${user.id}/status`)
      .send({ status: 'active', role: 'admin' })
      .expect(200);
    const added = { name: 'New one', email: 'new@test.dev', shopId: shop.id, role: 'admin' };
    await admin.post('/api/admin/shopkeepers').send(added).expect(201);
    expect((await User.findById(user.id)).role).toBe('student');
    expect((await User.findOne({ email: 'new@test.dev' })).role).toBe('shopkeeper');
  });
});

describe('shops', () => {
  it('changes the details, and old orders keep the old price', async () => {
    const { shop } = await shopWithKeeper();
    const s = await loginAs(app, await makeUser());
    const id = await place(s, shop);
    const url = `/api/admin/shops/${shop.id}`;
    const changes = {
      name: 'New name',
      maxWaitingOrders: 5,
      pricing: { bwPerPagePaise: 300 },
      waitingCount: 0, // counters are out of reach
      nextTokenNumber: 1,
    };
    const { body } = await admin.patch(url).send(changes).expect(200);
    expect(body.shop).toMatchObject({ name: 'New name', maxWaitingOrders: 5, waitingCount: 1 });
    expect(body.shop.pricing).toMatchObject({ bwPerPagePaise: 300, colorPerPagePaise: 1000 });
    expect((await Shop.findById(shop.id)).nextTokenNumber).toBe(2);
    const { order } = (await s.get(`/api/orders/${id}`).expect(200)).body;
    expect([order.totalPricePaise, order.shop.name]).toEqual([400, 'Block 34']);
    await admin.patch(url).send({ name: '' }).expect(422);
    await admin.patch(`/api/admin/shops/${NO_ID}`).send(changes).expect(404);
  });

  it('closes a shop so that its shopkeeper cannot open it again', async () => {
    const { shop, k } = await shopWithKeeper();
    const s = await loginAs(app, await makeUser());
    const id = await place(s, shop);
    const close = (closedByAdmin) =>
      admin.patch(`/api/admin/shops/${shop.id}`).send({ closedByAdmin }).expect(200);
    await close(true);
    const refused = await k.patch('/api/shop').send({ isOpen: true }).expect(403);
    expect(code(refused)).toBe('SHOP_CLOSED_BY_ADMIN');
    await k.patch('/api/shop').send({ closedByAdmin: false }).expect(200); // ignored
    expect(await Shop.findById(shop.id)).toMatchObject({ closedByAdmin: true, isOpen: false });
    expect(code(await postOrder(s, { shop, file: pdf }).expect(409))).toBe('SHOP_UNAVAILABLE');
    // Orders from before are still served, and other settings still work.
    await move(k, id, { status: 'printing' });
    await k.patch('/api/shop').send({ avgMinutesPerOrder: 4 }).expect(200);

    await close(false);
    expect((await Shop.findById(shop.id)).isOpen).toBe(false);
    await k.patch('/api/shop').send({ isOpen: true }).expect(200);
    await place(s, shop);
  });
});

describe('orders and money', () => {
  it('shows orders, payments and totals that agree, and nothing about files', async () => {
    const [a, b] = [await shopWithKeeper({ name: 'A' }), await shopWithKeeper({ name: 'B' })];
    const s = await loginAs(app, await makeUser({ name: 'Money student' }));
    const from = new Date().toISOString();
    const paid = await place(s, a.shop); // 2 pages at 200 paise
    const unrecorded = await place(s, a.shop);
    await collect(a.k, paid, true);
    await collect(a.k, unrecorded, false);
    const other = await place(s, b.shop);
    const cancelled = await place(s, b.shop);
    await s.patch(`/api/orders/${cancelled}/cancel`).expect(200);

    const list = async (query = '') =>
      (await admin.get(`/api/admin/orders?from=${from}${query}`).expect(200)).body.orders;
    const ids = async (query) => (await list(query)).map((o) => o.id);
    const all = await list();
    expect(all.map((o) => o.id)).toEqual([cancelled, other, unrecorded, paid]);
    expect(all[3]).toMatchObject({
      studentName: 'Money student',
      shop: { name: 'A' },
      status: 'collected',
      paymentStatus: 'paid',
      paidAt: expect.any(String),
      totalPricePaise: 400,
    });
    expect(JSON.stringify(all)).not.toMatch(/medical-report|secret-id|"file|collectionCode/);

    expect(await ids('&payment=paid')).toEqual([paid]);
    expect(await ids('&status=pending,cancelled')).toEqual([cancelled, other]);
    expect(await ids(`&shopId=${a.shop.id}`)).toEqual([unrecorded, paid]);
    expect(await ids(`&to=${from}`)).toEqual([]);
    await admin.get('/api/admin/orders?shopId=abc').expect(422);

    const total = async (query = '') =>
      (await admin.get(`/api/admin/orders/summary?from=${from}${query}`).expect(200)).body.summary;
    expect(await total()).toEqual({
      orders: 4,
      collected: 2,
      paidPaise: 400,
      unrecordedPaise: 400,
      shops: [
        expect.objectContaining({ name: 'A', orders: 2, paidPaise: 400 }),
        expect.objectContaining({ name: 'B', orders: 2, collected: 0, paidPaise: 0 }),
      ],
    });
    expect(await total(`&shopId=${b.shop.id}`)).toMatchObject({ orders: 2, paidPaise: 0 });
  });

  it('pages through long lists without repeating an order', async () => {
    const fields = await Order.findOne().select('+collectionCode +file.publicId -_id').lean();
    await Order.collection.insertMany(
      Array.from({ length: 25 }, (_, i) => ({
        ...fields,
        requestId: `page-${i}`,
        collectionCode: `page-${i}`,
        tokenNumber: 1000 + i,
        createdAt: new Date('2020-01-01'),
      })),
    );
    const page = async (n) =>
      (await admin.get(`/api/admin/orders?to=2020-02-01&page=${n}`).expect(200)).body;
    const [first, second] = [await page(1), await page(2)];
    expect([first.orders.length, first.hasMore]).toEqual([20, true]);
    expect([second.orders.length, second.hasMore]).toEqual([5, false]);
    expect(new Set([...first.orders, ...second.orders].map((o) => o.id)).size).toBe(25);
  });
});
