import { text } from 'node:stream/consumers';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';

let storage;
beforeAll(async () => {
  vi.stubEnv('CLOUDINARY_URL', 'cloudinary://123456:the-secret@cloud');
  storage = await import('../src/services/storage.service.js');
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('fetches a private file on the server through a link that lasts a minute', async () => {
  const fetch = vi.fn(async () => new Response('the file'));
  vi.stubGlobal('fetch', fetch);
  expect(await text(await storage.openPdf('printx/orders/a.pdf'))).toBe('the file');
  const url = new URL(fetch.mock.calls[0][0]);
  expect(url.searchParams.get('type')).toBe('authenticated');
  expect(Number(url.searchParams.get('expires_at')) - Date.now() / 1000).toBeLessThanOrEqual(60);
  expect(url.href).not.toContain('the-secret');
});

it('hides why the storage failed, from the browser and in the log', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const answers = [
    async () => new Response('no', { status: 401 }),
    () => Promise.reject(new Error('fetch failed')),
  ];
  for (const answer of answers) {
    vi.stubGlobal('fetch', vi.fn(answer));
    await expect(storage.openPdf('printx/orders/a.pdf')).rejects.toMatchObject({
      status: 502,
      code: 'STORAGE_FAILED',
    });
  }
  expect(JSON.stringify(log.mock.calls)).not.toMatch(/123456|the-secret|printx\/orders/);
});

it('saves, opens and removes a file on this computer in development', async () => {
  vi.stubEnv('STORAGE_DRIVER', 'local');
  const name = await storage.uploadPdf(Buffer.from('local file'));
  expect(await text(await storage.openPdf(name))).toBe('local file');
  await storage.deletePdf(name);
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  await expect(storage.openPdf(name)).rejects.toMatchObject({ code: 'STORAGE_FAILED' });
  await expect(storage.openPdf('../../package.json')).rejects.toMatchObject({ status: 502 });
  log.mockRestore();
});
