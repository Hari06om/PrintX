import { createServer } from 'node:net';
import { Readable } from 'node:stream';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { Order } from '../src/models/Order.js';
import { Shop } from '../src/models/Shop.js';
import { User } from '../src/models/User.js';
import { cleanup, previewCleanup } from '../src/scripts/cleanup.js';
import { inspectFile } from '../src/services/pdf.service.js';
import { scanFile } from '../src/services/scan.service.js';
import * as storage from '../src/services/storage.service.js';
import { deleteOrderFile } from '../src/services/transition.service.js';
import {
  JPG,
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
  uploadPdf: vi.fn(async (_b, ext) => `secret-id/${crypto.randomUUID()}.${ext}`),
  deletePdf: vi.fn(async () => {}),
  openPdf: vi.fn(),
}));

const app = createApp();
let pdf;
beforeAll(async () => {
  await startDb();
  pdf = await makePdf(2);
});
afterAll(stopDb);
beforeEach(() => {
  vi.clearAllMocks();
  storage.openPdf.mockImplementation(async () => Readable.from([pdf]));
});
afterEach(() => vi.unstubAllEnvs());

async function world() {
  const shop = await makeShop();
  const student = await makeUser();
  const [s, k] = await Promise.all([
    loginAs(app, student),
    makeUser({ role: 'shopkeeper', shopId: shop._id }).then((u) => loginAs(app, u)),
  ]);
  const place = async (extra) =>
    (await postOrder(s, { shop, file: pdf, ...extra }).expect(201)).body.order.id;
  return { shop, student, s, k, place };
}
const move = (k, id, status) =>
  k.patch(`/api/shop/orders/${id}/status`).send({ status }).expect(200);

describe('opening a file', () => {
  it('sends the bytes themselves, with safe headers and no storage details', async () => {
    const { k, place } = await world();
    const id = await place({ name: 'नोट्स "1".pdf' });
    const log = vi.spyOn(console, 'info').mockImplementation(() => {});
    const res = await k.get(`/api/orders/${id}/file`).expect(200);
    expect(Buffer.compare(res.body, pdf)).toBe(0);
    expect(res.headers).toMatchObject({
      'content-type': 'application/pdf',
      'cache-control': 'private, no-store',
      'x-content-type-options': 'nosniff',
    });
    expect(res.headers['content-disposition']).toMatch(/^inline; .*filename\*=UTF-8''/);
    expect(res.headers['content-security-policy']).toContain("default-src 'none'");
    expect(JSON.stringify(res.headers)).not.toMatch(/secret-id|cloudinary/);

    const saved = await k.get(`/api/orders/${id}/file?download=1`).expect(200);
    expect(saved.headers['content-disposition']).toMatch(/^attachment; /);

    const lines = log.mock.calls.map(([line]) => JSON.parse(line));
    log.mockRestore();
    expect(lines[0]).toEqual({ event: 'file.opened', orderId: id, userId: expect.any(String) });
  });

  it('checks who is asking before it touches the storage', async () => {
    const [mine, other] = [await world(), await world()];
    const id = await mine.place();
    const admin = await loginAs(app, await makeUser({ role: 'admin' }));
    for (const url of [`/api/orders/${id}/file`, `/api/orders/${id}/file?download=1`]) {
      await other.s.get(url).expect(404);
      await other.k.get(url).expect(404);
      await admin.get(url).expect(403);
      await request(app).get(url).expect(401);
    }
    expect(storage.openPdf).not.toHaveBeenCalled();
    const order = await mine.k.get(`/api/orders/${id}`).expect(200);
    expect(JSON.stringify(order.body)).not.toMatch(/secret-id|publicId/);
    await mine.k.get('/api/local-files/a.pdf').expect(404); // the old signed links are gone
  });
});

describe('the student who sent the file', () => {
  it('can open and save it while the order is active, and not afterwards', async () => {
    const { s, k, place } = await world();
    const id = await place();
    const url = `/api/orders/${id}/file`;
    for (const status of [null, 'printing', 'ready']) {
      if (status) await move(k, id, status);
      expect(Buffer.compare((await s.get(url).expect(200)).body, pdf)).toBe(0);
    }
    const saved = await s.get(`${url}?download=1`).expect(200);
    expect(saved.headers['content-disposition']).toMatch(/^attachment; filename="?notes\.pdf"?$/);
    await k
      .patch(`/api/shop/orders/${id}/status`)
      .send({ status: 'collected', paymentReceived: true })
      .expect(200);
    storage.openPdf.mockClear();
    await s.get(url).expect(409);
    await k.get(url).expect(409);
    expect(storage.openPdf).not.toHaveBeenCalled();
  });
});

describe('a closed order', () => {
  it.each(['cancelled', 'rejected', 'not_collected'])('has no file when %s', async (end) => {
    const { s, k, place } = await world();
    const id = await place();
    if (end === 'cancelled') await s.patch(`/api/orders/${id}/cancel`).expect(200);
    else {
      if (end === 'not_collected') for (const to of ['printing', 'ready']) await move(k, id, to);
      await k
        .patch(`/api/shop/orders/${id}/status`)
        .send({ status: end, reason: 'Pages are missing' })
        .expect(200);
    }
    for (const who of [s, k]) {
      await who.get(`/api/orders/${id}/file`).expect(409);
      await who.get(`/api/orders/${id}/file?download=1`).expect(409);
    }
    expect(storage.openPdf).not.toHaveBeenCalled();
  });
});

describe('cleanup', () => {
  const DAY = 24 * 60 * 60 * 1000;
  const age = (id, days) =>
    Order.collection.updateOne(
      { _id: Order.base.Types.ObjectId.createFromHexString(id) },
      { $set: { updatedAt: new Date(Date.now() - days * DAY) } },
    );
  const read = (id) => Order.findById(id).lean();

  it('closes only forgotten orders, gives their places back and deletes their files', async () => {
    const { shop, student, s, k, place } = await world();
    const [pending, ready, recent] = [await place(), await place(), await place()];
    await move(k, ready, 'printing');
    await move(k, ready, 'ready');
    await age(pending, 8);
    await age(ready, 8);
    await age(recent, 6);

    // Without the setting nothing is closed, however old it is.
    expect(await cleanup()).toEqual({ closed: 0, deleted: 0, failed: 0 });
    expect(await previewCleanup()).toEqual({ days: 7, enabled: false, orders: 2, files: 0 });
    expect((await read(pending)).status).toBe('pending');
    expect(storage.deletePdf).not.toHaveBeenCalled();

    vi.stubEnv('ORDER_EXPIRY_DAYS', '7');
    const runs = await Promise.all([cleanup(), cleanup()]); // two servers at the same moment
    expect(runs[0].closed + runs[1].closed).toBe(2);
    expect(await read(pending)).toMatchObject({ status: 'cancelled', expired: true });
    expect(await read(ready)).toMatchObject({ status: 'not_collected', expired: true });
    expect((await read(pending)).file.deletedAt).toBeInstanceOf(Date);
    expect((await read(recent)).status).toBe('pending');
    expect((await read(recent)).file.deletedAt).toBeUndefined();
    expect((await Shop.findById(shop.id)).waitingCount).toBe(1);
    expect((await User.findById(student.id)).activeOrderCount).toBe(1);
    expect((await s.get(`/api/orders/${pending}`)).body.order.expired).toBe(true);
    await k.get(`/api/orders/${recent}/file`).expect(200);
  });

  it('never deletes the file of an active order, whoever asks', async () => {
    const { k, place } = await world();
    const id = await place();
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    for (const status of [null, 'printing', 'ready']) {
      if (status) await move(k, id, status);
      expect(await deleteOrderFile(await Order.findById(id).select('+file.publicId'))).toBe(false);
    }
    log.mockRestore();
    expect(storage.deletePdf).not.toHaveBeenCalled();
  });
});

describe('file rules', () => {
  const code = (file) =>
    inspectFile(file).then(
      () => 'accepted',
      (e) => e.code,
    );

  it('needs the name, the declared type and the content to agree', async () => {
    const check = (originalname, mimetype, buffer) => code({ originalname, mimetype, buffer });
    expect(await check('a.pdf', 'application/pdf', pdf)).toBe('accepted');
    expect(await check('a.PDF', 'application/octet-stream', pdf)).toBe('accepted');
    expect(await check('a.jpg', 'image/jpeg', JPG)).toBe('accepted');
    expect(await check('a.pdf', 'text/html', pdf)).toBe('NOT_A_PDF');
    expect(await check('a.html', 'application/pdf', pdf)).toBe('NOT_A_PDF');
    expect(await check('a.pdf.exe', 'application/pdf', pdf)).toBe('NOT_A_PDF');
    expect(await check('a.png', 'image/svg+xml', PNG)).toBe('NOT_AN_IMAGE');
    expect(await check('a.pdf', 'application/pdf', Buffer.from('<html>'))).toBe('NOT_A_PDF');
    const broken = Buffer.from(
      pdf.toString('latin1').replace('/Type /Pages', '/Type >> [('),
      'latin1',
    );
    expect(await check('a.pdf', 'application/pdf', broken)).toBe('PDF_UNREADABLE');
  });

  it('refuses a file over 10 MB before it is stored', async () => {
    const { shop, s } = await world();
    const big = Buffer.concat([pdf, Buffer.alloc(10 * 1024 * 1024)]);
    const res = await postOrder(s, { shop, file: big }).expect(413);
    expect(res.body.error.code).toBe('FILE_TOO_LARGE');
    expect(storage.uploadPdf).not.toHaveBeenCalled();
  });
});

describe('virus scan', () => {
  /** Speaks ClamAV's INSTREAM protocol and answers with what `judge` says about the file. */
  async function fakeClamAv(judge) {
    const server = createServer((socket) => {
      let data = Buffer.alloc(0);
      socket.on('error', () => {});
      socket.on('data', (part) => {
        data = Buffer.concat([data, part]);
        const command = 'zINSTREAM\0';
        if (data.length < command.length) return;
        expect(data.subarray(0, command.length).toString()).toBe(command);
        const chunks = [];
        for (let at = command.length; at + 4 <= data.length;) {
          const size = data.readUInt32BE(at);
          if (size === 0) return void socket.end(`${judge(Buffer.concat(chunks))}\0`);
          chunks.push(data.subarray(at + 4, at + 4 + size));
          at += 4 + size;
        }
      });
    });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    vi.stubEnv('CLAMAV_HOST', '127.0.0.1');
    vi.stubEnv('CLAMAV_PORT', String(server.address().port));
    return () => new Promise((r) => server.close(r));
  }

  it('lets a clean file through whole, and stores nothing of an infected one', async () => {
    const { shop, s, place } = await world();
    const seen = [];
    let answer = 'stream: OK';
    const stop = await fakeClamAv((file) => {
      seen.push(file);
      return answer;
    });
    await place();
    expect(Buffer.compare(seen[0], pdf)).toBe(0);
    const large = Buffer.alloc(200_000, 7); // several chunks
    await scanFile(large);
    expect(Buffer.compare(seen[1], large)).toBe(0);

    vi.clearAllMocks();
    answer = 'stream: Win.Test.EICAR_HDB-1 FOUND';
    const res = await postOrder(s, { shop, file: pdf }).expect(422);
    expect(res.body.error.code).toBe('FILE_INFECTED');
    expect(storage.uploadPdf).not.toHaveBeenCalled();
    expect((await Shop.findById(shop.id)).waitingCount).toBe(1);
    await stop();
  });

  it('refuses the upload when the scanner fails, and is off without a host', async () => {
    const { shop, s } = await world();
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const stop = await fakeClamAv(() => 'INSTREAM size limit exceeded. ERROR');
    const refused = async () =>
      (await postOrder(s, { shop, file: pdf }).expect(503)).body.error.code;
    expect(await refused()).toBe('SCAN_UNAVAILABLE');
    await stop();
    expect(await refused()).toBe('SCAN_UNAVAILABLE'); // nobody listens any more
    expect(storage.uploadPdf).not.toHaveBeenCalled();
    log.mockRestore();
    vi.unstubAllEnvs();
    await scanFile(pdf);
  });
});
