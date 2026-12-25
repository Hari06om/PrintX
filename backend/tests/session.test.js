import { createServer } from 'node:http';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { io as connect } from 'socket.io-client';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { RevokedSession } from '../src/models/RevokedSession.js';
import { User } from '../src/models/User.js';
import { startSockets } from '../src/socket.js';
import { PASSWORD, loginAs, makeShop, makeUser, startDb, stopDb } from './helpers.js';

const app = createApp();
let admin;
beforeAll(async () => {
  await startDb();
  admin = await loginAs(app, await makeUser({ role: 'admin' }));
});
afterAll(stopDb);

const outcome = (res) => [res.status, res.body.error?.code];
const LOGGED_OUT = [401, 'UNAUTHENTICATED'];
const me = (agent) => agent.get('/api/auth/me');
const login = (email, password = PASSWORD) =>
  request(app).post('/api/auth/login').send({ email, password });
const cookieOf = async (user) =>
  (await login(user.email).expect(200)).headers['set-cookie'][0].split(';')[0];
const withCookie = (cookie, url = '/api/auth/me') => request(app).get(url).set('Cookie', cookie);
const block = (user, status) => admin.patch(`/api/admin/users/${user.id}/status`).send({ status });

describe('the account behind a session', () => {
  it('follows a role or shop change on the next request, without a new login', async () => {
    const [first, second] = await Promise.all([
      makeShop({ name: 'One' }),
      makeShop({ name: 'Two' }),
    ]);
    const user = await makeUser({ role: 'shopkeeper', shopId: first._id });
    const agent = await loginAs(app, user);
    expect((await agent.get('/api/shop').expect(200)).body.shop.name).toBe('One');
    await User.updateOne({ _id: user.id }, { shopId: second._id });
    expect((await agent.get('/api/shop').expect(200)).body.shop.name).toBe('Two');
    await User.updateOne({ _id: user.id }, { role: 'student' });
    expect(outcome(await agent.get('/api/shop'))).toEqual([403, 'FORBIDDEN']);
  });

  it('ignores a role inside a correctly signed token', async () => {
    const user = await makeUser();
    const token = jwt.sign({ sub: user.id, role: 'admin' }, process.env.JWT_SECRET);
    expect((await withCookie(`session=${token}`).expect(200)).body.user.role).toBe('student');
    expect(outcome(await withCookie(`session=${token}`, '/api/admin/shops'))).toEqual([
      403,
      'FORBIDDEN',
    ]);
    const [, payload] = (await cookieOf(user)).split('=')[1].split('.');
    expect(Object.keys(JSON.parse(Buffer.from(payload, 'base64url'))).sort()).toEqual(
      ['exp', 'iat', 'jti', 'sub', 'v'].sort(),
    );
  });

  it('refuses forged, unsigned and expired tokens', async () => {
    const user = await makeUser();
    const claims = { sub: user.id, v: 0 };
    for (const token of [
      jwt.sign(claims, 'another-secret-another-secret-123'),
      jwt.sign(claims, null, { algorithm: 'none' }),
      jwt.sign(claims, process.env.JWT_SECRET, { expiresIn: -1 }),
    ]) {
      expect(outcome(await withCookie(`session=${token}`))).toEqual(LOGGED_OUT);
    }
  });

  it.each(['suspended', 'deactivated'])('stops a %s account at once', async (status) => {
    const user = await makeUser();
    const agent = await loginAs(app, user);
    await block(user, status).expect(200);
    expect(outcome(await me(agent))).toEqual(LOGGED_OUT);
    expect(outcome(await agent.get('/api/shops'))).toEqual(LOGGED_OUT);
    expect(outcome(await login(user.email))).toEqual([403, 'ACCOUNT_BLOCKED']);
    // Someone without the password learns nothing about the account.
    expect(outcome(await login(user.email, 'wrong'))).toEqual([401, 'BAD_CREDENTIALS']);

    await block(user, 'active').expect(200);
    expect(outcome(await me(agent))).toEqual(LOGGED_OUT); // the old session stays dead
    await login(user.email).expect(200);
  });

  it('stops a deleted account at once', async () => {
    const user = await makeUser();
    const agent = await loginAs(app, user);
    await User.deleteOne({ _id: user.id });
    expect(outcome(await me(agent))).toEqual(LOGGED_OUT);
  });

  it('works for an account made before these fields existed', async () => {
    const user = await makeUser();
    await User.collection.updateOne({ _id: user._id }, { $unset: { status: 1, tokenVersion: 1 } });
    const agent = await loginAs(app, user);
    await me(agent).expect(200);
    await agent
      .post('/api/auth/password')
      .send({ currentPassword: PASSWORD, newPassword: 'a-new-password' })
      .expect(200);
    await me(agent).expect(200);
  });

  it('lets only an admin block, and never blocks an admin', async () => {
    const [user, boss] = await Promise.all([makeUser(), makeUser({ role: 'admin' })]);
    const student = await loginAs(app, await makeUser());
    const url = `/api/admin/users/${user.id}/status`;
    await student.patch(url).send({ status: 'suspended' }).expect(403);
    await block(boss, 'suspended').expect(404);
    await block(user, 'banished').expect(422);
  });

  it('answers a database failure with 500, not with a logout', async () => {
    const agent = await loginAs(app, await makeUser());
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const find = vi.spyOn(User, 'findById').mockImplementationOnce(() => {
      throw new Error('database is down');
    });
    expect(outcome(await me(agent))).toEqual([500, 'INTERNAL']);
    find.mockRestore();
    log.mockRestore();
  });
});

describe('ending sessions', () => {
  it('makes a copied cookie useless after logout, and leaves other devices alone', async () => {
    const user = await makeUser();
    const [phone, laptop] = [await cookieOf(user), await cookieOf(user)];
    await request(app).post('/api/auth/logout').set('Cookie', phone).expect(204);
    expect(outcome(await withCookie(phone))).toEqual(LOGGED_OUT);
    await withCookie(laptop).expect(200);
    const stored = await RevokedSession.find().lean();
    expect(stored.at(-1).expiresAt.getTime()).toBeGreaterThan(Date.now());
    expect(JSON.stringify(stored)).not.toContain(phone.split('=')[1]);
    await request(app).post('/api/auth/logout').expect(204); // without a session too
  });

  it('ends every other session when the password changes', async () => {
    const user = await makeUser();
    const [here, stolen] = [await loginAs(app, user), await cookieOf(user)];
    await here
      .post('/api/auth/password')
      .send({ currentPassword: PASSWORD, newPassword: 'a-new-password' })
      .expect(200);
    await me(here).expect(200);
    expect(outcome(await withCookie(stolen))).toEqual(LOGGED_OUT);
  });

  it('closes live connections of a blocked account and of a logged-out session', async () => {
    const server = createServer(app);
    const io = startSockets(server);
    await new Promise((r) => server.listen(0, r));
    const open = async (cookie) => {
      const socket = connect(`http://localhost:${server.address().port}`, {
        extraHeaders: { cookie },
        forceNew: true,
        reconnection: false,
      });
      const closed = new Promise((r) => socket.on('disconnect', r));
      await new Promise((resolve, reject) => {
        socket.on('connect', resolve);
        socket.on('connect_error', reject);
      });
      return { closed, socket };
    };
    const user = await makeUser();
    const [first, second] = [await cookieOf(user), await cookieOf(user)];
    const [a, b] = [await open(first), await open(second)];
    await request(app).post('/api/auth/logout').set('Cookie', first).expect(204);
    await a.closed;
    expect(b.socket.connected).toBe(true);
    await block(user, 'suspended').expect(200);
    await b.closed;
    await expect(open(second)).rejects.toThrow();

    const temporary = await makeUser({ mustChangePassword: true });
    await expect(open(await cookieOf(temporary))).rejects.toThrow('UNAUTHENTICATED');
    await io.close();
  });
});

describe('a temporary password', () => {
  it('opens only the password change and logout, until it is replaced', async () => {
    const shop = await makeShop();
    const keeper = await makeUser({ role: 'shopkeeper', shopId: shop._id });
    const before = await loginAs(app, keeper);
    const { temporaryPassword } = (
      await admin.post(`/api/admin/shopkeepers/${keeper.id}/reset-password`).expect(200)
    ).body;
    expect(outcome(await me(before))).toEqual(LOGGED_OUT); // the reset ends old sessions

    const agent = request.agent(app);
    await agent
      .post('/api/auth/login')
      .send({ email: keeper.email, password: temporaryPassword })
      .expect(200);
    expect((await me(agent).expect(200)).body.user.mustChangePassword).toBe(true);

    const id = 'a'.repeat(24);
    for (const [method, url] of [
      ['get', '/shop'],
      ['patch', '/shop'],
      ['get', '/shop/orders'],
      ['patch', `/shop/orders/${id}/status`],
      ['post', '/shop/orders/verify-qr'],
      ['get', '/shops'],
      ['get', `/orders/${id}`],
      ['get', `/orders/${id}/file`],
      ['post', '/orders'],
      ['get', '/admin/shops'],
    ]) {
      expect([url, ...outcome(await agent[method](`/api${url}`))]).toEqual([
        url,
        403,
        'PASSWORD_CHANGE_REQUIRED',
      ]);
    }

    const change = (newPassword) =>
      agent.post('/api/auth/password').send({ currentPassword: temporaryPassword, newPassword });
    const same = await change(temporaryPassword).expect(422);
    expect(same.body.error.details[0].field).toBe('newPassword');
    await agent.get('/api/shop').expect(403);
    await change('my-own-password').expect(200);
    await agent.get('/api/shop').expect(200);
  });
});
