import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { startDb, stopDb } from './helpers.js';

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
