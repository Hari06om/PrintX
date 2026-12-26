import { Readable } from 'node:stream';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { Order } from '../src/models/Order.js';
import { Shop } from '../src/models/Shop.js';
import { User } from '../src/models/User.js';
import { seed } from '../src/scripts/seed.js';
import {
  PASSWORD,
  PNG,
  loginAs,
  makePdf,
  makeShop,
  makeUser,
  postOrder,
  startDb,
  stopDb,
} from './helpers.js';

vi.mock('../src/services/storage.service.js', () => ({
  uploadPdf: async (_b, ext) => `test/${crypto.randomUUID()}.${ext}`,
  deletePdf: async () => {},
  openPdf: async () => Readable.from([Buffer.from('%PDF-the-file')]),
}));

const app = createApp();
let pdf;
beforeAll(async () => {
  await startDb();
  pdf = await makePdf(12);
});
afterAll(stopDb);

/** A shop with its keeper and one student, all logged in. */
async function world(shopFields) {
  const shop = await makeShop(shopFields);
  const [student, keeper] = await Promise.all([
    makeUser({ name: 'Asha' }),
    makeUser({ name: 'Meera', role: 'shopkeeper', shopId: shop._id }),
  ]);
  const [s, k] = await Promise.all([loginAs(app, student), loginAs(app, keeper)]);
  return { shop, student, keeper, s, k };
}
const setStatus = (k, id, body) => k.patch(`/api/shop/orders/${id}/status`).send(body);
const errorCode = (res) => res.body.error?.code;

describe('accounts', () => {
  it('registers a student whatever role is sent, and keeps the session', async () => {
    const agent = request.agent(app);
    const body = { name: 'Asha', email: 'Asha@Test.dev', password: 'long-enough', role: 'admin' };
    const res = await agent.post('/api/auth/register').send(body).expect(201);
    expect(res.body.user).toMatchObject({ email: 'asha@test.dev', role: 'student' });
    expect(JSON.stringify(res.body)).not.toMatch(/hash/i);
    expect(res.headers['set-cookie'][0]).toMatch(/HttpOnly; SameSite=Lax/);
    expect((await agent.get('/api/auth/me').expect(200)).body.user.name).toBe('Asha');

    const again = await request(app).post('/api/auth/register').send(body).expect(409);
    expect(errorCode(again)).toBe('EMAIL_TAKEN');

    await agent.post('/api/auth/logout').expect(204);
    await agent.get('/api/auth/me').expect(401);
  });

  it('gives the same answer for a wrong email and a wrong password', async () => {
    const user = await makeUser();
    const tryLogin = (email) =>
      request(app).post('/api/auth/login').send({ email, password: 'wrong-password' });
    const [a, b] = await Promise.all([tryLogin(user.email), tryLogin('nobody@test.dev')]);
    expect(a.status).toBe(401);
    expect(a.body).toEqual(b.body);
  });

  it('limits login attempts per email', async () => {
    const attempt = () =>
      request(app)
        .post('/api/auth/login')
        .send({ email: { $ne: null }, password: 'x' });
    const codes = [];
    for (let i = 0; i < 11; i += 1) codes.push((await attempt()).status);
    expect(codes.slice(0, 10).every((c) => c === 422)).toBe(true); // injection never gets in
    expect(codes[10]).toBe(429);
  });

  it('changes a password only with the current one', async () => {
    const user = await makeUser({ mustChangePassword: true });
    const agent = await loginAs(app, user);
    const change = (currentPassword) =>
      agent.post('/api/auth/password').send({ currentPassword, newPassword: 'brand-new-one' });
    expect((await change('nope')).body.error.details[0].field).toBe('currentPassword');
    expect((await change(PASSWORD).expect(200)).body.user.mustChangePassword).toBeUndefined();
    await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: 'brand-new-one' })
      .expect(200);
  });

  it('blocks writes from another site, bad JSON and unknown routes', async () => {
    const evil = await request(app).post('/api/auth/logout').set('Origin', 'https://evil.test');
    expect([evil.status, errorCode(evil)]).toEqual([403, 'BAD_ORIGIN']);
    const bad = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{oops');
    expect([bad.status, errorCode(bad)]).toEqual([400, 'BAD_JSON']);
    await request(app).get('/api/nothing').expect(404);
    await request(app).get('/api/health').expect(200, { ok: true });
  });
});

describe('access rules', () => {
  it('needs a session, and the right role', async () => {
    const { shop, s, k } = await world();
    for (const url of ['/shops', '/orders/my', '/shop', '/shop/orders', '/admin/shops']) {
      await request(app).get(`/api${url}`).expect(401);
    }
    for (const url of ['/shop', '/shop/orders', '/admin/shops']) {
      expect(errorCode(await s.get(`/api${url}`).expect(403))).toBe('FORBIDDEN');
    }
    await k.get('/api/admin/shops').expect(403);
    await k.get('/api/orders/my').expect(403);
    await postOrder(k, { shop, file: pdf }).expect(403);
    const { body } = await s.get('/api/shops').expect(200);
    expect(body.shops[0]).toHaveProperty('accepting');
  });

  it('hides orders, receipts and files from everyone else', async () => {
    const [mine, other] = await Promise.all([world(), world()]);
    const { id } = (await postOrder(mine.s, { shop: mine.shop, file: pdf }).expect(201)).body.order;

    for (const path of [id, `${id}/receipt`, `${id}/receipt.pdf`]) {
      await mine.s.get(`/api/orders/${path}`).expect(200);
      await mine.k.get(`/api/orders/${path}`).expect(200);
      await other.s.get(`/api/orders/${path}`).expect(404);
      await other.k.get(`/api/orders/${path}`).expect(404);
    }
    await other.s.get(`/api/orders/${id}/file`).expect(404);
    await other.k.get(`/api/orders/${id}/file`).expect(404);
    await request(app).get(`/api/orders/${id}/file`).expect(401);
    const admin = await loginAs(app, await makeUser({ role: 'admin' }));
    await admin.get(`/api/orders/${id}/file`).expect(403);

    await other.s.patch(`/api/orders/${id}/cancel`).expect(404);
    await setStatus(other.k, id, { status: 'printing' }).expect(404);
    await mine.s.get('/api/orders/not-an-id').expect(404);
  });
});

describe('placing an order', () => {
  it('uses the saved rates and ignores a price sent by the browser', async () => {
    const { shop, s } = await world();
    const res = await postOrder(s, {
      shop,
      file: pdf,
      copies: 2,
      totalPricePaise: 1,
      unitPricePaise: 1,
      name: 'नोट्स.pdf',
    }).expect(201);
    expect(res.body.order).toMatchObject({
      tokenNumber: 1,
      status: 'pending',
      pageCount: 12,
      unitPricePaise: 200,
      totalPricePaise: 4800,
      queuePosition: 1,
      fileName: 'नोट्स.pdf',
    });
    expect(JSON.stringify(res.body)).not.toMatch(/publicId|collectionCode/);
  });

  it('refuses bad fields and bad files with a clear code', async () => {
    const { shop, s } = await world();
    for (const copies of [0, -1, 1.5, 51]) {
      const res = await postOrder(s, { shop, file: pdf, copies }).expect(422);
      expect(res.body.error.details[0].field).toBe('copies');
    }
    expect(errorCode(await postOrder(s, { shop, file: PNG }).expect(422))).toBe('NOT_A_PDF');
    const huge = Buffer.alloc(10 * 1024 * 1024 + 1, 32);
    expect(errorCode(await postOrder(s, { shop, file: huge }).expect(413))).toBe('FILE_TOO_LARGE');
    await postOrder(s, { shop, file: pdf, key: 'not-a-uuid' }).expect(422);
    await postOrder(s, { shop, file: pdf, sides: 'double' }).expect(422);
    await s.post('/api/orders').field('shopId', shop.id).expect(422);
    expect((await Shop.findById(shop.id)).waitingCount).toBe(0);
  });

  it('accepts a photo as one page and double-sided printing where offered', async () => {
    const { shop, s } = await world({ supports: { color: true, duplex: true } });
    const res = await postOrder(s, {
      shop,
      file: PNG,
      name: 'photo.png',
      sides: 'double',
      colorMode: 'color',
    }).expect(201);
    expect(res.body.order).toMatchObject({
      pageCount: 1,
      totalPricePaise: 1000,
      options: { sides: 'double' },
    });
  });

  it('returns the first order when the same request is repeated', async () => {
    const { shop, s } = await world();
    const key = crypto.randomUUID();
    const a = await postOrder(s, { shop, file: pdf, key }).expect(201);
    const b = await postOrder(s, { shop, file: pdf, key }).expect(201);
    expect(b.body.order.id).toBe(a.body.order.id);
  });

  it('refuses an order at a full shop', async () => {
    const { shop, s } = await world({ maxWaitingOrders: 1 });
    await postOrder(s, { shop, file: pdf }).expect(201);
    const res = await postOrder(s, { shop, file: pdf }).expect(409);
    expect(errorCode(res)).toBe('SHOP_UNAVAILABLE');
  });
});

describe('the whole journey', () => {
  it('goes from Pending to Collected, with QR, payment and receipt', async () => {
    const { shop, s, k } = await world();
    const other = await world();
    const { id } = (await postOrder(s, { shop, file: pdf, copies: 2 }).expect(201)).body.order;

    const queue = (await k.get('/api/shop/orders').expect(200)).body;
    expect(queue.counts).toEqual({ waiting: 1, printing: 0, ready: 0 });
    expect(queue.orders[0]).toMatchObject({ studentName: 'Asha', fileName: 'notes.pdf' });

    expect(errorCode(await setStatus(k, id, { status: 'ready' }).expect(409))).toBe(
      'INVALID_TRANSITION',
    );
    await setStatus(k, id, { status: 'printing' }).expect(200);
    await s.patch(`/api/orders/${id}/cancel`).expect(409);

    const { collectionCode: early } = await Order.findById(id).select('+collectionCode');
    const scan = (agent, code) => agent.post('/api/shop/orders/verify-qr').send({ code });
    expect(errorCode(await scan(k, early).expect(409))).toBe('NOT_READY');

    const ready = await setStatus(k, id, { status: 'ready' }).expect(200);
    expect(ready.body.order.collectionCode).toBeUndefined(); // never for the shop
    const { collectionCode } = (await s.get(`/api/orders/${id}`)).body.order;
    expect(collectionCode).toHaveLength(32);

    await scan(k, 'unknown-code').expect(404);
    expect(errorCode(await scan(other.k, collectionCode).expect(403))).toBe('WRONG_SHOP');
    const found = await scan(k, collectionCode).expect(200);
    expect(found.body.order).toMatchObject({ id, studentName: 'Asha', totalPricePaise: 4800 });
    expect((await Order.findById(id)).status).toBe('ready'); // scanning alone changes nothing

    await k
      .patch('/api/shop')
      .send({ pricing: { bwPerPagePaise: 900 } })
      .expect(200);
    const before = (await s.get(`/api/orders/${id}/receipt`)).body.receipt;
    expect(before).toMatchObject({
      number: 'PX-1',
      unitPricePaise: 200,
      totalPricePaise: 4800,
      paymentStatus: 'unpaid',
    });

    await setStatus(k, id, { status: 'collected', paymentReceived: true }).expect(200);
    const replay = await scan(k, collectionCode).expect(409);
    expect(replay.body.error.details).toMatchObject({ status: 'collected', tokenNumber: 1 });
    const after = (await s.get(`/api/orders/${id}/receipt`)).body.receipt;
    expect(after.paymentStatus).toBe('paid');
    expect(after.paidAt).toBeTruthy();
    expect((await s.get(`/api/orders/${id}`)).body.order.collectionCode).toBeUndefined();
    expect(errorCode(await k.get(`/api/orders/${id}/file`).expect(409))).toBe('INVALID_TRANSITION');

    const file = await s.get(`/api/orders/${id}/receipt.pdf`).expect(200);
    expect(file.headers['content-type']).toBe('application/pdf');
  });

  it('needs a reason to reject, and shows it to the student', async () => {
    const { shop, s, k } = await world();
    const { id } = (await postOrder(s, { shop, file: pdf })).body.order;
    await setStatus(k, id, { status: 'rejected' }).expect(422);
    await setStatus(k, id, { status: 'rejected', reason: 'File will not print' }).expect(200);
    const { order } = (await s.get(`/api/orders/${id}`)).body;
    expect(order).toMatchObject({ status: 'rejected', rejectionReason: 'File will not print' });
  });
});

describe('lists and settings', () => {
  it('groups my orders, and finds shop orders by token, name and date', async () => {
    const { shop, s, k } = await world();
    const ids = [];
    for (let i = 0; i < 2; i += 1) {
      ids.push((await postOrder(s, { shop, file: pdf })).body.order.id);
    }
    await s.patch(`/api/orders/${ids[0]}/cancel`).expect(200);

    const mine = async (group) => (await s.get(`/api/orders/my?group=${group}`)).body.orders;
    expect((await mine('active')).map((o) => o.id)).toEqual([ids[1]]);
    expect((await mine('past')).map((o) => o.id)).toEqual([ids[0]]);

    const find = async (query) =>
      (await k.get('/api/shop/orders').query(query).expect(200)).body.orders.map((o) => o.id);
    const ended = 'collected,not_collected,cancelled,rejected';
    expect(await find({ token: 1 })).toEqual([ids[0]]);
    expect(await find({ status: ended, q: 'ash' })).toEqual([ids[0]]);
    expect(await find({ status: ended, q: '.*' })).toEqual([]);
    expect(await find({ status: ended, q: '1' })).toEqual([ids[0]]);
    const hourAgo = new Date(Date.now() - 3_600_000).toISOString();
    expect(await find({ status: ended, from: hourAgo })).toEqual([ids[0]]);
    expect(await find({ status: ended, to: hourAgo })).toEqual([]);
    await k.get('/api/shop/orders?status=nonsense').expect(422);
  });

  it('pages lists 20 at a time', async () => {
    const { shop, student, k } = await world({ maxWaitingOrders: 50 });
    await Order.insertMany(
      Array.from({ length: 23 }, (_, i) => ({
        studentId: student._id,
        shopId: shop._id,
        requestId: `r${i}`,
        tokenNumber: i + 1,
        file: { publicId: 'x', originalName: 'x.pdf', bytes: 1 },
        pageCount: 1,
        copies: 1,
        options: { colorMode: 'bw' },
        unitPricePaise: 1,
        totalPricePaise: 1,
        collectionCode: `${shop.id}-${i}`,
      })),
    );
    const one = (await k.get('/api/shop/orders')).body;
    const two = (await k.get('/api/shop/orders?page=2')).body;
    expect([one.orders.length, one.hasMore, two.orders.length, two.hasMore]).toEqual([
      20,
      true,
      3,
      false,
    ]);
    expect(one.orders[0].tokenNumber).toBe(1); // oldest first
  });

  it('changes only the allowed shop settings', async () => {
    const { shop, k } = await world();
    const res = await k
      .patch('/api/shop')
      .send({ isOpen: false, supports: { duplex: true }, waitingCount: 99, nextTokenNumber: 1000 })
      .expect(200);
    expect(res.body.shop).toMatchObject({
      isOpen: false,
      accepting: false,
      waitingCount: 0,
      supports: { color: true, duplex: true },
    });
    expect((await Shop.findById(shop.id)).nextTokenNumber).toBe(1);
    for (const bad of [
      { maxWaitingOrders: 0 },
      { maxWaitingOrders: 201 },
      { pricing: { bwPerPagePaise: 0 } },
    ]) {
      await k.patch('/api/shop').send(bad).expect(422);
    }
  });
});

describe('admin', () => {
  it('creates a shop and a shopkeeper, and shows the password once', async () => {
    const admin = await loginAs(app, await makeUser({ role: 'admin' }));
    const { shop } = (
      await admin
        .post('/api/admin/shops')
        .send({
          name: 'Hostel Stationers',
          location: 'BH-3 market',
          pricing: { bwPerPagePaise: 150, colorPerPagePaise: 900 },
        })
        .expect(201)
    ).body;
    const keeper = { name: 'Imran', email: 'imran@test.dev', shopId: shop.id };
    const made = (await admin.post('/api/admin/shopkeepers').send(keeper).expect(201)).body;
    await admin.post('/api/admin/shopkeepers').send(keeper).expect(409);

    const login = (password) =>
      request(app).post('/api/auth/login').send({ email: keeper.email, password });
    const first = await login(made.temporaryPassword).expect(200);
    expect(first.body.user).toMatchObject({ shopId: shop.id, mustChangePassword: true });

    const reset = await admin
      .post(`/api/admin/shopkeepers/${made.shopkeeper.id}/reset-password`)
      .expect(200);
    await login(made.temporaryPassword).expect(401);
    await login(reset.body.temporaryPassword).expect(200);

    const list = (await admin.get('/api/admin/shops').expect(200)).body.shops;
    expect(list.find((x) => x.id === shop.id).shopkeepers[0].email).toBe(keeper.email);
    expect(JSON.stringify(list)).not.toMatch(/password/i);

    const student = await makeUser();
    await admin.post(`/api/admin/shopkeepers/${student.id}/reset-password`).expect(404);
    await admin.get(`/api/orders/${'a'.repeat(24)}`).expect(403);
  });

  it('can run the seed twice without duplicates', async () => {
    const passwords = {
      studentPassword: PASSWORD,
      shopkeeperPassword: PASSWORD,
      adminPassword: PASSWORD,
    };
    await seed(passwords);
    await seed(passwords);
    expect(await User.countDocuments({ email: /@printx\.test$/ })).toBe(5);
    expect(await Shop.countDocuments({ name: 'Library Copy Desk' })).toBe(1);
  });
});
