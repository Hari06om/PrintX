import { createHmac } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { Order } from '../src/models/Order.js';
import { Payment } from '../src/models/Payment.js';
import { Shop } from '../src/models/Shop.js';
import { tidyPayments } from '../src/services/payment.service.js';
import { loginAs, makePdf, makeShop, makeUser, postOrder, startDb, stopDb } from './helpers.js';

vi.mock('../src/services/storage.service.js', () => ({
  uploadPdf: vi.fn(async () => `test/${crypto.randomUUID()}.pdf`),
  deletePdf: vi.fn(async () => {}),
}));

const SECRET = 'test-only-key-secret';
const HOOK_SECRET = 'test-only-webhook-secret';
const sign = (text, secret = SECRET) => createHmac('sha256', secret).update(text).digest('hex');

/** Razorpay in memory: the same paths, states and answers as the real API. */
const bank = { orders: new Map(), payments: new Map(), refunds: new Map(), calls: [], down: false };
let count = 0;
const nextId = (kind) => `${kind}_${String((count += 1)).padStart(14, '0')}`;
const reply = (body, status = 200) => new Response(JSON.stringify(body), { status });

async function fakeRazorpay(url, { method, body, headers }) {
  const path = url.replace('https://api.razorpay.com/v1', '');
  bank.calls.push({ method, path, headers });
  if (bank.down) throw new Error('network down');
  const data = body && JSON.parse(body);
  const [, kind, id, action] = path.split('/');
  if (method === 'POST' && path === '/orders') {
    const order = { id: nextId('order'), ...data };
    bank.orders.set(order.id, order);
    return reply(order);
  }
  if (kind === 'orders' && action === 'payments') {
    return reply({ items: [...bank.payments.values()].filter((p) => p.order_id === id) });
  }
  if (kind === 'refunds') return reply(bank.refunds.get(id));
  const payment = bank.payments.get(id);
  if (!payment) return reply({ error: { description: 'no such payment' } }, 400);
  if (action === 'capture') payment.status = 'captured';
  if (action === 'refund') {
    const key = headers['X-Refund-Idempotency'];
    const old = [...bank.refunds.values()].find((r) => r.key === key);
    const refund = old ?? {
      id: nextId('rfnd'),
      key,
      payment_id: id,
      amount: data.amount,
      status: 'processed',
    };
    bank.refunds.set(refund.id, refund);
    return reply(refund);
  }
  return reply(payment);
}

/** What the student does in Razorpay's window. */
function payAtRazorpay(razorpayOrderId, fields = {}) {
  const { amount, currency } = bank.orders.get(razorpayOrderId);
  const payment = {
    id: nextId('pay'),
    order_id: razorpayOrderId,
    amount,
    currency,
    method: 'upi',
    status: 'captured',
    created_at: (count += 1),
    ...fields,
  };
  bank.payments.set(payment.id, payment);
  return payment;
}

let app;
let shop;
let otherShop;
let student;
let stranger;
let keeper;
let otherKeeper;
let admin;
let keeperUser;
let studentUser;
let pdf;

beforeAll(async () => {
  vi.stubEnv('RAZORPAY_KEY_ID', 'rzp_test_unit');
  vi.stubEnv('RAZORPAY_KEY_SECRET', SECRET);
  vi.stubEnv('RAZORPAY_WEBHOOK_SECRET', HOOK_SECRET);
  vi.stubGlobal('fetch', vi.fn(fakeRazorpay));
  await startDb();
  app = createApp();
  shop = await makeShop();
  otherShop = await makeShop({ name: 'Library' });
  keeperUser = await makeUser({ role: 'shopkeeper', shopId: shop.id });
  stranger = await loginAs(app, await makeUser());
  keeper = await loginAs(app, keeperUser);
  otherKeeper = await loginAs(app, await makeUser({ role: 'shopkeeper', shopId: otherShop.id }));
  admin = await loginAs(app, await makeUser({ role: 'admin' }));
  pdf = await makePdf(2);
}, 60_000);
afterAll(async () => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  await stopDb();
});
beforeEach(async () => {
  bank.down = false;
  bank.calls.length = 0;
  vi.spyOn(console, 'error').mockImplementation(() => {});
  await Promise.all([
    Order.deleteMany(),
    Payment.deleteMany(),
    Shop.updateMany({}, { waitingCount: 0 }),
  ]);
  studentUser = await makeUser({ name: 'Asha' }); // a new one, because uploads are limited
  student = await loginAs(app, studentUser);
});

const place = async () => {
  const { body } = await postOrder(student, { shop, file: pdf }).expect(201);
  return body.order.id;
};
const start = async (id) => {
  const { body } = await student.post(`/api/orders/${id}/payment`).expect(201);
  return body.checkout;
};
const proof = ({ id, order_id: orderId }) => ({
  razorpayPaymentId: id,
  signature: sign(`${orderId}|${id}`),
});
const verify = (id, payment) =>
  student.post(`/api/orders/${id}/payment/verify`).send(proof(payment));
const hook = (event, payload, secret = HOOK_SECRET) => {
  const raw = JSON.stringify({
    event,
    payload: Object.fromEntries(Object.entries(payload).map(([k, entity]) => [k, { entity }])),
  });
  return request(app)
    .post('/api/payments/webhook')
    .set('Content-Type', 'application/json')
    .set('X-Razorpay-Signature', sign(raw, secret))
    .send(raw);
};
const saved = async (id) => ({
  order: await Order.findById(id).lean(),
  payment: await Payment.findOne({ orderId: id }).select('+razorpaySignature').lean(),
});
const paidOrder = async () => {
  const id = await place();
  const attempt = payAtRazorpay((await start(id)).razorpayOrderId);
  await verify(id, attempt).expect(200);
  return { id, attempt };
};
const refundCalls = () => bank.calls.filter(({ path }) => path.endsWith('/refund'));

describe('paying', () => {
  it('takes the amount from the order and records a verified payment', async () => {
    const id = await place();
    const { body } = await student
      .post(`/api/orders/${id}/payment`)
      .send({ amount: 1, amountPaise: 1 })
      .expect(201);
    expect(body.checkout).toMatchObject({ keyId: 'rzp_test_unit', amountPaise: 400 });
    expect(JSON.stringify(body)).not.toContain(SECRET);
    expect((await saved(id)).order.paymentStatus).toBe('unpaid');

    const attempt = payAtRazorpay(body.checkout.razorpayOrderId);
    const done = await verify(id, attempt).expect(200);
    expect(done.body.paymentStatus).toBe('successful');
    expect(done.body.order).toMatchObject({
      paymentStatus: 'paid',
      paymentMethod: 'online',
      canPayOnline: false,
    });
    const { order, payment } = await saved(id);
    expect(order.paidAt).toBeInstanceOf(Date);
    expect(payment).toMatchObject({
      status: 'successful',
      amountPaise: 400,
      currency: 'INR',
      method: 'upi',
      testMode: true,
      razorpayPaymentId: attempt.id,
      razorpaySignature: proof(attempt).signature,
      verification: { source: 'checkout' },
    });
    expect(String(payment.studentId)).toBe(studentUser.id);
    expect(String(payment.shopId)).toBe(shop.id);
    expect(payment.shopkeeperIds.map(String)).toEqual([keeperUser.id]);
  });

  it('captures money that was only reserved', async () => {
    const id = await place();
    const attempt = payAtRazorpay((await start(id)).razorpayOrderId, { status: 'authorized' });
    await verify(id, attempt).expect(200);
    expect(bank.payments.get(attempt.id).status).toBe('captured');
    expect((await saved(id)).order.paymentStatus).toBe('paid');
  });

  it('refuses a forged signature, another payment and a wrong amount', async () => {
    const id = await place();
    const { razorpayOrderId } = await start(id);
    const good = payAtRazorpay(razorpayOrderId, { status: 'failed' });
    await student
      .post(`/api/orders/${id}/payment/verify`)
      .send({ razorpayPaymentId: good.id, signature: 'a'.repeat(64) })
      .expect(422);
    await verify(id, good).expect(422); // signed, but Razorpay says it failed
    await verify(id, payAtRazorpay(razorpayOrderId, { amount: 100 })).expect(422);

    const second = await place();
    const elsewhere = payAtRazorpay((await start(second)).razorpayOrderId);
    await verify(id, elsewhere).expect(422);
    expect((await saved(id)).order.paymentStatus).toBe('unpaid');
  });

  it('keeps one record through double clicks, repeats and a race with the webhook', async () => {
    const id = await place();
    const both = await Promise.all([start(id), start(id)]);
    expect(both[0].razorpayOrderId).toBe(both[1].razorpayOrderId);
    const attempt = payAtRazorpay(both[0].razorpayOrderId);
    const answers = await Promise.all([
      verify(id, attempt),
      hook('payment.captured', { payment: attempt }),
      verify(id, attempt),
      hook('order.paid', { payment: attempt }),
    ]);
    expect(answers.map(({ status }) => status)).toEqual([200, 200, 200, 200]);
    expect(await Payment.countDocuments()).toBe(1);
    expect(refundCalls()).toHaveLength(0);
    expect((await saved(id)).order.paymentStatus).toBe('paid');
    await student.post(`/api/orders/${id}/payment`).expect(409);
  });

  it('records a failure, and the next attempt can succeed', async () => {
    const id = await place();
    const { razorpayOrderId } = await start(id);
    const failed = payAtRazorpay(razorpayOrderId, {
      status: 'failed',
      error_code: 'BAD_REQUEST_ERROR',
      error_description: 'Declined by the bank',
    });
    const res = await student.post(`/api/orders/${id}/payment/check`).expect(200);
    expect(res.body).toMatchObject({ paymentStatus: 'failed', order: { canPayOnline: true } });
    expect((await saved(id)).payment.failure.description).toBe('Declined by the bank');

    expect((await start(id)).razorpayOrderId).toBe(razorpayOrderId);
    await verify(id, payAtRazorpay(razorpayOrderId)).expect(200);
    await hook('payment.failed', { payment: failed }).expect(200); // late, and ignored
    expect((await saved(id)).payment).toMatchObject({ status: 'successful' });
  });

  it('stays pending when the window was closed', async () => {
    const id = await place();
    await start(id);
    const res = await student.post(`/api/orders/${id}/payment/check`).expect(200);
    expect(res.body.paymentStatus).toBe('pending');
  });

  it('says so when Razorpay cannot be reached, and leaves no record', async () => {
    const id = await place();
    bank.down = true;
    const res = await student.post(`/api/orders/${id}/payment`).expect(502);
    expect(res.body.error.code).toBe('PAYMENT_UNAVAILABLE');
    expect(await Payment.countDocuments()).toBe(0);
  });

  it('is only for the student who placed the order', async () => {
    const id = await place();
    await stranger.post(`/api/orders/${id}/payment`).expect(404);
    await start(id);
    await stranger.post(`/api/orders/${id}/payment/check`).expect(404);
    await keeper.post(`/api/orders/${id}/payment`).expect(403);
  });
});

describe('webhook', () => {
  it('works alone, when the browser never came back', async () => {
    const id = await place();
    const attempt = payAtRazorpay((await start(id)).razorpayOrderId);
    await hook('payment.captured', { payment: attempt }).expect(200);
    expect((await saved(id)).payment.verification.source).toBe('webhook');
    expect((await saved(id)).order.paymentStatus).toBe('paid');
  });

  it('refuses unsigned messages and ignores unknown payments', async () => {
    const id = await place();
    const attempt = payAtRazorpay((await start(id)).razorpayOrderId);
    await hook('payment.captured', { payment: attempt }, 'wrong').expect(400);
    await request(app).post('/api/payments/webhook').send({ event: 'order.paid' }).expect(400);
    expect((await saved(id)).order.paymentStatus).toBe('unpaid');
    await hook('payment.captured', { payment: { id: 'pay_x', order_id: 'order_x' } }).expect(200);
  });

  it('asks Razorpay to come again after a temporary problem', async () => {
    const id = await place();
    const attempt = payAtRazorpay((await start(id)).razorpayOrderId, { status: 'authorized' });
    bank.down = true;
    await hook('payment.authorized', { payment: attempt }).expect(502);
    bank.down = false;
    await hook('payment.authorized', { payment: attempt }).expect(200);
    expect((await saved(id)).order.paymentStatus).toBe('paid');
  });

  it('records a refund made in the Razorpay dashboard, but not a partial one', async () => {
    const { id, attempt } = await paidOrder();
    const refund = { id: 'rfnd_1', payment_id: attempt.id, amount: 100 };
    await hook('refund.processed', { refund }).expect(200);
    expect((await saved(id)).payment.status).toBe('successful');
    await hook('refund.processed', { refund: { ...refund, amount: 400 } }).expect(200);
    const { order, payment } = await saved(id);
    expect(order.paymentStatus).toBe('refunded');
    expect(payment).toMatchObject({ status: 'refunded', refund: { status: 'processed' } });
  });
});

describe('refunds and the counter', () => {
  it('pays back once when a paid order is cancelled', async () => {
    const { id } = await paidOrder();
    await student.patch(`/api/orders/${id}/cancel`).expect(200);
    const { order, payment } = await saved(id);
    expect(order).toMatchObject({ status: 'cancelled', paymentStatus: 'refunded' });
    expect(payment).toMatchObject({ status: 'refunded', refund: { status: 'processed' } });
    await tidyPayments();
    expect(bank.refunds.size).toBe(1);
  });

  it('pays back later when Razorpay was down during a rejection', async () => {
    const before = bank.refunds.size;
    const { id } = await paidOrder();
    bank.down = true;
    await keeper
      .patch(`/api/shop/orders/${id}/status`)
      .send({ status: 'rejected', reason: 'Out of paper' })
      .expect(200);
    expect((await saved(id)).payment.refund.status).toBe('pending');
    bank.down = false;
    await tidyPayments();
    expect((await saved(id)).payment.refund.status).toBe('processed');
    expect(bank.refunds.size).toBe(before + 1);
  });

  it('pays back money that arrives after the order was cancelled', async () => {
    const id = await place();
    const { razorpayOrderId } = await start(id);
    await student.patch(`/api/orders/${id}/cancel`).expect(200);
    await hook('payment.captured', { payment: payAtRazorpay(razorpayOrderId) }).expect(200);
    const { order, payment } = await saved(id);
    expect(order.paymentStatus).toBe('unpaid');
    expect(payment).toMatchObject({ status: 'refunded', refund: { status: 'processed' } });
  });

  it('finds a payment nobody told us about', async () => {
    const id = await place();
    payAtRazorpay((await start(id)).razorpayOrderId);
    await tidyPayments();
    expect((await saved(id)).order.paymentStatus).toBe('paid');
  });

  it('closes a payment nobody finished, and still accepts a late one', async () => {
    const id = await place();
    const { razorpayOrderId } = await start(id);
    await tidyPayments();
    expect((await saved(id)).payment.status).toBe('pending');
    await Payment.updateOne({ orderId: id }, { transactionDate: new Date('2026-01-01') });
    await tidyPayments();
    expect((await saved(id)).payment.status).toBe('failed');
    await hook('payment.captured', { payment: payAtRazorpay(razorpayOrderId) }).expect(200);
    expect((await saved(id)).order.paymentStatus).toBe('paid');
  });

  it('never records counter money for an order that was paid online', async () => {
    const { id } = await paidOrder();
    const move = (body) => keeper.patch(`/api/shop/orders/${id}/status`).send(body);
    await move({ status: 'printing' }).expect(200);
    await move({ status: 'ready' }).expect(200);
    await move({ status: 'collected', paymentReceived: true }).expect(409);
    await move({ status: 'collected', paymentReceived: false }).expect(200);
    expect((await saved(id)).order).toMatchObject({
      paymentStatus: 'paid',
      paymentMethod: 'online',
    });
  });

  it('pays back an online payment that arrives after paying at the counter', async () => {
    const id = await place();
    const { razorpayOrderId } = await start(id);
    const move = (body) => keeper.patch(`/api/shop/orders/${id}/status`).send(body).expect(200);
    await move({ status: 'printing' });
    await move({ status: 'ready' });
    await move({ status: 'collected', paymentReceived: true });
    await hook('payment.captured', { payment: payAtRazorpay(razorpayOrderId) }).expect(200);
    const { order, payment } = await saved(id);
    expect(order).toMatchObject({ paymentStatus: 'paid', paymentMethod: 'counter' });
    expect(payment.status).toBe('refunded');
  });
});

describe('history', () => {
  it('shows each shop only its own payments, whatever the address says', async () => {
    const { id, attempt } = await paidOrder();
    const mine = await keeper.get('/api/shop/payments').expect(200);
    expect(mine.body.payments).toHaveLength(1);
    expect(mine.body.payments[0]).toMatchObject({
      orderId: id,
      studentName: 'Asha',
      status: 'successful',
      amountPaise: 400,
      transactionId: attempt.id,
    });
    const text = JSON.stringify(mine.body);
    expect(text).not.toContain(studentUser.email);
    expect(text).not.toContain(proof(attempt).signature);

    const theirs = await otherKeeper.get(`/api/shop/payments?shopId=${shop.id}`).expect(200);
    expect(theirs.body.payments).toEqual([]);
    const sums = await otherKeeper.get(`/api/shop/payments/summary?shopId=${shop.id}`).expect(200);
    expect(sums.body.summary.receivedPaise).toBe(0);
    await keeper.get('/api/admin/payments').expect(403);
    await student.get('/api/shop/payments').expect(403);
    await request(app).get('/api/admin/payments').expect(401);
  });

  it('shows students their own payments, orders to pay and a receipt', async () => {
    const { id, attempt } = await paidOrder();
    const waiting = await place();
    const { razorpayOrderId } = await start(waiting);
    payAtRazorpay(razorpayOrderId, { status: 'failed' });
    await student.post(`/api/orders/${waiting}/payment/check`).expect(200);

    const orders = (await student.get('/api/orders/my?group=active').expect(200)).body.orders;
    expect(orders.find((o) => o.id === waiting)).toMatchObject({
      canPayOnline: true,
      paymentAttempt: 'failed',
    });
    expect(orders.find((o) => o.id === id)).toMatchObject({
      canPayOnline: false,
      paymentStatus: 'paid',
      paidAt: expect.any(String),
    });

    const mine = (await student.get('/api/payments/my').expect(200)).body.payments;
    expect(mine).toHaveLength(2);
    const paid = mine.find((p) => p.orderId === id);
    expect(paid).toMatchObject({ transactionId: attempt.id, shop: { name: shop.name } });
    expect(paid).not.toHaveProperty('shopkeepers');
    const { summary } = (await student.get('/api/payments/my/summary').expect(200)).body;
    expect(summary).toMatchObject({ receivedPaise: 400, successful: 1, failed: 1, pending: 0 });

    const sneaky = `?studentId=${studentUser.id}`;
    expect((await stranger.get(`/api/payments/my${sneaky}`).expect(200)).body.payments).toEqual([]);
    const sums = await stranger.get(`/api/payments/my/summary${sneaky}`).expect(200);
    expect(sums.body.summary.successful).toBe(0);

    const { receipt } = (await student.get(`/api/orders/${id}/receipt`).expect(200)).body;
    expect(receipt.transactionId).toBe(attempt.id);
    await student.get(`/api/orders/${id}/receipt.pdf`).expect(200);

    const one = await admin.get(`/api/admin/payments${sneaky}`).expect(200);
    expect(one.body.payments).toHaveLength(2);
    expect(one.body.payments[0].studentId).toBe(studentUser.id);
  });

  it('adds up and filters for the admin', async () => {
    const { attempt } = await paidOrder();
    const second = await paidOrder();
    await student.patch(`/api/orders/${second.id}/cancel`).expect(200);
    await start(await place());
    const { body } = await admin.get('/api/admin/payments/summary').expect(200);
    expect(body.summary).toEqual({
      receivedPaise: 400,
      refundedPaise: 400,
      successful: 1,
      pending: 1,
      failed: 0,
      refunded: 1,
    });
    const size = async (query) =>
      (await admin.get(`/api/admin/payments?${query}`).expect(200)).body.payments.length;
    expect(await size('')).toBe(3);
    expect(await size('status=refunded')).toBe(1);
    expect(await size(`shopId=${shop.id}`)).toBe(3);
    expect(await size(`shopId=${otherShop.id}`)).toBe(0);
    expect(await size(`shopkeeperId=${keeperUser.id}&status=successful`)).toBe(1);
    expect(await size(`shopkeeperId=${studentUser.id}`)).toBe(0);
    expect(await size('to=2020-01-01')).toBe(0);
    expect(await size('from=2020-01-01&q=asha')).toBe(3);
    expect(await size(`q=${attempt.id}`)).toBe(1);
    await admin.get('/api/admin/payments?status=bogus').expect(422);
  });
});

describe('setup', () => {
  it('is off without keys', async () => {
    const id = await place();
    vi.stubEnv('RAZORPAY_KEY_ID', '');
    const view = await student.get(`/api/orders/${id}`).expect(200);
    expect(view.body.order).toMatchObject({ canPayOnline: false, onlinePaymentOff: true });
    await student.post(`/api/orders/${id}/payment`).expect(409);
    const plain = await request(createApp()).get('/api/health');
    expect(plain.get('Content-Security-Policy')).not.toContain('razorpay');
    vi.stubEnv('RAZORPAY_KEY_ID', 'rzp_test_unit');
    const open = await request(createApp()).get('/api/health');
    expect(open.get('Content-Security-Policy')).toContain('https://checkout.razorpay.com');
    expect(open.get('Cross-Origin-Opener-Policy')).toBe('same-origin-allow-popups');
  });

  it('refuses half a setup', () => {
    const base = {
      APP_ORIGIN: 'http://localhost:4000',
      MONGODB_URI: 'mongodb://x/y',
      JWT_SECRET: 'x'.repeat(40),
      STORAGE_DRIVER: 'local',
    };
    expect(() => loadEnv({ ...base, RAZORPAY_KEY_ID: 'rzp_test_a' })).toThrow(/KEY_SECRET/);
    expect(() => loadEnv({ ...base, RAZORPAY_KEY_ID: 'oops' })).toThrow(/rzp_test_/);
  });
});
