import { Readable } from 'node:stream';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import adminRoutes from '../src/routes/admin.js';
import authRoutes from '../src/routes/auth.js';
import orderRoutes from '../src/routes/orders.js';
import paymentRoutes from '../src/routes/payments.js';
import shopRoutes from '../src/routes/shopAdmin.js';
import shopsRoutes from '../src/routes/shops.js';
import { loginAs, makePdf, makeShop, makeUser, postOrder, startDb, stopDb } from './helpers.js';

vi.mock('../src/services/storage.service.js', () => ({
  uploadPdf: async (_b, ext) => `test/${crypto.randomUUID()}.${ext}`,
  deletePdf: async () => {},
  openPdf: async () => Readable.from(['%PDF-']),
}));

const app = createApp();
const NO_ID = '6750000000000000000000aa'; // matches nothing, so no call changes data
const ROLES = ['student', 'shopkeeper', 'admin'];
const agents = {};
let orderId;

beforeAll(async () => {
  await startDb();
  const shop = await makeShop();
  for (const role of ROLES) {
    const user = await makeUser({ role, ...(role === 'shopkeeper' && { shopId: shop._id }) });
    agents[role] = await loginAs(app, user);
  }
  const order = await postOrder(agents.student, { shop, file: await makePdf() }).expect(201);
  orderId = order.body.order.id;
});
afterAll(stopDb);

const student = ['student'];
const shopkeeper = ['shopkeeper'];
const admin = ['admin'];
const owners = ['student', 'shopkeeper'];

/** Who may use each address. A route that is missing here fails the last test. */
const RULES = {
  'GET /shops': ROLES,
  'GET /shops/:id': ROLES,
  'POST /orders': student,
  'GET /orders/my': student,
  'GET /orders/:id': owners,
  'PATCH /orders/:id/cancel': student,
  'POST /orders/:id/payment': student,
  'POST /orders/:id/payment/verify': student,
  'POST /orders/:id/payment/check': student,
  'GET /payments/my': student,
  'GET /payments/my/summary': student,
  'GET /orders/:id/receipt': owners,
  'GET /orders/:id/receipt.pdf': owners,
  'GET /orders/:id/file': owners,
  'GET /shop': shopkeeper,
  'PATCH /shop': shopkeeper,
  'GET /shop/orders': shopkeeper,
  'POST /shop/orders/verify-qr': shopkeeper,
  'PATCH /shop/orders/:id/status': shopkeeper,
  'GET /shop/payments': shopkeeper,
  'GET /shop/payments/summary': shopkeeper,
  'GET /admin/shops': admin,
  'POST /admin/shops': admin,
  'PATCH /admin/shops/:id': admin,
  'POST /admin/shopkeepers': admin,
  'POST /admin/shopkeepers/:id/reset-password': admin,
  'PATCH /admin/shopkeepers/:id/shop': admin,
  'GET /admin/users': admin,
  'PATCH /admin/users/:id/status': admin,
  'GET /admin/shop-requests': admin,
  'POST /admin/shop-requests/:id/approve': admin,
  'POST /admin/shop-requests/:id/decline': admin,
  'GET /admin/orders': admin,
  'GET /admin/orders/summary': admin,
  'GET /admin/payments': admin,
  'GET /admin/payments/summary': admin,
  'GET /admin/visits': admin,
};
/** Everyone's own account, tested in session.test.js. */
const OWN_ACCOUNT = [
  'POST /auth/register',
  'POST /auth/register-shop',
  'POST /auth/login',
  'POST /auth/logout',
  'GET /auth/me',
  'POST /auth/password',
];

const call = (client, rule) => {
  const [method, path] = rule.split(' ');
  const url = `/api${path.replace(':id', NO_ID)}`;
  return method === 'GET' ? client.get(url) : client[method.toLowerCase()](url).send({});
};

describe.each(Object.entries(RULES))('%s', (rule, allowed) => {
  it(`is for ${allowed.join(', ')} only`, async () => {
    expect((await call(request(app), rule)).status).toBe(401);
    for (const role of ROLES) {
      const { status, body } = await call(agents[role], rule);
      if (allowed.includes(role)) expect([200, 404, 422], role).toContain(status);
      else expect([status, body.error?.code], role).toEqual([403, 'FORBIDDEN']);
    }
  });
});

it('gives the admin no way to a real order, its receipt or its file', async () => {
  for (const path of ['', '/file', '/file?download=1', '/receipt', '/receipt.pdf']) {
    await agents.admin.get(`/api/orders/${orderId}${path}`).expect(403);
  }
  for (const role of owners) await agents[role].get(`/api/orders/${orderId}/file`).expect(200);
});

it('has a rule for every route', () => {
  const mounts = {
    '/auth': authRoutes,
    '/orders': orderRoutes,
    '/payments': paymentRoutes,
    '/shop': shopRoutes,
    '/shops': shopsRoutes,
    '/admin': adminRoutes,
  };
  const found = Object.entries(mounts).flatMap(([base, router]) =>
    router.stack
      .filter((layer) => layer.route)
      .flatMap(({ route }) =>
        Object.keys(route.methods).map(
          (method) => `${method.toUpperCase()} ${(base + route.path).replace(/\/$/, '')}`,
        ),
      ),
  );
  expect(found.sort()).toEqual([...Object.keys(RULES), ...OWN_ACCOUNT].sort());
});
