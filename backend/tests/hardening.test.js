import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import jwt from 'jsonwebtoken';
import { io as connect } from 'socket.io-client';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { resetShopkeeperPassword } from '../src/services/admin.service.js';
import { changePassword, login } from '../src/services/auth.service.js';
import { startSockets } from '../src/socket.js';
import { PASSWORD, loginAs, makeShop, makeUser, startDb, stopDb } from './helpers.js';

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
  const hash = bcrypt.hash.bind(bcrypt);
  let temporaryPassword;
  // The reset lands after the change has read the account and before it saves.
  vi.spyOn(bcrypt, 'hash').mockImplementationOnce(async (...args) => {
    ({ temporaryPassword } = await resetShopkeeperPassword(keeper.id));
    return hash(...args);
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
