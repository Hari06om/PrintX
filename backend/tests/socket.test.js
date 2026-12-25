import { createServer } from 'node:http';
import { io as connect } from 'socket.io-client';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { startSockets } from '../src/socket.js';
import { loginAs, makePdf, makeShop, makeUser, postOrder, startDb, stopDb } from './helpers.js';

vi.mock('../src/services/storage.service.js', () => ({
  uploadPdf: async () => `test/${crypto.randomUUID()}.pdf`,
  deletePdf: async () => {},
}));

let server;
let io;
const clients = [];
beforeAll(async () => {
  await startDb();
  server = createServer(createApp());
  io = startSockets(server);
  await new Promise((r) => server.listen(0, r));
});
afterAll(async () => {
  clients.forEach((c) => c.disconnect());
  await io?.close();
  await stopDb();
});

const url = () => `http://localhost:${server.address().port}`;
async function listen(user) {
  const agent = await loginAs(server, user);
  const cookie = agent.jar.getCookies({ domain: '127.0.0.1', path: '/' }).toValueString();
  const socket = connect(url(), { extraHeaders: { cookie }, forceNew: true });
  clients.push(socket);
  const events = [];
  socket.onAny((name, data) => events.push({ name, ...data }));
  await new Promise((resolve, reject) => {
    socket.on('connect', resolve);
    socket.on('connect_error', reject);
  });
  return { agent, events };
}

it('refuses a socket without a session', async () => {
  const socket = connect(url(), { forceNew: true });
  clients.push(socket);
  const err = await new Promise((r) => socket.on('connect_error', r));
  expect(err.message).toBe('UNAUTHENTICATED');
});

it('tells everyone the count, but only the owner and shop about the order', async () => {
  const shop = await makeShop();
  const [owner, stranger, keeper] = await Promise.all([
    makeUser().then(listen),
    makeUser().then(listen),
    makeUser({ role: 'shopkeeper', shopId: shop._id }).then(listen),
  ]);
  const { body } = await postOrder(owner.agent, { shop, file: await makePdf() }).expect(201);

  const orderEvent = {
    name: 'order:changed',
    orderId: body.order.id,
    tokenNumber: 1,
    status: 'pending',
  };
  const shopEvent = { name: 'shop:changed', shopId: shop.id, waitingCount: 1, accepting: true };
  await vi.waitFor(() => {
    expect(owner.events).toEqual([orderEvent, shopEvent]);
    expect(keeper.events).toEqual([orderEvent, shopEvent]);
    expect(stranger.events).toEqual([shopEvent]);
  });
});
