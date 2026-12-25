import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { expect, it } from 'vitest';
import { createApp } from '../src/app.js';

const FRONTEND = process.env.APP_ORIGIN;
const preflight = (method, headers) =>
  request(createApp()).options('/api/orders').set({
    Origin: FRONTEND,
    'Access-Control-Request-Method': method,
    'Access-Control-Request-Headers': headers,
  });

it.each([
  ['POST', 'idempotency-key'],
  ['PATCH', 'content-type'],
])('lets the frontend send %s with its cookie', async (method, header) => {
  const { status, headers } = await preflight(method, header);
  expect(status).toBe(204);
  expect(headers['access-control-allow-origin']).toBe(FRONTEND);
  expect(headers['access-control-allow-credentials']).toBe('true');
  expect(headers['access-control-allow-methods']).toContain(method);
  expect(headers['access-control-allow-headers']).toContain(header);
});

it('never names another site as allowed', async () => {
  const res = await request(createApp()).get('/api/health').set('Origin', 'https://evil.test');
  expect(res.headers['access-control-allow-origin']).toBe(FRONTEND);
});

it('lets the frontend read error messages', async () => {
  const res = await request(createApp()).get('/api/auth/me').set('Origin', FRONTEND).expect(401);
  expect(res.headers['access-control-allow-origin']).toBe(FRONTEND);
  expect(res.body.error.code).toBe('UNAUTHENTICATED');
});

it('is only an API unless it is given a frontend build', async () => {
  await request(createApp()).get('/orders').expect(404);

  const frontendDir = await mkdtemp(path.join(tmpdir(), 'printx-'));
  try {
    await writeFile(path.join(frontendDir, 'index.html'), '<p>PrintX</p>');
    const both = createApp({ frontendDir });
    expect((await request(both).get('/orders').expect(200)).text).toContain('PrintX');
    await request(both).get('/api/nothing').expect(404);
  } finally {
    await rm(frontendDir, { recursive: true });
  }
});
