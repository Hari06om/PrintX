import { afterEach, expect, it, vi } from 'vitest';

const load = async (env = {}) => {
  vi.resetModules();
  Object.entries(env).forEach(([key, value]) => vi.stubEnv(key, value));
  return import('./api.js');
};
afterEach(() => vi.unstubAllEnvs());

it('uses the local backend in development and its own address in a build', async () => {
  expect((await load({ DEV: true, VITE_API_URL: '' })).API_URL).toBe('http://localhost:4000/api');
  expect((await load({ DEV: false, VITE_API_URL: '' })).API_URL).toBe('/api');
});

it('uses VITE_API_URL when it is set, with or without a final slash', async () => {
  const { API_URL, backendLink } = await load({ VITE_API_URL: 'https://api.printx.example/' });
  expect(API_URL).toBe('https://api.printx.example/api');
  expect(backendLink('/api/local-files/a.pdf')).toBe(
    'https://api.printx.example/api/local-files/a.pdf',
  );
  expect(backendLink('https://files.example/a.pdf')).toBe('https://files.example/a.pdf');
});
