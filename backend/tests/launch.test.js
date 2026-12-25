import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { PageVisit } from '../src/models/PageVisit.js';
import { User } from '../src/models/User.js';
import { loginAs, makeUser, startDb, stopDb } from './helpers.js';

const app = createApp();
beforeAll(startDb);
afterAll(stopDb);
afterEach(() => vi.unstubAllEnvs());

describe('https', () => {
  it('moves pages to https and refuses plain http writes', async () => {
    vi.stubEnv('APP_ORIGIN', 'https://printx.example');
    const secure = createApp();
    const page = await request(secure).get('/orders?page=2').set('Host', 'printx.example');
    expect([page.status, page.headers.location]).toEqual([
      301,
      'https://printx.example/orders?page=2',
    ]);
    const write = await request(secure).post('/api/auth/login').send({ email: 'a', password: 'b' });
    expect([write.status, write.body.error.code]).toEqual([403, 'HTTPS_REQUIRED']);

    await request(secure).get('/api/health').expect(200);
    await request(secure).get('/api/auth/me').set('X-Forwarded-Proto', 'https').expect(401);
  });

  it('leaves http alone in development', async () => {
    await request(app).get('/api/auth/me').expect(401);
  });
});

describe('sign-up protection', () => {
  const body = { name: 'Asha', email: 'bot@test.dev', password: 'long-enough' };

  it('refuses a form whose hidden field is filled in', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...body, subject: 'Buy now' });
    expect([res.status, res.body.error.code]).toEqual([422, 'SPAM_CHECK']);
    expect(await User.exists({ email: body.email })).toBeNull();
    await request(app)
      .post('/api/auth/register')
      .send({ ...body, subject: '' })
      .expect(201);
  });

  it('limits how many accounts one address can create, whatever the email', async () => {
    let last;
    for (let i = 0; i <= 60; i += 1) {
      last = await request(app)
        .post('/api/auth/register')
        .send({ email: `n${i}@test.dev` });
    }
    expect(last.status).toBe(429);
  });
});

describe('visits', () => {
  it('counts pages without storing who came, and shows totals only to the admin', async () => {
    const visit = (page) => request(app).post('/api/visits').send({ page });
    await Promise.all(['/', '/', '/', '/orders/:id'].map((p) => visit(p).expect(204)));
    await visit('/made-up/address').expect(204);
    await visit('x'.repeat(500)).expect(422);

    const stored = await PageVisit.find().select('-_id -__v').lean();
    expect(stored.map((v) => Object.keys(v).sort().join())).toEqual(
      stored.map(() => 'count,day,page'),
    );
    const [admin, student] = await Promise.all([
      makeUser({ role: 'admin' }).then((u) => loginAs(app, u)),
      makeUser().then((u) => loginAs(app, u)),
    ]);
    await student.get('/api/admin/visits').expect(403);
    const { visits } = (await admin.get('/api/admin/visits').expect(200)).body;
    expect(visits).toMatchObject({ today: 5, last7Days: 5, last30Days: 5 });
    expect(visits.pages[0]).toEqual({ page: '/', count: 3 });
    expect(visits.pages).toContainEqual({ page: 'other', count: 1 });
  });
});
