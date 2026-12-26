import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { PAGES, REDIRECTS } from '../src/config/pages.js';
import { PageVisit } from '../src/models/PageVisit.js';
import { User } from '../src/models/User.js';
import { loginAs, makeUser, startDb, stopDb } from './helpers.js';

const app = createApp();
beforeAll(startDb);
afterAll(stopDb);
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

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

describe('pages', () => {
  let dir;
  beforeAll(async () => {
    dir = await mkdtemp(path.join(tmpdir(), 'printx-'));
    await writeFile(path.join(dir, 'index.html'), '<title>PrintX</title>');
  });
  afterAll(() => rm(dir, { recursive: true }));

  it('answers 200 for a page of the app and 404 for anything else, both with the app', async () => {
    const site = createApp({ frontendDir: dir });
    const id = 'A1b2c3d4e5f6a1b2c3d4e5f6';
    const known = ['/', '/login', '/Login/', '/shop', '/privacy?a=1', `/orders/${id}/receipt`];
    const unknown = ['/nope', '/login/nope', `/${id}`, '/orders/12', `/orders/${id}0`, '/wp.php'];
    for (const [paths, status] of [
      [known, 200],
      [unknown, 404],
    ]) {
      for (const address of paths) {
        const res = await request(site).get(address);
        expect([address, res.status, res.text]).toEqual([address, status, '<title>PrintX</title>']);
      }
    }
  });

  it('knows every page of the frontend router', async () => {
    const file = path.join(import.meta.dirname, '../../frontend/src/router.jsx');
    const found = (await readFile(file, 'utf8')).matchAll(/path: '(\/[^']*)'/g);
    const routes = ['/', ...[...found].map(([, route]) => route)];
    expect(routes.sort()).toEqual([...PAGES, ...REDIRECTS].sort());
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

describe('turnstile', () => {
  const signUp = (email, fields) =>
    request(createApp())
      .post('/api/auth/register')
      // Each test comes from its own address, away from the limit reached above.
      .set('X-Forwarded-For', '10.0.0.7')
      .send({ name: 'Asha', email, password: 'long-enough', ...fields });
  const cloudflare = (answer) => {
    const fetch = vi.fn(answer);
    vi.stubGlobal('fetch', fetch);
    return fetch;
  };
  const says = (body, status = 200) =>
    cloudflare(async () => new Response(JSON.stringify(body), { status }));
  const turnOn = () => vi.stubEnv('TURNSTILE_SECRET_KEY', 'test-secret');
  const outcome = (res) => [res.status, res.body.error?.code];

  it('is off without a key', async () => {
    const fetch = says({ success: false });
    await signUp('off@test.dev', { turnstileToken: 'ignored' }).expect(201);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('creates the account when Cloudflare accepts the token', async () => {
    turnOn();
    const fetch = says({ success: true });
    await signUp('good@test.dev', { turnstileToken: 'token' }).expect(201);
    const [url, { body }] = fetch.mock.calls[0];
    expect(url).toBe('https://challenges.cloudflare.com/turnstile/v0/siteverify');
    expect(JSON.parse(body)).toEqual({ secret: 'test-secret', response: 'token' });
  });

  it('refuses a missing or refused token', async () => {
    turnOn();
    const fetch = says({ success: false, 'error-codes': ['timeout-or-duplicate'] });
    expect(outcome(await signUp('bad@test.dev'))).toEqual([422, 'SPAM_CHECK']);
    expect(fetch).not.toHaveBeenCalled();
    const refused = await signUp('bad@test.dev', { turnstileToken: 'used' });
    expect(outcome(refused)).toEqual([422, 'SPAM_CHECK']);
    expect(await User.exists({ email: 'bad@test.dev' })).toBeNull();
  });

  it('refuses sign-up when the check itself fails, and says to try again', async () => {
    turnOn();
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const failures = [
      () => cloudflare(() => Promise.reject(new Error('offline'))),
      () => cloudflare(async () => new Response('<html>', { status: 502 })),
      () => says({ success: false, 'error-codes': ['invalid-input-secret'] }, 400),
    ];
    for (const fail of failures) {
      fail();
      const res = await signUp('down@test.dev', { turnstileToken: 'token' });
      expect(outcome(res)).toEqual([503, 'CHECK_UNAVAILABLE']);
    }
    expect(JSON.stringify(log.mock.calls)).not.toContain('test-secret');
    log.mockRestore();
    expect(await User.exists({ email: 'down@test.dev' })).toBeNull();
  });

  it('opens the security policy for Cloudflare only while it is on', async () => {
    const policy = async () =>
      (await request(createApp()).get('/api/health')).headers['content-security-policy'];
    expect(await policy()).not.toContain('cloudflare');
    turnOn();
    const on = await policy();
    expect(on).toContain("script-src 'self' https://challenges.cloudflare.com;");
    expect(on).toContain("frame-src 'self' https://challenges.cloudflare.com");
    expect(on.match(/cloudflare/g)).toHaveLength(2);
  });
});

describe('visits', () => {
  it('counts pages without storing who came, and shows totals only to the admin', async () => {
    const visit = (page) => request(app).post('/api/visits').send({ page });
    await Promise.all(['/', '/', '/', '/orders/:id'].map((p) => visit(p).expect(204)));
    await visit('/made-up/address').expect(204);
    await visit('x'.repeat(500)).expect(422);

    const send = (body) => request(app).post('/api/visits').send(body);
    await send({ event: 'signup_click' }).expect(204);
    await send({ event: 'signup_click' }).expect(204);
    await send({ event: 'signup_done' }).expect(204);
    await send({ event: 'made_up' }).expect(422);
    await send({ page: '/', event: 'signup_done' }).expect(422);
    await send({}).expect(422);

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
    expect(visits.events).toEqual({ signup_click: 2, signup_done: 1 });
    expect(visits.pages.map(({ page }) => page).join()).not.toContain('event');
    expect(visits.pages[0]).toEqual({ page: '/', count: 3 });
    expect(visits.pages).toContainEqual({ page: 'other', count: 1 });
  });
});
