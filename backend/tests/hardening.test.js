import { randomUUID } from 'node:crypto';
import { createServer, request as httpRequest } from 'node:http';
import { setTimeout as wait } from 'node:timers/promises';
import { deflateSync } from 'node:zlib';
import jwt from 'jsonwebtoken';
import { io as connect } from 'socket.io-client';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { resetShopkeeperPassword } from '../src/services/admin.service.js';
import { changePassword, login } from '../src/services/auth.service.js';
import { inspectPdf } from '../src/services/pdf.service.js';
import { uploadPdf } from '../src/services/storage.service.js';
import { startSockets } from '../src/socket.js';
import { AppError } from '../src/utils/AppError.js';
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

vi.mock('../src/services/storage.service.js', async (original) => ({
  ...(await original()),
  uploadPdf: vi.fn(async () => 'stored'),
}));

let server;
let io;
let shop;
beforeAll(async () => {
  await startDb();
  shop = await makeShop();
  server = createServer(createApp());
  io = startSockets(server);
  await new Promise((r) => server.listen(0, r));
});
afterAll(async () => {
  await io?.close();
  await stopDb();
});

it('refuses a search with a null byte, which MongoDB cannot run', async () => {
  const keeper = await loginAs(server, await makeUser({ role: 'shopkeeper', shopId: shop._id }));
  const admin = await loginAs(server, await makeUser({ role: 'admin' }));
  await keeper.get('/api/shop/orders?q=a%00b').expect(422);
  await admin.get('/api/admin/users?q=a%00b').expect(422);
  await admin.get('/api/admin/orders?q=a%00b').expect(422);
});

it('never lets a password change undo a reset by the admin', async () => {
  const keeper = await makeUser({ role: 'shopkeeper', shopId: shop._id });
  const save = User.findOneAndUpdate.bind(User);
  let temporaryPassword;
  // The reset lands after the change has read the account and before it saves.
  vi.spyOn(User, 'findOneAndUpdate').mockImplementationOnce(async (...args) => {
    ({ temporaryPassword } = await resetShopkeeperPassword(keeper.id));
    return save(...args);
  });
  const change = { userId: keeper.id, currentPassword: PASSWORD, newPassword: 'someone-else-1' };
  await expect(changePassword(change)).rejects.toMatchObject({ status: 401 });
  vi.restoreAllMocks();

  const user = await login({ email: keeper.email, password: temporaryPassword });
  expect(user.mustChangePassword).toBe(true);
});

it('closes a live connection when its session expires', async () => {
  const user = await makeUser();
  const token = jwt.sign({ sub: user.id, v: 0 }, process.env.JWT_SECRET, {
    expiresIn: 2,
    jwtid: randomUUID(),
  });
  const socket = connect(`http://localhost:${server.address().port}`, {
    extraHeaders: { cookie: `session=${token}` },
    forceNew: true,
  });
  await new Promise((r) => socket.on('connect', r));
  const reason = await Promise.race([
    new Promise((r) => socket.on('disconnect', r)),
    new Promise((r) => setTimeout(r, 4000, 'still connected')),
  ]);
  socket.disconnect();
  expect(reason).toBe('io server disconnect');
});

/** Small PDFs that made pdf-lib use all memory or never finish. */
function harmfulPdf(kind) {
  const parts = [];
  let length = 0;
  const add = (data) => {
    const part = Buffer.from(data, 'latin1');
    parts.push(part);
    length += part.length;
  };
  const object = (id, body) => add(`${id} 0 obj\n${body}\nendobj\n`);
  const packed = (header, count, text) => {
    const data = deflateSync(Buffer.from(header + text)).toString('latin1');
    const dict = `/Type/ObjStm/N ${count}/First ${header.length}/Filter/FlateDecode`;
    object(5, `<<${dict}/Length ${data.length}>>\nstream\n${data}\nendstream`);
  };

  add('%PDF-1.5\n');
  object(1, '<</Type/Catalog/Pages 2 0 R>>');
  if (kind === 'page tree that doubles 28 times') {
    for (let id = 2; id < 30; id += 1) {
      object(id, `<</Type/Pages/Count 2/Kids[${id + 1} 0 R ${id + 1} 0 R]>>`);
    }
    object(30, '<</Type/Page/Parent 29 0 R/MediaBox[0 0 9 9]>>');
  } else {
    object(2, '<</Type/Pages/Count 1/Kids[3 0 R]>>');
    object(3, '<</Type/Page/Parent 2 0 R/MediaBox[0 0 9 9]>>');
  }
  if (kind === 'stream that leads back to itself') {
    const target = length + '5 0 obj\n('.length;
    object(5, '(endstream endobj %)');
    const start = (size) => `6 0 obj\n<</Length ${size}>>\nstream\n`;
    let size = -100;
    for (let i = 0; i < 4; i += 1) size = target - (length + start(size).length);
    add(`${start(size)}x\nendstream\nendobj\n`);
  }
  if (kind === 'one large object read 20,000 times') {
    const header = Array.from({ length: 20_000 }, (_, i) => `${100 + i} 0 `).join('');
    packed(header, 20_000, `[${'1 '.repeat(500_000)}]`);
  }
  if (kind === 'millions of tiny objects') packed('100 0 ', 1, `[${'<<>>'.repeat(12_000_000)}]`);
  add('trailer\n<</Root 1 0 R/Size 99>>\n%%EOF');
  return Buffer.concat(parts);
}

/** The longest time this process could not do anything else while the task ran. */
async function longestPause(task) {
  let worst = 0;
  let last = performance.now();
  const timer = setInterval(() => {
    const now = performance.now();
    worst = Math.max(worst, now - last);
    last = now;
  }, 10);
  try {
    await task();
  } finally {
    clearInterval(timer);
  }
  return worst;
}

describe('harmful PDFs', () => {
  it.each([
    'page tree that doubles 28 times',
    'stream that leads back to itself',
    'one large object read 20,000 times',
    'millions of tiny objects',
  ])('refuses a %s and keeps answering', async (kind) => {
    const file = harmfulPdf(kind);
    expect(file.length).toBeLessThan(200 * 1024);
    const pause = await longestPause(() =>
      expect(inspectPdf(file)).rejects.toMatchObject({ status: 422, code: 'PDF_UNREADABLE' }),
    );
    expect(pause).toBeLessThan(1000);
    expect(await inspectPdf(await makePdf(2))).toEqual({ pageCount: 2 }); // the next file is fine
  });
});

describe('logins', () => {
  const attempt = (email, ip) =>
    request(server)
      .post('/api/auth/login')
      .set('X-Forwarded-For', ip)
      .send({ email, password: '' }); // refused before any slow hashing

  it('limits one network address, also when the email changes each time', async () => {
    const statuses = [];
    for (let i = 0; i < 301; i += 1) {
      statuses.push((await attempt(`n${i}@test.dev`, '10.1.1.1')).status);
    }
    expect(statuses.slice(0, 300).every((status) => status === 422)).toBe(true);
    expect(statuses[300]).toBe(429);
    await attempt('n1@test.dev', '10.1.1.2').expect(422); // another address is not affected
  });

  it('keeps only the start of a very long email', async () => {
    const start = 'x'.repeat(120);
    for (let i = 0; i < 10; i += 1) await attempt(`${start}${i}`, '10.1.1.3').expect(422);
    await attempt(`${start}-other`, '10.1.1.3').expect(429);
  });

  it('leaves the rest of the site answering during a burst', async () => {
    const guess = (i) =>
      request(server)
        .post('/api/auth/login')
        .set('X-Forwarded-For', '10.1.1.4')
        .send({ email: `burst${i}@test.dev`, password: 'guess' });
    let answered = 0;
    const burst = Array.from({ length: 20 }, (_, i) =>
      guess(i)
        .expect(401)
        .then(() => {
          answered += 1;
        }),
    );
    await wait(100);
    const start = performance.now();
    await request(server).get('/api/health').expect(200);
    expect(performance.now() - start).toBeLessThan(500);
    expect(answered).toBeLessThan(20); // the burst was still running
    await Promise.all(burst);
  });
});

describe('uploads at once', () => {
  /** Holds every upload at the file store until released. */
  function holdStore() {
    let release;
    const open = new Promise((r) => {
      release = r;
    });
    uploadPdf.mockClear().mockImplementation(async () => {
      await open;
      throw new AppError(502, 'STORAGE_FAILED', 'Nothing is stored in this test.');
    });
    return () => {
      uploadPdf.mockImplementation(async () => 'stored');
      release();
    };
  }
  const student = async () => loginAs(server, await makeUser());
  const send = (agent) => postOrder(agent, { shop, file: PNG, name: 'a.png' }).then((r) => r);

  it('allows 3 for a user and 12 in total, and frees the places afterwards', async () => {
    const release = holdStore();
    const agents = await Promise.all(Array.from({ length: 5 }, student));
    const held = agents.slice(0, 4).flatMap((agent) => [1, 2, 3].map(() => send(agent)));
    await vi.waitFor(() => expect(uploadPdf).toHaveBeenCalledTimes(12), 5000);

    const own = await send(agents[0]);
    expect([own.status, own.body.error.code]).toEqual([429, 'TOO_MANY_REQUESTS']);
    const other = await send(agents[4]);
    expect([other.status, other.body.error.code]).toEqual([503, 'SERVER_BUSY']);

    release();
    await Promise.all(held);
    expect((await send(agents[4])).status).toBe(201);
  });

  /** Starts an upload that the browser gives up: before the file is complete, or after. */
  async function abandon(cookie, { complete }) {
    const body =
      '--b\r\nContent-Disposition: form-data; name="shopId"\r\n\r\n' +
      `${shop.id}\r\n--b\r\nContent-Disposition: form-data; name="copies"\r\n\r\n1\r\n` +
      '--b\r\nContent-Disposition: form-data; name="colorMode"\r\n\r\nbw\r\n' +
      '--b\r\nContent-Disposition: form-data; name="file"; filename="a.png"\r\n' +
      `Content-Type: image/png\r\n\r\n${PNG.toString('latin1')}${complete ? '\r\n--b--\r\n' : ''}`;
    const req = httpRequest({
      port: server.address().port,
      method: 'POST',
      path: '/api/orders',
      headers: {
        cookie,
        'Idempotency-Key': randomUUID(),
        'Content-Type': 'multipart/form-data; boundary=b',
        'Content-Length': Buffer.byteLength(body, 'latin1') + (complete ? 0 : 1000),
      },
    });
    req.on('error', () => {});
    req.write(body, 'latin1');
    await wait(300);
    req.destroy();
    await wait(100);
  }
  const cookieOf = async (user) => {
    const res = await request(server)
      .post('/api/auth/login')
      .send({ email: user.email, password: PASSWORD });
    return res.headers['set-cookie'][0].split(';')[0];
  };

  it('frees the place of an upload that broke off', async () => {
    const user = await makeUser();
    const cookie = await cookieOf(user);
    for (let i = 0; i < 3; i += 1) await abandon(cookie, { complete: false });
    expect((await send(await loginAs(server, user))).status).toBe(201);
  });

  it('keeps the place while the server still works on a file whose browser has gone', async () => {
    const release = holdStore();
    const user = await makeUser();
    const cookie = await cookieOf(user);
    for (let i = 0; i < 3; i += 1) await abandon(cookie, { complete: true });
    expect(uploadPdf).toHaveBeenCalledTimes(3);
    const agent = await loginAs(server, user);
    expect((await send(agent)).status).toBe(429);

    release();
    await wait(100);
    expect((await send(agent)).status).toBe(201);
  });
});

it('sends the session only over https when the site address is https', async () => {
  const user = await makeUser();
  const logIn = () =>
    request(server)
      .post('/api/auth/login')
      .set('X-Forwarded-Proto', 'https')
      .send({ email: user.email, password: PASSWORD })
      .expect(200);
  expect((await logIn()).headers['set-cookie'][0]).not.toMatch(/; Secure/);
  vi.stubEnv('APP_ORIGIN', 'https://printx.example');
  expect((await logIn()).headers['set-cookie'][0]).toMatch(/; Secure/);
  vi.unstubAllEnvs();
});

it('tells browsers not to keep API answers, errors included', async () => {
  const agent = await loginAs(server, await makeUser());
  for (const path of ['/api/auth/me', '/api/orders/my', '/api/shops', '/api/unknown']) {
    expect((await agent.get(path)).headers['cache-control']).toBe('no-store');
  }
  const guest = await request(server).get('/api/orders/my').expect(401);
  expect(guest.headers['cache-control']).toBe('no-store');
});
