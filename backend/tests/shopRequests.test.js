import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Shop } from '../src/models/Shop.js';
import { ShopRequest } from '../src/models/ShopRequest.js';
import { User } from '../src/models/User.js';
import { loginAs, makeUser, startDb, stopDb } from './helpers.js';

const app = createApp();
let admin;
let n = 0;
let form;
beforeAll(async () => {
  await startDb();
  admin = await loginAs(app, await makeUser({ role: 'admin' }));
});
afterAll(stopDb);
beforeEach(async () => {
  await ShopRequest.deleteMany();
  n += 1;
  form = {
    name: 'Meera',
    email: `Keeper${n}@Test.dev`,
    password: 'long-enough',
    shopName: `Hostel Stationers ${n}`,
    location: 'BH-3 market',
    pricing: { bwPerPagePaise: 150, colorPerPagePaise: 900 },
  };
});

const apply = (fields) =>
  request(app)
    .post('/api/auth/register-shop')
    .send({ ...form, ...fields });
const login = async (password = form.password) => {
  const res = await request(app).post('/api/auth/login').send({ email: form.email, password });
  return [res.status, res.body.error?.code ?? res.body.user.role];
};
const waiting = async () => (await admin.get('/api/admin/shop-requests').expect(200)).body.requests;
const decide = (id, decision) => admin.post(`/api/admin/shop-requests/${id}/${decision}`);

describe('shop requests', () => {
  it('creates nothing until the admin approves, then the shop and its account', async () => {
    const sent = await apply({ role: 'admin', status: 'approved' }).expect(202);
    expect(sent.headers['set-cookie']).toBeUndefined();
    expect(await User.exists({ email: form.email.toLowerCase() })).toBeNull();
    expect(await Shop.exists({ name: form.shopName })).toBeNull();
    expect(await login()).toEqual([403, 'SHOP_PENDING']);
    expect(await login('wrong-password')).toEqual([401, 'BAD_CREDENTIALS']);

    const [item] = await waiting();
    expect(item).toMatchObject({ shopName: form.shopName, email: form.email.toLowerCase() });
    expect(JSON.stringify(item)).not.toMatch(/password/i);

    const { shop } = (await decide(item.id, 'approve').expect(201)).body;
    expect(shop).toMatchObject({ name: form.shopName, isOpen: false, pricing: form.pricing });
    expect(await login()).toEqual([200, 'shopkeeper']);
    const user = await User.findOne({ email: form.email.toLowerCase() });
    expect(String(user.shopId)).toBe(shop.id);
    expect(await waiting()).toEqual([]);
    await decide(item.id, 'decline').expect(404);
  });

  it('tells a declined applicant, who may then apply again', async () => {
    await apply().expect(202);
    const [item] = await waiting();
    await decide(item.id, 'decline').expect(204);
    await decide(item.id, 'approve').expect(404);
    expect(await login()).toEqual([403, 'SHOP_DECLINED']);
    expect(await waiting()).toEqual([]);
    await apply().expect(202);
    expect(await waiting()).toHaveLength(1);
  });

  it('makes one shop when two approvals arrive together', async () => {
    await apply().expect(202);
    const [item] = await waiting();
    const both = await Promise.all([decide(item.id, 'approve'), decide(item.id, 'approve')]);
    expect(both.map((r) => r.status).sort()).toEqual([201, 404]);
    expect(await Shop.countDocuments({ name: form.shopName })).toBe(1);
  });

  it('refuses a used email, a second request, bad fields and a filled-in trap', async () => {
    await makeUser({ email: 'taken@test.dev' });
    expect((await apply({ email: 'taken@test.dev' }).expect(409)).body.error.code).toBe(
      'EMAIL_TAKEN',
    );
    await apply().expect(202);
    expect((await apply().expect(409)).body.error.code).toBe('REQUEST_PENDING');
    await apply({ shopName: ' ' }).expect(422);
    await apply({ pricing: { bwPerPagePaise: 0, colorPerPagePaise: 900 } }).expect(422);
    expect((await apply({ subject: 'x' }).expect(422)).body.error.code).toBe('SPAM_CHECK');
  });

  it('leaves no shop behind when the email got an account in the meantime', async () => {
    await apply().expect(202);
    await makeUser({ email: form.email.toLowerCase() });
    const [item] = await waiting();
    const res = await decide(item.id, 'approve').expect(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
    expect(await Shop.exists({ name: form.shopName })).toBeNull();
    expect(await waiting()).toHaveLength(1);
  });

  it('is only for the admin', async () => {
    const student = await loginAs(app, await makeUser());
    await student.get('/api/admin/shop-requests').expect(403);
    await student.post(`/api/admin/shop-requests/${'a'.repeat(24)}/approve`).expect(403);
    await request(app).get('/api/admin/shop-requests').expect(401);
  });
});
